'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { apiFetch, ApiError } from '@/lib/api';
import { AppointmentsSkeleton } from './loading-shapes';
import { Link } from '@/i18n/navigation';

type Item = {
  id: string;
  startsAt: string;
  endsAt: string;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';
  kind: 'appointment' | 'consultation';
  queueNumber: number | null;
  doctorName: string;
  finalPrice: number;
  canCancel: boolean;
  cancelBlockedReason: string | null;
  cancelDeadline: string;
};
type List = { timeZone: string; items: Item[] };

// The patient's visits, upcoming and past, with cancellation up to 2 hours before (card 2.5, BR-5).
export function MyAppointments() {
  const t = useTranslations('myAppointments');
  const locale = useLocale() === 'ar' ? 'ar' : 'en';
  const [data, setData] = useState<List | null>(null);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await apiFetch<List>('/me/appointments'));
      setError(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) setNeedsSignIn(true);
      else setError(t('errors.load'));
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onCancel(id: string) {
    setBusyId(id);
    setError(null);
    try {
      await apiFetch(`/appointments/${id}/cancel`, { method: 'POST' });
      setConfirmId(null);
      await load();
    } catch (err) {
      // The server's message says why (for example, the 2-hour window has closed).
      setError(err instanceof ApiError && err.status === 409 ? t('errors.closed') : t('errors.network'));
      await load();
    } finally {
      setBusyId(null);
    }
  }

  if (needsSignIn) {
    return (
      <div className="flex flex-col gap-3">
        <p>{t('signInNeeded')}</p>
        <Link href="/login" className="text-primary underline-offset-4 hover:underline">
          {t('signIn')}
        </Link>
      </div>
    );
  }
  if (!data) {
    return error ? (
      <p role="alert" className="text-destructive">{error}</p>
    ) : (
      <AppointmentsSkeleton label={t('loading')} />
    );
  }

  const now = Date.now();
  const upcoming = data.items.filter((i) => (i.status === 'pending' || i.status === 'confirmed') && new Date(i.startsAt).getTime() >= now).reverse();
  const past = data.items.filter((i) => !upcoming.includes(i));
  const fmt = (iso: string) =>
    new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short', hour12: true, timeZone: data.timeZone }).format(new Date(iso));

  // Status colour: confirmed is green, pending is amber, cancelled or no-show is red, completed is neutral.
  const statusVariant = (status: Item['status']) =>
    status === 'confirmed' ? 'success' : status === 'pending' ? 'warning' : status === 'cancelled' || status === 'no_show' ? 'destructive' : 'neutral';

  function card(item: Item, cancellable: boolean) {
    return (
      <li key={item.id} className="flex flex-col gap-3 rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5 transition duration-200 hover:shadow-md motion-safe:hover:-translate-y-0.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge variant={statusVariant(item.status)}>{t(`status.${item.status}`)}</Badge>
          <span className="text-sm font-medium text-navy">{fmt(item.startsAt)}</span>
        </div>
        <span className="text-lg font-semibold text-navy">{item.doctorName}</span>
        <span className="text-sm">
          {t('doctor')}: {item.doctorName} · {t('price')}: {item.finalPrice.toFixed(2)}
        </span>
        <span className="text-sm text-muted-foreground">
          {t(`kind.${item.kind}`)}
          {item.queueNumber !== null && <> · {t('queue', { number: item.queueNumber })}</>}
        </span>

        {cancellable && item.canCancel && (
          <div className="flex flex-col gap-2 border-t pt-3">
            <p className="text-xs text-muted-foreground">{t('deadline', { when: fmt(item.cancelDeadline) })}</p>
            {confirmId === item.id ? (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="destructive" disabled={busyId === item.id} onClick={() => onCancel(item.id)}>
                  {busyId === item.id ? t('cancelling') : t('cancelConfirm')}
                </Button>
                <Button size="sm" variant="outline" onClick={() => setConfirmId(null)}>
                  {t('keep')}
                </Button>
              </div>
            ) : (
              <Button size="sm" variant="outline" className="w-fit" onClick={() => setConfirmId(item.id)}>
                {t('cancel')}
              </Button>
            )}
          </div>
        )}
        {cancellable && !item.canCancel && item.cancelBlockedReason && (
          <p className="text-xs text-muted-foreground">{item.cancelBlockedReason}</p>
        )}
      </li>
    );
  }

  return (
    <section className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold text-navy sm:text-3xl">{t('title')}</h1>
        <p className="text-muted-foreground">{t('subtitle')}</p>
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-navy">{t('upcoming')}</h2>
        {upcoming.length === 0 ? (
          <p className="text-muted-foreground">{t('none')}</p>
        ) : (
          <ul className="flex flex-col gap-3">{upcoming.map((i) => card(i, true))}</ul>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-navy">{t('past')}</h2>
        {past.length === 0 ? (
          <p className="text-muted-foreground">{t('none')}</p>
        ) : (
          <ul className="flex flex-col gap-3">{past.map((i) => card(i, false))}</ul>
        )}
      </div>
    </section>
  );
}
