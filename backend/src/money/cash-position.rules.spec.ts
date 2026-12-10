import { cashPosition } from './cash-position.rules';

describe('cash position (card 14.4)', () => {
  it('is all zeros on a day with no money', () => {
    expect(cashPosition([], [], [])).toEqual({
      moneyIn: { patients: '0.00', labs: '0.00', otherIncome: '0.00', total: '0.00' },
      moneyOut: { change: '0.00', byCategory: {}, total: '0.00' },
      net: '0.00',
    });
  });

  it('adds patient and lab payments, and takes the change out', () => {
    const result = cashPosition(
      [{ amountPaid: '400.00', changeGiven: '25.50' }],
      [{ amountPaid: '150.00', changeGiven: '0.00' }],
      [],
    );
    expect(result.moneyIn).toEqual({
      patients: '400.00',
      labs: '150.00',
      otherIncome: '0.00',
      total: '550.00',
    });
    expect(result.moneyOut).toEqual({ change: '25.50', byCategory: {}, total: '25.50' });
    expect(result.net).toBe('524.50');
  });

  it('counts other income as money in and money out entries by category', () => {
    const result = cashPosition(
      [],
      [],
      [
        { direction: 'in', category: 'other_income', amount: '120.00' },
        { direction: 'out', category: 'rent', amount: '500.00' },
        { direction: 'out', category: 'rent', amount: '0.10' },
        { direction: 'out', category: 'doctor_paycheck', amount: '800.00' },
      ],
    );
    expect(result.moneyIn.otherIncome).toBe('120.00');
    expect(result.moneyIn.total).toBe('120.00');
    expect(result.moneyOut.byCategory).toEqual({ rent: '500.10', doctor_paycheck: '800.00' });
    expect(result.moneyOut.total).toBe('1300.10');
    expect(result.net).toBe('-1180.10');
  });

  it('keeps cents exact', () => {
    const result = cashPosition(
      [{ amountPaid: '0.10', changeGiven: '0.00' }],
      [{ amountPaid: '0.20', changeGiven: '0.00' }],
      [],
    );
    expect(result.moneyIn.total).toBe('0.30');
  });
});
