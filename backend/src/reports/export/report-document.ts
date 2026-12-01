/**
 * One report as a plain table (card 7.4, FR-M6). The PDF and the Excel file are both drawn from this
 * document, so they always show the same figures as the screen (D-200).
 */
export type Lang = 'ar' | 'en';
export type Cell = string | number;

export interface ReportDocument {
  lang: Lang;
  title: string;
  /** Labelled facts shown above the table, such as the period. */
  meta: { label: string; value: string }[];
  columns: string[];
  rows: Cell[][];
  totals: Cell[];
  /** Number columns (0-based), formatted as money in Excel and right aligned in PDF. */
  moneyColumns: number[];
  filename: string;
}

type Labels = Record<string, string>;

const LABELS: Record<Lang, Labels> = {
  en: {
    period: 'Period',
    visits: 'Visits',
    time: 'Time',
    patient: 'Patient',
    doctor: 'Doctor',
    offer: 'Offer',
    day: 'Day',
    gross: 'Gross',
    typeDiscount: 'Type discount',
    offerDiscount: 'Offer discount',
    net: 'Net',
    total: 'Total',
    dailyTitle: 'Daily report',
    monthlyTitle: 'Monthly report',
    offersTitle: 'Offers report',
    offerName: 'Offer',
    none: '-',
  },
  ar: {
    period: 'الفترة',
    visits: 'الزيارات',
    time: 'الوقت',
    patient: 'المريض',
    doctor: 'الطبيب',
    offer: 'العرض',
    day: 'اليوم',
    gross: 'الإجمالي',
    typeDiscount: 'خصم نوع المريض',
    offerDiscount: 'خصم العرض',
    net: 'الصافي',
    total: 'الإجمالي العام',
    dailyTitle: 'التقرير اليومي',
    monthlyTitle: 'التقرير الشهري',
    offersTitle: 'تقرير العروض',
    offerName: 'العرض',
    none: '-',
  },
};

export interface DailyResult {
  timeZone: string;
  date: string;
  totals: {
    visits: number;
    gross: number;
    typeDiscount: number;
    offerDiscount: number;
    net: number;
  };
  visits: {
    startsAt: string;
    patientName: string;
    doctorName: string;
    offerTitleEn: string | null;
    offerTitleAr: string | null;
    gross: number;
    typeDiscount: number;
    offerDiscount: number;
    net: number;
  }[];
}

export interface MonthlyResult {
  month: string;
  totals: {
    visits: number;
    gross: number;
    typeDiscount: number;
    offerDiscount: number;
    net: number;
  };
  days: {
    date: string;
    visits: number;
    gross: number;
    typeDiscount: number;
    offerDiscount: number;
    net: number;
  }[];
}

export interface OffersResult {
  from: string;
  to: string;
  offers: {
    titleAr: string;
    titleEn: string;
    visits: number;
    gross: number;
    offerDiscount: number;
    net: number;
  }[];
}

const money = (value: number) => Number(value.toFixed(2));

export function dailyDocument(result: DailyResult, lang: Lang): ReportDocument {
  const l = LABELS[lang];
  const totals = result.totals;
  return {
    lang,
    title: l.dailyTitle,
    meta: [{ label: l.period, value: result.date }],
    columns: [
      l.time,
      l.patient,
      l.doctor,
      l.offer,
      l.gross,
      l.typeDiscount,
      l.offerDiscount,
      l.net,
    ],
    rows: result.visits.map((v) => [
      clockTime(v.startsAt, result.timeZone, lang),
      v.patientName,
      v.doctorName,
      (lang === 'ar' ? v.offerTitleAr : v.offerTitleEn) ?? l.none,
      money(v.gross),
      money(v.typeDiscount),
      money(v.offerDiscount),
      money(v.net),
    ]),
    totals: [
      `${l.total} (${totals.visits})`,
      '',
      '',
      '',
      money(totals.gross),
      money(totals.typeDiscount),
      money(totals.offerDiscount),
      money(totals.net),
    ],
    moneyColumns: [4, 5, 6, 7],
    filename: `daily-report-${result.date}`,
  };
}

export function monthlyDocument(result: MonthlyResult, lang: Lang): ReportDocument {
  const l = LABELS[lang];
  const totals = result.totals;
  return {
    lang,
    title: l.monthlyTitle,
    meta: [{ label: l.period, value: result.month }],
    columns: [l.day, l.visits, l.gross, l.typeDiscount, l.offerDiscount, l.net],
    rows: result.days.map((d) => [
      d.date,
      d.visits,
      money(d.gross),
      money(d.typeDiscount),
      money(d.offerDiscount),
      money(d.net),
    ]),
    totals: [
      l.total,
      totals.visits,
      money(totals.gross),
      money(totals.typeDiscount),
      money(totals.offerDiscount),
      money(totals.net),
    ],
    moneyColumns: [2, 3, 4, 5],
    filename: `monthly-report-${result.month}`,
  };
}

export function offersDocument(result: OffersResult, lang: Lang): ReportDocument {
  const l = LABELS[lang];
  const sum = (key: 'visits' | 'gross' | 'offerDiscount' | 'net') =>
    result.offers.reduce((acc, o) => acc + o[key], 0);
  return {
    lang,
    title: l.offersTitle,
    meta: [{ label: l.period, value: `${result.from} – ${result.to}` }],
    columns: [l.offerName, l.visits, l.gross, l.offerDiscount, l.net],
    rows: result.offers.map((o) => [
      lang === 'ar' ? o.titleAr : o.titleEn,
      o.visits,
      money(o.gross),
      money(o.offerDiscount),
      money(o.net),
    ]),
    totals: [
      l.total,
      sum('visits'),
      money(sum('gross')),
      money(sum('offerDiscount')),
      money(sum('net')),
    ],
    moneyColumns: [2, 3, 4],
    filename: `offers-report-${result.from}_${result.to}`,
  };
}

/** HH:MM in the clinic timezone. */
export function clockTime(iso: string, timeZone: string, lang: Lang): string {
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function labelsFor(lang: Lang): Labels {
  return LABELS[lang];
}
