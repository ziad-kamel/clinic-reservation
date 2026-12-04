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

/** The kind of a completed visit (D-205). */
export type VisitKind = 'appointment' | 'consultation' | 'lab';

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

/** Turns the stored price snapshot of a visit or lab test into numbers (Decimal or number in, numbers out). */
export function snapshotOf(visit: {
  priceSnapshot: { toString(): string } | number;
  typeDiscountPercent: { toString(): string } | number;
  offerDiscountPercent: { toString(): string } | number | null;
}): CompletedVisitSnapshot {
  return {
    priceSnapshot: Number(visit.priceSnapshot),
    typeDiscountPercent: Number(visit.typeDiscountPercent),
    offerDiscountPercent: Number(visit.offerDiscountPercent ?? 0),
  };
}

/**
 * Money for one lab booking (card 12.5, D-242): each test is priced as a visit is (D-199), and the booking is the
 * sum of its tests. The net equals the booking's stored final price.
 */
export function labBookingMoney(items: readonly CompletedVisitSnapshot[]): MoneyLine {
  const totals = sumMoney(items.map((item) => visitMoney(item)));
  return {
    gross: totals.gross,
    typeDiscount: totals.typeDiscount,
    offerDiscount: totals.offerDiscount,
    net: totals.net,
  };
}

/** Totals per kind of visit (D-205): appointments and consultations, each in whole cents. */
export function totalsByKind<T extends MoneyLine & { kind: VisitKind }>(lines: readonly T[]) {
  return {
    appointment: sumMoney(lines.filter((line) => line.kind === 'appointment')),
    consultation: sumMoney(lines.filter((line) => line.kind === 'consultation')),
    lab: sumMoney(lines.filter((line) => line.kind === 'lab')),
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

export interface OrganizationTotals extends MoneyTotals {
  /** The organization name, or null for visits of patients without one. */
  organizationName: string | null;
}

/**
 * Totals per organization (D-220). A visit belongs to the organization its patient was registered under. Visits
 * without one form a group with a null name, which the report shows as "Without organization". Named groups come
 * first, A to Z. The unnamed group comes last.
 */
export function totalsByOrganization<T extends MoneyLine & { organizationName: string | null }>(
  lines: readonly T[],
): OrganizationTotals[] {
  const groups = new Map<string | null, T[]>();
  for (const line of lines) {
    const key = line.organizationName?.trim() || null;
    groups.set(key, [...(groups.get(key) ?? []), line]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => {
      if (a === b) return 0;
      if (a === null) return 1;
      if (b === null) return -1;
      return a.localeCompare(b);
    })
    .map(([organizationName, group]) => ({ organizationName, ...sumMoney(group) }));
}
