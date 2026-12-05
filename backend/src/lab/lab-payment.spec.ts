import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { labBookingMoney, totalsByKind } from '../reports/financial-report';
import { LabService } from './lab.service';

const actor = {
  clinicId: 'clinic-1',
  subjectId: 'user-1',
  subjectType: 'user',
} as never as AuthUser;

function setup(booking: { id: string; finalPrice: number; payment: { id: string } | null } | null) {
  const prisma = {
    labBooking: { findFirst: jest.fn().mockResolvedValue(booking) },
    labPayment: { create: jest.fn().mockResolvedValue({ id: 'pay-1' }) },
  };
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const lab = new LabService(prisma as never, audit as never);
  return { lab, prisma, audit };
}

const unpaid = { id: 'booking-1', finalPrice: 72, payment: null };

describe('LabService.recordPayment (card 12.5, D-240)', () => {
  it('records the full price and gives the change back', async () => {
    const { lab, prisma, audit } = setup(unpaid);
    const result = await lab.recordPayment(actor, 'booking-1', 80);
    expect(prisma.labPayment.create).toHaveBeenCalledWith({
      data: {
        clinicId: 'clinic-1',
        labBookingId: 'booking-1',
        amountPaid: 80,
        changeGiven: 8,
        recordedByUserId: 'user-1',
      },
      select: { id: true },
    });
    expect(audit.record).toHaveBeenCalledWith(actor, 'create', 'lab_payments', 'pay-1');
    expect(result).toEqual({
      bookingId: 'booking-1',
      finalPrice: 72,
      amountPaid: 80,
      changeGiven: 8,
    });
  });

  it('accepts exactly the price, with no change', async () => {
    const { lab, prisma } = setup(unpaid);
    await lab.recordPayment(actor, 'booking-1', 72);
    expect(prisma.labPayment.create.mock.calls[0][0].data.changeGiven).toBe(0);
  });

  it('refuses a partial payment', async () => {
    const { lab, prisma } = setup(unpaid);
    await expect(lab.recordPayment(actor, 'booking-1', 50)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.labPayment.create).not.toHaveBeenCalled();
  });

  it('refuses a second payment for the same booking', async () => {
    const { lab, prisma } = setup({ ...unpaid, payment: { id: 'pay-0' } });
    await expect(lab.recordPayment(actor, 'booking-1', 72)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(prisma.labPayment.create).not.toHaveBeenCalled();
  });

  it('turns a racing duplicate (unique violation) into the same conflict', async () => {
    const { lab, prisma } = setup(unpaid);
    prisma.labPayment.create.mockRejectedValue({ code: 'P2002' });
    await expect(lab.recordPayment(actor, 'booking-1', 72)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('reports a booking that is not in this clinic as not found', async () => {
    const { lab } = setup(null);
    await expect(lab.recordPayment(actor, 'missing', 72)).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('labBookingMoney (card 12.5, D-242)', () => {
  it('sums the tests of a booking, each priced as a visit is', () => {
    const money = labBookingMoney([
      { priceSnapshot: 100, typeDiscountPercent: 10, offerDiscountPercent: 20 },
      { priceSnapshot: 50, typeDiscountPercent: 0, offerDiscountPercent: 0 },
    ]);
    expect(money.gross).toBe(150);
    expect(money.typeDiscount).toBe(10);
    expect(money.offerDiscount).toBe(18);
    expect(money.net).toBe(122);
  });
});

describe('totalsByKind with lab visits (card 12.5, D-244)', () => {
  it('counts paid lab bookings as their own kind', () => {
    const kinds = totalsByKind([
      { kind: 'appointment', gross: 100, typeDiscount: 0, offerDiscount: 0, net: 100 },
      { kind: 'lab', gross: 72, typeDiscount: 0, offerDiscount: 0, net: 72 },
    ]);
    expect(kinds.appointment.visits).toBe(1);
    expect(kinds.lab.visits).toBe(1);
    expect(kinds.lab.net).toBe(72);
  });
});
