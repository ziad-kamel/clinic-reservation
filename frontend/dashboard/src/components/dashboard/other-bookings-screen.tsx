'use client';

import { useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Ticket } from 'lucide-react';
import { SectionTitle } from '@/components/dashboard/section-title';
import { ListRowsSkeleton } from './loading-shapes';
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
};

type ListResponse = { timeZone: string; items: OtherBooking[] };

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
 * visits or lab tests, in the same table style as the bookings page.
 */
export function OtherBookingsScreen() {
  const t = useTranslations('otherBookings');
  const locale = useLocale();
  const [day, setDay] = useState(todayString());
  const [data, setData] = useState<ListResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setData(null);
    apiFetch<ListResponse>(`/staff/offer-bookings?date=${day}`)
      .then((res) => {
        setData(res);
        setError(null);
      })
      .catch(() => setError(t('errors.load')));
  }, [day, t]);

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

      <label className="flex w-fit flex-col gap-1 text-sm">
        {t('day')}
        <input type="date" dir="ltr" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} className={FIELD} />
      </label>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {data === null && !error && <ListRowsSkeleton label={t('loading')} count={3} />}

      {data && data.items.length === 0 && <p className="text-muted-foreground">{t('empty')}</p>}

      {data && data.items.length > 0 && (
        <Table>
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
            {data.items.map((item) => (
              <TableRow key={item.id}>
                <TableCell>{time.format(new Date(item.createdAt))}</TableCell>
                <TableCell>{item.fullName}</TableCell>
                <TableCell dir="ltr">{item.phone}</TableCell>
                <TableCell>
                  <p className="font-medium">{locale === 'ar' ? item.offerTitleAr : item.offerTitleEn}</p>
                  <p className="text-sm text-muted-foreground">
                    {locale === 'ar' ? item.offerDescriptionAr : item.offerDescriptionEn}
                  </p>
                </TableCell>
                <TableCell>{money.format(item.price)}</TableCell>
                <TableCell>{item.signedIn ? t('signedIn') : t('guest')}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  );
}
