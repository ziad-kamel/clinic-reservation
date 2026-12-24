/**
 * Booking a general offer (card 3, 24 Dec). The patient gives a name and a phone (a signed-in patient's own are used).
 * Pure functions, so the rules are unit tested without a database.
 */
import { offerBookNow } from './offer-type.rules';

export const OFFER_BOOKING_NAME_MAX = 80;

export type OfferBookingInput = { fullName: string; phone: string };
export type OfferBookingCheck = { ok: true; value: OfferBookingInput } | { ok: false; reason: string };

/** Spaces, dashes and brackets are removed, so "+20 100 123 4567" is kept as "+201001234567". */
export function normalizePhone(raw: string): string {
  return raw.replace(/[\s\-()]/g, '');
}

/** The same phone rule as the patient login: optional +, then 7 to 15 digits. */
const PHONE = /^\+?[0-9]{7,15}$/;

export function checkOfferBookingInput(input: { fullName?: unknown; phone?: unknown }): OfferBookingCheck {
  const fullName = typeof input.fullName === 'string' ? input.fullName.trim() : '';
  const phone = typeof input.phone === 'string' ? normalizePhone(input.phone.trim()) : '';
  if (fullName.length < 2 || fullName.length > OFFER_BOOKING_NAME_MAX) {
    return { ok: false, reason: `Write the name, 2 to ${OFFER_BOOKING_NAME_MAX} characters.` };
  }
  if (!PHONE.test(phone)) {
    return { ok: false, reason: 'Write a valid phone number.' };
  }
  return { ok: true, value: { fullName, phone } };
}

/** An offer a patient can book now: a general offer, not removed, running at this moment, with Book now on. */
export function isOfferBookable(
  offer: {
    targetType: string;
    removedAt: Date | null;
    startsAt: Date;
    endsAt: Date;
    offerType: { bookNow: boolean } | null;
  },
  now: Date,
): boolean {
  return (
    offer.targetType === 'general' &&
    offer.removedAt === null &&
    offer.startsAt <= now &&
    offer.endsAt > now &&
    offerBookNow(offer.targetType, offer.offerType)
  );
}
