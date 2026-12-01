import { dailyDocument, monthlyDocument, offersDocument } from './report-document';

describe('report documents', () => {
  it('draws the daily report from the same figures as the screen', () => {
    const doc = dailyDocument(
      {
        timeZone: 'Africa/Cairo',
        date: '2026-12-01',
        totals: { visits: 1, gross: 500, typeDiscount: 50, offerDiscount: 90, net: 360 },
        visits: [
          {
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
        ],
      },
      'en',
    );
    expect(doc.filename).toBe('daily-report-2026-12-01');
    expect(doc.rows).toEqual([['11:30', 'Sara', 'Dr. Ali', 'Summer', 500, 50, 90, 360]]);
    expect(doc.totals.slice(4)).toEqual([500, 50, 90, 360]);
    expect(doc.moneyColumns).toEqual([4, 5, 6, 7]);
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
