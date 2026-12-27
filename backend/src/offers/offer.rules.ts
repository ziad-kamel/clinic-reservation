/**
 * Offer rules (card 6.1, FR-O1, FR-O3 to FR-O5, D-186 to D-190). Pure functions, so the rules are unit tested
 * without a database. Times are instants; "now" is always passed in.
 */

export const OFFER_MIN_PERCENT = 1;
export const OFFER_MAX_PERCENT = 90;
export const OFFER_PRICE_MAX = 1000000;
export const OFFER_IMAGE_MAX_BYTES = 2 * 1024 * 1024;
export const OFFER_TITLE_MAX = 120;
export const OFFER_DESCRIPTION_MAX = 500;

/** What an offer is for (D-231, D-193). Existing offers are appointment offers (the column default). */
/**
 * appointment: a doctor visit offer (its type has a specialization). general: an offer with no specialization
 * (medicine now, radiology later), which has a price instead of a discount. medicine: an older offer from before
 * offer types, kept as it was.
 */
export const OFFER_TARGET_TYPES = ['appointment', 'lab_test', 'medicine', 'general'] as const;
export type OfferTargetType = (typeof OFFER_TARGET_TYPES)[number];
export const DEFAULT_OFFER_TARGET_TYPE: OfferTargetType = 'appointment';

export function isOfferTargetType(value: unknown): value is OfferTargetType {
  return typeof value === 'string' && (OFFER_TARGET_TYPES as readonly string[]).includes(value);
}

export type OfferStatus = 'upcoming' | 'active' | 'ended' | 'removed';

export interface OfferTimes {
  startsAt: Date;
  endsAt: Date;
  removedAt: Date | null;
}

/** Where an offer is in its life. A removed offer is removed whatever its dates say (FR-O5). */
export function offerStatus(offer: OfferTimes, now: Date): OfferStatus {
  if (offer.removedAt) return 'removed';
  if (now < offer.startsAt) return 'upcoming';
  if (now < offer.endsAt) return 'active';
  return 'ended';
}

/** Active means shown to patients and applied to bookings: starts_at <= now < ends_at and not removed (FR-O3). */
export function isOfferActive(offer: OfferTimes, now: Date): boolean {
  return offerStatus(offer, now) === 'active';
}

/** Edits are allowed only before the start, and never on a removed offer (FR-O5, D-186). */
export function canEditOffer(offer: OfferTimes, now: Date): boolean {
  return offerStatus(offer, now) === 'upcoming';
}

/**
 * A running offer (D-368): only its name, text, image and end date can change. Its money terms,
 * type, lab tests and start stay as they were, so bookings made under them are not disturbed.
 */
export function canEditRunningOffer(offer: OfferTimes, now: Date): boolean {
  return offerStatus(offer, now) === 'active';
}

/** Ending early is allowed only for an offer that is running now (FR-O5). */
export function canEndOffer(offer: OfferTimes, now: Date): boolean {
  return offerStatus(offer, now) === 'active';
}

/** Removal is allowed for any offer not yet removed (FR-O5). Its record stays for reports. */
export function canRemoveOffer(offer: OfferTimes): boolean {
  return offer.removedAt === null;
}

export interface OfferInput {
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  /** Doctor visit and lab offers. General offers have none. Empty for an amount offer. */
  discountPercent: number | null;
  /** Doctor visit offers of an amount type: the fixed amount off the price. Empty for other offers. */
  discountAmount: number | null;
  /** True when the offer type takes a fixed amount off instead of a percent (see discountAmount). */
  amountOff: boolean;
  /** General offers: the price. Other offers have none. */
  price: number | null;
  /** The offer type the marketer picked (card 3). Empty for lab offers and for offers made before offer types. */
  offerTypeId: string | null;
  startsAt: Date;
  endsAt: Date;
  targetType: OfferTargetType;
  /** Lab offers: every lab test, or only the tests in labTestIds (card 12.13). */
  allLabTests?: boolean;
  /** True: only signed-in patients can book the offer (26 Dec). Guests see it with a Log in to book button. */
  loggedInOnly?: boolean;
  labTestIds?: string[];
  /** Lab offers: a percent off each test, or a typed price per test (D-347). Missing means percent. */
  labPricing?: LabPricing;
  /** Lab offers with a typed price per test: the price of each test in the bundle (D-347). */
  labTestPrices?: LabTestPrice[];
}

/** How a lab offer prices its tests (D-347): a percent off each test, or a typed price per test as one bundle. */
export const LAB_PRICINGS = ['percent', 'price'] as const;
export type LabPricing = (typeof LAB_PRICINGS)[number];

export interface LabTestPrice {
  labTestId: string;
  price: number;
}

export function isLabPricing(value: unknown): value is LabPricing {
  return typeof value === 'string' && (LAB_PRICINGS as readonly string[]).includes(value);
}

/** The typed prices of a price-per-test lab offer. Ids must be unique; each price is checked like a general price. */
export const LAB_PRICE_NEEDS_TESTS = 'Choose the lab tests in this offer and type a price for each.';
export const LAB_PRICE_INVALID = `Each lab test price must be more than 0 and at most ${OFFER_PRICE_MAX}, with at most 2 decimals.`;
export const LAB_PRICE_DUPLICATE = 'Each lab test can be picked once in the offer.';

/** Checks the typed prices of a price-per-test lab offer (D-347). Returns the reason when one is not right. */
export function checkLabTestPrices(prices: readonly LabTestPrice[] | undefined): string | null {
  if (!prices || prices.length === 0) return LAB_PRICE_NEEDS_TESTS;
  const ids = new Set(prices.map((item) => item.labTestId));
  if (ids.size !== prices.length) return LAB_PRICE_DUPLICATE;
  if (!prices.every((item) => isPrice(item.price))) return LAB_PRICE_INVALID;
  return null;
}

export const LAB_OFFER_NEEDS_TESTS =
  'Choose the lab tests this offer covers, or choose all lab tests.';

/**
 * The lab tests a lab offer covers (card 12.13). Only a lab offer can name tests. It covers every lab test unless it
 * names some, and a repeated id is kept once.
 */
export function labTestScope(
  targetType: string,
  allLabTests: boolean | undefined,
  labTestIds: readonly string[] | undefined,
): { allLabTests: boolean; labTestIds: string[] } {
  if (targetType !== 'lab_test' || allLabTests !== false) {
    return { allLabTests: true, labTestIds: [] };
  }
  return { allLabTests: false, labTestIds: [...new Set(labTestIds ?? [])] };
}

export type OfferCheck = { ok: true } | { ok: false; reason: string };

/**
 * Checks what a marketer typed. The end must be in the future (an offer that already ended is pointless),
 * and must come after the start. A start in the past is allowed, so an offer can begin right away (D-187).
 */
export function checkOfferInput(input: OfferInput, now: Date): OfferCheck {
  if (!isText(input.titleAr, 2, OFFER_TITLE_MAX) || !isText(input.titleEn, 2, OFFER_TITLE_MAX)) {
    return {
      ok: false,
      reason: `Titles must be 2 to ${OFFER_TITLE_MAX} characters, in Arabic and English.`,
    };
  }
  if (
    !isText(input.descriptionAr, 1, OFFER_DESCRIPTION_MAX) ||
    !isText(input.descriptionEn, 1, OFFER_DESCRIPTION_MAX)
  ) {
    return {
      ok: false,
      reason: `Descriptions must be 1 to ${OFFER_DESCRIPTION_MAX} characters, in Arabic and English.`,
    };
  }
  if (!isOfferTargetType(input.targetType)) {
    return {
      ok: false,
      reason: 'Choose what the offer is for.',
    };
  }
  if (input.targetType === 'general') {
    if (!isPrice(input.price)) {
      return {
        ok: false,
        reason: `The price must be more than 0 and at most ${OFFER_PRICE_MAX}, with at most 2 decimals.`,
      };
    }
  } else if (input.targetType === 'lab_test' && input.labPricing === 'price') {
    const reason = checkLabTestPrices(input.labTestPrices);
    if (reason) return { ok: false, reason };
  } else if (input.amountOff) {
    if (!isPrice(input.discountAmount)) {
      return {
        ok: false,
        reason: `The amount off must be more than 0 and at most ${OFFER_PRICE_MAX}, with at most 2 decimals.`,
      };
    }
  } else if (input.discountPercent === null || !isPercent(input.discountPercent)) {
    return {
      ok: false,
      reason: `The discount must be between ${OFFER_MIN_PERCENT} and ${OFFER_MAX_PERCENT} percent, with at most 2 decimals.`,
    };
  }
  if (Number.isNaN(input.startsAt.getTime()) || Number.isNaN(input.endsAt.getTime())) {
    return { ok: false, reason: 'Choose a valid start and end.' };
  }
  if (input.endsAt <= input.startsAt) {
    return { ok: false, reason: 'The end must be after the start.' };
  }
  if (input.endsAt <= now) {
    return { ok: false, reason: 'The end must be in the future.' };
  }
  return { ok: true };
}

/** A percent with at most two decimals (the column is DECIMAL(5,2)), within the allowed range. */
export function isPercent(value: number): boolean {
  if (!Number.isFinite(value)) return false;
  if (value < OFFER_MIN_PERCENT || value > OFFER_MAX_PERCENT) return false;
  return Math.round(value * 100) === value * 100;
}

/** A price for a general offer: above 0, at most OFFER_PRICE_MAX, with at most two decimals. */
export function isPrice(value: number | null | undefined): value is number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return false;
  if (value <= 0 || value > OFFER_PRICE_MAX) return false;
  return Math.round(value * 100) === value * 100;
}

function isText(value: string, min: number, max: number): boolean {
  const length = value.trim().length;
  return length >= min && length <= max;
}

export type ImageCheck =
  { ok: true; extension: 'jpg' | 'png' | 'webp' } | { ok: false; reason: string };

/**
 * Offer images: JPEG, PNG or WebP up to 2 MB (D-71). The type comes from the file's leading bytes,
 * not from the name or the browser's label.
 */
export function checkOfferImage(bytes: Uint8Array): ImageCheck {
  if (bytes.length === 0) {
    return { ok: false, reason: 'The image is empty.' };
  }
  if (bytes.length > OFFER_IMAGE_MAX_BYTES) {
    return { ok: false, reason: 'The image is larger than 2 MB.' };
  }
  const starts = (signature: number[], offset = 0) =>
    signature.every((byte, i) => bytes[offset + i] === byte);
  if (starts([0xff, 0xd8, 0xff])) return { ok: true, extension: 'jpg' };
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    return { ok: true, extension: 'png' };
  // WebP: "RIFF", 4 size bytes, then "WEBP".
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8))
    return { ok: true, extension: 'webp' };
  return { ok: false, reason: 'Only JPEG, PNG and WebP images can be uploaded.' };
}

/** Where the image sits in the public bucket: clinic, then offer, so a file name never reveals anything. */
/**
 * The storage path of an offer image. A version makes each upload a new file: the store does not
 * overwrite (upsert is off), so replacing an image with the same name would fail (D-369).
 */
export function offerImagePath(clinicId: string, offerId: string, extension: string, version = Date.now()): string {
  return `${clinicId}/${offerId}-${version}.${extension}`;
}

/**
 * The offer a booking takes (BR-15): the biggest percentage wins, and when two are equal the one that ends first
 * is credited (the price is the same either way; this only decides which offer the reports count, D-68).
 * A percent offer always comes before a fixed-amount offer, and between amount offers the bigger amount wins.
 * The caller passes only offers that are active at the moment of booking (BR-16).
 */
export function pickBiggestOffer<
  T extends { discountPercent: number | null; discountAmount?: number | null; endsAt: Date },
>(offers: readonly T[]): T | null {
  let best: T | null = null;
  for (const offer of offers) {
    if (best === null || beatsOffer(offer, best)) {
      best = offer;
    }
  }
  return best;
}

function beatsOffer(
  offer: { discountPercent: number | null; discountAmount?: number | null; endsAt: Date },
  best: { discountPercent: number | null; discountAmount?: number | null; endsAt: Date },
): boolean {
  if (offer.discountPercent !== null && best.discountPercent !== null) {
    return (
      offer.discountPercent > best.discountPercent ||
      (offer.discountPercent === best.discountPercent && offer.endsAt < best.endsAt)
    );
  }
  if (offer.discountPercent !== null) return true;
  if (best.discountPercent !== null) return false;
  const amount = offer.discountAmount ?? 0;
  const bestAmount = best.discountAmount ?? 0;
  return amount > bestAmount || (amount === bestAmount && offer.endsAt < best.endsAt);
}
