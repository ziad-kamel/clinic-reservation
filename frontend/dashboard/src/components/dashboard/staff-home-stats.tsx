'use client';

import { StatTilesSkeleton } from './loading-shapes';
import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { apiFetch, ApiError } from '@/lib/api';
import { Card, CardDescription } from '@/components/ui/card';
import { InfoTip } from '@/components/ui/info-tip';

// Shape returned by GET /staff/home/today (card 10.6, D-208). Only the patient count is shown here: money in and
// money out for today are in the cash position panel below (MoneyCashSummary), so they are not repeated as tiles.
type TodayFigures = {
  date: string;
  timeZone: string;
  patients: number;
};

// Today's patient count. The money tiles were removed (12 Dec 2026) because the cash position shows the same figures.
export function StaffHomeStats() {
  const t = useTranslations('home.stats');
  const tips = useTranslations('tips');
  const locale = useLocale();
  const [figures, setFigures] = useState<TodayFigures | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<TodayFigures>('/staff/home/today')
      .then(setFigures)
      .catch((err) =>
        setError(err instanceof ApiError && err.status === 401 ? t('signIn') : t('load')),
      );
  }, [t]);

  if (error) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {error}
      </p>
    );
  }
  if (!figures) {
    return <StatTilesSkeleton label={t('loading')} />;
  }

  const day = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
    dateStyle: 'medium',
    timeZone: figures.timeZone,
  }).format(new Date(`${figures.date}T12:00:00Z`));
  return (
    <div className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold text-navy">{t('title')}</h2>
      <p className="text-sm text-muted-foreground">{t('today', { day })}</p>
      <ul className="grid gap-3 sm:max-w-xs">
        <li>
          <Card className="gap-1 px-5 py-4">
            <CardDescription className="flex items-center gap-1.5">
              {t('patients')}
              <InfoTip text={tips('home.patients')} />
            </CardDescription>
            <span className="text-3xl font-bold text-navy">{String(figures.patients)}</span>
          </Card>
        </li>
      </ul>
    </div>
  );
}
