'use client';

import { TimelineSkeleton } from './loading-shapes';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch, ApiError } from '@/lib/api';

type Window = { key: number; weekday: number; start: string; end: string };
type ApiWindow = { weekday: number; startMinute: number; endMinute: number };
type TimeOff = { id: string; startsAt: string; endsAt: string; allDay: boolean; reason: string | null };
type TimeOffList = { timeZone: string; items: TimeOff[] };

const MIDNIGHT_END = 1440;

// "09:30" -> 570. The end of day is written 00:00 in the form and sent as 1440 (D-150).
function toMinutes(value: string, isEnd: boolean): number {
  const [h, m] = value.split(':').map(Number);
  const minutes = h * 60 + m;
  return isEnd && minutes === 0 ? MIDNIGHT_END : minutes;
}

function toInput(minutes: number): string {
  const wrapped = minutes % 1440;
  return `${String(Math.floor(wrapped / 60)).padStart(2, '0')}:${String(wrapped % 60).padStart(2, '0')}`;
}

// The doctor's weekly hours and days off (D-147 to D-150). Times are clinic time.
// A super admin passes the doctor's user id to edit another doctor's hours (D-366).
export function ScheduleScreen({ doctorUserId }: { doctorUserId?: string } = {}) {
  const t = useTranslations('schedule');
  const base = doctorUserId ? `/admin/doctors/${doctorUserId}` : '/doctor';
  const locale = useLocale();
  const dayNames = t.raw('days') as string[];
  const keyCounter = useRef(0);
  const nextKey = () => ++keyCounter.current;

  const [windows, setWindows] = useState<Window[] | null>(null);
  const [timeOff, setTimeOff] = useState<TimeOffList | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [scheduleBusy, setScheduleBusy] = useState(false);
  const [scheduleSaved, setScheduleSaved] = useState(false);
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [timeOffBusy, setTimeOffBusy] = useState(false);
  const [timeOffError, setTimeOffError] = useState<string | null>(null);
  const [allDay, setAllDay] = useState(true);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [schedule, offs] = await Promise.all([
        apiFetch<{ windows: ApiWindow[] }>(`${base}/schedule`),
        apiFetch<TimeOffList>(`${base}/time-off`),
      ]);
      setWindows(
        schedule.windows.map((w) => ({
          key: nextKey(),
          weekday: w.weekday,
          start: toInput(w.startMinute),
          end: toInput(w.endMinute),
        })),
      );
      setTimeOff(offs);
      setLoadError(null);
    } catch {
      setLoadError(t('errors.load'));
    }
  }, [t, base]);

  useEffect(() => {
    void load();
  }, [load]);

  function updateWindow(key: number, patch: Partial<Window>) {
    setWindows((current) => current?.map((w) => (w.key === key ? { ...w, ...patch } : w)) ?? null);
  }

  function addWindow(weekday: number) {
    setScheduleSaved(false);
    setWindows((current) => [...(current ?? []), { key: nextKey(), weekday, start: '09:00', end: '17:00' }]);
  }

  function removeWindow(key: number) {
    setScheduleSaved(false);
    setWindows((current) => current?.filter((w) => w.key !== key) ?? null);
  }

  async function onSaveSchedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!windows) return;
    setScheduleError(null);
    setScheduleSaved(false);
    setScheduleBusy(true);
    try {
      const body = {
        windows: windows.map((w) => ({
          weekday: w.weekday,
          startMinute: toMinutes(w.start, false),
          endMinute: toMinutes(w.end, true),
        })),
      };
      const saved = await apiFetch<{ windows: ApiWindow[] }>(`${base}/schedule`, { method: 'PUT', body });
      setWindows(
        saved.windows.map((w) => ({ key: nextKey(), weekday: w.weekday, start: toInput(w.startMinute), end: toInput(w.endMinute) })),
      );
      setScheduleSaved(true);
    } catch (err) {
      setScheduleError(err instanceof ApiError && err.status === 400 ? t('errors.invalid') : t('errors.network'));
    } finally {
      setScheduleBusy(false);
    }
  }

  async function onAddTimeOff(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setTimeOffError(null);
    setTimeOffBusy(true);
    try {
      const body = {
        date: String(data.get('date') ?? ''),
        allDay,
        startMinute: allDay ? null : toMinutes(String(data.get('start') ?? ''), false),
        endMinute: allDay ? null : toMinutes(String(data.get('end') ?? ''), true),
        reason: String(data.get('reason') ?? '').trim() || null,
      };
      await apiFetch(`${base}/time-off`, { method: 'POST', body });
      form.reset();
      setAllDay(true);
      setTimeOff(await apiFetch<TimeOffList>(`${base}/time-off`));
    } catch (err) {
      setTimeOffError(err instanceof ApiError && err.status === 400 ? t('errors.timeOff') : t('errors.network'));
    } finally {
      setTimeOffBusy(false);
    }
  }

  async function onRemoveTimeOff(id: string) {
    setRemovingId(id);
    setTimeOffError(null);
    try {
      await apiFetch(`${base}/time-off/${id}`, { method: 'DELETE' });
      setTimeOff(await apiFetch<TimeOffList>(`${base}/time-off`));
    } catch {
      setTimeOffError(t('errors.network'));
    } finally {
      setRemovingId(null);
    }
  }

  function formatRange(item: TimeOff): string {
    if (!timeOff) return '';
    const zone = timeOff.timeZone;
    if (item.allDay) {
      return new Intl.DateTimeFormat(locale, { timeZone: zone, dateStyle: 'medium' }).format(new Date(item.startsAt));
    }
    const day = new Intl.DateTimeFormat(locale, { timeZone: zone, dateStyle: 'medium' });
    const time = new Intl.DateTimeFormat(locale, { timeZone: zone, timeStyle: 'short', hour12: true });
    return `${day.format(new Date(item.startsAt))} · ${time.format(new Date(item.startsAt))} – ${time.format(new Date(item.endsAt))}`;
  }

  if (loadError) {
    return (
      <p role="alert" className="text-destructive">
        {loadError}
      </p>
    );
  }
  if (!windows || !timeOff) {
    return <TimelineSkeleton label={t('loading')} rows={5} />;
  }

  const inputClass = 'h-10 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none';

  return (
    <section className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold text-navy">{t('title')}</h1>
        <p className="text-muted-foreground">{t('subtitle')}</p>
      </div>

      <form onSubmit={onSaveSchedule} className="flex flex-col gap-4 rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5">
        <h2 className="text-lg font-semibold text-navy">{t('weeklyTitle')}</h2>
        <ul className="flex flex-col gap-4">
          {dayNames.map((dayName, weekday) => {
            const dayWindows = windows.filter((w) => w.weekday === weekday);
            return (
              <li key={weekday} className="flex flex-col gap-2 border-b pb-4 last:border-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="w-24 font-medium">{dayName}</span>
                  {dayWindows.length === 0 && <span className="text-sm text-muted-foreground">{t('dayOff')}</span>}
                  <Button type="button" size="sm" variant="outline" onClick={() => addWindow(weekday)}>
                    {t('addWindow')}
                  </Button>
                </div>
                {dayWindows.map((w) => (
                  <div key={w.key} className="flex flex-wrap items-center gap-2 ps-6 text-sm">
                    <label className="flex items-center gap-1">
                      {t('from')}
                      <input type="time" dir="ltr" required value={w.start} onChange={(e) => updateWindow(w.key, { start: e.target.value })} className={inputClass} />
                    </label>
                    <label className="flex items-center gap-1">
                      {t('to')}
                      <input type="time" dir="ltr" required value={w.end} onChange={(e) => updateWindow(w.key, { end: e.target.value })} className={inputClass} />
                    </label>
                    <Button type="button" size="sm" variant="outline" onClick={() => removeWindow(w.key)}>
                      {t('removeWindow')}
                    </Button>
                  </div>
                ))}
              </li>
            );
          })}
        </ul>
        <p className="text-xs text-muted-foreground">{t('endHint')}</p>
        <div className="flex flex-col gap-2">
          <Button type="submit" disabled={scheduleBusy} className="w-fit">
            {scheduleBusy ? t('saving') : t('save')}
          </Button>
          {scheduleSaved && (
            <p role="status" className="text-sm text-muted-foreground">
              {t('saved')}
            </p>
          )}
          {scheduleError && (
            <p role="alert" className="text-sm text-destructive">
              {scheduleError}
            </p>
          )}
        </div>
      </form>

      <div className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-navy">{t('timeOffTitle')}</h2>

        <form onSubmit={onAddTimeOff} className="grid gap-4 rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5 sm:grid-cols-2">
          <h3 className="font-medium sm:col-span-2">{t('timeOffNew')}</h3>
          <label className="flex flex-col gap-1 text-sm">
            {t('date')}
            <input name="date" type="date" dir="ltr" required className={inputClass} />
          </label>
          <label className="flex items-center gap-2 self-end text-sm">
            <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} />
            {t('allDay')}
          </label>
          {!allDay && (
            <>
              <label className="flex flex-col gap-1 text-sm">
                {t('from')}
                <input name="start" type="time" dir="ltr" required className={inputClass} />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                {t('to')}
                <input name="end" type="time" dir="ltr" required className={inputClass} />
              </label>
            </>
          )}
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            {t('reason')}
            <input name="reason" maxLength={200} className={inputClass} />
          </label>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={timeOffBusy} className="w-fit">
              {timeOffBusy ? t('adding') : t('add')}
            </Button>
          </div>
        </form>

        {timeOffError && (
          <p role="alert" className="text-sm text-destructive">
            {timeOffError}
          </p>
        )}

        {timeOff.items.length === 0 ? (
          <p className="text-muted-foreground">{t('empty')}</p>
        ) : (
          <ul className="flex flex-col divide-y rounded-2xl border bg-card shadow-sm shadow-navy/5">
            {timeOff.items.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                <div className="flex flex-col">
                  <span>{formatRange(item)}</span>
                  {item.reason && <span className="text-muted-foreground">{item.reason}</span>}
                </div>
                <Button size="sm" variant="outline" disabled={removingId === item.id} onClick={() => onRemoveTimeOff(item.id)}>
                  {t('remove')}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
