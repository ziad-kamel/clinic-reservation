import { priceBreakdown } from './pricing';

describe('priceBreakdown with a fixed-price offer (card 3 follow-up)', () => {
  it('the offer price is the total, replacing the doctor price', () => {
    const price = priceBreakdown({ doctorPrice: 500, typeDiscountPercent: 10, offerFixedPrice: 150 });
    expect(price.finalPrice).toBe(150);
    expect(price.typeDiscountPercent).toBe(0);
    expect(price.offerDiscountAmount).toBe(350);
  });

  it('a normal booking keeps the doctor price and the patient-type discount', () => {
    const price = priceBreakdown({ doctorPrice: 500, typeDiscountPercent: 10 });
    expect(price.finalPrice).toBe(450);
  });

  it('keeps a percent offer unchanged', () => {
    expect(priceBreakdown({ doctorPrice: 500, typeDiscountPercent: 10, offerDiscountPercent: 20 }).finalPrice).toBe(360);
  });
});
