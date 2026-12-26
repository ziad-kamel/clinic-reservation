import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { isValidDateString, nextDateString, zonedTimeToUtc } from '../doctors/timezone';
import { clinicDateOf } from '../appointments/booking.rules';

/** The front desk's day list of lab bookings, and the confirmation of online-booked ones (card F, D-313). */
@Injectable()
export class LabDayService {
  constructor(private readonly prisma: PrismaService) {}

  /** The lab bookings made on one clinic day, oldest first. Defaults to today. */
  async dayBookings(clinicId: string, date?: string, now = new Date()) {
    const timeZone = await this.clinicTimeZone(clinicId);
    const day = date ?? clinicDateOf(now, timeZone);
    if (!isValidDateString(day)) {
      throw new BadRequestException('Date must be a real calendar day, as YYYY-MM-DD.');
    }
    const rows = await this.prisma.labBooking.findMany({
      where: {
        clinicId,
        createdAt: {
          gte: zonedTimeToUtc(day, 0, timeZone),
          lt: zonedTimeToUtc(nextDateString(day), 0, timeZone),
        },
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        createdAt: true,
        source: true,
        confirmedAt: true,
        patient: { select: { fullName: true, phone: true } },
        items: { select: { nameAr: true, nameEn: true }, orderBy: { id: 'asc' } },
      },
    });
    // Lab tests a guest booked from a lab offer card (D-353). They are not lab bookings yet, so they show here as
    // "guest, not booked yet": no confirm, no payment, no results.
    const guestRows = await this.prisma.offerBooking.findMany({
      where: {
        clinicId,
        labTests: { some: {} },
        createdAt: {
          gte: zonedTimeToUtc(day, 0, timeZone),
          lt: zonedTimeToUtc(nextDateString(day), 0, timeZone),
        },
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        createdAt: true,
        fullName: true,
        phone: true,
        confirmedAt: true,
        labTests: { select: { nameAr: true, nameEn: true }, orderBy: { nameEn: 'asc' } },
      },
    });
    const guests = guestRows.map((row) => ({
      id: row.id,
      createdAt: row.createdAt,
      source: 'guest_offer',
      patientName: row.fullName,
      patientPhone: row.phone,
      tests: row.labTests.map((test) => ({ nameAr: test.nameAr, nameEn: test.nameEn })),
      status: 'guest' as const,
      confirmable: row.confirmedAt === null,
      guestConfirmed: row.confirmedAt !== null,
    }));
    const bookings = rows.map((row) => {
        const waiting = row.source === 'patient' && row.confirmedAt === null;
        return {
          id: row.id,
          createdAt: row.createdAt,
          source: row.source,
          patientName: row.patient.fullName,
          patientPhone: row.patient.phone,
          tests: row.items.map((item) => ({ nameAr: item.nameAr, nameEn: item.nameEn })),
          status: waiting ? ('waiting' as const) : ('confirmed' as const),
          confirmable: waiting,
          guestConfirmed: false,
        };
      });
    const items = [...bookings, ...guests].sort(
      (a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id),
    );
    return { date: day, items };
  }

  /**
   * The front desk confirms a guest's lab offer booking (D-354). It stays a guest booking, with its own mark. Calling it
   * again changes nothing.
   */
  async confirmGuest(actor: AuthUser, id: string, now = new Date()) {
    const row = await this.prisma.offerBooking.findFirst({
      where: { id, clinicId: actor.clinicId, labTests: { some: {} } },
      select: { id: true, confirmedAt: true },
    });
    if (!row) {
      throw new NotFoundException('Guest lab booking not found.');
    }
    if (row.confirmedAt === null) {
      await this.prisma.offerBooking.updateMany({
        where: { id, clinicId: actor.clinicId, confirmedAt: null },
        data: { confirmedAt: now, confirmedByUserId: actor.subjectId },
      });
    }
    return { id, confirmed: true };
  }

  /** Confirms an online-booked lab booking. Calling it again on a confirmed booking changes nothing. */
  async confirm(actor: AuthUser, id: string, now = new Date()) {
    const row = await this.prisma.labBooking.findFirst({
      where: { id, clinicId: actor.clinicId },
      select: { id: true, source: true, confirmedAt: true },
    });
    if (!row) {
      throw new NotFoundException('Lab booking not found.');
    }
    if (row.source !== 'patient') {
      throw new BadRequestException('Only online lab bookings need confirming.');
    }
    if (row.confirmedAt === null) {
      await this.prisma.labBooking.updateMany({
        where: { id, clinicId: actor.clinicId, confirmedAt: null },
        data: { confirmedAt: now, confirmedByUserId: actor.subjectId },
      });
    }
    return { id, confirmed: true };
  }

  private async clinicTimeZone(clinicId: string): Promise<string> {
    const clinic = await this.prisma.clinic.findUnique({
      where: { id: clinicId },
      select: { timezone: true },
    });
    return clinic?.timezone ?? 'Africa/Cairo';
  }
}
