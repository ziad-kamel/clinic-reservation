'use client';

import { TableSkeleton } from './loading-shapes';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PaymentDialog, type PriceBreakdown } from '@/components/dashboard/payment-dialog';
import { ChangeTimePanel } from '@/components/dashboard/change-time-panel';
import { DeskButton, DeskRow } from '@/components/dashboard/desk-motion';
import { AnimatePresence, motion } from 'motion/react';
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

// One colour per booking status, so the desk can read the board at a glance.
const STATUS_STYLE: Record<DeskItem['status'], string> = {
  pending: 'bg-amber-100 text-amber-900',
  confirmed: 'bg-emerald-100 text-emerald-900',
  completed: 'bg-sky-100 text-sky-900',
  cancelled: 'bg-rose-100 text-rose-900',
  no_show: 'bg-slate-200 text-slate-800',
};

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
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [paying, setPaying] = useState<DeskItem | null>(null);
  // The booking whose time is being changed (D-287).
  const [changing, setChanging] = useState<string | null>(null);
  // The row whose action just finished, so it can flash once.
  const [doneId, setDoneId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const dayRes = await apiFetch<ListResponse>(`/staff/appointments?date=${date}`);
      setDay(dayRes);
      setLoadError(null);
    } catch {
      setLoadError(t('errors.load'));
    }
  }, [date, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const dateFormat = useMemo(
    () => (zone: string) =>
      new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: zone }),
    [locale],
  );

  const timeFormat = useMemo(
    () => (zone: string) =>
      new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
        hour: '2-digit', hour12: true,
        minute: '2-digit',
        timeZone: zone,
      }),
    [locale],
  );


  async function run(item: DeskItem, action: Action) {
    setActionError(null);
    setBusy(item.id);
    try {
      await apiFetch(`/staff/appointments/${item.id}/${action}`, { method: 'POST' });
      setDoneId(item.id);
      window.setTimeout(() => setDoneId((current) => (current === item.id ? null : current)), 1200);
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

  const changingItem = day?.items.find((i) => i.id === changing) ?? null;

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
          <DeskButton whileHover={{ y: -1 }} whileTap={{ scale: 0.94 }} size="sm" disabled={isBusy} onClick={() => setPaying(item)}>
            {t('actions.pay')}
          </DeskButton>
        )}
        {item.actions.confirm && (
          <DeskButton whileHover={{ y: -1 }} whileTap={{ scale: 0.94 }} size="sm" disabled={isBusy} onClick={() => run(item, 'confirm')}>
            {t('actions.confirm')}
          </DeskButton>
        )}
        {canMove(item) && (
          <DeskButton whileHover={{ y: -1 }} whileTap={{ scale: 0.94 }}
            size="sm"
            variant="outline"
            disabled={isBusy}
            onClick={() => setChanging(changing === item.id ? null : item.id)}
          >
            {t('actions.changeTime')}
          </DeskButton>
        )}
        {item.actions.noShow && (
          <DeskButton whileHover={{ y: -1 }} whileTap={{ scale: 0.94 }}
            size="sm"
            variant="outline"
            disabled={isBusy}
            onClick={() => run(item, 'no-show')}
          >
            {t('actions.noShow')}
          </DeskButton>
        )}
        {item.actions.cancel && (
          <DeskButton whileHover={{ y: -1 }} whileTap={{ scale: 0.94 }} size="sm" variant="outline" disabled={isBusy} onClick={() => run(item, 'cancel')}>
            {t('actions.cancel')}
          </DeskButton>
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

        {day === null && <TableSkeleton label={t('loading')} columns={7} rows={5} minWidth="min-w-[52rem]" />}
        {day && day.items.length === 0 && <p className="text-muted-foreground">{t('day.empty')}</p>}

        {day && day.items.length > 0 && (
          <Table className="min-w-[52rem]">
            <TableHeader>
              <TableRow>
                <TableHead>{t('table.patient')}</TableHead>
                <TableHead>{t('table.phone')}</TableHead>
                <TableHead>{t('table.doctor')}</TableHead>
                <TableHead>{t('table.date')}</TableHead>
                <TableHead>{t('table.time')}</TableHead>
                <TableHead>{t('table.status')}</TableHead>
                <TableHead>{t('table.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {day.items.map((item, index) => (
                <DeskRow
                  key={item.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={
                    doneId === item.id
                      ? { opacity: 1, y: 0, backgroundColor: ['rgba(16, 185, 129, 0.22)', 'rgba(16, 185, 129, 0)'] }
                      : { opacity: 1, y: 0 }
                  }
                  transition={{ duration: 0.28, delay: index * 0.03 }}
                >
                  <TableCell className="font-medium">{item.patient.name}</TableCell>
                  <TableCell dir="ltr" className="font-mono">
                    {item.patient.phone}
                  </TableCell>
                  <TableCell>{item.doctor.name}</TableCell>
                  <TableCell dir="ltr" className="whitespace-nowrap">
                    {dateFormat(day.timeZone).format(new Date(item.startsAt))}
                  </TableCell>
                  <TableCell dir="ltr" className="whitespace-nowrap">
                    {timeFormat(day.timeZone).format(new Date(item.startsAt))}
                  </TableCell>
                  <TableCell>
                    <motion.span
                      key={item.status}
                      initial={{ scale: 0.8, opacity: 0.4 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 18 }}
                      className={cn('inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold', STATUS_STYLE[item.status])}
                    >
                      {statusLabel(item.status)}
                    </motion.span>
                  </TableCell>
                  <TableCell>{renderActions(item)}</TableCell>
                </DeskRow>
              ))}
            </TableBody>
          </Table>
        )}

        <AnimatePresence initial={false}>
          {changingItem && (
            <motion.div
              key={changingItem.id}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="overflow-hidden"
            >
            <ChangeTimePanel
              appointmentId={changingItem.id}
              doctorId={changingItem.doctor.id}
              currentStartsAt={changingItem.startsAt}
              onDone={() => {
                setChanging(null);
                void load();
              }}
              onClose={() => setChanging(null)}
            />
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    </section>
  );
}
