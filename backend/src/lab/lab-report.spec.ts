import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { LabReportService } from './lab-report.service';
import { renderLabReportHtml, type LabReportData } from './lab-report.template';

const staff = {
  clinicId: 'clinic-1',
  subjectId: 'user-1',
  subjectType: 'user',
} as never as AuthUser;
const patient = {
  clinicId: 'clinic-1',
  subjectId: 'patient-1',
  subjectType: 'patient',
} as never as AuthUser;

const publishedAt = new Date('2026-12-04T10:00:00Z');
const booking = (overrides: Record<string, unknown> = {}) => ({
  id: 'booking-1',
  createdAt: new Date('2026-12-04T08:00:00Z'),
  publishedAt,
  patientGender: 'female',
  patient: { fullName: 'Layla <b>Test</b>', phone: '+201001234567' },
  items: [
    { nameAr: 'هيموجلوبين', nameEn: 'Hemoglobin', result: { value: '13.2 g/dL', flag: 'high' } },
    { nameAr: 'سكر', nameEn: 'Glucose', result: { value: '92', flag: 'normal' } },
  ],
  ...overrides,
});

function setup(row: unknown) {
  const prisma = {
    labBooking: { findFirst: jest.fn().mockResolvedValue(row) },
    clinic: {
      findUnique: jest.fn().mockResolvedValue({ name: 'Clinic', timezone: 'Africa/Cairo' }),
    },
  };
  const audit = { recordView: jest.fn().mockResolvedValue(undefined) };
  const renderer = { render: jest.fn().mockResolvedValue(Buffer.from('%PDF-test')) };
  const reports = new LabReportService(prisma as never, audit as never, renderer as never);
  return { reports, prisma, audit, renderer };
}

describe('LabReportService (card 12.7)', () => {
  it('prints a published booking for lab staff and records the view', async () => {
    const { reports, prisma, audit, renderer } = setup(booking());
    const out = await reports.forStaff(staff, 'booking-1', 'en');
    expect(out.toString()).toBe('%PDF-test');
    expect(prisma.labBooking.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'booking-1', clinicId: 'clinic-1' } }),
    );
    expect(renderer.render).toHaveBeenCalledWith(expect.stringContaining('Hemoglobin'));
    expect(audit.recordView).toHaveBeenCalledWith(staff, 'lab_bookings', 'booking-1');
  });

  it('refuses to print a booking the lab has not published', async () => {
    const { reports, renderer, audit } = setup(booking({ publishedAt: null }));
    await expect(reports.forStaff(staff, 'booking-1', 'en')).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(renderer.render).not.toHaveBeenCalled();
    expect(audit.recordView).not.toHaveBeenCalled();
  });

  it('reports a booking outside the clinic as not found for staff', async () => {
    const { reports, renderer } = setup(null);
    await expect(reports.forStaff(staff, 'missing', 'en')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(renderer.render).not.toHaveBeenCalled();
  });

  it('limits a patient to their own published bookings', async () => {
    const { reports, prisma } = setup(booking());
    await reports.forPatient(patient, 'booking-1', 'ar');
    expect(prisma.labBooking.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'booking-1',
          clinicId: 'clinic-1',
          patientId: 'patient-1',
          publishedAt: { not: null },
        },
      }),
    );
  });

  it('reports another patient or an unpublished booking as not found', async () => {
    const { reports, renderer } = setup(null);
    await expect(reports.forPatient(patient, 'booking-1', 'ar')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(renderer.render).not.toHaveBeenCalled();
  });

  it('refuses staff on the patient endpoint', async () => {
    const { reports } = setup(booking());
    await expect(reports.forPatient(staff, 'booking-1', 'ar')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});

describe('renderLabReportHtml (card 12.7)', () => {
  const data: LabReportData = {
    locale: 'en',
    clinicName: 'Clinic',
    patientName: 'Layla <b>Test</b>',
    patientPhone: '+201001234567',
    patientGender: 'female',
    bookingDate: '4 Dec 2026',
    resultsDate: '4 Dec 2026',
    tests: [
      { nameAr: 'هيموجلوبين', nameEn: 'Hemoglobin', value: '13.2 g/dL', flag: 'high' },
      { nameAr: 'سكر', nameEn: 'Glucose', value: '92', flag: null },
    ],
  };

  it('escapes the patient name and shows tests, values and flags in English', () => {
    const html = renderLabReportHtml(data);
    expect(html).toContain('dir="ltr"');
    expect(html).toContain('Layla &lt;b&gt;Test&lt;/b&gt;');
    expect(html).not.toContain('<b>Test</b>');
    expect(html).toContain('Hemoglobin');
    expect(html).toContain('13.2 g/dL');
    expect(html).toContain('<span class="flag high">High</span>');
    expect(html).toContain('Female');
  });

  it('leaves out the normal range column until card 12.12', () => {
    const html = renderLabReportHtml(data);
    expect(html).not.toMatch(/range/i);
    expect(html).not.toMatch(/المدى|نطاق/);
  });

  it('switches to right-to-left Arabic with Arabic test names and labels', () => {
    const html = renderLabReportHtml({ ...data, locale: 'ar', patientGender: 'male' });
    expect(html).toContain('dir="rtl"');
    expect(html).toContain('هيموجلوبين');
    expect(html).toContain('مرتفع');
    expect(html).toContain('ذكر');
    expect(html).toContain('الهاتف');
  });

  it('shows a dash for a missing gender and a missing flag', () => {
    const html = renderLabReportHtml({ ...data, patientGender: null });
    expect(html).toContain('<dd>—</dd>');
    expect(html).toContain('<td class="flagcell">—</td>');
  });
});
