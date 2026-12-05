import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { clean } from './lab-tests.service';

const NAMES_REQUIRED = 'Enter the name in English and in Arabic.';
const NAME_TAKEN = 'A chronic disease with this English name is already on the list.';
const NOT_FOUND = 'Chronic disease not found.';

const SELECT = { id: true, nameAr: true, nameEn: true, active: true } as const;

export interface ChronicDiseaseView {
  id: string;
  nameAr: string;
  nameEn: string;
  active: boolean;
}

export interface ChronicDiseaseInput {
  nameAr: string;
  nameEn: string;
}

/**
 * The chronic diseases the lab keeps a list of, picked on a lab booking (card 12.12). Lab staff add, change, remove and
 * restore them. A removed one is not offered on new bookings, but past bookings keep the names they were booked with.
 */
@Injectable()
export class LabChronicDiseasesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Every disease, the removed ones too, for the management page. */
  async list(clinicId: string): Promise<ChronicDiseaseView[]> {
    const rows = await this.prisma.labChronicDisease.findMany({
      where: { clinicId },
      orderBy: [{ active: 'desc' }, { nameEn: 'asc' }],
      select: SELECT,
    });
    return rows;
  }

  /** The diseases that can be picked on a booking now. */
  async activeList(clinicId: string): Promise<{ id: string; nameAr: string; nameEn: string }[]> {
    return this.prisma.labChronicDisease.findMany({
      where: { clinicId, active: true },
      orderBy: { nameEn: 'asc' },
      select: { id: true, nameAr: true, nameEn: true },
    });
  }

  async create(actor: AuthUser, input: ChronicDiseaseInput): Promise<ChronicDiseaseView> {
    const fields = this.checkedFields(input);
    await this.assertNameFree(actor.clinicId, fields.nameEn);
    const row = await this.prisma.labChronicDisease.create({
      data: { clinicId: actor.clinicId, ...fields, active: true },
      select: SELECT,
    });
    await this.audit.record(actor, 'create', 'lab_chronic_diseases', row.id);
    return row;
  }

  async update(
    actor: AuthUser,
    id: string,
    input: ChronicDiseaseInput,
  ): Promise<ChronicDiseaseView> {
    const current = await this.findOne(actor.clinicId, id);
    const fields = this.checkedFields(input);
    if (current.active) {
      await this.assertNameFree(actor.clinicId, fields.nameEn, id);
    }
    const row = await this.prisma.labChronicDisease.update({
      where: { id },
      data: fields,
      select: SELECT,
    });
    await this.audit.record(actor, 'update', 'lab_chronic_diseases', id);
    return row;
  }

  /** Takes a disease off new bookings. Past bookings keep it. */
  async remove(actor: AuthUser, id: string): Promise<ChronicDiseaseView> {
    await this.findOne(actor.clinicId, id);
    const row = await this.prisma.labChronicDisease.update({
      where: { id },
      data: { active: false },
      select: SELECT,
    });
    await this.audit.record(actor, 'update', 'lab_chronic_diseases', id);
    return row;
  }

  /** Puts a removed disease back. Refused if an active one now has the same English name. */
  async restore(actor: AuthUser, id: string): Promise<ChronicDiseaseView> {
    const current = await this.findOne(actor.clinicId, id);
    if (!current.active) {
      await this.assertNameFree(actor.clinicId, current.nameEn, id);
    }
    const row = await this.prisma.labChronicDisease.update({
      where: { id },
      data: { active: true },
      select: SELECT,
    });
    await this.audit.record(actor, 'update', 'lab_chronic_diseases', id);
    return row;
  }

  private checkedFields(input: ChronicDiseaseInput) {
    const nameAr = clean(input.nameAr);
    const nameEn = clean(input.nameEn);
    if (!nameAr || !nameEn) {
      throw new BadRequestException(NAMES_REQUIRED);
    }
    return { nameAr, nameEn };
  }

  private async findOne(clinicId: string, id: string) {
    const row = await this.prisma.labChronicDisease.findFirst({
      where: { id, clinicId },
      select: SELECT,
    });
    if (!row) {
      throw new NotFoundException(NOT_FOUND);
    }
    return row;
  }

  /** No two active diseases of a clinic may share an English name, ignoring case. */
  private async assertNameFree(clinicId: string, nameEn: string, exceptId?: string): Promise<void> {
    const clash = await this.prisma.labChronicDisease.findFirst({
      where: {
        clinicId,
        active: true,
        nameEn: { equals: nameEn, mode: 'insensitive' },
        ...(exceptId ? { id: { not: exceptId } } : {}),
      },
      select: { id: true },
    });
    if (clash) {
      throw new ConflictException(NAME_TAKEN);
    }
  }
}
