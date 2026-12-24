import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { offerTargetFor, checkOfferTypeInput } from '../offers/offer-type.rules';
import { PrismaService } from '../prisma/prisma.service';
import type { OfferTypeFieldsDto } from './dto/offer-type.dto';

const TYPE_SELECT = {
  id: true,
  nameAr: true,
  nameEn: true,
  specialtyId: true,
  bookNow: true,
  discountMode: true,
  specialty: { select: { nameAr: true, nameEn: true } },
} as const;

type TypeRow = {
  id: string;
  nameAr: string;
  nameEn: string;
  specialtyId: string | null;
  bookNow: boolean;
  discountMode: string;
  specialty: { nameAr: string; nameEn: string } | null;
};

function toDto(row: TypeRow) {
  return {
    id: row.id,
    nameAr: row.nameAr,
    nameEn: row.nameEn,
    specialtyId: row.specialtyId,
    specialtyNameAr: row.specialty?.nameAr ?? null,
    specialtyNameEn: row.specialty?.nameEn ?? null,
    /** appointment: a doctor visit type. general: no specialization (price, no discount). */
    targetType: offerTargetFor(row.specialtyId),
    bookNow: row.bookNow,
    discountMode: row.discountMode === 'amount' ? 'amount' : 'percent',
  };
}

/**
 * The offer types of the clinic (card 3). The marketer adds, edits and removes them here, and the offers page lists
 * them. A type has one specialization, or none for a general type. Removing a type hides it from the offers page,
 * and its offers keep running (removal is a soft delete, D-189).
 */
@Injectable()
export class OfferTypesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** The active offer types, and the clinic's specialties for the form. */
  async list(actor: AuthUser) {
    const [rows, specialties] = await Promise.all([
      this.prisma.offerType.findMany({
        where: { clinicId: actor.clinicId, removedAt: null },
        select: TYPE_SELECT,
        orderBy: { nameEn: 'asc' },
      }),
      this.prisma.specialty.findMany({
        where: { clinicId: actor.clinicId },
        orderBy: { nameEn: 'asc' },
        select: { id: true, nameAr: true, nameEn: true },
      }),
    ]);
    return { items: rows.map(toDto), specialties };
  }

  async create(actor: AuthUser, fields: OfferTypeFieldsDto) {
    const input = this.parse(fields);
    await this.checkSpecialty(actor.clinicId, input.specialtyId);
    const row = await this.prisma.offerType.create({
      data: {
        clinicId: actor.clinicId,
        nameAr: input.nameAr,
        nameEn: input.nameEn,
        specialtyId: input.specialtyId,
        bookNow: input.bookNow,
        discountMode: input.specialtyId === null ? 'percent' : input.discountMode,
      },
      select: TYPE_SELECT,
    });
    await this.audit.record(actor, 'create', 'offer_types', row.id);
    return toDto(row);
  }

  async update(actor: AuthUser, id: string, fields: OfferTypeFieldsDto) {
    const current = await this.load(actor, id);
    const input = this.parse(fields);
    await this.checkSpecialty(actor.clinicId, input.specialtyId);
    // A type with offers keeps its kind: an offer of a doctor visit type has a discount, a general one has a price.
    if ((current.specialtyId === null) !== (input.specialtyId === null)) {
      const used = await this.prisma.offer.count({
        where: { clinicId: actor.clinicId, offerTypeId: id },
      });
      if (used > 0) {
        throw new ConflictException(
          'This type has offers, so it cannot change between a doctor visit and a general type. Make a new type instead.',
        );
      }
    }
    // A type with offers keeps its discount kind: a percent offer and an amount offer cannot share one type.
    const discountMode = input.specialtyId === null ? 'percent' : (fields.discountMode ?? current.discountMode);
    if (discountMode !== current.discountMode) {
      const used = await this.prisma.offer.count({
        where: { clinicId: actor.clinicId, offerTypeId: id },
      });
      if (used > 0) {
        throw new ConflictException(
          'This type has offers, so its discount cannot change between percent and amount. Make a new type instead.',
        );
      }
    }
    const row = await this.prisma.offerType.update({
      where: { id },
      data: {
        nameAr: input.nameAr,
        nameEn: input.nameEn,
        specialtyId: input.specialtyId,
        bookNow: input.bookNow,
        discountMode,
      },
      select: TYPE_SELECT,
    });
    await this.audit.record(actor, 'update', 'offer_types', id);
    return toDto(row);
  }

  /** Hides a type from the offers page. Its offers keep their record and keep running. */
  async remove(actor: AuthUser, id: string, now = new Date()) {
    await this.load(actor, id);
    await this.prisma.offerType.update({ where: { id }, data: { removedAt: now } });
    await this.audit.record(actor, 'delete', 'offer_types', id);
  }

  private parse(fields: OfferTypeFieldsDto) {
    const check = checkOfferTypeInput({
      nameAr: fields.nameAr,
      nameEn: fields.nameEn,
      specialtyId: fields.specialtyId ?? null,
      bookNow: fields.bookNow ?? true,
      discountMode: fields.discountMode,
    });
    if (!check.ok) throw new BadRequestException(check.reason);
    return check.value;
  }

  private async checkSpecialty(clinicId: string, specialtyId: string | null): Promise<void> {
    if (specialtyId === null) return;
    const found = await this.prisma.specialty.count({ where: { clinicId, id: specialtyId } });
    if (found === 0) throw new BadRequestException('Choose a specialty from the list.');
  }

  private async load(actor: AuthUser, id: string) {
    const row = await this.prisma.offerType.findFirst({
      where: { id, clinicId: actor.clinicId, removedAt: null },
      select: { id: true, specialtyId: true, discountMode: true },
    });
    if (!row) throw new NotFoundException('Offer type not found.');
    return { ...row, discountMode: row.discountMode === 'amount' ? 'amount' : 'percent' };
  }
}
