import { randomUUID } from 'node:crypto';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { checkOfferTypeInput, type OfferTypeInput } from '../offers/offer-type.rules';
import type { OfferTypeDto } from './dto/offer-type.dto';

const OFFER_TYPE_SELECT = {
  id: true,
  kind: true,
  nameAr: true,
  nameEn: true,
  infoAr: true,
  infoEn: true,
  bookNow: true,
  askSpecialty: true,
  specialties: { select: { specialty: { select: { id: true, nameAr: true, nameEn: true } } } },
} as const;

type OfferTypeRow = {
  id: string;
  kind: string;
  nameAr: string;
  nameEn: string;
  infoAr: string;
  infoEn: string;
  bookNow: boolean;
  askSpecialty: boolean;
  specialties: { specialty: { id: string; nameAr: string; nameEn: string } }[];
};

/** The offer types of the clinic (card 3): the marketer adds, edits, and removes them, and sets Book now. */
@Injectable()
export class OfferTypesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Active offer types, plus the clinic's specialties for the doctor visit form. */
  async list(actor: AuthUser) {
    const [rows, specialties] = await Promise.all([
      this.prisma.offerType.findMany({
        where: { clinicId: actor.clinicId, removedAt: null },
        select: OFFER_TYPE_SELECT,
        orderBy: [{ kind: 'asc' }, { createdAt: 'asc' }],
      }),
      this.prisma.specialty.findMany({
        where: { clinicId: actor.clinicId },
        orderBy: { nameEn: 'asc' },
        select: { id: true, nameAr: true, nameEn: true },
      }),
    ]);
    return { items: rows.map((row) => this.toDto(row)), specialties };
  }

  async create(actor: AuthUser, dto: OfferTypeDto) {
    const check = checkOfferTypeInput(dto);
    if (!check.ok) throw new BadRequestException(check.reason);
    await this.checkSpecialties(actor.clinicId, check.value.specialtyIds);
    const id = randomUUID();
    const row = await this.prisma.offerType.create({
      data: this.fields(actor.clinicId, id, check.value),
      select: OFFER_TYPE_SELECT,
    });
    await this.audit.record(actor, 'create', 'offer_types', row.id);
    return this.toDto(row);
  }

  async update(actor: AuthUser, id: string, dto: OfferTypeDto) {
    await this.load(actor, id);
    const check = checkOfferTypeInput(dto);
    if (!check.ok) throw new BadRequestException(check.reason);
    await this.checkSpecialties(actor.clinicId, check.value.specialtyIds);
    const { specialtyIds, ...fields } = check.value;
    // The kind of an existing type does not change: an offer may already be tied to it, so it is not written here.
    await this.prisma.offerType.updateMany({
      where: { id, clinicId: actor.clinicId, removedAt: null },
      data: {
        nameAr: fields.nameAr,
        nameEn: fields.nameEn,
        infoAr: fields.infoAr,
        infoEn: fields.infoEn,
        bookNow: fields.bookNow,
        askSpecialty: fields.askSpecialty,
      },
    });
    await this.prisma.offerTypeSpecialty.deleteMany({ where: { offerTypeId: id, clinicId: actor.clinicId } });
    if (specialtyIds.length > 0) {
      await this.prisma.offerTypeSpecialty.createMany({
        data: specialtyIds.map((specialtyId) => ({ clinicId: actor.clinicId, offerTypeId: id, specialtyId })),
      });
    }
    await this.audit.record(actor, 'update', 'offer_types', id);
    return this.toDto(await this.load(actor, id));
  }

  /** Removes an offer type. Its record stays, so offers that used it keep their details. */
  async remove(actor: AuthUser, id: string, now = new Date()) {
    await this.load(actor, id);
    await this.prisma.offerType.updateMany({
      where: { id, clinicId: actor.clinicId, removedAt: null },
      data: { removedAt: now },
    });
    await this.audit.record(actor, 'delete', 'offer_types', id);
  }

  private fields(clinicId: string, id: string, value: OfferTypeInput) {
    const { specialtyIds, ...rest } = value;
    return {
      ...rest,
      id,
      clinicId,
      specialties: {
        create: specialtyIds.map((specialtyId) => ({ clinicId, specialtyId })),
      },
    };
  }

  /** Every specialty must belong to this clinic. */
  private async checkSpecialties(clinicId: string, specialtyIds: string[]) {
    if (specialtyIds.length === 0) return;
    const found = await this.prisma.specialty.count({ where: { clinicId, id: { in: specialtyIds } } });
    if (found !== specialtyIds.length) {
      throw new BadRequestException('Choose specialties from the list.');
    }
  }

  private async load(actor: AuthUser, id: string): Promise<OfferTypeRow> {
    const row = await this.prisma.offerType.findFirst({
      where: { id, clinicId: actor.clinicId, removedAt: null },
      select: OFFER_TYPE_SELECT,
    });
    if (!row) throw new NotFoundException('Offer type not found.');
    return row;
  }

  private toDto(row: OfferTypeRow) {
    return {
      id: row.id,
      kind: row.kind,
      nameAr: row.nameAr,
      nameEn: row.nameEn,
      infoAr: row.infoAr,
      infoEn: row.infoEn,
      bookNow: row.bookNow,
      askSpecialty: row.askSpecialty,
      specialties: row.specialties.map((link) => link.specialty),
    };
  }
}
