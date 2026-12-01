import { NotFoundException } from '@nestjs/common';
import type { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import type { PrismaService } from '../prisma/prisma.service';
import type { PdfRenderer } from '../pdf/pdf-renderer';
import {
  escapeHtml,
  renderPrescriptionHtml,
  type PrescriptionPdfData,
} from './prescription-pdf.template';
import { PrescriptionsService } from './prescriptions.service';

const CLINIC = '11111111-1111-4111-8111-111111111111';
const DOCTOR = '22222222-2222-4222-8222-222222222222';
const USER = '33333333-3333-4333-8333-333333333333';
const PATIENT = '44444444-4444-4444-8444-444444444444';
const RX = '66666666-6666-4666-8666-666666666666';

const sample: PrescriptionPdfData = {
  locale: 'en',
  clinicName: 'Al Noor <Clinic>',
  doctorName: 'Dr. Hala & Co',
  doctorSpecialty: 'Cardiology',
  patientName: 'Sara "Test"',
  date: '1 Dec 2026',
  lines: [
    {
      kind: 'structured',
      medicine: 'Amoxicillin',
      dosage: '1 cap',
      frequency: '3x daily',
      duration: '7 days',
      freeText: null,
    },
    {
      kind: 'free_text',
      medicine: null,
      dosage: null,
      frequency: null,
      duration: null,
      freeText: 'Drink water <now>',
    },
  ],
};

describe('prescription printout (card 4.3)', () => {
  it('escapes every value so nothing typed becomes markup', () => {
    const html = renderPrescriptionHtml(sample);
    expect(html).toContain('Al Noor &lt;Clinic&gt;');
    expect(html).toContain('Dr. Hala &amp; Co');
    expect(html).toContain('Sara &quot;Test&quot;');
    expect(html).toContain('Drink water &lt;now&gt;');
    expect(html).not.toContain('<now>');
    expect(escapeHtml(`'"<>&`)).toBe('&#39;&quot;&lt;&gt;&amp;');
  });

  it('lays out Arabic right to left with Arabic labels', () => {
    const html = renderPrescriptionHtml({ ...sample, locale: 'ar' });
    expect(html).toContain('dir="rtl"');
    expect(html).toContain('وصفة طبية');
    expect(html).toContain('lang="ar"');
  });

  it('shows the medicines in order and a note when there are none', () => {
    const html = renderPrescriptionHtml(sample);
    expect(html.indexOf('Amoxicillin')).toBeLessThan(html.indexOf('Drink water'));
    expect(renderPrescriptionHtml({ ...sample, lines: [] })).toContain('No medicines.');
  });
});

function build(row: Record<string, unknown> | null, visits = 1) {
  const prisma = {
    prescription: { findFirst: jest.fn().mockResolvedValue(row) },
    doctor: { findFirst: jest.fn().mockResolvedValue({ id: DOCTOR }) },
    appointment: { count: jest.fn().mockResolvedValue(visits) },
    clinic: {
      findUnique: jest.fn().mockResolvedValue({ name: 'Al Noor', timezone: 'Africa/Cairo' }),
    },
  };
  const audit = { record: jest.fn(), recordView: jest.fn().mockResolvedValue(undefined) };
  const renderer = { render: jest.fn().mockResolvedValue(Buffer.from('%PDF')) };
  const service = new PrescriptionsService(
    prisma as unknown as PrismaService,
    audit as unknown as AuditService,
    renderer as unknown as PdfRenderer,
  );
  return { service, audit, renderer };
}

const row = {
  id: RX,
  createdAt: new Date('2026-12-01T10:00:00Z'),
  patientId: PATIENT,
  doctor: { user: { fullName: 'Dr. Hala' }, specialty: { nameAr: 'قلب', nameEn: 'Cardiology' } },
  patient: { fullName: 'Sara' },
  items: [
    {
      id: 'i1',
      position: 0,
      kind: 'structured',
      medicine: 'Panadol',
      dosage: null,
      frequency: null,
      duration: null,
      freeText: null,
    },
  ],
};

describe('who can print a prescription (card 4.3)', () => {
  it('lets the owning patient print their own', async () => {
    const { service, renderer, audit } = build(row);
    const patient: AuthUser = { subjectType: 'patient', subjectId: PATIENT, clinicId: CLINIC };
    const bytes = await service.pdf(patient, RX, 'en');
    expect(bytes.toString()).toBe('%PDF');
    expect(renderer.render).toHaveBeenCalledWith(expect.stringContaining('Cardiology'));
    expect(audit.recordView).toHaveBeenCalledWith(patient, 'prescriptions', RX);
  });

  it('refuses another patient as not found', async () => {
    const { service, renderer } = build(row);
    const other: AuthUser = {
      subjectType: 'patient',
      subjectId: '77777777-7777-4777-8777-777777777777',
      clinicId: CLINIC,
    };
    await expect(service.pdf(other, RX, 'en')).rejects.toBeInstanceOf(NotFoundException);
    expect(renderer.render).not.toHaveBeenCalled();
  });

  it('lets a doctor with a visit with the patient print it', async () => {
    const { service } = build(row, 1);
    const doctor: AuthUser = {
      subjectType: 'staff',
      subjectId: USER,
      clinicId: CLINIC,
      role: 'doctor',
    };
    await expect(service.pdf(doctor, RX, 'ar')).resolves.toBeInstanceOf(Buffer);
  });

  it('refuses a doctor with no visit with the patient as not found', async () => {
    const { service } = build(row, 0);
    const doctor: AuthUser = {
      subjectType: 'staff',
      subjectId: USER,
      clinicId: CLINIC,
      role: 'doctor',
    };
    await expect(service.pdf(doctor, RX, 'ar')).rejects.toBeInstanceOf(NotFoundException);
  });
});
