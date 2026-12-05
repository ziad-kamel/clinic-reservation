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
    {
      nameAr: 'هيموجلوبين',
      nameEn: 'Hemoglobin',
      normalRangeMale: '13.5 - 17.5 g/dL',
      normalRangeFemale: '12.0 - 15.5 g/dL',
      result: { value: '13.2 g/dL', flag: 'high' },
    },
    {
      nameAr: 'سكر',
      nameEn: 'Glucose',
      normalRangeMale: null,
      normalRangeFemale: null,
      result: { value: '92', flag: 'normal' },
    },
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

  it("prints the normal range for the patient's gender only", async () => {
    const { reports, renderer } = setup(booking({ patientGender: 'male' }));
    await reports.forStaff(staff, 'booking-1', 'en');
    const html = renderer.render.mock.calls[0][0] as string;
    expect(html).toContain('13.5 - 17.5 g/dL');
    expect(html).not.toContain('12.0 - 15.5 g/dL');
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
      {
        nameAr: 'هيموجلوبين',
        nameEn: 'Hemoglobin',
        value: '13.2 g/dL',
        flag: 'high',
        normalRange: '12.0 - 15.5 g/dL',
      },
      { nameAr: 'سكر', nameEn: 'Glucose', value: '92', flag: null, normalRange: null },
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

  it('shows the normal range column with the range it is given', () => {
    const html = renderLabReportHtml(data);
    expect(html).toContain('Normal range');
    expect(html).toContain('<span dir="ltr">12.0 - 15.5 g/dL</span>');
    expect(html).toContain('<td class="range">—</td>');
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

describe('LabReportService.publishedForPatient (card 12.9)', () => {
  function setupPast(patientRow: unknown, bookings: unknown[] = []) {
    const prisma = {
      patient: { findFirst: jest.fn().mockResolvedValue(patientRow) },
      labBooking: { findMany: jest.fn().mockResolvedValue(bookings) },
    };
    const reports = new LabReportService(
      prisma as never,
      { recordView: jest.fn() } as never,
      { render: jest.fn() } as never,
    );
    return { reports, prisma };
  }

  it('lists only the published bookings of this patient in this clinic, newest first', async () => {
    const { reports, prisma } = setupPast(
      { id: 'patient-1', fullName: 'Layla', phone: '+201001234567', gender: 'female' },
      [
        {
          id: 'booking-2',
          createdAt: new Date('2026-12-03T08:00:00Z'),
          publishedAt: new Date('2026-12-04T10:00:00Z'),
          items: [{ nameAr: 'سكر', nameEn: 'Glucose' }],
        },
      ],
    );
    const out = await reports.publishedForPatient('clinic-1', 'patient-1');
    expect(prisma.labBooking.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { clinicId: 'clinic-1', patientId: 'patient-1', publishedAt: { not: null } },
        orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
        take: 50,
      }),
    );
    expect(out.items).toEqual([
      {
        id: 'booking-2',
        createdAt: '2026-12-03T08:00:00.000Z',
        publishedAt: '2026-12-04T10:00:00.000Z',
        tests: [{ nameAr: 'سكر', nameEn: 'Glucose' }],
      },
    ]);
  });

  it('keeps a test that was removed later, as it was booked', async () => {
    const { reports } = setupPast(
      { id: 'patient-1', fullName: 'Layla', phone: '+201001234567', gender: 'female' },
      [
        {
          id: 'booking-1',
          createdAt: new Date('2026-12-01T08:00:00Z'),
          publishedAt: new Date('2026-12-02T10:00:00Z'),
          items: [{ nameAr: 'فيتامين د', nameEn: 'Vitamin D (old name)' }],
        },
      ],
    );
    const out = await reports.publishedForPatient('clinic-1', 'patient-1');
    expect(out.items[0].tests).toEqual([{ nameAr: 'فيتامين د', nameEn: 'Vitamin D (old name)' }]);
  });

  it('reports a patient of another clinic as not found', async () => {
    const { reports, prisma } = setupPast(null);
    await expect(
      reports.publishedForPatient('clinic-1', 'patient-of-other-clinic'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.labBooking.findMany).not.toHaveBeenCalled();
  });
});
