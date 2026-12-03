import { canTransition, type AppointmentStatus } from '../appointments/appointment-status';

/**
 * Staff actions on a booking (card 3.1, FR-S2 to FR-S4, BR-6, D-161).
 * They use the same state machine as the patient side, with two desk rules:
 * a visit can be confirmed before it starts, or after it starts on its own clinic day (D-227),
 * and a no-show only once it has started.
 */
export type StaffAction = 'confirm' | 'cancel' | 'no-show';

const TARGET: Record<StaffAction, AppointmentStatus> = {
  confirm: 'confirmed',
  cancel: 'cancelled',
  'no-show': 'no_show',
};

/**
 * Null when staff may apply the action now; otherwise the reason, in words the desk can read.
 * `onToday` is true when now falls on the visit's clinic day. A pending visit can be confirmed after its
 * start time only on that day (D-227).
 */
export function staffActionBlock(
  action: StaffAction,
  status: string,
  startsAt: Date,
  now: Date,
  onToday = false,
): string | null {
  if (!canTransition(status as AppointmentStatus, TARGET[action])) {
    return 'This appointment cannot be changed in that way.';
  }
  if (action === 'confirm' && startsAt.getTime() <= now.getTime() && !onToday) {
    return 'This visit has already started and is not on today, so it cannot be confirmed.';
  }
  if (action === 'no-show' && startsAt.getTime() > now.getTime()) {
    return 'A no-show can be marked only after the visit time has started.';
  }
  return null;
}

/** The status a staff action moves the booking to. */
export function targetStatusOf(action: StaffAction): AppointmentStatus {
  return TARGET[action];
}
