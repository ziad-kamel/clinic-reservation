/**
 * The fixed formulas a calculated lab test can use (card 12.10). Lab staff pick one; they cannot write their own.
 * Each formula takes its inputs in a fixed order, and the number of inputs is fixed too.
 */
export const LAB_FORMULAS = {
  sum: { inputs: 2, labelEn: 'Sum (first + second)', labelAr: 'المجموع (الأول + الثاني)' },
  difference: {
    inputs: 2,
    labelEn: 'Difference (first − second)',
    labelAr: 'الفرق (الأول − الثاني)',
  },
  ratio: { inputs: 2, labelEn: 'Ratio (first ÷ second)', labelAr: 'النسبة (الأول ÷ الثاني)' },
  average: { inputs: 2, labelEn: 'Average (first and second)', labelAr: 'المتوسط (الأول والثاني)' },
  anion_gap: {
    inputs: 3,
    labelEn: 'Anion gap (sodium − (chloride + bicarbonate))',
    labelAr: 'فجوة الأنيون (الصوديوم − (الكلوريد + البيكربونات))',
  },
  ldl: {
    inputs: 3,
    labelEn: 'LDL (total − HDL − triglycerides ÷ 5)',
    labelAr: 'LDL (الكلي − HDL − الدهون الثلاثية ÷ 5)',
  },
} as const;

export type LabFormula = keyof typeof LAB_FORMULAS;
export const LAB_FORMULA_KEYS = Object.keys(LAB_FORMULAS) as LabFormula[];

export function isLabFormula(value: string | null | undefined): value is LabFormula {
  return (
    value !== null &&
    value !== undefined &&
    Object.prototype.hasOwnProperty.call(LAB_FORMULAS, value)
  );
}

/**
 * Works out a calculated value from the source values, in the formula's order. Two decimals, as text.
 * Returns null when a value is not a number, when there are too few values, or when a division has no denominator.
 */
export function calculateValue(formula: LabFormula, values: readonly string[]): string | null {
  if (values.length !== LAB_FORMULAS[formula].inputs) return null;
  if (values.some((value) => value.trim() === '')) return null;
  const numbers = values.map((value) => Number(value.trim().replace(',', '.')));
  if (numbers.some((n) => !Number.isFinite(n))) return null;
  const [a, b, c] = numbers;
  let result: number;
  switch (formula) {
    case 'sum':
      result = a + b;
      break;
    case 'difference':
      result = a - b;
      break;
    case 'ratio':
      if (b === 0) return null;
      result = a / b;
      break;
    case 'average':
      result = (a + b) / 2;
      break;
    case 'anion_gap':
      result = a - (b + c);
      break;
    case 'ldl':
      result = a - b - c / 5;
      break;
  }
  return (Math.round(result * 100) / 100).toFixed(2);
}
