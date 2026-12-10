import { isMoneyOutCategory, MONEY_OUT_CATEGORIES, reasonFor } from './money-out.rules';

describe('money out rules (card 14.3)', () => {
  it('lists the reasons ziad gave, and no doctor paycheck', () => {
    expect(MONEY_OUT_CATEGORIES).toEqual([
      'clinic_essentials',
      'utilities',
      'rent',
      'staff_salary_or_advance',
      'medicine_supplies',
      'lab_supplies',
      'equipment_repair',
      'refund_to_patient',
      'patient_settlement',
      'taxes_insurance_licences',
      'other',
    ]);
    expect(isMoneyOutCategory('doctor_paycheck')).toBe(false);
    expect(isMoneyOutCategory('patient_settlement')).toBe(true);
    expect(isMoneyOutCategory('rent')).toBe(true);
  });

  it('refuses "other" without a written reason, including a blank one', () => {
    expect(() => reasonFor('other', undefined)).toThrow('written reason');
    expect(() => reasonFor('other', '   ')).toThrow('written reason');
    expect(reasonFor('other', '  broken sink  ')).toBe('broken sink');
  });

  it('keeps an optional reason, and stores an empty one as null', () => {
    expect(reasonFor('rent', undefined)).toBeNull();
    expect(reasonFor('rent', '  ')).toBeNull();
    expect(reasonFor('utilities', ' May bill ')).toBe('May bill');
  });
});
