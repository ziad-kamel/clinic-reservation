import { ReportsExportService } from './reports-export.service';

// The print view and the PDF are made from the same HTML (D-201), so one check covers both.
describe('ReportsExportService print view', () => {
  const dailyResult = {
    timeZone: 'Africa/Cairo',
    date: '2026-12-01',
    totals: { visits: 1, gross: 500, typeDiscount: 50, offerDiscount: 90, net: 360 },
    byKind: {
      appointment: { visits: 1, gross: 500, typeDiscount: 50, offerDiscount: 90, net: 360 },
      consultation: { visits: 0, gross: 0, typeDiscount: 0, offerDiscount: 0, net: 0 },
    },
    byOrganization: [
      { organizationName: '<i>Acme</i>', visits: 1, gross: 500, typeDiscount: 50, offerDiscount: 90, net: 360 },
    ],
    visits: [
      {
        kind: 'appointment',
        startsAt: '2026-12-01T09:30:00.000Z',
        patientName: '<b>Sara</b>',
        organizationName: '<i>Acme</i>',
        doctorName: 'Dr. Ali',
        offerTitleEn: 'Summer',
        offerTitleAr: 'صيف',
        gross: 500,
        typeDiscount: 50,
        offerDiscount: 90,
        net: 360,
      },
    ],
  };
  const reports = { daily: jest.fn().mockResolvedValue(dailyResult) };
  const pdf = { render: jest.fn().mockResolvedValue(Buffer.from('%PDF')) };
  const service = new ReportsExportService(reports as never, pdf);

  beforeEach(() => {
    pdf.render.mockClear();
  });

  it('returns inline HTML with the same figures, escaped, and no PDF work', async () => {
    const file = await service.export('clinic', {
      type: 'daily',
      format: 'html',
      lang: 'en',
      date: '2026-12-01',
    });
    const html = file.body.toString('utf8');
    expect(file.contentType).toBe('text/html; charset=utf-8');
    expect(html).toContain('360.00');
    expect(html).toContain('&lt;b&gt;Sara&lt;/b&gt;');
    expect(html).toContain('&lt;i&gt;Acme&lt;/i&gt;');
    expect(html).not.toContain('<b>Sara</b>');
    expect(pdf.render).not.toHaveBeenCalled();
  });

  it('makes the PDF from that same HTML', async () => {
    await service.export('clinic', {
      type: 'daily',
      format: 'pdf',
      lang: 'en',
      date: '2026-12-01',
    });
    const printed = await service.export('clinic', {
      type: 'daily',
      format: 'html',
      lang: 'en',
      date: '2026-12-01',
    });
    expect(pdf.render).toHaveBeenCalledWith(printed.body.toString('utf8'));
  });
});
