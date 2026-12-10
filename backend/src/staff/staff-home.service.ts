import { Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { clinicDateOf } from '../appointments/booking.rules';
import { nextDateString, zonedTimeToUtc } from '../doctors/timezone';
import { patientsToday } from './staff-home.rules';
import { cashPosition } from '../money/cash-position.rules';

/** Today's figures for the staff home page (card 10.6, D-208). Clinic-local day. */
@Injectable()
export class StaffHomeService {
  constructor(private readonly prisma: PrismaService) {}

  async today(actor: AuthUser, now = new Date()) {
    const clinic = await this.prisma.clinic.findUnique({
      where: { id: actor.clinicId },
      select: { timezone: true },
    });
    if (!clinic) {
      throw new NotFoundException('Clinic not found.');
    }
    const timeZone = clinic.timezone;
    const date = clinicDateOf(now, timeZone);
    const dayStart = zonedTimeToUtc(date, 0, timeZone);
    const dayEnd = zonedTimeToUtc(nextDateString(date), 0, timeZone);

    const [visits, payments, labPayments, entries] = await Promise.all([
      // Patients with a visit today, cancelled visits excluded.
      this.prisma.appointment.findMany({
        where: {
          clinicId: actor.clinicId,
          status: { not: 'cancelled' },
          startsAt: { gte: dayStart, lt: dayEnd },
        },
        select: { patientId: true },
      }),
      // Payments recorded today (D-207).
      this.prisma.payment.findMany({
        where: { clinicId: actor.clinicId, createdAt: { gte: dayStart, lt: dayEnd } },
        select: { amountPaid: true, changeGiven: true },
      }),
      // Lab bookings paid today count as money in too (card 12.5, D-242).
      this.prisma.labPayment.findMany({
        where: { clinicId: actor.clinicId, createdAt: { gte: dayStart, lt: dayEnd } },
        select: { amountPaid: true, changeGiven: true },
      }),
      // Money in and out typed at the desk today (cards 14.3 and 14.4).
      this.prisma.moneyEntry.findMany({
        where: { clinicId: actor.clinicId, entryDate: new Date(`${date}T00:00:00Z`) },
        select: { direction: true, category: true, amount: true },
      }),
    ]);

    // The money tiles use the same figures as the cash position (D-270), so the two never disagree.
    const position = cashPosition(
      payments.map((p) => ({
        amountPaid: p.amountPaid.toFixed(2),
        changeGiven: p.changeGiven.toFixed(2),
      })),
      labPayments.map((p) => ({
        amountPaid: p.amountPaid.toFixed(2),
        changeGiven: p.changeGiven.toFixed(2),
      })),
      entries.map((e) => ({
        direction: e.direction === 'in' ? 'in' : 'out',
        category: e.category,
        amount: e.amount.toFixed(2),
      })),
    );
    return {
      date,
      timeZone,
      patients: patientsToday(visits.map((v) => v.patientId)),
      moneyIn: Number(position.moneyIn.total),
      moneyOut: Number(position.moneyOut.total),
    };
  }
}
