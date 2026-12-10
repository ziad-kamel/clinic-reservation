/**
 * The lock a doctor paycheck gets when it is paid (card 14.7, D-265). Confirming a paycheck is its payment,
 * so the lock is set in the same insert. The database check requires the three fields to be set together.
 */
export function paidPaycheckLock(paidByUserId: string, now: Date) {
  return { isLocked: true, lockedAt: now, lockedByUserId: paidByUserId };
}
