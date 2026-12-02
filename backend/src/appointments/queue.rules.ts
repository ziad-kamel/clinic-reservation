/**
 * Queue numbers (D-206). Each visit gets the next number for its doctor on its clinic-local day,
 * in booking-time order, starting at 1 each day. The caller reads the numbers already taken for
 * that doctor and day, inside the same transaction that books the visit, so two bookings cannot
 * take the same number. The database also enforces it with a unique index.
 */
export function nextQueueNumber(taken: readonly number[]): number {
  let highest = 0;
  for (const n of taken) {
    if (Number.isInteger(n) && n > highest) {
      highest = n;
    }
  }
  return highest + 1;
}
