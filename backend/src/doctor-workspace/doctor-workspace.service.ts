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
import { isValidDateString, nextDateString, zonedTimeToUtc } from '../doctors/timezone';
import { completeVisitBlock, undoCompleteBlock } from '../appointments/appointment-status';
import { TestResultsService } from '../staff/test-results/test-results.service';
import {
  HIDDEN_FOR_DOCTOR_STATUSES,
  doctorDayWhere,
  toDayItem,
  toHistoryView,
  toVisitView,
  visitAccessWhere,
} from './doctor-workspace.rules';

const DAY_SELECT = {
  id: true,
  startsAt: true,
  endsAt: true,
  status: true,
  kind: true,
  queueNumber: true,
  complaint: true,
  patient: { select: { id: true, fullName: true } },
  payment: { select: { id: true } },
  rating: { select: { id: true } },
} as const;

const VISIT_SELECT = {
  id: true,
  startsAt: true,
  status: true,
  complaint: true,
} as const;

const HISTORY_SELECT = {
  id: true,
  version: true,
  createdAt: true,
  allergies: true,
  chronicConditions: true,
  currentMedications: true,
  pastSurgeries: true,
  notes: true,
} as const;

/**
 * The doctor's workspace (card 4.1): the day's visits and a patient's record.
 * Every record view is audited (NFR-3). A patient the doctor has no visit with is reported as not found.
 */
@Injectable()
export class DoctorWorkspaceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly testResults: TestResultsService,
  ) {}

  /** The day's visits for the signed-in doctor. Defaults to today in clinic time. */
  async appointments(actor: AuthUser, date?: string, now = new Date()) {
    if (date !== undefined && !isValidDateString(date)) {
      throw new BadRequestException('Date must be a real calendar day, as YYYY-MM-DD.');
    }
    const doctorId = await this.doctorIdFor(actor);
    const timeZone = await this.clinicTimeZone(actor.clinicId);
    const day = date ?? localDate(now, timeZone);
    const range = {
      gte: zonedTimeToUtc(day, 0, timeZone),
      lt: zonedTimeToUtc(nextDateString(day), 0, timeZone),
    };

    const rows = await this.prisma.appointment.findMany({
      where: doctorDayWhere(actor.clinicId, doctorId, range),
      orderBy: { startsAt: 'asc' },
      take: 300,
      select: DAY_SELECT,
    });
    const today = localDate(now, timeZone);
    return {
      timeZone,
      date: day,
      items: rows.map((row) => toDayItem(row, visitActions(row, today, timeZone))),
    };
  }

  /**
   * Marks one of the doctor's visits completed (card 4.4, FR-D6). Only a confirmed, paid visit on today's date.
   * The update succeeds only while the visit is still confirmed, so two clicks cannot both win.
   */
  async completeVisit(actor: AuthUser, appointmentId: string, now = new Date()) {
    const doctorId = await this.doctorIdFor(actor);
    const visit = await this.prisma.appointment.findFirst({
      where: {
        id: appointmentId,
        clinicId: actor.clinicId,
        doctorId,
        status: { notIn: [...HIDDEN_FOR_DOCTOR_STATUSES] },
      },
      select: { id: true, status: true, startsAt: true, payment: { select: { id: true } } },
    });
    if (!visit) {
      throw new NotFoundException('Visit not found.');
    }
    const timeZone = await this.clinicTimeZone(actor.clinicId);
    const block = completeVisitBlock(
      visit.status,
      visit.payment !== null,
      localDate(visit.startsAt, timeZone) === localDate(now, timeZone),
    );
    if (block) {
      throw new ConflictException(block);
    }
    const changed = await this.prisma.appointment.updateMany({
      where: { id: visit.id, clinicId: actor.clinicId, status: 'confirmed' },
      data: { status: 'completed' },
    });
    if (changed.count === 0) {
      throw new ConflictException('This visit was already changed. Reload the page.');
    }
    await this.audit.record(actor, 'update', 'appointments', visit.id);
    return { id: visit.id, status: 'completed' as const };
  }

  /**
   * Moves one of the doctor's completed visits back to confirmed (card 2, D-224). Only on the clinic's today,
   * and only while the patient has not rated the visit. The update is conditional on both, so a rating
   * made at the same moment wins and the undo is refused.
   */
  async undoComplete(actor: AuthUser, appointmentId: string, now = new Date()) {
    const doctorId = await this.doctorIdFor(actor);
    const visit = await this.prisma.appointment.findFirst({
      where: {
        id: appointmentId,
        clinicId: actor.clinicId,
        doctorId,
        status: { notIn: [...HIDDEN_FOR_DOCTOR_STATUSES] },
      },
      select: { id: true, status: true, startsAt: true, rating: { select: { id: true } } },
    });
    if (!visit) {
      throw new NotFoundException('Visit not found.');
    }
    const timeZone = await this.clinicTimeZone(actor.clinicId);
    const block = undoCompleteBlock(
      visit.status,
      visit.rating !== null,
      localDate(visit.startsAt, timeZone) === localDate(now, timeZone),
    );
    if (block) {
      throw new ConflictException(block);
    }
    const changed = await this.prisma.appointment.updateMany({
      where: { id: visit.id, clinicId: actor.clinicId, status: 'completed', rating: { is: null } },
      data: { status: 'confirmed' },
    });
    if (changed.count === 0) {
      throw new ConflictException('This visit was already changed. Reload the page.');
    }
    await this.audit.record(actor, 'update', 'appointments', visit.id);
    return { id: visit.id, status: 'confirmed' as const };
  }

  /** One patient's record for this doctor: identity, latest history, and this doctor's visits with complaints. */
  async patient(actor: AuthUser, patientId: string) {
    const doctorId = await this.doctorIdFor(actor);
    await this.requireAccess(actor, doctorId, patientId);
    const timeZone = await this.clinicTimeZone(actor.clinicId);

    const patient = await this.prisma.patient.findFirst({
      where: { id: patientId, clinicId: actor.clinicId },
      select: { id: true, fullName: true },
    });
    if (!patient) {
      throw new NotFoundException('Patient not found.');
    }
    const history = await this.prisma.medicalHistoryVersion.findFirst({
      where: { clinicId: actor.clinicId, patientId },
      orderBy: { version: 'desc' },
      select: HISTORY_SELECT,
    });
    const visits = await this.prisma.appointment.findMany({
      where: visitAccessWhere(actor.clinicId, doctorId, patientId),
      orderBy: { startsAt: 'desc' },
      take: 50,
      select: VISIT_SELECT,
    });

    await this.audit.recordView(actor, 'patients', patient.id);
    if (history) {
      await this.audit.recordView(actor, 'medical_history_versions', history.id);
    }
    return {
      timeZone,
      patient: { id: patient.id, fullName: patient.fullName },
      medicalHistory: toHistoryView(history),
      visits: visits.map(toVisitView),
    };
  }

  /** Test results of a patient this doctor has a visit with. Same view and file rules as the desk. */
  async patientTestResults(actor: AuthUser, patientId: string) {
    const doctorId = await this.doctorIdFor(actor);
    await this.requireAccess(actor, doctorId, patientId);
    return this.testResults.listForPatient(actor, patientId);
  }

  /** A short-lived link to one test result, only for a patient this doctor has a visit with. */
  async testResultSignedUrl(actor: AuthUser, resultId: string) {
    const doctorId = await this.doctorIdFor(actor);
    const row = await this.prisma.testResult.findFirst({
      where: { id: resultId, clinicId: actor.clinicId },
      select: { patientId: true },
    });
    if (!row) {
      throw new NotFoundException('Test result not found.');
    }
    await this.requireAccess(actor, doctorId, row.patientId);
    return this.testResults.signedUrl(actor, resultId);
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

  private async requireAccess(actor: AuthUser, doctorId: string, patientId: string): Promise<void> {
    const visits = await this.prisma.appointment.count({
      where: visitAccessWhere(actor.clinicId, doctorId, patientId),
    });
    if (visits === 0) {
      throw new NotFoundException('Patient not found.');
    }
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

/** Whether the doctor may complete or undo this visit now, judged against the clinic's today (D-221, D-224). */
export function visitActions(
  visit: {
    status: string;
    startsAt: Date;
    payment: { id: string } | null;
    rating: { id: string } | null;
  },
  today: string,
  timeZone: string,
): { canComplete: boolean; canUndo: boolean } {
  const onToday = localDate(visit.startsAt, timeZone) === today;
  return {
    canComplete: completeVisitBlock(visit.status, visit.payment !== null, onToday) === null,
    canUndo: undoCompleteBlock(visit.status, visit.rating !== null, onToday) === null,
  };
}

/** Today's clinic-local date as YYYY-MM-DD. */
export function localDate(now: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}
