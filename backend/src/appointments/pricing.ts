/**
 * The one place where a visit price is worked out (card 2.4, D-158).
 * price x (1 - type%) x (1 - offer%), applied one after the other, each step rounded to the cent.
 * Percentages are worked in basis points (hundredths of a percent) so that 33.33% is exact.
 */
export interface PriceInput {
  doctorPrice: number;
  typeDiscountPercent: number;
  offerDiscountPercent?: number;
}

export interface PriceBreakdown {
  doctorPrice: number;
  typeDiscountPercent: number;
  offerDiscountPercent: number;
  typeDiscountAmount: number;
  offerDiscountAmount: number;
  finalPrice: number;
}

const toBasisPoints = (percent: number) => Math.round(percent * 100);

export function priceBreakdown(input: PriceInput): PriceBreakdown {
  const offer = input.offerDiscountPercent ?? 0;
  const base = Math.round(input.doctorPrice * 100);
  const afterType = Math.round((base * (10000 - toBasisPoints(input.typeDiscountPercent))) / 10000);
  const afterOffer = Math.round((afterType * (10000 - toBasisPoints(offer))) / 10000);
  return {
    doctorPrice: base / 100,
    typeDiscountPercent: input.typeDiscountPercent,
    offerDiscountPercent: offer,
    typeDiscountAmount: (base - afterType) / 100,
    offerDiscountAmount: (afterType - afterOffer) / 100,
    finalPrice: afterOffer / 100,
  };
}
