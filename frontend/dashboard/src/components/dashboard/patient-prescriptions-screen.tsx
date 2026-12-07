'use client';

import { ListRowsSkeleton } from './loading-shapes';
import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { apiFetch, ApiError } from '@/lib/api';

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
  appointmentId: string;
  writtenAt: string;
  editable: boolean;
  doctor: { id: string; name: string };
  items: Item[];
};

// Every prescription the clinic has written for one patient, newest first (card 4.2).
export function PatientPrescriptionsScreen({ patientId }: Readonly<{ patientId: string }>) {
  const t = useTranslations('prescriptions');
  const locale = useLocale();
  const [items, setItems] = useState<Prescription[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{ items: Prescription[] }>(
        `/doctor/patients/${patientId}/prescriptions`,
      );
      setItems(res.items);
      setLoadError(null);
    } catch (err) {
      setLoadError(
        err instanceof ApiError && err.status === 404 ? t('errors.notFound') : t('errors.network'),
      );
    }
  }, [patientId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const dateFormat = (iso: string) =>
    new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
      dateStyle: 'medium',
      timeStyle: 'short', hour12: true,
    }).format(new Date(iso));

  function lineText(item: Item): string {
    if (item.kind === 'free_text') return item.freeText ?? '';
    return [item.medicine, item.dosage, item.frequency, item.duration].filter(Boolean).join(' · ');
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link href={`/today/${patientId}`} className="text-sm text-primary underline">
          {t('backToRecord')}
        </Link>
        <h1 className="text-2xl font-semibold">{t('listTitle')}</h1>
      </div>

      {loadError && (
        <p role="alert" className="text-sm text-destructive">
          {loadError}
        </p>
      )}
      {items === null && <ListRowsSkeleton label={t('loading')} count={3} />}
      {items && items.length === 0 && <p className="text-muted-foreground">{t('listEmpty')}</p>}

      {items && items.length > 0 && (
        <ul className="flex flex-col gap-4">
          {items.map((rx) => (
            <li key={rx.id} className="flex flex-col gap-3 rounded-lg border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-medium">
                  {dateFormat(rx.writtenAt)} · {rx.doctor.name}
                </span>
                {rx.editable && (
                  <Link
                    href={`/today/visits/${rx.appointmentId}`}
                    className="rounded-md border px-3 py-1 hover:bg-muted"
                  >
                    {t('change')}
                  </Link>
                )}
              </div>
              <ol className="list-decimal ps-5 text-sm">
                {rx.items.map((item) => (
                  <li key={item.id}>
                    <span>{lineText(item)}</span>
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
