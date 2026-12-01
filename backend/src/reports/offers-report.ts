import {
  sumMoney,
  visitMoney,
  type CompletedVisitSnapshot,
  type MoneyLine,
} from './financial-report';

/**
 * Offers report (card 7.3, FR-M7, D-54). Per offer: completed visits that used it and the offer discount given.
 * Visits with no offer are left out. A removed offer still shows, because its row is kept (D-189).
 */
export interface OfferVisit extends CompletedVisitSnapshot {
  offerId: string;
  offerTitleAr: string;
  offerTitleEn: string;
}

export interface OfferUsage {
  offerId: string;
  titleAr: string;
  titleEn: string;
  visits: number;
  gross: number;
  typeDiscount: number;
  offerDiscount: number;
  net: number;
}

export function offerUsage(visits: OfferVisit[]): OfferUsage[] {
  const groups = new Map<string, { titleAr: string; titleEn: string; lines: MoneyLine[] }>();
  for (const visit of visits) {
    const group = groups.get(visit.offerId) ?? {
      titleAr: visit.offerTitleAr,
      titleEn: visit.offerTitleEn,
      lines: [],
    };
    group.lines.push(visitMoney(visit));
    groups.set(visit.offerId, group);
  }
  return [...groups.entries()]
    .map(([offerId, group]) => {
      const totals = sumMoney(group.lines);
      return {
        offerId,
        titleAr: group.titleAr,
        titleEn: group.titleEn,
        visits: totals.visits,
        gross: totals.gross,
        typeDiscount: totals.typeDiscount,
        offerDiscount: totals.offerDiscount,
        net: totals.net,
      };
    })
    .sort((a, b) => b.offerDiscount - a.offerDiscount || a.titleEn.localeCompare(b.titleEn));
}
