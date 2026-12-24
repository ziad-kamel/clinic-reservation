/**
 * Manager patient booking counts (card 4, 24 Dec). Counts every doctor visit booking per doctor and per
 * specialization, with active and cancelled kept apart. All figures are all-time for now (the date range
 * filter is a later note on the card, not built).
 */

export const CANCELLED_STATUS = 'cancelled';

export type Counts = { active: number; cancelled: number };

/** One row of a groupBy over appointments: how many bookings a doctor has with one status. */
export type StatusCountRow = { doctorId: string; status: string; count: number };

export type DoctorRow = {
  id: string;
  fullName: string;
  specialty: { id: string; nameAr: string; nameEn: string } | null;
};

export type DoctorBookings = Counts & {
  doctorId: string;
  doctorName: string;
  specialtyId: string | null;
  specialtyNameAr: string | null;
  specialtyNameEn: string | null;
};

export type SpecialtyBookings = Counts & {
  specialtyId: string | null;
  specialtyNameAr: string | null;
  specialtyNameEn: string | null;
};

export type PatientBookingsReport = {
  totals: Counts;
  doctors: DoctorBookings[];
  specialties: SpecialtyBookings[];
};

/** A cancelled booking is cancelled; every other status (pending, confirmed, completed, no_show) is active. */
export function addToCounts(counts: Counts, status: string, count: number): void {
  if (status === CANCELLED_STATUS) {
    counts.cancelled += count;
  } else {
    counts.active += count;
  }
}

function emptyCounts(): Counts {
  return { active: 0, cancelled: 0 };
}

/**
 * Builds the report. Every doctor of the clinic is listed, even with no bookings (0 and 0). Specialization totals
 * add up the doctors' counts; a doctor with no specialization goes to one "none" row (specialtyId null).
 * Doctors are sorted by name, specialties by English name, with "none" last.
 */
export function buildPatientBookingsReport(
  doctors: DoctorRow[],
  rows: StatusCountRow[],
): PatientBookingsReport {
  const byDoctor = new Map<string, Counts>();
  for (const row of rows) {
    const counts = byDoctor.get(row.doctorId) ?? emptyCounts();
    addToCounts(counts, row.status, row.count);
    byDoctor.set(row.doctorId, counts);
  }

  const totals = emptyCounts();
  const specialtyMap = new Map<string, SpecialtyBookings>();

  const doctorRows: DoctorBookings[] = doctors.map((doctor) => {
    const counts = byDoctor.get(doctor.id) ?? emptyCounts();
    totals.active += counts.active;
    totals.cancelled += counts.cancelled;

    const key = doctor.specialty?.id ?? '';
    const specialty = specialtyMap.get(key) ?? {
      specialtyId: doctor.specialty?.id ?? null,
      specialtyNameAr: doctor.specialty?.nameAr ?? null,
      specialtyNameEn: doctor.specialty?.nameEn ?? null,
      active: 0,
      cancelled: 0,
    };
    specialty.active += counts.active;
    specialty.cancelled += counts.cancelled;
    specialtyMap.set(key, specialty);

    return {
      doctorId: doctor.id,
      doctorName: doctor.fullName,
      specialtyId: doctor.specialty?.id ?? null,
      specialtyNameAr: doctor.specialty?.nameAr ?? null,
      specialtyNameEn: doctor.specialty?.nameEn ?? null,
      ...counts,
    };
  });

  doctorRows.sort((a, b) => a.doctorName.localeCompare(b.doctorName));

  const specialties = [...specialtyMap.values()].sort((a, b) => {
    if (a.specialtyId === null) return 1;
    if (b.specialtyId === null) return -1;
    return (a.specialtyNameEn ?? '').localeCompare(b.specialtyNameEn ?? '');
  });

  return { totals, doctors: doctorRows, specialties };
}
