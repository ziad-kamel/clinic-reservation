/**
 * Card 10.8 (D-207): one payment per visit, recorded before the visit starts. It must cover the full price,
 * no partial payments. Change is what the patient is given back.
 */

/** Why a payment can not be recorded now, or null when it can. */
export function paymentBlock(status: string, startsAt: Date, now: Date, alreadyPaid: boolean): string | null {
  if (status === 'cancelled' || status === 'no_show' || status === 'completed') {
    return 'This visit can no longer be paid.';
  }
  if (alreadyPaid) {
    return 'This visit is already paid.';
  }
  if (startsAt.getTime() <= now.getTime()) {
    return 'Payment is recorded before the visit starts.';
  }
  return null;
}

/** Works in piastres (cents) so the change is exact. */
export function changeFor(finalPrice: number, amountPaid: number): { covers: boolean; change: number } {
  const priceCents = Math.round(finalPrice * 100);
  const paidCents = Math.round(amountPaid * 100);
  return { covers: paidCents >= priceCents, change: (paidCents - priceCents) / 100 };
}
