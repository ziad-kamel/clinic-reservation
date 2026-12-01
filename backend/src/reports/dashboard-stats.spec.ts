import { buildDashboardFigures, patientTypeStats, topDoctorsBySpecialty } from './dashboard-stats';

const standard = { patientTypeId: 'std', patientTypeNameAr: 'عادي', patientTypeNameEn: 'Standard' };
const student = { patientTypeId: 'stu', patientTypeNameAr: 'طالب', patientTypeNameEn: 'Student' };

describe('buildDashboardFigures', () => {
  it('counts visits and distinct patients', () => {
    const visits = [
      { patientId: 'p1', ...standard },
      { patientId: 'p1', ...standard },
      { patientId: 'p2', ...student },
    ];
    const figures = buildDashboardFigures(visits, [], []);
    expect(figures.visits).toBe(3);
    expect(figures.patients).toBe(2);
  });

  it('returns zeros for an empty range', () => {
    expect(buildDashboardFigures([], [], [])).toEqual({
      visits: 0,
      patients: 0,
      byPatientType: [],
      topDoctorsBySpecialty: [],
    });
  });
});

describe('patientTypeStats', () => {
  it('gives each type its visits and share, biggest first', () => {
    const visits = [
      { patientId: 'p1', ...standard },
      { patientId: 'p2', ...student },
      { patientId: 'p3', ...student },
    ];
    expect(patientTypeStats(visits)).toEqual([
      { patientTypeId: 'stu', nameAr: 'طالب', nameEn: 'Student', visits: 2, sharePercent: 66.67 },
      { patientTypeId: 'std', nameAr: 'عادي', nameEn: 'Standard', visits: 1, sharePercent: 33.33 },
    ]);
  });

  it('shares are zero when there are no visits', () => {
    expect(patientTypeStats([])).toEqual([]);
  });
});

describe('topDoctorsBySpecialty', () => {
  const specialties = [
    { id: 'cardio', nameAr: 'قلب', nameEn: 'Cardiology' },
    { id: 'derm', nameAr: 'جلدية', nameEn: 'Dermatology' },
  ];

  it('picks the best average, then the bigger rating count', () => {
    const doctors = [
      {
        doctorId: 'd1',
        fullName: 'Dr. A',
        specialtyId: 'cardio',
        averageStars: 4.5,
        ratingCount: 2,
      },
      {
        doctorId: 'd2',
        fullName: 'Dr. B',
        specialtyId: 'cardio',
        averageStars: 4.5,
        ratingCount: 9,
      },
      { doctorId: 'd3', fullName: 'Dr. C', specialtyId: 'cardio', averageStars: 5, ratingCount: 1 },
    ];
    const top = topDoctorsBySpecialty(specialties, doctors);
    expect(top[0].doctor).toEqual({ id: 'd3', fullName: 'Dr. C', averageStars: 5, ratingCount: 1 });
  });

  it('ignores doctors without ratings, and shows null when a specialty has none rated', () => {
    const doctors = [
      {
        doctorId: 'd1',
        fullName: 'Dr. A',
        specialtyId: 'cardio',
        averageStars: null,
        ratingCount: 0,
      },
    ];
    const top = topDoctorsBySpecialty(specialties, doctors);
    expect(top.find((s) => s.specialtyId === 'cardio')?.doctor).toBeNull();
    expect(top.find((s) => s.specialtyId === 'derm')?.doctor).toBeNull();
  });

  it('lists specialties by English name', () => {
    expect(topDoctorsBySpecialty(specialties, []).map((s) => s.nameEn)).toEqual([
      'Cardiology',
      'Dermatology',
    ]);
  });
});
