import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { OfferBookingsService } from './offer-bookings.service';

const CLINIC = '11111111-1111-4111-8111-111111111111';
const NOW = new Date('2026-12-26T10:00:00.000Z');
const SPECIALTY = 'spec-1';
const WINDOW = '2026-12-27T09:00:00.000Z';

const runningDoctorOffer = {
  titleAr: 'باطنة',
  titleEn: 'Internal medicine',
  removedAt: null,
  startsAt: new Date('2026-12-20T00:00:00.000Z'),
  endsAt: new Date('2027-01-20T00:00:00.000Z'),
  discountPercent: { toString: () => '10' },
  discountAmount: null,
  offerType: { specialtyId: SPECIALTY, bookNow: true },
};

const doctor = {
  id: 'd1',
  price: { toString: () => '200' },
  specialtyId: SPECIALTY,
  user: { fullName: 'Dr Sara' },
};

const dto = {
  clinicId: CLINIC,
  fullName: 'Ali Hassan',
  phone: '01001234567',
  gender: 'male',
  doctorId: 'd1',
  date: '2026-12-27',
  windowStartsAt: WINDOW,
};

function setup(overrides: { offer?: unknown; doctor?: unknown; windows?: unknown[] } = {}) {
  const prisma = {
    offer: {
      findFirst: jest.fn().mockResolvedValue('offer' in overrides ? overrides.offer : runningDoctorOffer),
    },
    doctor: { findFirst: jest.fn().mockResolvedValue('doctor' in overrides ? overrides.doctor : doctor) },
    offerBooking: {
      create: jest.fn().mockResolvedValue({ id: 'b1' }),
      findFirst: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  const doctors = {
    availability: jest.fn().mockResolvedValue({
      windows: overrides.windows ?? [{ startsAt: WINDOW, endsAt: '2026-12-27T10:00:00.000Z', free: true }],
    }),
  };
  return { service: new OfferBookingsService(prisma as never, doctors as never), prisma, doctors };
}

describe('guest doctor offer booking (D-355)', () => {
  it('books the chosen free window with the offer discount and no patient record', async () => {
    const { service, prisma } = setup();
    const result = await service.bookDoctorAsGuest(CLINIC, 'o1', dto, NOW);
    expect(result).toEqual(expect.objectContaining({ id: 'b1', price: 180, doctorName: 'Dr Sara' }));
    const data = prisma.offerBooking.create.mock.calls[0][0].data;
    expect(data).toEqual(
      expect.objectContaining({
        patientId: null,
        doctorId: 'd1',
        gender: 'male',
        priceSnapshot: 180,
        windowStartsAt: new Date(WINDOW),
      }),
    );
  });

  it('refuses an offer that is not a doctor offer, since the lookup only finds doctor offers', async () => {
    const { service } = setup({ offer: null });
    await expect(service.bookDoctorAsGuest(CLINIC, 'o1', dto, NOW)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refuses a doctor from another specialization', async () => {
    const { service } = setup({ doctor: { ...doctor, specialtyId: 'other' } });
    await expect(service.bookDoctorAsGuest(CLINIC, 'o1', dto, NOW)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses a window that is taken now', async () => {
    const { service } = setup({ windows: [{ startsAt: WINDOW, endsAt: '2026-12-27T10:00:00.000Z', free: false }] });
    await expect(service.bookDoctorAsGuest(CLINIC, 'o1', dto, NOW)).rejects.toBeInstanceOf(ConflictException);
  });

  it('refuses a time that has already passed', async () => {
    const { service } = setup();
    await expect(
      service.bookDoctorAsGuest(CLINIC, 'o1', { ...dto, windowStartsAt: '2026-12-26T08:00:00.000Z' }, NOW),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses a missing doctor', async () => {
    const { service } = setup({ doctor: null });
    await expect(service.bookDoctorAsGuest(CLINIC, 'o1', dto, NOW)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('confirms a guest doctor booking once', async () => {
    const { service, prisma } = setup();
    prisma.offerBooking.findFirst.mockResolvedValueOnce({ id: 'b1', confirmedAt: null });
    const actor = { clinicId: CLINIC, subjectId: 'u1', subjectType: 'staff' } as unknown as AuthUser;
    await expect(service.confirmDoctorGuest(actor, 'b1', NOW)).resolves.toEqual({ id: 'b1', confirmed: true });
    expect(prisma.offerBooking.updateMany).toHaveBeenCalledWith({
      where: { id: 'b1', clinicId: CLINIC, confirmedAt: null },
      data: { confirmedAt: NOW, confirmedByUserId: 'u1' },
    });
  });
});
