/**
 * Card 10.8 (D-207, D-226): one payment per visit. It must cover the full price, no partial payments.
 * Change is what the patient is given back. Payment is taken before the start time, and after it only for a
 * confirmed visit on the clinic's same day (D-226).
 */

/** Why a payment can not be recorded now, or null when it can. `onToday` is true when now is the visit's clinic day. */
export function paymentBlock(
  status: string,
  startsAt: Date,
  now: Date,
  alreadyPaid: boolean,
  onToday: boolean,
): string | null {
  if (status === 'cancelled' || status === 'no_show' || status === 'completed') {
    return 'This visit can no longer be paid.';
  }
  if (alreadyPaid) {
    return 'This visit is already paid.';
  }
  if (startsAt.getTime() > now.getTime()) {
    return null;
  }
  if (status !== 'confirmed' || !onToday) {
    return 'After the start time, payment needs a confirmed visit on its day.';
  }
  return null;
}

/** Works in piastres (cents) so the change is exact. */
export function changeFor(
  finalPrice: number,
  amountPaid: number,
): { covers: boolean; change: number } {
  const priceCents = Math.round(finalPrice * 100);
  const paidCents = Math.round(amountPaid * 100);
  return { covers: paidCents >= priceCents, change: (paidCents - priceCents) / 100 };
}
