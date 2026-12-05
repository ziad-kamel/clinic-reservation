import { calculateValue, isLabFormula, LAB_FORMULAS } from './lab-formulas';

describe('calculateValue (card 12.10)', () => {
  it('sum and average of two values', () => {
    expect(calculateValue('sum', ['2.5', '3.25'])).toBe('5.75');
    expect(calculateValue('average', ['10', '15'])).toBe('12.50');
  });

  it('difference is the first minus the second', () => {
    expect(calculateValue('difference', ['10', '4.5'])).toBe('5.50');
  });

  it('ratio is the first over the second, and refuses a zero denominator', () => {
    expect(calculateValue('ratio', ['9', '4'])).toBe('2.25');
    expect(calculateValue('ratio', ['9', '0'])).toBeNull();
  });

  it('anion gap is sodium minus chloride and bicarbonate', () => {
    expect(calculateValue('anion_gap', ['140', '104', '24'])).toBe('12.00');
  });

  it('LDL is total minus HDL minus triglycerides divided by five', () => {
    expect(calculateValue('ldl', ['200', '50', '150'])).toBe('120.00');
  });

  it('accepts a decimal comma, as lab staff often type it', () => {
    expect(calculateValue('sum', ['2,5', '1'])).toBe('3.50');
  });

  it('gives nothing when a value is blank, not a number, or missing', () => {
    expect(calculateValue('sum', ['2', ''])).toBeNull();
    expect(calculateValue('sum', ['2', 'high'])).toBeNull();
    expect(calculateValue('sum', ['2'])).toBeNull();
    expect(calculateValue('anion_gap', ['140', '104'])).toBeNull();
  });

  it('keeps the fixed number of inputs for each formula', () => {
    for (const [key, formula] of Object.entries(LAB_FORMULAS)) {
      const values = Array.from({ length: formula.inputs }, (_, i) => String(i + 1));
      expect(calculateValue(key as keyof typeof LAB_FORMULAS, values)).not.toBeNull();
    }
  });

  it('recognises only the fixed formula names', () => {
    expect(isLabFormula('ldl')).toBe(true);
    expect(isLabFormula('custom')).toBe(false);
    expect(isLabFormula(null)).toBe(false);
  });
});
