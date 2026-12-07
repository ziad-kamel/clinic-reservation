'use client';

import { AppointmentsSkeleton } from './loading-shapes';
import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiBlob, apiFetch, ApiError } from '@/lib/api';

type Item = {
  id: string;
  position: number;
  kind: 'structured' | 'free_text';
  medicine: string | null;
  dosage: string | null;
  frequency: string | null;
  duration: string | null;
  freeText: string | null;
};

type Prescription = {
  id: string;
  writtenAt: string;
  doctor: { name: string; specialty: { nameAr: string; nameEn: string } | null };
  items: Item[];
};

// The patient's prescriptions, newest first, each with a PDF to print or keep (card 4.3).
export function MyPrescriptions() {
  const t = useTranslations('myPrescriptions');
  const locale = useLocale() === 'ar' ? 'ar' : 'en';
  const [items, setItems] = useState<Prescription[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{ items: Prescription[] }>('/me/prescriptions');
      setItems(res.items);
      setError(null);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 401 ? t('errors.signIn') : t('errors.network'),
      );
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  async function download(rx: Prescription) {
    setBusyId(rx.id);
    setError(null);
    try {
      const blob = await apiBlob(`/prescriptions/${rx.id}/pdf?locale=${locale}`);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `prescription-${rx.writtenAt.slice(0, 10)}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 503
          ? t('errors.printUnavailable')
          : t('errors.download'),
      );
    } finally {
      setBusyId(null);
    }
  }

  const dateText = (iso: string) =>
    new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium' }).format(
      new Date(iso),
    );

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-navy sm:text-3xl">{t('title')}</h1>
        <p className="text-muted-foreground">{t('subtitle')}</p>
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {items === null && !error && <AppointmentsSkeleton label={t('loading')} count={2} />}
      {items && items.length === 0 && <p className="text-muted-foreground">{t('empty')}</p>}

      {items && items.length > 0 && (
        <ul className="flex flex-col gap-4">
          {items.map((rx) => (
            <li key={rx.id} className="flex flex-col gap-4 rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-col gap-1 text-sm">
                  <span className="font-semibold text-navy">{dateText(rx.writtenAt)}</span>
                  <span className="text-muted-foreground">
                    {rx.doctor.name}
                    {rx.doctor.specialty &&
                      ` · ${locale === 'ar' ? rx.doctor.specialty.nameAr : rx.doctor.specialty.nameEn}`}
                  </span>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busyId === rx.id}
                  onClick={() => download(rx)}
                >
                  {busyId === rx.id ? t('downloading') : t('download')}
                </Button>
              </div>
              <ol className="list-decimal rounded-xl bg-muted/60 py-3 ps-9 pe-4 text-sm">
                {rx.items.map((item) => (
                  <li key={item.id}>
                    {item.kind === 'free_text'
                      ? item.freeText
                      : [item.medicine, item.dosage, item.frequency, item.duration]
                          .filter(Boolean)
                          .join(' · ')}
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
