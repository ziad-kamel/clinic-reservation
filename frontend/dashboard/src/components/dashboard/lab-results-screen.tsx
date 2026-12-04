'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { apiFetch } from '@/lib/api';
import { LabResultsEditor, type ResultFlag, type ResultItem } from './lab-results-editor';

type Gender = 'male' | 'female';
type Detail = {
  id: string;
  patient: { fullName: string; phone: string; gender: Gender | null };
  paid: boolean;
  publishedAt: string | null;
  items: { itemId: string; nameAr: string; nameEn: string; value: string | null; flag: ResultFlag | null }[];
};

// The page where the lab enters the values of one booking's tests (card 12.6). Reached from the booked-tests list.
export function LabResultsScreen({ bookingId }: { bookingId: string }) {
  const t = useTranslations('labResults');
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    apiFetch<Detail>(`/lab/bookings/${bookingId}`)
      .then((res) => {
        setDetail(res);
        setError(null);
      })
      .catch(() => setError(t('errors.load')));
  }, [bookingId, t]);

  useEffect(() => {
    load();
  }, [load]);

  const items: ResultItem[] | null = detail
    ? detail.items.map((item) => ({
        itemId: item.itemId,
        nameAr: item.nameAr,
        nameEn: item.nameEn,
        value: item.value,
        flag: item.flag,
      }))
    : null;

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link href="/lab" className="text-sm text-muted-foreground hover:underline">
          {t('back')}
        </Link>
        <h1 className="text-2xl font-semibold">{t('screenTitle')}</h1>
        {detail && (
          <p className="text-sm">
            {detail.patient.fullName} · <span dir="ltr">{detail.patient.phone}</span>
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {!detail && !error && <p className="text-sm text-muted-foreground">{t('loading')}</p>}

      {detail && items && (
        <div className="rounded-md border bg-card p-4">
          <LabResultsEditor
            bookingId={detail.id}
            items={items}
            paid={detail.paid}
            publishedAt={detail.publishedAt}
            onChanged={load}
          />
        </div>
      )}
    </section>
  );
}
