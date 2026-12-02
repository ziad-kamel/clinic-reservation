import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { cancelDeadline, patientCancelBlock } from './appointment-status';

function requirePatient(actor: AuthUser): void {
  if (actor.subjectType !== 'patient') {
    throw new ForbiddenException('Only patients have appointments of their own.');
  }
}

type Row = {
  id: string;
  startsAt: Date;
  endsAt: Date;
  status: string;
  kind: string;
  queueNumber: number | null;
  finalPrice: unknown;
  complaint: string;
  doctor: { user: { fullName: string } };
};

function toItem(row: Row, now: Date) {
  const block = patientCancelBlock(row.status, row.startsAt, now);
  return {
    id: row.id,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    status: row.status,
    kind: row.kind === 'consultation' ? 'consultation' : 'appointment',
    queueNumber: row.queueNumber,
    doctorName: row.doctor.user.fullName,
    finalPrice: Number(row.finalPrice),
    complaint: row.complaint,
    canCancel: block === null,
    cancelBlockedReason: block,
    cancelDeadline: cancelDeadline(row.startsAt).toISOString(),
  };
}

/** The patient's own appointments, and cancellation (card 2.5, FR-P8, FR-P9, BR-5). */
@Injectable()
export class PatientAppointmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listMine(actor: AuthUser, now = new Date()) {
    requirePatient(actor);
    const rows = await this.prisma.appointment.findMany({
      where: { clinicId: actor.clinicId, patientId: actor.subjectId },
      orderBy: { startsAt: 'desc' },
      take: 200,
      select: {
        id: true,
        startsAt: true,
        endsAt: true,
        status: true,
        kind: true,
        queueNumber: true,
        finalPrice: true,
        complaint: true,
        doctor: { select: { user: { select: { fullName: true } } } },
      },
    });
    const clinic = await this.prisma.clinic.findUnique({ where: { id: actor.clinicId }, select: { timezone: true } });
    // The screen shows times in clinic time, so the list says which timezone that is.
    return { timeZone: clinic?.timezone ?? 'Africa/Cairo', items: rows.map((row) => toItem(row, now)) };
  }

  async cancel(actor: AuthUser, id: string, now = new Date()) {
    requirePatient(actor);
    const row = await this.prisma.appointment.findFirst({
      where: { id, clinicId: actor.clinicId, patientId: actor.subjectId },
      select: { id: true, status: true, startsAt: true },
    });
    if (!row) {
      throw new NotFoundException('Appointment not found.');
    }
    const block = patientCancelBlock(row.status, row.startsAt, now);
    if (block) {
      throw new ConflictException(block);
    }
    // Only a live booking can be cancelled, so a change made at the same moment elsewhere is caught here.
    const changed = await this.prisma.appointment.updateMany({
      where: { id: row.id, status: { in: ['pending', 'confirmed'] } },
      data: { status: 'cancelled' },
    });
    if (changed.count === 0) {
      throw new ConflictException('This appointment was already changed. Reload the page.');
    }
    await this.audit.record(actor, 'update', 'appointments', row.id);
    return { id: row.id, status: 'cancelled' };
  }
}
