/**
 * Rules for the doctor workspace (card 4.1, FR-D2, FR-D3).
 * A doctor sees a patient only when the patient has a booking with that doctor that was not cancelled.
 * The complaint is shown only on the doctor's own visits.
 */

/** Booking statuses that never give a doctor access to a patient or show on the day list. */
export const HIDDEN_FOR_DOCTOR_STATUSES = ['cancelled'] as const;

/** Where clause for "this patient has a visit with this doctor" (D-171). */
export function visitAccessWhere(clinicId: string, doctorId: string, patientId: string) {
  return {
    clinicId,
    doctorId,
    patientId,
    status: { notIn: [...HIDDEN_FOR_DOCTOR_STATUSES] },
  };
}

/** Where clause for the doctor's visits on one clinic-local day range. */
export function doctorDayWhere(clinicId: string, doctorId: string, range: { gte: Date; lt: Date }) {
  return {
    clinicId,
    doctorId,
    startsAt: range,
    status: { notIn: [...HIDDEN_FOR_DOCTOR_STATUSES] },
  };
}

export type DayRow = {
  id: string;
  startsAt: Date;
  endsAt: Date;
  status: string;
  kind: string;
  queueNumber: number | null;
  complaint: string;
  patient: { id: string; fullName: string };
  payment: { id: string } | null;
  rating: { id: string } | null;
};

/**
 * One visit on the doctor's day list. Price and phone are not part of the doctor's view. `paid` is a yes or no
 * only (D-225). `canComplete` and `canUndo` come from the service, which knows the clinic's today.
 */
export function toDayItem(row: DayRow, actions: { canComplete: boolean; canUndo: boolean }) {
  return {
    id: row.id,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    status: row.status,
    kind: row.kind === 'consultation' ? 'consultation' : 'appointment',
    queueNumber: row.queueNumber,
    complaint: row.complaint,
    paid: row.payment !== null,
    canComplete: actions.canComplete,
    canUndo: actions.canUndo,
    patient: { id: row.patient.id, name: row.patient.fullName },
  };
}

export type VisitRow = {
  id: string;
  startsAt: Date;
  status: string;
  complaint: string;
};

export function toVisitView(row: VisitRow) {
  return {
    id: row.id,
    startsAt: row.startsAt.toISOString(),
    status: row.status,
    complaint: row.complaint,
  };
}

export type HistoryRow = {
  id: string;
  version: number;
  createdAt: Date;
  allergies: string;
  chronicConditions: string;
  currentMedications: string;
  pastSurgeries: string;
  notes: string;
};

/** The patient's latest medical history version, or null when the patient never saved one. */
export function toHistoryView(row: HistoryRow | null) {
  if (!row) {
    return null;
  }
  return {
    id: row.id,
    version: row.version,
    savedAt: row.createdAt.toISOString(),
    content: {
      allergies: row.allergies,
      chronicConditions: row.chronicConditions,
      currentMedications: row.currentMedications,
      pastSurgeries: row.pastSurgeries,
      notes: row.notes,
    },
  };
}
