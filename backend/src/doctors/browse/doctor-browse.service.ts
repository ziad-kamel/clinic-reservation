import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { isValidDateString, nextDateString, zonedTimeToUtc } from '../timezone';
import { daysInMonth, slotsForDay, type Range } from './availability.rules';

/** Public browsing of doctors and their free slots (card 2.3). Booking is card 2.4. */
@Injectable()
export class DoctorBrowseService {
  constructor(private readonly prisma: PrismaService) {}

  /** Active doctors in the clinic, by name. bookable is true once the doctor has set a price and slot length (D-146). */
  async listDoctors(clinicId: string, specialtyId?: string) {
    const rows = await this.prisma.doctor.findMany({
      where: { clinicId, user: { isActive: true }, ...(specialtyId ? { specialtyId } : {}) },
      orderBy: { user: { fullName: 'asc' } },
      select: {
        id: true,
        price: true,
        slotMinutes: true,
        specialty: { select: { id: true, nameAr: true, nameEn: true } },
        user: { select: { fullName: true } },
      },
    });
    return rows.map((row) => ({
      id: row.id,
      fullName: row.user.fullName,
      specialty: row.specialty,
      price: row.price === null ? null : Number(row.price),
      slotMinutes: row.slotMinutes,
      bookable: row.price !== null && row.slotMinutes !== null,
    }));
  }

  /** Free slots for one day, in UTC instants. The screen shows them in the clinic's timezone. */
  async availability(clinicId: string, doctorId: string, date: string, now = new Date()) {
    if (!isValidDateString(date)) {
      throw new BadRequestException('Date must be a real calendar date (YYYY-MM-DD).');
    }
    const ctx = await this.context(clinicId, doctorId);
    const dayStart = zonedTimeToUtc(date, 0, ctx.timeZone);
    const dayEnd = zonedTimeToUtc(nextDateString(date), 0, ctx.timeZone);
    const byDay = await this.slotsInRange(ctx, dayStart, dayEnd, now, [date]);
    const slots = byDay.get(date) ?? [];
    return {
      date,
      timeZone: ctx.timeZone,
      slots: slots.map((s) => ({ startsAt: s.startsAt.toISOString(), endsAt: s.endsAt.toISOString() })),
    };
  }

  /** Days of the month (clinic time) that have at least one free slot, for the calendar. */
  async bookableDates(clinicId: string, doctorId: string, month: string, now = new Date()) {
    const ctx = await this.context(clinicId, doctorId);
    const days = daysInMonth(month);
    const monthStart = zonedTimeToUtc(days[0], 0, ctx.timeZone);
    const monthEnd = zonedTimeToUtc(nextDateString(days[days.length - 1]), 0, ctx.timeZone);
    const byDay = await this.slotsInRange(ctx, monthStart, monthEnd, now, days);
    return {
      month,
      timeZone: ctx.timeZone,
      dates: days.filter((d) => (byDay.get(d)?.length ?? 0) > 0),
    };
  }

  private async context(clinicId: string, doctorId: string) {
    const doctor = await this.prisma.doctor.findFirst({
      where: { id: doctorId, clinicId, user: { isActive: true } },
      select: { id: true, slotMinutes: true },
    });
    if (!doctor) {
      throw new NotFoundException('Doctor not found.');
    }
    const clinic = await this.prisma.clinic.findUnique({ where: { id: clinicId }, select: { timezone: true } });
    if (!clinic) {
      throw new NotFoundException('Clinic not found.');
    }
    return { doctorId: doctor.id, clinicId, slotMinutes: doctor.slotMinutes, timeZone: clinic.timezone };
  }

  /** Loads the schedule and time off once for a span of days, then works out each day. */
  private async slotsInRange(
    ctx: { doctorId: string; clinicId: string; slotMinutes: number | null; timeZone: string },
    rangeStart: Date,
    rangeEnd: Date,
    now: Date,
    days: string[],
  ): Promise<Map<string, ReturnType<typeof slotsForDay>>> {
    const [windows, timeOffRows] = await Promise.all([
      this.prisma.doctorSchedule.findMany({
        where: { doctorId: ctx.doctorId, clinicId: ctx.clinicId },
        select: { weekday: true, startMinute: true, endMinute: true },
      }),
      this.prisma.doctorTimeOff.findMany({
        where: { doctorId: ctx.doctorId, clinicId: ctx.clinicId, startsAt: { lt: rangeEnd }, endsAt: { gt: rangeStart } },
        select: { startsAt: true, endsAt: true },
      }),
    ]);
    const timeOff: Range[] = timeOffRows;
    const byDay = new Map<string, ReturnType<typeof slotsForDay>>();
    for (const date of days) {
      byDay.set(
        date,
        slotsForDay({
          date,
          timeZone: ctx.timeZone,
          windows,
          slotMinutes: ctx.slotMinutes,
          timeOff,
          busy: [],
          now,
        }),
      );
    }
    return byDay;
  }
}
