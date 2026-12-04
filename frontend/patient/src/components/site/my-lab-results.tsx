'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { apiFetch, ApiError } from '@/lib/api';

type Test = { nameAr: string; nameEn: string; value: string; flag: 'high' | 'normal' | 'low' | null };
type Result = { id: string; publishedAt: string | null; tests: Test[] };

// The patient's published lab results, newest first. A result appears only after the lab publishes all its tests (D-245).
export function MyLabResults() {
  const t = useTranslations('myLabResults');
  const locale = useLocale();
  const [items, setItems] = useState<Result[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ items: Result[] }>('/me/lab-results')
      .then((res) => {
        setItems(res.items);
        setError(null);
      })
      .catch((err) => {
        setError(
          err instanceof ApiError && err.status === 401 ? t('errors.signIn') : t('errors.network'),
        );
      });
  }, [t]);

  const when = (iso: string | null) =>
    iso
      ? new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
          dateStyle: 'medium',
          timeStyle: 'short',
          hour12: true,
        }).format(new Date(iso))
      : '';

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
      </header>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {!items && !error && <p className="text-sm text-muted-foreground">{t('loading')}</p>}
      {items && items.length === 0 && <p className="text-sm">{t('empty')}</p>}

      {items?.map((result) => (
        <section key={result.id} className="flex flex-col gap-3 rounded-lg border bg-card p-4">
          <h2 className="text-sm font-medium">
            {t('publishedOn', { date: when(result.publishedAt) })}
          </h2>
          <table className="w-full text-sm">
            <thead className="text-start text-muted-foreground">
              <tr>
                <th className="py-1 text-start font-medium">{t('test')}</th>
                <th className="py-1 text-start font-medium">{t('value')}</th>
                <th className="py-1 text-start font-medium">{t('flag')}</th>
              </tr>
            </thead>
            <tbody>
              {result.tests.map((test, index) => (
                <tr key={index} className="border-t">
                  <td className="py-2">{locale === 'ar' ? test.nameAr : test.nameEn}</td>
                  <td className="py-2 tabular-nums">{test.value}</td>
                  <td className="py-2">{test.flag ? t(`flags.${test.flag}`) : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </main>
  );
}
