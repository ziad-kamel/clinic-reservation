import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import type { PrismaService } from '../prisma/prisma.service';
import type { TestResultsService } from '../staff/test-results/test-results.service';
import { DoctorWorkspaceService, localDate } from './doctor-workspace.service';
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
  it('shows the complaint and patient name, never the price or phone', () => {
    const item = toDayItem({
      id: 'a1',
      startsAt: new Date('2026-12-01T08:00:00Z'),
      endsAt: new Date('2026-12-01T08:30:00Z'),
      status: 'confirmed',
      complaint: 'Headache',
      patient: { id: PATIENT, fullName: 'Sara' },
    });
    expect(item).toEqual({
      id: 'a1',
      startsAt: '2026-12-01T08:00:00.000Z',
      endsAt: '2026-12-01T08:30:00.000Z',
      status: 'confirmed',
      complaint: 'Headache',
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
