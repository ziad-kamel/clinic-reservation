import { priceBreakdown } from '../appointments/pricing';
import { pickBiggestOffer } from '../offers/offer.rules';

/** The most tests one booking can hold. Above this the desk books a second booking. */
export const LAB_BOOKING_MAX_TESTS = 20;

/** The gender a lab booking records (card 12.3). Required at every lab booking. */
export const LAB_GENDERS = ['male', 'female'] as const;
/** Whether a test's value is high, normal or low (card 12.6 follow-up). */
export const LAB_RESULT_FLAGS = ['high', 'normal', 'low'] as const;
export type LabResultFlag = (typeof LAB_RESULT_FLAGS)[number];
export type LabGender = (typeof LAB_GENDERS)[number];

/** Page size of the lab booked-tests list (card 12.3). */
export const LAB_LIST_DEFAULT_PAGE_SIZE = 20;
export const LAB_LIST_MAX_PAGE_SIZE = 50;

/** The skip and take for one page of the list. Page 1 is the first page. */
export function pageRange(
  page: number | undefined,
  pageSize: number | undefined,
): { skip: number; take: number; page: number; pageSize: number } {
  const size = Math.min(
    Math.max(pageSize ?? LAB_LIST_DEFAULT_PAGE_SIZE, 1),
    LAB_LIST_MAX_PAGE_SIZE,
  );
  const current = Math.max(page ?? 1, 1);
  return { skip: (current - 1) * size, take: size, page: current, pageSize: size };
}

/** A lab offer running at the moment of booking (D-236). The same biggest-discount rule as visits (BR-15). */
export interface LabOffer {
  id: string;
  titleAr: string;
  titleEn: string;
  discountPercent: number;
  endsAt: Date;
  /** Covers every lab test, unless false (card 12.13). Missing means every lab test. */
  allLabTests?: boolean;
  /** The tests an offer covers when allLabTests is false (card 12.13). */
  labTestIds?: string[];
  /** 'percent' (the default): percent off each test. 'price': a typed price per test, one bundle (D-347). */
  pricing?: 'percent' | 'price';
  /** Price offers only: the typed price of each test the offer covers (D-347). */
  testPrices?: Record<string, number>;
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

function coversLabTest(offer: LabOffer, testId: string): boolean {
  return offer.allLabTests !== false || (offer.labTestIds ?? []).includes(testId);
}

/**
 * The price of one test under one offer, before any patient-type discount (D-347). A percent offer takes the percent
 * off the test price. A price offer uses the typed price for that test.
 */
export function offerFinalPrice(offer: LabOffer, testId: string, testPrice: number): number {
  if (offer.pricing === 'price') return offer.testPrices?.[testId] ?? testPrice;
  return Math.round(testPrice * (1 - offer.discountPercent / 100) * 100) / 100;
}

/**
 * The one offer that covers this lab test (card 12.13). The lowest price for the test wins (D-350). For percent offers
 * that is the biggest percent, as before; then the bigger percent, then the one that ends first.
 */
export function offerForTest(
  offers: readonly LabOffer[],
  test: { id: string; price: number },
): LabOffer | null {
  let best: LabOffer | null = null;
  let bestPrice = Infinity;
  for (const offer of offers) {
    if (!coversLabTest(offer, test.id)) continue;
    const price = offerFinalPrice(offer, test.id, test.price);
    const beats =
      best === null ||
      price < bestPrice ||
      (price === bestPrice &&
        (offer.discountPercent > best.discountPercent ||
          (offer.discountPercent === best.discountPercent && offer.endsAt < best.endsAt)));
    if (beats) {
      best = offer;
      bestPrice = price;
    }
  }
  return best;
}

/** The offer's effect on one test for the lists before a patient is chosen: the final price and the percent shown. */
export function offerPriceFor(
  offer: LabOffer | null,
  testId: string,
  testPrice: number,
): { finalPrice: number; offerDiscountPercent: number | null } {
  if (!offer) return { finalPrice: testPrice, offerDiscountPercent: null };
  if (offer.pricing === 'price') {
    return { finalPrice: offerFinalPrice(offer, testId, testPrice), offerDiscountPercent: null };
  }
  return { finalPrice: offerFinalPrice(offer, testId, testPrice), offerDiscountPercent: offer.discountPercent };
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
  // A price offer sets the test's price for the offer (D-347). The patient-type discount does not stack on it (D-349).
  const typed = offer?.pricing === 'price' ? offer.testPrices?.[test.id] : undefined;
  if (offer && typed !== undefined) {
    const fixed = priceBreakdown({
      doctorPrice: test.price,
      typeDiscountPercent: 0,
      offerFixedPrice: typed,
    });
    return {
      labTestId: test.id,
      nameAr: test.nameAr,
      nameEn: test.nameEn,
      priceSnapshot: fixed.doctorPrice,
      typeDiscountPercent: 0,
      offerId: offer.id,
      offerDiscountPercent: null,
      finalPrice: fixed.finalPrice,
    };
  }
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

export function pageCount(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize));
}

/** How the lab searches for a patient (card 12.4): by phone when the input is digits, otherwise by name. */
export type PatientSearch = { by: 'phone'; digits: string } | { by: 'name'; text: string };

export function patientSearch(input: string): PatientSearch | null {
  const text = input.trim();
  if (text.length < 2) return null;
  if (/^[\d\s+()-]+$/.test(text)) {
    let digits = text.replace(/\D/g, '');
    if (digits.startsWith('00')) digits = digits.slice(2);
    if (digits.startsWith('20')) digits = digits.slice(2);
    if (digits.startsWith('0')) digits = digits.slice(1);
    return digits.length >= 2 ? { by: 'phone', digits } : null;
  }
  return { by: 'name', text };
}
