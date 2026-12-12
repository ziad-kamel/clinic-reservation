import { ConflictException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { StaffPaymentsService } from './staff-payments.service';

const actor = {
  clinicId: 'clinic-1',
  subjectId: 'user-1',
  subjectType: 'user',
} as never as AuthUser;

// The visit starts an hour after `now`, so payment is open whatever the clinic day is.
const NOW = new Date('2026-12-12T08:00:00Z');
const STARTS = new Date('2026-12-12T09:00:00Z');

function setup(visit: { status: string; finalPrice: number; payment: { id: string } | null } | null) {
  const prisma = {
    appointment: {
      findFirst: jest.fn().mockResolvedValue(visit && { id: 'visit-1', startsAt: STARTS, ...visit }),
    },
    clinic: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Cairo' }) },
    payment: { create: jest.fn().mockResolvedValue({ id: 'pay-1' }) },
  };
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const payments = new StaffPaymentsService(prisma as never, audit as never);
  return { payments, prisma, audit };
}

describe('StaffPaymentsService.record (card 10.8, D-207; amount field removed 12 Dec 2026)', () => {
  it('records the full price as paid, with no change, and needs no amount', async () => {
    const { payments, prisma, audit } = setup({ status: 'confirmed', finalPrice: 360, payment: null });
    const result = await payments.record(actor, 'visit-1', NOW);
    expect(prisma.payment.create).toHaveBeenCalledWith({
      data: {
        clinicId: 'clinic-1',
        appointmentId: 'visit-1',
        amountPaid: 360,
        changeGiven: 0,
        recordedByUserId: 'user-1',
      },
      select: { id: true },
    });
    expect(audit.record).toHaveBeenCalledWith(actor, 'create', 'payments', 'pay-1');
    expect(result).toEqual({ appointmentId: 'visit-1', finalPrice: 360, amountPaid: 360, changeGiven: 0 });
  });

  it('refuses a visit that is already paid', async () => {
    const { payments, prisma } = setup({ status: 'confirmed', finalPrice: 360, payment: { id: 'pay-0' } });
    await expect(payments.record(actor, 'visit-1', NOW)).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.payment.create).not.toHaveBeenCalled();
  });
});
