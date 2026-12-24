/**
 * The one place where a visit price is worked out (card 2.4, D-158).
 * price x (1 - type%) x (1 - offer%) - offer amount, applied one after the other, each step rounded to the cent.
 * Percentages are worked in basis points (hundredths of a percent) so that 33.33% is exact.
 * A fixed-price offer replaces the whole calculation: the visit costs the offer's price, and a normal booking keeps the
 * doctor price with the patient-type discount.
 */
export interface PriceInput {
  doctorPrice: number;
  typeDiscountPercent: number;
  offerDiscountPercent?: number;
  /** A fixed-price offer: the total for the visit. It replaces the doctor price and the patient-type discount. */
  offerFixedPrice?: number;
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
  const base = Math.round(input.doctorPrice * 100);
  if (input.offerFixedPrice !== undefined) {
    const price = Math.round(input.offerFixedPrice * 100);
    return {
      doctorPrice: base / 100,
      typeDiscountPercent: 0,
      offerDiscountPercent: 0,
      typeDiscountAmount: 0,
      offerDiscountAmount: (base - price) / 100,
      finalPrice: price / 100,
    };
  }
  const offer = input.offerDiscountPercent ?? 0;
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
