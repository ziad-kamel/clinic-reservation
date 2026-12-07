'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { apiBlob, apiFetch, ApiError } from '@/lib/api';
import { LabResultsSkeleton } from './loading-shapes';

type Test = { nameAr: string; nameEn: string; value: string; flag: 'high' | 'normal' | 'low' | null };
type Result = { id: string; publishedAt: string | null; tests: Test[] };

// The patient's published lab results, newest first. A result appears only after the lab publishes all its tests (D-245).
export function MyLabResults() {
  const t = useTranslations('myLabResults');
  const locale = useLocale();
  const [items, setItems] = useState<Result[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [printingId, setPrintingId] = useState<string | null>(null);
  const [printError, setPrintError] = useState<string | null>(null);

  // Opens the printable report of one published result (card 12.7). The tab opens now, while the click is a user action.
  async function print(id: string) {
    setPrintError(null);
    setPrintingId(id);
    const win = window.open('', '_blank');
    if (win) win.opener = null;
    try {
      const blob = await apiBlob(`/me/lab-results/${id}/report.pdf?locale=${locale === 'ar' ? 'ar' : 'en'}`);
      const url = URL.createObjectURL(blob);
      if (win) {
        win.location.href = url;
      } else {
        window.location.href = url;
      }
    } catch (err) {
      win?.close();
      setPrintError(
        err instanceof ApiError && err.status === 503 ? t('errors.printUnavailable') : t('errors.print'),
      );
    } finally {
      setPrintingId(null);
    }
  }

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
        <h1 className="text-2xl font-semibold text-navy sm:text-3xl">{t('title')}</h1>
        <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
      </header>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {printError && <p role="alert" className="text-sm text-destructive">{printError}</p>}
      {!items && !error && <LabResultsSkeleton label={t('loading')} />}
      {items && items.length === 0 && <p className="text-sm">{t('empty')}</p>}

      {items?.map((result) => (
        <section key={result.id} className="flex flex-col gap-3 rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-navy">
              {t('publishedOn', { date: when(result.publishedAt) })}
            </h2>
            <Button
              variant="outline"
              size="sm"
              onClick={() => print(result.id)}
              disabled={printingId !== null}
            >
              {printingId === result.id ? t('printing') : t('print')}
            </Button>
          </div>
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
                  <td className="py-2">
                    {test.flag && (
                      <Badge variant={test.flag === 'normal' ? 'success' : test.flag === 'high' ? 'warning' : 'neutral'}>
                        {t(`flags.${test.flag}`)}
                      </Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </main>
  );
}
