import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import {
  canEditOffer,
  canEndOffer,
  canRemoveOffer,
  checkOfferImage,
  checkOfferInput,
  DEFAULT_OFFER_TARGET_TYPE,
  LAB_OFFER_NEEDS_TESTS,
  labTestScope,
  offerImagePath,
  offerStatus,
  type OfferInput,
  type OfferStatus,
  type OfferTargetType,
} from './offer.rules';
import { offerForTest, type LabOffer } from '../lab/lab.rules';
import { OFFER_IMAGE_STORE, type OfferImageStore } from './offer-image-store';
import { checkOfferSpecialties, offerBookNow } from './offer-type.rules';
import type { OfferFieldsDto } from './dto/offer.dto';

export interface UploadedOfferImage {
  buffer: Buffer;
  mimetype: string;
}

/** A JSON list of ids from a form field. Anything else is no ids. */
function parseIds(raw: string | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

const OFFER_SELECT = {
  id: true,
  titleAr: true,
  titleEn: true,
  descriptionAr: true,
  descriptionEn: true,
  imagePath: true,
  discountPercent: true,
  targetType: true,
  offerTypeId: true,
  offerType: { select: { kind: true, bookNow: true } },
  offerSpecialties: { select: { specialtyId: true } },
  allLabTests: true,
  labTests: { select: { labTestId: true } },
  startsAt: true,
  endsAt: true,
  removedAt: true,
} as const;

type OfferRow = {
  id: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  imagePath: string;
  discountPercent: { toString(): string };
  targetType: string;
  offerTypeId: string | null;
  offerType: { kind: string; bookNow: boolean } | null;
  offerSpecialties: { specialtyId: string }[];
  allLabTests: boolean;
  labTests: { labTestId: string }[];
  startsAt: Date;
  endsAt: Date;
  removedAt: Date | null;
};

const STATUS_ORDER: Record<OfferStatus, number> = { active: 0, upcoming: 1, ended: 2, removed: 3 };

/**
 * The marketer's offers (card 6.1, FR-O1, FR-O5, FR-O8). Every change is a conditional update, so an offer that
 * starts or is removed at the same moment cannot be edited by mistake. Every change is audited.
 */
@Injectable()
export class OffersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(OFFER_IMAGE_STORE) private readonly images: OfferImageStore,
  ) {}

  /** Every offer of the clinic, grouped by state: active first, then upcoming, ended and removed. */
  async list(actor: AuthUser, now = new Date()) {
    const rows = await this.prisma.offer.findMany({
      where: { clinicId: actor.clinicId },
      select: OFFER_SELECT,
      orderBy: { startsAt: 'desc' },
    });
    return rows
      .map((row) => this.toDto(row, now))
      .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]);
  }

  /**
   * The offers patients see now: starts_at <= now < ends_at and not removed (FR-O3). Ended and removed offers
   * drop out by themselves, since the time is checked on every request (FR-O4). Biggest discount first.
   */
  /**
   * Offers running now. A lab offer also lists the main lab tests it applies to (card E, D-309): each main test is
   * listed under the one offer that applies to it, and its price after that offer.
   */
  async listActive(clinicId: string, now = new Date()) {
    const rows = await this.prisma.offer.findMany({
      where: { clinicId, removedAt: null, startsAt: { lte: now }, endsAt: { gt: now } },
      select: OFFER_SELECT,
      orderBy: [{ discountPercent: 'desc' }, { endsAt: 'asc' }],
    });
    const labOffers: LabOffer[] = rows
      .filter((row) => row.targetType === 'lab_test')
      .map((row) => ({
        id: row.id,
        titleAr: row.titleAr,
        titleEn: row.titleEn,
        endsAt: row.endsAt,
        discountPercent: Number(row.discountPercent.toString()),
        allLabTests: row.allLabTests,
        labTestIds: row.labTests.map((link) => link.labTestId),
      }));
    const mainTests = labOffers.length
      ? await this.prisma.labTest.findMany({
          where: { clinicId, active: true, isMain: true },
          orderBy: { nameEn: 'asc' },
          select: { id: true, nameAr: true, nameEn: true, price: true },
        })
      : [];
    return rows.map((row) => {
      const dto = this.toDto(row, now);
      const base = {
        id: dto.id,
        targetType: dto.targetType,
        titleAr: dto.titleAr,
        titleEn: dto.titleEn,
        descriptionAr: dto.descriptionAr,
        descriptionEn: dto.descriptionEn,
        imageUrl: dto.imageUrl,
        discountPercent: dto.discountPercent,
        endsAt: dto.endsAt,
        /** Book now shows on the patient site only for a doctor visit offer whose type has the toggle on (card 3). */
        bookNow: dto.bookNow,
      };
      if (row.targetType !== 'lab_test') return base;
      const tests = mainTests
        .filter((test) => offerForTest(labOffers, test.id)?.id === row.id)
        .map((test) => {
          const price = Number(test.price);
          return {
            id: test.id,
            nameAr: test.nameAr,
            nameEn: test.nameEn,
            price,
            finalPrice: Math.round(price * (1 - dto.discountPercent / 100) * 100) / 100,
          };
        });
      return { ...base, tests };
    });
  }

  async create(
    actor: AuthUser,
    fields: OfferFieldsDto,
    image: UploadedOfferImage | undefined,
    now = new Date(),
  ) {
    const input = this.parseFields(fields);
    const type = await this.resolveOfferType(actor.clinicId, fields.offerTypeId);
    if (type) input.targetType = type.kind as OfferTargetType;
    const check = checkOfferInput(input, now);
    if (!check.ok) throw new BadRequestException(check.reason);
    const scope = await this.checkLabTests(actor.clinicId, input);
    const specialtyIds = await this.offerSpecialtyIds(actor.clinicId, type, fields.specialtyIds);
    if (!image) throw new BadRequestException('Choose an image for the offer.');
    const imageCheck = checkOfferImage(image.buffer);
    if (!imageCheck.ok) throw new BadRequestException(imageCheck.reason);

    const id = randomUUID();
    const imagePath = offerImagePath(actor.clinicId, id, imageCheck.extension);
    await this.images.upload(imagePath, image.buffer, image.mimetype);

    let row: OfferRow;
    try {
      row = await this.prisma.offer.create({
        data: {
          id,
          clinicId: actor.clinicId,
          titleAr: input.titleAr.trim(),
          titleEn: input.titleEn.trim(),
          descriptionAr: input.descriptionAr.trim(),
          descriptionEn: input.descriptionEn.trim(),
          imagePath,
          discountPercent: input.discountPercent,
          targetType: input.targetType,
          offerTypeId: type?.id ?? null,
          allLabTests: scope.allLabTests,
          labTests: {
            create: scope.labTestIds.map((labTestId) => ({ clinicId: actor.clinicId, labTestId })),
          },
          offerSpecialties: {
            create: specialtyIds.map((specialtyId) => ({ clinicId: actor.clinicId, specialtyId })),
          },
          startsAt: input.startsAt,
          endsAt: input.endsAt,
          createdByUserId: actor.subjectId,
        },
        select: OFFER_SELECT,
      });
    } catch (err) {
      await this.images.remove(imagePath).catch(() => undefined);
      throw err;
    }
    await this.audit.record(actor, 'create', 'offers', row.id);
    return this.toDto(row, now);
  }

  /** Edits an offer before it starts (FR-O5). A new image replaces the old one. */
  async update(
    actor: AuthUser,
    id: string,
    fields: OfferFieldsDto,
    image: UploadedOfferImage | undefined,
    now = new Date(),
  ) {
    const current = await this.loadOffer(actor, id);
    if (!canEditOffer(current, now)) {
      throw new ConflictException(
        'This offer has started, so it can no longer be edited. You can end it or remove it.',
      );
    }
    const input = this.parseFields(fields);
    const type = await this.resolveOfferType(actor.clinicId, fields.offerTypeId);
    if (type) input.targetType = type.kind as OfferTargetType;
    const check = checkOfferInput(input, now);
    if (!check.ok) throw new BadRequestException(check.reason);
    const scope = await this.checkLabTests(actor.clinicId, input);
    const specialtyIds = await this.offerSpecialtyIds(actor.clinicId, type, fields.specialtyIds);

    let imagePath: string | undefined;
    if (image) {
      const imageCheck = checkOfferImage(image.buffer);
      if (!imageCheck.ok) throw new BadRequestException(imageCheck.reason);
      imagePath = offerImagePath(actor.clinicId, id, imageCheck.extension);
      await this.images.upload(imagePath, image.buffer, image.mimetype);
    }

    const result = await this.prisma.offer.updateMany({
      where: { id, clinicId: actor.clinicId, removedAt: null, startsAt: { gt: now } },
      data: {
        titleAr: input.titleAr.trim(),
        titleEn: input.titleEn.trim(),
        descriptionAr: input.descriptionAr.trim(),
        descriptionEn: input.descriptionEn.trim(),
        discountPercent: input.discountPercent,
        targetType: input.targetType,
        offerTypeId: type?.id ?? null,
        allLabTests: scope.allLabTests,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        ...(imagePath ? { imagePath } : {}),
      },
    });
    if (result.count === 0) {
      if (imagePath) await this.images.remove(imagePath).catch(() => undefined);
      throw new ConflictException(
        'This offer has started, so it can no longer be edited. You can end it or remove it.',
      );
    }
    // The lab tests the offer covers are replaced with the ones the form sent (card 12.13).
    await this.prisma.offerLabTest.deleteMany({ where: { offerId: id, clinicId: actor.clinicId } });
    if (scope.labTestIds.length > 0) {
      await this.prisma.offerLabTest.createMany({
        data: scope.labTestIds.map((labTestId) => ({
          clinicId: actor.clinicId,
          offerId: id,
          labTestId,
        })),
      });
    }
    // The specialties of the offer are replaced with the ones the form sent (card 3).
    await this.prisma.offerSpecialty.deleteMany({ where: { offerId: id, clinicId: actor.clinicId } });
    if (specialtyIds.length > 0) {
      await this.prisma.offerSpecialty.createMany({
        data: specialtyIds.map((specialtyId) => ({ clinicId: actor.clinicId, offerId: id, specialtyId })),
      });
    }
    if (imagePath && imagePath !== current.imagePath) {
      await this.images.remove(current.imagePath).catch(() => undefined);
    }
    await this.audit.record(actor, 'update', 'offers', id);
    return this.toDto(await this.loadOffer(actor, id), now);
  }

  /** Ends a running offer now (FR-O5). Bookings made during it keep their snapshot. */
  async end(actor: AuthUser, id: string, now = new Date()) {
    const current = await this.loadOffer(actor, id);
    if (!canEndOffer(current, now)) {
      throw new ConflictException('Only an offer that is running now can be ended.');
    }
    const result = await this.prisma.offer.updateMany({
      where: {
        id,
        clinicId: actor.clinicId,
        removedAt: null,
        startsAt: { lte: now },
        endsAt: { gt: now },
      },
      data: { endsAt: now },
    });
    if (result.count === 0) {
      throw new ConflictException('Only an offer that is running now can be ended.');
    }
    await this.audit.record(actor, 'update', 'offers', id);
    return this.toDto(await this.loadOffer(actor, id), now);
  }

  /** Removes an offer: it disappears at once, and its record stays for reports (FR-O5, D-189). */
  async remove(actor: AuthUser, id: string, now = new Date()) {
    const current = await this.loadOffer(actor, id);
    if (!canRemoveOffer(current)) {
      throw new ConflictException('This offer is already removed.');
    }
    const result = await this.prisma.offer.updateMany({
      where: { id, clinicId: actor.clinicId, removedAt: null },
      data: { removedAt: now },
    });
    if (result.count === 0) {
      throw new ConflictException('This offer is already removed.');
    }
    await this.audit.record(actor, 'delete', 'offers', id);
    return this.toDto(await this.loadOffer(actor, id), now);
  }

  private parseFields(fields: OfferFieldsDto): OfferInput {
    const discountPercent = Number(fields.discountPercent);
    return {
      titleAr: fields.titleAr,
      titleEn: fields.titleEn,
      descriptionAr: fields.descriptionAr,
      descriptionEn: fields.descriptionEn,
      discountPercent:
        Number.isFinite(discountPercent) && fields.discountPercent.trim() !== ''
          ? discountPercent
          : Number.NaN,
      // A form without a type is an appointment offer, as every offer was before D-231. A wrong value is refused by checkOfferInput.
      targetType: (fields.targetType?.trim() || DEFAULT_OFFER_TARGET_TYPE) as OfferTargetType,
      startsAt: new Date(fields.startsAt),
      endsAt: new Date(fields.endsAt),
      allLabTests: fields.allLabTests !== 'false',
      labTestIds: parseIds(fields.labTestIds),
    };
  }

  /** The offer type the form picked (card 3). Null for lab offers and older offers, which pick no type. */
  private async resolveOfferType(
    clinicId: string,
    raw: string | undefined,
  ): Promise<{ id: string; kind: string; askSpecialty: boolean } | null> {
    const id = raw?.trim();
    if (!id) return null;
    const type = await this.prisma.offerType.findFirst({
      where: { id, clinicId, removedAt: null },
      select: { id: true, kind: true, askSpecialty: true },
    });
    if (!type) throw new BadRequestException('Choose an offer type from the list.');
    return type;
  }

  /** The specialties this offer covers, when its type asks for them on each offer (card 3). */
  private async offerSpecialtyIds(
    clinicId: string,
    type: { askSpecialty: boolean } | null,
    raw: string | undefined,
  ): Promise<string[]> {
    if (!type || !type.askSpecialty) return [];
    const check = checkOfferSpecialties(parseIds(raw));
    if (!check.ok) throw new BadRequestException(check.reason);
    const found = await this.prisma.specialty.count({ where: { clinicId, id: { in: check.value } } });
    if (found !== check.value.length) throw new BadRequestException('Choose specialties from the list.');
    return check.value;
  }

  /** The active lab tests a lab offer names must all exist in this clinic (card 12.13). */
  private async checkLabTests(
    clinicId: string,
    input: OfferInput,
  ): Promise<{ allLabTests: boolean; labTestIds: string[] }> {
    const scope = labTestScope(input.targetType, input.allLabTests, input.labTestIds);
    if (scope.allLabTests) return scope;
    if (scope.labTestIds.length === 0) throw new BadRequestException(LAB_OFFER_NEEDS_TESTS);
    const found = await this.prisma.labTest.count({
      where: { clinicId, active: true, id: { in: scope.labTestIds } },
    });
    if (found !== scope.labTestIds.length)
      throw new BadRequestException('Choose lab tests from the list.');
    return scope;
  }

  /** The active lab tests of the clinic, for the offer form (card 12.13). */
  /** The lab tests the marketer can pick for a lab offer: the active tests on the main list (card D, D-306). */
  async labTestOptions(actor: AuthUser) {
    const items = await this.prisma.labTest.findMany({
      where: { clinicId: actor.clinicId, active: true, isMain: true },
      orderBy: { nameEn: 'asc' },
      select: { id: true, nameAr: true, nameEn: true },
    });
    return { items };
  }

  private async loadOffer(actor: AuthUser, id: string): Promise<OfferRow> {
    const row = await this.prisma.offer.findFirst({
      where: { id, clinicId: actor.clinicId },
      select: OFFER_SELECT,
    });
    if (!row) throw new NotFoundException('Offer not found.');
    return row;
  }

  private toDto(row: OfferRow, now: Date) {
    return {
      id: row.id,
      titleAr: row.titleAr,
      titleEn: row.titleEn,
      descriptionAr: row.descriptionAr,
      descriptionEn: row.descriptionEn,
      imagePath: row.imagePath,
      imageUrl: this.images.publicUrl(row.imagePath),
      discountPercent: Number(row.discountPercent.toString()),
      targetType: row.targetType,
      offerTypeId: row.offerTypeId,
      specialtyIds: row.offerSpecialties.map((link) => link.specialtyId),
      bookNow: offerBookNow(row.targetType, row.offerType),
      allLabTests: row.allLabTests,
      labTestIds: row.labTests.map((link) => link.labTestId),
      startsAt: row.startsAt.toISOString(),
      endsAt: row.endsAt.toISOString(),
      removedAt: row.removedAt ? row.removedAt.toISOString() : null,
      status: offerStatus(row, now),
    };
  }
}
