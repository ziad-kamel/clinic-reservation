/**
 * Doctor paycheck rules (card 14.2, D-259). Pure functions: no database, no clock.
 * A paycheck is the sum of the saved visit fees of one doctor's completed visits on one clinic day (D-258).
 * Money is worked in piastres (cents) so the total is exact.
 */

/** One completed visit, as the paycheck needs it. doctorFee is the saved visit fee (appointments.doctor_fee). */
export interface PaycheckVisit {
  doctorId: string;
  doctorUserId: string;
  doctorName: string;
  /** Decimal string such as "300.00", or null when no fee was saved. */
  doctorFee: string | null;
  /** Appointment or consultation (appointments.kind). */
  kind: 'appointment' | 'consultation';
}

export interface DoctorPaycheck {
  doctorId: string;
  doctorUserId: string;
  doctorName: string;
  /** Completed visits that have a saved fee, and so count toward the total. */
  visitCount: number;
  /** The visits above that were appointments, and those that were consultations (D-263). */
  appointmentCount: number;
  consultationCount: number;
  /** Completed visits with no saved fee. Expected to be zero (the database saves the fee on completion). */
  missingFeeCount: number;
  totalCents: number;
  /** The total as a decimal string with two places, such as "900.00". */
  total: string;
}

/** A decimal money string to piastres. "300.00" becomes 30000. */
export function feeToCents(fee: string): number {
  return Math.round(Number(fee) * 100);
}

/** Piastres to a decimal string with two places. 90000 becomes "900.00". */
export function centsToMoney(cents: number): string {
  return (cents / 100).toFixed(2);
}

/**
 * One paycheck per doctor, from the visits of one clinic day. Each doctor is paid the full saved fee of each
 * completed visit (offers and discounts do not change it, D-257). Doctors are listed by name.
 */
export function doctorPaychecks(visits: readonly PaycheckVisit[]): DoctorPaycheck[] {
  const byDoctor = new Map<string, { row: DoctorPaycheck; cents: number }>();

  for (const visit of visits) {
    let entry = byDoctor.get(visit.doctorId);
    if (!entry) {
      entry = {
        row: {
          doctorId: visit.doctorId,
          doctorUserId: visit.doctorUserId,
          doctorName: visit.doctorName,
          visitCount: 0,
          appointmentCount: 0,
          consultationCount: 0,
          missingFeeCount: 0,
          totalCents: 0,
          total: '0.00',
        },
        cents: 0,
      };
      byDoctor.set(visit.doctorId, entry);
    }
    if (visit.doctorFee === null) {
      entry.row.missingFeeCount += 1;
    } else {
      entry.row.visitCount += 1;
      if (visit.kind === 'consultation') {
        entry.row.consultationCount += 1;
      } else {
        entry.row.appointmentCount += 1;
      }
      entry.cents += feeToCents(visit.doctorFee);
    }
  }

  return [...byDoctor.values()]
    .map(({ row, cents }) => ({ ...row, totalCents: cents, total: centsToMoney(cents) }))
    .sort((a, b) => a.doctorName.localeCompare(b.doctorName));
}

/** Days a visit may roll forward before it is paid (D-266). A chain longer than this does not happen in practice. */
export const LATE_VISIT_LOOKBACK_DAYS = 7;

/** A YYYY-MM-DD day moved by a number of days (negative goes back). */
export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/**
 * The clinic day a completed visit is paid on (D-266). It is paid on the day it starts, unless that day's
 * paycheck was paid before the visit was completed. Then it rolls to the next day, and so on. A visit with no
 * completion time (completed before card 14.7's migration has no time) stays on its own day.
 */
export function payDayOf(
  startsOn: string,
  completedAt: Date | null,
  paidOn: (day: string) => Date | undefined,
): string {
  let day = startsOn;
  while (completedAt !== null) {
    const paid = paidOn(day);
    if (paid === undefined || completedAt <= paid) {
      break;
    }
    day = addDays(day, 1);
  }
  return day;
}
