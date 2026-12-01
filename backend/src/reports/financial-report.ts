import { priceBreakdown } from '../appointments/pricing';

/**
 * Money for completed visits (card 7.2, FR-M4, BR-9, D-199). The figures come from the snapshots on the
 * appointment, so later price or offer changes do not move past revenue.
 */
export interface CompletedVisitSnapshot {
  priceSnapshot: number;
  typeDiscountPercent: number;
  offerDiscountPercent: number;
}

export interface MoneyLine {
  gross: number;
  typeDiscount: number;
  offerDiscount: number;
  net: number;
}

export interface MoneyTotals extends MoneyLine {
  visits: number;
}

const toCents = (amount: number) => Math.round(amount * 100);

/** Gross, patient-type discount, offer discount and net for one visit, worked with the price function (D-158). */
export function visitMoney(visit: CompletedVisitSnapshot): MoneyLine {
  const breakdown = priceBreakdown({
    doctorPrice: visit.priceSnapshot,
    typeDiscountPercent: visit.typeDiscountPercent,
    offerDiscountPercent: visit.offerDiscountPercent,
  });
  return {
    gross: breakdown.doctorPrice,
    typeDiscount: breakdown.typeDiscountAmount,
    offerDiscount: breakdown.offerDiscountAmount,
    net: breakdown.finalPrice,
  };
}

/** Adds lines in whole cents, so the totals never drift by a fraction of a piece. */
export function sumMoney(lines: MoneyLine[]): MoneyTotals {
  const cents = { gross: 0, typeDiscount: 0, offerDiscount: 0, net: 0 };
  for (const line of lines) {
    cents.gross += toCents(line.gross);
    cents.typeDiscount += toCents(line.typeDiscount);
    cents.offerDiscount += toCents(line.offerDiscount);
    cents.net += toCents(line.net);
  }
  return {
    visits: lines.length,
    gross: cents.gross / 100,
    typeDiscount: cents.typeDiscount / 100,
    offerDiscount: cents.offerDiscount / 100,
    net: cents.net / 100,
  };
}
