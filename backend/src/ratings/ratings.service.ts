import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { ratingBlock, ratingTarget } from './rating.rules';
import type { CreateRatingDto } from './dto/create-rating.dto';

function requirePatient(actor: AuthUser): void {
  if (actor.subjectType !== 'patient') {
    throw new ForbiddenException('Only patients can rate.');
  }
}

/** Patient ratings (card 5.1, FR-P11, FR-P12, BR-7, D-228). Doctors never see ratings (FR-D9). */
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
      where: {
        clinicId: actor.clinicId,
        patientId: actor.subjectId,
        status: 'completed',
        rating: null,
      },
      orderBy: { startsAt: 'asc' },
      take: 50,
      select: {
        id: true,
        startsAt: true,
        doctor: { select: { user: { select: { fullName: true } } } },
      },
    });
    const clinic = await this.prisma.clinic.findUnique({
      where: { id: actor.clinicId },
      select: { timezone: true },
    });
    return {
      timeZone: clinic?.timezone ?? 'Africa/Cairo',
      items: rows.map((row) => ({
        appointmentId: row.id,
        startsAt: row.startsAt.toISOString(),
        doctorName: row.doctor.user.fullName,
      })),
    };
  }

  /**
   * Saves one rating, of a completed visit of the patient or of a doctor without a visit (D-228).
   * The database also enforces the visit rules, the one-per-visit and one-per-doctor limits.
   */
  async create(actor: AuthUser, dto: CreateRatingDto) {
    requirePatient(actor);
    const target = ratingTarget(dto);
    if (!target) {
      throw new BadRequestException('Rate either a visit or a doctor, not both.');
    }
    return target.kind === 'visit'
      ? this.rateVisit(actor, target.appointmentId, dto.stars)
      : this.rateDoctor(actor, target.doctorId, dto.stars);
  }

  /** Only the patient's own completed visit, and only once. */
  private async rateVisit(actor: AuthUser, appointmentId: string, stars: number) {
    const visit = await this.prisma.appointment.findFirst({
      where: { id: appointmentId, clinicId: actor.clinicId, patientId: actor.subjectId },
      select: { id: true, doctorId: true, status: true, rating: { select: { id: true } } },
    });
    if (!visit) {
      throw new NotFoundException('Appointment not found.');
    }
    const block = ratingBlock(visit.status, visit.rating !== null);
    if (block) {
      throw new ConflictException(block);
    }
    return this.save(
      actor,
      {
        clinicId: actor.clinicId,
        patientId: actor.subjectId,
        doctorId: visit.doctorId,
        appointmentId,
        stars,
      },
      'This visit has already been rated.',
    );
  }

  /** An active doctor of the clinic, once per patient and doctor, with no visit needed (D-228). */
  private async rateDoctor(actor: AuthUser, doctorId: string, stars: number) {
    const doctor = await this.prisma.doctor.findFirst({
      where: { id: doctorId, clinicId: actor.clinicId, user: { isActive: true } },
      select: { id: true },
    });
    if (!doctor) {
      throw new NotFoundException('Doctor not found.');
    }
    const earlier = await this.prisma.rating.findFirst({
      where: { patientId: actor.subjectId, doctorId, appointmentId: null },
      select: { id: true },
    });
    if (earlier) {
      throw new ConflictException('You have already rated this doctor.');
    }
    return this.save(
      actor,
      {
        clinicId: actor.clinicId,
        patientId: actor.subjectId,
        doctorId,
        appointmentId: null,
        stars,
      },
      'You have already rated this doctor.',
    );
  }

  private async save(
    actor: AuthUser,
    data: {
      clinicId: string;
      patientId: string;
      doctorId: string;
      appointmentId: string | null;
      stars: number;
    },
    duplicateMessage: string,
  ) {
    let row: { id: string; doctorId: string; appointmentId: string | null; stars: number };
    try {
      row = await this.prisma.rating.create({
        data,
        select: { id: true, doctorId: true, appointmentId: true, stars: true },
      });
    } catch (err) {
      // Two submissions at the same moment: the unique keys keep only one.
      if ((err as { code?: string }).code === 'P2002') {
        throw new ConflictException(duplicateMessage);
      }
      throw err;
    }
    await this.audit.record(actor, 'create', 'ratings', row.id);
    return row;
  }
}
