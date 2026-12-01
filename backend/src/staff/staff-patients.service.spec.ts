import type { AuthUser } from '../auth/auth.types';
import type { AuditService } from '../audit/audit.service';
import type { AuthService } from '../auth/auth.service';
import type { PrismaService } from '../prisma/prisma.service';
import { verifyPassword } from '../auth/password';
import { StaffPatientsService } from './staff-patients.service';

const CLINIC = '11111111-1111-4111-8111-111111111111';
const PATIENT = '44444444-4444-4444-8444-444444444444';
const TYPE = '55555555-5555-4555-8555-555555555555';
const actor: AuthUser = {
  subjectType: 'staff',
  subjectId: '66666666-6666-4666-8666-666666666666',
  clinicId: CLINIC,
  role: 'staff',
};

function build(openBookings: Array<Record<string, unknown>>) {
  const txAppointment = {
    findMany: jest.fn().mockResolvedValue(openBookings),
    update: jest.fn().mockResolvedValue({}),
  };
  const tx = {
    patient: {
      findFirst: jest.fn().mockResolvedValue({ id: PATIENT }),
      update: jest.fn().mockResolvedValue({}),
      findUnique: jest.fn(),
    },
    appointment: txAppointment,
  };
  const prisma = {
    patientType: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: TYPE, discountPercent: { toString: () => '10' } }),
    },
    patient: {
      update: jest.fn().mockResolvedValue({}),
      findFirst: jest.fn().mockResolvedValue({
        id: PATIENT,
        fullName: 'Test',
        phone: '+201012345678',
        consentWhatsapp: true,
        createdAt: new Date('2026-12-01T00:00:00Z'),
        patientType: {
          id: TYPE,
          code: 'normal',
          nameAr: 'عادي',
          nameEn: 'Normal',
          discountPercent: 10,
        },
      }),
    },
    $transaction: jest.fn(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const auth = { endSessions: jest.fn().mockResolvedValue(undefined) };
  const service = new StaffPatientsService(
    prisma as unknown as PrismaService,
    audit as unknown as AuditService,
    auth as unknown as AuthService,
  );
  return { service, prisma, tx, txAppointment, audit, auth };
}

describe('changing a patient type (card 3.2)', () => {
  it('reprices only the open bookings', async () => {
    const { service, txAppointment } = build([
      {
        id: 'a',
        status: 'pending',
        priceSnapshot: { toString: () => '500' },
        offerDiscountPercent: null,
      },
      { id: 'b', status: 'confirmed', priceSnapshot: 200, offerDiscountPercent: null },
    ]);

    const result = await service.setType(actor, PATIENT, TYPE);

    expect(result.repricedAppointments).toBe(2);
    expect(txAppointment.update).toHaveBeenCalledWith({
      where: { id: 'a' },
      data: { typeDiscountPercent: 10, finalPrice: 450 },
    });
    expect(txAppointment.update).toHaveBeenCalledWith({
      where: { id: 'b' },
      data: { typeDiscountPercent: 10, finalPrice: 180 },
    });
  });

  it('only asks the database for open bookings, so finished ones are never touched', async () => {
    const { service, txAppointment } = build([]);
    await service.setType(actor, PATIENT, TYPE);
    expect(txAppointment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: { in: ['pending', 'confirmed'] } }),
      }),
    );
    expect(txAppointment.update).not.toHaveBeenCalled();
  });

  it('refuses a patient type from another clinic', async () => {
    const { service, txAppointment } = build([]);
    const prisma = (service as unknown as { prisma: { patientType: { findFirst: jest.Mock } } })
      .prisma;
    prisma.patientType.findFirst.mockResolvedValueOnce(null);
    await expect(service.setType(actor, PATIENT, TYPE)).rejects.toThrow('Patient type not found.');
    expect(txAppointment.update).not.toHaveBeenCalled();
  });

  it('writes one audit entry for the patient', async () => {
    const { service, audit } = build([]);
    await service.setType(actor, PATIENT, TYPE);
    expect(audit.record).toHaveBeenCalledWith(actor, 'update', 'patients', PATIENT);
  });
});

describe('temporary password for a patient (card 3.3, FR-S7)', () => {
  it('returns a 12-character password and stores only its hash', async () => {
    const { service, prisma } = build([]);
    const result = await service.temporaryPassword(actor, PATIENT);
    expect(result.temporaryPassword).toHaveLength(12);
    const data = prisma.patient.update.mock.calls[0][0].data;
    expect(data.passwordHash).toMatch(/^\$argon2/);
    expect(data.passwordHash).not.toContain(result.temporaryPassword);
    await expect(verifyPassword(data.passwordHash, result.temporaryPassword)).resolves.toBe(true);
  });

  it('ends the patient sessions and writes one audit entry', async () => {
    const { service, auth, audit } = build([]);
    await service.temporaryPassword(actor, PATIENT);
    expect(auth.endSessions).toHaveBeenCalledWith('patient', PATIENT);
    expect(audit.record).toHaveBeenCalledWith(actor, 'update', 'patients', PATIENT);
  });

  it('refuses a patient from another clinic without changing anything', async () => {
    const { service, prisma, auth } = build([]);
    prisma.patient.findFirst.mockResolvedValueOnce(null);
    await expect(service.temporaryPassword(actor, PATIENT)).rejects.toThrow('Patient not found.');
    expect(prisma.patient.update).not.toHaveBeenCalled();
    expect(auth.endSessions).not.toHaveBeenCalled();
  });
});
