import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { LabTestsService } from './lab-tests.service';
import { groupByTest, LabOutsideService, type OutsideItemRow } from './lab-outside.service';
import { renderOutsideReportHtml } from './lab-outside-report.template';

const staff = {
  clinicId: 'clinic-1',
  subjectId: 'user-1',
  subjectType: 'user',
} as never as AuthUser;

interface RowOptions {
  id?: string;
  name: [string, string];
  at: string;
  note?: string | null;
  patient?: { fullName: string; phone: string };
  gender?: string | null;
}

function row(o: RowOptions): OutsideItemRow {
  const [nameAr, nameEn] = o.name;
  return {
    id: o.id ?? `item-${o.at}-${nameEn}`,
    labTestId: `test-${nameEn}`,
    nameAr,
    nameEn,
    labNote: o.note ?? null,
    booking: {
      createdAt: new Date(o.at),
      patientGender: o.gender === undefined ? 'female' : o.gender,
      patient: o.patient ?? { fullName: 'Layla', phone: '+201001234567' },
    },
  };
}

describe('groupByTest (card 12.11)', () => {
  it("groups the day's lab-to-lab tests by test name, patients in booking order", () => {
    const rows = [
      row({
        at: '2026-12-05T10:00:00Z',
        name: ['زرع', 'Culture'],
        patient: { fullName: 'Omar', phone: '+2010' },
        gender: 'male',
      }),
      row({
        at: '2026-12-05T08:00:00Z',
        name: ['زرع', 'Culture'],
        patient: { fullName: 'Layla', phone: '+2011' },
        gender: 'female',
        note: 'urgent',
      }),
      row({ at: '2026-12-05T09:00:00Z', name: ['هرمون', 'Hormone X'] }),
    ];
    const groups = groupByTest(rows, 'Africa/Cairo', '2026-12-05');
    expect(groups.map((g) => g.nameEn)).toEqual(['Culture', 'Hormone X']);
    expect(groups[0].patients.map((p) => p.fullName)).toEqual(['Layla', 'Omar']);
    expect(groups[0].patients[0].note).toBe('urgent');
    expect(groups[0].patients[1].note).toBeNull();
  });

  it('leaves out bookings from other days, judged in the clinic time zone', () => {
    const rows = [
      // 23:30 UTC on 4 Dec is already 5 Dec in Cairo (UTC+2), so it belongs to 5 Dec.
      row({ at: '2026-12-04T23:30:00Z', name: ['زرع', 'Culture'], id: 'late' }),
      row({ at: '2026-12-05T12:00:00Z', name: ['زرع', 'Culture'], id: 'noon' }),
      row({ at: '2026-12-06T09:00:00Z', name: ['زرع', 'Culture'], id: 'next' }),
    ];
    const groups = groupByTest(rows, 'Africa/Cairo', '2026-12-05');
    expect(groups[0].patients.map((p) => p.itemId)).toEqual(['late', 'noon']);
  });
});

function setup(rows: OutsideItemRow[] = []) {
  const prisma = {
    clinic: {
      findUnique: jest.fn().mockResolvedValue({ name: 'Clinic', timezone: 'Africa/Cairo' }),
    },
    labBookingItem: {
      findMany: jest.fn().mockResolvedValue(rows),
      findFirst: jest.fn().mockResolvedValue({ id: 'item-1' }),
      update: jest.fn().mockResolvedValue(undefined),
    },
  };
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const renderer = { render: jest.fn().mockResolvedValue(Buffer.from('%PDF-test')) };
  const service = new LabOutsideService(prisma as never, audit as never, renderer as never);
  return { service, prisma, audit, renderer };
}

describe('LabOutsideService (card 12.11)', () => {
  it('reads only lab-to-lab items of this clinic around the chosen day', async () => {
    const { service, prisma } = setup();
    await service.report('clinic-1', '2026-12-05');
    expect(prisma.labBookingItem.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          outsourced: true,
          booking: {
            clinicId: 'clinic-1',
            createdAt: {
              gte: new Date('2026-12-04T00:00:00Z'),
              lt: new Date('2026-12-07T00:00:00Z'),
            },
          },
        },
      }),
    );
  });

  it('refuses a date that is not a day', async () => {
    const { service, prisma } = setup();
    await expect(service.report('clinic-1', '2026-13-45')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(service.report('clinic-1', 'tomorrow')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.labBookingItem.findMany).not.toHaveBeenCalled();
  });

  it('saves a trimmed note for one patient and records the change', async () => {
    const { service, prisma, audit } = setup();
    const out = await service.saveNote(staff, 'item-1', '  send by noon  ');
    expect(prisma.labBookingItem.update).toHaveBeenCalledWith({
      where: { id: 'item-1' },
      data: { labNote: 'send by noon' },
    });
    expect(audit.record).toHaveBeenCalledWith(staff, 'update', 'lab_booking_items', 'item-1');
    expect(out).toEqual({ itemId: 'item-1', note: 'send by noon' });
  });

  it('clears the note when it is left empty', async () => {
    const { service, prisma } = setup();
    const out = await service.saveNote(staff, 'item-1', '   ');
    expect(prisma.labBookingItem.update).toHaveBeenCalledWith({
      where: { id: 'item-1' },
      data: { labNote: null },
    });
    expect(out.note).toBeNull();
  });

  it('reports an item of another clinic, or a normal test, as not found', async () => {
    const { service, prisma } = setup();
    prisma.labBookingItem.findFirst.mockResolvedValueOnce(null);
    await expect(service.saveNote(staff, 'other-clinic-item', 'x')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.labBookingItem.update).not.toHaveBeenCalled();
  });

  it('prints the sheet as a PDF through the same renderer', async () => {
    const { service, renderer } = setup([
      row({
        at: '2026-12-05T08:00:00Z',
        name: ['زرع', 'Culture'],
        patient: { fullName: 'Layla <b>', phone: '+2010' },
      }),
    ]);
    const out = await service.pdf(staff, '2026-12-05', 'en');
    expect(out.toString()).toBe('%PDF-test');
    expect(renderer.render).toHaveBeenCalledWith(expect.stringContaining('Culture'));
    expect(renderer.render).toHaveBeenCalledWith(expect.stringContaining('Layla &lt;b&gt;'));
  });
});

describe('renderOutsideReportHtml (card 12.11)', () => {
  const data = {
    locale: 'en' as const,
    clinicName: 'Clinic',
    dayLabel: '5 Dec 2026',
    groups: [
      {
        nameAr: 'زرع',
        nameEn: 'Culture',
        patients: [
          { fullName: 'Layla', phone: '+2010', gender: 'female' as const, note: 'urgent <now>' },
        ],
      },
    ],
  };

  it('shows each test with its patients, and escapes the note', () => {
    const html = renderOutsideReportHtml(data);
    expect(html).toContain('Culture');
    expect(html).toContain('Layla');
    expect(html).toContain('urgent &lt;now&gt;');
    expect(html).toContain('Female');
    expect(html).toContain('dir="ltr"');
  });

  it('switches to Arabic with Arabic test names', () => {
    const html = renderOutsideReportHtml({ ...data, locale: 'ar' });
    expect(html).toContain('dir="rtl"');
    expect(html).toContain('زرع');
    expect(html).toContain('أنثى');
  });

  it('says so when no lab-to-lab test was booked that day', () => {
    const html = renderOutsideReportHtml({ ...data, groups: [] });
    expect(html).toContain('No tests on this day.');
  });
});

describe('LabTestsService.createOutside (card 12.11)', () => {
  it('refuses a panel or calculated test as a lab-to-lab test', async () => {
    const tests = new LabTestsService({} as never, {} as never);
    await expect(
      tests.createOutside(staff, {
        nameAr: 'باقة',
        nameEn: 'Panel',
        price: 10,
        kind: 'panel',
        panelTestIds: [],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
