/**
 * Figures for the staff home page (card 10.6, D-208), for one clinic-local day.
 * Money in is the sum of payments recorded that day. Money out is the change handed back (D-207).
 */
export interface PaymentForHome {
  amountPaid: number;
  changeGiven: number;
}

export interface StaffHomeFigures {
  patients: number;
  moneyIn: number;
  moneyOut: number;
}

/** Sums in cents so that rounding does not drift across many payments. */
export function staffHomeFigures(
  patientIds: readonly string[],
  payments: readonly PaymentForHome[],
): StaffHomeFigures {
  const cents = (value: number) => Math.round(value * 100);
  const moneyIn = payments.reduce((sum, p) => sum + cents(p.amountPaid), 0);
  const moneyOut = payments.reduce((sum, p) => sum + cents(p.changeGiven), 0);
  return {
    patients: new Set(patientIds).size,
    moneyIn: moneyIn / 100,
    moneyOut: moneyOut / 100,
  };
}
