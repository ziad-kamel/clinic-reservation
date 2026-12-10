import { Injectable, NotFoundException } from '@nestjs/common';
import { rangeWindow, todayIn } from '../reports/report-window';
import { PrismaService } from '../prisma/prisma.service';
import { doctorPaychecks } from './paychecks.rules';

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

    const visits = await this.prisma.appointment.findMany({
      where: {
        clinicId,
        status: 'completed',
        startsAt: { gte: window.startsAt, lt: window.endsBefore },
      },
      select: {
        doctorId: true,
        doctorFee: true,
        doctor: { select: { userId: true, user: { select: { fullName: true } } } },
      },
    });

    const computed = doctorPaychecks(
      visits.map((visit) => ({
        doctorId: visit.doctorId,
        doctorUserId: visit.doctor.userId,
        doctorName: visit.doctor.user.fullName,
        doctorFee: visit.doctorFee === null ? null : visit.doctorFee.toFixed(2),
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
                isLocked: entry.isLocked,
                lockedAt: entry.lockedAt?.toISOString() ?? null,
              }
            : null,
        };
      }),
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
