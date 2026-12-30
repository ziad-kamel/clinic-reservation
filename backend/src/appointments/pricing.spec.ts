import { priceBreakdown } from './pricing';

describe('priceBreakdown with a fixed-price offer (card 3 follow-up)', () => {
  it('the offer price is the total, replacing the doctor price', () => {
    const price = priceBreakdown({ doctorPrice: 500, typeDiscountPercent: 10, offerFixedPrice: 150 });
    expect(price.finalPrice).toBe(150);
    expect(price.typeDiscountPercent).toBe(0);
    expect(price.offerDiscountAmount).toBe(350);
  });

  it('a fixed offer price above the doctor price still becomes the total (ziad, 24 Dec)', () => {
    const price = priceBreakdown({ doctorPrice: 30, typeDiscountPercent: 10, offerFixedPrice: 200 });
    expect(price.finalPrice).toBe(200);
    expect(price.doctorPrice).toBe(30);
  });

  it('a normal booking keeps the doctor price and the patient-type discount', () => {
    const price = priceBreakdown({ doctorPrice: 500, typeDiscountPercent: 10 });
    expect(price.finalPrice).toBe(450);
  });

  it('keeps a percent offer unchanged', () => {
    expect(priceBreakdown({ doctorPrice: 500, typeDiscountPercent: 10, offerDiscountPercent: 20 }).finalPrice).toBe(360);
  });
});

describe('priceBreakdown with a free consultation (D-378)', () => {
  it('a 0 fee gives a 0 price with no discount', () => {
    expect(priceBreakdown({ doctorPrice: 0, typeDiscountPercent: 0 })).toEqual({
      doctorPrice: 0,
      typeDiscountPercent: 0,
      offerDiscountPercent: 0,
      typeDiscountAmount: 0,
      offerDiscountAmount: 0,
      finalPrice: 0,
    });
  });

  it('a 0 fee stays 0 with a patient-type and a percent offer', () => {
    const price = priceBreakdown({ doctorPrice: 0, typeDiscountPercent: 10, offerDiscountPercent: 20 });
    expect(price.finalPrice).toBe(0);
    expect(price.typeDiscountAmount).toBe(0);
    expect(price.offerDiscountAmount).toBe(0);
  });
});
