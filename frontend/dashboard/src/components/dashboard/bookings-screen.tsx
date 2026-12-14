'use client';

import { ListRowsSkeleton } from './loading-shapes';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { PaymentDialog, type PriceBreakdown } from '@/components/dashboard/payment-dialog';
import { ChangeTimePanel } from '@/components/dashboard/change-time-panel';
import { apiFetch, ApiError } from '@/lib/api';
import { HIDE_1_1_FEATURES } from '@/lib/version';

// Shape returned by GET /staff/appointments. The complaint is never sent to the desk (FR-S5).
type DeskItem = {
  id: string;
  startsAt: string;
  endsAt: string;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';
  kind: 'appointment' | 'consultation';
  queueNumber: number | null;
  finalPrice: number;
  breakdown: PriceBreakdown;
  doctor: { id: string; name: string };
  patient: { id: string; name: string; phone: string };
  paid: boolean;
  actions: { confirm: boolean; cancel: boolean; noShow: boolean; pay: boolean };
};

type ListResponse = { timeZone: string; items: DeskItem[] };

type Action = 'confirm' | 'cancel' | 'no-show';

// Today's date in clinic-friendly YYYY-MM-DD, from the browser's clock.
function todayString(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// embedded: shown on the staff home page (V1.1-6), so the page title is left out there.
export function BookingsScreen({ embedded = false }: { embedded?: boolean } = {}) {
  const t = useTranslations('bookings');
  const locale = useLocale();
  const [date, setDate] = useState<string>(todayString);
  const [day, setDay] = useState<ListResponse | null>(null);
  const [pending, setPending] = useState<ListResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [paying, setPaying] = useState<DeskItem | null>(null);
  // The booking whose time is being changed (D-287).
  const [changing, setChanging] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [dayRes, pendingRes] = await Promise.all([
        apiFetch<ListResponse>(`/staff/appointments?date=${date}`),
        apiFetch<ListResponse>('/staff/appointments?status=pending'),
      ]);
      setDay(dayRes);
      setPending(pendingRes);
      setLoadError(null);
    } catch {
      setLoadError(t('errors.load'));
    }
  }, [date, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const timeFormat = useMemo(
    () => (zone: string) =>
      new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
        hour: '2-digit', hour12: true,
        minute: '2-digit',
        timeZone: zone,
      }),
    [locale],
  );

  // Groups the day's bookings by doctor, keeping the time order inside each group.
  const byDoctor = useMemo(() => {
    const groups = new Map<string, { name: string; items: DeskItem[] }>();
    for (const item of day?.items ?? []) {
      const group = groups.get(item.doctor.id) ?? { name: item.doctor.name, items: [] };
      group.items.push(item);
      groups.set(item.doctor.id, group);
    }
    return [...groups.entries()];
  }, [day]);

  async function run(item: DeskItem, action: Action) {
    setActionError(null);
    setBusy(item.id);
    try {
      await apiFetch(`/staff/appointments/${item.id}/${action}`, { method: 'POST' });
      await load();
    } catch (err) {
      setActionError(explain(err));
    } finally {
      setBusy(null);
    }
  }

  function explain(err: unknown): string {
    if (err instanceof ApiError) {
      if (err.status === 409) return t('errors.conflict');
      if (err.status === 403) return t('errors.forbidden');
      if (err.status === 404) return t('errors.notFound');
    }
    return t('errors.network');
  }

  // A booking can move while it is pending or confirmed and has not started yet (the server checks this too).
  function canMove(item: DeskItem) {
    return (item.status === 'pending' || item.status === 'confirmed') && new Date(item.startsAt) > new Date();
  }

  function statusLabel(status: DeskItem['status']) {
    return t(`status.${status === 'no_show' ? 'noShow' : status}`);
  }

  function renderActions(item: DeskItem) {
    const isBusy = busy === item.id;
    return (
      <div className="flex flex-wrap gap-2">
        {!HIDE_1_1_FEATURES && item.actions.pay && (
          <Button size="sm" disabled={isBusy} onClick={() => setPaying(item)}>
            {t('actions.pay')}
          </Button>
        )}
        {item.actions.confirm && (
          <Button size="sm" disabled={isBusy} onClick={() => run(item, 'confirm')}>
            {t('actions.confirm')}
          </Button>
        )}
        {canMove(item) && (
          <Button
            size="sm"
            variant="outline"
            disabled={isBusy}
            onClick={() => setChanging(changing === item.id ? null : item.id)}
          >
            {t('actions.changeTime')}
          </Button>
        )}
        {item.actions.noShow && (
          <Button
            size="sm"
            variant="outline"
            disabled={isBusy}
            onClick={() => run(item, 'no-show')}
          >
            {t('actions.noShow')}
          </Button>
        )}
        {item.actions.cancel && (
          <Button size="sm" variant="outline" disabled={isBusy} onClick={() => run(item, 'cancel')}>
            {t('actions.cancel')}
          </Button>
        )}
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-8">
      {paying && (
        <PaymentDialog
          visit={{ id: paying.id, patientName: paying.patient.name, breakdown: paying.breakdown }}
          onClose={() => {
            setPaying(null);
            void load();
          }}
        />
      )}
      {!embedded && (
        <div>
          <h1 className="text-2xl font-semibold text-navy">{t('title')}</h1>
          <p className="text-muted-foreground">{t('subtitle')}</p>
        </div>
      )}

      {loadError && (
        <p role="alert" className="text-sm text-destructive">
          {loadError}
        </p>
      )}
      {actionError && (
        <p role="alert" className="text-sm text-destructive">
          {actionError}
        </p>
      )}

      <section aria-labelledby="pending-title" className="flex flex-col gap-3">
        <h2 id="pending-title" className="text-lg font-semibold text-navy">
          {t('pending.title')}
        </h2>
        {pending === null && <ListRowsSkeleton label={t('loading')} count={3} />}
        {pending && pending.items.length === 0 && (
          <p className="text-muted-foreground">{t('pending.empty')}</p>
        )}
        {pending && pending.items.length > 0 && (
          <ul className="flex flex-col divide-y rounded-2xl border bg-card shadow-sm shadow-navy/5">
            {pending.items.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
              >
                <div className="flex flex-col gap-1">
                  <span className="font-medium">{item.patient.name}</span>
                  <span className="text-muted-foreground">
                    {item.doctor.name} ·{' '}
                    <span dir="ltr">
                      {timeFormat(pending.timeZone).format(new Date(item.startsAt))}
                    </span>
                    {' · '}
                    {t(`kind.${item.kind}`)}
                    {item.queueNumber !== null && <> · {t('queue', { number: item.queueNumber })}</>}
                    {' · '}
                    <span dir="ltr">
                      {new Date(item.startsAt).toLocaleDateString(
                        locale === 'ar' ? 'ar-EG' : 'en-GB',
                        { timeZone: pending.timeZone },
                      )}
                    </span>
                  </span>
                </div>
                {renderActions(item)}
                {changing === item.id && (
                  <ChangeTimePanel
                    appointmentId={item.id}
                    doctorId={item.doctor.id}
                    currentStartsAt={item.startsAt}
                    onDone={() => {
                      setChanging(null);
                      void load();
                    }}
                    onClose={() => setChanging(null)}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="day-title" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="day-title" className="text-lg font-semibold text-navy">
            {t('day.title')}
          </h2>
          <label className="flex flex-col gap-1 text-sm">
            {t('day.date')}
            <input
              type="date"
              dir="ltr"
              value={date}
              onChange={(e) => e.target.value && setDate(e.target.value)}
              className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
            />
          </label>
        </div>

        {day && byDoctor.length === 0 && <p className="text-muted-foreground">{t('day.empty')}</p>}

        <div className="grid gap-4 lg:grid-cols-2">
          {byDoctor.map(([doctorId, group]) => (
            <article key={doctorId} className="flex flex-col gap-3 rounded-2xl border bg-card p-5 shadow-sm shadow-navy/5">
              <h3 className="font-semibold text-navy">{group.name}</h3>
              <ul className="flex flex-col divide-y text-sm">
                {group.items.map((item) => (
                  <li key={item.id} className="flex flex-col gap-2 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span dir="ltr" className="font-mono">
                        {timeFormat(day!.timeZone).format(new Date(item.startsAt))}
                      </span>
                      <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground">
                        {statusLabel(item.status)}
                      </span>
                    </div>
                    <div>
                      <span>{item.patient.name}</span>{' '}
                      <span dir="ltr" className="text-muted-foreground">
                        {item.patient.phone}
                      </span>
                    </div>
                    {renderActions(item)}
                    {changing === item.id && (
                      <ChangeTimePanel
                        appointmentId={item.id}
                        doctorId={item.doctor.id}
                        currentStartsAt={item.startsAt}
                        onDone={() => {
                          setChanging(null);
                          void load();
                        }}
                        onClose={() => setChanging(null)}
                      />
                    )}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>
    </section>
  );
}
