import type { LabOffer } from '../lab/lab.rules';
import { labTestsOfOffer, type MainLabTest } from './lab-offer-tests';

const T1 = '11111111-1111-4111-8111-111111111111';
const T2 = '22222222-2222-4222-8222-222222222222';
const T3 = '33333333-3333-4333-8333-333333333333';
const END = new Date('2026-12-31T00:00:00Z');

const mainTests: MainLabTest[] = [
  { id: T1, nameAr: 'سكر', nameEn: 'CBC', price: 60 },
  { id: T2, nameAr: 'دهون', nameEn: 'EBC', price: 80 },
  { id: T3, nameAr: 'كالسيوم', nameEn: 'Calcium', price: 30 },
];

describe('labTestsOfOffer (D-353)', () => {
  it('lists the bundle tests with their typed prices, and no others', () => {
    const offers: LabOffer[] = [
      { id: 'bundle', titleAr: 'b', titleEn: 'b', discountPercent: 0, endsAt: END, allLabTests: false,
        labTestIds: [T1, T2], pricing: 'price', testPrices: { [T1]: 10, [T2]: 40 } },
    ];
    const out = labTestsOfOffer('bundle', offers, mainTests);
    expect(out.map((t) => [t.nameEn, t.finalPrice])).toEqual([['CBC', 10], ['EBC', 40]]);
    expect(out.reduce((sum, t) => sum + t.finalPrice, 0)).toBe(50);
  });

  it('lists a percent offer tests with the percent off', () => {
    const offers: LabOffer[] = [
      { id: 'pct', titleAr: 'p', titleEn: 'p', discountPercent: 50, endsAt: END, allLabTests: true },
    ];
    const out = labTestsOfOffer('pct', offers, mainTests);
    expect(out.map((t) => t.finalPrice)).toEqual([30, 40, 15]);
  });

  it('leaves out a test that another offer prices lower', () => {
    const offers: LabOffer[] = [
      { id: 'bundle', titleAr: 'b', titleEn: 'b', discountPercent: 0, endsAt: END, allLabTests: false,
        labTestIds: [T1, T2], pricing: 'price', testPrices: { [T1]: 10, [T2]: 40 } },
      { id: 'pct', titleAr: 'p', titleEn: 'p', discountPercent: 10, endsAt: END, allLabTests: true },
    ];
    expect(labTestsOfOffer('bundle', offers, mainTests).map((t) => t.id)).toEqual([T1, T2]);
    expect(labTestsOfOffer('pct', offers, mainTests).map((t) => t.id)).toEqual([T3]);
  });

  it('returns nothing for an offer that is not running', () => {
    expect(labTestsOfOffer('missing', [], mainTests)).toEqual([]);
  });
});
