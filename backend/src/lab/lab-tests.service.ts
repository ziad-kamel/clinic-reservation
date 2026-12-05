import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import type { LabTestDto } from './dto/lab-test.dto';

const NAME_TAKEN = 'A test with this English name already exists. Use a different name.';
const NAMES_REQUIRED = 'Enter the English and Arabic name of the test.';
const NOT_FOUND = 'Lab test not found.';

const SELECT = {
  id: true,
  nameAr: true,
  nameEn: true,
  price: true,
  unit: true,
  normalRangeMale: true,
  normalRangeFemale: true,
  active: true,
} as const;

interface TestRow {
  id: string;
  nameAr: string;
  nameEn: string;
  price: { toString(): string } | number;
  unit: string | null;
  normalRangeMale: string | null;
  normalRangeFemale: string | null;
  active: boolean;
}

export interface ManagedLabTest {
  id: string;
  nameAr: string;
  nameEn: string;
  price: number;
  unit: string | null;
  normalRangeMale: string | null;
  normalRangeFemale: string | null;
  active: boolean;
}

/** Trims a text value, and turns an empty one into null. */
export function clean(value: string | null | undefined): string | null {
  const text = value?.trim();
  return text ? text : null;
}

/** The stored fields of one test from the form. */
export function testFields(input: LabTestDto) {
  return {
    nameAr: input.nameAr.trim(),
    nameEn: input.nameEn.trim(),
    price: input.price,
    unit: clean(input.unit),
    normalRangeMale: clean(input.normalRangeMale),
    normalRangeFemale: clean(input.normalRangeFemale),
  };
}

function toView(row: TestRow): ManagedLabTest {
  return {
    id: row.id,
    nameAr: row.nameAr,
    nameEn: row.nameEn,
    price: Number(row.price),
    unit: row.unit,
    normalRangeMale: row.normalRangeMale,
    normalRangeFemale: row.normalRangeFemale,
    active: row.active,
  };
}

/**
 * The lab's test management page (card 12.8). Lab staff add, change, remove and restore tests. A removed test is not
 * offered for new bookings, but it is never deleted: each booking and its printed report keep the name and price it
 * was booked with (Ziad's decision on the card).
 */
@Injectable()
export class LabTestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Every test of the clinic, active first, then removed ones. */
  async list(clinicId: string): Promise<ManagedLabTest[]> {
    const rows = await this.prisma.labTest.findMany({
      where: { clinicId },
      orderBy: [{ active: 'desc' }, { nameEn: 'asc' }],
      select: SELECT,
    });
    return rows.map(toView);
  }

  async create(actor: AuthUser, input: LabTestDto): Promise<ManagedLabTest> {
    const fields = this.checkedFields(input);
    await this.assertNameFree(actor.clinicId, fields.nameEn);
    const row = await this.prisma.labTest.create({
      data: { clinicId: actor.clinicId, ...fields, active: true },
      select: SELECT,
    });
    await this.audit.record(actor, 'create', 'lab_tests', row.id);
    return toView(row);
  }

  async update(actor: AuthUser, id: string, input: LabTestDto): Promise<ManagedLabTest> {
    const current = await this.findOne(actor.clinicId, id);
    const fields = this.checkedFields(input);
    // A removed test is checked again when it is restored, so only an active test is checked here.
    if (current.active) {
      await this.assertNameFree(actor.clinicId, fields.nameEn, id);
    }
    const row = await this.prisma.labTest.update({ where: { id }, data: fields, select: SELECT });
    await this.audit.record(actor, 'update', 'lab_tests', id);
    return toView(row);
  }

  /** Removes a test from new bookings. The row stays, so past bookings and reports are unchanged. */
  async remove(actor: AuthUser, id: string): Promise<ManagedLabTest> {
    await this.findOne(actor.clinicId, id);
    const row = await this.prisma.labTest.update({
      where: { id },
      data: { active: false },
      select: SELECT,
    });
    await this.audit.record(actor, 'delete', 'lab_tests', id);
    return toView(row);
  }

  /** Puts a removed test back into new bookings. Refused if an active test now has the same English name. */
  async restore(actor: AuthUser, id: string): Promise<ManagedLabTest> {
    const current = await this.findOne(actor.clinicId, id);
    if (!current.active) {
      await this.assertNameFree(actor.clinicId, current.nameEn, id);
    }
    const row = await this.prisma.labTest.update({
      where: { id },
      data: { active: true },
      select: SELECT,
    });
    await this.audit.record(actor, 'update', 'lab_tests', id);
    return toView(row);
  }

  private checkedFields(input: LabTestDto) {
    const fields = testFields(input);
    if (!fields.nameAr || !fields.nameEn) {
      throw new BadRequestException(NAMES_REQUIRED);
    }
    return fields;
  }

  private async findOne(clinicId: string, id: string): Promise<ManagedLabTest> {
    const row = await this.prisma.labTest.findFirst({ where: { id, clinicId }, select: SELECT });
    if (!row) {
      throw new NotFoundException(NOT_FOUND);
    }
    return toView(row);
  }

  /** No two active tests of a clinic may share an English name, ignoring case. */
  private async assertNameFree(clinicId: string, nameEn: string, exceptId?: string): Promise<void> {
    const clash = await this.prisma.labTest.findFirst({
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
