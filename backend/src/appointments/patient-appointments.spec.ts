import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import { canTransition, cancelDeadline, patientCancelBlock } from './appointment-status';
import { PatientAppointmentsService } from './patient-appointments.service';

const CLINIC = '11111111-1111-4111-8111-111111111111';
const PATIENT = '44444444-4444-4444-8444-444444444444';
const APPT = '99999999-9999-4999-8999-999999999999';
const VISIT = new Date('2026-12-10T07:00:00Z');
const hoursBefore = (h: number) => new Date(VISIT.getTime() - h * 3600_000);

const patient: AuthUser = { subjectType: 'patient', subjectId: PATIENT, clinicId: CLINIC };
const staff: AuthUser = { subjectType: 'staff', subjectId: '66666666-6666-4666-8666-666666666666', clinicId: CLINIC, role: 'doctor' };

function build(row: Record<string, unknown> | null = { id: APPT, status: 'confirmed', startsAt: VISIT }, updated = 1) {
  const prisma = {
    appointment: {
      findFirst: jest.fn().mockResolvedValue(row),
      findMany: jest.fn().mockResolvedValue([]),
      updateMany: jest.fn().mockResolvedValue({ count: updated }),
    },
    clinic: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Cairo' }) },
  };
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const service = new PatientAppointmentsService(prisma as unknown as PrismaService, audit as unknown as AuditService);
  return { service, prisma, audit };
}

describe('cancellation rule (card 2.5, BR-5, BR-6)', () => {
  it('refuses a cancellation at 1 hour before the visit', () => {
    expect(patientCancelBlock('confirmed', VISIT, hoursBefore(1))).toMatch(/2 hours/);
  });

  it('allows a cancellation at 3 hours before the visit', () => {
    expect(patientCancelBlock('confirmed', VISIT, hoursBefore(3))).toBeNull();
  });

  it('allows a cancellation exactly 2 hours before', () => {
    expect(patientCancelBlock('pending', VISIT, hoursBefore(2))).toBeNull();
  });

  it('refuses a cancellation of a visit that has been completed or already cancelled', () => {
    expect(patientCancelBlock('completed', VISIT, hoursBefore(5))).not.toBeNull();
    expect(patientCancelBlock('cancelled', VISIT, hoursBefore(5))).not.toBeNull();
    expect(patientCancelBlock('no_show', VISIT, hoursBefore(5))).not.toBeNull();
  });

  it('the deadline is 2 hours before the visit', () => {
    expect(cancelDeadline(VISIT).toISOString()).toBe('2026-12-10T05:00:00.000Z');
  });
});

describe('status transitions (card 2.5, one state machine)', () => {
  it('pending and confirmed can be cancelled; finished visits cannot', () => {
    expect(canTransition('pending', 'cancelled')).toBe(true);
    expect(canTransition('confirmed', 'cancelled')).toBe(true);
    expect(canTransition('completed', 'cancelled')).toBe(false);
    expect(canTransition('cancelled', 'confirmed')).toBe(false);
  });

  it('a confirmed visit can end as completed or no-show, but a pending one cannot', () => {
    expect(canTransition('confirmed', 'completed')).toBe(true);
    expect(canTransition('pending', 'completed')).toBe(false);
  });
});

describe('patient appointments service (card 2.5)', () => {
  it('a patient cancels a visit 3 hours ahead, and it is audited', async () => {
    const { service, prisma, audit } = build();
    const result = await service.cancel(patient, APPT, hoursBefore(3));
    expect(result).toEqual({ id: APPT, status: 'cancelled' });
    expect(prisma.appointment.updateMany).toHaveBeenCalledWith({
      where: { id: APPT, status: { in: ['pending', 'confirmed'] } },
      data: { status: 'cancelled' },
    });
    expect(audit.record).toHaveBeenCalledWith(patient, 'update', 'appointments', APPT);
  });

  it('a patient cannot cancel 1 hour ahead, and nothing is written', async () => {
    const { service, prisma, audit } = build();
    await expect(service.cancel(patient, APPT, hoursBefore(1))).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.appointment.updateMany).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('another patient\'s appointment looks like it does not exist', async () => {
    const { service } = build(null);
    await expect(service.cancel(patient, APPT, hoursBefore(5))).rejects.toBeInstanceOf(NotFoundException);
  });

  it('a cancellation that lost a race with a status change is refused', async () => {
    const { service } = build({ id: APPT, status: 'confirmed', startsAt: VISIT }, 0);
    await expect(service.cancel(patient, APPT, hoursBefore(5))).rejects.toBeInstanceOf(ConflictException);
  });

  it('staff have no appointments of their own', async () => {
    const { service } = build();
    await expect(service.listMine(staff)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.cancel(staff, APPT)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('the list says whether each visit can still be cancelled, and when that closes', async () => {
    const { service, prisma } = build();
    prisma.appointment.findMany.mockResolvedValue([
      { id: APPT, startsAt: VISIT, endsAt: new Date('2026-12-10T07:30:00Z'), status: 'confirmed', finalPrice: 450, complaint: 'Cough', doctor: { user: { fullName: 'Dr. Hala' } } },
    ]);
    const { items, timeZone } = await service.listMine(patient, hoursBefore(1));
    expect(timeZone).toBe('Africa/Cairo');
    expect(items[0]).toMatchObject({ canCancel: false, doctorName: 'Dr. Hala', finalPrice: 450, cancelDeadline: '2026-12-10T05:00:00.000Z' });
    expect(items[0].cancelBlockedReason).toMatch(/2 hours/);
  });
});
