/**
 * Rating rules (card 5.1, FR-P11, FR-P12, BR-7). A rating is 1 to 5 stars, given once, for a completed visit.
 */
export const MIN_STARS = 1;
export const MAX_STARS = 5;

/** Null when the visit may be rated now; otherwise the reason, in the words the patient sees. */
export function ratingBlock(status: string, alreadyRated: boolean): string | null {
  if (status !== 'completed') {
    return 'Only a completed visit can be rated.';
  }
  if (alreadyRated) {
    return 'This visit has already been rated.';
  }
  return null;
}
