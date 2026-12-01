import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { buildDashboardFigures, type DoctorForStats } from './dashboard-stats';
import { rangeWindow, todayIn } from './report-window';

type RatingStatRow = { doctor_id: string; avg_stars: string | number; rating_count: number };

/** Manager reports (card 7.1 onwards). Every figure counts completed visits only (BR-9). */
@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async dashboard(clinicId: string, range: { from?: string; to?: string }) {
    const timeZone = await this.clinicTimeZone(clinicId);
    const today = todayIn(timeZone);
    const window = rangeWindow(range.from ?? today, range.to ?? today, timeZone);

    const [visits, specialties, doctors, stats] = await Promise.all([
      this.prisma.appointment.findMany({
        where: {
          clinicId,
          status: 'completed',
          startsAt: { gte: window.startsAt, lt: window.endsBefore },
        },
        select: {
          patientId: true,
          patient: {
            select: { patientType: { select: { id: true, nameAr: true, nameEn: true } } },
          },
        },
      }),
      this.prisma.specialty.findMany({
        where: { clinicId },
        select: { id: true, nameAr: true, nameEn: true },
      }),
      this.prisma.doctor.findMany({
        where: { clinicId },
        select: { id: true, specialtyId: true, user: { select: { fullName: true } } },
      }),
      this.prisma.$queryRaw<RatingStatRow[]>`
        SELECT doctor_id, avg_stars, rating_count FROM doctor_rating_stats WHERE clinic_id = ${clinicId}::uuid`,
    ]);

    const byDoctor = new Map(stats.map((s) => [s.doctor_id, s]));
    const doctorRows: DoctorForStats[] = doctors.map((d) => {
      const stat = byDoctor.get(d.id);
      return {
        doctorId: d.id,
        fullName: d.user.fullName,
        specialtyId: d.specialtyId,
        averageStars: stat ? Number(stat.avg_stars) : null,
        ratingCount: stat?.rating_count ?? 0,
      };
    });

    const figures = buildDashboardFigures(
      visits.map((v) => ({
        patientId: v.patientId,
        patientTypeId: v.patient.patientType.id,
        patientTypeNameAr: v.patient.patientType.nameAr,
        patientTypeNameEn: v.patient.patientType.nameEn,
      })),
      specialties,
      doctorRows,
    );
    return { timeZone, from: window.from, to: window.to, days: window.days, ...figures };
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
