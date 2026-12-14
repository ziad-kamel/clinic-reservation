'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch, ApiError, CLINIC_ID } from '@/lib/api';

type Slot = { startsAt: string; endsAt: string; free: boolean };
type SlotsResponse = { timeZone: string; slots: Slot[] };

// Moves one booking to another free time on the same doctor (D-287, V1.1-6). The desk picks a day, then a free slot.
export function ChangeTimePanel({
  appointmentId,
  doctorId,
  currentStartsAt,
  onDone,
  onClose,
}: {
  appointmentId: string;
  doctorId: string;
  currentStartsAt: string;
  onDone: () => void;
  onClose: () => void;
}) {
  const t = useTranslations('bookings.changeTime');
  const locale = useLocale();
  const [date, setDate] = useState(() => dayString(new Date(currentStartsAt)));
  const [slots, setSlots] = useState<SlotsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setSlots(null);
    setError(null);
    apiFetch<SlotsResponse>(`/doctors/${doctorId}/availability?clinicId=${CLINIC_ID}&date=${date}`)
      .then(setSlots)
      .catch(() => setError(t('errors.slots')));
  }, [doctorId, date, t]);

  async function move(startsAt: string) {
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/staff/appointments/${appointmentId}/reschedule`, { method: 'POST', body: { startsAt } });
      onDone();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) setError(t('errors.taken'));
      else if (err instanceof ApiError && err.status === 400) setError(t('errors.invalid'));
      else setError(t('errors.network'));
    } finally {
      setBusy(false);
    }
  }

  const timeFormat = (zone: string) =>
    new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: zone });

  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-muted/40 p-4 text-sm">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <label className="flex flex-col gap-1">
          {t('date')}
          <input
            type="date"
            dir="ltr"
            value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
          />
        </label>
        <Button size="sm" variant="outline" onClick={onClose} disabled={busy}>
          {t('close')}
        </Button>
      </div>

      {!slots && !error && <p className="text-muted-foreground">{t('loading')}</p>}
      {slots && slots.slots.length === 0 && <p className="text-muted-foreground">{t('noSlots')}</p>}
      {slots && slots.slots.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {slots.slots.map((s) => (
            <Button
              key={s.startsAt}
              size="sm"
              variant="outline"
              disabled={!s.free || busy}
              className={s.free ? undefined : 'opacity-40'}
              onClick={() => move(s.startsAt)}
            >
              <span dir="ltr">{timeFormat(slots.timeZone).format(new Date(s.startsAt))}</span>
            </Button>
          ))}
        </div>
      )}

      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

// The day of an instant, as YYYY-MM-DD in the browser's clock (the clinic runs in one zone).
function dayString(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
