import { paymentBlock } from './payment.rules';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { nextDateString, isValidDateString, sameClinicDay, zonedTimeToUtc } from '../doctors/timezone';
import { staffActionBlock, targetStatusOf, type StaffAction } from './staff-appointment.rules';
import { priceBreakdown } from '../appointments/pricing';
import { slotsForDay, weekdayOf } from '../doctors/browse/availability.rules';
import { clinicDateOf, isExclusionViolation } from '../appointments/booking.rules';
import { nextQueueNumber } from '../appointments/queue.rules';

const NO_LONGER_FREE_DESK = 'That time is no longer available. Please choose another.';

/** Fields the desk may see. The complaint and anything clinical are never selected (FR-S5). */
const DESK_SELECT = {
  id: true,
  startsAt: true,
  endsAt: true,
  status: true,
  kind: true,
  queueNumber: true,
  priceSnapshot: true,
  typeDiscountPercent: true,
  offerDiscountPercent: true,
  finalPrice: true,
  payment: { select: { id: true } },
  doctor: { select: { id: true, user: { select: { fullName: true } } } },
  patient: { select: { id: true, fullName: true, phone: true } },
} as const;

type DeskRow = {
  id: string;
  startsAt: Date;
  endsAt: Date;
  status: string;
  kind: string;
  queueNumber: number | null;
  priceSnapshot: unknown;
  typeDiscountPercent: unknown;
  offerDiscountPercent: unknown;
  finalPrice: unknown;
  payment: { id: string } | null;
  doctor: { id: string; user: { fullName: string } };
  patient: { id: string; fullName: string; phone: string };
};

/** The staff desk: the day's bookings, and confirm, cancel and no-show (card 3.1). */
@Injectable()
export class StaffAppointmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(actor: AuthUser, filter: { date?: string; status?: string }, now = new Date()) {
    if (filter.date !== undefined && !isValidDateString(filter.date)) {
      throw new BadRequestException('Date must be a real calendar day, as YYYY-MM-DD.');
    }
    const timeZone = await this.clinicTimeZone(actor.clinicId);
    const range =
      filter.date === undefined
        ? undefined
        : {
            gte: zonedTimeToUtc(filter.date, 0, timeZone),
            lt: zonedTimeToUtc(nextDateString(filter.date), 0, timeZone),
          };

    const rows: DeskRow[] = await this.prisma.appointment.findMany({
      where: {
        clinicId: actor.clinicId,
        ...(filter.status ? { status: filter.status } : {}),
        ...(range ? { startsAt: range } : {}),
      },
      orderBy: { startsAt: 'asc' },
      take: 500,
      select: DESK_SELECT,
    });

    // Guest doctor offer requests (D-355) sit in the same day table, marked as guest offers until the desk confirms them.
    // They are not visits, so a filter on a visit status other than pending or confirmed leaves them out.
    const guestRows =
      filter.status === undefined || filter.status === 'pending' || filter.status === 'confirmed'
        ? await this.prisma.offerBooking.findMany({
            where: {
              clinicId: actor.clinicId,
              doctorId: { not: null },
              ...(range ? { windowStartsAt: range } : {}),
            },
            orderBy: { windowStartsAt: 'asc' },
            take: 500,
            select: {
              id: true,
              fullName: true,
              phone: true,
              doctorId: true,
              windowStartsAt: true,
              windowEndsAt: true,
              confirmedAt: true,
              priceSnapshot: true,
              offer: { select: { discountPercent: true, discountAmount: true } },
              doctor: { select: { price: true, user: { select: { fullName: true } } } },
            },
          })
        : [];

    const items = [
      ...rows.map((row) => toDeskItem(row, now, timeZone)),
      ...guestRows
        .filter((row) => row.windowStartsAt !== null && row.windowEndsAt !== null && row.doctorId !== null)
        .map((row) => toGuestDeskItem(row, now)),
    ];
    items.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    return { timeZone, items: items.slice(0, 500) };
  }

  /** Applies a staff action. The update only succeeds while the status is still the one that was checked. */
  async act(actor: AuthUser, id: string, action: StaffAction, now = new Date()) {
    const row = await this.prisma.appointment.findFirst({
      where: { id, clinicId: actor.clinicId },
      select: { id: true, status: true, startsAt: true },
    });
    if (!row) {
      throw new NotFoundException('Appointment not found.');
    }
    const timeZone = await this.clinicTimeZone(actor.clinicId);
    const onToday = sameClinicDay(row.startsAt, now, timeZone);
    const block = staffActionBlock(action, row.status, row.startsAt, now, onToday);
    if (block) {
      throw new ConflictException(block);
    }

    const target = targetStatusOf(action);
    const changed = await this.prisma.appointment.updateMany({
      where: { id: row.id, clinicId: actor.clinicId, status: row.status },
      data: { status: target },
    });
    if (changed.count === 0) {
      throw new ConflictException('This appointment was already changed. Reload the page.');
    }
    await this.audit.record(actor, 'update', 'appointments', row.id);
    return { id: row.id, status: target };
  }

  /**
   * Moves a booking that has not started to a new free time (D-287, V1.1-6). The same doctor, slot and
   * queue rules as booking apply, and the booking's own old time does not block the new one.
   */
  async reschedule(actor: AuthUser, id: string, startsAtIso: string, now = new Date()) {
    const row = await this.prisma.appointment.findFirst({
      where: { id, clinicId: actor.clinicId },
      select: {
        id: true,
        status: true,
        startsAt: true,
        queueDate: true,
        doctorId: true,
        doctor: { select: { slotMinutes: true } },
      },
    });
    if (!row) {
      throw new NotFoundException('Appointment not found.');
    }
    if (row.status !== 'pending' && row.status !== 'confirmed') {
      throw new ConflictException('Only a pending or confirmed booking can move to another time.');
    }
    if (row.startsAt.getTime() <= now.getTime()) {
      throw new ConflictException('This visit has started. It cannot move.');
    }
    const startsAt = new Date(startsAtIso);
    if (Number.isNaN(startsAt.getTime())) {
      throw new BadRequestException('Choose a valid date and time.');
    }
    if (startsAt.getTime() <= now.getTime()) {
      throw new BadRequestException('Choose a time in the future.');
    }
    const timeZone = await this.clinicTimeZone(actor.clinicId);
    const date = clinicDateOf(startsAt, timeZone);
    const sameDay = clinicDateOf(row.startsAt, timeZone) === date;
    const slotMinutes = row.doctor.slotMinutes;
    if (slotMinutes === null) {
      throw new ConflictException('This doctor is not taking bookings yet.');
    }

    try {
      const result = await this.prisma.$transaction(async (tx) => {
        // Lock the doctor, like booking does, so two desks cannot take the same time (D-157).
        await tx.$queryRaw`SELECT id FROM doctors WHERE id = ${row.doctorId}::uuid FOR UPDATE`;
        const dayStart = zonedTimeToUtc(date, 0, timeZone);
        const dayEnd = zonedTimeToUtc(nextDateString(date), 0, timeZone);
        const [windows, timeOff, busy] = await Promise.all([
          tx.doctorSchedule.findMany({
            where: { doctorId: row.doctorId, clinicId: actor.clinicId, weekday: weekdayOf(date) },
            select: { weekday: true, startMinute: true, endMinute: true },
          }),
          tx.doctorTimeOff.findMany({
            where: {
              doctorId: row.doctorId,
              clinicId: actor.clinicId,
              startsAt: { lt: dayEnd },
              endsAt: { gt: dayStart },
            },
            select: { startsAt: true, endsAt: true },
          }),
          tx.appointment.findMany({
            where: {
              doctorId: row.doctorId,
              id: { not: row.id },
              status: { not: 'cancelled' },
              startsAt: { lt: dayEnd },
              endsAt: { gt: dayStart },
            },
            select: { startsAt: true, endsAt: true },
          }),
        ]);
        const free = slotsForDay({ date, timeZone, windows, slotMinutes, timeOff, busy, now: new Date() });
        const slot = free.find((s) => s.startsAt.getTime() === startsAt.getTime());
        if (!slot) {
          throw new ConflictException(NO_LONGER_FREE_DESK);
        }

        // Keep the queue number when the day is the same. On a new day, take the next number for that day.
        let queueDate = row.queueDate;
        let queueNumber: number | undefined;
        if (!sameDay) {
          queueDate = new Date(`${date}T00:00:00.000Z`);
          const taken = await tx.appointment.findMany({
            where: { doctorId: row.doctorId, queueDate },
            select: { queueNumber: true },
          });
          queueNumber = nextQueueNumber(taken.map((t) => t.queueNumber ?? 0));
        }

        const changed = await tx.appointment.updateMany({
          where: { id: row.id, clinicId: actor.clinicId, status: row.status },
          data: {
            startsAt: slot.startsAt,
            endsAt: slot.endsAt,
            queueDate,
            ...(queueNumber !== undefined ? { queueNumber } : {}),
          },
        });
        if (changed.count === 0) {
          throw new ConflictException('This appointment was already changed. Reload the page.');
        }
        return { id: row.id, startsAt: slot.startsAt, endsAt: slot.endsAt };
      });
      await this.audit.record(actor, 'update', 'appointments', row.id);
      return result;
    } catch (err) {
      if (err instanceof ConflictException || err instanceof BadRequestException) throw err;
      if (isExclusionViolation(err)) throw new ConflictException(NO_LONGER_FREE_DESK);
      throw err;
    }
  }

  private async clinicTimeZone(clinicId: string): Promise<string> {
    const clinic = await this.prisma.clinic.findUnique({
      where: { id: clinicId },
      select: { timezone: true },
    });
    if (!clinic) {
      throw new NotFoundException('Clinic not found.');
    }
    return clinic.timezone;
  }
}

/** Shapes one booking for the desk, with the actions the screen may offer. */
/** The price steps for one visit: doctor price, each discount, and the total (same rule as the booking). */
export function visitBreakdown(row: {
  priceSnapshot: unknown;
  typeDiscountPercent: unknown;
  offerDiscountPercent: unknown;
}) {
  return priceBreakdown({
    doctorPrice: Number(row.priceSnapshot),
    typeDiscountPercent: Number(row.typeDiscountPercent),
    offerDiscountPercent: row.offerDiscountPercent === null ? 0 : Number(row.offerDiscountPercent),
  });
}

/** A guest's doctor offer request (D-355), shaped like a desk row. Its status is pending until the desk confirms it. */
export function toGuestDeskItem(
  row: {
    id: string;
    fullName: string;
    phone: string;
    doctorId: string | null;
    windowStartsAt: Date | null;
    windowEndsAt: Date | null;
    confirmedAt: Date | null;
    priceSnapshot: unknown;
    offer: { discountPercent: unknown; discountAmount: unknown };
    doctor: { price: unknown; user: { fullName: string } } | null;
  },
  now: Date,
) {
  const confirmed = row.confirmedAt !== null;
  const doctorPrice = row.doctor?.price === null || row.doctor?.price === undefined ? 0 : Number(row.doctor.price);
  const breakdown = priceBreakdown({
    doctorPrice,
    typeDiscountPercent: 0,
    offerDiscountPercent: row.offer.discountPercent === null ? 0 : Number(row.offer.discountPercent),
    offerFixedPrice: row.offer.discountAmount === null ? undefined : Number(row.offer.discountAmount),
  });
  return {
    id: row.id,
    source: 'guest_offer' as const,
    startsAt: (row.windowStartsAt as Date).toISOString(),
    endsAt: (row.windowEndsAt as Date).toISOString(),
    status: confirmed ? ('confirmed' as const) : ('pending' as const),
    kind: 'appointment' as const,
    queueNumber: null,
    finalPrice: Number(row.priceSnapshot),
    breakdown,
    paid: false,
    doctor: { id: row.doctorId as string, name: row.doctor?.user.fullName ?? '' },
    patient: { id: null, name: row.fullName, phone: row.phone },
    actions: {
      confirm: !confirmed && (row.windowStartsAt as Date) > now,
      cancel: false,
      noShow: false,
      pay: false,
      changeTime: false,
    },
    guestConfirmed: confirmed,
  };
}

export function toDeskItem(row: DeskRow, now: Date, timeZone: string) {
  const onToday = sameClinicDay(row.startsAt, now, timeZone);
  const allowed = (action: StaffAction) =>
    staffActionBlock(action, row.status, row.startsAt, now, onToday) === null;
  return {
    id: row.id,
    source: 'appointment' as const,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    status: row.status,
    kind: row.kind === 'consultation' ? 'consultation' : 'appointment',
    queueNumber: row.queueNumber,
    finalPrice: Number(row.finalPrice),
    breakdown: visitBreakdown(row),
    paid: row.payment !== null,
    doctor: { id: row.doctor.id, name: row.doctor.user.fullName },
    patient: { id: row.patient.id, name: row.patient.fullName, phone: row.patient.phone },
    actions: {
      confirm: allowed('confirm'),
      cancel: allowed('cancel'),
      noShow: allowed('no-show'),
      pay: paymentBlock(row.status, row.startsAt, now, row.payment !== null, onToday) === null,
    },
  };
}
