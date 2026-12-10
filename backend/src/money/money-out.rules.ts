/**
 * Money out rules (card 14.3, D-260). Pure functions: no database, no clock.
 * A doctor paycheck is not typed in here: staff confirm the computed one (card 14.2), so the popup offers it
 * separately. Patient settlement is paying a patient the money left over for them (card 14.9, D-271).
 */

/** The money out categories staff can type in, in the order the popup shows them (D-256). */
export const MONEY_OUT_CATEGORIES = [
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
] as const;

export type MoneyOutCategory = (typeof MONEY_OUT_CATEGORIES)[number];

/** A reason is optional, but "other" needs one (D-256). Reasons are kept short. */
export const MAX_REASON_LENGTH = 500;

export function isMoneyOutCategory(value: string): value is MoneyOutCategory {
  return (MONEY_OUT_CATEGORIES as readonly string[]).includes(value);
}

/** The reason as it is stored: trimmed, or null when empty. Refused when "other" has no reason. */
export function reasonFor(category: MoneyOutCategory, reason: string | undefined): string | null {
  const trimmed = (reason ?? '').trim();
  if (category === 'other' && trimmed === '') {
    throw new Error('A written reason is required for other money out.');
  }
  return trimmed === '' ? null : trimmed;
}
