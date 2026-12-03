import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import type { PrismaService } from '../prisma/prisma.service';
import type { TestResultsService } from '../staff/test-results/test-results.service';
import { DoctorWorkspaceService, canCompleteVisit, localDate } from './doctor-workspace.service';
import {
  HIDDEN_FOR_DOCTOR_STATUSES,
  toDayItem,
  toHistoryView,
  visitAccessWhere,
} from './doctor-workspace.rules';

const CLINIC = '11111111-1111-4111-8111-111111111111';
const DOCTOR = '22222222-2222-4222-8222-222222222222';
const USER = '33333333-3333-4333-8333-333333333333';
const PATIENT = '44444444-4444-4444-8444-444444444444';
const actor: AuthUser = { subjectType: 'staff', subjectId: USER, clinicId: CLINIC, role: 'doctor' };

function build(options: { doctor?: boolean; visits?: number } = {}) {
  const prisma = {
    doctor: {
      findFirst: jest.fn().mockResolvedValue(options.doctor === false ? null : { id: DOCTOR }),
    },
    clinic: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Cairo' }) },
    appointment: {
      count: jest.fn().mockResolvedValue(options.visits ?? 1),
      findMany: jest.fn().mockResolvedValue([]),
    },
    patient: {
      findFirst: jest.fn().mockResolvedValue({ id: PATIENT, fullName: 'Sara' }),
    },
    medicalHistoryVersion: { findFirst: jest.fn().mockResolvedValue(null) },
    testResult: { findFirst: jest.fn().mockResolvedValue({ patientId: PATIENT }) },
  };
  const audit = { recordView: jest.fn().mockResolvedValue(undefined) };
  const testResults = {
    listForPatient: jest.fn().mockResolvedValue({ items: [] }),
    signedUrl: jest.fn().mockResolvedValue({ url: 'x', expiresInSeconds: 300 }),
  };
  const service = new DoctorWorkspaceService(
    prisma as unknown as PrismaService,
    audit as unknown as AuditService,
    testResults as unknown as TestResultsService,
  );
  return { service, prisma, audit, testResults };
}

describe('doctor workspace access (card 4.1)', () => {
  it('never shows a cancelled visit to the doctor', () => {
    const where = visitAccessWhere(CLINIC, DOCTOR, PATIENT);
    expect(where.status).toEqual({ notIn: [...HIDDEN_FOR_DOCTOR_STATUSES] });
    expect(HIDDEN_FOR_DOCTOR_STATUSES).toContain('cancelled');
  });

  it('refuses a patient the doctor has no visit with, as not found', async () => {
    const { service, audit } = build({ visits: 0 });
    await expect(service.patient(actor, PATIENT)).rejects.toBeInstanceOf(NotFoundException);
    expect(audit.recordView).not.toHaveBeenCalled();
  });

  it('refuses a signed-in user with no doctor profile', async () => {
    const { service } = build({ doctor: false });
    await expect(service.appointments(actor)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses a test result of a patient the doctor has no visit with', async () => {
    const { service, testResults } = build({ visits: 0 });
    await expect(service.testResultSignedUrl(actor, PATIENT)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(testResults.signedUrl).not.toHaveBeenCalled();
  });

  it('audits a record view of the patient and of the history version', async () => {
    const { service, prisma, audit } = build();
    prisma.medicalHistoryVersion.findFirst.mockResolvedValue({
      id: 'v1',
      version: 2,
      createdAt: new Date('2026-12-01T10:00:00Z'),
      allergies: 'Penicillin',
      chronicConditions: '',
      currentMedications: '',
      pastSurgeries: '',
      notes: '',
    });
    const record = await service.patient(actor, PATIENT);
    expect(record.medicalHistory?.content.allergies).toBe('Penicillin');
    expect(audit.recordView).toHaveBeenCalledWith(actor, 'patients', PATIENT);
    expect(audit.recordView).toHaveBeenCalledWith(actor, 'medical_history_versions', 'v1');
  });

  it('refuses a day in the wrong format', async () => {
    const { service } = build();
    await expect(service.appointments(actor, '2026-02-31')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});

describe('doctor day list shape (card 4.1)', () => {
  it('lets the day list mark a visit done only when the service allows it', () => {
    const row = {
      id: 'a2',
      startsAt: new Date('2026-12-01T08:00:00Z'),
      endsAt: new Date('2026-12-01T08:30:00Z'),
      status: 'confirmed',
      kind: 'appointment',
      queueNumber: 1,
      complaint: '',
      patient: { id: PATIENT, fullName: 'Sara' },
      payment: { id: 'p1' },
    };
    expect(toDayItem(row, true).canComplete).toBe(true);
    expect(toDayItem(row, false).canComplete).toBe(false);
  });

  it('shows the complaint and patient name, never the price or phone', () => {
    const item = toDayItem(
      {
        id: 'a1',
        startsAt: new Date('2026-12-01T08:00:00Z'),
        endsAt: new Date('2026-12-01T08:30:00Z'),
        status: 'confirmed',
        kind: 'appointment',
        queueNumber: 3,
        complaint: 'Headache',
        patient: { id: PATIENT, fullName: 'Sara' },
        payment: null,
      },
      false,
    );
    expect(item).toEqual({
      id: 'a1',
      startsAt: '2026-12-01T08:00:00.000Z',
      endsAt: '2026-12-01T08:30:00.000Z',
      status: 'confirmed',
      kind: 'appointment',
      queueNumber: 3,
      complaint: 'Headache',
      canComplete: false,
      patient: { id: PATIENT, name: 'Sara' },
    });
  });

  it('returns null history for a patient who never saved one', () => {
    expect(toHistoryView(null)).toBeNull();
  });

  it('reads today in clinic time, not UTC', () => {
    // 23:30 UTC on 1 Dec is already 2 Dec at 01:30 in Cairo (UTC+2 in winter).
    expect(localDate(new Date('2026-12-01T23:30:00Z'), 'Africa/Cairo')).toBe('2026-12-02');
  });
});

describe('completing a visit (card 4.4, D-180, D-221)', () => {
  // Clinic is Africa/Cairo (UTC+2 in December). 1 Dec 2026, 08:00 UTC is 10:00 in Cairo.
  const STARTS = new Date('2026-12-01T08:00:00Z');
  const earlyThatDay = new Date('2026-12-01T07:30:00Z'); // before the booked time
  const lateThatDay = new Date('2026-12-01T13:00:00Z'); // after the booked time
  const nextDay = new Date('2026-12-02T09:00:00Z');

  function completionBuild(visit: Record<string, unknown> | null, updated = 1) {
    const prisma = {
      doctor: { findFirst: jest.fn().mockResolvedValue({ id: DOCTOR }) },
      clinic: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Cairo' }) },
      appointment: {
        findFirst: jest.fn().mockResolvedValue(visit),
        updateMany: jest.fn().mockResolvedValue({ count: updated }),
      },
    };
    const audit = { recordView: jest.fn(), record: jest.fn().mockResolvedValue(undefined) };
    const service = new DoctorWorkspaceService(
      prisma as unknown as PrismaService,
      audit as unknown as AuditService,
      {} as unknown as TestResultsService,
    );
    return { service, prisma, audit };
  }

  const paidConfirmed = { id: 'a1', status: 'confirmed', startsAt: STARTS, payment: { id: 'p1' } };

  it('marks a paid, confirmed visit completed on its day, and audits it', async () => {
    const { service, prisma, audit } = completionBuild(paidConfirmed);
    await expect(service.completeVisit(actor, 'a1', lateThatDay)).resolves.toEqual({
      id: 'a1',
      status: 'completed',
    });
    expect(prisma.appointment.updateMany).toHaveBeenCalledWith({
      where: { id: 'a1', clinicId: CLINIC, status: 'confirmed' },
      data: { status: 'completed' },
    });
    expect(audit.record).toHaveBeenCalledWith(actor, 'update', 'appointments', 'a1');
  });

  it('marks a visit completed before its booked time', async () => {
    const { service, prisma } = completionBuild(paidConfirmed);
    await expect(service.completeVisit(actor, 'a1', earlyThatDay)).resolves.toEqual({
      id: 'a1',
      status: 'completed',
    });
    expect(prisma.appointment.updateMany).toHaveBeenCalled();
  });

  it('refuses an unpaid visit', async () => {
    const { service, prisma } = completionBuild({ ...paidConfirmed, payment: null });
    await expect(service.completeVisit(actor, 'a1', lateThatDay)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(prisma.appointment.updateMany).not.toHaveBeenCalled();
  });

  it('refuses a visit on another day', async () => {
    const { service, prisma } = completionBuild(paidConfirmed);
    await expect(service.completeVisit(actor, 'a1', nextDay)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(prisma.appointment.updateMany).not.toHaveBeenCalled();
  });

  it('refuses a visit that is not confirmed', async () => {
    const { service } = completionBuild({ ...paidConfirmed, status: 'pending' });
    await expect(service.completeVisit(actor, 'a1', lateThatDay)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('refuses a visit another doctor or a cancelled visit as not found', async () => {
    const { service } = completionBuild(null);
    await expect(service.completeVisit(actor, 'a1', lateThatDay)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('refuses when the visit changed at the same moment', async () => {
    const { service } = completionBuild(paidConfirmed, 0);
    await expect(service.completeVisit(actor, 'a1', lateThatDay)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
});

describe('canCompleteVisit (D-221)', () => {
  const base = {
    status: 'confirmed',
    startsAt: new Date('2026-12-01T08:00:00Z'),
    payment: { id: 'p1' },
  };
  it('allows a paid, confirmed visit on today, before or after its time', () => {
    expect(canCompleteVisit(base, '2026-12-01', 'Africa/Cairo')).toBe(true);
  });
  it('refuses when unpaid, not confirmed, or on another day', () => {
    expect(canCompleteVisit({ ...base, payment: null }, '2026-12-01', 'Africa/Cairo')).toBe(false);
    expect(canCompleteVisit({ ...base, status: 'pending' }, '2026-12-01', 'Africa/Cairo')).toBe(
      false,
    );
    expect(canCompleteVisit(base, '2026-12-02', 'Africa/Cairo')).toBe(false);
  });
});

describe('undoing a completed visit (card 2, D-224)', () => {
  // Clinic is Africa/Cairo. 1 Dec 2026 09:00 UTC is 11:00 in Cairo, the same clinic day as 12:00 UTC.
  const STARTS = new Date('2026-12-01T08:00:00Z');
  const sameDayLater = new Date('2026-12-01T13:00:00Z');
  const nextDay = new Date('2026-12-02T09:00:00Z');

  function undoBuild(visit: Record<string, unknown> | null, updated = 1) {
    const prisma = {
      doctor: { findFirst: jest.fn().mockResolvedValue({ id: DOCTOR }) },
      clinic: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Cairo' }) },
      appointment: {
        findFirst: jest.fn().mockResolvedValue(visit),
        updateMany: jest.fn().mockResolvedValue({ count: updated }),
      },
    };
    const audit = { recordView: jest.fn(), record: jest.fn().mockResolvedValue(undefined) };
    const service = new DoctorWorkspaceService(
      prisma as unknown as PrismaService,
      audit as unknown as AuditService,
      {} as unknown as TestResultsService,
    );
    return { service, prisma, audit };
  }

  const completed = { id: 'a1', status: 'completed', startsAt: STARTS, rating: null };

  it('moves a completed, unrated visit of today back to confirmed, and audits it', async () => {
    const { service, prisma, audit } = undoBuild(completed);
    await expect(service.undoComplete(actor, 'a1', sameDayLater)).resolves.toEqual({
      id: 'a1',
      status: 'confirmed',
    });
    expect(prisma.appointment.updateMany).toHaveBeenCalledWith({
      where: { id: 'a1', clinicId: CLINIC, status: 'completed', rating: { is: null } },
      data: { status: 'confirmed' },
    });
    expect(audit.record).toHaveBeenCalledWith(actor, 'update', 'appointments', 'a1');
  });

  it('refuses a visit the patient has rated', async () => {
    const { service, prisma } = undoBuild({ ...completed, rating: { id: 'r1' } });
    await expect(service.undoComplete(actor, 'a1', sameDayLater)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(prisma.appointment.updateMany).not.toHaveBeenCalled();
  });

  it('refuses a visit on another day', async () => {
    const { service, prisma } = undoBuild(completed);
    await expect(service.undoComplete(actor, 'a1', nextDay)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(prisma.appointment.updateMany).not.toHaveBeenCalled();
  });

  it('refuses a visit that is not completed', async () => {
    const { service } = undoBuild({ ...completed, status: 'confirmed' });
    await expect(service.undoComplete(actor, 'a1', sameDayLater)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('refuses a visit another doctor owns as not found', async () => {
    const { service } = undoBuild(null);
    await expect(service.undoComplete(actor, 'a1', sameDayLater)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('refuses when a rating lands at the same moment', async () => {
    const { service } = undoBuild(completed, 0);
    await expect(service.undoComplete(actor, 'a1', sameDayLater)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
});
