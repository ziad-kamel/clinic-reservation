import { ConflictException, ForbiddenException } from '@nestjs/common';
import type { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import type { PrismaService } from '../prisma/prisma.service';
import { PrescriptionsService } from './prescriptions.service';

const CLINIC = '11111111-1111-4111-8111-111111111111';
const DOCTOR = '22222222-2222-4222-8222-222222222222';
const OTHER_DOCTOR = '77777777-7777-4777-8777-777777777777';
const USER = '33333333-3333-4333-8333-333333333333';
const PATIENT = '44444444-4444-4444-8444-444444444444';
const VISIT = '55555555-5555-4555-8555-555555555555';
const RX = '66666666-6666-4666-8666-666666666666';
const WRITTEN_AT = new Date('2026-12-01T10:00:00Z');
const HOUR = 60 * 60 * 1000;

const actor: AuthUser = { subjectType: 'staff', subjectId: USER, clinicId: CLINIC, role: 'doctor' };
const line = [{ kind: 'structured' as const, medicine: 'Panadol' }];

function build(
  options: { status?: string; existing?: boolean; rxDoctor?: string; rxAgeHours?: number } = {},
) {
  const prescriptionRow = {
    id: RX,
    appointmentId: VISIT,
    doctorId: options.rxDoctor ?? DOCTOR,
    createdAt: WRITTEN_AT,
    doctor: { user: { fullName: 'Dr. Hala' } },
    items: [],
  };
  const prisma = {
    doctor: { findFirst: jest.fn().mockResolvedValue({ id: DOCTOR }) },
    appointment: {
      findFirst: jest.fn().mockResolvedValue({
        id: VISIT,
        status: options.status ?? 'confirmed',
        patientId: PATIENT,
        startsAt: WRITTEN_AT,
        complaint: 'Cough',
        patient: { id: PATIENT, fullName: 'Sara' },
        prescription: null,
      }),
      count: jest.fn().mockResolvedValue(1),
    },
    prescription: {
      findUnique: jest.fn().mockResolvedValue(options.existing ? { id: RX } : null),
      findFirst: jest.fn().mockResolvedValue(prescriptionRow),
      create: jest.fn().mockResolvedValue(prescriptionRow),
      findMany: jest.fn().mockResolvedValue([prescriptionRow]),
    },
    prescriptionItem: {
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      createMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        prescriptionItem: {
          deleteMany: jest.fn().mockResolvedValue({}),
          createMany: jest.fn().mockResolvedValue({}),
        },
        prescription: { update: jest.fn().mockResolvedValue({}) },
      }),
    ),
  };
  const audit = {
    record: jest.fn().mockResolvedValue(undefined),
    recordView: jest.fn().mockResolvedValue(undefined),
  };
  const renderer = { render: jest.fn().mockResolvedValue(Buffer.from('%PDF-1.4 test')) };
  const service = new PrescriptionsService(
    prisma as unknown as PrismaService,
    audit as unknown as AuditService,
    renderer,
  );
  return { service, prisma, audit, renderer };
}

describe('writing a prescription (card 4.2)', () => {
  it('writes the first prescription for a confirmed visit and audits it', async () => {
    const { service, prisma, audit } = build();
    const view = await service.create(actor, VISIT, line, WRITTEN_AT);
    expect(view.editable).toBe(true);
    expect(prisma.prescription.create).toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledWith(actor, 'create', 'prescriptions', RX);
  });

  it('refuses a visit that is still pending', async () => {
    const { service } = build({ status: 'pending' });
    await expect(service.create(actor, VISIT, line)).rejects.toBeInstanceOf(ConflictException);
  });

  it('refuses a second prescription for the same visit', async () => {
    const { service } = build({ existing: true });
    await expect(service.create(actor, VISIT, line)).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('changing a prescription (card 4.2)', () => {
  it('lets the author change it inside 24 hours', async () => {
    const { service, audit } = build();
    await service.update(actor, RX, line, new Date(WRITTEN_AT.getTime() + 23 * HOUR));
    expect(audit.record).toHaveBeenCalledWith(actor, 'update', 'prescriptions', RX);
  });

  it('refuses the author after 24 hours', async () => {
    const { service } = build();
    await expect(
      service.update(actor, RX, line, new Date(WRITTEN_AT.getTime() + 25 * HOUR)),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses another doctor inside the window', async () => {
    const { service, prisma } = build({ rxDoctor: OTHER_DOCTOR });
    await expect(service.update(actor, RX, line, WRITTEN_AT)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
