import { centsToMoney, feeToCents } from '../paychecks/paychecks.rules';
import { MONEY_OUT_CATEGORIES } from './money-out.rules';

/**
 * Money out totals per type for the manager's money-out page (card 14.6). Pure functions.
 * Doctor paychecks come first, then the money out categories in the order the popup shows them (D-256).
 */

export const DOCTOR_PAYCHECK_TYPE = 'doctor_paycheck';

export interface OutEntryRow {
  category: string;
  amount: string;
}

export interface CategoryTotal {
  category: string;
  count: number;
  total: string;
}

/** The order the money-out page lists the types in. */
export const MONEY_OUT_TYPE_ORDER: readonly string[] = [
  DOCTOR_PAYCHECK_TYPE,
  ...MONEY_OUT_CATEGORIES,
];

export function totalsPerType(entries: readonly OutEntryRow[]): {
  rows: CategoryTotal[];
  total: string;
} {
  const byType = new Map<string, { count: number; cents: number }>();
  for (const entry of entries) {
    const current = byType.get(entry.category) ?? { count: 0, cents: 0 };
    current.count += 1;
    current.cents += feeToCents(entry.amount);
    byType.set(entry.category, current);
  }

  const known = MONEY_OUT_TYPE_ORDER.filter((type) => byType.has(type));
  const unknown = [...byType.keys()].filter((type) => !MONEY_OUT_TYPE_ORDER.includes(type)).sort();
  const rows = [...known, ...unknown].map((type) => {
    const current = byType.get(type) ?? { count: 0, cents: 0 };
    return { category: type, count: current.count, total: centsToMoney(current.cents) };
  });

  const totalCents = [...byType.values()].reduce((cents, value) => cents + value.cents, 0);
  return { rows, total: centsToMoney(totalCents) };
}
