/**
 * Offer type rules (card 3). Pure functions, so the rules are unit tested without a database.
 * A type has a name (Arabic and English) and at most one specialization. A type with no specialization is a general
 * type (medicine now, radiology later): its offers carry a price instead of a discount, and never show Book now.
 * Book now shows on the patient site only for a doctor visit (specialization) type whose toggle is on.
 */

export const OFFER_TYPE_NAME_MAX = 80;

export interface OfferTypeInput {
  nameAr: string;
  nameEn: string;
  specialtyId: string | null;
  bookNow: boolean;
}

export type OfferTypeCheck = { ok: true; value: OfferTypeInput } | { ok: false; reason: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Checks the marketer's form. Both names are required. The specialty is optional: empty makes a general type. */
export function checkOfferTypeInput(input: {
  nameAr?: unknown;
  nameEn?: unknown;
  specialtyId?: unknown;
  bookNow?: unknown;
}): OfferTypeCheck {
  const nameAr = typeof input.nameAr === 'string' ? input.nameAr.trim() : '';
  const nameEn = typeof input.nameEn === 'string' ? input.nameEn.trim() : '';
  if (!nameAr || !nameEn) {
    return { ok: false, reason: 'Write the name in Arabic and in English.' };
  }
  if (nameAr.length > OFFER_TYPE_NAME_MAX || nameEn.length > OFFER_TYPE_NAME_MAX) {
    return { ok: false, reason: `Names can be ${OFFER_TYPE_NAME_MAX} characters at most.` };
  }
  let specialtyId: string | null = null;
  if (typeof input.specialtyId === 'string' && input.specialtyId.trim() !== '') {
    if (!UUID.test(input.specialtyId.trim())) {
      return { ok: false, reason: 'Choose a specialty from the list.' };
    }
    specialtyId = input.specialtyId.trim();
  }
  return { ok: true, value: { nameAr, nameEn, specialtyId, bookNow: input.bookNow !== false } };
}

/** What an offer is for, from its type: a type with a specialization is a doctor visit, and one without is general. */
export function offerTargetFor(specialtyId: string | null): 'appointment' | 'general' {
  return specialtyId ? 'appointment' : 'general';
}

/**
 * Whether a patient sees Book now on an offer. Only a doctor visit offer whose type has the toggle on. An offer with
 * no type (made before offer types) keeps the old behaviour: doctor visit offers are bookable.
 */
export function offerBookNow(targetType: string, offerType: { bookNow: boolean } | null): boolean {
  if (targetType !== 'appointment') return false;
  if (!offerType) return true;
  return offerType.bookNow;
}
