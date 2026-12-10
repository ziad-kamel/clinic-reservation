import { centsToMoney, feeToCents } from '../paychecks/paychecks.rules';

/**
 * Cash position for one clinic day (card 14.4, D-261). Pure functions: no database, no clock.
 * Money in: patient payments and lab payments as paid, plus other income typed in.
 * Money out: the change handed back on those payments, plus every money out entry (paychecks and expenses).
 * Net is money in minus money out. Amounts are kept in piastres and shown with two places.
 */

export interface CashPaymentRow {
  amountPaid: string;
  changeGiven: string;
}

export interface CashEntryRow {
  direction: 'in' | 'out';
  category: string;
  amount: string;
}

export interface CashPosition {
  moneyIn: { patients: string; labs: string; otherIncome: string; total: string };
  moneyOut: { change: string; byCategory: Record<string, string>; total: string };
  net: string;
}

export function cashPosition(
  payments: readonly CashPaymentRow[],
  labPayments: readonly CashPaymentRow[],
  entries: readonly CashEntryRow[],
): CashPosition {
  const sum = (values: readonly string[]) =>
    values.reduce((cents, value) => cents + feeToCents(value), 0);

  const patientsCents = sum(payments.map((p) => p.amountPaid));
  const labsCents = sum(labPayments.map((p) => p.amountPaid));
  const changeCents = sum([...payments, ...labPayments].map((p) => p.changeGiven));

  let otherIncomeCents = 0;
  let expensesCents = 0;
  const byCategory: Record<string, number> = {};
  for (const entry of entries) {
    const cents = feeToCents(entry.amount);
    if (entry.direction === 'in') {
      otherIncomeCents += cents;
    } else {
      expensesCents += cents;
      byCategory[entry.category] = (byCategory[entry.category] ?? 0) + cents;
    }
  }

  const inCents = patientsCents + labsCents + otherIncomeCents;
  const outCents = changeCents + expensesCents;

  return {
    moneyIn: {
      patients: centsToMoney(patientsCents),
      labs: centsToMoney(labsCents),
      otherIncome: centsToMoney(otherIncomeCents),
      total: centsToMoney(inCents),
    },
    moneyOut: {
      change: centsToMoney(changeCents),
      byCategory: Object.fromEntries(
        Object.entries(byCategory).map(([key, cents]) => [key, centsToMoney(cents)]),
      ),
      total: centsToMoney(outCents),
    },
    net: centsToMoney(inCents - outCents),
  };
}
