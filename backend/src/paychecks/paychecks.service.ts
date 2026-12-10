import { Injectable, NotFoundException } from '@nestjs/common';
import { rangeWindow, todayIn } from '../reports/report-window';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from '../auth/auth.types';
import {
  addDays,
  centsToMoney,
  doctorPaychecks,
  feeToCents,
  LATE_VISIT_LOOKBACK_DAYS,
  payDayOf,
} from './paychecks.rules';

// The clinic's calendar day (YYYY-MM-DD) of an instant, in the clinic's timezone.
function clinicDay(instant: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant);
}

/**
 * Computes each doctor's paycheck for one clinic day (card 14.2, D-259). Read only: staff confirm and pay
 * the paycheck in later cards, and the saved paycheck is shown next to the computed one.
 */
@Injectable()
export class PaychecksService {
  constructor(private readonly prisma: PrismaService) {}

  async forDay(clinicId: string, date?: string) {
    const timeZone = await this.clinicTimeZone(clinicId);
    const day = date ?? todayIn(timeZone);
    const window = rangeWindow(day, day, timeZone);

    // A visit completed late rolls into a later day (D-266), so visits that started earlier are read too.
    const lookbackFrom = addDays(day, -LATE_VISIT_LOOKBACK_DAYS);
    const earliest = rangeWindow(lookbackFrom, day, timeZone);
    const visits = await this.prisma.appointment.findMany({
      where: {
        clinicId,
        status: 'completed',
        startsAt: { gte: earliest.startsAt, lt: window.endsBefore },
      },
      select: {
        doctorId: true,
        doctorFee: true,
        kind: true,
        startsAt: true,
        completedAt: true,
        doctor: { select: { userId: true, user: { select: { fullName: true } } } },
      },
    });

    // When each doctor's paycheck was paid, by doctor and day (a paid paycheck is locked, card 14.7).
    const paidRows = await this.prisma.moneyEntry.findMany({
      where: {
        clinicId,
        category: 'doctor_paycheck',
        entryDate: {
          gte: new Date(`${lookbackFrom}T00:00:00Z`),
          lte: new Date(`${day}T00:00:00Z`),
        },
      },
      select: { relatedUserId: true, entryDate: true, lockedAt: true, createdAt: true },
    });
    const paidAt = new Map<string, Date>();
    for (const row of paidRows) {
      if (row.relatedUserId) {
        const key = `${row.relatedUserId}|${row.entryDate.toISOString().slice(0, 10)}`;
        paidAt.set(key, row.lockedAt ?? row.createdAt);
      }
    }

    const onThisDay = visits.filter((visit) => {
      const doctorUserId = visit.doctor.userId;
      const payDay = payDayOf(clinicDay(visit.startsAt, timeZone), visit.completedAt, (d) =>
        paidAt.get(`${doctorUserId}|${d}`),
      );
      return payDay === day;
    });

    const computed = doctorPaychecks(
      onThisDay.map((visit) => ({
        doctorId: visit.doctorId,
        doctorUserId: visit.doctor.userId,
        doctorName: visit.doctor.user.fullName,
        doctorFee: visit.doctorFee === null ? null : visit.doctorFee.toFixed(2),
        kind: visit.kind === 'consultation' ? 'consultation' : 'appointment',
      })),
    );

    // Paychecks already saved for this day (card 14.1), so staff can see which doctors are paid.
    const saved = await this.prisma.moneyEntry.findMany({
      where: {
        clinicId,
        category: 'doctor_paycheck',
        entryDate: new Date(`${day}T00:00:00Z`),
      },
      select: {
        id: true,
        relatedUserId: true,
        amount: true,
        visitCount: true,
        appointmentVisits: true,
        consultationVisits: true,
        isLocked: true,
        lockedAt: true,
      },
    });
    const savedByDoctorUser = new Map(saved.map((entry) => [entry.relatedUserId, entry]));

    return {
      timeZone,
      date: day,
      doctors: computed.map((row) => {
        const entry = savedByDoctorUser.get(row.doctorUserId);
        return {
          ...row,
          savedPaycheck: entry
            ? {
                id: entry.id,
                amount: entry.amount.toFixed(2),
                visitCount: entry.visitCount,
                appointmentVisits: entry.appointmentVisits,
                consultationVisits: entry.consultationVisits,
                isLocked: entry.isLocked,
                lockedAt: entry.lockedAt?.toISOString() ?? null,
              }
            : null,
        };
      }),
    };
  }

  /**
   * The signed-in doctor's own saved paychecks, newest first, one page at a time (card 14.5). Only rows whose
   * related user is this doctor are read, so no other doctor's pay is ever returned.
   */
  async listForDoctor(actor: AuthUser, page: number, pageSize: number) {
    const where = {
      clinicId: actor.clinicId,
      category: 'doctor_paycheck',
      relatedUserId: actor.subjectId,
    };
    const [total, rows] = await Promise.all([
      this.prisma.moneyEntry.count({ where }),
      this.prisma.moneyEntry.findMany({
        where,
        orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          entryDate: true,
          amount: true,
          visitCount: true,
          appointmentVisits: true,
          consultationVisits: true,
          isLocked: true,
        },
      }),
    ]);
    const sumCents = rows.reduce((cents, row) => cents + feeToCents(row.amount.toFixed(2)), 0);
    return {
      page,
      pageSize,
      total,
      pageTotal: centsToMoney(sumCents),
      paychecks: rows.map((row) => ({
        id: row.id,
        date: row.entryDate.toISOString().slice(0, 10),
        visitCount: row.visitCount ?? 0,
        appointmentVisits: row.appointmentVisits,
        consultationVisits: row.consultationVisits,
        amount: row.amount.toFixed(2),
        isLocked: row.isLocked,
      })),
    };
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
