import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DOCTOR_PHOTO_STORE, type DoctorPhotoStore } from '../doctor-photo-store';
import { isValidDateString, nextDateString, zonedTimeToUtc } from '../timezone';
import { daysInMonth, fullDayGridForDay, slotsForDay, windowsForDay, type Range, type WeeklyWindow } from './availability.rules';
import { compareByRating } from './doctor-ranking';

type RatingStatRow = { doctor_id: string; avg_stars: string | number; rating_count: number };

/** Public browsing of doctors and their free slots (card 2.3). Booking is card 2.4. */
@Injectable()
export class DoctorBrowseService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(DOCTOR_PHOTO_STORE) private readonly photos: DoctorPhotoStore,
  ) {}

  /** Active doctors in the clinic, by name. bookable is true once the doctor has set a price and slot length (D-146). */
  async listDoctors(clinicId: string, specialtyId?: string) {
    const [rows, stats] = await Promise.all([
      this.prisma.doctor.findMany({
        where: { clinicId, user: { isActive: true }, ...(specialtyId ? { specialtyId } : {}) },
        orderBy: { user: { fullName: 'asc' } },
        select: {
          id: true,
          price: true,
          consultationPrice: true,
          slotMinutes: true,
          photoPath: true,
          specialty: { select: { id: true, nameAr: true, nameEn: true, emoji: true } },
          user: { select: { fullName: true } },
          // Weekly working windows, shown on the card (clinic local time, weekday 0 = Sunday).
          schedules: {
            select: { weekday: true, startMinute: true, endMinute: true },
            orderBy: [{ weekday: 'asc' }, { startMinute: 'asc' }],
          },
        },
      }),
      this.prisma.$queryRaw<RatingStatRow[]>`
        SELECT doctor_id, avg_stars, rating_count FROM doctor_rating_stats WHERE clinic_id = ${clinicId}::uuid`,
    ]);
    const byDoctor = new Map(stats.map((s) => [s.doctor_id, s]));
    const listed = rows.map((row) => {
      const stat = byDoctor.get(row.id);
      return {
        id: row.id,
        fullName: row.user.fullName,
        specialty: row.specialty,
        price: row.price === null ? null : Number(row.price),
        consultationPrice: row.consultationPrice === null ? null : Number(row.consultationPrice),
        photoUrl: this.photos.publicUrl(row.photoPath),
        slotMinutes: row.slotMinutes,
        bookable: row.price !== null && row.slotMinutes !== null,
        averageStars: stat ? Number(stat.avg_stars) : null,
        ratingCount: stat ? stat.rating_count : 0,
        schedule: row.schedules.map((w) => ({ weekday: w.weekday, startMinute: w.startMinute, endMinute: w.endMinute })),
      };
    });
    // Highest rated first (card 5.2, BR-8).
    return listed.sort(compareByRating);
  }

  /** Free slots for one day, in UTC instants. The screen shows them in the clinic's timezone. */
  async availability(clinicId: string, doctorId: string, date: string, now = new Date()) {
    if (!isValidDateString(date)) {
      throw new BadRequestException('Date must be a real calendar date (YYYY-MM-DD).');
    }
    const ctx = await this.context(clinicId, doctorId);
    const dayStart = zonedTimeToUtc(date, 0, ctx.timeZone);
    const dayEnd = zonedTimeToUtc(nextDateString(date), 0, ctx.timeZone);
    const { windows, timeOff, busy } = await this.loadRange(ctx, dayStart, dayEnd);
    // Every working slot of the day. Booked, blocked and past slots come back with free = false, so the
    // screens can dim them and keep the free ones active (card 10.7 follow-up).
    const dayInput = { date, timeZone: ctx.timeZone, windows, slotMinutes: ctx.slotMinutes, timeOff, busy, now };
    const grid = fullDayGridForDay(dayInput);
    // The working windows of the day (D-326). The booking screens show these; the slots stay for reschedule.
    return {
      date,
      timeZone: ctx.timeZone,
      windows: windowsForDay(dayInput).map((w) => ({
        startsAt: w.startsAt.toISOString(),
        endsAt: w.endsAt.toISOString(),
        free: w.free,
      })),
      slots: grid.map((s) => ({
        startsAt: s.startsAt.toISOString(),
        endsAt: s.endsAt.toISOString(),
        free: s.free,
        working: s.working,
      })),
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
    const clinic = await this.prisma.clinic.findUnique({
      where: { id: clinicId },
      select: { timezone: true },
    });
    if (!clinic) {
      throw new NotFoundException('Clinic not found.');
    }
    return {
      doctorId: doctor.id,
      clinicId,
      slotMinutes: doctor.slotMinutes,
      timeZone: clinic.timezone,
    };
  }

  /** Schedule, time off and existing bookings for a span of days, loaded once. */
  private async loadRange(
    ctx: { doctorId: string; clinicId: string },
    rangeStart: Date,
    rangeEnd: Date,
  ): Promise<{ windows: WeeklyWindow[]; timeOff: Range[]; busy: Range[] }> {
    const [windows, timeOffRows, bookingRows] = await Promise.all([
      this.prisma.doctorSchedule.findMany({
        where: { doctorId: ctx.doctorId, clinicId: ctx.clinicId },
        select: { weekday: true, startMinute: true, endMinute: true },
      }),
      this.prisma.doctorTimeOff.findMany({
        where: {
          doctorId: ctx.doctorId,
          clinicId: ctx.clinicId,
          startsAt: { lt: rangeEnd },
          endsAt: { gt: rangeStart },
        },
        select: { startsAt: true, endsAt: true },
      }),
      // Booked visits block their slot. Cancelled visits do not.
      this.prisma.appointment.findMany({
        where: {
          doctorId: ctx.doctorId,
          clinicId: ctx.clinicId,
          status: { not: 'cancelled' },
          startsAt: { lt: rangeEnd },
          endsAt: { gt: rangeStart },
        },
        select: { startsAt: true, endsAt: true },
      }),
    ]);
    return { windows, timeOff: timeOffRows, busy: bookingRows };
  }

  /** Free slots for each of the given days. */
  private async slotsInRange(
    ctx: { doctorId: string; clinicId: string; slotMinutes: number | null; timeZone: string },
    rangeStart: Date,
    rangeEnd: Date,
    now: Date,
    days: string[],
  ): Promise<Map<string, ReturnType<typeof slotsForDay>>> {
    const { windows, timeOff, busy } = await this.loadRange(ctx, rangeStart, rangeEnd);
    const byDay = new Map<string, ReturnType<typeof slotsForDay>>();
    for (const date of days) {
      byDay.set(
        date,
        slotsForDay({ date, timeZone: ctx.timeZone, windows, slotMinutes: ctx.slotMinutes, timeOff, busy, now }),
      );
    }
    return byDay;
  }
}
