import { BadRequestException, ConflictException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { LabChronicDiseasesService } from './lab-chronic.service';
import { LabService } from './lab.service';

const staff = {
  clinicId: 'clinic-1',
  subjectId: 'user-1',
  subjectType: 'user',
} as never as AuthUser;
const DIABETES = '11111111-1111-4111-8111-111111111111';
const OTHER_CLINIC_DISEASE = '22222222-2222-4222-8222-222222222222';
const TEST_ID = '33333333-3333-4333-8333-333333333333';

function chronicService(overrides: Record<string, jest.Mock> = {}) {
  const prisma = {
    labChronicDisease: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest
        .fn()
        .mockImplementation(({ data }) => Promise.resolve({ id: 'new', active: true, ...data })),
      update: jest
        .fn()
        .mockResolvedValue({ id: DIABETES, nameAr: 'سكري', nameEn: 'Diabetes', active: false }),
      ...overrides,
    },
  };
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  return { service: new LabChronicDiseasesService(prisma as never, audit as never), prisma, audit };
}

describe('LabChronicDiseasesService (card 12.12)', () => {
  it('saves a disease with trimmed names, on the clinic list', async () => {
    const { service, prisma, audit } = chronicService();
    const out = await service.create(staff, { nameAr: '  سكري  ', nameEn: '  Diabetes ' });
    expect(prisma.labChronicDisease.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { clinicId: 'clinic-1', nameAr: 'سكري', nameEn: 'Diabetes', active: true },
      }),
    );
    expect(audit.record).toHaveBeenCalledWith(staff, 'create', 'lab_chronic_diseases', 'new');
    expect(out.nameEn).toBe('Diabetes');
  });

  it('refuses a name that an active disease already has, ignoring case', async () => {
    const { service, prisma } = chronicService({
      findFirst: jest.fn().mockResolvedValue({ id: DIABETES }),
    });
    await expect(
      service.create(staff, { nameAr: 'سكري', nameEn: 'diabetes' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.labChronicDisease.create).not.toHaveBeenCalled();
  });

  it('refuses a blank name', async () => {
    const { service } = chronicService();
    await expect(service.create(staff, { nameAr: '  ', nameEn: 'Asthma' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('removes a disease by taking it off the list, not by deleting it', async () => {
    const { service, prisma } = chronicService({
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: DIABETES, nameAr: 'سكري', nameEn: 'Diabetes', active: true }),
    });
    await service.remove(staff, DIABETES);
    expect(prisma.labChronicDisease.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: DIABETES }, data: { active: false } }),
    );
  });

  it('refuses to restore a removed disease when an active one has the same English name', async () => {
    const { service, prisma } = chronicService({
      findFirst: jest
        .fn()
        // The disease being restored (removed), then the clash check finds an active one.
        .mockResolvedValueOnce({ id: DIABETES, nameAr: 'سكري', nameEn: 'Diabetes', active: false })
        .mockResolvedValueOnce({ id: 'other' }),
    });
    await expect(service.restore(staff, DIABETES)).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.labChronicDisease.update).not.toHaveBeenCalled();
  });
});

describe('LabService.book with chronic diseases (card 12.12)', () => {
  function bookingSetup(chronicRows: unknown[]) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- a loose mock, as in lab-tests.spec.ts
    const prisma: Record<string, any> = {
      patient: {
        findFirst: jest.fn().mockResolvedValue({
          patientType: { nameAr: 'عادي', nameEn: 'Regular', discountPercent: 0 },
        }),
        update: jest.fn().mockResolvedValue(undefined),
      },
      labTest: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: TEST_ID,
            nameAr: 'سكر',
            nameEn: 'Glucose',
            price: 100,
            kind: 'single',
            formula: null,
            outsourced: false,
            normalRangeMale: '70 - 99 mg/dL',
            normalRangeFemale: '70 - 99 mg/dL',
          },
        ]),
      },
      offer: { findMany: jest.fn().mockResolvedValue([]) },
      labChronicDisease: { findMany: jest.fn().mockResolvedValue(chronicRows) },
      labBooking: {
        create: jest
          .fn()
          .mockResolvedValue({ id: 'booking-1', finalPrice: 100, createdAt: new Date() }),
      },
      labBookingChronicDisease: { createMany: jest.fn().mockResolvedValue({ count: 1 }) },
    };
    prisma.$transaction = (cb: (tx: unknown) => unknown) => cb(prisma);
    const audit = { record: jest.fn().mockResolvedValue(undefined) };
    const lab = new LabService(prisma as never, audit as never);
    return { lab, prisma };
  }

  it('keeps the chronic diseases picked, with their names, and the range of each test', async () => {
    const { lab, prisma } = bookingSetup([{ id: DIABETES, nameAr: 'سكري', nameEn: 'Diabetes' }]);
    await lab.book(staff, 'patient-1', [TEST_ID], 'desk', 'male', [DIABETES]);
    expect(prisma.labBookingChronicDisease.createMany).toHaveBeenCalledWith({
      data: [
        {
          clinicId: 'clinic-1',
          labBookingId: 'booking-1',
          chronicDiseaseId: DIABETES,
          nameAr: 'سكري',
          nameEn: 'Diabetes',
        },
      ],
    });
    expect(prisma.labBooking.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          items: {
            create: [
              expect.objectContaining({
                normalRangeMale: '70 - 99 mg/dL',
                normalRangeFemale: '70 - 99 mg/dL',
              }),
            ],
          },
        }),
      }),
    );
  });

  it('refuses a chronic disease that is not on the active list of this clinic', async () => {
    const { lab, prisma } = bookingSetup([]);
    await expect(
      lab.book(staff, 'patient-1', [TEST_ID], 'desk', 'male', [OTHER_CLINIC_DISEASE]),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.labBooking.create).not.toHaveBeenCalled();
  });

  it('books without chronic diseases when none are picked', async () => {
    const { lab, prisma } = bookingSetup([]);
    await lab.book(staff, 'patient-1', [TEST_ID], 'desk', 'female');
    expect(prisma.labBookingChronicDisease.createMany).not.toHaveBeenCalled();
    expect(prisma.labChronicDisease.findMany).not.toHaveBeenCalled();
  });
});
