import { offerUsage, type OfferVisit } from './offers-report';

const summer: Omit<OfferVisit, 'priceSnapshot' | 'typeDiscountPercent'> = {
  offerId: 'summer',
  offerTitleAr: 'صيف',
  offerTitleEn: 'Summer',
  offerDiscountPercent: 20,
};
const dental: Omit<OfferVisit, 'priceSnapshot' | 'typeDiscountPercent'> = {
  offerId: 'dental',
  offerTitleAr: 'أسنان',
  offerTitleEn: 'Dental',
  offerDiscountPercent: 10,
};

describe('offerUsage', () => {
  it('counts visits and the offer discount per offer, biggest discount first', () => {
    const usage = offerUsage([
      { ...summer, priceSnapshot: 500, typeDiscountPercent: 10 },
      { ...summer, priceSnapshot: 300, typeDiscountPercent: 0 },
      { ...dental, priceSnapshot: 200, typeDiscountPercent: 0 },
    ]);
    expect(usage.map((u) => [u.titleEn, u.visits, u.offerDiscount])).toEqual([
      ['Summer', 2, 90 + 60],
      ['Dental', 1, 20],
    ]);
  });

  it('has no rows when no visit used an offer', () => {
    expect(offerUsage([])).toEqual([]);
  });
});
