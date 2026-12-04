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
  /** Subtotal rows after the totals, such as appointments and consultations (D-205). Same columns as the table. */
  subtotals?: { label: string; cells: Cell[] }[];
  /** Number columns (0-based), formatted as money in Excel and right aligned in PDF. */
  moneyColumns: number[];
  /** An optional second table under the first, such as the monthly list of patients with an organization. */
  listing?: { title: string; columns: string[]; rows: Cell[][]; moneyColumns: number[] };
  filename: string;
}

type Labels = Record<string, string>;

const LABELS: Record<Lang, Labels> = {
  en: {
    period: 'Period',
    visits: 'Visits',
    time: 'Time',
    patient: 'Patient',
    organization: 'Organization',
    withoutOrganization: 'Without organization',
    doctor: 'Doctor',
    offer: 'Offer',
    day: 'Day',
    kind: 'Type',
    appointment: 'Appointment',
    consultation: 'Consultation',
    lab: 'Lab',
    gross: 'Gross',
    typeDiscount: 'Type discount',
    offerDiscount: 'Offer discount',
    net: 'Net',
    total: 'Total',
    dailyTitle: 'Daily report',
    organizationVisitsTitle: 'Patients with an organization',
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
    organization: 'الجهة',
    withoutOrganization: 'بدون جهة',
    doctor: 'الطبيب',
    offer: 'العرض',
    day: 'اليوم',
    kind: 'النوع',
    appointment: 'موعد',
    consultation: 'استشارة',
    lab: 'المعمل',
    gross: 'الإجمالي',
    typeDiscount: 'خصم نوع المريض',
    offerDiscount: 'خصم العرض',
    net: 'الصافي',
    total: 'الإجمالي العام',
    dailyTitle: 'التقرير اليومي',
    organizationVisitsTitle: 'المرضى التابعون لجهة',
    monthlyTitle: 'التقرير الشهري',
    offersTitle: 'تقرير العروض',
    offerName: 'العرض',
    none: '-',
  },
};

type MoneyLine = { gross: number; typeDiscount: number; offerDiscount: number; net: number };

type MoneyResult = {
  visits: number;
  gross: number;
  typeDiscount: number;
  offerDiscount: number;
  net: number;
};

/** Money for one organization (D-220). A null name is a visit without an organization. */
export type OrganizationResult = MoneyResult & { organizationName: string | null };

export interface DailyResult {
  timeZone: string;
  date: string;
  totals: MoneyResult;
  byKind: { appointment: MoneyResult; consultation: MoneyResult; lab: MoneyResult };
  byOrganization: OrganizationResult[];
  visits: {
    kind: 'appointment' | 'consultation' | 'lab';
    startsAt: string;
    patientName: string;
    organizationName: string | null;
    doctorName: string;
    offerTitleEn: string | null;
    offerTitleAr: string | null;
    gross: number;
    typeDiscount: number;
    offerDiscount: number;
    net: number;
  }[];
}

/** One visit by a patient who belongs to an organization (Phase 11 follow-up). */
export interface OrganizationVisitResult extends MoneyLine {
  id: string;
  date: string;
  startsAt: string;
  patientName: string;
  organizationName: string;
  doctorName: string;
}

export interface MonthlyResult {
  timeZone: string;
  month: string;
  totals: MoneyResult;
  byKind: { appointment: MoneyResult; consultation: MoneyResult; lab: MoneyResult };
  byOrganization: OrganizationResult[];
  organizationVisits: OrganizationVisitResult[];
  days: ({
    date: string;
  } & MoneyResult)[];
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

/** Subtotal label for one organization, e.g. "Organization: Acme (3)" or "Without organization (2)". */
function organizationLabel(l: Labels, org: OrganizationResult): string {
  return org.organizationName
    ? `${l.organization}: ${org.organizationName} (${org.visits})`
    : `${l.withoutOrganization} (${org.visits})`;
}

export function dailyDocument(result: DailyResult, lang: Lang): ReportDocument {
  const l = LABELS[lang];
  const totals = result.totals;
  // Subtotal cells line up with the columns after the first (the label sits in the first column).
  const moneyTail = (part: MoneyResult) => [
    money(part.gross),
    money(part.typeDiscount),
    money(part.offerDiscount),
    money(part.net),
  ];
  return {
    lang,
    title: l.dailyTitle,
    meta: [{ label: l.period, value: result.date }],
    columns: [
      l.time,
      l.kind,
      l.patient,
      l.organization,
      l.doctor,
      l.offer,
      l.gross,
      l.typeDiscount,
      l.offerDiscount,
      l.net,
    ],
    rows: result.visits.map((v) => [
      clockTime(v.startsAt, result.timeZone, lang),
      l[v.kind],
      v.patientName,
      v.organizationName ?? l.none,
      v.doctorName,
      (lang === 'ar' ? v.offerTitleAr : v.offerTitleEn) ?? l.none,
      money(v.gross),
      money(v.typeDiscount),
      money(v.offerDiscount),
      money(v.net),
    ]),
    totals: [`${l.total} (${totals.visits})`, '', '', '', '', '', ...moneyTail(totals)],
    subtotals: [
      ...(['appointment', 'consultation', 'lab'] as const)
        .filter((kind) => kind !== 'lab' || (result.byKind.lab?.visits ?? 0) > 0)
        .map((kind) => {
          const part = result.byKind[kind];
          return {
            label: `${l[kind]} (${part.visits})`,
            cells: ['', '', '', '', '', ...moneyTail(part)],
          };
        }),
      ...result.byOrganization.map((org) => ({
        label: organizationLabel(l, org),
        cells: ['', '', '', '', '', ...moneyTail(org)],
      })),
    ],
    moneyColumns: [6, 7, 8, 9],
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
    subtotals: [
      ...(['appointment', 'consultation', 'lab'] as const)
        .filter((kind) => kind !== 'lab' || (result.byKind.lab?.visits ?? 0) > 0)
        .map((kind) => {
          const part = result.byKind[kind];
          return {
            label: `${l[kind]} (${part.visits})`,
            cells: [
              part.visits,
              money(part.gross),
              money(part.typeDiscount),
              money(part.offerDiscount),
              money(part.net),
            ],
          };
        }),
      ...result.byOrganization.map((org) => ({
        label: organizationLabel(l, org),
        cells: [
          org.visits,
          money(org.gross),
          money(org.typeDiscount),
          money(org.offerDiscount),
          money(org.net),
        ],
      })),
    ],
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
    listing: {
      title: l.organizationVisitsTitle,
      columns: [
        l.day,
        l.time,
        l.patient,
        l.organization,
        l.doctor,
        l.gross,
        l.typeDiscount,
        l.offerDiscount,
        l.net,
      ],
      rows: result.organizationVisits.map((v) => [
        v.date,
        clockTime(v.startsAt, result.timeZone, lang),
        v.patientName,
        v.organizationName,
        v.doctorName,
        money(v.gross),
        money(v.typeDiscount),
        money(v.offerDiscount),
        money(v.net),
      ]),
      moneyColumns: [5, 6, 7, 8],
    },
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
    hour12: true,
  }).format(new Date(iso));
}

export function labelsFor(lang: Lang): Labels {
  return LABELS[lang];
}
