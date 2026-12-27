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
  canEditRunningOffer,
  canEndOffer,
  canRemoveOffer,
  checkOfferImage,
  checkOfferInput,
  DEFAULT_OFFER_TARGET_TYPE,
  isLabPricing,
  LAB_OFFER_NEEDS_TESTS,
  labTestScope,
  offerImagePath,
  offerStatus,
  type LabTestPrice,
  type OfferInput,
  type OfferStatus,
  type OfferTargetType,
} from './offer.rules';
import { offerBookNow, offerTargetFor } from './offer-type.rules';
import { offerForTest, offerPriceFor, type LabOffer } from '../lab/lab.rules';
import { OFFER_IMAGE_STORE, type OfferImageStore } from './offer-image-store';
import type { OfferFieldsDto } from './dto/offer.dto';

export interface UploadedOfferImage {
  buffer: Buffer;
  mimetype: string;
}

/** A decimal column as a number. General offers have no discount, and offers without a price have no price. */
function decimalOrNull(value: { toString(): string } | null): number | null {
  return value === null ? null : Number(value.toString());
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

/** The typed prices of a price-per-test lab offer, from the form's JSON list (D-347). Anything else is no prices. */
function parseLabTestPrices(raw: string | undefined): LabTestPrice[] | undefined {
  if (!raw) return undefined;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return undefined;
    return parsed.flatMap((item): LabTestPrice[] => {
      if (typeof item !== 'object' || item === null) return [];
      const row = item as { labTestId?: unknown; price?: unknown };
      if (typeof row.labTestId !== 'string') return [];
      const price = typeof row.price === 'number' ? row.price : Number(row.price);
      return [{ labTestId: row.labTestId, price: Number.isFinite(price) ? price : Number.NaN }];
    });
  } catch {
    return undefined;
  }
}

/** A price offer covers exactly the tests it has a price for, and never the whole list (D-348). */
function applyLabPricing(input: OfferInput): OfferInput {
  if (input.targetType !== 'lab_test' || input.labPricing !== 'price') {
    return { ...input, labTestPrices: undefined };
  }
  const prices = input.labTestPrices ?? [];
  return {
    ...input,
    discountPercent: null,
    discountAmount: null,
    price: null,
    amountOff: false,
    allLabTests: false,
    labTestIds: prices.map((item) => item.labTestId),
  };
}

/**
 * A running offer keeps its money terms, type, lab tests, start and logged-in-only rule (D-368). The form's
 * values for those are ignored, so only the name, text, image and end date are taken from the form.
 */
function keepRunningTerms(input: OfferInput, current: OfferRow): OfferInput {
  const num = (value: { toString(): string } | null) => (value === null ? null : Number(value.toString()));
  return {
    ...input,
    startsAt: current.startsAt,
    targetType: current.targetType as OfferTargetType,
    offerTypeId: current.offerTypeId,
    discountPercent: num(current.discountPercent),
    discountAmount: num(current.discountAmount),
    amountOff: current.offerType?.discountMode === 'amount',
    price: num(current.price),
    allLabTests: current.allLabTests,
    labPricing: isLabPricing(current.labPricing) ? current.labPricing : 'percent',
    loggedInOnly: current.loggedInOnly,
    labTestIds: current.labTests.map((link) => link.labTestId),
    labTestPrices: current.labTests
      .filter((link) => link.price !== null)
      .map((link) => ({ labTestId: link.labTestId, price: Number(link.price?.toString()) })),
  };
}

/** The typed price of one test in a price offer, or null for a percent offer. */
function labPriceOf(input: OfferInput, labTestId: string): number | null {
  if (input.targetType !== 'lab_test' || input.labPricing !== 'price') return null;
  return input.labTestPrices?.find((item) => item.labTestId === labTestId)?.price ?? null;
}

/** The typed price of each test of a lab offer, by test id. Tests with no price are left out. */
function labTestPriceMap(links: { labTestId: string; price: { toString(): string } | null }[]) {
  return Object.fromEntries(
    links.filter((link) => link.price !== null).map((link) => [link.labTestId, Number(link.price?.toString())]),
  );
}

const OFFER_SELECT = {
  id: true,
  titleAr: true,
  titleEn: true,
  descriptionAr: true,
  descriptionEn: true,
  imagePath: true,
  discountPercent: true,
  discountAmount: true,
  price: true,
  targetType: true,
  offerTypeId: true,
  offerType: { select: { nameAr: true, nameEn: true, bookNow: true, discountMode: true, specialtyId: true } },
  allLabTests: true,
  labPricing: true,
  loggedInOnly: true,
  labTests: { select: { labTestId: true, price: true } },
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
  discountPercent: { toString(): string } | null;
  discountAmount: { toString(): string } | null;
  price: { toString(): string } | null;
  targetType: string;
  offerTypeId: string | null;
  offerType: { nameAr: string; nameEn: string; bookNow: boolean; discountMode: string; specialtyId: string | null } | null;
  allLabTests: boolean;
  labPricing: string;
  loggedInOnly: boolean;
  labTests: { labTestId: string; price: { toString(): string } | null }[];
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
      orderBy: [{ discountPercent: { sort: 'desc', nulls: 'last' } }, { endsAt: 'asc' }],
    });
    const labOffers: LabOffer[] = rows
      .filter((row) => row.targetType === 'lab_test')
      .map((row) => ({
        id: row.id,
        titleAr: row.titleAr,
        titleEn: row.titleEn,
        endsAt: row.endsAt,
        discountPercent: decimalOrNull(row.discountPercent) ?? 0,
        allLabTests: row.allLabTests,
        labTestIds: row.labTests.map((link) => link.labTestId),
        pricing: row.labPricing === 'price' ? 'price' : 'percent',
        testPrices: labTestPriceMap(row.labTests),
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
        discountAmount: dto.discountAmount,
        price: dto.price,
        bookNow: dto.bookNow,
        loggedInOnly: dto.loggedInOnly,
        endsAt: dto.endsAt,
      };
      // A doctor offer also names its specialization, so the booking popup lists only that specialization's doctors (D-355).
      if (row.targetType === 'appointment') return { ...base, specialtyId: row.offerType?.specialtyId ?? null };
      if (row.targetType !== 'lab_test') return base;
      const tests = mainTests
        .filter((test) => offerForTest(labOffers, { id: test.id, price: Number(test.price) })?.id === row.id)
        .map((test) => {
          const price = Number(test.price);
          const offer = labOffers.find((item) => item.id === row.id) ?? null;
          return {
            id: test.id,
            nameAr: test.nameAr,
            nameEn: test.nameEn,
            price,
            finalPrice: offerPriceFor(offer, test.id, price).finalPrice,
          };
        });
      // A price offer shows no percent: each test has its own typed price (D-347).
      return {
        ...base,
        discountPercent: row.labPricing === 'price' ? null : base.discountPercent,
        labPricing: dto.labPricing,
        tests,
      };
    });
  }

  async create(
    actor: AuthUser,
    fields: OfferFieldsDto,
    image: UploadedOfferImage | undefined,
    now = new Date(),
  ) {
    const input = await this.resolveInput(actor.clinicId, this.parseFields(fields));
    const check = checkOfferInput(input, now);
    if (!check.ok) throw new BadRequestException(check.reason);
    const scope = await this.checkLabTests(actor.clinicId, input);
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
          discountAmount: input.discountAmount,
          price: input.price,
          targetType: input.targetType,
          offerTypeId: input.offerTypeId,
          allLabTests: scope.allLabTests,
          labPricing: input.targetType === 'lab_test' ? (input.labPricing ?? 'percent') : 'percent',
          loggedInOnly: input.loggedInOnly === true,
          labTests: {
            create: scope.labTestIds.map((labTestId) => ({
              clinicId: actor.clinicId,
              labTestId,
              price: labPriceOf(input, labTestId),
            })),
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

  /**
   * Edits an upcoming offer in full (FR-O5), or a running offer in part (D-368): its name, text, image
   * and end date. A new image replaces the old one.
   */
  async update(
    actor: AuthUser,
    id: string,
    fields: OfferFieldsDto,
    image: UploadedOfferImage | undefined,
    now = new Date(),
    relaunch = false,
  ) {
    const current = await this.loadOffer(actor, id);
    if (relaunch && offerStatus(current, now) !== 'ended') {
      throw new ConflictException('Only an offer that has ended can be relaunched.');
    }
    const running = !relaunch && canEditRunningOffer(current, now);
    if (!relaunch && !running && !canEditOffer(current, now)) {
      throw new ConflictException('This offer has ended or been removed, so it can no longer be edited.');
    }
    const parsed = await this.resolveInput(actor.clinicId, this.parseFields(fields));
    const input = running ? keepRunningTerms(parsed, current) : parsed;
    const check = checkOfferInput(input, now);
    if (!check.ok) throw new BadRequestException(check.reason);
    if (relaunch && input.startsAt <= now) {
      throw new BadRequestException('The new start must be in the future.');
    }
    const scope = running
      ? { allLabTests: current.allLabTests, labTestIds: current.labTests.map((link) => link.labTestId) }
      : await this.checkLabTests(actor.clinicId, input);

    let imagePath: string | undefined;
    if (image) {
      const imageCheck = checkOfferImage(image.buffer);
      if (!imageCheck.ok) throw new BadRequestException(imageCheck.reason);
      imagePath = offerImagePath(actor.clinicId, id, imageCheck.extension);
      await this.images.upload(imagePath, image.buffer, image.mimetype);
    }

    const text = {
      titleAr: input.titleAr.trim(),
      titleEn: input.titleEn.trim(),
      descriptionAr: input.descriptionAr.trim(),
      descriptionEn: input.descriptionEn.trim(),
      endsAt: input.endsAt,
      ...(imagePath ? { imagePath } : {}),
    };
    // The money terms, type, lab tests and start only change before the offer starts.
    const terms = running
      ? {}
      : {
          discountPercent: input.discountPercent,
          discountAmount: input.discountAmount,
          price: input.price,
          targetType: input.targetType,
          offerTypeId: input.offerTypeId,
          allLabTests: scope.allLabTests,
          labPricing: input.targetType === 'lab_test' ? (input.labPricing ?? 'percent') : 'percent',
          loggedInOnly: input.loggedInOnly === true,
          startsAt: input.startsAt,
        };

    const result = await this.prisma.offer.updateMany({
      where: running
        ? { id, clinicId: actor.clinicId, removedAt: null, endsAt: { gt: now } }
        : relaunch
          ? { id, clinicId: actor.clinicId, removedAt: null, endsAt: { lte: now } }
          : { id, clinicId: actor.clinicId, removedAt: null, startsAt: { gt: now } },
      data: { ...text, ...terms },
    });
    if (result.count === 0) {
      if (imagePath) await this.images.remove(imagePath).catch(() => undefined);
      throw new ConflictException(
        running
          ? 'This offer has ended, so it can no longer be edited.'
          : relaunch
            ? 'This offer is running again or has been removed, so it cannot be relaunched.'
            : 'This offer has started, so it can no longer be edited. You can end it or remove it.',
      );
    }
    if (!running) {
      // The lab tests the offer covers are replaced with the ones the form sent (card 12.13).
      await this.prisma.offerLabTest.deleteMany({ where: { offerId: id, clinicId: actor.clinicId } });
      if (scope.labTestIds.length > 0) {
        await this.prisma.offerLabTest.createMany({
          data: scope.labTestIds.map((labTestId) => ({
            clinicId: actor.clinicId,
            offerId: id,
            labTestId,
            price: labPriceOf(input, labTestId),
          })),
        });
      }
    }
    if (imagePath && imagePath !== current.imagePath) {
      await this.images.remove(current.imagePath).catch(() => undefined);
    }
    await this.audit.record(actor, 'update', 'offers', id);
    return this.toDto(await this.loadOffer(actor, id), now);
  }

  /**
   * Runs an ended offer again (D-370): the same offer gets new dates, and the form's other data. Past
   * bookings keep their own price snapshot.
   */
  async relaunch(
    actor: AuthUser,
    id: string,
    fields: OfferFieldsDto,
    image: UploadedOfferImage | undefined,
    now = new Date(),
  ) {
    return this.update(actor, id, fields, image, now, true);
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
    const price = fields.price?.trim() ? Number(fields.price) : null;
    return {
      titleAr: fields.titleAr,
      titleEn: fields.titleEn,
      descriptionAr: fields.descriptionAr,
      descriptionEn: fields.descriptionEn,
      discountPercent:
        Number.isFinite(discountPercent) && fields.discountPercent?.trim() !== ''
          ? discountPercent
          : Number.NaN,
      discountAmount:
        fields.discountAmount?.trim() && Number.isFinite(Number(fields.discountAmount))
          ? Number(fields.discountAmount)
          : Number.NaN,
      amountOff: false,
      price: price !== null && Number.isFinite(price) ? price : Number.NaN,
      // A form without a type is an appointment offer, as every offer was before D-231. A wrong value is refused by checkOfferInput.
      targetType: (fields.targetType?.trim() || DEFAULT_OFFER_TARGET_TYPE) as OfferTargetType,
      offerTypeId: fields.offerTypeId?.trim() || null,
      startsAt: new Date(fields.startsAt),
      endsAt: new Date(fields.endsAt),
      allLabTests: fields.allLabTests !== 'false',
      loggedInOnly: fields.loggedInOnly === 'true',
      labTestIds: parseIds(fields.labTestIds),
      labPricing: isLabPricing(fields.labPricing) ? fields.labPricing : 'percent',
      labTestPrices: parseLabTestPrices(fields.labTestPrices),
    };
  }

  /**
   * An offer made from an offer type takes its kind from the type: a type with a specialization is a doctor visit
   * (percent off), one without is general (a price). A general offer has no discount, and a doctor visit offer has
   * no price. Lab offers and offers made without a type keep the kind they were sent with.
   */
  private async resolveInput(clinicId: string, input: OfferInput): Promise<OfferInput> {
    return applyLabPricing(await this.resolveType(clinicId, input));
  }

  private async resolveType(clinicId: string, input: OfferInput): Promise<OfferInput> {
    if (input.offerTypeId === null) {
      if (input.targetType === 'general') {
        throw new BadRequestException('Choose an offer type from the list.');
      }
      return { ...input, price: null, discountAmount: null, amountOff: false };
    }
    const type = await this.prisma.offerType.findFirst({
      where: { id: input.offerTypeId, clinicId, removedAt: null },
      select: { id: true, specialtyId: true, discountMode: true },
    });
    if (!type) throw new BadRequestException('Choose an offer type from the list.');
    const targetType = offerTargetFor(type.specialtyId);
    if (targetType === 'general') {
      return {
        ...input,
        targetType,
        offerTypeId: type.id,
        discountPercent: null,
        discountAmount: null,
        amountOff: false,
      };
    }
    // A doctor visit type takes either a percent or a fixed amount, as the type says (card 3 follow-up).
    const amountOff = type.discountMode === 'amount';
    return amountOff
      ? { ...input, targetType, offerTypeId: type.id, price: null, discountPercent: null, amountOff }
      : { ...input, targetType, offerTypeId: type.id, price: null, discountAmount: null, amountOff };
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
      select: { id: true, nameAr: true, nameEn: true, price: true },
    });
    return { items: items.map((item) => ({ ...item, price: Number(item.price) })) };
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
      discountPercent: decimalOrNull(row.discountPercent),
      discountAmount: decimalOrNull(row.discountAmount),
      price: decimalOrNull(row.price),
      targetType: row.targetType,
      offerTypeId: row.offerTypeId,
      offerTypeNameAr: row.offerType?.nameAr ?? null,
      offerTypeNameEn: row.offerType?.nameEn ?? null,
      discountMode: row.offerType?.discountMode === 'amount' ? 'amount' : 'percent',
      bookNow: offerBookNow(row.targetType, row.offerType),
      loggedInOnly: row.loggedInOnly,
      allLabTests: row.allLabTests,
      labTestIds: row.labTests.map((link) => link.labTestId),
      labPricing: row.labPricing === 'price' ? 'price' : 'percent',
      labTestPrices: row.labTests.map((link) => ({
        labTestId: link.labTestId,
        price: decimalOrNull(link.price),
      })),
      startsAt: row.startsAt.toISOString(),
      endsAt: row.endsAt.toISOString(),
      removedAt: row.removedAt ? row.removedAt.toISOString() : null,
      status: offerStatus(row, now),
    };
  }
}
