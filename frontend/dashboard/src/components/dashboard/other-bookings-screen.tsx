'use client';

import { useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Ticket } from 'lucide-react';
import { SectionTitle } from '@/components/dashboard/section-title';
import { JumpingDots } from '@/components/dashboard/jumping-dots';
import { DeskButton } from '@/components/dashboard/desk-button';
import { cn } from '@/lib/utils';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiFetch } from '@/lib/api';

type OtherBooking = {
  id: string;
  createdAt: string;
  fullName: string;
  phone: string;
  signedIn: boolean;
  offerTitleAr: string;
  offerTitleEn: string;
  offerDescriptionAr: string;
  offerDescriptionEn: string;
  price: number;
  /** Lab offers booked by a guest: the gender and the tests with their prices (D-353). */
  gender: 'male' | 'female' | null;
  labTests: { nameAr: string; nameEn: string; normalPrice: number; finalPrice: number }[];
  /** Doctor offers booked by a guest (D-355): the doctor, the window picked, and whether the desk confirmed it. */
  doctorName: string | null;
  windowStartsAt: string | null;
  windowEndsAt: string | null;
  confirmed: boolean;
};

type ListResponse = { timeZone: string; items: OtherBooking[] };

// Rows per table page. Same as the bookings page.
const PAGE_SIZE = 10;
const FIELD =
  'h-11 rounded-2xl border border-primary/30 bg-card px-3 text-navy shadow-sm shadow-navy/5 transition hover:border-primary focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/15 focus-visible:outline-none';

// Today's date as YYYY-MM-DD, from the browser's clock.
function todayString(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * The bookings of general offers (card 3, 24 Dec), one day at a time. Shows only the general offers, not doctor
 * visits or lab tests. Search, filters and paging work like the bookings page.
 */
export function OtherBookingsScreen() {
  const t = useTranslations('otherBookings');
  const locale = useLocale();
  const [day, setDay] = useState(todayString());
  const [data, setData] = useState<ListResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [offerFilter, setOfferFilter] = useState('all');
  const [accountFilter, setAccountFilter] = useState<'all' | 'signed-in' | 'guest'>('all');
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [confirming, setConfirming] = useState<string | null>(null);

  useEffect(() => {
    setData(null);
    apiFetch<ListResponse>(`/staff/offer-bookings?date=${day}`)
      .then((res) => {
        setData(res);
        setError(null);
      })
      .catch(() => setError(t('errors.load')));
  }, [day, t, reload]);

  // The desk confirms a guest's doctor offer booking (D-355). The row stays, with its confirmed mark.
  async function confirmDoctor(id: string) {
    setConfirming(id);
    try {
      await apiFetch(`/staff/doctor-offer-bookings/${id}/confirm`, { method: 'POST' });
      setReload((n) => n + 1);
    } catch {
      setError(t('errors.confirm'));
    } finally {
      setConfirming(null);
    }
  }

  // Back to the first page whenever the day or a filter changes.
  useEffect(() => {
    setPage(1);
  }, [day, query, offerFilter, accountFilter]);

  const timeOnly = useMemo(
    () =>
      new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
        timeZone: data?.timeZone,
      }),
    [locale, data?.timeZone],
  );
  const offerName = (item: OtherBooking) => (locale === 'ar' ? item.offerTitleAr : item.offerTitleEn);
  const offerDescription = (item: OtherBooking) =>
    locale === 'ar' ? item.offerDescriptionAr : item.offerDescriptionEn;

  // The offers on this day, for the offer filter. Keyed by the English title, shown in the current language.
  const offers = useMemo(() => {
    const seen = new Map<string, string>();
    for (const item of data?.items ?? []) {
      seen.set(item.offerTitleEn, locale === 'ar' ? item.offerTitleAr : item.offerTitleEn);
    }
    return [...seen.entries()];
  }, [data, locale]);

  // Bookings after the filters. Search matches the name, or the phone digits.
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const digits = q.replace(/\D/g, '');
    return (data?.items ?? []).filter((item) => {
      if (offerFilter !== 'all' && item.offerTitleEn !== offerFilter) return false;
      if (accountFilter === 'signed-in' && !item.signedIn) return false;
      if (accountFilter === 'guest' && item.signedIn) return false;
      if (q === '') return true;
      return (
        item.fullName.toLowerCase().includes(q) ||
        (digits.length >= 4 && item.phone.replace(/\D/g, '').includes(digits))
      );
    });
  }, [data, query, offerFilter, accountFilter]);

  // Only PAGE_SIZE bookings are shown per table page. The filters apply before paging.
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageStart = (currentPage - 1) * PAGE_SIZE;
  const pageItems = filtered.slice(pageStart, pageStart + PAGE_SIZE);

  const money = useMemo(
    () => new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', { style: 'currency', currency: 'EGP' }),
    [locale],
  );
  const time = useMemo(
    () =>
      new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: data?.timeZone,
      }),
    [locale, data?.timeZone],
  );

  return (
    <section className="flex flex-col gap-6">
      <div>
        <SectionTitle as="h1" icon={Ticket}>
          {t('title')}
        </SectionTitle>
        <p className="text-muted-foreground">{t('subtitle')}</p>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <label className="flex flex-col gap-1.5 text-sm font-medium text-navy">
          {t('day')}
          <input
            type="date"
            dir="ltr"
            value={day}
            onChange={(e) => e.target.value && setDay(e.target.value)}
            className={cn(FIELD, 'w-56 cursor-pointer')}
          />
        </label>
      </div>

      {data && data.items.length > 0 && (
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
            {t('filters.offer')}
            <select value={offerFilter} onChange={(e) => setOfferFilter(e.target.value)} className={cn(FIELD, 'cursor-pointer')}>
              <option value="all">{t('filters.all')}</option>
              {offers.map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-navy">
            {t('filters.bookedAs')}
            <select
              value={accountFilter}
              onChange={(e) => setAccountFilter(e.target.value as 'all' | 'signed-in' | 'guest')}
              className={cn(FIELD, 'cursor-pointer')}
            >
              <option value="all">{t('filters.all')}</option>
              <option value="signed-in">{t('signedIn')}</option>
              <option value="guest">{t('guest')}</option>
            </select>
          </label>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {data === null && !error && <JumpingDots label={t('loading')} />}

      {data && data.items.length === 0 && <p className="text-muted-foreground">{t('empty')}</p>}

      {data && data.items.length > 0 && filtered.length === 0 && (
        <p className="py-8 text-center text-muted-foreground">{t('filters.noMatches')}</p>
      )}

      {data && filtered.length > 0 && (
        <Table className="min-w-[52rem]">
          <TableHeader>
            <TableRow>
              <TableHead>{t('columns.time')}</TableHead>
              <TableHead>{t('columns.name')}</TableHead>
              <TableHead>{t('columns.phone')}</TableHead>
              <TableHead>{t('columns.offer')}</TableHead>
              <TableHead>{t('columns.price')}</TableHead>
              <TableHead>{t('columns.bookedAs')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pageItems.map((item) => (
              <TableRow key={item.id} className="hover:bg-primary/15">
                <TableCell dir="ltr" className="whitespace-nowrap">
                  {time.format(new Date(item.createdAt))}
                </TableCell>
                <TableCell className="font-medium">{item.fullName}</TableCell>
                <TableCell dir="ltr" className="font-mono">
                  {item.phone}
                </TableCell>
                <TableCell>
                  <p className="font-medium">{offerName(item)}</p>
                  <p className="text-sm text-muted-foreground">{offerDescription(item)}</p>
                  {item.doctorName && item.windowStartsAt && item.windowEndsAt && (
                    <div className="mt-1 text-sm">
                      <p>
                        {t('doctorTitle', { doctor: item.doctorName })}
                        {item.gender ? ` · ${t(`genders.${item.gender}`)}` : ''}
                      </p>
                      <p dir="ltr">
                        {t('windowRange', {
                          from: timeOnly.format(new Date(item.windowStartsAt)),
                          to: timeOnly.format(new Date(item.windowEndsAt)),
                        })}
                      </p>
                    </div>
                  )}
                  {item.labTests.length > 0 && (
                    <div className="mt-1 text-sm">
                      <p>
                        {t('labTestsTitle')}
                        {item.gender ? ` · ${t(`genders.${item.gender}`)}` : ''}
                      </p>
                      <ul>
                        {item.labTests.map((test) => (
                          <li key={test.nameEn} dir="ltr">
                            {locale === 'ar' ? test.nameAr : test.nameEn} · {test.finalPrice.toFixed(2)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </TableCell>
                <TableCell>{money.format(item.price)}</TableCell>
                <TableCell>
                  <p>{item.signedIn ? t('signedIn') : t('guest')}</p>
                  {item.doctorName &&
                    (item.confirmed ? (
                      <p className="text-sm text-muted-foreground">{t('confirmed')}</p>
                    ) : (
                      <button
                        type="button"
                        disabled={confirming === item.id}
                        onClick={() => void confirmDoctor(item.id)}
                        className="mt-1 rounded-xl border border-primary/40 px-3 py-1 text-sm font-medium text-navy hover:border-primary disabled:opacity-50"
                      >
                        {confirming === item.id ? t('confirming') : t('confirm')}
                      </button>
                    ))}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {filtered.length > PAGE_SIZE && (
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
    </section>
  );
}
