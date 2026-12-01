import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { ratingBlock } from './rating.rules';

function requirePatient(actor: AuthUser): void {
  if (actor.subjectType !== 'patient') {
    throw new ForbiddenException('Only patients can rate visits.');
  }
}

/** Patient ratings of completed visits (card 5.1, FR-P11, FR-P12, BR-7). Doctors never see ratings (FR-D9). */
@Injectable()
export class RatingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Completed visits of the signed-in patient that are not rated yet, oldest first. */
  async pending(actor: AuthUser) {
    requirePatient(actor);
    const rows = await this.prisma.appointment.findMany({
      where: { clinicId: actor.clinicId, patientId: actor.subjectId, status: 'completed', rating: null },
      orderBy: { startsAt: 'asc' },
      take: 50,
      select: {
        id: true,
        startsAt: true,
        doctor: { select: { user: { select: { fullName: true } } } },
      },
    });
    const clinic = await this.prisma.clinic.findUnique({ where: { id: actor.clinicId }, select: { timezone: true } });
    return {
      timeZone: clinic?.timezone ?? 'Africa/Cairo',
      items: rows.map((row) => ({
        appointmentId: row.id,
        startsAt: row.startsAt.toISOString(),
        doctorName: row.doctor.user.fullName,
      })),
    };
  }

  /** Saves one rating. Only the patient's own completed visit, and only once (the database also enforces both). */
  async create(actor: AuthUser, appointmentId: string, stars: number) {
    requirePatient(actor);
    const visit = await this.prisma.appointment.findFirst({
      where: { id: appointmentId, clinicId: actor.clinicId, patientId: actor.subjectId },
      select: { id: true, status: true, rating: { select: { id: true } } },
    });
    if (!visit) {
      throw new NotFoundException('Appointment not found.');
    }
    const block = ratingBlock(visit.status, visit.rating !== null);
    if (block) {
      throw new ConflictException(block);
    }
    let row: { id: string; appointmentId: string; stars: number };
    try {
      row = await this.prisma.rating.create({
        data: { clinicId: actor.clinicId, patientId: actor.subjectId, appointmentId, stars },
        select: { id: true, appointmentId: true, stars: true },
      });
    } catch (err) {
      // Two submissions at the same moment: the unique appointment_id keeps only one.
      if ((err as { code?: string }).code === 'P2002') {
        throw new ConflictException('This visit has already been rated.');
      }
      throw err;
    }
    await this.audit.record(actor, 'create', 'ratings', row.id);
    return row;
  }
}
