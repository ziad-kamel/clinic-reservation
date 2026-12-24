/**
 * What an offer is for (D-231). appointment: a doctor visit (percent off). general: an offer with no specialization,
 * such as medicine, which has a price instead (card 3). Only a doctor visit offer can be booked from the site (D-232).
 */
export type OfferTargetType = 'appointment' | 'general' | 'lab_test' | 'medicine';

export function isBookableOffer(targetType: OfferTargetType): boolean {
  return targetType === 'appointment';
}
