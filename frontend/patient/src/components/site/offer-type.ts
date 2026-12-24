/**
 * What an offer is for (D-231). appointment: a doctor visit (percent off). general: an offer with no specialization,
 * such as medicine, which has a price instead (card 3). Lab and medicine offers are not booked from the site yet
 * (D-232). A doctor visit books on the doctors page; a general offer books in a popup with a name and phone (card 3).
 */
export type OfferTargetType = 'appointment' | 'general' | 'lab_test' | 'medicine';

export function isBookableOffer(targetType: OfferTargetType): boolean {
  return targetType === 'appointment' || targetType === 'general';
}
