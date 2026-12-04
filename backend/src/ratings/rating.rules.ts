/**
 * Rating rules (card 5.1, FR-P11, FR-P12, BR-7, D-228). A rating is 1 to 5 stars, given once for a completed visit,
 * or given once to a doctor without a visit.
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

/** What a rating is about: one visit, or one doctor with no visit (D-228). */
export type RatingTarget =
  { kind: 'visit'; appointmentId: string } | { kind: 'doctor'; doctorId: string };

/** The target named by the request, or null when it names neither or both. */
export function ratingTarget(input: {
  appointmentId?: string;
  doctorId?: string;
}): RatingTarget | null {
  if (input.appointmentId && !input.doctorId) {
    return { kind: 'visit', appointmentId: input.appointmentId };
  }
  if (input.doctorId && !input.appointmentId) {
    return { kind: 'doctor', doctorId: input.doctorId };
  }
  return null;
}
