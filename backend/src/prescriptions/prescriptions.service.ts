import {
  ConflictException,
  Inject,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { localDate, visitActions } from '../doctor-workspace/doctor-workspace.service';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { PDF_RENDERER, type PdfRenderer } from '../pdf/pdf-renderer';
import { renderPrescriptionHtml, type PdfLocale } from './prescription-pdf.template';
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
    @Inject(PDF_RENDERER) private readonly renderer: PdfRenderer,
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
        payment: { select: { id: true } },
        rating: { select: { id: true } },
        prescription: { select: PRESCRIPTION_SELECT },
      },
    });
    if (!visit) {
      throw new NotFoundException('Visit not found.');
    }
    if (visit.prescription) {
      await this.audit.recordView(actor, 'prescriptions', visit.prescription.id);
    }
    const clinic = await this.prisma.clinic.findUnique({
      where: { id: actor.clinicId },
      select: { timezone: true },
    });
    const timeZone = clinic?.timezone ?? 'UTC';
    return {
      appointment: {
        id: visit.id,
        startsAt: visit.startsAt.toISOString(),
        status: visit.status,
        complaint: visit.complaint,
        patient: { id: visit.patient.id, name: visit.patient.fullName },
      },
      canPrescribe: canPrescribe(visit.status),
      ...visitActions(visit, localDate(now, timeZone), timeZone),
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

  /**
   * The printable prescription (card 4.3, FR-D5). A doctor with a visit with the patient, or the patient
   * themselves, can print it. Anyone else gets not found. Every print is audited.
   */
  async pdf(actor: AuthUser, id: string, locale: PdfLocale): Promise<Buffer> {
    const row = await this.prisma.prescription.findFirst({
      where: { id, clinicId: actor.clinicId },
      select: {
        id: true,
        createdAt: true,
        patientId: true,
        doctor: {
          select: {
            user: { select: { fullName: true } },
            specialty: { select: { nameAr: true, nameEn: true } },
          },
        },
        patient: { select: { fullName: true } },
        items: { select: ITEM_SELECT, orderBy: { position: 'asc' } },
      },
    });
    if (!row) {
      throw new NotFoundException('Prescription not found.');
    }
    if (actor.subjectType === 'patient') {
      if (row.patientId !== actor.subjectId) {
        throw new NotFoundException('Prescription not found.');
      }
    } else {
      const doctorId = await this.doctorIdFor(actor);
      const visits = await this.prisma.appointment.count({
        where: { clinicId: actor.clinicId, doctorId, patientId: row.patientId, ...LIVE_VISIT },
      });
      if (visits === 0) {
        throw new NotFoundException('Prescription not found.');
      }
    }

    const clinic = await this.prisma.clinic.findUnique({
      where: { id: actor.clinicId },
      select: { name: true, timezone: true },
    });
    if (!clinic) {
      throw new NotFoundException('Clinic not found.');
    }
    const date = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
      dateStyle: 'medium',
      timeZone: clinic.timezone,
    }).format(row.createdAt);
    const specialty = row.doctor.specialty;
    const html = renderPrescriptionHtml({
      locale,
      clinicName: clinic.name,
      doctorName: row.doctor.user.fullName,
      doctorSpecialty: specialty ? (locale === 'ar' ? specialty.nameAr : specialty.nameEn) : null,
      patientName: row.patient.fullName,
      date,
      lines: row.items.map((item) => ({ ...item, kind: item.kind as 'structured' | 'free_text' })),
    });
    const bytes = await this.renderer.render(html);
    await this.audit.recordView(actor, 'prescriptions', row.id);
    return bytes;
  }

  /** The signed-in patient's own prescriptions, newest first (card 4.3, FR-P8). */
  async forMe(actor: AuthUser) {
    if (actor.subjectType !== 'patient') {
      throw new ForbiddenException('Only patients have their own prescriptions here.');
    }
    const rows = await this.prisma.prescription.findMany({
      where: { clinicId: actor.clinicId, patientId: actor.subjectId },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        createdAt: true,
        doctor: {
          select: {
            user: { select: { fullName: true } },
            specialty: { select: { nameAr: true, nameEn: true } },
          },
        },
        items: { select: ITEM_SELECT, orderBy: { position: 'asc' } },
      },
    });
    for (const row of rows) {
      await this.audit.recordView(actor, 'prescriptions', row.id);
    }
    return {
      items: rows.map((row) => ({
        id: row.id,
        writtenAt: row.createdAt.toISOString(),
        doctor: {
          name: row.doctor.user.fullName,
          specialty: row.doctor.specialty
            ? { nameAr: row.doctor.specialty.nameAr, nameEn: row.doctor.specialty.nameEn }
            : null,
        },
        items: row.items.map((item) => ({ ...item, kind: item.kind })),
      })),
    };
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
