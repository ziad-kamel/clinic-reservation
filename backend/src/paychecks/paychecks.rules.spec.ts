import { centsToMoney, doctorPaychecks, feeToCents, type PaycheckVisit } from './paychecks.rules';

const ann: Omit<PaycheckVisit, 'doctorFee' | 'kind'> = {
  doctorId: 'd-ann',
  doctorUserId: 'u-ann',
  doctorName: 'Dr. Ann',
};
const bob: Omit<PaycheckVisit, 'doctorFee' | 'kind'> = {
  doctorId: 'd-bob',
  doctorUserId: 'u-bob',
  doctorName: 'Dr. Bob',
};

describe('doctor paycheck rules (card 14.2)', () => {
  it('converts decimal fees to piastres exactly', () => {
    expect(feeToCents('300.00')).toBe(30000);
    expect(feeToCents('100.10')).toBe(10010);
    expect(feeToCents('0.30')).toBe(30);
  });

  it('formats piastres with two places', () => {
    expect(centsToMoney(90000)).toBe('900.00');
    expect(centsToMoney(0)).toBe('0.00');
    expect(centsToMoney(10010)).toBe('100.10');
  });

  it('returns no paychecks when there are no completed visits', () => {
    expect(doctorPaychecks([])).toEqual([]);
  });

  it('sums the saved fee of each completed visit per doctor, at the full price', () => {
    const rows = doctorPaychecks([
      { ...ann, doctorFee: '300.00', kind: 'appointment' },
      { ...ann, doctorFee: '300.00', kind: 'consultation' },
      { ...bob, doctorFee: '250.50', kind: 'appointment' },
    ]);
    expect(rows).toEqual([
      {
        doctorId: 'd-ann',
        doctorUserId: 'u-ann',
        doctorName: 'Dr. Ann',
        visitCount: 2,
        appointmentCount: 1,
        consultationCount: 1,
        missingFeeCount: 0,
        totalCents: 60000,
        total: '600.00',
      },
      {
        doctorId: 'd-bob',
        doctorUserId: 'u-bob',
        doctorName: 'Dr. Bob',
        visitCount: 1,
        appointmentCount: 1,
        consultationCount: 0,
        missingFeeCount: 0,
        totalCents: 25050,
        total: '250.50',
      },
    ]);
  });

  it('keeps cents exact where floating point would drift', () => {
    const rows = doctorPaychecks([
      { ...ann, doctorFee: '0.10', kind: 'appointment' },
      { ...ann, doctorFee: '0.20', kind: 'appointment' },
      { ...ann, doctorFee: '0.30', kind: 'appointment' },
    ]);
    expect(rows[0].totalCents).toBe(60);
    expect(rows[0].total).toBe('0.60');
  });

  it('counts appointments and consultations apart', () => {
    const rows = doctorPaychecks([
      { ...ann, doctorFee: '300.00', kind: 'appointment' },
      { ...ann, doctorFee: '200.00', kind: 'consultation' },
      { ...ann, doctorFee: '200.00', kind: 'consultation' },
    ]);
    expect(rows[0]).toMatchObject({
      visitCount: 3,
      appointmentCount: 1,
      consultationCount: 2,
      total: '700.00',
    });
  });

  it('leaves a visit without a saved fee out of the total and counts it', () => {
    const rows = doctorPaychecks([
      { ...ann, doctorFee: '300.00', kind: 'appointment' },
      { ...ann, doctorFee: null, kind: 'appointment' },
    ]);
    expect(rows[0]).toMatchObject({
      visitCount: 1,
      missingFeeCount: 1,
      totalCents: 30000,
      total: '300.00',
    });
  });

  it('lists doctors by name', () => {
    const rows = doctorPaychecks([
      { ...bob, doctorFee: '100.00', kind: 'appointment' },
      { ...ann, doctorFee: '100.00', kind: 'appointment' },
    ]);
    expect(rows.map((row) => row.doctorName)).toEqual(['Dr. Ann', 'Dr. Bob']);
  });
});
