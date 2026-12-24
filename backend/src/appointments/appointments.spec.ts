import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import { weekdayOf } from '../doctors/browse/availability.rules';
import { AppointmentsService } from './appointments.service';
import {
  clinicDateOf,
  handoffMessage,
  isExclusionViolation,
  whatsappHandoffUrl,
} from './booking.rules';
import { priceBreakdown } from './pricing';

const CLINIC = '11111111-1111-4111-8111-111111111111';
const DOCTOR = '77777777-7777-4777-8777-777777777777';
const DOCTOR_SPECIALTY = '6f1f4c1e-2b7a-4c55-9d1e-3a8b7c6d5e4f';
const PATIENT = '44444444-4444-4444-8444-444444444444';
const APPT = '88888888-8888-4888-8888-888888888888';
const DATE = '2026-12-10'; // Cairo is UTC+2 in December: 09:00 local is 07:00 UTC
const WD = weekdayOf(DATE);

const patient: AuthUser = { subjectType: 'patient', subjectId: PATIENT, clinicId: CLINIC };
const staff: AuthUser = {
  subjectType: 'staff',
  subjectId: '66666666-6666-4666-8666-666666666666',
  clinicId: CLINIC,
  role: 'doctor',
};

const request = {
  doctorId: DOCTOR,
  startsAt: '2026-12-10T07:00:00.000Z',
  complaint: '  Headache for three days  ',
  locale: 'en' as const,
};

type OfferRow = {
  id: string;
  titleAr: string;
  titleEn: string;
  discountPercent: { toString(): string } | null;
  discountAmount?: { toString(): string } | null;
  endsAt: Date;
};

function build(
  opts: {
    price?: number | null;
    consultationPrice?: number | null;
    busy?: unknown[];
    taken?: unknown[];
    createError?: unknown;
    offers?: OfferRow[];
  } = {},
) {
  // Offers the query returns: the service asks only for active ones, so the stub returns what the test passes in.
  const offerFindMany = jest.fn().mockImplementation(async (args: { orderBy: unknown }) => {
    void args;
    return opts.offers ?? [];
  });
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([]),
    offer: { findMany: offerFindMany },
    doctorSchedule: {
      findMany: jest.fn().mockResolvedValue([{ weekday: WD, startMinute: 540, endMinute: 660 }]),
    },
    doctorTimeOff: { findMany: jest.fn().mockResolvedValue([]) },
    appointment: {
      // The queue lookup asks for queue numbers; the slot check asks for busy times.
      findMany: jest
        .fn()
        .mockImplementation(async (args: { select?: Record<string, unknown> }) =>
          args.select && 'queueNumber' in args.select ? (opts.taken ?? []) : (opts.busy ?? []),
        ),
      create: jest.fn().mockImplementation(async ({ data }) => {
        if (opts.createError) throw opts.createError;
        return {
          id: APPT,
          startsAt: data.startsAt,
          endsAt: data.endsAt,
          status: data.status,
          finalPrice: data.finalPrice,
          priceSnapshot: data.priceSnapshot,
          kind: data.kind,
          queueNumber: data.queueNumber,
        };
      }),
    },
  };
  const prisma = {
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
    doctor: {
      findFirst: jest.fn().mockResolvedValue({
        id: DOCTOR,
        price: opts.price === undefined ? 500 : opts.price,
        consultationPrice: opts.consultationPrice === undefined ? 200 : opts.consultationPrice,
        slotMinutes: 30,
        specialtyId: DOCTOR_SPECIALTY,
        user: { fullName: 'Dr. Hala Ibrahim' },
      }),
    },
    patient: {
      findFirst: jest
        .fn()
        .mockResolvedValue({
          fullName: 'Sara Ali',
          patientType: { nameAr: 'شركة', nameEn: 'Company', discountPercent: 10 },
        }),
    },
    offer: { findMany: offerFindMany },
    clinic: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Cairo' }) },
  };
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const config = { get: jest.fn().mockReturnValue('+20 100 123 4567') };
  const service = new AppointmentsService(
    prisma as unknown as PrismaService,
    audit as unknown as AuditService,
    config as never,
  );
  return { service, prisma, tx, audit, offerFindMany };
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-11-30T12:00:00Z') });
});
afterEach(() => {
  jest.useRealTimers();
});

describe('pricing (card 2.4, D-158)', () => {
  it('applies the patient-type discount to the doctor price', () => {
    expect(priceBreakdown({ doctorPrice: 500, typeDiscountPercent: 10 })).toMatchObject({
      finalPrice: 450,
      typeDiscountAmount: 50,
    });
  });

  it('applies the offer after the type discount, not on the full price', () => {
    // 500 x 0.90 = 450, then x 0.80 = 360
    const price = priceBreakdown({
      doctorPrice: 500,
      typeDiscountPercent: 10,
      offerDiscountPercent: 20,
    });
    expect(price.finalPrice).toBe(360);
    expect(price.offerDiscountAmount).toBe(90);
  });

  it('keeps the price when there is no discount', () => {
    expect(priceBreakdown({ doctorPrice: 250.5, typeDiscountPercent: 0 }).finalPrice).toBe(250.5);
  });

  it('rounds each step to the cent, and handles two-decimal percentages exactly', () => {
    expect(priceBreakdown({ doctorPrice: 100, typeDiscountPercent: 33.33 }).finalPrice).toBe(66.67);
    expect(priceBreakdown({ doctorPrice: 333.33, typeDiscountPercent: 10 }).finalPrice).toBe(300);
  });
});

describe('booking rules (card 2.4)', () => {
  it('works out the clinic-local date of an instant', () => {
    expect(clinicDateOf(new Date('2026-12-09T23:30:00Z'), 'Africa/Cairo')).toBe('2026-12-10');
  });

  it('builds a wa.me link with the clinic number in the path when it is set, and a chooser link without one', () => {
    expect(whatsappHandoffUrl({ clinicNumber: '+20 100 123 4567', message: 'Hi' })).toBe(
      'https://wa.me/201001234567?text=Hi',
    );
    expect(whatsappHandoffUrl({ message: 'Hi there' })).toBe('https://wa.me/?text=Hi%20there');
  });

  it('writes the handoff message in the chosen language, with no complaint in it', () => {
    const en = handoffMessage('en', {
      patient: 'Sara',
      doctor: 'Dr. Hala',
      date: '2026-12-10',
      time: '09:00',
      price: 450,
    });
    expect(en).toContain('Price: 450.00');
    expect(en).not.toMatch(/complaint/i);
    expect(
      handoffMessage('ar', {
        patient: 'Sara',
        doctor: 'Dr. Hala',
        date: '2026-12-10',
        time: '09:00',
        price: 450,
      }),
    ).toContain('السعر: 450.00');
  });

  it('recognises the exclusion-constraint violation from Postgres', () => {
    expect(isExclusionViolation({ code: '23P01' })).toBe(true);
    expect(isExclusionViolation({ meta: { code: '23P01' } })).toBe(true);
    expect(isExclusionViolation(new Error('something else'))).toBe(false);
  });
});

describe('price preview', () => {
  it('shows the patient what they will pay, with their type discount', async () => {
    const { service } = build();
    expect(await service.pricePreview(patient, DOCTOR)).toMatchObject({
      doctorId: DOCTOR,
      finalPrice: 450,
      patientType: { nameAr: 'شركة', nameEn: 'Company' },
    });
  });

  it('a doctor with no price yet cannot be booked', async () => {
    const { service } = build({ price: null });
    await expect(service.pricePreview(patient, DOCTOR)).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('booking (card 2.4)', () => {
  it('only patients can book', async () => {
    const { service, prisma } = build();
    await expect(service.create(staff, request)).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('saves a pending booking with snapshot prices, locks the doctor row, and returns the WhatsApp link', async () => {
    const { service, tx, audit } = build();
    const result = await service.create(patient, request);

    expect(tx.$queryRaw).toHaveBeenCalledTimes(1); // the FOR UPDATE lock on the doctor
    const data = tx.appointment.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      clinicId: CLINIC,
      patientId: PATIENT,
      doctorId: DOCTOR,
      status: 'pending',
      complaint: 'Headache for three days',
      priceSnapshot: 500,
      typeDiscountPercent: 10,
      offerDiscountPercent: null,
      finalPrice: 450,
    });
    expect(data.startsAt.toISOString()).toBe('2026-12-10T07:00:00.000Z');
    expect(data.endsAt.toISOString()).toBe('2026-12-10T07:30:00.000Z');
    expect(audit.record).toHaveBeenCalledWith(patient, 'create', 'appointments', APPT);

    expect(result.appointment).toMatchObject({ id: APPT, status: 'pending', finalPrice: 450 });
    const url = new URL(result.whatsappUrl);
    expect(url.origin + url.pathname).toBe('https://wa.me/201001234567');
    expect(url.searchParams.get('text')).toContain('Dr. Hala Ibrahim');
    expect(url.searchParams.get('text')).toContain('Price: 450.00');
  });

  it("a time outside the doctor's working hours is refused", async () => {
    const { service, tx } = build();
    // 09:15 is not on the 30-minute grid that starts at 09:00
    await expect(
      service.create(patient, { ...request, startsAt: '2026-12-10T07:15:00.000Z' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.appointment.create).not.toHaveBeenCalled();
  });

  it('a time after the working hours end is refused', async () => {
    const { service } = build();
    // 11:00 local is the end of the window, so the slot would not fit
    await expect(
      service.create(patient, { ...request, startsAt: '2026-12-10T09:00:00.000Z' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('a slot already booked by someone else is refused (concurrent booking)', async () => {
    const { service, tx } = build({
      busy: [
        { startsAt: new Date('2026-12-10T07:30:00Z'), endsAt: new Date('2026-12-10T08:00:00Z') },
      ],
    });
    // 07:30 is inside the 07:00 to 09:00 window but is not the window start, so only its own slot can be asked for.
    await expect(service.create(patient, { ...request, startsAt: '2026-12-10T07:30:00.000Z' })).rejects.toBeInstanceOf(ConflictException);
    expect(tx.appointment.create).not.toHaveBeenCalled();
  });

  it('a window start that is already booked takes the next free slot in the window (D-326)', async () => {
    const { service, tx } = build({
      busy: [
        { startsAt: new Date('2026-12-10T07:00:00Z'), endsAt: new Date('2026-12-10T07:30:00Z') },
      ],
    });
    await service.create(patient, request);
    expect(tx.appointment.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ startsAt: new Date('2026-12-10T07:30:00Z') }) }),
    );
  });

  it('a booking that loses the race at the database is refused as a conflict', async () => {
    const { service, audit } = build({
      createError: Object.assign(new Error('exclusion'), { code: '23P01' }),
    });
    await expect(service.create(patient, request)).rejects.toBeInstanceOf(ConflictException);
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('a doctor who has not set a price or slot length cannot be booked', async () => {
    const { service, tx } = build({ price: null });
    await expect(service.create(patient, request)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.appointment.create).not.toHaveBeenCalled();
  });
});

const CAIRO_NOON_OFFERS: OfferRow[] = [
  {
    id: 'offer-10',
    titleAr: 'عشرة',
    titleEn: 'Ten',
    discountPercent: { toString: () => '10' },
    discountAmount: null,
    endsAt: new Date('2026-12-20T00:00:00Z'),
  },
  {
    id: 'offer-25',
    titleAr: 'خمسة وعشرون',
    titleEn: 'Twenty-five',
    discountPercent: { toString: () => '25' },
    discountAmount: null,
    endsAt: new Date('2026-12-15T00:00:00Z'),
  },
];

describe('offers at booking (card 6.3, FR-O6, BR-14 to BR-16)', () => {
  it('offers a doctor only the offers of that doctor\'s specialization, or offers made without a type (card 3 follow-up)', async () => {
    const { service, offerFindMany } = build();
    await service.create(patient, request);
    expect(offerFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: [{ offerTypeId: null }, { offerType: { specialtyId: DOCTOR_SPECIALTY } }],
        }),
      }),
    );
  });

  it('asks only for appointment offers running at the booking time, not removed (D-233)', async () => {
    const { service, offerFindMany } = build();
    await service.create(patient, request);
    expect(offerFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          targetType: 'appointment',
          removedAt: null,
          startsAt: { lte: new Date('2026-11-30T12:00:00Z') },
          endsAt: { gt: new Date('2026-11-30T12:00:00Z') },
        }),
      }),
    );
  });

  it('applies the biggest offer, stacked after the type discount, and snapshots it on the booking', async () => {
    const { service, tx } = build({ offers: CAIRO_NOON_OFFERS });
    const result = await service.create(patient, request);
    const data = tx.appointment.create.mock.calls[0][0].data;
    // 500 x 0.90 = 450, then x 0.75 = 337.50
    expect(data).toMatchObject({
      offerId: 'offer-25',
      offerDiscountPercent: 25,
      finalPrice: 337.5,
    });
    expect(result.appointment).toMatchObject({
      offerDiscountPercent: 25,
      finalPrice: 337.5,
      offer: { id: 'offer-25', discountPercent: 25 },
    });
  });

  it('writes the offer into the WhatsApp message', async () => {
    const { service } = build({ offers: CAIRO_NOON_OFFERS });
    const result = await service.create(patient, request);
    expect(new URL(result.whatsappUrl).searchParams.get('text')).toContain(
      'Offer: Twenty-five (25%)',
    );
  });

  it('stores no offer when none is running', async () => {
    const { service, tx } = build({ offers: [] });
    const result = await service.create(patient, request);
    expect(tx.appointment.create.mock.calls[0][0].data).toMatchObject({
      offerId: null,
      offerDiscountPercent: null,
      finalPrice: 450,
    });
    expect(result.appointment.offer).toBeNull();
  });

  it('the price preview shows the offer that would apply', async () => {
    const { service } = build({ offers: CAIRO_NOON_OFFERS });
    expect(await service.pricePreview(patient, DOCTOR)).toMatchObject({
      finalPrice: 337.5,
      offerDiscountPercent: 25,
      offer: { id: 'offer-25', titleEn: 'Twenty-five', discountPercent: 25 },
    });
  });
});

describe('consultations and queue numbers (card 10.3, D-205, D-206)', () => {
  it('books a consultation at the consultation price, with no complaint stored', async () => {
    const { service, tx } = build();
    const result = await service.create(patient, {
      ...request,
      kind: 'consultation',
      complaint: undefined,
    });
    const data = tx.appointment.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      kind: 'consultation',
      complaint: '',
      priceSnapshot: 200,
      typeDiscountPercent: 10,
      finalPrice: 180,
    });
    expect(result.appointment).toMatchObject({ kind: 'consultation', finalPrice: 180 });
  });

  it('keeps the appointment price and complaint for an appointment, as before', async () => {
    const { service, tx } = build();
    await service.create(patient, request);
    expect(tx.appointment.create.mock.calls[0][0].data).toMatchObject({
      kind: 'appointment',
      complaint: 'Headache for three days',
      priceSnapshot: 500,
    });
  });

  it('refuses a consultation with a doctor who has no consultation price', async () => {
    const { service, tx } = build({ consultationPrice: null });
    await expect(
      service.create(patient, { ...request, kind: 'consultation' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.appointment.create).not.toHaveBeenCalled();
  });

  it('asks an appointment for its complaint', async () => {
    const { service } = build();
    await expect(
      service.create(patient, { ...request, complaint: undefined }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('gives the next queue number for the visit day, after the numbers already taken', async () => {
    const { service, tx } = build({ taken: [{ queueNumber: 1 }, { queueNumber: 2 }] });
    await service.create(patient, { ...request, kind: 'consultation' });
    const data = tx.appointment.create.mock.calls[0][0].data;
    expect(data.queueNumber).toBe(3);
    expect(data.queueDate).toEqual(new Date(`${DATE}T00:00:00.000Z`));
  });

  it('starts the queue at 1 when nothing is taken that day', async () => {
    const { service, tx } = build({ taken: [] });
    await service.create(patient, { ...request, kind: 'consultation' });
    expect(tx.appointment.create.mock.calls[0][0].data.queueNumber).toBe(1);
  });

  it('a consultation never takes an offer (ziad, 24 Dec): no offer query and no discount', async () => {
    const { service, offerFindMany } = build();
    const price = await service.pricePreview(patient, DOCTOR, 'consultation');
    expect(offerFindMany).not.toHaveBeenCalled();
    expect(price).toMatchObject({ kind: 'consultation', offer: null });
  });

  it('prices a consultation preview at the consultation price', async () => {
    const { service } = build();
    expect(await service.pricePreview(patient, DOCTOR, 'consultation')).toMatchObject({
      kind: 'consultation',
      finalPrice: 180,
    });
  });
});
