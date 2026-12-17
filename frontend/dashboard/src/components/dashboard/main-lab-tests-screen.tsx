'use client';

import { TableSkeleton } from './loading-shapes';
import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { apiFetch } from '@/lib/api';

type MainTest = { id: string; nameAr: string; nameEn: string; price: number };

// The main lab tests list (card B, D-302). Lab staff pick the tests on the lab tests page. Front-desk staff and
// marketers read the list here, with each test's name and price. Booking screens do not use it yet (cards C to E).
export function MainLabTestsScreen() {
  const t = useTranslations('mainLabTests');
  const locale = useLocale();
  const [items, setItems] = useState<MainTest[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ items: MainTest[] }>('/main-lab-tests')
      .then((res) => {
        setItems(res.items);
        setLoadError(null);
      })
      .catch(() => setLoadError(t('errors.network')));
  }, [t]);

  const name = (x: { nameAr: string; nameEn: string }) => (locale === 'ar' ? x.nameAr : x.nameEn);

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        <p className="text-muted-foreground">{t('subtitle')}</p>
      </div>

      {!items && !loadError && (
        <TableSkeleton label={t('loading')} columns={2} rows={5} minWidth="min-w-0" />
      )}
      {loadError && (
        <p role="alert" className="text-sm text-destructive">
          {loadError}
        </p>
      )}
      {items && items.length === 0 && <p className="text-sm">{t('empty')}</p>}

      {items && items.length > 0 && (
        <div className="overflow-x-auto rounded-md border bg-card">
          <table className="w-full text-sm">
            <thead className="text-start text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-start font-medium">{t('test')}</th>
                <th className="px-3 py-2 text-start font-medium">{t('price')}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((test) => (
                <tr key={test.id} className="border-t">
                  <td className="px-3 py-2 font-medium">{name(test)}</td>
                  <td className="px-3 py-2 tabular-nums">{test.price.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
