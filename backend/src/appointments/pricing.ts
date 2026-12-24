/**
 * The one place where a visit price is worked out (card 2.4, D-158).
 * price x (1 - type%) x (1 - offer%) - offer amount, applied one after the other, each step rounded to the cent.
 * Percentages are worked in basis points (hundredths of a percent) so that 33.33% is exact. A fixed offer amount is
 * taken off last and the price never goes below 0.
 */
export interface PriceInput {
  doctorPrice: number;
  typeDiscountPercent: number;
  offerDiscountPercent?: number;
  /** An amount offer: the fixed amount taken off after the percentages. */
  offerFixedAmount?: number;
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
  const afterPercent = Math.round((afterType * (10000 - toBasisPoints(offer))) / 10000);
  const fixed = Math.round((input.offerFixedAmount ?? 0) * 100);
  const afterOffer = Math.max(0, afterPercent - fixed);
  return {
    doctorPrice: base / 100,
    typeDiscountPercent: input.typeDiscountPercent,
    offerDiscountPercent: offer,
    typeDiscountAmount: (base - afterType) / 100,
    offerDiscountAmount: (afterType - afterOffer) / 100,
    finalPrice: afterOffer / 100,
  };
}
