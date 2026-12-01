import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { completeVisitBlock } from '../appointments/appointment-status';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertEditable,
  canPrescribe,
  normalizeLines,
  toPrescriptionView,
  type LineInput,
} from './prescription.rules';

const ITEM_SELECT = {
  id: true,
  position: true,
  kind: true,
  medicine: true,
  dosage: true,
  frequency: true,
  duration: true,
  freeText: true,
} as const;

const PRESCRIPTION_SELECT = {
  id: true,
  appointmentId: true,
  doctorId: true,
  createdAt: true,
  doctor: { select: { user: { select: { fullName: true } } } },
  items: { select: ITEM_SELECT, orderBy: { position: 'asc' } },
} as const;

/** Visits that are not cancelled. A cancelled visit is not shown to the doctor (see card 4.1). */
const LIVE_VISIT = { status: { not: 'cancelled' } } as const;

/**
 * Prescriptions written by a doctor for one visit (card 4.2, FR-D4, FR-D7).
 * A doctor writes for their own visits; any doctor who has a visit with the patient can read them.
 * Only the author can change one, and only for 24 hours (D-175). Every view and change is audited.
 */
@Injectable()
export class PrescriptionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** The visit with its prescription, for the editor. Null prescription when none is written yet. */
  async forVisit(actor: AuthUser, appointmentId: string, now = new Date()) {
    const doctorId = await this.doctorIdFor(actor);
    const visit = await this.prisma.appointment.findFirst({
      where: { id: appointmentId, clinicId: actor.clinicId, doctorId, ...LIVE_VISIT },
      select: {
        id: true,
        startsAt: true,
        status: true,
        complaint: true,
        patient: { select: { id: true, fullName: true } },
        prescription: { select: PRESCRIPTION_SELECT },
      },
    });
    if (!visit) {
      throw new NotFoundException('Visit not found.');
    }
    if (visit.prescription) {
      await this.audit.recordView(actor, 'prescriptions', visit.prescription.id);
    }
    return {
      appointment: {
        id: visit.id,
        startsAt: visit.startsAt.toISOString(),
        status: visit.status,
        complaint: visit.complaint,
        patient: { id: visit.patient.id, name: visit.patient.fullName },
      },
      canPrescribe: canPrescribe(visit.status),
      canComplete: completeVisitBlock(visit.status, visit.startsAt, now) === null,
      prescription: visit.prescription
        ? toPrescriptionView(visit.prescription, doctorId, now)
        : null,
    };
  }

  /** Writes the first prescription for a confirmed or completed visit. One per visit. */
  async create(actor: AuthUser, appointmentId: string, lines: LineInput[], now = new Date()) {
    const doctorId = await this.doctorIdFor(actor);
    const visit = await this.prisma.appointment.findFirst({
      where: { id: appointmentId, clinicId: actor.clinicId, doctorId, ...LIVE_VISIT },
      select: { id: true, status: true, patientId: true },
    });
    if (!visit) {
      throw new NotFoundException('Visit not found.');
    }
    if (!canPrescribe(visit.status)) {
      throw new ConflictException(
        'Prescriptions can be written for confirmed or completed visits.',
      );
    }
    const rows = normalizeLines(lines);
    const existing = await this.prisma.prescription.findUnique({
      where: { appointmentId: visit.id },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('This visit already has a prescription. Open it to change it.');
    }

    let row;
    try {
      row = await this.prisma.prescription.create({
        data: {
          clinicId: actor.clinicId,
          appointmentId: visit.id,
          patientId: visit.patientId,
          doctorId,
          items: { create: rows.map((line) => ({ ...line, clinicId: actor.clinicId })) },
        },
        select: PRESCRIPTION_SELECT,
      });
    } catch (err) {
      // Two saves for the same visit at once: the unique appointment index refuses the second.
      if ((err as { code?: string }).code === 'P2002') {
        throw new ConflictException('This visit already has a prescription. Open it to change it.');
      }
      throw err;
    }

    await this.audit.record(actor, 'create', 'prescriptions', row.id);
    return toPrescriptionView(row, doctorId, now);
  }

  /** Replaces the lines of a prescription. Only the author, and only inside the 24-hour window. */
  async update(actor: AuthUser, id: string, lines: LineInput[], now = new Date()) {
    const doctorId = await this.doctorIdFor(actor);
    const current = await this.prisma.prescription.findFirst({
      where: { id, clinicId: actor.clinicId },
      select: { id: true, createdAt: true, doctorId: true },
    });
    if (!current) {
      throw new NotFoundException('Prescription not found.');
    }
    assertEditable(current, doctorId, now);
    const rows = normalizeLines(lines);

    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.prescriptionItem.deleteMany({ where: { prescriptionId: id } });
        await tx.prescriptionItem.createMany({
          data: rows.map((line) => ({ ...line, clinicId: actor.clinicId, prescriptionId: id })),
        });
        await tx.prescription.update({ where: { id }, data: { updatedAt: now } });
      });
    } catch (err) {
      // The database trigger has the final word, in case the window closed while this request was running.
      if (err instanceof Error && /locked/.test(err.message)) {
        throw new ForbiddenException(
          'This prescription is locked. It could be changed only within 24 hours of being written.',
        );
      }
      throw err;
    }

    await this.audit.record(actor, 'update', 'prescriptions', id);
    const row = await this.prisma.prescription.findFirst({
      where: { id, clinicId: actor.clinicId },
      select: PRESCRIPTION_SELECT,
    });
    if (!row) {
      throw new NotFoundException('Prescription not found.');
    }
    return toPrescriptionView(row, doctorId, now);
  }

  /** Every prescription the clinic has written for a patient the doctor has a visit with, newest first. */
  async forPatient(actor: AuthUser, patientId: string, now = new Date()) {
    const doctorId = await this.doctorIdFor(actor);
    const visits = await this.prisma.appointment.count({
      where: { clinicId: actor.clinicId, doctorId, patientId, ...LIVE_VISIT },
    });
    if (visits === 0) {
      throw new NotFoundException('Patient not found.');
    }
    const rows = await this.prisma.prescription.findMany({
      where: { clinicId: actor.clinicId, patientId },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: PRESCRIPTION_SELECT,
    });
    for (const row of rows) {
      await this.audit.recordView(actor, 'prescriptions', row.id);
    }
    return { items: rows.map((row) => toPrescriptionView(row, doctorId, now)) };
  }

  private async doctorIdFor(actor: AuthUser): Promise<string> {
    const doctor = await this.prisma.doctor.findFirst({
      where: { userId: actor.subjectId, clinicId: actor.clinicId },
      select: { id: true },
    });
    if (!doctor) {
      throw new ForbiddenException('This account has no doctor profile.');
    }
    return doctor.id;
  }
}
