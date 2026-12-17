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
import { isLabFormula, LAB_FORMULAS, type LabFormula } from './lab-formulas';

const NAME_TAKEN = 'A test with this English name already exists. Use a different name.';
const NAMES_REQUIRED = 'Enter the English and Arabic name of the test.';
const NOT_FOUND = 'Lab test not found.';
const IN_USE =
  'A calculated test uses this test. Change that calculated test first, then remove this one.';

const SELECT = {
  id: true,
  nameAr: true,
  nameEn: true,
  price: true,
  unit: true,
  normalRangeMale: true,
  normalRangeFemale: true,
  kind: true,
  formula: true,
  outsourced: true,
  isMain: true,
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
  kind: string;
  formula: string | null;
  outsourced: boolean;
  isMain: boolean;
  active: boolean;
}

export type LabTestKind = 'single' | 'panel' | 'calculated';

export interface ManagedLabTest {
  id: string;
  nameAr: string;
  nameEn: string;
  price: number;
  unit: string | null;
  normalRangeMale: string | null;
  normalRangeFemale: string | null;
  kind: LabTestKind;
  formula: LabFormula | null;
  /** A lab-to-lab test: the clinic lab cannot run it, so another lab does (card 12.11). */
  outsourced: boolean;
  /** On the main list that staff and marketers see (card B). */
  main: boolean;
  /** The tests under a panel (card 12.10). */
  panelTestIds: string[];
  /** The tests a calculated test takes its values from, in the order its formula uses them. */
  sourceTestIds: string[];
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

/**
 * Checks what the form says about a test's kind (card 12.10). A panel needs tests under it. A calculated test needs
 * one fixed formula and exactly the number of source tests that formula takes. Nothing else may be set.
 */
export function structureOf(input: LabTestDto): {
  kind: LabTestKind;
  formula: LabFormula | null;
  panelTestIds: string[];
  sourceTestIds: string[];
} {
  const kind = input.kind ?? 'single';
  const panelTestIds = [...new Set(input.panelTestIds ?? [])];
  const sourceTestIds = [...new Set(input.sourceTestIds ?? [])];
  if (kind === 'panel') {
    if (panelTestIds.length === 0) {
      throw new BadRequestException('Choose at least one test for the panel.');
    }
    if (input.formula || sourceTestIds.length > 0) {
      throw new BadRequestException('A panel has no formula. Choose its tests only.');
    }
    return { kind, formula: null, panelTestIds, sourceTestIds: [] };
  }
  if (kind === 'calculated') {
    if (!isLabFormula(input.formula)) {
      throw new BadRequestException('Choose the formula for this calculated test.');
    }
    const needed = LAB_FORMULAS[input.formula].inputs;
    if (sourceTestIds.length !== needed || (input.sourceTestIds ?? []).length !== needed) {
      throw new BadRequestException(`This formula needs exactly ${needed} different tests.`);
    }
    if (panelTestIds.length > 0) {
      throw new BadRequestException('A calculated test has no tests under it.');
    }
    return { kind, formula: input.formula, panelTestIds: [], sourceTestIds };
  }
  if (panelTestIds.length > 0 || sourceTestIds.length > 0 || input.formula) {
    throw new BadRequestException('A single test has no panel tests, formula or source tests.');
  }
  return { kind: 'single', formula: null, panelTestIds: [], sourceTestIds: [] };
}

function toView(row: TestRow, panelTestIds: string[], sourceTestIds: string[]): ManagedLabTest {
  return {
    id: row.id,
    nameAr: row.nameAr,
    nameEn: row.nameEn,
    price: Number(row.price),
    unit: row.unit,
    normalRangeMale: row.normalRangeMale,
    normalRangeFemale: row.normalRangeFemale,
    kind: row.kind as LabTestKind,
    formula: isLabFormula(row.formula) ? row.formula : null,
    outsourced: row.outsourced,
    main: row.isMain,
    panelTestIds,
    sourceTestIds,
    active: row.active,
  };
}

/** One test on the main list, as staff and marketers see it (card B). */
export interface MainLabTest {
  id: string;
  nameAr: string;
  nameEn: string;
  price: number;
}

/**
 * The lab's test management page (card 12.8), with panels and calculated tests (card 12.10). Lab staff add, change,
 * remove and restore tests. A removed test is not offered for new bookings, but it is never deleted: each booking and
 * its printed report keep the name and price it was booked with (Ziad's decision on the card).
 */
@Injectable()
export class LabTestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Every test of the clinic, active first, then removed ones, with the tests under each panel. */
  async list(clinicId: string): Promise<ManagedLabTest[]> {
    const [rows, members, inputs] = await Promise.all([
      this.prisma.labTest.findMany({
        where: { clinicId },
        orderBy: [{ active: 'desc' }, { nameEn: 'asc' }],
        select: SELECT,
      }),
      this.prisma.labPanelItem.findMany({
        where: { clinicId },
        select: { panelId: true, testId: true },
      }),
      this.prisma.labFormulaInput.findMany({
        where: { clinicId },
        orderBy: { position: 'asc' },
        select: { calculatedTestId: true, sourceTestId: true },
      }),
    ]);
    return rows.map((row) =>
      toView(
        row,
        members.filter((m) => m.panelId === row.id).map((m) => m.testId),
        inputs.filter((i) => i.calculatedTestId === row.id).map((i) => i.sourceTestId),
      ),
    );
  }

  async create(
    actor: AuthUser,
    input: LabTestDto,
    options: { outsourced?: boolean } = {},
  ): Promise<ManagedLabTest> {
    const fields = this.checkedFields(input);
    const structure = structureOf(input);
    await this.assertNameFree(actor.clinicId, fields.nameEn);
    await this.assertStructure(actor.clinicId, structure, null);
    const row = await this.prisma.$transaction(async (tx) => {
      const created = await tx.labTest.create({
        data: {
          clinicId: actor.clinicId,
          ...fields,
          kind: structure.kind,
          formula: structure.formula,
          outsourced: options.outsourced === true,
          active: true,
        },
        select: SELECT,
      });
      await this.writeStructure(tx, actor.clinicId, created.id, structure);
      return created;
    });
    await this.audit.record(actor, 'create', 'lab_tests', row.id);
    return this.viewOf(actor.clinicId, row);
  }

  /** A lab-to-lab test, added from the booking screen (card 12.11). It is a single test, saved like any other. */
  async createOutside(actor: AuthUser, input: LabTestDto): Promise<ManagedLabTest> {
    if ((input.kind ?? 'single') !== 'single') {
      throw new BadRequestException('A lab-to-lab test is a single test.');
    }
    return this.create(actor, input, { outsourced: true });
  }

  async update(actor: AuthUser, id: string, input: LabTestDto): Promise<ManagedLabTest> {
    const current = await this.findOne(actor.clinicId, id);
    const fields = this.checkedFields(input);
    const structure = structureOf(input);
    // A removed test is checked again when it is restored, so only an active test is checked here.
    if (current.active) {
      await this.assertNameFree(actor.clinicId, fields.nameEn, id);
    }
    await this.assertStructure(actor.clinicId, structure, id);
    if (structure.kind !== 'single' && (await this.isSourceOfCalculated(actor.clinicId, id))) {
      throw new ConflictException(IN_USE);
    }
    const row = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.labTest.update({
        where: { id },
        data: { ...fields, kind: structure.kind, formula: structure.formula },
        select: SELECT,
      });
      await tx.labPanelItem.deleteMany({ where: { panelId: id, clinicId: actor.clinicId } });
      await tx.labFormulaInput.deleteMany({
        where: { calculatedTestId: id, clinicId: actor.clinicId },
      });
      await this.writeStructure(tx, actor.clinicId, id, structure);
      return updated;
    });
    await this.audit.record(actor, 'update', 'lab_tests', id);
    return this.viewOf(actor.clinicId, row);
  }

  /** Removes a test from new bookings. The row stays, so past bookings and reports are unchanged. */
  async remove(actor: AuthUser, id: string): Promise<ManagedLabTest> {
    await this.findOne(actor.clinicId, id);
    if (await this.isSourceOfCalculated(actor.clinicId, id)) {
      throw new ConflictException(IN_USE);
    }
    const row = await this.prisma.labTest.update({
      where: { id },
      data: { active: false },
      select: SELECT,
    });
    await this.audit.record(actor, 'delete', 'lab_tests', id);
    return this.viewOf(actor.clinicId, row);
  }

  /** Adds a test to the main list or takes it off (card B, D-302). A removed test cannot be added. */
  async setMain(actor: AuthUser, id: string, main: boolean): Promise<ManagedLabTest> {
    const current = await this.findOne(actor.clinicId, id);
    if (main && !current.active) {
      throw new ConflictException('Restore this test before adding it to the main list.');
    }
    const row = await this.prisma.labTest.update({
      where: { id },
      data: { isMain: main },
      select: SELECT,
    });
    await this.audit.record(actor, 'update', 'lab_tests', id);
    return this.viewOf(actor.clinicId, row);
  }

  /** The main list staff and marketers see: active main tests only, by English name (card B). */
  async mainList(clinicId: string): Promise<MainLabTest[]> {
    const rows = await this.prisma.labTest.findMany({
      where: { clinicId, active: true, isMain: true },
      orderBy: { nameEn: 'asc' },
      select: { id: true, nameAr: true, nameEn: true, price: true },
    });
    return rows.map((row) => ({
      id: row.id,
      nameAr: row.nameAr,
      nameEn: row.nameEn,
      price: Number(row.price),
    }));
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
    return this.viewOf(actor.clinicId, row);
  }

  private checkedFields(input: LabTestDto) {
    const fields = testFields(input);
    if (!fields.nameAr || !fields.nameEn) {
      throw new BadRequestException(NAMES_REQUIRED);
    }
    return fields;
  }

  /** The tests a panel or a calculated test points to must be active single tests of this clinic. */
  private async assertStructure(
    clinicId: string,
    structure: ReturnType<typeof structureOf>,
    selfId: string | null,
  ): Promise<void> {
    const ids = [...structure.panelTestIds, ...structure.sourceTestIds];
    if (ids.includes(selfId ?? '')) {
      throw new BadRequestException('A test cannot be part of itself.');
    }
    if (ids.length === 0) return;
    const found = await this.prisma.labTest.findMany({
      where: { id: { in: ids }, clinicId, active: true, kind: 'single' },
      select: { id: true },
    });
    if (found.length !== ids.length) {
      throw new BadRequestException(
        'Each test under a panel or used by a formula must be an active single test.',
      );
    }
  }

  private async writeStructure(
    tx: Pick<PrismaService, 'labPanelItem' | 'labFormulaInput'>,
    clinicId: string,
    testId: string,
    structure: ReturnType<typeof structureOf>,
  ): Promise<void> {
    if (structure.panelTestIds.length > 0) {
      await tx.labPanelItem.createMany({
        data: structure.panelTestIds.map((memberId) => ({
          clinicId,
          panelId: testId,
          testId: memberId,
        })),
      });
    }
    if (structure.sourceTestIds.length > 0) {
      await tx.labFormulaInput.createMany({
        data: structure.sourceTestIds.map((sourceId, position) => ({
          clinicId,
          calculatedTestId: testId,
          sourceTestId: sourceId,
          position,
        })),
      });
    }
  }

  /** True when an active calculated test takes its value from this test. */
  private async isSourceOfCalculated(clinicId: string, testId: string): Promise<boolean> {
    const uses = await this.prisma.labFormulaInput.findMany({
      where: { clinicId, sourceTestId: testId },
      select: { calculatedTestId: true },
    });
    if (uses.length === 0) return false;
    const active = await this.prisma.labTest.count({
      where: { clinicId, active: true, id: { in: uses.map((u) => u.calculatedTestId) } },
    });
    return active > 0;
  }

  private async viewOf(clinicId: string, row: TestRow): Promise<ManagedLabTest> {
    const [members, inputs] = await Promise.all([
      this.prisma.labPanelItem.findMany({
        where: { clinicId, panelId: row.id },
        select: { testId: true },
      }),
      this.prisma.labFormulaInput.findMany({
        where: { clinicId, calculatedTestId: row.id },
        orderBy: { position: 'asc' },
        select: { sourceTestId: true },
      }),
    ]);
    return toView(
      row,
      members.map((m) => m.testId),
      inputs.map((i) => i.sourceTestId),
    );
  }

  private async findOne(clinicId: string, id: string): Promise<TestRow> {
    const row = await this.prisma.labTest.findFirst({ where: { id, clinicId }, select: SELECT });
    if (!row) {
      throw new NotFoundException(NOT_FOUND);
    }
    return row;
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
