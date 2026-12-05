import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { PDF_RENDERER, type PdfRenderer } from '../pdf/pdf-renderer';
import { PrismaService } from '../prisma/prisma.service';
import type { PdfLocale } from '../prescriptions/prescription-pdf.template';
import { renderLabReportHtml, type LabReportTest } from './lab-report.template';
import type { LabGender, LabResultFlag } from './lab.rules';

const NOT_PUBLISHED = 'Publish the results before printing them.';
const NOT_FOUND = 'Lab results not found.';
/** The most past reports one patient list shows (card 12.9). */
export const PAST_REPORTS_LIMIT = 50;

/** The booking, its patient, its tests and results, and the clinic's name and time zone. Null if none matches. */
async function loadBooking(
  prisma: PrismaService,
  clinicId: string,
  where: Prisma.LabBookingWhereInput,
) {
  const row = await prisma.labBooking.findFirst({
    where,
    select: {
      id: true,
      createdAt: true,
      publishedAt: true,
      patientGender: true,
      patient: { select: { fullName: true, phone: true } },
      items: {
        orderBy: { nameEn: 'asc' },
        select: {
          nameAr: true,
          nameEn: true,
          normalRangeMale: true,
          normalRangeFemale: true,
          result: { select: { value: true, flag: true } },
        },
      },
    },
  });
  if (!row) {
    return null;
  }
  const clinic = await prisma.clinic.findUnique({
    where: { id: clinicId },
    select: { name: true, timezone: true },
  });
  if (!clinic) {
    throw new NotFoundException('Clinic not found.');
  }
  return { ...row, clinic };
}

type LoadedBooking = NonNullable<Awaited<ReturnType<typeof loadBooking>>>;

/**
 * The printable lab results report (card 12.7). Lab staff print a published booking from the results page. A patient
 * prints their own published booking. A booking that is not published is never printed, so a draft never reaches
 * the patient (D-245). The same headless Chromium as the prescription PDF renders it (card 4.3).
 */
@Injectable()
export class LabReportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(PDF_RENDERER) private readonly renderer: PdfRenderer,
  ) {}

  /** Lab staff: one published booking of the clinic. Unpublished bookings are refused with a clear message. */
  async forStaff(actor: AuthUser, bookingId: string, locale: PdfLocale): Promise<Buffer> {
    const row = await loadBooking(this.prisma, actor.clinicId, {
      id: bookingId,
      clinicId: actor.clinicId,
    });
    if (!row) {
      throw new NotFoundException('Lab booking not found.');
    }
    if (!row.publishedAt) {
      throw new ConflictException(NOT_PUBLISHED);
    }
    const bytes = await this.render(row, locale);
    await this.audit.recordView(actor, 'lab_bookings', bookingId);
    return bytes;
  }

  /** The patient: one of their own published bookings. Anything else is reported as not found (D-245). */
  async forPatient(actor: AuthUser, bookingId: string, locale: PdfLocale): Promise<Buffer> {
    if (actor.subjectType !== 'patient') {
      throw new ForbiddenException('Only patients can print their own lab results.');
    }
    const row = await loadBooking(this.prisma, actor.clinicId, {
      id: bookingId,
      clinicId: actor.clinicId,
      patientId: actor.subjectId,
      publishedAt: { not: null },
    });
    if (!row) {
      throw new NotFoundException(NOT_FOUND);
    }
    const bytes = await this.render(row, locale);
    await this.audit.recordView(actor, 'lab_bookings', bookingId);
    return bytes;
  }

  /**
   * A patient's published lab bookings, newest first, so lab staff can print a past report again (card 12.9). An
   * unpublished booking never appears. Each booking keeps the tests it was booked with, including tests removed later.
   */
  async publishedForPatient(clinicId: string, patientId: string) {
    const patient = await this.prisma.patient.findFirst({
      where: { id: patientId, clinicId },
      select: { id: true, fullName: true, phone: true, gender: true },
    });
    if (!patient) {
      throw new NotFoundException('Patient not found.');
    }
    const rows = await this.prisma.labBooking.findMany({
      where: { clinicId, patientId, publishedAt: { not: null } },
      orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
      take: PAST_REPORTS_LIMIT,
      select: {
        id: true,
        createdAt: true,
        publishedAt: true,
        items: {
          orderBy: { nameEn: 'asc' },
          select: { nameAr: true, nameEn: true },
        },
      },
    });
    return {
      patient,
      items: rows.map((row) => ({
        id: row.id,
        createdAt: row.createdAt.toISOString(),
        publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
        tests: row.items.map((item) => ({ nameAr: item.nameAr, nameEn: item.nameEn })),
      })),
    };
  }

  private async render(row: LoadedBooking, locale: PdfLocale): Promise<Buffer> {
    const dateFormat = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
      dateStyle: 'medium',
      timeZone: row.clinic.timezone,
    });
    // The range for the patient's gender, as it was when the test was booked (card 12.12). No gender, no range.
    const gender = (row.patientGender ?? null) as LabGender | null;
    const tests: LabReportTest[] = row.items.map((item) => ({
      nameAr: item.nameAr,
      nameEn: item.nameEn,
      value: item.result?.value ?? '',
      flag: (item.result?.flag ?? null) as LabResultFlag | null,
      normalRange:
        gender === 'female'
          ? item.normalRangeFemale
          : gender === 'male'
            ? item.normalRangeMale
            : null,
    }));
    const html = renderLabReportHtml({
      locale,
      clinicName: row.clinic.name,
      patientName: row.patient.fullName,
      patientPhone: row.patient.phone,
      patientGender: gender,
      bookingDate: dateFormat.format(row.createdAt),
      resultsDate: row.publishedAt ? dateFormat.format(row.publishedAt) : '',
      tests,
    });
    return this.renderer.render(html);
  }
}
