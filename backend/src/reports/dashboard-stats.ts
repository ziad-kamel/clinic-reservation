/**
 * Pure figures for the manager dashboard (card 7.1, FR-M1 to FR-M3, BR-8).
 * Input is already filtered to completed visits in the chosen range.
 */
export interface VisitForStats {
  patientId: string;
  patientTypeId: string;
  patientTypeNameAr: string;
  patientTypeNameEn: string;
}

export interface SpecialtyForStats {
  id: string;
  nameAr: string;
  nameEn: string;
}

export interface DoctorForStats {
  doctorId: string;
  fullName: string;
  specialtyId: string | null;
  averageStars: number | null;
  ratingCount: number;
}

export interface PatientTypeStat {
  patientTypeId: string;
  nameAr: string;
  nameEn: string;
  visits: number;
  /** Share of all visits in the range, as a percentage with two decimals. */
  sharePercent: number;
}

export interface TopDoctorStat {
  specialtyId: string;
  nameAr: string;
  nameEn: string;
  doctor: { id: string; fullName: string; averageStars: number; ratingCount: number } | null;
}

export interface DashboardFigures {
  visits: number;
  patients: number;
  byPatientType: PatientTypeStat[];
  topDoctorsBySpecialty: TopDoctorStat[];
}

export function buildDashboardFigures(
  visits: VisitForStats[],
  specialties: SpecialtyForStats[],
  doctors: DoctorForStats[],
): DashboardFigures {
  return {
    visits: visits.length,
    patients: new Set(visits.map((v) => v.patientId)).size,
    byPatientType: patientTypeStats(visits),
    topDoctorsBySpecialty: topDoctorsBySpecialty(specialties, doctors),
  };
}

export function patientTypeStats(visits: VisitForStats[]): PatientTypeStat[] {
  const groups = new Map<string, { nameAr: string; nameEn: string; visits: number }>();
  for (const visit of visits) {
    const group = groups.get(visit.patientTypeId) ?? {
      nameAr: visit.patientTypeNameAr,
      nameEn: visit.patientTypeNameEn,
      visits: 0,
    };
    group.visits += 1;
    groups.set(visit.patientTypeId, group);
  }
  const total = visits.length;
  return [...groups.entries()]
    .map(([patientTypeId, group]) => ({
      patientTypeId,
      nameAr: group.nameAr,
      nameEn: group.nameEn,
      visits: group.visits,
      sharePercent: total === 0 ? 0 : Math.round((group.visits * 10_000) / total) / 100,
    }))
    .sort((a, b) => b.visits - a.visits || a.nameEn.localeCompare(b.nameEn));
}

/**
 * The best rated doctor in each specialty, by average stars with rating count as tie-break (BR-8).
 * A doctor with no ratings is not a top doctor, so a specialty without rated doctors shows null.
 */
export function topDoctorsBySpecialty(
  specialties: SpecialtyForStats[],
  doctors: DoctorForStats[],
): TopDoctorStat[] {
  return [...specialties]
    .sort((a, b) => a.nameEn.localeCompare(b.nameEn))
    .map((specialty) => {
      const best = doctors
        .filter(
          (d) => d.specialtyId === specialty.id && d.averageStars !== null && d.ratingCount > 0,
        )
        .sort(
          (a, b) =>
            (b.averageStars ?? 0) - (a.averageStars ?? 0) ||
            b.ratingCount - a.ratingCount ||
            a.fullName.localeCompare(b.fullName),
        )[0];
      return {
        specialtyId: specialty.id,
        nameAr: specialty.nameAr,
        nameEn: specialty.nameEn,
        doctor: best
          ? {
              id: best.doctorId,
              fullName: best.fullName,
              averageStars: best.averageStars ?? 0,
              ratingCount: best.ratingCount,
            }
          : null,
      };
    });
}
