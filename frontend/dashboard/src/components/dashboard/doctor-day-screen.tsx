'use client';

import { TimelineSkeleton } from './loading-shapes';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { apiFetch, ApiError } from '@/lib/api';

// Shape returned by GET /doctor/appointments. Price and phone are never sent to the doctor.
type DayItem = {
  id: string;
  startsAt: string;
  endsAt: string;
  status: 'pending' | 'confirmed' | 'completed' | 'no_show';
  kind: 'appointment' | 'consultation';
  queueNumber: number | null;
  complaint: string;
  paid: boolean;
  canComplete: boolean;
  canUndo: boolean;
  patient: { id: string; name: string };
};

type DayResponse = { timeZone: string; date: string; items: DayItem[] };

// Today's clinic day is set by the backend; the browser only needs an initial value for the date picker.
function todayString(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// The doctor's visits for one day, with a link to each patient's record (card 4.1).
export function DoctorDayScreen() {
  const t = useTranslations('doctor');
  const tBookings = useTranslations('bookings');
  const locale = useLocale();
  const [date, setDate] = useState<string>(todayString);
  const [day, setDay] = useState<DayResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [completeError, setCompleteError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setDay(await apiFetch<DayResponse>(`/doctor/appointments?date=${date}`));
      setLoadError(null);
    } catch (err) {
      setDay(null);
      setLoadError(
        err instanceof ApiError && err.status === 403 ? t('errors.forbidden') : t('errors.network'),
      );
    }
  }, [date, t]);

  useEffect(() => {
    void load();
  }, [load]);

  // Marks a confirmed, paid visit of today completed (card 4.4, D-223). The list reloads so the row shows the new status.
  async function complete(id: string) {
    await changeVisit(id, 'complete', t('errors.completeConflict'));
  }

  // Moves a completed visit of today back to confirmed (card 2, D-224).
  async function undo(id: string) {
    await changeVisit(id, 'undo-complete', t('errors.undoConflict'));
  }

  async function changeVisit(id: string, action: 'complete' | 'undo-complete', conflictText: string) {
    setCompleteError(null);
    setBusy(id);
    try {
      await apiFetch(`/doctor/appointments/${id}/${action}`, { method: 'POST' });
      await load();
    } catch (err) {
      setCompleteError(
        err instanceof ApiError && err.status === 409 ? conflictText : t('errors.network'),
      );
    } finally {
      setBusy(null);
    }
  }

  const timeFormat = useMemo(
    () => (zone: string) =>
      new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
        hour: '2-digit', hour12: true,
        minute: '2-digit',
        timeZone: zone,
      }),
    [locale],
  );

  return (
    <section className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold">{t('day.title')}</h1>
        <p className="text-muted-foreground">{t('day.subtitle')}</p>
      </div>

      <label className="flex w-fit flex-col gap-1 text-sm">
        {t('day.date')}
        <input
          type="date"
          dir="ltr"
          value={date}
          onChange={(e) => e.target.value && setDate(e.target.value)}
          className="rounded-md border bg-background px-3 py-2"
        />
      </label>

      {loadError && (
        <p role="alert" className="text-sm text-destructive">
          {loadError}
        </p>
      )}

      {completeError && (
        <p role="alert" className="text-sm text-destructive">
          {completeError}
        </p>
      )}

      {!day && !loadError && <TimelineSkeleton label={tBookings('loading')} rows={5} />}
      {day && day.items.length === 0 && <p className="text-muted-foreground">{t('day.empty')}</p>}

      {day && day.items.length > 0 && (
        <ul className="flex flex-col divide-y rounded-lg border bg-card">
          {day.items.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-start justify-between gap-3 px-4 py-3 text-sm"
            >
              <div className="flex flex-col gap-1">
                <span className="font-medium">{item.patient.name}</span>
                <span className="text-muted-foreground">
                  <span dir="ltr">{timeFormat(day.timeZone).format(new Date(item.startsAt))}</span>
                  {' · '}
                  {tBookings(`status.${item.status === 'no_show' ? 'noShow' : item.status}`)}
                  {' · '}
                  {tBookings(`kind.${item.kind}`)}
                  {' · '}
                  {item.paid ? t('day.paid') : t('day.unpaid')}
                  {item.queueNumber !== null && (
                    <>
                      {' · '}
                      {tBookings('queue', { number: item.queueNumber })}
                    </>
                  )}
                </span>
                {item.kind === 'appointment' && (
                  <span className="text-muted-foreground">
                    {t('day.complaint')}: {item.complaint}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {item.canComplete && (
                  <Button size="sm" disabled={busy === item.id} onClick={() => complete(item.id)}>
                    {t('day.complete')}
                  </Button>
                )}
                {item.canUndo && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy === item.id}
                    onClick={() => undo(item.id)}
                  >
                    {t('day.undo')}
                  </Button>
                )}
                <Link
                  href={`/today/${item.patient.id}`}
                  className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted"
                >
                  {t('day.open')}
                </Link>
                <Link
                  href={`/today/visits/${item.id}`}
                  className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted"
                >
                  {t('day.prescription')}
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
