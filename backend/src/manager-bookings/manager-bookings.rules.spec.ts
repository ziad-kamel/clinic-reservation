import { buildPatientBookingsReport, type DoctorRow } from './manager-bookings.rules';

const CARDIO = { id: 'sp-1', nameAr: 'قلب', nameEn: 'Cardiology' };
const DENTAL = { id: 'sp-2', nameAr: 'أسنان', nameEn: 'Dental' };

const doctors: DoctorRow[] = [
  { id: 'd-2', fullName: 'Dr. Sara', specialty: DENTAL },
  { id: 'd-1', fullName: 'Dr. Ali', specialty: CARDIO },
  { id: 'd-3', fullName: 'Dr. Nour', specialty: CARDIO },
  { id: 'd-4', fullName: 'Dr. Zed', specialty: null },
];

describe('buildPatientBookingsReport', () => {
  it('keeps active and cancelled apart per doctor', () => {
    const report = buildPatientBookingsReport(doctors, [
      { doctorId: 'd-1', status: 'pending', count: 2 },
      { doctorId: 'd-1', status: 'completed', count: 3 },
      { doctorId: 'd-1', status: 'cancelled', count: 1 },
    ]);
    const ali = report.doctors.find((d) => d.doctorId === 'd-1');
    expect(ali).toMatchObject({ active: 5, cancelled: 1 });
  });

  it('treats confirmed, completed and no_show as active', () => {
    const report = buildPatientBookingsReport(doctors, [
      { doctorId: 'd-2', status: 'confirmed', count: 1 },
      { doctorId: 'd-2', status: 'completed', count: 1 },
      { doctorId: 'd-2', status: 'no_show', count: 1 },
    ]);
    expect(report.doctors.find((d) => d.doctorId === 'd-2')).toMatchObject({ active: 3, cancelled: 0 });
  });

  it('lists doctors with no bookings as zero', () => {
    const report = buildPatientBookingsReport(doctors, []);
    expect(report.doctors).toHaveLength(4);
    expect(report.totals).toEqual({ active: 0, cancelled: 0 });
  });

  it('adds doctors up per specialization', () => {
    const report = buildPatientBookingsReport(doctors, [
      { doctorId: 'd-1', status: 'pending', count: 2 },
      { doctorId: 'd-3', status: 'cancelled', count: 4 },
      { doctorId: 'd-2', status: 'confirmed', count: 1 },
    ]);
    const cardio = report.specialties.find((s) => s.specialtyId === 'sp-1');
    expect(cardio).toMatchObject({ active: 2, cancelled: 4, specialtyNameEn: 'Cardiology' });
    expect(report.specialties.find((s) => s.specialtyId === 'sp-2')).toMatchObject({ active: 1, cancelled: 0 });
  });

  it('puts doctors with no specialization in one row, last', () => {
    const report = buildPatientBookingsReport(doctors, [{ doctorId: 'd-4', status: 'pending', count: 2 }]);
    const none = report.specialties[report.specialties.length - 1];
    expect(none).toMatchObject({ specialtyId: null, active: 2, cancelled: 0 });
    expect(report.specialties.map((s) => s.specialtyId)).toEqual(['sp-1', 'sp-2', null]);
  });

  it('totals every booking once', () => {
    const report = buildPatientBookingsReport(doctors, [
      { doctorId: 'd-1', status: 'pending', count: 2 },
      { doctorId: 'd-2', status: 'cancelled', count: 3 },
      { doctorId: 'd-4', status: 'no_show', count: 1 },
    ]);
    expect(report.totals).toEqual({ active: 3, cancelled: 3 });
    const specialtyActive = report.specialties.reduce((sum, s) => sum + s.active, 0);
    expect(specialtyActive).toBe(report.totals.active);
  });

  it('sorts doctors by name', () => {
    const report = buildPatientBookingsReport(doctors, []);
    expect(report.doctors.map((d) => d.doctorName)).toEqual(['Dr. Ali', 'Dr. Nour', 'Dr. Sara', 'Dr. Zed']);
  });
});
