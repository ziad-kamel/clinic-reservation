'use client';

import { useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiFetch } from '@/lib/api';
import { cn } from '@/lib/utils';

type DayItem = {
  id: string;
  createdAt: string;
  source: string;
  patientName: string;
  patientPhone: string;
  tests: { nameAr: string; nameEn: string }[];
  status: 'waiting' | 'confirmed' | 'guest';
  confirmable: boolean;
  /** A guest booking the front desk has confirmed (D-354). It keeps the guest status. */
  guestConfirmed: boolean;
};
type DayResponse = { date: string; items: DayItem[] };
type StatusFilter = 'all' | 'waiting' | 'confirmed' | 'guest';

const PAGE_SIZE = 10;

// The same colors as the front desk Day board (amber for waiting, like pending; green for confirmed).
const STATUS_STYLE: Record<DayItem['status'], string> = {
  waiting: 'bg-amber-100 text-amber-900',
  confirmed: 'bg-emerald-100 text-emerald-900',
  guest: 'bg-sky-100 text-sky-900',
};

/** Today's date as the browser sees it, YYYY-MM-DD. */
function todayString(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The lab bookings of one day, on the front desk's lab booking page (card F, D-313). Same layout as the Day board. */
export function LabDayBoard() {
  const t = useTranslations('labBooking.day');
  const locale = useLocale();
  const [date, setDate] = useState(todayString);
  const [status, setStatus] = useState<StatusFilter>('all');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<DayResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiFetch<DayResponse>(`/staff/lab-bookings?date=${date}`)
      .then((res) => {
        if (!active) return;
        setData(res);
        setError(null);
      })
      .catch(() => {
        if (active) setError(t('error'));
      });
    return () => {
      active = false;
    };
  }, [date, reload, t]);

  const filtered = useMemo(
    () => (data?.items ?? []).filter((item) => status === 'all' || item.status === status),
    [data, status],
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const rows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const timeFormat = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  const testName = (test: { nameAr: string; nameEn: string }) => (locale === 'ar' ? test.nameAr : test.nameEn);

  async function confirm(item: DayItem) {
    setBusy(item.id);
    try {
      // A guest booking has its own confirm route (D-354). An online booking keeps its own.
      const path = item.source === 'guest_offer' ? 'guest-offer-bookings' : 'lab-bookings';
      await apiFetch(`/staff/${path}/${item.id}/confirm`, { method: 'POST' });
      setReload((n) => n + 1);
    } catch {
      setError(t('confirmFailed'));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section aria-labelledby="lab-day-title" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 id="lab-day-title" className="text-lg font-medium">
          {t('title')}
        </h2>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1.5 text-sm font-medium text-navy">
            {t('date')}
            <input
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-md border bg-background px-3 text-sm font-normal"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-navy">
            {t('filter')}
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as StatusFilter);
                setPage(1);
              }}
              className="h-9 rounded-md border bg-background px-3 text-sm font-normal"
            >
              <option value="all">{t('all')}</option>
              <option value="waiting">{t('status.waiting')}</option>
              <option value="confirmed">{t('status.confirmed')}</option>
              <option value="guest">{t('status.guest')}</option>
            </select>
          </label>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {data === null && !error ? (
        <p className="text-sm text-muted-foreground">{t('loading')}</p>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('empty')}</p>
      ) : (
        <>
          <div className="overflow-x-auto">
            <Table className="min-w-[48rem]">
              <TableHeader>
                <TableRow>
                  <TableHead>{t('columns.patient')}</TableHead>
                  <TableHead>{t('columns.phone')}</TableHead>
                  <TableHead>{t('columns.test')}</TableHead>
                  <TableHead>{t('columns.date')}</TableHead>
                  <TableHead>{t('columns.status')}</TableHead>
                  <TableHead>{t('columns.action')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((item) => (
                  <TableRow key={item.id} className="hover:bg-primary/15">
                    <TableCell className="font-medium">{item.patientName}</TableCell>
                    <TableCell dir="ltr" className="font-mono">
                      {item.patientPhone}
                    </TableCell>
                    <TableCell>{item.tests.map(testName).join(', ')}</TableCell>
                    <TableCell dir="ltr" className="whitespace-nowrap">
                      {timeFormat.format(new Date(item.createdAt))}
                    </TableCell>
                    <TableCell>
                      <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', STATUS_STYLE[item.status])}>
                        {item.guestConfirmed ? t('status.guestConfirmed') : t(`status.${item.status}`)}
                      </span>
                    </TableCell>
                    <TableCell>
                      {item.confirmable ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy === item.id}
                          onClick={() => confirm(item)}
                        >
                          {t('confirm')}
                        </Button>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {pageCount > 1 && (
            <nav aria-label={t('title')} className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <Button variant="outline" size="sm" disabled={current <= 1} onClick={() => setPage(current - 1)}>
                {t('previous')}
              </Button>
              <span>{t('pageOf', { page: current, pageCount })}</span>
              <Button variant="outline" size="sm" disabled={current >= pageCount} onClick={() => setPage(current + 1)}>
                {t('next')}
              </Button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
