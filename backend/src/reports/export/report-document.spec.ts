import { dailyDocument, monthlyDocument, offersDocument } from './report-document';

describe('report documents', () => {
  it('draws the daily report from the same figures as the screen', () => {
    const doc = dailyDocument(
      {
        timeZone: 'Africa/Cairo',
        date: '2026-12-01',
        totals: { visits: 2, gross: 700, typeDiscount: 50, offerDiscount: 90, net: 560 },
        byKind: {
          appointment: { visits: 1, gross: 500, typeDiscount: 50, offerDiscount: 90, net: 360 },
          consultation: { visits: 1, gross: 200, typeDiscount: 0, offerDiscount: 0, net: 200 },
        },
        visits: [
          {
            kind: 'appointment',
            startsAt: '2026-12-01T09:30:00.000Z',
            patientName: 'Sara',
            doctorName: 'Dr. Ali',
            offerTitleEn: 'Summer',
            offerTitleAr: 'صيف',
            gross: 500,
            typeDiscount: 50,
            offerDiscount: 90,
            net: 360,
          },
          {
            kind: 'consultation',
            startsAt: '2026-12-01T10:00:00.000Z',
            patientName: 'Omar',
            doctorName: 'Dr. Ali',
            offerTitleEn: null,
            offerTitleAr: null,
            gross: 200,
            typeDiscount: 0,
            offerDiscount: 0,
            net: 200,
          },
        ],
      },
      'en',
    );
    expect(doc.filename).toBe('daily-report-2026-12-01');
    expect(doc.columns[1]).toBe('Type');
    expect(doc.rows[0]).toEqual([
      '11:30 am',
      'Appointment',
      'Sara',
      'Dr. Ali',
      'Summer',
      500,
      50,
      90,
      360,
    ]);
    expect(doc.rows[1][1]).toBe('Consultation');
    expect(doc.totals.slice(5)).toEqual([700, 50, 90, 560]);
    expect(doc.moneyColumns).toEqual([5, 6, 7, 8]);
  });

  it('shows appointments and consultations as separate subtotals', () => {
    const doc = dailyDocument(
      {
        timeZone: 'Africa/Cairo',
        date: '2026-12-01',
        totals: { visits: 1, gross: 200, typeDiscount: 0, offerDiscount: 0, net: 200 },
        byKind: {
          appointment: { visits: 0, gross: 0, typeDiscount: 0, offerDiscount: 0, net: 0 },
          consultation: { visits: 1, gross: 200, typeDiscount: 0, offerDiscount: 0, net: 200 },
        },
        visits: [],
      },
      'en',
    );
    expect(doc.subtotals?.map((s) => s.label)).toEqual(['Appointment (0)', 'Consultation (1)']);
    expect(doc.subtotals?.[1].cells.slice(5)).toEqual([200, 0, 0, 200]);
  });

  it('uses Arabic labels and the Arabic offer name', () => {
    const doc = offersDocument(
      {
        from: '2026-12-01',
        to: '2026-12-01',
        offers: [
          { titleAr: 'صيف', titleEn: 'Summer', visits: 2, gross: 800, offerDiscount: 90, net: 660 },
        ],
      },
      'ar',
    );
    expect(doc.title).toBe('تقرير العروض');
    expect(doc.rows[0][0]).toBe('صيف');
  });

  it('gives the monthly totals and one row per day', () => {
    const doc = monthlyDocument(
      {
        month: '2026-12',
        totals: { visits: 2, gross: 800, typeDiscount: 50, offerDiscount: 90, net: 660 },
        byKind: {
          appointment: { visits: 1, gross: 600, typeDiscount: 50, offerDiscount: 90, net: 460 },
          consultation: { visits: 1, gross: 200, typeDiscount: 0, offerDiscount: 0, net: 200 },
        },
        days: [
          {
            date: '2026-12-01',
            visits: 2,
            gross: 800,
            typeDiscount: 50,
            offerDiscount: 90,
            net: 660,
          },
          { date: '2026-12-02', visits: 0, gross: 0, typeDiscount: 0, offerDiscount: 0, net: 0 },
        ],
      },
      'en',
    );
    expect(doc.rows).toHaveLength(2);
    expect(doc.totals).toEqual(['Total', 2, 800, 50, 90, 660]);
    expect(doc.filename).toBe('monthly-report-2026-12');
  });
});
