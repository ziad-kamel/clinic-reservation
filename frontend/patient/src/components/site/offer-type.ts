/** What an offer is for (D-231). Only a doctor appointment offer can be booked from the site (D-232). */
export type OfferTargetType = 'appointment' | 'lab_test' | 'medicine';

export function isBookableOffer(targetType: OfferTargetType): boolean {
  return targetType === 'appointment';
}
