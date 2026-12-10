/**
 * Figures for the staff home page (card 10.6, D-208), for one clinic-local day.
 * The patient count is here. Money in and money out come from the cash position (D-270).
 */

/** Patients with a visit today, each counted once however many visits they have. */
export function patientsToday(patientIds: readonly string[]): number {
  return new Set(patientIds).size;
}
