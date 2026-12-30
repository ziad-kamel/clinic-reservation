import { sumMoney, totalsByKind, totalsByOrganization, visitMoney } from './financial-report';

describe('visitMoney', () => {
  it('matches the worked example in the SRS: 500 EGP, 10% type, 20% offer', () => {
    expect(
      visitMoney({ priceSnapshot: 500, typeDiscountPercent: 10, offerDiscountPercent: 20 }),
    ).toEqual({
      gross: 500,
      typeDiscount: 50,
      offerDiscount: 90,
      net: 360,
    });
  });

  it('has no offer discount when there was no offer', () => {
    expect(
      visitMoney({ priceSnapshot: 200, typeDiscountPercent: 0, offerDiscountPercent: 0 }),
    ).toEqual({
      gross: 200,
      typeDiscount: 0,
      offerDiscount: 0,
      net: 200,
    });
  });

  it('rounds each step to the cent, the same way as the booking price', () => {
    // 100 x (1 - 33.33%) = 66.67; no offer.
    expect(
      visitMoney({ priceSnapshot: 100, typeDiscountPercent: 33.33, offerDiscountPercent: 0 }),
    ).toEqual({
      gross: 100,
      typeDiscount: 33.33,
      offerDiscount: 0,
      net: 66.67,
    });
  });
});

describe('sumMoney', () => {
  it('adds every line and counts the visits', () => {
    const lines = [
      visitMoney({ priceSnapshot: 500, typeDiscountPercent: 10, offerDiscountPercent: 20 }),
      visitMoney({ priceSnapshot: 300, typeDiscountPercent: 0, offerDiscountPercent: 0 }),
    ];
    expect(sumMoney(lines)).toEqual({
      visits: 2,
      gross: 800,
      typeDiscount: 50,
      offerDiscount: 90,
      net: 660,
    });
  });

  it('returns zeros when there are no visits', () => {
    expect(sumMoney([])).toEqual({
      visits: 0,
      gross: 0,
      typeDiscount: 0,
      offerDiscount: 0,
      net: 0,
    });
  });

  it('keeps gross = type + offer + net exact across many small amounts', () => {
    const lines = Array.from({ length: 50 }, () =>
      visitMoney({ priceSnapshot: 99.99, typeDiscountPercent: 12.5, offerDiscountPercent: 7.77 }),
    );
    const totals = sumMoney(lines);
    expect(
      Math.round((totals.gross - totals.typeDiscount - totals.offerDiscount - totals.net) * 100),
    ).toBe(0);
  });
});

describe('totals by kind (card 10.4, D-205)', () => {
  it('splits appointments and consultations, each in whole cents', async () => {
    const split = totalsByKind([
      { kind: 'appointment', gross: 500, typeDiscount: 50, offerDiscount: 90, net: 360 },
      { kind: 'consultation', gross: 200, typeDiscount: 20, offerDiscount: 0, net: 180 },
      { kind: 'consultation', gross: 0.1, typeDiscount: 0, offerDiscount: 0, net: 0.1 },
    ]);
    expect(split.appointment).toEqual({
      visits: 1,
      gross: 500,
      typeDiscount: 50,
      offerDiscount: 90,
      net: 360,
    });
    expect(split.consultation).toEqual({
      visits: 2,
      gross: 200.1,
      typeDiscount: 20,
      offerDiscount: 0,
      net: 180.1,
    });
  });
});

describe('totals per organization (card 11.9, D-220)', () => {
  const line = (organizationName: string | null, gross: number) => ({
    organizationName,
    gross,
    typeDiscount: 0,
    offerDiscount: 0,
    net: gross,
  });

  it('adds the visits of each company, A to Z, with visits without a company last', () => {
    const totals = totalsByOrganization([
      line('Zed Co', 100),
      line(null, 50),
      line('Acme', 200),
      line('Acme', 300.1),
    ]);
    expect(totals.map((t) => t.organizationName)).toEqual(['Acme', 'Zed Co', null]);
    expect(totals[0]).toMatchObject({ visits: 2, gross: 500.1, net: 500.1 });
    expect(totals[2]).toMatchObject({ visits: 1, gross: 50 });
  });

  it('treats a blank name as no organization', () => {
    const totals = totalsByOrganization([line('   ', 40), line(null, 60)]);
    expect(totals).toHaveLength(1);
    expect(totals[0]).toMatchObject({ organizationName: null, visits: 2, gross: 100 });
  });

  it('gives no groups when there are no visits', () => {
    expect(totalsByOrganization([])).toEqual([]);
  });
});

describe('visitMoney with a free consultation (D-378)', () => {
  it('a visit with a 0 fee has 0 gross, 0 discounts and 0 net', () => {
    expect(
      visitMoney({ priceSnapshot: 0, typeDiscountPercent: 10, offerDiscountPercent: 20 }),
    ).toEqual({ gross: 0, typeDiscount: 0, offerDiscount: 0, net: 0 });
  });
});
