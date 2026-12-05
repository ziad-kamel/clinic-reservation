'use client';

import { useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { apiFetch, ApiError } from '@/lib/api';
import { ReportsTabs } from './reports-financial-screen';

// Manager dashboard (card 7.1, FR-M1 to FR-M3). Figures count completed visits only (BR-9).
type PatientTypeStat = {
  patientTypeId: string;
  nameAr: string;
  nameEn: string;
  visits: number;
  sharePercent: number;
};
type TopDoctorStat = {
  specialtyId: string;
  nameAr: string;
  nameEn: string;
  doctor: { id: string; fullName: string; averageStars: number; ratingCount: number } | null;
};
export type DashboardData = {
  timeZone: string;
  from: string;
  to: string;
  days: number;
  visits: number;
  patients: number;
  byPatientType: PatientTypeStat[];
  topDoctorsBySpecialty: TopDoctorStat[];
};

// A YYYY-MM-DD date in the browser's local calendar.
function localDate(value: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

export function ReportsDashboardScreen() {
  const t = useTranslations('reports');
  const locale = useLocale();
  const numbers = useMemo(
    () => new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-GB'),
    [locale],
  );
  const [range, setRange] = useState(() => {
    const now = new Date();
    return { from: localDate(new Date(now.getFullYear(), now.getMonth(), 1)), to: localDate(now) };
  });
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiFetch<DashboardData>(`/manager/dashboard?from=${range.from}&to=${range.to}`)
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof ApiError && err.status === 400 ? t('errors.range') : t('errors.load'),
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [range, t]);

  const typeName = (stat: PatientTypeStat) => (locale === 'ar' ? stat.nameAr : stat.nameEn);
  const specialtyName = (stat: TopDoctorStat) => (locale === 'ar' ? stat.nameAr : stat.nameEn);

  return (
    <section className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold text-navy">{t('title')}</h1>
        <p className="text-muted-foreground">{t('subtitle')}</p>
      </div>
      <ReportsTabs active="statistics" />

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
        {data ? (
          <p className="text-sm text-muted-foreground">{t('range.days', { count: data.days })}</p>
        ) : null}
      </form>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {loading && !data ? <p className="text-sm text-muted-foreground">{t('loading')}</p> : null}

      {data ? (
        <div
          className={loading ? 'flex flex-col gap-8 opacity-60' : 'flex flex-col gap-8'}
          aria-busy={loading}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5">
              <p className="text-sm text-muted-foreground">{t('stats.visits')}</p>
              <p className="mt-2 text-3xl font-semibold tabular-nums">
                {numbers.format(data.visits)}
              </p>
            </div>
            <div className="rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5">
              <p className="text-sm text-muted-foreground">{t('stats.patients')}</p>
              <p className="mt-2 text-3xl font-semibold tabular-nums">
                {numbers.format(data.patients)}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5">
            <h2 className="text-lg font-semibold text-navy">{t('byType.title')}</h2>
            {data.byPatientType.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">{t('byType.empty')}</p>
            ) : (
              <ul className="mt-4 flex flex-col gap-4">
                {data.byPatientType.map((stat) => (
                  <li key={stat.patientTypeId} className="flex flex-col gap-1">
                    <div className="flex justify-between gap-4 text-sm">
                      <span>{typeName(stat)}</span>
                      <span className="tabular-nums">
                        {t('byType.visits', { count: stat.visits })} ·{' '}
                        {numbers.format(stat.sharePercent)}%
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${stat.sharePercent}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5">
            <h2 className="text-lg font-semibold text-navy">{t('topDoctors.title')}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t('topDoctors.hint')}</p>
            <ul className="mt-4 divide-y">
              {data.topDoctorsBySpecialty.map((stat) => (
                <li
                  key={stat.specialtyId}
                  className="flex flex-wrap justify-between gap-2 py-3 text-sm"
                >
                  <span className="text-muted-foreground">{specialtyName(stat)}</span>
                  {stat.doctor ? (
                    <span className="font-medium">
                      {stat.doctor.fullName}{' '}
                      <span className="font-normal text-muted-foreground tabular-nums">
                        {t('topDoctors.rating', {
                          stars: numbers.format(stat.doctor.averageStars),
                          count: stat.doctor.ratingCount,
                        })}
                      </span>
                    </span>
                  ) : (
                    <span className="text-muted-foreground">{t('topDoctors.none')}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
    </section>
  );
}
