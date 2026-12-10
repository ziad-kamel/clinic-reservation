import { totalsPerType } from './manager-money.rules';

describe('manager money out totals (card 14.6)', () => {
  it('is empty when there is no money out', () => {
    expect(totalsPerType([])).toEqual({ rows: [], total: '0.00' });
  });

  it('totals each type, lists doctor paychecks first, and sums all types', () => {
    const result = totalsPerType([
      { category: 'rent', amount: '500.00' },
      { category: 'doctor_paycheck', amount: '800.00' },
      { category: 'rent', amount: '0.10' },
      { category: 'utilities', amount: '120.50' },
    ]);
    expect(result.rows).toEqual([
      { category: 'doctor_paycheck', count: 1, total: '800.00' },
      { category: 'utilities', count: 1, total: '120.50' },
      { category: 'rent', count: 2, total: '500.10' },
    ]);
    expect(result.total).toBe('1420.60');
  });
});
