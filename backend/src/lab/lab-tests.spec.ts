// The mocks below are loosely typed on purpose: each test replaces the methods it needs.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { LabTestsService, structureOf, testFields } from './lab-tests.service';
import type { LabTestDto } from './dto/lab-test.dto';

const staff = {
  clinicId: 'clinic-1',
  subjectId: 'user-1',
  subjectType: 'user',
} as never as AuthUser;

const form = (overrides: Partial<LabTestDto> = {}): LabTestDto => ({
  nameAr: '  هيموجلوبين  ',
  nameEn: '  Hemoglobin ',
  price: 120,
  unit: ' g/dL ',
  normalRangeMale: '13.5 - 17.5',
  normalRangeFemale: '  12 - 15.5  ',
  ...overrides,
});

const row = (overrides: Record<string, unknown> = {}) => ({
  id: 'test-1',
  nameAr: 'هيموجلوبين',
  nameEn: 'Hemoglobin',
  price: 120,
  unit: 'g/dL',
  normalRangeMale: '13.5 - 17.5',
  normalRangeFemale: '12 - 15.5',
  active: true,
  ...overrides,
});

function setup(options: { existing?: unknown; clash?: unknown; updated?: unknown } = {}) {
  const prisma: Record<string, any> = {
    labTest: {
      findMany: jest.fn().mockResolvedValue(options.existing ? [options.existing] : []),
      findFirst: jest
        .fn()
        // First lookup: the test itself (findOne). Second: the duplicate-name check.
        .mockResolvedValueOnce(options.existing === undefined ? null : options.existing)
        .mockResolvedValue(options.clash ?? null),
      create: jest.fn().mockResolvedValue(options.updated ?? row()),
      update: jest.fn().mockResolvedValue(options.updated ?? row()),
    },
  };
  const extended = Object.assign(prisma, {
    $transaction: jest.fn((fn: (client: unknown) => unknown) => fn(prisma)),
  });
  Object.assign(extended.labTest, { count: jest.fn().mockResolvedValue(0) });
  Object.assign(extended, {
    labPanelItem: {
      findMany: jest.fn().mockResolvedValue([]),
      createMany: jest.fn().mockResolvedValue({ count: 0 }),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    labFormulaInput: {
      findMany: jest.fn().mockResolvedValue([]),
      createMany: jest.fn().mockResolvedValue({ count: 0 }),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
  });
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const tests = new LabTestsService(prisma as never, audit as never);
  return { tests, prisma, audit };
}

describe('testFields (card 12.8)', () => {
  it('trims names, unit and ranges, and turns empty optional text into null', () => {
    expect(testFields(form())).toEqual({
      nameAr: 'هيموجلوبين',
      nameEn: 'Hemoglobin',
      price: 120,
      unit: 'g/dL',
      normalRangeMale: '13.5 - 17.5',
      normalRangeFemale: '12 - 15.5',
    });
    expect(testFields(form({ unit: '   ', normalRangeMale: null })).unit).toBeNull();
    expect(testFields(form({ unit: '   ', normalRangeMale: null })).normalRangeMale).toBeNull();
  });
});

describe('LabTestsService (card 12.8)', () => {
  it('adds a test with its unit and ranges and records the audit', async () => {
    const { tests, prisma, audit } = setup({ existing: null });
    const out = await tests.create(staff, form());
    expect(prisma.labTest.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          clinicId: 'clinic-1',
          nameEn: 'Hemoglobin',
          active: true,
          unit: 'g/dL',
        }),
      }),
    );
    expect(audit.record).toHaveBeenCalledWith(staff, 'create', 'lab_tests', 'test-1');
    expect(out.price).toBe(120);
  });

  it('refuses a second active test with the same English name, ignoring case', async () => {
    const { tests, prisma } = setup();
    prisma.labTest.findFirst.mockReset().mockResolvedValue({ id: 'other' });
    await expect(tests.create(staff, form({ nameEn: 'hemoglobin' }))).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(prisma.labTest.create).not.toHaveBeenCalled();
    expect(prisma.labTest.findFirst).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          active: true,
          nameEn: { equals: 'hemoglobin', mode: 'insensitive' },
        }),
      }),
    );
  });

  it('refuses a blank name after trimming', async () => {
    const { tests, prisma } = setup({ existing: null });
    await expect(tests.create(staff, form({ nameEn: '   ' }))).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.labTest.create).not.toHaveBeenCalled();
  });

  it('changes a test and does not compare it with itself', async () => {
    const { tests, prisma, audit } = setup({ existing: row() });
    await tests.update(staff, 'test-1', form({ price: 150 }));
    expect(prisma.labTest.findFirst).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ id: { not: 'test-1' } }) }),
    );
    expect(prisma.labTest.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'test-1' },
        data: expect.objectContaining({ price: 150 }),
      }),
    );
    expect(audit.record).toHaveBeenCalledWith(staff, 'update', 'lab_tests', 'test-1');
  });

  it('reports a test of another clinic as not found', async () => {
    const { tests, prisma } = setup({ existing: null });
    await expect(tests.update(staff, 'other-clinic-test', form())).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.labTest.update).not.toHaveBeenCalled();
  });

  it('removes a test by switching it off, never deleting the row', async () => {
    const { tests, prisma, audit } = setup({ existing: row() });
    await tests.remove(staff, 'test-1');
    expect(prisma.labTest.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'test-1' }, data: { active: false } }),
    );
    expect(audit.record).toHaveBeenCalledWith(staff, 'delete', 'lab_tests', 'test-1');
  });

  it('restores a removed test when no active test now has its name', async () => {
    const { tests, prisma } = setup({ existing: row({ active: false }), updated: row() });
    await tests.restore(staff, 'test-1');
    expect(prisma.labTest.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { active: true } }),
    );
  });

  it('refuses to restore a removed test when an active test has taken its name', async () => {
    const { tests, prisma } = setup({ existing: row({ active: false }), clash: { id: 'other' } });
    await expect(tests.restore(staff, 'test-1')).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.labTest.update).not.toHaveBeenCalled();
  });

  it('lists active tests first, with removed ones after, and includes the ranges', async () => {
    const { tests, prisma } = setup({ existing: row({ active: false }) });
    const list = await tests.list('clinic-1');
    expect(prisma.labTest.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { clinicId: 'clinic-1' },
        orderBy: [{ active: 'desc' }, { nameEn: 'asc' }],
      }),
    );
    expect(list[0]).toEqual(
      expect.objectContaining({ active: false, normalRangeMale: '13.5 - 17.5', price: 120 }),
    );
  });
});

describe('structureOf (card 12.10)', () => {
  const base = { nameAr: 'ا', nameEn: 'A', price: 10 };
  const A = '11111111-1111-4111-8111-111111111111';
  const B = '22222222-2222-4222-8222-222222222222';
  const C = '33333333-3333-4333-8333-333333333333';

  it('accepts a single test with nothing under it', () => {
    expect(structureOf({ ...base }).kind).toBe('single');
  });

  it('needs at least one test for a panel and no formula', () => {
    expect(() => structureOf({ ...base, kind: 'panel', panelTestIds: [] })).toThrow(
      BadRequestException,
    );
    expect(structureOf({ ...base, kind: 'panel', panelTestIds: [A, B] }).panelTestIds).toEqual([
      A,
      B,
    ]);
    expect(() =>
      structureOf({ ...base, kind: 'panel', panelTestIds: [A], formula: 'sum' }),
    ).toThrow(BadRequestException);
  });

  it('needs one fixed formula and exactly its number of source tests', () => {
    expect(() => structureOf({ ...base, kind: 'calculated', sourceTestIds: [A, B] })).toThrow(
      BadRequestException,
    );
    expect(() =>
      structureOf({ ...base, kind: 'calculated', formula: 'ldl', sourceTestIds: [A, B] }),
    ).toThrow(BadRequestException);
    const ok = structureOf({
      ...base,
      kind: 'calculated',
      formula: 'ldl',
      sourceTestIds: [A, B, C],
    });
    expect(ok).toEqual({
      kind: 'calculated',
      formula: 'ldl',
      panelTestIds: [],
      sourceTestIds: [A, B, C],
    });
  });

  it('refuses the same source test twice', () => {
    expect(() =>
      structureOf({ ...base, kind: 'calculated', formula: 'sum', sourceTestIds: [A, A] }),
    ).toThrow(BadRequestException);
  });

  it('refuses panel tests on a single test', () => {
    expect(() => structureOf({ ...base, kind: 'single', panelTestIds: [A] })).toThrow(
      BadRequestException,
    );
  });
});

describe('LabTestsService panels and calculated tests (card 12.10)', () => {
  const A = '11111111-1111-4111-8111-111111111111';
  const B = '22222222-2222-4222-8222-222222222222';

  it('refuses a panel that points to a test that is not active and single', async () => {
    const { tests, prisma } = setup({ existing: null });
    prisma.labTest.findMany = jest.fn().mockResolvedValue([{ id: A }]);
    await expect(
      tests.create(staff, form({ kind: 'panel', panelTestIds: [A, B] })),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.labTest.create).not.toHaveBeenCalled();
  });

  it('saves a panel with its tests in the panel table', async () => {
    const { tests, prisma } = setup({ existing: null, updated: row({ kind: 'panel' }) });
    prisma.labTest.findMany = jest.fn().mockResolvedValue([{ id: A }, { id: B }]);
    await tests.create(staff, form({ kind: 'panel', panelTestIds: [A, B] }));
    expect(prisma.labPanelItem.createMany).toHaveBeenCalledWith({
      data: [
        { clinicId: 'clinic-1', panelId: 'test-1', testId: A },
        { clinicId: 'clinic-1', panelId: 'test-1', testId: B },
      ],
    });
  });

  it('saves a calculated test with its sources in order', async () => {
    const { tests, prisma } = setup({
      existing: null,
      updated: row({ kind: 'calculated', formula: 'ratio' }),
    });
    prisma.labTest.findMany = jest.fn().mockResolvedValue([{ id: A }, { id: B }]);
    await tests.create(
      staff,
      form({ kind: 'calculated', formula: 'ratio', sourceTestIds: [B, A] }),
    );
    expect(prisma.labFormulaInput.createMany).toHaveBeenCalledWith({
      data: [
        { clinicId: 'clinic-1', calculatedTestId: 'test-1', sourceTestId: B, position: 0 },
        { clinicId: 'clinic-1', calculatedTestId: 'test-1', sourceTestId: A, position: 1 },
      ],
    });
  });

  it('refuses to remove a test that an active calculated test uses', async () => {
    const { tests, prisma } = setup({ existing: row() });
    prisma.labFormulaInput.findMany = jest.fn().mockResolvedValue([{ calculatedTestId: 'calc-1' }]);
    prisma.labTest.count = jest.fn().mockResolvedValue(1);
    await expect(tests.remove(staff, 'test-1')).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.labTest.update).not.toHaveBeenCalled();
  });

  it('removes a test that no active calculated test uses', async () => {
    const { tests, prisma } = setup({ existing: row() });
    prisma.labFormulaInput.findMany = jest.fn().mockResolvedValue([{ calculatedTestId: 'calc-1' }]);
    prisma.labTest.count = jest.fn().mockResolvedValue(0);
    await tests.remove(staff, 'test-1');
    expect(prisma.labTest.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { active: false } }),
    );
  });
});

describe('main lab tests list (card B, D-302)', () => {
  it('adds an active test to the main list and records the audit', async () => {
    const { tests, prisma, audit } = setup({ existing: row(), updated: row({ isMain: true }) });
    const view = await tests.setMain(staff, 'test-1', true);
    expect(prisma.labTest.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'test-1' }, data: { isMain: true } }),
    );
    expect(view.main).toBe(true);
    expect(audit.record).toHaveBeenCalledWith(staff, 'update', 'lab_tests', 'test-1');
  });

  it('takes a test off the main list', async () => {
    const { tests, prisma } = setup({ existing: row({ isMain: true }), updated: row({ isMain: false }) });
    const view = await tests.setMain(staff, 'test-1', false);
    expect(prisma.labTest.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { isMain: false } }),
    );
    expect(view.main).toBe(false);
  });

  it('refuses to add a removed test to the main list', async () => {
    const { tests, prisma } = setup({ existing: row({ active: false }) });
    await expect(tests.setMain(staff, 'test-1', true)).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.labTest.update).not.toHaveBeenCalled();
  });

  it('reports a test of another clinic as not found when marking it', async () => {
    const { tests } = setup({ existing: null });
    await expect(tests.setMain(staff, 'test-9', true)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('lists only active main tests, by English name, with the price as a number', async () => {
    const { tests, prisma } = setup();
    (prisma.labTest.findMany as jest.Mock).mockResolvedValueOnce([
      { id: 'test-1', nameAr: 'هيموجلوبين', nameEn: 'Hemoglobin', price: { toString: () => '120.00' } },
    ]);
    const items = await tests.mainList('clinic-1');
    expect(prisma.labTest.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { clinicId: 'clinic-1', active: true, isMain: true },
        orderBy: { nameEn: 'asc' },
      }),
    );
    expect(items).toEqual([{ id: 'test-1', nameAr: 'هيموجلوبين', nameEn: 'Hemoglobin', price: 120 }]);
  });
});
