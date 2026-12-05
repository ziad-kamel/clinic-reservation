import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { LabTestsService, testFields } from './lab-tests.service';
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
  const prisma = {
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
