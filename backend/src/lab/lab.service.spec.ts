import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { LabService } from './lab.service';

jest.mock('../auth/password', () => ({
  hashPassword: jest.fn(async (plain: string) => `hash:${plain}`),
}));

// Card 12.4 unit tests for the two patient paths: registering a new patient and booking for a stored or new one.
// The database is replaced by small fakes, so these tests check the rules, not the queries.
const future = new Date('2099-01-01T00:00:00Z');

function fakes() {
  const prisma = {
    patientType: { findFirst: jest.fn() },
    patient: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    labTest: { findMany: jest.fn() },
    offer: { findMany: jest.fn() },
    labBooking: { create: jest.fn() },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation(async (cb: (tx: unknown) => unknown) => cb(prisma));
  const audit = { record: jest.fn() };
  return { prisma, audit, service: new LabService(prisma as never, audit as never) };
}

const lab: AuthUser = { subjectType: 'staff', subjectId: 's1', clinicId: 'c1', role: 'lab' };
const patientActor: AuthUser = { subjectType: 'patient', subjectId: 'p1', clinicId: 'c1' };

describe('lab patient registration (card 12.4)', () => {
  it('registers a new patient on the default type, with the phone number as the first password', async () => {
    const { prisma, audit, service } = fakes();
    prisma.patientType.findFirst.mockResolvedValue({ id: 'pt1' });
    prisma.patient.findUnique.mockResolvedValue(null);
    prisma.patient.create.mockResolvedValue({ id: 'p9', fullName: 'Sara', phone: '+201001234567' });

    const created = await service.createPatient(lab, '  Sara ', '01001234567');

    expect(created).toEqual({ id: 'p9', fullName: 'Sara', phone: '+201001234567' });
    expect(prisma.patient.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          clinicId: 'c1',
          patientTypeId: 'pt1',
          phone: '+201001234567',
          fullName: 'Sara',
          passwordHash: 'hash:01001234567',
          mustChangePassword: true,
        }),
      }),
    );
    expect(audit.record).toHaveBeenCalledWith(lab, 'create', 'patients', 'p9');
  });

  it('refuses a phone number that is already registered', async () => {
    const { prisma, audit, service } = fakes();
    prisma.patientType.findFirst.mockResolvedValue({ id: 'pt1' });
    prisma.patient.findUnique.mockResolvedValue({ id: 'existing' });

    await expect(service.createPatient(lab, 'Sara', '01001234567')).rejects.toThrow(
      ConflictException,
    );
    expect(prisma.patient.create).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('refuses a phone number that is not an Egyptian mobile, before touching the database', async () => {
    const { prisma, service } = fakes();

    await expect(service.createPatient(lab, 'Sara', '12345')).rejects.toThrow(BadRequestException);
    expect(prisma.patientType.findFirst).not.toHaveBeenCalled();
  });

  it('finds patients by name or by phone for the booking form', async () => {
    const { prisma, service } = fakes();
    prisma.patient.findMany.mockResolvedValue([]);

    expect(await service.searchPatients('c1', 'A')).toEqual([]);
    expect(prisma.patient.findMany).not.toHaveBeenCalled();

    await service.searchPatients('c1', 'Ahm');
    expect(prisma.patient.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { clinicId: 'c1', fullName: { contains: 'Ahm', mode: 'insensitive' } },
      }),
    );

    await service.searchPatients('c1', '0100');
    expect(prisma.patient.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: { clinicId: 'c1', phone: { contains: '100' } } }),
    );
  });
});

describe('lab booking for a stored or new patient (card 12.4)', () => {
  function bookingFakes() {
    const f = fakes();
    f.prisma.patient.findFirst.mockResolvedValue({
      patientType: { nameAr: 'عادي', nameEn: 'Normal', discountPercent: 10 },
    });
    f.prisma.labTest.findMany.mockResolvedValue([
      { id: 't1', nameAr: 'دم', nameEn: 'CBC', price: 100 },
    ]);
    f.prisma.offer.findMany.mockResolvedValue([
      {
        id: 'o1',
        titleAr: 'عرض',
        titleEn: 'Offer',
        discountPercent: 20,
        endsAt: future,
        allLabTests: true,
        labTests: [],
      },
    ]);
    f.prisma.labBooking.create.mockResolvedValue({ id: 'b1', finalPrice: 72, createdAt: future });
    return f;
  }

  it('books for a stored patient: prices with the type discount and the offer, saves the gender, and records the source', async () => {
    const { prisma, audit, service } = bookingFakes();

    const booked = await service.book(lab, 'p1', ['t1'], 'lab', 'female');

    expect(booked).toEqual({ id: 'b1', finalPrice: 72, createdAt: future });
    expect(prisma.patient.update).toHaveBeenCalledWith({
      where: { id: 'p1' },
      data: { gender: 'female' },
    });
    expect(prisma.labBooking.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          clinicId: 'c1',
          patientId: 'p1',
          source: 'lab',
          patientGender: 'female',
          finalPrice: 72,
          items: {
            create: [
              expect.objectContaining({
                labTestId: 't1',
                priceSnapshot: 100,
                typeDiscountPercent: 10,
                offerId: 'o1',
                offerDiscountPercent: 20,
                finalPrice: 72,
              }),
            ],
          },
        }),
      }),
    );
    expect(audit.record).toHaveBeenCalledWith(lab, 'create', 'lab_bookings', 'b1');
  });

  it('books for a new patient the same way, once the patient is registered', async () => {
    const { prisma, service } = bookingFakes();
    prisma.patientType.findFirst.mockResolvedValue({ id: 'pt1' });
    prisma.patient.findUnique.mockResolvedValue(null);
    prisma.patient.create.mockResolvedValue({ id: 'p9', fullName: 'Sara', phone: '+201001234567' });

    const registered = await service.createPatient(lab, 'Sara', '01001234567');
    await service.book(lab, registered.id, ['t1'], 'lab', 'male');

    expect(prisma.patient.update).toHaveBeenCalledWith({
      where: { id: 'p9' },
      data: { gender: 'male' },
    });
    expect(prisma.labBooking.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ patientId: 'p9', source: 'lab' }),
      }),
    );
  });

  it('refuses a test that is not on the list, and books nothing', async () => {
    const { prisma, service } = bookingFakes();
    prisma.labTest.findMany.mockResolvedValue([]);

    await expect(service.book(lab, 'p1', ['t1'], 'lab', 'female')).rejects.toThrow(
      BadRequestException,
    );
    expect(prisma.labBooking.create).not.toHaveBeenCalled();
    expect(prisma.patient.update).not.toHaveBeenCalled();
  });

  it('refuses a patient that is not in this clinic', async () => {
    const { prisma, service } = bookingFakes();
    prisma.patient.findFirst.mockResolvedValue(null);

    await expect(service.book(lab, 'missing', ['t1'], 'lab', 'female')).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.labBooking.create).not.toHaveBeenCalled();
  });

  it('lets only a patient book for themselves through the patient path', async () => {
    const { service } = bookingFakes();

    await expect(service.bookForPatient(lab, ['t1'], 'female')).rejects.toThrow(ForbiddenException);
    await expect(service.previewForPatient(lab, ['t1'])).rejects.toThrow(ForbiddenException);
    await expect(service.bookForPatient(patientActor, ['t1'], 'female')).resolves.toMatchObject({
      id: 'b1',
    });
  });
});
