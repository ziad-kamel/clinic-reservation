'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch, ApiError, CLINIC_ID } from '@/lib/api';
import type { Doctor } from './doctor-browse';
import { BookingPanel } from './booking-panel';
import { CalendarSkeleton, SlotsSkeleton } from './loading-shapes';

// A working window of the day: the patient picks the window, not a time inside it (D-326).
type DayWindow = { startsAt: string; endsAt: string; free: boolean };

// The doctor page: a month calendar where only working days with free times can be picked,
// then the doctor's working windows for the chosen day (D-326). Booking itself is card 2.4.
export function DoctorCalendar({ doctor }: { doctor: Doctor }) {
  const t = useTranslations('doctors');
  const locale = useLocale();
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [dates, setDates] = useState<string[] | null>(null);
  const [timeZone, setTimeZone] = useState('Africa/Cairo');
  const [selected, setSelected] = useState<string | null>(null);
  const [windows, setWindows] = useState<DayWindow[] | null>(null);
  const [chosen, setChosen] = useState<DayWindow | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDates(null);
    apiFetch<{ dates: string[]; timeZone: string }>(`/doctors/${doctor.id}/bookable-dates?clinicId=${CLINIC_ID}&month=${month}`)
      .then((r) => {
        setDates(r.dates);
        setTimeZone(r.timeZone);
      })
      .catch((err) => setError(err instanceof ApiError && err.status === 404 ? t('errors.notFound') : t('errors.load')));
  }, [doctor.id, month, t]);

  useEffect(() => {
    if (!selected) return;
    setWindows(null);
    apiFetch<{ windows: DayWindow[] }>(`/doctors/${doctor.id}/availability?clinicId=${CLINIC_ID}&date=${selected}`)
      .then((r) => setWindows(r.windows))
      .catch(() => setError(t('errors.load')));
  }, [selected, doctor.id, t]);

  if (error) {
    return <p role="alert" className="text-destructive">{error}</p>;
  }

  const [y, m] = month.split('-').map(Number);
  const daysCount = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const leading = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const monthLabel = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, 1)));
  const timeFmt = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hour12: true, timeZone });
  const dayFmt = new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeZone: 'UTC' });

  function pickDay(date: string) {
    setSelected(date);
    setChosen(null);
  }

  function shiftMonth(delta: number) {
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    setMonth(d.toISOString().slice(0, 7));
    setSelected(null);
    setWindows(null);
    setChosen(null);
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-2 rounded-2xl border bg-card p-4 shadow-sm shadow-navy/5">
        <Button variant="outline" size="sm" onClick={() => shiftMonth(-1)} aria-label={t('prev')}>
          ‹
        </Button>
        <h2 className="font-semibold text-navy">{monthLabel}</h2>
        <Button variant="outline" size="sm" onClick={() => shiftMonth(1)} aria-label={t('next')}>
          ›
        </Button>
      </div>

      {!dates ? (
        <CalendarSkeleton label={t('loading')} />
      ) : (
        <>
          <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-medium text-muted-foreground">
            {(t.raw('weekdays') as string[]).map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: leading }).map((_, i) => (
              <span key={`pad-${i}`} />
            ))}
            {Array.from({ length: daysCount }).map((_, i) => {
              const date = `${month}-${String(i + 1).padStart(2, '0')}`;
              const open = dates.includes(date);
              return (
                <button
                  key={date}
                  type="button"
                  disabled={!open}
                  onClick={() => pickDay(date)}
                  aria-pressed={selected === date}
                  className={`h-11 rounded-xl border text-sm transition-colors ${open ? 'bg-card hover:border-primary hover:bg-accent' : 'text-muted-foreground opacity-40'} ${selected === date ? 'border-primary bg-primary font-semibold text-primary-foreground hover:bg-primary' : ''}`}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
          {dates.length === 0 && <p className="text-muted-foreground">{t('noDates')}</p>}
        </>
      )}

      {selected && (
        <div className="flex flex-col gap-3 rounded-2xl border bg-card p-5 shadow-sm shadow-navy/5">
          <h3 className="font-semibold text-navy">{t('freeSlots', { date: dayFmt.format(new Date(`${selected}T00:00:00Z`)) })}</h3>
          {!windows ? (
            <SlotsSkeleton label={t('loading')} />
          ) : windows.length === 0 ? (
            <p className="text-muted-foreground">{t('noSlots')}</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {windows.map((w) => (
                <li key={w.startsAt}>
                  {/* A working window with no free time left is dimmed and cannot be chosen (card 10.7 follow-up). */}
                  <button
                    type="button"
                    disabled={!w.free}
                    aria-pressed={chosen?.startsAt === w.startsAt}
                    onClick={() => setChosen(w)}
                    className={`h-10 rounded-xl border px-4 text-sm transition-colors ${w.free ? 'hover:border-primary hover:bg-accent' : 'cursor-not-allowed opacity-40'} ${chosen?.startsAt === w.startsAt ? 'border-primary bg-primary font-semibold text-primary-foreground hover:bg-primary' : ''}`}
                  >
                    {t('windowRange', { from: timeFmt.format(new Date(w.startsAt)), to: timeFmt.format(new Date(w.endsAt)) })}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {selected && chosen && (
        <BookingPanel key={chosen.startsAt} doctorId={doctor.id} startsAt={chosen.startsAt} endsAt={chosen.endsAt} timeZone={timeZone} />
      )}
    </section>
  );
}
