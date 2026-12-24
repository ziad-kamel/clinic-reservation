import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { rangeWindow } from '../reports/report-window';
import { buildPatientBookingsReport, type StatusCountRow } from './manager-bookings.rules';
import type { PatientBookingsQueryDto } from './dto/patient-bookings-query.dto';

/** Patient bookings per doctor and per specialization (card 4). Reads counts only; nothing is written. */
@Injectable()
export class ManagerBookingsService {
  constructor(private readonly prisma: PrismaService) {}

  async patientBookings(clinicId: string, query: PatientBookingsQueryDto) {
    if (Boolean(query.from) !== Boolean(query.to)) {
      throw new BadRequestException('Give both the from and to dates, or neither.');
    }

    const window = query.from && query.to ? await this.window(clinicId, query.from, query.to) : null;

    const [doctors, grouped] = await Promise.all([
      this.prisma.doctor.findMany({
        where: { clinicId },
        select: {
          id: true,
          user: { select: { fullName: true } },
          specialty: { select: { id: true, nameAr: true, nameEn: true } },
        },
      }),
      this.prisma.appointment.groupBy({
        by: ['doctorId', 'status'],
        where: {
          clinicId,
          ...(window ? { createdAt: { gte: window.startsAt, lt: window.endsBefore } } : {}),
        },
        _count: { _all: true },
      }),
    ]);

    const rows: StatusCountRow[] = grouped.map((row) => ({
      doctorId: row.doctorId,
      status: row.status,
      count: row._count._all,
    }));

    const report = buildPatientBookingsReport(
      doctors.map((doctor) => ({ id: doctor.id, fullName: doctor.user.fullName, specialty: doctor.specialty })),
      rows,
    );

    return { ...report, period: window ? { from: window.from, to: window.to } : null };
  }

  private async window(clinicId: string, from: string, to: string) {
    const clinic = await this.prisma.clinic.findUnique({
      where: { id: clinicId },
      select: { timezone: true },
    });
    if (!clinic) {
      throw new NotFoundException('Clinic not found.');
    }
    return rangeWindow(from, to, clinic.timezone);
  }
}
