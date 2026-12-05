import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import type { PdfLocale } from '../prescriptions/prescription-pdf.template';
import { PDF_RENDERER, type PdfRenderer } from '../pdf/pdf-renderer';
import { PrismaService } from '../prisma/prisma.service';
import { clean } from './lab-tests.service';
import { renderOutsideReportHtml, type OutsideReportGroup } from './lab-outside-report.template';
import type { LabGender } from './lab.rules';

const NOT_FOUND = 'Lab-to-lab test not found.';
const BAD_DAY = 'Choose a valid date.';
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The calendar day (YYYY-MM-DD) of a moment, in the given time zone. */
export function dayIn(timezone: string, when: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(when);
}

/** One booked lab-to-lab test, with the patient and the booking it came from. */
export interface OutsideItemRow {
  id: string;
  labTestId: string;
  nameAr: string;
  nameEn: string;
  labNote: string | null;
  booking: {
    createdAt: Date;
    patientGender: string | null;
    patient: { fullName: string; phone: string };
  };
}

/**
 * Groups the lab-to-lab tests booked on one clinic day by test name (card 12.11). Patients are listed in the order
 * they were booked. Bookings on other days are left out. Pure, so it can be tested without a database.
 */
export interface OutsideGroup {
  testId: string;
  nameAr: string;
  nameEn: string;
  patients: OutsideGroupPatient[];
}

export function groupByTest(rows: OutsideItemRow[], timezone: string, day: string) {
  const onDay = rows
    .filter((row) => dayIn(timezone, row.booking.createdAt) === day)
    .sort((a, b) => a.booking.createdAt.getTime() - b.booking.createdAt.getTime());
  const groups = new Map<string, OutsideGroup>();
  for (const row of onDay) {
    const group: OutsideGroup = groups.get(row.labTestId) ?? {
      testId: row.labTestId,
      nameAr: row.nameAr,
      nameEn: row.nameEn,
      patients: [],
    };
    group.patients.push({
      itemId: row.id,
      fullName: row.booking.patient.fullName,
      phone: row.booking.patient.phone,
      gender: (row.booking.patientGender ?? null) as LabGender | null,
      note: row.labNote,
    });
    groups.set(row.labTestId, group);
  }
  return [...groups.values()].sort((a, b) => a.nameEn.localeCompare(b.nameEn));
}

export interface OutsideGroupPatient {
  itemId: string;
  fullName: string;
  phone: string;
  gender: LabGender | null;
  note: string | null;
}

/**
 * The lab-to-lab sheet (card 12.11). Lab staff list the lab-to-lab tests booked on a day, grouped by test name, and
 * keep a note for each patient. The same list prints as a PDF to send with the blood.
 */
@Injectable()
export class LabOutsideService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(PDF_RENDERER) private readonly renderer: PdfRenderer,
  ) {}

  /** The sheet for one clinic day (YYYY-MM-DD, in the clinic's time zone). */
  async report(clinicId: string, day: string) {
    if (!DAY.test(day) || Number.isNaN(Date.parse(day))) {
      throw new BadRequestException(BAD_DAY);
    }
    const clinic = await this.prisma.clinic.findUnique({
      where: { id: clinicId },
      select: { name: true, timezone: true },
    });
    if (!clinic) {
      throw new NotFoundException('Clinic not found.');
    }
    // A booking made in the clinic's day can fall a day either side of its UTC date, so the search takes both.
    const from = new Date(`${day}T00:00:00Z`);
    from.setUTCDate(from.getUTCDate() - 1);
    const to = new Date(`${day}T00:00:00Z`);
    to.setUTCDate(to.getUTCDate() + 2);
    const rows = await this.prisma.labBookingItem.findMany({
      where: {
        outsourced: true,
        booking: { clinicId, createdAt: { gte: from, lt: to } },
      },
      orderBy: { nameEn: 'asc' },
      select: {
        id: true,
        labTestId: true,
        nameAr: true,
        nameEn: true,
        labNote: true,
        booking: {
          select: {
            createdAt: true,
            patientGender: true,
            patient: { select: { fullName: true, phone: true } },
          },
        },
      },
    });
    return {
      day,
      timezone: clinic.timezone,
      clinicName: clinic.name,
      groups: groupByTest(rows, clinic.timezone, day),
    };
  }

  /** Saves the note for one patient's lab-to-lab test. An empty note clears it. */
  async saveNote(actor: AuthUser, itemId: string, note: string | null) {
    const row = await this.prisma.labBookingItem.findFirst({
      where: { id: itemId, outsourced: true, booking: { clinicId: actor.clinicId } },
      select: { id: true },
    });
    if (!row) {
      throw new NotFoundException(NOT_FOUND);
    }
    const labNote = clean(note);
    await this.prisma.labBookingItem.update({ where: { id: itemId }, data: { labNote } });
    await this.audit.record(actor, 'update', 'lab_booking_items', itemId);
    return { itemId, note: labNote };
  }

  /** The sheet for one day as a PDF, in Arabic or English. */
  async pdf(actor: AuthUser, day: string, locale: PdfLocale): Promise<Buffer> {
    const sheet = await this.report(actor.clinicId, day);
    const dayLabel = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
      dateStyle: 'medium',
      timeZone: sheet.timezone,
    }).format(new Date(`${day}T12:00:00Z`));
    const groups: OutsideReportGroup[] = sheet.groups.map((group) => ({
      nameAr: group.nameAr,
      nameEn: group.nameEn,
      patients: group.patients.map((patient) => ({
        fullName: patient.fullName,
        phone: patient.phone,
        gender: patient.gender,
        note: patient.note,
      })),
    }));
    const html = renderOutsideReportHtml({
      locale,
      clinicName: sheet.clinicName,
      dayLabel,
      groups,
    });
    return this.renderer.render(html);
  }
}
