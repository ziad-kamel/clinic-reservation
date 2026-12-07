'use client';

import { DetailSkeleton } from './loading-shapes';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { apiBlob, apiFetch, ApiError } from '@/lib/api';
import { LabResultsEditor, type ResultFlag, type ResultItem } from './lab-results-editor';

type Gender = 'male' | 'female';
type Detail = {
  id: string;
  patient: { fullName: string; phone: string; gender: Gender | null };
  paid: boolean;
  publishedAt: string | null;
  chronicDiseases: { id: string; nameAr: string; nameEn: string }[];
  items: {
    itemId: string;
    nameAr: string;
    nameEn: string;
    value: string | null;
    flag: ResultFlag | null;
    calculated: boolean;
  }[];
};

// The page where the lab enters the values of one booking's tests (card 12.6). Reached from the booked-tests list.
export function LabResultsScreen({ bookingId }: { bookingId: string }) {
  const t = useTranslations('labResults');
  const locale = useLocale();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [printing, setPrinting] = useState(false);
  const [printError, setPrintError] = useState<string | null>(null);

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

  // Memoized so the editor keeps what the lab has typed when this screen re-renders for another reason.
  const items: ResultItem[] | null = useMemo(
    () =>
      detail
        ? detail.items.map((item) => ({
            itemId: item.itemId,
            nameAr: item.nameAr,
            nameEn: item.nameEn,
            value: item.value,
            flag: item.flag,
            calculated: item.calculated,
          }))
        : null,
    [detail],
  );

  // Opens the printable results report (card 12.7). The tab opens now, while the click is still a user action.
  async function print() {
    if (!detail) return;
    setPrintError(null);
    setPrinting(true);
    const win = window.open('', '_blank');
    if (win) win.opener = null;
    try {
      const blob = await apiBlob(
        `/lab/bookings/${detail.id}/report.pdf?locale=${locale === 'ar' ? 'ar' : 'en'}`,
      );
      const url = URL.createObjectURL(blob);
      if (win) {
        win.location.href = url;
      } else {
        window.location.href = url;
      }
    } catch (err) {
      win?.close();
      setPrintError(printMessage(err));
    } finally {
      setPrinting(false);
    }
  }

  function printMessage(err: unknown): string {
    if (err instanceof ApiError) {
      if (err.status === 409) return t('errors.printRefused');
      if (err.status === 503) return t('errors.printUnavailable');
    }
    return t('errors.print');
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link href="/lab" className="text-sm text-muted-foreground hover:underline">
          {t('back')}
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold text-navy">{t('screenTitle')}</h1>
          {detail && (
            <div className="flex flex-col items-end gap-1">
              <Button variant="outline" onClick={print} disabled={!detail.publishedAt || printing}>
                {printing ? t('printing') : t('printResults')}
              </Button>
              {!detail.publishedAt && (
                <p className="text-xs text-muted-foreground">{t('printFirst')}</p>
              )}
            </div>
          )}
        </div>
        {detail && (
          <p className="text-sm">
            {detail.patient.fullName} · <span dir="ltr">{detail.patient.phone}</span>
          </p>
        )}
        {detail && detail.chronicDiseases.length > 0 && (
          <p className="text-sm text-muted-foreground">
            {t('chronicLabel')}:{' '}
            {detail.chronicDiseases
              .map((disease) => (locale === 'ar' ? disease.nameAr : disease.nameEn))
              .join(', ')}
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {printError && (
        <p role="alert" className="text-sm text-destructive">
          {printError}
        </p>
      )}
      {!detail && !error && <DetailSkeleton label={t('loading')} fields={4} />}

      {detail && items && (
        <div className="rounded-2xl border bg-card p-5 shadow-sm shadow-navy/5">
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
