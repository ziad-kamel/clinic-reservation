import { staffHomeFigures } from './staff-home.rules';

describe('staffHomeFigures', () => {
  it('counts each patient once, however many visits they have today', () => {
    const figures = staffHomeFigures(['a', 'b', 'a'], []);
    expect(figures.patients).toBe(2);
  });

  it('sums money in and money out in cents', () => {
    const figures = staffHomeFigures(
      [],
      [
        { amountPaid: 360.1, changeGiven: 0 },
        { amountPaid: 200, changeGiven: 0.2 },
        { amountPaid: 500, changeGiven: 39.9 },
      ],
    );
    expect(figures.moneyIn).toBe(1060.1);
    expect(figures.moneyOut).toBe(40.1);
  });

  it('is zero for a quiet day', () => {
    expect(staffHomeFigures([], [])).toEqual({ patients: 0, moneyIn: 0, moneyOut: 0 });
  });
});
