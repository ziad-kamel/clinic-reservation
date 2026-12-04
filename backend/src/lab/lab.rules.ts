import { priceBreakdown } from '../appointments/pricing';
import { pickBiggestOffer } from '../offers/offer.rules';

/** The most tests one booking can hold. Above this the desk books a second booking. */
export const LAB_BOOKING_MAX_TESTS = 20;

/** A lab offer running at the moment of booking (D-236). The same biggest-discount rule as visits (BR-15). */
export interface LabOffer {
  id: string;
  titleAr: string;
  titleEn: string;
  discountPercent: number;
  endsAt: Date;
}

export interface LabTestPrice {
  id: string;
  nameAr: string;
  nameEn: string;
  price: number;
}

/** One test's price in a booking, with the discounts that were applied (D-158 and D-194). */
export interface LabPriceLine {
  labTestId: string;
  nameAr: string;
  nameEn: string;
  priceSnapshot: number;
  typeDiscountPercent: number;
  offerId: string | null;
  offerDiscountPercent: number | null;
  finalPrice: number;
}

/** Keeps the first copy of each id, in the order they were given. */
export function uniqueTestIds(ids: readonly string[]): string[] {
  return [...new Set(ids)];
}

/** The biggest lab offer that runs now, or null when none does. */
export function biggestLabOffer(offers: readonly LabOffer[]): LabOffer | null {
  return pickBiggestOffer(offers);
}

/**
 * The price of one lab test for one patient: price x (1 - type%) x (1 - offer%), each step rounded to the cent.
 * The patient-type discount and the offer both apply to lab tests (D-194).
 */
export function priceLabTest(
  test: LabTestPrice,
  typeDiscountPercent: number,
  offer: LabOffer | null,
): LabPriceLine {
  const breakdown = priceBreakdown({
    doctorPrice: test.price,
    typeDiscountPercent,
    offerDiscountPercent: offer?.discountPercent,
  });
  return {
    labTestId: test.id,
    nameAr: test.nameAr,
    nameEn: test.nameEn,
    priceSnapshot: breakdown.doctorPrice,
    typeDiscountPercent,
    offerId: offer?.id ?? null,
    offerDiscountPercent: offer ? offer.discountPercent : null,
    finalPrice: breakdown.finalPrice,
  };
}

/** The booking total: the sum of the final prices, worked in cents so the total never drifts. */
export function labTotal(lines: readonly LabPriceLine[]): number {
  return lines.reduce((cents, line) => cents + Math.round(line.finalPrice * 100), 0) / 100;
}
