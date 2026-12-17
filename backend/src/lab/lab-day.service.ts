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
    return {
      date: day,
      items: rows.map((row) => {
        const waiting = row.source === 'patient' && row.confirmedAt === null;
        return {
          id: row.id,
          createdAt: row.createdAt,
          source: row.source,
          patientName: row.patient.fullName,
          patientPhone: row.patient.phone,
          tests: row.items.map((item) => ({ nameAr: item.nameAr, nameEn: item.nameEn })),
          status: waiting ? 'waiting' : 'confirmed',
          confirmable: waiting,
        };
      }),
    };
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
