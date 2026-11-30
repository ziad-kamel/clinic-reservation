/**
 * The appointment state machine (card 2.5, BR-5, BR-6, D-160).
 * A patient may cancel a pending or confirmed visit up to 2 hours before it starts. Nothing else can be cancelled by the patient.
 */
export type AppointmentStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';

const TRANSITIONS: Record<AppointmentStatus, readonly AppointmentStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['completed', 'no_show', 'cancelled'],
  completed: [],
  cancelled: [],
  no_show: [],
};

export const PATIENT_CANCEL_LEAD_MS = 2 * 60 * 60 * 1000;

export function canTransition(from: AppointmentStatus, to: AppointmentStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

/** Null when the patient may cancel now; otherwise the reason, in the words the patient sees. */
export function patientCancelBlock(status: string, startsAt: Date, now: Date): string | null {
  if (!canTransition(status as AppointmentStatus, 'cancelled')) {
    return 'This appointment can no longer be cancelled.';
  }
  if (startsAt.getTime() - now.getTime() < PATIENT_CANCEL_LEAD_MS) {
    return 'Appointments can be cancelled up to 2 hours before the visit.';
  }
  return null;
}

/** The moment after which the patient can no longer cancel. */
export function cancelDeadline(startsAt: Date): Date {
  return new Date(startsAt.getTime() - PATIENT_CANCEL_LEAD_MS);
}
