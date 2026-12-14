'use client';

import { ReportSkeleton } from './loading-shapes';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { apiDownload, apiFetch, apiPrint, ApiError } from '@/lib/api';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Card } from '@/components/ui/card';
import { InfoTip } from '@/components/ui/info-tip';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { HIDE_1_1_FEATURES } from '@/lib/version';

// Financial reports (card 7.2, FR-M4, FR-M5). Completed visits only, with the stored snapshots (BR-9).
type Money = {
  visits: number;
  gross: number;
  typeDiscount: number;
  offerDiscount: number;
  net: number;
};
type DailyVisit = {
  kind: 'appointment' | 'consultation' | 'lab';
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
type ByKind = { appointment: Money; consultation: Money; lab: Money };
// Revenue per company (D-220). A null name is a visit without one, shown as "Without organization".
type ByOrganization = Money & { organizationName: string | null };
type DailyData = {
  timeZone: string;
  date: string;
  totals: Money;
  byKind: ByKind;
  byOrganization: ByOrganization[];
  visits: DailyVisit[];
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
};

// The reports tabs shared by the statistics page and both financial pages.
export function ReportsTabs({ active }: { active: 'statistics' | 'daily' | 'monthly' | 'offers' }) {
  const t = useTranslations('reports.tabs');
  const allTabs = [
    { key: 'statistics', href: '/reports' },
    { key: 'daily', href: '/reports/daily' },
    { key: 'monthly', href: '/reports/monthly' },
    { key: 'offers', href: '/reports/offers' },
  ] as const;
  // The daily and monthly money reports are hidden in 1.1 (D-276). Statistics and offers stay.
  const tabs = HIDE_1_1_FEATURES
    ? allTabs.filter((tab) => tab.key !== 'daily' && tab.key !== 'monthly')
    : allTabs;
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

/** A table header with an (i) tip. tipKey is a key under "tips", such as "totals.gross". */
function TipHead({
  label,
  tipKey,
  align = 'start',
}: {
  label: string;
  tipKey: string;
  align?: 'start' | 'end';
}) {
  const tips = useTranslations('tips');
  return (
    <TableHead className={align === 'end' ? 'text-end' : 'text-start'}>
      <span className="inline-flex items-center gap-1.5">
        {label}
        <InfoTip text={tips(tipKey)} placement="bottom" />
      </span>
    </TableHead>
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
        className="flex flex-wrap items-end gap-4 rounded-2xl border bg-card p-5 shadow-sm shadow-navy/5"
        onSubmit={(e) => e.preventDefault()}
      >
        <label className="flex flex-col gap-1 text-sm">
          {t('daily.date')}
          <input
            type="date"
            dir="ltr"
            value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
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
          <KindSummary byKind={data.byKind} money={money} />
          <OrganizationSummary rows={data.byOrganization} money={money} />
          <div className="overflow-x-auto rounded-2xl border bg-card shadow-sm shadow-navy/5">
            {data.visits.length === 0 ? (
              <p className="p-6 text-sm text-muted-foreground">{t('daily.empty')}</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-start">{t('daily.columns.time')}</TableHead>
                    <TableHead className="text-start">{t('kind.type')}</TableHead>
                    <TableHead className="text-start">{t('daily.columns.patient')}</TableHead>
                    <TableHead className="text-start">{t('daily.columns.organization')}</TableHead>
                    <TableHead className="text-start">{t('daily.columns.doctor')}</TableHead>
                    <TipHead align="end" label={t('columns.gross')} tipKey="totals.gross" />
                    <TipHead
                      align="end"
                      label={t('columns.typeDiscount')}
                      tipKey="totals.typeDiscount"
                    />
                    <TipHead
                      align="end"
                      label={t('columns.offerDiscount')}
                      tipKey="totals.offerDiscount"
                    />
                    <TipHead align="end" label={t('columns.net')} tipKey="totals.net" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.visits.map((visit) => (
                    <TableRow key={visit.id}>
                      <TableCell className="tabular-nums">
                        {formatTime(visit.startsAt, data.timeZone, locale)}
                      </TableCell>
                      <TableCell>{t(`kind.${visit.kind}`)}</TableCell>
                      <TableCell>{visit.patientName}</TableCell>
                      <TableCell>{visit.organizationName ?? '-'}</TableCell>
                      <TableCell>{visit.doctorName || '—'}</TableCell>
                      <TableCell className="text-end tabular-nums">{money(visit.gross)}</TableCell>
                      <TableCell className="text-end tabular-nums">
                        {money(visit.typeDiscount)}
                      </TableCell>
                      <TableCell className="text-end tabular-nums">
                        {money(visit.offerDiscount)}
                        {visit.offerTitleEn || visit.offerTitleAr ? (
                          <span className="block text-xs text-muted-foreground">
                            {locale === 'ar' ? visit.offerTitleAr : visit.offerTitleEn}
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-end font-medium tabular-nums">
                        {money(visit.net)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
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
  const tips = useTranslations('tips');
  const [month, setMonth] = useState(() => localMonth(new Date()));
  const { data, error, loading } = useReport<MonthlyData>(
    `/manager/reports/monthly?month=${month}`,
  );
  const money = useMoneyFormat(locale);

  return (
    <section className="flex flex-col gap-6">
      <Header title={t('monthly.title')} subtitle={t('monthly.subtitle')} active="monthly" />
      <form
        className="flex flex-wrap items-end gap-4 rounded-2xl border bg-card p-5 shadow-sm shadow-navy/5"
        onSubmit={(e) => e.preventDefault()}
      >
        <label className="flex flex-col gap-1 text-sm">
          {t('monthly.month')}
          <input
            type="month"
            dir="ltr"
            value={month}
            onChange={(e) => e.target.value && setMonth(e.target.value)}
            className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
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
          <OrganizationSummary rows={data.byOrganization} money={money} />
          <Card className="gap-0 p-5">
            <MonthlyNetChart days={data.days} money={money} />
          </Card>
          <div className="overflow-x-auto rounded-2xl border bg-card shadow-sm shadow-navy/5">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-start">{t('monthly.columns.day')}</TableHead>
                  <TipHead align="end" label={t('columns.visits')} tipKey="totals.visits" />
                  <TipHead align="end" label={t('columns.gross')} tipKey="totals.gross" />
                  <TipHead
                    align="end"
                    label={t('columns.typeDiscount')}
                    tipKey="totals.typeDiscount"
                  />
                  <TipHead
                    align="end"
                    label={t('columns.offerDiscount')}
                    tipKey="totals.offerDiscount"
                  />
                  <TipHead align="end" label={t('columns.net')} tipKey="totals.net" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.days.map((day) => (
                  <TableRow key={day.date}>
                    <TableCell className="tabular-nums">{formatDay(day.date, locale)}</TableCell>
                    <TableCell className="text-end tabular-nums">{day.visits}</TableCell>
                    <TableCell className="text-end tabular-nums">{money(day.gross)}</TableCell>
                    <TableCell className="text-end tabular-nums">
                      {money(day.typeDiscount)}
                    </TableCell>
                    <TableCell className="text-end tabular-nums">
                      {money(day.offerDiscount)}
                    </TableCell>
                    <TableCell className="text-end font-medium tabular-nums">
                      {money(day.net)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <section aria-labelledby="org-visits" className="flex flex-col gap-3">
            <h2
              id="org-visits"
              className="flex items-center gap-1.5 text-lg font-semibold text-navy"
            >
              {t('monthly.organizationVisits.title')}
              <InfoTip text={tips('monthly.organizationVisits')} />
            </h2>
            <div className="overflow-x-auto rounded-2xl border bg-card shadow-sm shadow-navy/5">
              {data.organizationVisits.length === 0 ? (
                <p className="p-6 text-sm text-muted-foreground">
                  {t('monthly.organizationVisits.empty')}
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-start">{t('monthly.columns.day')}</TableHead>
                      <TableHead className="text-start">{t('daily.columns.time')}</TableHead>
                      <TableHead className="text-start">{t('daily.columns.patient')}</TableHead>
                      <TableHead className="text-start">
                        {t('daily.columns.organization')}
                      </TableHead>
                      <TableHead className="text-start">{t('daily.columns.doctor')}</TableHead>
                      <TipHead align="end" label={t('columns.gross')} tipKey="totals.gross" />
                      <TipHead
                        align="end"
                        label={t('columns.typeDiscount')}
                        tipKey="totals.typeDiscount"
                      />
                      <TipHead
                        align="end"
                        label={t('columns.offerDiscount')}
                        tipKey="totals.offerDiscount"
                      />
                      <TipHead align="end" label={t('columns.net')} tipKey="totals.net" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.organizationVisits.map((visit) => (
                      <TableRow key={visit.id}>
                        <TableCell className="tabular-nums">
                          {formatDay(visit.date, locale)}
                        </TableCell>
                        <TableCell className="tabular-nums">
                          {formatTime(visit.startsAt, data.timeZone, locale)}
                        </TableCell>
                        <TableCell>{visit.patientName}</TableCell>
                        <TableCell>{visit.organizationName}</TableCell>
                        <TableCell>{visit.doctorName || '—'}</TableCell>
                        <TableCell className="text-end tabular-nums">
                          {money(visit.gross)}
                        </TableCell>
                        <TableCell className="text-end tabular-nums">
                          {money(visit.typeDiscount)}
                        </TableCell>
                        <TableCell className="text-end tabular-nums">
                          {money(visit.offerDiscount)}
                        </TableCell>
                        <TableCell className="text-end font-medium tabular-nums">
                          {money(visit.net)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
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
        <h1 className="text-2xl font-semibold text-navy">{title}</h1>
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
  return loading ? <ReportSkeleton label={t('loading')} /> : null;
}

/** Net per day for the month, as bars (shadcn chart on recharts). The table below keeps the exact figures. */
function MonthlyNetChart({
  days,
  money,
}: {
  days: MonthlyDay[];
  money: (value: number) => string;
}) {
  const t = useTranslations('reports');
  const tips = useTranslations('tips');
  const locale = useLocale();
  const config = {
    net: { label: t('columns.net'), color: 'var(--primary)' },
  } satisfies ChartConfig;
  if (days.length === 0) return null;
  const data = days.map((day) => ({ day: formatDay(day.date, locale), net: day.net }));
  return (
    <div className="flex flex-col gap-2">
      <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
        {t('columns.net')}
        <InfoTip text={tips('monthly.chart')} />
      </p>
      <ChartContainer config={config}>
        <BarChart data={data} accessibilityLayer>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={80}
            tickFormatter={(value: number) => money(value)}
          />
          <ChartTooltip content={<ChartTooltipContent config={config} valueFormatter={money} />} />
          <Bar dataKey="net" fill="var(--color-net)" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ChartContainer>
    </div>
  );
}

function MoneySummary({ totals, money }: { totals: Money; money: (value: number) => string }) {
  const t = useTranslations('reports');
  const tips = useTranslations('tips');
  const items: { label: string; tip: string; value: ReactNode }[] = [
    { label: t('columns.visits'), tip: tips('totals.visits'), value: totals.visits },
    { label: t('columns.gross'), tip: tips('totals.gross'), value: money(totals.gross) },
    {
      label: t('columns.typeDiscount'),
      tip: tips('totals.typeDiscount'),
      value: money(totals.typeDiscount),
    },
    {
      label: t('columns.offerDiscount'),
      tip: tips('totals.offerDiscount'),
      value: money(totals.offerDiscount),
    },
    { label: t('columns.net'), tip: tips('totals.net'), value: money(totals.net) },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-5">
      {items.map((item) => (
        <Card key={item.label} className="gap-1 p-5">
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {item.label}
            <InfoTip text={item.tip} />
          </p>
          <p className="mt-1 text-xl font-semibold tabular-nums">{item.value}</p>
        </Card>
      ))}
    </div>
  );
}

/** Revenue per company (D-220): visits, money and net for each organization, and the visits without one last. */
function OrganizationSummary({
  rows,
  money,
}: {
  rows: ByOrganization[];
  money: (value: number) => string;
}) {
  const t = useTranslations('reports');
  const tips = useTranslations('tips');
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="by-organization" className="flex flex-col gap-3">
      <h2
        id="by-organization"
        className="flex items-center gap-1.5 text-lg font-semibold text-navy"
      >
        {t('byOrganization.title')}
        <InfoTip text={tips('organization')} />
      </h2>
      <div className="overflow-x-auto rounded-2xl border bg-card shadow-sm shadow-navy/5">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-start">{t('byOrganization.company')}</TableHead>
              <TipHead align="end" label={t('columns.visits')} tipKey="totals.visits" />
              <TipHead align="end" label={t('columns.gross')} tipKey="totals.gross" />
              <TipHead align="end" label={t('columns.typeDiscount')} tipKey="totals.typeDiscount" />
              <TipHead
                align="end"
                label={t('columns.offerDiscount')}
                tipKey="totals.offerDiscount"
              />
              <TipHead align="end" label={t('columns.net')} tipKey="totals.net" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.organizationName ?? 'none'}>
                <TableCell>{row.organizationName ?? t('byOrganization.none')}</TableCell>
                <TableCell className="text-end tabular-nums">{row.visits}</TableCell>
                <TableCell className="text-end tabular-nums">{money(row.gross)}</TableCell>
                <TableCell className="text-end tabular-nums">{money(row.typeDiscount)}</TableCell>
                <TableCell className="text-end tabular-nums">{money(row.offerDiscount)}</TableCell>
                <TableCell className="text-end font-medium tabular-nums">
                  {money(row.net)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}

/** Appointments and consultations on their own lines (D-205). */
function KindSummary({ byKind, money }: { byKind: ByKind; money: (value: number) => string }) {
  const t = useTranslations('reports');
  const tips = useTranslations('tips');
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {(['appointment', 'consultation', 'lab'] as const).map((kind) => (
        <Card key={kind} className="gap-1 p-5">
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {t(`kind.${kind}`)} · {t('columns.visits')}: {byKind[kind].visits}
            <InfoTip text={tips(`kind.${kind}`)} />
          </p>
          <p className="mt-1 text-lg font-semibold tabular-nums">
            {t('columns.net')}: {money(byKind[kind].net)}
          </p>
        </Card>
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
    hour: '2-digit',
    hour12: true,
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
        className="flex flex-wrap items-end gap-4 rounded-2xl border bg-card p-5 shadow-sm shadow-navy/5"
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
            className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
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
            className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
          />
        </label>
      </form>
      <ExportButtons type="offers" query={`from=${range.from}&to=${range.to}`} />
      <StatusLine error={error} loading={loading && !data} />
      {data ? (
        <div
          className="overflow-x-auto rounded-2xl border bg-card shadow-sm shadow-navy/5"
          aria-busy={loading}
        >
          {data.offers.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">{t('offers.empty')}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-start">{t('offers.columns.offer')}</TableHead>
                  <TipHead align="end" label={t('columns.visits')} tipKey="offers.visits" />
                  <TipHead align="end" label={t('columns.gross')} tipKey="offers.gross" />
                  <TipHead
                    align="end"
                    label={t('columns.typeDiscount')}
                    tipKey="offers.typeDiscount"
                  />
                  <TipHead
                    align="end"
                    label={t('offers.columns.offerDiscount')}
                    tipKey="offers.offerDiscount"
                  />
                  <TipHead align="end" label={t('columns.net')} tipKey="offers.net" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.offers.map((offer) => (
                  <TableRow key={offer.offerId}>
                    <TableCell>{locale === 'ar' ? offer.titleAr : offer.titleEn}</TableCell>
                    <TableCell className="text-end tabular-nums">{offer.visits}</TableCell>
                    <TableCell className="text-end tabular-nums">{money(offer.gross)}</TableCell>
                    <TableCell className="text-end tabular-nums">
                      {money(offer.typeDiscount)}
                    </TableCell>
                    <TableCell className="text-end font-medium tabular-nums">
                      {money(offer.offerDiscount)}
                    </TableCell>
                    <TableCell className="text-end tabular-nums">{money(offer.net)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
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
