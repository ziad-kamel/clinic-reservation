'use client';

import { useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ChevronRight } from 'lucide-react';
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

type Test = { id: string; nameAr: string; nameEn: string; price: number };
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

// The main page's lab test booking (card 12.2). The card is a button: pressing it opens a popup where a signed-in
// patient ticks the tests, sees the price and books. Guests see a sign-in link in the popup.
// A lab booking has no doctor and no time slot. The state lives here, so a booking survives closing the popup.
export function LabBookingPanel() {
  const t = useTranslations('labBooking');
  const locale = useLocale();
  const session = usePatientSession();
  const [open, setOpen] = useState(false);
  const [tests, setTests] = useState<Test[] | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  // Gender is required at every lab booking and is saved on the profile (card 12.3).
  const [gender, setGender] = useState<Gender | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [booked, setBooked] = useState<Booked | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (session.status !== 'patient') return;
    apiFetch<Test[]>('/me/lab-tests')
      .then(setTests)
      .catch(() => setError(t('errors.load')));
  }, [session.status, t]);

  useEffect(() => {
    if (session.status !== 'patient' || picked.size === 0) {
      setQuote(null);
      return;
    }
    apiFetch<Quote>('/me/lab-bookings/preview', { method: 'POST', body: { testIds: [...picked] } })
      .then(setQuote)
      .catch(() => {
        setQuote(null);
        setError(t('errors.price'));
      });
  }, [session.status, picked, t]);

  const money = useMemo(
    () =>
      new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
        style: 'currency',
        currency: 'EGP',
      }),
    [locale],
  );
  const name = (x: { nameAr: string; nameEn: string }) => (locale === 'ar' ? x.nameAr : x.nameEn);

  const toggle = (id: string) => {
    setBooked(null);
    setError(null);
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const book = async () => {
    if (!gender) return;
    setBusy(true);
    setError(null);
    try {
      const result = await apiFetch<Booked>('/me/lab-bookings', {
        method: 'POST',
        body: { testIds: [...picked], gender },
      });
      setBooked(result);
      setPicked(new Set());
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
      <section className="group relative flex flex-col gap-2 rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5 transition-colors hover:bg-accent/40 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-lg font-semibold text-navy">
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setOpen(true)}
              className="text-start outline-none after:absolute after:inset-0 after:content-[''] cursor-pointer"
            >
              {t('title')}
            </button>
          </h2>
          <ChevronRight
            aria-hidden="true"
            className="mt-1 size-5 shrink-0 text-muted-foreground rtl:rotate-180"
          />
        </div>
        <p className="text-sm text-muted-foreground">{t('hint')}</p>
      </section>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent closeLabel={t('close')}>
          <DialogHeader>
            <DialogTitle>{t('title')}</DialogTitle>
            <DialogDescription>{t('hint')}</DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-5">
            {session.status === 'loading' && (
              <p className="text-sm text-muted-foreground">{t('loading')}</p>
            )}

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

                {tests === null ? (
                  <p className="text-sm text-muted-foreground">{t('loading')}</p>
                ) : tests.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{t('noTests')}</p>
                ) : (
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {tests.map((test) => (
                      <li key={test.id}>
                        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm transition-colors hover:bg-accent has-[:checked]:border-primary has-[:checked]:bg-accent">
                          <span className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={picked.has(test.id)}
                              onChange={() => toggle(test.id)}
                            />
                            {name(test)}
                          </span>
                          <span className="text-muted-foreground">{money.format(test.price)}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                )}

                {quote && (
                  <div className="flex flex-col gap-2 text-sm">
                    <ul className="flex flex-col gap-1">
                      {quote.lines.map((line) => (
                        <li key={line.labTestId} className="flex justify-between gap-3">
                          <span>{name(line)}</span>
                          <span>
                            {line.offerDiscountPercent !== null ? (
                              <span className="me-2 text-muted-foreground line-through">
                                {money.format(line.priceSnapshot)}
                              </span>
                            ) : null}
                            {money.format(line.finalPrice)}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <div className="flex justify-between rounded-xl bg-muted/60 px-4 py-3 font-semibold text-navy">
                      <span>{t('total')}</span>
                      <span>{money.format(quote.total)}</span>
                    </div>
                    <fieldset className="flex flex-col gap-2">
                      <legend className="font-medium">{t('genderTitle')}</legend>
                      <div className="flex gap-4">
                        {(['male', 'female'] as const).map((g) => (
                          <label key={g} className="flex items-center gap-2">
                            <input
                              type="radio"
                              name="lab-gender"
                              value={g}
                              checked={gender === g}
                              onChange={() => setGender(g)}
                            />
                            {t(`genders.${g}`)}
                          </label>
                        ))}
                      </div>
                      {!gender && (
                        <p className="text-xs text-muted-foreground">{t('genderRequired')}</p>
                      )}
                    </fieldset>
                    <div>
                      <Button onClick={book} disabled={busy || !gender}>
                        {busy ? t('booking') : t('book')}
                      </Button>
                    </div>
                  </div>
                )}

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
