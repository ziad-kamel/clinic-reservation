'use client';

import { JumpingDots } from '@/components/dashboard/jumping-dots';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { DeskButton } from '@/components/dashboard/desk-button';
import { ScrambleText } from '@/components/dashboard/scramble-text';
import { SectionTitle } from '@/components/dashboard/section-title';
import { CalendarCheck, CalendarDays } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PaymentDialog, ReceiptSheet, type PriceBreakdown, type Receipt } from '@/components/dashboard/payment-dialog';
import { Panel } from '@/components/dashboard/desk-booking';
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

// One colour per booking status, so the desk can read the board at a glance.
const STATUS_STYLE: Record<DeskItem['status'], string> = {
  pending: 'bg-amber-100 text-amber-900',
  confirmed: 'bg-emerald-100 text-emerald-900',
  completed: 'bg-sky-100 text-sky-900',
  cancelled: 'bg-rose-100 text-rose-900',
  no_show: 'bg-slate-200 text-slate-800',
};

// Rows per table page, and the status options for the filter.
const PAGE_SIZE = 10;
const STATUSES: DeskItem['status'][] = ['pending', 'confirmed', 'completed', 'cancelled', 'no_show'];
const FIELD =
  'h-11 rounded-2xl border border-primary/30 bg-card px-3 text-navy shadow-sm shadow-navy/5 transition hover:border-primary focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/15 focus-visible:outline-none';

// Today's date in clinic-friendly YYYY-MM-DD, from the browser's clock.
function todayString(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// embedded: shown on the staff home page (V1.1-6), so the page title is left out there.
export function BookingsScreen({ embedded = false }: { embedded?: boolean } = {}) {
  const t = useTranslations('bookings');
  const tPayment = useTranslations('payment');
  const locale = useLocale();
  const [date, setDate] = useState<string>(todayString);
  const [day, setDay] = useState<ListResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [paying, setPaying] = useState<DeskItem | null>(null);
  // The booking whose time is being changed (D-287).
  const [changing, setChanging] = useState<string | null>(null);
  // Search and filters for the day table (name, phone, doctor, status), and the table page.
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | DeskItem['status']>('all');
  const [doctorFilter, setDoctorFilter] = useState('all');
  const [page, setPage] = useState(1);
  // True while the day's bookings are being fetched. The table gives way to the jumping dots.
  const [fetching, setFetching] = useState(false);
  // The receipt of one row, shown to print. Loaded from the same endpoint the payment dialog uses.
  const [rowReceipt, setRowReceipt] = useState<Receipt | null>(null);
  const [rowReceiptBusy, setRowReceiptBusy] = useState<string | null>(null);
  const [rowReceiptError, setRowReceiptError] = useState<string | null>(null);

  // Back to the first page whenever the day or a filter changes.
  useEffect(() => {
    setPage(1);
  }, [date, query, statusFilter, doctorFilter]);

  const load = useCallback(async () => {
    setFetching(true);
    try {
      const dayRes = await apiFetch<ListResponse>(`/staff/appointments?date=${date}`);
      setDay(dayRes);
      setLoadError(null);
    } catch {
      setLoadError(t('errors.load'));
    } finally {
      setFetching(false);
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

  async function openRowReceipt(item: DeskItem) {
    setRowReceiptError(null);
    setRowReceiptBusy(item.id);
    try {
      setRowReceipt(await apiFetch<Receipt>(`/staff/appointments/${item.id}/receipt`));
    } catch {
      setRowReceiptError(t('errors.receipt'));
    } finally {
      setRowReceiptBusy(null);
    }
  }

  const changingItem = day?.items.find((i) => i.id === changing) ?? null;

  // Doctors that have bookings on this day, for the doctor filter.
  const doctors = useMemo(() => {
    const map = new Map<string, string>();
    for (const i of day?.items ?? []) map.set(i.doctor.id, i.doctor.name);
    return [...map.entries()];
  }, [day]);

  // Bookings after the filters. Search matches the patient name, the doctor name, or the phone digits.
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const digits = q.replace(/\D/g, '');
    return (day?.items ?? []).filter((i) => {
      if (statusFilter !== 'all' && i.status !== statusFilter) return false;
      if (doctorFilter !== 'all' && i.doctor.id !== doctorFilter) return false;
      if (!q) return true;
      return (
        i.patient.name.toLowerCase().includes(q) ||
        i.doctor.name.toLowerCase().includes(q) ||
        (digits.length > 0 && i.patient.phone.replace(/\D/g, '').includes(digits))
      );
    });
  }, [day, query, statusFilter, doctorFilter]);

  // Only PAGE_SIZE bookings are shown per table page. The filters apply before paging.
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageStart = (currentPage - 1) * PAGE_SIZE;
  const pageItems = filtered.slice(pageStart, pageStart + PAGE_SIZE);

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
        {item.status !== 'cancelled' && (
          <DeskButton
            size="sm"
            variant="outline"
            disabled={isBusy || rowReceiptBusy === item.id}
            onClick={() => openRowReceipt(item)}
          >
            {rowReceiptBusy === item.id ? t('actions.printing') : t('actions.printReceipt')}
          </DeskButton>
        )}
        {!HIDE_1_1_FEATURES && item.actions.pay && (
          <DeskButton size="sm" disabled={isBusy} onClick={() => setPaying(item)}>
            {t('actions.pay')}
          </DeskButton>
        )}
        {item.actions.confirm && (
          <DeskButton size="sm" disabled={isBusy} onClick={() => run(item, 'confirm')}>
            {t('actions.confirm')}
          </DeskButton>
        )}
        {canMove(item) && (
          <DeskButton
            size="sm"
            variant="outline"
            disabled={isBusy}
            onClick={() => setChanging(changing === item.id ? null : item.id)}
          >
            {t('actions.changeTime')}
          </DeskButton>
        )}
        {item.actions.noShow && (
          <DeskButton
            size="sm"
            variant="outline"
            disabled={isBusy}
            onClick={() => run(item, 'no-show')}
          >
            {t('actions.noShow')}
          </DeskButton>
        )}
        {item.actions.cancel && (
          <DeskButton size="sm" variant="outline" disabled={isBusy} onClick={() => run(item, 'cancel')}>
            {t('actions.cancel')}
          </DeskButton>
        )}
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-8">
      {rowReceipt && (
        <Panel title={tPayment('receipt.title')} onClose={() => setRowReceipt(null)}>
          <ReceiptSheet receipt={rowReceipt} />
          <div className="flex gap-2 print:hidden">
            <DeskButton onClick={() => window.print()}>{t('actions.printNow')}</DeskButton>
            <DeskButton variant="outline" onClick={() => setRowReceipt(null)}>{t('actions.close')}</DeskButton>
          </div>
        </Panel>
      )}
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
          <SectionTitle as="h1" icon={CalendarCheck}>{t('title')}</SectionTitle>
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
      {rowReceiptError && (
        <p role="alert" className="text-sm text-destructive">
          {rowReceiptError}
        </p>
      )}

      <section aria-labelledby="day-title" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionTitle id="day-title" icon={CalendarDays}>{t('day.title')}</SectionTitle>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-navy">
            {t('day.date')}
            <span className="relative">
              <CalendarDays aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-primary" />
              <input
                type="date"
                dir="ltr"
                value={date}
                onChange={(e) => e.target.value && setDate(e.target.value)}
                className="h-11 w-56 cursor-pointer rounded-2xl border border-primary/30 bg-card ps-10 pe-3 text-navy shadow-sm shadow-navy/5 transition hover:border-primary hover:shadow-md focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/15 focus-visible:outline-none [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-60 [&::-webkit-calendar-picker-indicator]:transition hover:[&::-webkit-calendar-picker-indicator]:opacity-100"
              />
            </span>
          </label>
        </div>

        {day && day.items.length > 0 && (
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex min-w-56 flex-1 flex-col gap-1.5 text-sm font-medium text-navy">
              {t('filters.search')}
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('filters.searchPlaceholder')}
                className={cn(FIELD, 'w-full')}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium text-navy">
              {t('filters.status')}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | DeskItem['status'])}
                className={cn(FIELD, 'cursor-pointer')}
              >
                <option value="all">{t('filters.all')}</option>
                {STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {statusLabel(st)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium text-navy">
              {t('filters.doctor')}
              <select
                value={doctorFilter}
                onChange={(e) => setDoctorFilter(e.target.value)}
                className={cn(FIELD, 'cursor-pointer')}
              >
                <option value="all">{t('filters.all')}</option>
                {doctors.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {(day === null || fetching) && <JumpingDots label={t('loading')} />}
        {!fetching && day && day.items.length === 0 && (
          <p className="py-10 text-center text-xl font-medium text-muted-foreground">
            <ScrambleText text={t('day.empty')} />
          </p>
        )}

        {!fetching && day && day.items.length > 0 && filtered.length === 0 && (
          <p className="py-8 text-center text-muted-foreground">{t('filters.noMatches')}</p>
        )}

        {!fetching && day && filtered.length > 0 && (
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
              {pageItems.map((item) => (
                <TableRow key={item.id} className="hover:bg-primary/15">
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
                    <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', STATUS_STYLE[item.status])}>
                      {statusLabel(item.status)}
                    </span>
                  </TableCell>
                  <TableCell>{renderActions(item)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        {!fetching && filtered.length > PAGE_SIZE && (
          <nav aria-label={t('page.label')} className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <span className="text-muted-foreground">
              {t('page.showing', {
                from: pageStart + 1,
                to: Math.min(pageStart + PAGE_SIZE, filtered.length),
                total: filtered.length,
              })}
            </span>
            <div className="flex items-center gap-2">
              <DeskButton size="sm" variant="outline" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>
                {t('page.previous')}
              </DeskButton>
              <span className="px-2 font-medium text-navy">{t('page.of', { current: currentPage, total: pageCount })}</span>
              <DeskButton
                size="sm"
                variant="outline"
                disabled={currentPage >= pageCount}
                onClick={() => setPage(currentPage + 1)}
              >
                {t('page.next')}
              </DeskButton>
            </div>
          </nav>
        )}

        {changingItem && (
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
        )}
      </section>
    </section>
  );
}
