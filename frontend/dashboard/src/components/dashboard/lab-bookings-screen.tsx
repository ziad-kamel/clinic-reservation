'use client';

import { ListRowsSkeleton } from './loading-shapes';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch } from '@/lib/api';
import { LabReceiptDialog } from './lab-receipt-dialog';
import { Link } from '@/i18n/navigation';

type Gender = 'male' | 'female';
type ListItem = {
  id: string;
  createdAt: string;
  source: 'desk' | 'patient';
  patientName: string;
  patientPhone: string;
  patientGender: Gender | null;
  testCount: number;
  finalPrice: number;
  paid: boolean;
  published: boolean;
};
/** A lab test a guest booked from a lab offer card (D-353). Not a lab booking yet. */
type GuestItem = {
  id: string;
  createdAt: string;
  patientName: string;
  patientPhone: string;
  patientGender: Gender | null;
  offerTitleAr: string;
  offerTitleEn: string;
  finalPrice: number;
  tests: { nameAr: string; nameEn: string; normalPrice: number; finalPrice: number }[];
};
type ListResponse = {
  items: ListItem[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
};
type Detail = {
  id: string;
  createdAt: string;
  source: 'desk' | 'patient';
  patient: { fullName: string; phone: string; gender: Gender | null };
  finalPrice: number;
  paid: boolean;
  publishedAt: string | null;
  items: {
    itemId: string;
    value: string | null;
    labTestId: string;
    nameAr: string;
    nameEn: string;
    priceSnapshot: number;
    typeDiscountPercent: number;
    offerDiscountPercent: number | null;
    finalPrice: number;
  }[];
};

// The lab's booked-tests list (card 12.3): every lab booking, newest first. Open a booking to see its tests and prices.
export function LabBookingsScreen() {
  const t = useTranslations('lab');
  const locale = useLocale();
  const [page, setPage] = useState(1);
  const [list, setList] = useState<ListResponse | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guests, setGuests] = useState<GuestItem[] | null>(null);
  // The receipt dialog opens either to record the payment or to print the receipt (card 12.5).
  const [receiptMode, setReceiptMode] = useState<'pay' | 'print' | null>(null);

  useEffect(() => {
    apiFetch<{ items: GuestItem[] }>('/lab/guest-offer-bookings')
      .then((res) => setGuests(res.items))
      .catch(() => setGuests([]));
  }, []);

  useEffect(() => {
    apiFetch<ListResponse>(`/lab/bookings?page=${page}&pageSize=20`)
      .then((res) => {
        setList(res);
        setError(null);
      })
      .catch(() => setError(t('errors.load')));
  }, [page, t]);

  const reloadDetail = useCallback(() => {
    if (!selected) return;
    apiFetch<Detail>(`/lab/bookings/${selected}`)
      .then(setDetail)
      .catch(() => setError(t('errors.detail')));
  }, [selected, t]);

  useEffect(() => {
    if (!selected) {
      setDetail(null);
      return;
    }
    reloadDetail();
  }, [selected, reloadDetail]);

  const money = useMemo(
    () =>
      new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
        style: 'currency',
        currency: 'EGP',
      }),
    [locale],
  );
  const when = useMemo(
    () =>
      new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
    [locale],
  );
  const name = (x: { nameAr: string; nameEn: string }) => (locale === 'ar' ? x.nameAr : x.nameEn);
  const genderLabel = (g: Gender | null) => (g ? t(`gender.${g}`) : t('gender.none'));

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        <p className="text-muted-foreground">{t('subtitle')}</p>
        <Link
          href="/lab/book"
          className="mt-3 inline-flex rounded-md border px-3 py-2 text-sm hover:bg-muted"
        >
          {t('bookTests')}
        </Link>
        <Link
          href="/lab/tests"
          className="mt-3 ms-2 inline-flex rounded-md border px-3 py-2 text-sm hover:bg-muted"
        >
          {t('manageTests')}
        </Link>
        <Link
          href="/lab/reports"
          className="mt-3 ms-2 inline-flex rounded-md border px-3 py-2 text-sm hover:bg-muted"
        >
          {t('pastReports')}
        </Link>
        <Link
          href="/lab/outside"
          className="mt-3 ms-2 inline-flex rounded-md border px-3 py-2 text-sm hover:bg-muted"
        >
          {t('labToLabSheet')}
        </Link>
        <Link
          href="/lab/chronic-diseases"
          className="mt-3 ms-2 inline-flex rounded-md border px-3 py-2 text-sm hover:bg-muted"
        >
          {t('chronicDiseases')}
        </Link>
      </div>

      {guests && guests.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold text-navy">{t('guestOffers.title')}</h2>
          <p className="text-sm text-muted-foreground">{t('guestOffers.hint')}</p>
          <ul className="flex flex-col gap-2">
            {guests.map((g) => (
              <li key={g.id} className="flex flex-col gap-1 rounded-md border bg-card px-4 py-3 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="font-medium">
                    {g.patientName} · <span dir="ltr">{g.patientPhone}</span> · {genderLabel(g.patientGender)}
                  </span>
                  <span className="text-muted-foreground">{when.format(new Date(g.createdAt))}</span>
                </div>
                <span className="text-muted-foreground">{locale === 'ar' ? g.offerTitleAr : g.offerTitleEn}</span>
                <ul>
                  {g.tests.map((test) => (
                    <li key={test.nameEn} className="flex justify-between gap-3">
                      <span>{locale === 'ar' ? test.nameAr : test.nameEn}</span>
                      <span>
                        <span className="me-2 text-muted-foreground line-through">{money.format(test.normalPrice)}</span>
                        {money.format(test.finalPrice)}
                      </span>
                    </li>
                  ))}
                </ul>
                <span className="self-end font-semibold">{money.format(g.finalPrice)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {list === null ? (
        <ListRowsSkeleton label={t('loading')} count={4} />
      ) : list.total === 0 ? (
        <p className="text-sm text-muted-foreground">{t('empty')}</p>
      ) : (
        <>
          <ul className="flex flex-col gap-2">
            {list.items.map((b) => (
              <li key={b.id} className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
                <button
                  type="button"
                  onClick={() => setSelected(b.id)}
                  aria-pressed={selected === b.id}
                  className={`flex flex-1 flex-wrap justify-between gap-2 rounded-md border px-4 py-3 text-start text-sm hover:bg-muted ${selected === b.id ? 'border-primary bg-muted' : 'bg-card'}`}
                >
                  <span className="flex flex-col">
                    <span className="font-medium">{b.patientName}</span>
                    <span dir="ltr" className="text-muted-foreground">
                      {b.patientPhone} · {genderLabel(b.patientGender)}
                    </span>
                  </span>
                  <span className="flex flex-col items-end">
                    <span>{money.format(b.finalPrice)}</span>
                    <span className="text-muted-foreground">
                      {t('testCount', { count: b.testCount })} ·{' '}
                      {when.format(new Date(b.createdAt))} · {t(`source.${b.source}`)}
                    </span>
                    <span className="mt-1 flex gap-2">
                      <span
                        className={`rounded px-2 py-0.5 text-xs ${b.paid ? 'bg-primary/10 text-primary' : 'bg-destructive/10 text-destructive'}`}
                      >
                        {b.paid ? t('paid') : t('notPaid')}
                      </span>
                      {b.published && (
                        <span className="rounded bg-muted px-2 py-0.5 text-xs">{t('published')}</span>
                      )}
                    </span>
                  </span>
                </button>
                {b.paid ? (
                  <Link
                    href={`/lab/results/${b.id}`}
                    className="inline-flex items-center justify-center rounded-md border px-4 py-3 text-sm hover:bg-muted"
                  >
                    {t('enterResults')}
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled
                    title={t('payFirst')}
                    className="inline-flex cursor-not-allowed items-center justify-center rounded-md border px-4 py-3 text-sm opacity-50"
                  >
                    {t('enterResults')}
                  </button>
                )}
              </li>
            ))}
          </ul>

          <div className="flex items-center justify-between text-sm">
            <Button
              variant="outline"
              disabled={list.page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              {t('previous')}
            </Button>
            <span>{t('pageOf', { page: list.page, pageCount: list.pageCount })}</span>
            <Button
              variant="outline"
              disabled={list.page >= list.pageCount}
              onClick={() => setPage((p) => p + 1)}
            >
              {t('next')}
            </Button>
          </div>
        </>
      )}

      {detail && (
        <div className="flex flex-col gap-3 rounded-md border bg-card p-4 text-sm">
          <h2 className="text-lg font-medium">{t('detailTitle')}</h2>
          <p>
            {detail.patient.fullName} · <span dir="ltr">{detail.patient.phone}</span> ·{' '}
            {genderLabel(detail.patient.gender)}
          </p>
          <p className="text-muted-foreground">
            {when.format(new Date(detail.createdAt))} · {t(`source.${detail.source}`)}
          </p>
          <ul className="flex flex-col gap-1">
            {detail.items.map((item) => (
              <li key={item.labTestId} className="flex justify-between gap-3">
                <span>{name(item)}</span>
                <span>
                  {item.offerDiscountPercent !== null || item.typeDiscountPercent > 0 ? (
                    <span className="me-2 text-muted-foreground line-through">
                      {money.format(item.priceSnapshot)}
                    </span>
                  ) : null}
                  {money.format(item.finalPrice)}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex justify-between border-t pt-2 font-medium">
            <span>{t('total')}</span>
            <span>{money.format(detail.finalPrice)}</span>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={() => setReceiptMode('pay')}>
              {t('recordPayment')}
            </Button>
            <Button variant="outline" onClick={() => setReceiptMode('print')}>
              {t('printReceipt')}
            </Button>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-3 border-t pt-3">
            {!detail.paid && <span className="text-xs text-muted-foreground">{t('payFirst')}</span>}
            {detail.paid ? (
              <Link
                href={`/lab/results/${detail.id}`}
                className="inline-flex items-center justify-center rounded-md border px-4 py-2 text-sm hover:bg-muted"
              >
                {t('enterResults')}
              </Link>
            ) : (
              <button
                type="button"
                disabled
                title={t('payFirst')}
                className="inline-flex cursor-not-allowed items-center justify-center rounded-md border px-4 py-2 text-sm opacity-50"
              >
                {t('enterResults')}
              </button>
            )}
          </div>
        </div>
      )}

      {detail && receiptMode && (
        <LabReceiptDialog
          mode={receiptMode}
          receiptUrl={`/lab/bookings/${detail.id}/receipt`}
          payUrl={`/lab/bookings/${detail.id}/payment`}
          onClose={() => setReceiptMode(null)}
        />
      )}
    </section>
  );
}
