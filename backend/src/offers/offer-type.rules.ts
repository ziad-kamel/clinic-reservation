/**
 * Offer type rules (card 3). Pure functions, so the rules are unit tested without a database.
 * Every offer type has a name and info. A doctor visit type lists the specialties it covers and has a Book now
 * toggle. A medicine type has no specialties, and Book now never shows for it, because there is no medicine
 * booking screen yet.
 */

export const OFFER_TYPE_KINDS = ['appointment', 'medicine'] as const;
export type OfferTypeKind = (typeof OFFER_TYPE_KINDS)[number];

export const OFFER_TYPE_NAME_MAX = 80;
export const OFFER_TYPE_INFO_MAX = 500;

export interface OfferTypeInput {
  kind: OfferTypeKind;
  nameAr: string;
  nameEn: string;
  infoAr: string;
  infoEn: string;
  specialtyIds: string[];
  bookNow: boolean;
  askSpecialty: boolean;
}

export type OfferTypeCheck = { ok: true; value: OfferTypeInput } | { ok: false; reason: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isOfferTypeKind(value: unknown): value is OfferTypeKind {
  return typeof value === 'string' && (OFFER_TYPE_KINDS as readonly string[]).includes(value);
}

/** Checks the marketer's form. Names are required in both languages. A doctor visit type needs one specialty at least. */
export function checkOfferTypeInput(input: {
  kind: unknown;
  nameAr?: unknown;
  nameEn?: unknown;
  infoAr?: unknown;
  infoEn?: unknown;
  specialtyIds?: unknown;
  bookNow?: unknown;
  askSpecialty?: unknown;
}): OfferTypeCheck {
  if (!isOfferTypeKind(input.kind)) {
    return { ok: false, reason: 'Choose doctor visit or medicine.' };
  }
  const nameAr = typeof input.nameAr === 'string' ? input.nameAr.trim() : '';
  const nameEn = typeof input.nameEn === 'string' ? input.nameEn.trim() : '';
  if (!nameAr || !nameEn) {
    return { ok: false, reason: 'Write the name in Arabic and in English.' };
  }
  if (nameAr.length > OFFER_TYPE_NAME_MAX || nameEn.length > OFFER_TYPE_NAME_MAX) {
    return { ok: false, reason: `Names can be ${OFFER_TYPE_NAME_MAX} characters at most.` };
  }
  const infoAr = typeof input.infoAr === 'string' ? input.infoAr.trim() : '';
  const infoEn = typeof input.infoEn === 'string' ? input.infoEn.trim() : '';
  if (infoAr.length > OFFER_TYPE_INFO_MAX || infoEn.length > OFFER_TYPE_INFO_MAX) {
    return { ok: false, reason: `Info can be ${OFFER_TYPE_INFO_MAX} characters at most.` };
  }
  const base = { kind: input.kind, nameAr, nameEn, infoAr, infoEn, bookNow: input.bookNow !== false };
  if (input.kind === 'medicine') {
    return { ok: true, value: { ...base, specialtyIds: [], askSpecialty: false } };
  }
  const askSpecialty = input.askSpecialty === true;
  // When the specialty is picked on each offer, the type keeps no list of its own.
  if (askSpecialty) {
    return { ok: true, value: { ...base, specialtyIds: [], askSpecialty: true } };
  }
  const ids = Array.isArray(input.specialtyIds)
    ? [...new Set(input.specialtyIds.filter((id): id is string => typeof id === 'string'))]
    : [];
  if (ids.length === 0 || ids.some((id) => !UUID.test(id))) {
    return { ok: false, reason: 'Choose at least one specialty from the list, or turn on the specialty toggle.' };
  }
  return { ok: true, value: { ...base, specialtyIds: ids, askSpecialty: false } };
}

/** The specialties an offer names, when its type asks for them. At least one, all valid ids, no repeats. */
export function checkOfferSpecialties(ids: string[]): { ok: true; value: string[] } | { ok: false; reason: string } {
  const unique = [...new Set(ids)];
  if (unique.length === 0 || unique.some((id) => !UUID.test(id))) {
    return { ok: false, reason: 'Choose at least one specialty for this offer.' };
  }
  return { ok: true, value: unique };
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

/** An offer's type must match what the offer is for: a doctor visit offer takes a doctor visit type, and so on. */
export function offerTypeMatches(targetType: string, offerType: { kind: string } | null): boolean {
  if (!offerType) return true;
  return offerType.kind === targetType;
}
