import { priceBreakdown } from './pricing';

describe('priceBreakdown with a fixed-amount offer (card 3 follow-up)', () => {
  it('takes the fixed amount off after the type discount', () => {
    // 500 x 0.90 = 450, then 450 - 100 = 350
    const price = priceBreakdown({ doctorPrice: 500, typeDiscountPercent: 10, offerFixedAmount: 100 });
    expect(price.finalPrice).toBe(350);
    expect(price.offerDiscountAmount).toBe(100);
  });

  it('never goes below 0', () => {
    expect(priceBreakdown({ doctorPrice: 80, typeDiscountPercent: 0, offerFixedAmount: 200 }).finalPrice).toBe(0);
  });

  it('keeps a percent offer unchanged when there is no amount', () => {
    expect(priceBreakdown({ doctorPrice: 500, typeDiscountPercent: 10, offerDiscountPercent: 20 }).finalPrice).toBe(360);
  });
});
