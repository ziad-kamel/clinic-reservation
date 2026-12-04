'use client';

import { useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch, ApiError } from '@/lib/api';

type Found = { id: string; fullName: string; phone: string };
type Test = { id: string; nameAr: string; nameEn: string; price: number };
type Line = {
  labTestId: string;
  nameAr: string;
  nameEn: string;
  priceSnapshot: number;
  typeDiscountPercent: number;
  offerDiscountPercent: number | null;
  finalPrice: number;
};
type Quote = { lines: Line[]; total: number; patientType: { nameAr: string; nameEn: string } };
type Booked = { id: string; finalPrice: number };
type Gender = 'male' | 'female';

// Front-desk lab test booking (card 12.2, D-235, D-236). Find a patient, tick the tests, see the price, and book.
// It is saved at once. There is no doctor and no time slot.
export function LabBookingScreen() {
  const t = useTranslations('labBooking');
  const locale = useLocale();
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<Found[]>([]);
  const [patient, setPatient] = useState<Found | null>(null);
  const [tests, setTests] = useState<Test[] | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  // Gender is required at every lab booking and is saved on the patient (card 12.3).
  const [gender, setGender] = useState<Gender | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [booked, setBooked] = useState<Booked | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiFetch<Test[]>('/staff/lab-tests')
      .then(setTests)
      .catch(() => setError(t('errors.load')));
  }, [t]);

  // Patient search: at least two characters, by name or phone (the same search as the patients page).
  useEffect(() => {
    if (query.trim().length < 2) {
      setFound([]);
      return;
    }
    const handle = setTimeout(() => {
      apiFetch<{ items: Found[] }>(`/staff/patients?q=${encodeURIComponent(query.trim())}`)
        .then((res) => setFound(res.items))
        .catch(() => setFound([]));
    }, 250);
    return () => clearTimeout(handle);
  }, [query]);

  // The price is worked out by the server whenever the patient or the tests change. Nothing is saved yet.
  useEffect(() => {
    if (!patient || picked.size === 0) {
      setQuote(null);
      return;
    }
    apiFetch<Quote>('/staff/lab-bookings/preview', {
      method: 'POST',
      body: { patientId: patient.id, testIds: [...picked] },
    })
      .then(setQuote)
      .catch((err) => {
        setQuote(null);
        setError(
          err instanceof ApiError && err.serverMessage ? err.serverMessage : t('errors.price'),
        );
      });
  }, [patient, picked, t]);

  const name = (x: { nameAr: string; nameEn: string }) => (locale === 'ar' ? x.nameAr : x.nameEn);
  const money = useMemo(
    () =>
      new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
        style: 'currency',
        currency: 'EGP',
      }),
    [locale],
  );

  const toggle = (id: string) => {
    setBooked(null);
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const pickPatient = (p: Found) => {
    setError(null);
    setBooked(null);
    setPatient(p);
    setQuery('');
    setFound([]);
  };

  const book = async () => {
    if (!patient || picked.size === 0 || !gender) return;
    setBusy(true);
    setError(null);
    try {
      const result = await apiFetch<Booked>('/staff/lab-bookings', {
        method: 'POST',
        body: { patientId: patient.id, testIds: [...picked], gender },
      });
      setBooked(result);
      setPicked(new Set());
      setGender(null);
      setQuote(null);
    } catch (err) {
      setError(err instanceof ApiError && err.serverMessage ? err.serverMessage : t('errors.book'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        <p className="text-muted-foreground">{t('hint')}</p>
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-medium">{t('patientTitle')}</h2>
        {patient ? (
          <div className="flex items-center justify-between rounded-md border bg-card px-4 py-3 text-sm">
            <span>
              {patient.fullName} · <span dir="ltr">{patient.phone}</span>
            </span>
            <Button
              variant="outline"
              onClick={() => {
                setPatient(null);
                setPicked(new Set());
                setQuote(null);
              }}
            >
              {t('changePatient')}
            </Button>
          </div>
        ) : (
          <>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="rounded-md border bg-background px-3 py-2 text-sm"
              aria-label={t('searchPlaceholder')}
            />
            {found.length > 0 && (
              <ul className="flex flex-col gap-1">
                {found.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => pickPatient(p)}
                      className="flex w-full justify-between rounded-md border bg-card px-4 py-2 text-start text-sm hover:border-primary hover:bg-muted"
                    >
                      <span>{p.fullName}</span>
                      <span dir="ltr" className="text-muted-foreground">
                        {p.phone}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-medium">{t('testsTitle')}</h2>
        {tests === null ? (
          <p className="text-sm text-muted-foreground">{t('loading')}</p>
        ) : tests.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('noTests')}</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {tests.map((test) => (
              <li key={test.id}>
                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-md border bg-card px-4 py-3 text-sm hover:bg-muted">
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
      </div>

      {quote && patient && (
        <div className="flex flex-col gap-2 rounded-md border bg-card p-4 text-sm">
          <p className="text-muted-foreground">
            {t('patientType', { type: name(quote.patientType) })}
          </p>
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
          <div className="flex justify-between border-t pt-2 font-medium">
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
                    name="gender"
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
            <Button onClick={book} disabled={busy || !gender}>
              {busy ? t('booking') : t('book')}
            </Button>
          </div>
        </div>
      )}

      {booked && (
        <p role="status" className="rounded-md border bg-card px-4 py-3 text-sm">
          {t('booked', { total: money.format(booked.finalPrice) })}
        </p>
      )}
    </section>
  );
}
