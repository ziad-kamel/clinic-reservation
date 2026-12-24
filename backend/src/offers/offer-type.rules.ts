/**
 * Offer type rules (card 3). Pure functions, so the rules are unit tested without a database.
 * An appointment type is one doctor specialty with a Book now toggle. A medicine type has its own names and a toggle,
 * but Book now never shows for it, because there is no medicine booking screen yet.
 */

export const OFFER_TYPE_KINDS = ['appointment', 'medicine'] as const;
export type OfferTypeKind = (typeof OFFER_TYPE_KINDS)[number];

export const OFFER_TYPE_NAME_MAX = 80;

export interface OfferTypeInput {
  kind: string;
  specialtyId: string | null;
  nameAr: string | null;
  nameEn: string | null;
  bookNow: boolean;
}

export type OfferTypeCheck =
  | { ok: true; value: OfferTypeInput }
  | { ok: false; reason: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isOfferTypeKind(value: unknown): value is OfferTypeKind {
  return typeof value === 'string' && (OFFER_TYPE_KINDS as readonly string[]).includes(value);
}

/** Checks the marketer's form. An appointment type needs a specialty; a medicine type needs both names. */
export function checkOfferTypeInput(input: {
  kind: unknown;
  specialtyId?: unknown;
  nameAr?: unknown;
  nameEn?: unknown;
  bookNow?: unknown;
}): OfferTypeCheck {
  if (!isOfferTypeKind(input.kind)) {
    return { ok: false, reason: 'Choose doctor visit or medicine.' };
  }
  if (input.kind === 'appointment') {
    if (typeof input.specialtyId !== 'string' || !UUID.test(input.specialtyId)) {
      return { ok: false, reason: 'Choose a specialty from the list.' };
    }
    return {
      ok: true,
      value: {
        kind: 'appointment',
        specialtyId: input.specialtyId,
        nameAr: null,
        nameEn: null,
        bookNow: input.bookNow !== false,
      },
    };
  }
  const nameAr = typeof input.nameAr === 'string' ? input.nameAr.trim() : '';
  const nameEn = typeof input.nameEn === 'string' ? input.nameEn.trim() : '';
  if (!nameAr || !nameEn) {
    return { ok: false, reason: 'Write the name in Arabic and in English.' };
  }
  if (nameAr.length > OFFER_TYPE_NAME_MAX || nameEn.length > OFFER_TYPE_NAME_MAX) {
    return { ok: false, reason: `Names can be ${OFFER_TYPE_NAME_MAX} characters at most.` };
  }
  return {
    ok: true,
    // The toggle is kept, but Book now stays hidden for medicine until there is a medicine booking (see offerBookNow).
    value: { kind: 'medicine', specialtyId: null, nameAr, nameEn, bookNow: input.bookNow !== false },
  };
}

/**
 * Whether a patient sees Book now on an offer. Only a doctor visit offer can be booked. An offer with no type
 * (every offer made before card 3) keeps the old behaviour: doctor visit offers are bookable.
 */
export function offerBookNow(
  targetType: string,
  offerType: { kind: string; bookNow: boolean } | null,
): boolean {
  if (targetType !== 'appointment') return false;
  if (!offerType) return true;
  return offerType.kind === 'appointment' && offerType.bookNow;
}

/** An offer's type must match what the offer is for: a doctor visit offer takes an appointment type, and so on. */
export function offerTypeMatches(
  targetType: string,
  offerType: { kind: string } | null,
): boolean {
  if (!offerType) return true;
  return offerType.kind === targetType;
}
