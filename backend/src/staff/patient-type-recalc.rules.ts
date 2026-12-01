import { priceBreakdown } from '../appointments/pricing';

/**
 * When a patient's type changes, bookings that are still open get the new type discount (card 3.2, D-17).
 * Only pending and confirmed visits change. Completed, cancelled and missed visits keep the price they had.
 * The doctor's price snapshot is never touched, and an offer that was snapshotted stays with the booking.
 */
export const OPEN_STATUSES = ['pending', 'confirmed'] as const;

export interface BookingPriceFacts {
  status: string;
  priceSnapshot: number;
  offerDiscountPercent: number | null;
}

export interface RecalculatedPrice {
  typeDiscountPercent: number;
  finalPrice: number;
}

/** The new discount and final price for an open booking, or null when the booking must stay as it is. */
export function recalculateForNewType(
  booking: BookingPriceFacts,
  newTypeDiscountPercent: number,
): RecalculatedPrice | null {
  if (!(OPEN_STATUSES as readonly string[]).includes(booking.status)) {
    return null;
  }
  const price = priceBreakdown({
    doctorPrice: booking.priceSnapshot,
    typeDiscountPercent: newTypeDiscountPercent,
    offerDiscountPercent: booking.offerDiscountPercent ?? undefined,
  });
  return { typeDiscountPercent: newTypeDiscountPercent, finalPrice: price.finalPrice };
}
