import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import { ratingBlock, ratingTarget } from './rating.rules';
import { RatingsService } from './ratings.service';

const CLINIC = '11111111-1111-4111-8111-111111111111';
const PATIENT = '44444444-4444-4444-8444-444444444444';
const APPT = '99999999-9999-4999-8999-999999999999';
const DOCTOR = '77777777-7777-4777-8777-777777777777';

const patient: AuthUser = { subjectType: 'patient', subjectId: PATIENT, clinicId: CLINIC };
const staff: AuthUser = {
  subjectType: 'staff',
  subjectId: '66666666-6666-4666-8666-666666666666',
  clinicId: CLINIC,
  role: 'doctor',
};

const byVisit = (appointmentId: string, stars: number) => ({ appointmentId, stars });
const byDoctor = (doctorId: string, stars: number) => ({ doctorId, stars });

type Overrides = {
  visit?: Record<string, unknown> | null;
  doctor?: Record<string, unknown> | null;
  earlierDirect?: Record<string, unknown> | null;
};

function build({
  visit = { id: APPT, doctorId: DOCTOR, status: 'completed', rating: null },
  doctor = { id: DOCTOR },
  earlierDirect = null,
}: Overrides = {}) {
  const prisma = {
    appointment: {
      findFirst: jest.fn().mockResolvedValue(visit),
      findMany: jest.fn().mockResolvedValue([]),
    },
    doctor: { findFirst: jest.fn().mockResolvedValue(doctor) },
    rating: {
      findFirst: jest.fn().mockResolvedValue(earlierDirect),
      create: jest
        .fn()
        .mockResolvedValue({ id: 'r1', doctorId: DOCTOR, appointmentId: APPT, stars: 4 }),
    },
    clinic: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Cairo' }) },
  };
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const service = new RatingsService(
    prisma as unknown as PrismaService,
    audit as unknown as AuditService,
  );
  return { service, prisma, audit };
}

describe('rating rule (card 5.1, BR-7)', () => {
  it('allows only a completed visit that has no rating yet', () => {
    expect(ratingBlock('completed', false)).toBeNull();
  });

  it('refuses a visit that is not completed', () => {
    for (const status of ['pending', 'confirmed', 'cancelled', 'no_show']) {
      expect(ratingBlock(status, false)).toMatch(/completed/);
    }
  });

  it('refuses a second rating of the same visit', () => {
    expect(ratingBlock('completed', true)).toMatch(/already been rated/);
  });
});

describe('rating target (D-228)', () => {
  it('reads a visit or a doctor, and refuses neither and both', () => {
    expect(ratingTarget({ appointmentId: APPT })).toEqual({ kind: 'visit', appointmentId: APPT });
    expect(ratingTarget({ doctorId: DOCTOR })).toEqual({ kind: 'doctor', doctorId: DOCTOR });
    expect(ratingTarget({})).toBeNull();
    expect(ratingTarget({ appointmentId: APPT, doctorId: DOCTOR })).toBeNull();
  });
});

describe('RatingsService.create, for a visit', () => {
  it("saves a rating for the patient's own completed visit, with its doctor, and audits it", async () => {
    const { service, prisma, audit } = build();
    await service.create(patient, byVisit(APPT, 4));
    expect(prisma.appointment.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: APPT, clinicId: CLINIC, patientId: PATIENT } }),
    );
    expect(prisma.rating.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          clinicId: CLINIC,
          patientId: PATIENT,
          doctorId: DOCTOR,
          appointmentId: APPT,
          stars: 4,
        },
      }),
    );
    expect(audit.record).toHaveBeenCalledWith(patient, 'create', 'ratings', 'r1');
  });

  it("treats another patient's visit as not found, so it cannot be rated", async () => {
    const { service, prisma } = build({ visit: null });
    await expect(service.create(patient, byVisit(APPT, 5))).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.rating.create).not.toHaveBeenCalled();
  });

  it('refuses a visit that is not completed', async () => {
    const { service, prisma } = build({
      visit: { id: APPT, doctorId: DOCTOR, status: 'confirmed', rating: null },
    });
    await expect(service.create(patient, byVisit(APPT, 5))).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(prisma.rating.create).not.toHaveBeenCalled();
  });

  it('refuses a second rating of the same visit', async () => {
    const { service, prisma } = build({
      visit: { id: APPT, doctorId: DOCTOR, status: 'completed', rating: { id: 'r0' } },
    });
    await expect(service.create(patient, byVisit(APPT, 5))).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(prisma.rating.create).not.toHaveBeenCalled();
  });

  it('turns a unique-constraint clash from a double submit into a conflict', async () => {
    const { service, prisma } = build();
    prisma.rating.create.mockRejectedValueOnce(Object.assign(new Error('dup'), { code: 'P2002' }));
    await expect(service.create(patient, byVisit(APPT, 3))).rejects.toThrow('already been rated');
  });
});

describe('RatingsService.create, for a doctor without a visit (D-228)', () => {
  it('saves a rating for an active doctor of the clinic, with no visit, and audits it', async () => {
    const { service, prisma, audit } = build({ visit: null });
    await service.create(patient, byDoctor(DOCTOR, 5));
    expect(prisma.doctor.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: DOCTOR, clinicId: CLINIC, user: { isActive: true } },
      }),
    );
    expect(prisma.appointment.findFirst).not.toHaveBeenCalled();
    expect(prisma.rating.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          clinicId: CLINIC,
          patientId: PATIENT,
          doctorId: DOCTOR,
          appointmentId: null,
          stars: 5,
        },
      }),
    );
    expect(audit.record).toHaveBeenCalledWith(patient, 'create', 'ratings', 'r1');
  });

  it('refuses a doctor who is not in the clinic or not active', async () => {
    const { service, prisma } = build({ doctor: null });
    await expect(service.create(patient, byDoctor(DOCTOR, 5))).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.rating.create).not.toHaveBeenCalled();
  });

  it('refuses a second direct rating of the same doctor', async () => {
    const { service, prisma } = build({ visit: null, earlierDirect: { id: 'r0' } });
    await expect(service.create(patient, byDoctor(DOCTOR, 2))).rejects.toThrow(
      'already rated this doctor',
    );
    expect(prisma.rating.create).not.toHaveBeenCalled();
  });

  it('turns a unique-constraint clash from a double submit into a conflict', async () => {
    const { service, prisma } = build({ visit: null });
    prisma.rating.create.mockRejectedValueOnce(Object.assign(new Error('dup'), { code: 'P2002' }));
    await expect(service.create(patient, byDoctor(DOCTOR, 2))).rejects.toThrow(
      'already rated this doctor',
    );
  });
});

describe('RatingsService.create, request shape', () => {
  it('refuses a request that names neither a visit nor a doctor', async () => {
    const { service, prisma } = build();
    await expect(service.create(patient, { stars: 4 })).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.rating.create).not.toHaveBeenCalled();
  });

  it('refuses a request that names both a visit and a doctor', async () => {
    const { service, prisma } = build();
    await expect(
      service.create(patient, { appointmentId: APPT, doctorId: DOCTOR, stars: 4 }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.rating.create).not.toHaveBeenCalled();
  });

  it('refuses staff, who have no ratings of their own', async () => {
    const { service } = build();
    await expect(service.create(staff, byDoctor(DOCTOR, 5))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});

describe('RatingsService.pending', () => {
  it("lists only the patient's completed visits with no rating", async () => {
    const { service, prisma } = build();
    await service.pending(patient);
    expect(prisma.appointment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { clinicId: CLINIC, patientId: PATIENT, status: 'completed', rating: null },
      }),
    );
  });

  it('refuses staff', async () => {
    const { service } = build();
    await expect(service.pending(staff)).rejects.toBeInstanceOf(ForbiddenException);
  });
});
