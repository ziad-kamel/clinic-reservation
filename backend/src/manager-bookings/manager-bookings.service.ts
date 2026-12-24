import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { buildPatientBookingsReport, type StatusCountRow } from './manager-bookings.rules';

/** Patient bookings per doctor and per specialization (card 4). Reads counts only; nothing is written. */
@Injectable()
export class ManagerBookingsService {
  constructor(private readonly prisma: PrismaService) {}

  async patientBookings(clinicId: string) {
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
        where: { clinicId },
        _count: { _all: true },
      }),
    ]);

    const rows: StatusCountRow[] = grouped.map((row) => ({
      doctorId: row.doctorId,
      status: row.status,
      count: row._count._all,
    }));

    return buildPatientBookingsReport(
      doctors.map((doctor) => ({ id: doctor.id, fullName: doctor.user.fullName, specialty: doctor.specialty })),
      rows,
    );
  }
}
