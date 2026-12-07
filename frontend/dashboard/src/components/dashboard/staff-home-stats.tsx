'use client';

import { StatTilesSkeleton } from './loading-shapes';
import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { apiFetch, ApiError } from '@/lib/api';
import { Card, CardDescription } from '@/components/ui/card';

// Shape returned by GET /staff/home/today (card 10.6, D-208). Money is in the clinic's currency.
type TodayFigures = {
  date: string;
  timeZone: string;
  patients: number;
  moneyIn: number;
  moneyOut: number;
};

// The three figures for today: patients, money in and money out (D-207, D-208).
export function StaffHomeStats() {
  const t = useTranslations('home.stats');
  const locale = useLocale();
  const [figures, setFigures] = useState<TodayFigures | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<TodayFigures>('/staff/home/today')
      .then(setFigures)
      .catch((err) => setError(err instanceof ApiError && err.status === 401 ? t('signIn') : t('load')));
  }, [t]);

  if (error) {
    return <p role="alert" className="text-sm text-destructive">{error}</p>;
  }
  if (!figures) {
    return <StatTilesSkeleton label={t('loading')} />;
  }

  const day = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
    dateStyle: 'medium',
    timeZone: figures.timeZone,
  }).format(new Date(`${figures.date}T12:00:00Z`));
  const money = (value: number) => value.toFixed(2);

  const tiles = [
    { key: 'patients', label: t('patients'), value: String(figures.patients) },
    { key: 'moneyIn', label: t('moneyIn'), value: money(figures.moneyIn) },
    { key: 'moneyOut', label: t('moneyOut'), value: money(figures.moneyOut) },
  ];

  return (
    <div className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold text-navy">{t('title')}</h2>
      <p className="text-sm text-muted-foreground">{t('today', { day })}</p>
      <ul className="grid gap-3 sm:grid-cols-3">
        {tiles.map((tile) => (
          <li key={tile.key}>
            <Card className="gap-1 px-5 py-4">
              <CardDescription>{tile.label}</CardDescription>
              <span className="text-3xl font-bold text-navy">{tile.value}</span>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
