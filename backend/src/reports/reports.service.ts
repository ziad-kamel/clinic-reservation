import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { buildDashboardFigures, type DoctorForStats } from './dashboard-stats';
import {
  labBookingMoney,
  snapshotOf,
  sumMoney,
  totalsByKind,
  totalsByOrganization,
  visitMoney,
  type MoneyLine,
  type VisitKind,
} from './financial-report';
import { offerUsage } from './offers-report';
import { dateInZone, datesBetween, rangeWindow, todayIn, type ReportWindow } from './report-window';

type RatingStatRow = { doctor_id: string; avg_stars: string | number; rating_count: number };

/** Completed visits in a window, with the snapshots and names the reports need (BR-9). */
const completedVisitSelect = {
  id: true,
  kind: true,
  startsAt: true,
  patientId: true,
  priceSnapshot: true,
  typeDiscountPercent: true,
  offerDiscountPercent: true,
  finalPrice: true,
  patient: {
    select: {
      fullName: true,
      organizationName: true,
      patientType: { select: { id: true, nameAr: true, nameEn: true } },
    },
  },
  doctor: { select: { user: { select: { fullName: true } } } },
  offerId: true,
  offer: { select: { titleAr: true, titleEn: true } },
} as const;

/** Manager reports (cards 7.1 and 7.2). Every figure counts completed visits only (BR-9). */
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

  /** Detailed daily report (FR-M5): every completed visit on the day, with its money and the day's totals. */
  async daily(clinicId: string, date?: string) {
    const timeZone = await this.clinicTimeZone(clinicId);
    const day = date ?? todayIn(timeZone);
    const window = rangeWindow(day, day, timeZone);
    const visits = await this.completedVisits(clinicId, window);

    const lines = visits.map((visit) => ({
      id: visit.id,
      kind: kindOf(visit.kind),
      startsAt: visit.startsAt.toISOString(),
      patientName: visit.patient.fullName,
      organizationName: visit.patient.organizationName,
      doctorName: visit.doctor.user.fullName,
      offerTitleEn: visit.offer?.titleEn ?? null,
      offerTitleAr: visit.offer?.titleAr ?? null,
      ...visitMoney(snapshotOf(visit)),
    }));
    // Lab bookings paid on the day are lab visits, counted with the doctor's visits (card 12.5, D-244).
    const labLines = labLinesOf(await this.labPayments(clinicId, window), timeZone);
    const all = [...lines, ...labLines];
    return {
      timeZone,
      date: day,
      totals: sumMoney(all),
      byKind: totalsByKind(all),
      byOrganization: totalsByOrganization(all),
      visits: [...all].sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
    };
  }

  /** Detailed monthly report (FR-M5): one row per day of the month, plus the month's totals. */
  async monthly(clinicId: string, month?: string) {
    const timeZone = await this.clinicTimeZone(clinicId);
    const chosen = month ?? todayIn(timeZone).slice(0, 7);
    const window = monthWindow(chosen, timeZone);
    const visits = await this.completedVisits(clinicId, window);

    const byDay = new Map<string, MonthLine[]>();
    for (const visit of visits) {
      const day = dateInZone(visit.startsAt, timeZone);
      const bucket = byDay.get(day) ?? [];
      bucket.push({
        ...visitMoney(snapshotOf(visit)),
        kind: kindOf(visit.kind),
        organizationName: visit.patient.organizationName,
      });
      byDay.set(day, bucket);
    }
    // Lab bookings paid in the month are lab visits, counted with the doctor's visits (card 12.5, D-244).
    const labLines = labLinesOf(await this.labPayments(clinicId, window), timeZone);
    const labByDay = new Map<string, LabLine[]>();
    for (const line of labLines) {
      labByDay.set(line.date, [...(labByDay.get(line.date) ?? []), line]);
    }
    const days = datesBetween(window.from, window.to).map((date) => {
      const all = [...(byDay.get(date) ?? []), ...(labByDay.get(date) ?? [])];
      return { date, ...sumMoney(all), byKind: totalsByKind(all) };
    });
    const allLines = [...[...byDay.values()].flat(), ...labLines];
    const labOrganizationRows = labLines.flatMap((line) =>
      line.organizationName === null
        ? []
        : [
            {
              id: line.id,
              date: line.date,
              startsAt: line.startsAt,
              patientName: line.patientName,
              organizationName: line.organizationName,
              doctorName: '',
              gross: line.gross,
              typeDiscount: line.typeDiscount,
              offerDiscount: line.offerDiscount,
              net: line.net,
            },
          ],
    );
    // Visits of patients who belong to an organization, grouped by the organization's name (Phase 11 follow-up).
    const organizationVisits = visits
      .flatMap((visit) => {
        const organizationName = visit.patient.organizationName;
        if (organizationName === null) {
          return [];
        }
        return [
          {
            id: visit.id,
            date: dateInZone(visit.startsAt, timeZone),
            startsAt: visit.startsAt.toISOString(),
            patientName: visit.patient.fullName,
            organizationName,
            doctorName: visit.doctor.user.fullName,
            ...visitMoney(snapshotOf(visit)),
          },
        ];
      })
      .concat(labOrganizationRows)
      .sort(
        (a, b) =>
          a.organizationName.localeCompare(b.organizationName) ||
          a.startsAt.localeCompare(b.startsAt),
      );
    return {
      timeZone,
      month: chosen,
      from: window.from,
      to: window.to,
      totals: sumMoney(allLines),
      byKind: totalsByKind(allLines),
      byOrganization: totalsByOrganization(allLines),
      organizationVisits,
      days,
    };
  }

  /** Offers report (FR-M7): per offer, the completed visits that used it and the offer discount given. */
  async offers(clinicId: string, range: { from?: string; to?: string }) {
    const timeZone = await this.clinicTimeZone(clinicId);
    const today = todayIn(timeZone);
    const window = rangeWindow(range.from ?? today, range.to ?? today, timeZone);
    const visits = await this.completedVisits(clinicId, window);
    const used = visits.filter((v) => v.offer !== null && v.offerId !== null);
    return {
      timeZone,
      from: window.from,
      to: window.to,
      offers: offerUsage(
        used.map((v) => ({
          offerId: v.offerId as string,
          offerTitleAr: v.offer?.titleAr ?? '',
          offerTitleEn: v.offer?.titleEn ?? '',
          ...snapshotOf(v),
        })),
      ),
    };
  }

  private async completedVisits(clinicId: string, window: ReportWindow) {
    return this.prisma.appointment.findMany({
      where: {
        clinicId,
        status: 'completed',
        startsAt: { gte: window.startsAt, lt: window.endsBefore },
      },
      select: completedVisitSelect,
      orderBy: { startsAt: 'asc' },
    });
  }

  /** Lab payments recorded in the window, with the tests of each booking (card 12.5, D-242). */
  private async labPayments(clinicId: string, window: ReportWindow) {
    return this.prisma.labPayment.findMany({
      where: { clinicId, createdAt: { gte: window.startsAt, lt: window.endsBefore } },
      select: {
        id: true,
        createdAt: true,
        labBooking: {
          select: {
            patient: { select: { fullName: true, organizationName: true } },
            items: {
              select: {
                priceSnapshot: true,
                typeDiscountPercent: true,
                offerDiscountPercent: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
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

type MonthLine = MoneyLine & { kind: VisitKind; organizationName: string | null };

/** Older rows and rows from before card 10.1 are appointments. */
function kindOf(kind: string): VisitKind {
  return kind === 'consultation' ? 'consultation' : 'appointment';
}

/** The window of a calendar month (YYYY-MM) in clinic time. */
export function monthWindow(month: string, timeZone: string): ReportWindow {
  const [year, monthNumber] = month.split('-').map(Number);
  if (!year || !monthNumber) {
    throw new BadRequestException('month must be YYYY-MM.');
  }
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const last = `${month}-${String(lastDay).padStart(2, '0')}`;
  return rangeWindow(`${month}-01`, last, timeZone);
}

/** One paid lab booking in a report, as a lab visit (card 12.5, D-244): its money, and when and for whom it was paid. */
export type LabLine = MoneyLine & {
  id: string;
  kind: 'lab';
  /** The clinic day it was paid, YYYY-MM-DD. */
  date: string;
  /** Same as paidAt, so lab visits sort with the doctor's visits. */
  startsAt: string;
  paidAt: string;
  patientName: string;
  organizationName: string | null;
  doctorName: string;
  offerTitleEn: string | null;
  offerTitleAr: string | null;
};

function labLinesOf(
  payments: readonly {
    id: string;
    createdAt: Date;
    labBooking: {
      patient: { fullName: string; organizationName: string | null };
      items: {
        priceSnapshot: { toString(): string } | number;
        typeDiscountPercent: { toString(): string } | number;
        offerDiscountPercent: { toString(): string } | number | null;
      }[];
    };
  }[],
  timeZone: string,
): LabLine[] {
  return payments.map((payment) => {
    const paidAt = payment.createdAt.toISOString();
    return {
      id: payment.id,
      kind: 'lab' as const,
      date: dateInZone(payment.createdAt, timeZone),
      startsAt: paidAt,
      paidAt,
      patientName: payment.labBooking.patient.fullName,
      organizationName: payment.labBooking.patient.organizationName,
      doctorName: '',
      offerTitleEn: null,
      offerTitleAr: null,
      ...labBookingMoney(payment.labBooking.items.map((item) => snapshotOf(item))),
    };
  });
}
