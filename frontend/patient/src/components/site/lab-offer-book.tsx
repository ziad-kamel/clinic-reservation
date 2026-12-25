'use client';

import { useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { apiFetch, ApiError } from '@/lib/api';
import { Link } from '@/i18n/navigation';
import { usePatientSession } from './use-patient-session';
import { LabTestRowsSkeleton } from './loading-shapes';

/** A main lab test in a lab offer, with its price and its price after that offer (card E, D-309). */
export type LabOfferTest = {
  id: string;
  nameAr: string;
  nameEn: string;
  price: number;
  finalPrice: number;
};

type Line = {
  labTestId: string;
  nameAr: string;
  nameEn: string;
  priceSnapshot: number;
  offerDiscountPercent: number | null;
  finalPrice: number;
};
type Quote = { lines: Line[]; total: number };
type Booked = { id: string; finalPrice: number };
type Gender = 'male' | 'female';

/**
 * The offer's tests on the card: the old price struck through, and the price after the offer under it.
 * A price-per-test offer (bundle) also says what the total is made of (D-347, D-348).
 */
export function LabOfferTestPrices({ tests, bundle = false }: { tests: LabOfferTest[]; bundle?: boolean }) {
  const locale = useLocale();
  const t = useTranslations('labBooking');
  const plain = useMemo(
    () => new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', { maximumFractionDigits: 2 }),
    [locale],
  );
  const money = useMemo(
    () =>
      new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
        style: 'currency',
        currency: 'EGP',
      }),
    [locale],
  );
  const total = Math.round(tests.reduce((sum, test) => sum + test.finalPrice, 0) * 100) / 100;
  return (
    <>
      <ul className="flex flex-col gap-1 text-sm">
        {tests.map((test) => (
          <li key={test.id} className="flex items-baseline justify-between gap-3">
            <span className="truncate">{locale === 'ar' ? test.nameAr : test.nameEn}</span>
            <span className="flex shrink-0 items-baseline gap-2">
              {!bundle && (
                <span className="text-xs text-muted-foreground line-through">
                  {money.format(test.price)}
                </span>
              )}
              <span className="font-medium text-navy">{money.format(test.finalPrice)}</span>
            </span>
          </li>
        ))}
      </ul>
      {bundle && (
        <p className="text-sm font-medium text-navy">
          {t('bundleLine', {
            total: money.format(total),
            parts: tests
              .map((test) => `${locale === 'ar' ? test.nameAr : test.nameEn} ${plain.format(test.finalPrice)}`)
              .join(', '),
          })}
        </p>
      )}
    </>
  );
}

/**
 * The Book button of a lab offer card (card E, D-309). Pressing it opens a confirmation popup with the offer's tests,
 * the price for this patient, and the gender. Confirming books those tests, and no other lab test is bookable online.
 */
export function LabOfferBook({
  offerTitle,
  tests,
}: {
  offerTitle: string;
  tests: LabOfferTest[];
}) {
  const t = useTranslations('labBooking');
  const to = useTranslations('offers');
  const locale = useLocale();
  const session = usePatientSession();
  const [open, setOpen] = useState(false);
  // Gender is required at every lab booking and is saved on the profile (card 12.3).
  const [gender, setGender] = useState<Gender | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [booked, setBooked] = useState<Booked | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ids = useMemo(() => tests.map((test) => test.id), [tests]);

  const money = useMemo(
    () =>
      new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
        style: 'currency',
        currency: 'EGP',
      }),
    [locale],
  );
  const name = (x: { nameAr: string; nameEn: string }) => (locale === 'ar' ? x.nameAr : x.nameEn);
  // The popup's rows: the patient's own prices once the quote is in, otherwise the card's prices.
  const rows = quote
    ? quote.lines.map((line) => ({
        key: line.labTestId,
        name: name(line),
        original: line.priceSnapshot,
        final: line.finalPrice,
      }))
    : tests.map((test) => ({
        key: test.id,
        name: name(test),
        original: test.price,
        final: test.finalPrice,
      }));

  // The price for this patient, with the patient-type discount, when the popup is open for a signed-in patient.
  useEffect(() => {
    if (!open || session.status !== 'patient') {
      setQuote(null);
      return;
    }
    apiFetch<Quote>('/me/lab-bookings/preview', { method: 'POST', body: { testIds: ids } })
      .then(setQuote)
      .catch(() => {
        setQuote(null);
        setError(t('errors.price'));
      });
  }, [open, session.status, ids, t]);

  const openPopup = () => {
    setBooked(null);
    setError(null);
    setOpen(true);
  };

  const book = async () => {
    if (!gender) return;
    setBusy(true);
    setError(null);
    try {
      const result = await apiFetch<Booked>('/me/lab-bookings', {
        method: 'POST',
        body: { testIds: ids, gender },
      });
      setBooked(result);
      setGender(null);
      setQuote(null);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 400 ? t('errors.unavailable') : t('errors.book'),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button size="sm" onClick={openPopup}>
        {to('bookLab')}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent closeLabel={t('close')}>
          <DialogHeader>
            <DialogTitle>{offerTitle}</DialogTitle>
            <DialogDescription>{to('labTestsTitle')}</DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-5">
            {session.status === 'loading' && <LabTestRowsSkeleton label={t('loading')} count={2} />}

            {session.status === 'guest' && (
              <p className="text-sm">
                <Link href="/login" className="underline">
                  {t('signIn')}
                </Link>
              </p>
            )}

            {session.status === 'patient' && (
              <>
                {error && (
                  <p role="alert" className="text-sm text-destructive">
                    {error}
                  </p>
                )}

                <ul className="flex flex-col gap-1 text-sm">
                  {rows.map((row) => (
                    <li key={row.key} className="flex justify-between gap-3">
                      <span>{row.name}</span>
                      <span>
                        <span className="me-2 text-muted-foreground line-through">
                          {money.format(row.original)}
                        </span>
                        {money.format(row.final)}
                      </span>
                    </li>
                  ))}
                </ul>

                {quote && (
                  <div className="flex justify-between rounded-xl bg-muted/60 px-4 py-3 font-semibold text-navy">
                    <span>{t('total')}</span>
                    <span>{money.format(quote.total)}</span>
                  </div>
                )}

                <fieldset className="flex flex-col gap-2">
                  <legend className="font-medium">{t('genderTitle')}</legend>
                  <div className="flex gap-4">
                    {(['male', 'female'] as const).map((g) => (
                      <label key={g} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={`lab-offer-gender-${ids.join('-')}`}
                          value={g}
                          checked={gender === g}
                          onChange={() => setGender(g)}
                        />
                        {t(`genders.${g}`)}
                      </label>
                    ))}
                  </div>
                  {!gender && <p className="text-xs text-muted-foreground">{t('genderRequired')}</p>}
                </fieldset>

                <div>
                  <Button onClick={book} disabled={busy || !gender || !quote}>
                    {busy ? t('booking') : to('confirmBook')}
                  </Button>
                </div>

                {booked && (
                  <p role="status" className="text-sm">
                    {t('booked', { total: money.format(booked.finalPrice) })}
                  </p>
                )}
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
