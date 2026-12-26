import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { OfferBookingsService } from './offer-bookings.service';

const NOW = new Date('2026-12-24T12:00:00.000Z');
const hours = (h: number) => new Date(NOW.getTime() + h * 3_600_000);
const patient = { subjectType: 'patient', subjectId: 'p1', clinicId: 'c1' } as AuthUser;

function build(offer: Record<string, unknown> | null) {
  const prisma = {
    offer: { findFirst: jest.fn().mockResolvedValue(offer) },
    offerBooking: {
      create: jest.fn().mockResolvedValue({
        id: 'b1',
        priceSnapshot: { toString: () => '80' },
        offerTitleAr: 'أشعة',
        offerTitleEn: 'Radiology',
      }),
    },
    patient: { findFirst: jest.fn().mockResolvedValue({ id: 'p1', fullName: 'Ali Hassan', phone: '+201001234567' }) },
  };
  return { service: new OfferBookingsService(prisma as never, { availability: jest.fn() } as never), prisma };
}

const runningGeneral = {
  id: 'o1',
  targetType: 'general',
  removedAt: null,
  startsAt: hours(-1),
  endsAt: hours(5),
  titleAr: 'أشعة',
  titleEn: 'Radiology',
  price: { toString: () => '80' },
  offerType: { bookNow: true },
};

describe('OfferBookingsService', () => {
  it('books a general offer for a signed-in patient with the name and phone on the account', async () => {
    const { service, prisma } = build(runningGeneral);
    const result = await service.bookForPatient(patient, 'o1', NOW);
    expect(prisma.offerBooking.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ patientId: 'p1', fullName: 'Ali Hassan', phone: '+201001234567' }),
      }),
    );
    expect(result).toEqual({ id: 'b1', offerTitleAr: 'أشعة', offerTitleEn: 'Radiology', price: 80 });
  });

  it('books a guest with the name and phone typed in, and refuses bad input', async () => {
    const { service, prisma } = build(runningGeneral);
    await service.bookAsGuest('c1', 'o1', { fullName: 'Sara', phone: '01001234567' }, NOW);
    expect(prisma.offerBooking.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ patientId: null, fullName: 'Sara' }) }),
    );
    await expect(service.bookAsGuest('c1', 'o1', { fullName: 'S', phone: '01001234567' }, NOW)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('refuses an offer that is not running, is removed, or has Book now off', async () => {
    const offers = [
      { ...runningGeneral, startsAt: hours(1) },
      { ...runningGeneral, removedAt: hours(-1) },
      { ...runningGeneral, offerType: { bookNow: false } },
    ];
    for (const offer of offers) {
      const { service, prisma } = build(offer);
      await expect(service.bookAsGuest('c1', 'o1', { fullName: 'Sara', phone: '01001234567' }, NOW)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(prisma.offerBooking.create).not.toHaveBeenCalled();
    }
  });

  it('refuses a guest on an offer for signed-in patients only, and still books the signed-in patient (26 Dec)', async () => {
    const loggedInOnly = { ...runningGeneral, loggedInOnly: true };
    const { service, prisma } = build(loggedInOnly);
    await expect(service.bookAsGuest('c1', 'o1', { fullName: 'Sara', phone: '01001234567' }, NOW)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.offerBooking.create).not.toHaveBeenCalled();
    await service.bookForPatient(patient, 'o1', NOW);
    expect(prisma.offerBooking.create).toHaveBeenCalledTimes(1);
  });

  it('refuses a day that is not a date', async () => {
    const { service } = build(null);
    await expect(service.listForDay('c1', '24-12-2026')).rejects.toBeInstanceOf(BadRequestException);
  });
});
