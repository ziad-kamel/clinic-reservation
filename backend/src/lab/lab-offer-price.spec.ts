import { checkOfferInput, type OfferInput } from '../offers/offer.rules';
import { offerForTest, offerPriceFor, priceLabTest, type LabOffer } from './lab.rules';

const T1 = '11111111-1111-4111-8111-111111111111';
const T2 = '22222222-2222-4222-8222-222222222222';
const NOW = new Date('2026-12-25T10:00:00Z');
const END = new Date('2026-12-31T00:00:00Z');

const offer = (id: string, extra: Partial<LabOffer> = {}): LabOffer => ({
  id,
  titleAr: id,
  titleEn: id,
  discountPercent: 0,
  endsAt: END,
  ...extra,
});

const priceOffer = (id: string, testPrices: Record<string, number>): LabOffer =>
  offer(id, {
    allLabTests: false,
    labTestIds: Object.keys(testPrices),
    pricing: 'price',
    testPrices,
  });

const base: OfferInput = {
  titleAr: 'عرض',
  titleEn: 'Offer',
  descriptionAr: 'وصف',
  descriptionEn: 'Desc',
  discountPercent: null,
  discountAmount: null,
  amountOff: false,
  price: null,
  offerTypeId: null,
  startsAt: new Date('2026-12-26T00:00:00Z'),
  endsAt: END,
  targetType: 'lab_test',
  allLabTests: false,
  labTestIds: [T1, T2],
  labPricing: 'price',
  labTestPrices: [
    { labTestId: T1, price: 10 },
    { labTestId: T2, price: 40 },
  ],
};

describe('lab offer price per test (D-347 to D-350)', () => {
  it('accepts a bundle with a price for each test, no percent needed', () => {
    expect(checkOfferInput(base, NOW)).toEqual({ ok: true });
  });

  it('accepts a typed price above the normal price (ziad 25 Dec)', () => {
    const input = { ...base, labTestPrices: [{ labTestId: T1, price: 500 }] };
    expect(checkOfferInput(input, NOW)).toEqual({ ok: true });
  });

  it('refuses an offer with no tests priced', () => {
    expect(checkOfferInput({ ...base, labTestPrices: [] }, NOW)).toMatchObject({ ok: false });
  });

  it('refuses a price of zero, negative or with more than two decimals', () => {
    for (const price of [0, -5, 10.123, Number.NaN]) {
      const input = { ...base, labTestPrices: [{ labTestId: T1, price }] };
      expect(checkOfferInput(input, NOW)).toMatchObject({ ok: false });
    }
  });

  it('refuses the same test twice', () => {
    const input = {
      ...base,
      labTestPrices: [
        { labTestId: T1, price: 10 },
        { labTestId: T1, price: 20 },
      ],
    };
    expect(checkOfferInput(input, NOW)).toMatchObject({ ok: false });
  });

  it('still checks the percent of a percent lab offer as before', () => {
    const input = { ...base, labPricing: 'percent' as const, labTestPrices: undefined, discountPercent: null };
    expect(checkOfferInput(input, NOW)).toMatchObject({ ok: false });
    expect(checkOfferInput({ ...input, discountPercent: 20 }, NOW)).toEqual({ ok: true });
  });
});

describe('priceLabTest with a price offer', () => {
  const glucose = { id: T1, nameAr: 'سكر', nameEn: 'Glucose', price: 60 };
  const lipids = { id: T2, nameAr: 'دهون', nameEn: 'Lipids', price: 80 };
  const offers = [priceOffer('bundle', { [T1]: 10, [T2]: 40 })];

  it('uses the typed price, with no patient-type discount on top (D-349)', () => {
    const line = priceLabTest(glucose, 20, offerForTest(offers, { id: T1, price: 60 }));
    expect(line.finalPrice).toBe(10);
    expect(line.priceSnapshot).toBe(60);
    expect(line.typeDiscountPercent).toBe(0);
    expect(line.offerId).toBe('bundle');
    expect(line.offerDiscountPercent).toBeNull();
  });

  it('gives the bundle total from the typed prices (ziad example: 50)', () => {
    const total =
      priceLabTest(glucose, 0, offerForTest(offers, { id: T1, price: 60 })).finalPrice +
      priceLabTest(lipids, 0, offerForTest(offers, { id: T2, price: 80 })).finalPrice;
    expect(total).toBe(50);
  });

  it('keeps the normal price for a test the bundle does not cover', () => {
    const line = priceLabTest(
      { id: 'other', nameAr: 'x', nameEn: 'x', price: 30 },
      0,
      offerForTest(offers, { id: 'other', price: 30 }),
    );
    expect(line.finalPrice).toBe(30);
    expect(line.offerId).toBeNull();
  });
});

describe('overlap rule: the lower price for the test wins (D-350)', () => {
  it('a bundle price beats a smaller percent on the same test', () => {
    const offers = [
      offer('pct-10', { discountPercent: 10, allLabTests: true }),
      priceOffer('bundle', { [T1]: 10 }),
    ];
    expect(offerForTest(offers, { id: T1, price: 100 })?.id).toBe('bundle');
  });

  it('a percent beats a bundle price that is higher than the discounted price', () => {
    const offers = [
      offer('pct-50', { discountPercent: 50, allLabTests: true }),
      priceOffer('bundle', { [T1]: 80 }),
    ];
    expect(offerForTest(offers, { id: T1, price: 100 })?.id).toBe('pct-50');
  });

  it('offerPriceFor shows the typed price and no percent for a price offer', () => {
    const bundle = priceOffer('bundle', { [T1]: 10 });
    expect(offerPriceFor(bundle, T1, 60)).toEqual({ finalPrice: 10, offerDiscountPercent: null });
    expect(offerPriceFor(null, T1, 60)).toEqual({ finalPrice: 60, offerDiscountPercent: null });
  });
});
