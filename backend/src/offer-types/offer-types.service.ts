import { randomUUID } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { checkOfferTypeInput } from '../offers/offer-type.rules';
import type { OfferTypeDto } from './dto/offer-type.dto';

const OFFER_TYPE_SELECT = {
  id: true,
  kind: true,
  specialtyId: true,
  nameAr: true,
  nameEn: true,
  bookNow: true,
  specialty: { select: { nameAr: true, nameEn: true } },
} as const;

type OfferTypeRow = {
  id: string;
  kind: string;
  specialtyId: string | null;
  nameAr: string | null;
  nameEn: string | null;
  bookNow: boolean;
  specialty: { nameAr: string; nameEn: string } | null;
};

/** The offer types of the clinic (card 3): the marketer adds, edits, and removes them, and sets Book now. */
@Injectable()
export class OfferTypesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Active offer types, plus the clinic's specialties for the appointment form. */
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
    await this.checkSpecialty(actor.clinicId, check.value.specialtyId, null);
    const row = await this.prisma.offerType.create({
      data: {
        id: randomUUID(),
        clinicId: actor.clinicId,
        ...check.value,
      },
      select: OFFER_TYPE_SELECT,
    });
    await this.audit.record(actor, 'create', 'offer_types', row.id);
    return this.toDto(row);
  }

  async update(actor: AuthUser, id: string, dto: OfferTypeDto) {
    const current = await this.load(actor, id);
    const check = checkOfferTypeInput(dto);
    if (!check.ok) throw new BadRequestException(check.reason);
    await this.checkSpecialty(actor.clinicId, check.value.specialtyId, id);
    const result = await this.prisma.offerType.updateMany({
      where: { id, clinicId: actor.clinicId, removedAt: null },
      data: check.value,
    });
    if (result.count === 0) throw new NotFoundException('Offer type not found.');
    await this.audit.record(actor, 'update', 'offer_types', current.id);
    return this.toDto(await this.load(actor, id));
  }

  /** Removes an offer type. Offers that used it keep their own details (the type link is cleared by the database). */
  async remove(actor: AuthUser, id: string, now = new Date()) {
    await this.load(actor, id);
    const result = await this.prisma.offerType.updateMany({
      where: { id, clinicId: actor.clinicId, removedAt: null },
      data: { removedAt: now },
    });
    if (result.count === 0) throw new ConflictException('This offer type is already removed.');
    await this.audit.record(actor, 'delete', 'offer_types', id);
  }

  private async checkSpecialty(clinicId: string, specialtyId: string | null, exceptId: string | null) {
    if (!specialtyId) return;
    const specialty = await this.prisma.specialty.findFirst({ where: { id: specialtyId, clinicId }, select: { id: true } });
    if (!specialty) throw new BadRequestException('Choose a specialty from the list.');
    const taken = await this.prisma.offerType.findFirst({
      where: {
        clinicId,
        kind: 'appointment',
        specialtyId,
        removedAt: null,
        ...(exceptId ? { NOT: { id: exceptId } } : {}),
      },
      select: { id: true },
    });
    if (taken) throw new ConflictException('This specialty already has a doctor visit offer type.');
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
      specialtyId: row.specialtyId,
      specialtyNameAr: row.specialty?.nameAr ?? null,
      specialtyNameEn: row.specialty?.nameEn ?? null,
      nameAr: row.nameAr,
      nameEn: row.nameEn,
      bookNow: row.bookNow,
    };
  }
}
