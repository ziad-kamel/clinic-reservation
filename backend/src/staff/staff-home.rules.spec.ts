import { patientsToday } from './staff-home.rules';

describe('patientsToday', () => {
  it('counts each patient once, however many visits they have today', () => {
    expect(patientsToday(['a', 'b', 'a'])).toBe(2);
  });

  it('is zero for a quiet day', () => {
    expect(patientsToday([])).toBe(0);
  });
});
