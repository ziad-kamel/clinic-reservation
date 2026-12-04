'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { apiDownload, apiFetch, apiPrint, ApiError } from '@/lib/api';

// Financial reports (card 7.2, FR-M4, FR-M5). Completed visits only, with the stored snapshots (BR-9).
type Money = {
  visits: number;
  gross: number;
  typeDiscount: number;
  offerDiscount: number;
  net: number;
};
type DailyVisit = {
  kind: 'appointment' | 'consultation';
  id: string;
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
};
type ByKind = { appointment: Money; consultation: Money };
// Revenue per company (D-220). A null name is a visit without one, shown as "Without organization".
type ByOrganization = Money & { organizationName: string | null };
// Lab bookings paid in the period (card 12.5, D-242). Their money is in grandTotals with the visits.
type LabMoney = { totals: Money };
type DailyData = {
  timeZone: string;
  date: string;
  totals: Money;
  byKind: ByKind;
  byOrganization: ByOrganization[];
  visits: DailyVisit[];
  lab: LabMoney;
  grandTotals: Money;
};
type MonthlyDay = Money & { date: string };
// One visit by a patient who belongs to an organization (Phase 11 follow-up).
type OrganizationVisit = {
  id: string;
  date: string;
  startsAt: string;
  patientName: string;
  organizationName: string;
  doctorName: string;
  gross: number;
  typeDiscount: number;
  offerDiscount: number;
  net: number;
};
type MonthlyData = {
  timeZone: string;
  month: string;
  totals: Money;
  byKind: ByKind;
  byOrganization: ByOrganization[];
  organizationVisits: OrganizationVisit[];
  days: MonthlyDay[];
  lab: LabMoney;
  grandTotals: Money;
};

// The reports tabs shared by the statistics page and both financial pages.
export function ReportsTabs({ active }: { active: 'statistics' | 'daily' | 'monthly' | 'offers' }) {
  const t = useTranslations('reports.tabs');
  const tabs = [
    { key: 'statistics', href: '/reports' },
    { key: 'daily', href: '/reports/daily' },
    { key: 'monthly', href: '/reports/monthly' },
    { key: 'offers', href: '/reports/offers' },
  ] as const;
  return (
    <nav aria-label={t('label')} className="flex flex-wrap gap-2">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={active === tab.key ? 'page' : undefined}
          className={
            active === tab.key
              ? 'rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground'
              : 'rounded-md border px-3 py-1.5 text-sm hover:bg-muted'
          }
        >
          {t(tab.key)}
        </Link>
      ))}
    </nav>
  );
}

// Shared fetch with the same error wording on every financial page.
function useReport<T>(path: string | null) {
  const t = useTranslations('reports');
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    setLoading(true);
    apiFetch<T>(path)
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof ApiError && err.status === 400 ? t('errors.input') : t('errors.load'),
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [path, t]);

  return { data, error, loading };
}

function localDate(value: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

function localMonth(value: Date): string {
  return localDate(value).slice(0, 7);
}

export function DailyReportScreen() {
  const t = useTranslations('reports');
  const locale = useLocale();
  const [date, setDate] = useState(() => localDate(new Date()));
  const { data, error, loading } = useReport<DailyData>(`/manager/reports/daily?date=${date}`);
  const money = useMoneyFormat(locale);

  return (
    <section className="flex flex-col gap-6">
      <Header title={t('daily.title')} subtitle={t('daily.subtitle')} active="daily" />
      <form
        className="flex flex-wrap items-end gap-4 rounded-lg border bg-card p-4"
        onSubmit={(e) => e.preventDefault()}
      >
        <label className="flex flex-col gap-1 text-sm">
          {t('daily.date')}
          <input
            type="date"
            dir="ltr"
            value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            className="rounded-md border border-input bg-background px-3 py-2"
          />
        </label>
      </form>
      <ExportButtons type="daily" query={`date=${date}`} />
      <StatusLine error={error} loading={loading && !data} />
      {data ? (
        <div
          className={loading ? 'flex flex-col gap-6 opacity-60' : 'flex flex-col gap-6'}
          aria-busy={loading}
        >
          <MoneySummary totals={data.totals} money={money} />
          <LabSummary lab={data.lab.totals} grandTotals={data.grandTotals} money={money} />
          <KindSummary byKind={data.byKind} money={money} />
          <OrganizationSummary rows={data.byOrganization} money={money} />
          <div className="overflow-x-auto rounded-lg border bg-card">
            {data.visits.length === 0 ? (
              <p className="p-6 text-sm text-muted-foreground">{t('daily.empty')}</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-start">
                  <tr>
                    <th className="p-3 text-start font-medium">{t('daily.columns.time')}</th>
                    <th className="p-3 text-start font-medium">{t('kind.type')}</th>
                    <th className="p-3 text-start font-medium">{t('daily.columns.patient')}</th>
                    <th className="p-3 text-start font-medium">{t('daily.columns.organization')}</th>
                    <th className="p-3 text-start font-medium">{t('daily.columns.doctor')}</th>
                    <th className="p-3 text-end font-medium">{t('columns.gross')}</th>
                    <th className="p-3 text-end font-medium">{t('columns.typeDiscount')}</th>
                    <th className="p-3 text-end font-medium">{t('columns.offerDiscount')}</th>
                    <th className="p-3 text-end font-medium">{t('columns.net')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.visits.map((visit) => (
                    <tr key={visit.id} className="border-t">
                      <td className="p-3 tabular-nums">
                        {formatTime(visit.startsAt, data.timeZone, locale)}
                      </td>
                      <td className="p-3">{t(`kind.${visit.kind}`)}</td>
                      <td className="p-3">{visit.patientName}</td>
                      <td className="p-3">{visit.organizationName ?? '-'}</td>
                      <td className="p-3">{visit.doctorName}</td>
                      <td className="p-3 text-end tabular-nums">{money(visit.gross)}</td>
                      <td className="p-3 text-end tabular-nums">{money(visit.typeDiscount)}</td>
                      <td className="p-3 text-end tabular-nums">
                        {money(visit.offerDiscount)}
                        {visit.offerTitleEn || visit.offerTitleAr ? (
                          <span className="block text-xs text-muted-foreground">
                            {locale === 'ar' ? visit.offerTitleAr : visit.offerTitleEn}
                          </span>
                        ) : null}
                      </td>
                      <td className="p-3 text-end font-medium tabular-nums">{money(visit.net)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}

export function MonthlyReportScreen() {
  const t = useTranslations('reports');
  const locale = useLocale();
  const [month, setMonth] = useState(() => localMonth(new Date()));
  const { data, error, loading } = useReport<MonthlyData>(
    `/manager/reports/monthly?month=${month}`,
  );
  const money = useMoneyFormat(locale);

  return (
    <section className="flex flex-col gap-6">
      <Header title={t('monthly.title')} subtitle={t('monthly.subtitle')} active="monthly" />
      <form
        className="flex flex-wrap items-end gap-4 rounded-lg border bg-card p-4"
        onSubmit={(e) => e.preventDefault()}
      >
        <label className="flex flex-col gap-1 text-sm">
          {t('monthly.month')}
          <input
            type="month"
            dir="ltr"
            value={month}
            onChange={(e) => e.target.value && setMonth(e.target.value)}
            className="rounded-md border border-input bg-background px-3 py-2"
          />
        </label>
      </form>
      <ExportButtons type="monthly" query={`month=${month}`} />
      <StatusLine error={error} loading={loading && !data} />
      {data ? (
        <div
          className={loading ? 'flex flex-col gap-6 opacity-60' : 'flex flex-col gap-6'}
          aria-busy={loading}
        >
          <MoneySummary totals={data.totals} money={money} />
          <LabSummary lab={data.lab.totals} grandTotals={data.grandTotals} money={money} />
          <KindSummary byKind={data.byKind} money={money} />
          <OrganizationSummary rows={data.byOrganization} money={money} />
          <div className="overflow-x-auto rounded-lg border bg-card">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="p-3 text-start font-medium">{t('monthly.columns.day')}</th>
                  <th className="p-3 text-end font-medium">{t('columns.visits')}</th>
                  <th className="p-3 text-end font-medium">{t('columns.gross')}</th>
                  <th className="p-3 text-end font-medium">{t('columns.typeDiscount')}</th>
                  <th className="p-3 text-end font-medium">{t('columns.offerDiscount')}</th>
                  <th className="p-3 text-end font-medium">{t('columns.net')}</th>
                </tr>
              </thead>
              <tbody>
                {data.days.map((day) => (
                  <tr key={day.date} className="border-t">
                    <td className="p-3 tabular-nums">{formatDay(day.date, locale)}</td>
                    <td className="p-3 text-end tabular-nums">{day.visits}</td>
                    <td className="p-3 text-end tabular-nums">{money(day.gross)}</td>
                    <td className="p-3 text-end tabular-nums">{money(day.typeDiscount)}</td>
                    <td className="p-3 text-end tabular-nums">{money(day.offerDiscount)}</td>
                    <td className="p-3 text-end font-medium tabular-nums">{money(day.net)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <section aria-labelledby="org-visits" className="flex flex-col gap-3">
            <h2 id="org-visits" className="text-lg font-medium">
              {t('monthly.organizationVisits.title')}
            </h2>
            <div className="overflow-x-auto rounded-lg border bg-card">
              {data.organizationVisits.length === 0 ? (
                <p className="p-6 text-sm text-muted-foreground">
                  {t('monthly.organizationVisits.empty')}
                </p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="p-3 text-start font-medium">{t('monthly.columns.day')}</th>
                      <th className="p-3 text-start font-medium">{t('daily.columns.time')}</th>
                      <th className="p-3 text-start font-medium">{t('daily.columns.patient')}</th>
                      <th className="p-3 text-start font-medium">{t('daily.columns.organization')}</th>
                      <th className="p-3 text-start font-medium">{t('daily.columns.doctor')}</th>
                      <th className="p-3 text-end font-medium">{t('columns.gross')}</th>
                      <th className="p-3 text-end font-medium">{t('columns.typeDiscount')}</th>
                      <th className="p-3 text-end font-medium">{t('columns.offerDiscount')}</th>
                      <th className="p-3 text-end font-medium">{t('columns.net')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.organizationVisits.map((visit) => (
                      <tr key={visit.id} className="border-t">
                        <td className="p-3 tabular-nums">{formatDay(visit.date, locale)}</td>
                        <td className="p-3 tabular-nums">
                          {formatTime(visit.startsAt, data.timeZone, locale)}
                        </td>
                        <td className="p-3">{visit.patientName}</td>
                        <td className="p-3">{visit.organizationName}</td>
                        <td className="p-3">{visit.doctorName}</td>
                        <td className="p-3 text-end tabular-nums">{money(visit.gross)}</td>
                        <td className="p-3 text-end tabular-nums">{money(visit.typeDiscount)}</td>
                        <td className="p-3 text-end tabular-nums">{money(visit.offerDiscount)}</td>
                        <td className="p-3 text-end font-medium tabular-nums">{money(visit.net)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        </div>
      ) : null}
    </section>
  );
}

function Header({
  title,
  subtitle,
  active,
}: {
  title: string;
  subtitle: string;
  active: 'daily' | 'monthly' | 'offers';
}) {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="text-muted-foreground">{subtitle}</p>
      </div>
      <ReportsTabs active={active} />
    </div>
  );
}

function StatusLine({ error, loading }: { error: string | null; loading: boolean }) {
  const t = useTranslations('reports');
  if (error) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {error}
      </p>
    );
  }
  return loading ? <p className="text-sm text-muted-foreground">{t('loading')}</p> : null;
}

function MoneySummary({ totals, money }: { totals: Money; money: (value: number) => string }) {
  const t = useTranslations('reports');
  const items: { label: string; value: ReactNode }[] = [
    { label: t('columns.visits'), value: totals.visits },
    { label: t('columns.gross'), value: money(totals.gross) },
    { label: t('columns.typeDiscount'), value: money(totals.typeDiscount) },
    { label: t('columns.offerDiscount'), value: money(totals.offerDiscount) },
    { label: t('columns.net'), value: money(totals.net) },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-5">
      {items.map((item) => (
        <div key={item.label} className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">{item.label}</p>
          <p className="mt-1 text-xl font-semibold tabular-nums">{item.value}</p>
        </div>
      ))}
    </div>
  );
}

/** Lab bookings paid in the period, and the money with the visits (card 12.5, D-242). */
function LabSummary({
  lab,
  grandTotals,
  money,
}: {
  lab: Money;
  grandTotals: Money;
  money: (value: number) => string;
}) {
  const t = useTranslations('reports');
  const items: { label: string; value: ReactNode }[] = [
    { label: t('lab.paidBookings'), value: lab.visits },
    { label: t('lab.net'), value: money(lab.net) },
    { label: t('lab.grandNet'), value: money(grandTotals.net) },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {items.map((item) => (
        <div key={item.label} className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">{item.label}</p>
          <p className="mt-1 text-xl font-semibold tabular-nums">{item.value}</p>
        </div>
      ))}
    </div>
  );
}

/** Revenue per company (D-220): visits, money and net for each organization, and the visits without one last. */
function OrganizationSummary({ rows, money }: { rows: ByOrganization[]; money: (value: number) => string }) {
  const t = useTranslations('reports');
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="by-organization" className="flex flex-col gap-3">
      <h2 id="by-organization" className="text-lg font-medium">
        {t('byOrganization.title')}
      </h2>
      <div className="overflow-x-auto rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="p-3 text-start font-medium">{t('byOrganization.company')}</th>
              <th className="p-3 text-end font-medium">{t('columns.visits')}</th>
              <th className="p-3 text-end font-medium">{t('columns.gross')}</th>
              <th className="p-3 text-end font-medium">{t('columns.typeDiscount')}</th>
              <th className="p-3 text-end font-medium">{t('columns.offerDiscount')}</th>
              <th className="p-3 text-end font-medium">{t('columns.net')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.organizationName ?? 'none'} className="border-t">
                <td className="p-3">{row.organizationName ?? t('byOrganization.none')}</td>
                <td className="p-3 text-end tabular-nums">{row.visits}</td>
                <td className="p-3 text-end tabular-nums">{money(row.gross)}</td>
                <td className="p-3 text-end tabular-nums">{money(row.typeDiscount)}</td>
                <td className="p-3 text-end tabular-nums">{money(row.offerDiscount)}</td>
                <td className="p-3 text-end font-medium tabular-nums">{money(row.net)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** Appointments and consultations on their own lines (D-205). */
function KindSummary({ byKind, money }: { byKind: ByKind; money: (value: number) => string }) {
  const t = useTranslations('reports');
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {(['appointment', 'consultation'] as const).map((kind) => (
        <div key={kind} className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">
            {t(`kind.${kind}`)} · {t('columns.visits')}: {byKind[kind].visits}
          </p>
          <p className="mt-1 text-lg font-semibold tabular-nums">
            {t('columns.net')}: {money(byKind[kind].net)}
          </p>
        </div>
      ))}
    </div>
  );
}

function useMoneyFormat(locale: string) {
  const t = useTranslations('reports');
  const formatter = useMemo(
    () =>
      new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
    [locale],
  );
  return (value: number) => `${formatter.format(value)} ${t('currency')}`;
}

function formatTime(iso: string, timeZone: string, locale: string): string {
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
    timeZone,
    hour: '2-digit', hour12: true,
    minute: '2-digit',
  }).format(new Date(iso));
}

function formatDay(date: string, locale: string): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

// Offers report (card 7.3, FR-M7): per offer, the completed visits that used it and the discount given.
type OfferRow = {
  offerId: string;
  titleAr: string;
  titleEn: string;
  visits: number;
  gross: number;
  typeDiscount: number;
  offerDiscount: number;
  net: number;
};
type OffersData = { timeZone: string; from: string; to: string; offers: OfferRow[] };

export function OffersReportScreen() {
  const t = useTranslations('reports');
  const locale = useLocale();
  const money = useMoneyFormat(locale);
  const [range, setRange] = useState(() => {
    const now = new Date();
    return { from: localDate(new Date(now.getFullYear(), now.getMonth(), 1)), to: localDate(now) };
  });
  const { data, error, loading } = useReport<OffersData>(
    `/manager/reports/offers?from=${range.from}&to=${range.to}`,
  );

  return (
    <section className="flex flex-col gap-6">
      <Header title={t('offers.title')} subtitle={t('offers.subtitle')} active="offers" />
      <form
        className="flex flex-wrap items-end gap-4 rounded-lg border bg-card p-4"
        onSubmit={(e) => e.preventDefault()}
      >
        <label className="flex flex-col gap-1 text-sm">
          {t('range.from')}
          <input
            type="date"
            dir="ltr"
            value={range.from}
            max={range.to}
            onChange={(e) => e.target.value && setRange((r) => ({ ...r, from: e.target.value }))}
            className="rounded-md border border-input bg-background px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t('range.to')}
          <input
            type="date"
            dir="ltr"
            value={range.to}
            min={range.from}
            onChange={(e) => e.target.value && setRange((r) => ({ ...r, to: e.target.value }))}
            className="rounded-md border border-input bg-background px-3 py-2"
          />
        </label>
      </form>
      <ExportButtons type="offers" query={`from=${range.from}&to=${range.to}`} />
      <StatusLine error={error} loading={loading && !data} />
      {data ? (
        <div className="overflow-x-auto rounded-lg border bg-card" aria-busy={loading}>
          {data.offers.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">{t('offers.empty')}</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="p-3 text-start font-medium">{t('offers.columns.offer')}</th>
                  <th className="p-3 text-end font-medium">{t('columns.visits')}</th>
                  <th className="p-3 text-end font-medium">{t('columns.gross')}</th>
                  <th className="p-3 text-end font-medium">{t('offers.columns.offerDiscount')}</th>
                  <th className="p-3 text-end font-medium">{t('columns.net')}</th>
                </tr>
              </thead>
              <tbody>
                {data.offers.map((offer) => (
                  <tr key={offer.offerId} className="border-t">
                    <td className="p-3">{locale === 'ar' ? offer.titleAr : offer.titleEn}</td>
                    <td className="p-3 text-end tabular-nums">{offer.visits}</td>
                    <td className="p-3 text-end tabular-nums">{money(offer.gross)}</td>
                    <td className="p-3 text-end font-medium tabular-nums">
                      {money(offer.offerDiscount)}
                    </td>
                    <td className="p-3 text-end tabular-nums">{money(offer.net)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : null}
    </section>
  );
}

// PDF and Excel exports of the report on screen (card 7.4, FR-M6). The file uses the same query as the screen.
export function ExportButtons({
  type,
  query,
}: {
  type: 'daily' | 'monthly' | 'offers';
  query: string;
}) {
  const t = useTranslations('reports.export');
  const locale = useLocale();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // PDF opens the print view, where the user chooses Save as PDF. Excel downloads the file (card 7.4, D-201).
  async function download(format: 'pdf' | 'xlsx') {
    setBusy(format);
    setError(null);
    try {
      if (format === 'pdf') {
        await apiPrint(`/manager/reports/${type}/export?format=html&lang=${locale}&${query}`);
      } else {
        await apiDownload(
          `/manager/reports/${type}/export?format=xlsx&lang=${locale}&${query}`,
          `${type}-report.xlsx`,
        );
      }
    } catch (err: unknown) {
      // The API's own message says why (for example, PDF printing is not set up on the server).
      setError(err instanceof ApiError && err.serverMessage ? err.serverMessage : t('error'));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => download('pdf')}
        disabled={busy !== null}
        className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted disabled:opacity-60"
      >
        {busy === 'pdf' ? t('working') : t('pdf')}
      </button>
      <button
        type="button"
        onClick={() => download('xlsx')}
        disabled={busy !== null}
        className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted disabled:opacity-60"
      >
        {busy === 'xlsx' ? t('working') : t('excel')}
      </button>
      {error ? (
        <span role="alert" className="text-sm text-destructive">
          {error}
        </span>
      ) : null}
    </div>
  );
}
