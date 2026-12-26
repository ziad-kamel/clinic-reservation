'use client';

import { SectionTitle } from '@/components/dashboard/section-title';
import { FlaskConical } from 'lucide-react';
import { PickListSkeleton } from './loading-shapes';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch, ApiError } from '@/lib/api';
import { LabReceiptDialog } from './lab-receipt-dialog';
import { HIDE_1_1_FEATURES } from '@/lib/version';
import { DeskButton } from './desk-button';
import { WipeCurtain } from './wipe-curtain';
import { LabDayBoard } from './lab-day-board';
import { Panel } from './desk-booking';

type Found = { id: string; fullName: string; phone: string };
type Test = { id: string; nameAr: string; nameEn: string; price: number; outsourced?: boolean };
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
// A main test with the offer that covers it, before any patient-type discount (D-308).
type MainTest = Test & { offerDiscountPercent: number | null; finalPrice: number };
type Gender = 'male' | 'female';

/** The API paths a booking form uses. The front desk and the lab use the same form on their own routes. */
export interface LabBookingPaths {
  tests: string;
  patients: string;
  /** Registering a new patient from the form. Only the lab has this (card 12.4). */
  createPatient?: string;
  preview: string;
  book: string;
  /** The booking routes: `${bookings}/:id/receipt` and `${bookings}/:id/payment` (card 12.5). */
  bookings: string;
  /** Adds a lab-to-lab test from the form, the "Other" button (card 12.11). */
  outsideTests: string;
  /** The main lab tests the front desk picks from in the drawer (card C, D-304). Only the front desk has it. */
  mainTests?: string;
}

export const DESK_LAB_BOOKING_PATHS: LabBookingPaths = {
  tests: '/staff/lab-tests',
  patients: '/staff/patients',
  preview: '/staff/lab-bookings/preview',
  book: '/staff/lab-bookings',
  bookings: '/staff/lab-bookings',
  outsideTests: '/staff/lab-tests/outside',
  mainTests: '/main-lab-tests',
};

export const LAB_LAB_BOOKING_PATHS: LabBookingPaths = {
  tests: '/lab/tests',
  patients: '/lab/patients',
  createPatient: '/lab/patients',
  preview: '/lab/bookings/preview',
  book: '/lab/bookings',
  bookings: '/lab/bookings',
  outsideTests: '/lab/tests/outside',
};

/** A main test's price in the drawer: the original, struck through with the discounted price under it when an offer applies. */
function PriceStack({
  original,
  final,
  money,
}: {
  original: number;
  final: number | undefined;
  money: Intl.NumberFormat;
}) {
  if (final === undefined || final >= original) {
    return <span className="text-muted-foreground">{money.format(original)}</span>;
  }
  return (
    <span className="flex flex-col items-end leading-tight">
      <span className="text-xs text-muted-foreground line-through">{money.format(original)}</span>
      <span className="font-medium">{money.format(final)}</span>
    </span>
  );
}

// Lab test booking form (card 12.2, card 12.4). Find a patient, or register one, tick the tests, see the price,
// choose the gender, and book. It is saved at once. There is no doctor and no time slot.
export function LabBookingForm({ paths, embedded = false }: { paths: LabBookingPaths; embedded?: boolean }) {
  const t = useTranslations('labBooking');
  const locale = useLocale();
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<Found[]>([]);
  const [searched, setSearched] = useState(false);
  const [patient, setPatient] = useState<Found | null>(null);
  const [tests, setTests] = useState<Test[] | null>(null);
  // The main tests the front desk picks from in the drawer (card C, D-304).
  const [mainList, setMainList] = useState<MainTest[] | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  // The prices of the main tests for the chosen patient, with offers and the patient type applied (card C fix).
  const [drawerQuote, setDrawerQuote] = useState<Quote | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  // Gender is required at every lab booking and is saved on the patient (card 12.3).
  const [gender, setGender] = useState<Gender | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [booked, setBooked] = useState<Booked | null>(null);
  // The receipt dialog opens either to record the payment or to print the receipt (card 12.5).
  const [receiptMode, setReceiptMode] = useState<'pay' | 'print' | null>(null);
  const [registering, setRegistering] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // The "Other" form for a test the clinic lab cannot run (card 12.11).
  const to = useTranslations('labOutside');
  const [otherOpen, setOtherOpen] = useState(false);
  const [otherEn, setOtherEn] = useState('');
  const [otherAr, setOtherAr] = useState('');
  const [otherPrice, setOtherPrice] = useState('');
  const [otherBusy, setOtherBusy] = useState(false);
  const [otherError, setOtherError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<Test[]>(paths.tests)
      .then(setTests)
      .catch(() => setError(t('errors.load')));
  }, [paths.tests, t]);

  // Front desk only: the main tests the drawer offers (card C, D-304).
  useEffect(() => {
    if (!paths.mainTests) return;
    apiFetch<{ items: MainTest[] }>(paths.mainTests)
      .then((res) => setMainList(res.items))
      .catch(() => {
        setMainList([]);
        setError(t('errors.load'));
      });
  }, [paths.mainTests, t]);

  // With a patient chosen, the drawer shows each main test's price after offers and the patient type (D-307).
  useEffect(() => {
    if (!paths.mainTests || !drawerOpen || !patient || !mainList || mainList.length === 0) {
      setDrawerQuote(null);
      return;
    }
    apiFetch<Quote>(paths.preview, {
      method: 'POST',
      body: { patientId: patient.id, testIds: mainList.map((test) => test.id) },
    })
      .then(setDrawerQuote)
      .catch(() => setDrawerQuote(null));
  }, [drawerOpen, patient, mainList, paths.mainTests, paths.preview]);

  // Patient search: at least two characters, by name or phone.
  useEffect(() => {
    if (query.trim().length < 2) {
      setFound([]);
      setSearched(false);
      return;
    }
    const handle = setTimeout(() => {
      const sep = paths.patients.includes('?') ? '&' : '?';
      apiFetch<{ items: Found[] }>(`${paths.patients}${sep}q=${encodeURIComponent(query.trim())}`)
        .then((res) => {
          setFound(res.items);
          setSearched(true);
        })
        .catch(() => {
          setFound([]);
          setSearched(true);
        });
    }, 250);
    return () => clearTimeout(handle);
  }, [query, paths.patients]);

  // The server works out the price whenever the patient or the tests change. Nothing is saved yet.
  useEffect(() => {
    if (!patient || picked.size === 0) {
      setQuote(null);
      return;
    }
    apiFetch<Quote>(paths.preview, {
      method: 'POST',
      body: { patientId: patient.id, testIds: [...picked] },
    })
      .then(setQuote)
      .catch((err) => {
        setQuote(null);
        setError(
          err instanceof ApiError && err.status === 400
            ? t('errors.unavailable')
            : t('errors.price'),
        );
      });
  }, [patient, picked, paths.preview, t]);

  const name = (x: { nameAr: string; nameEn: string }) => (locale === 'ar' ? x.nameAr : x.nameEn);
  const money = useMemo(
    () =>
      new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
        style: 'currency',
        currency: 'EGP',
      }),
    [locale],
  );

  // Saves the test as a lab-to-lab test and ticks it, so it is booked with the others (card 12.11).
  async function addOther(e: FormEvent) {
    e.preventDefault();
    setOtherError(null);
    setOtherBusy(true);
    try {
      const created = await apiFetch<Test>(paths.outsideTests, {
        method: 'POST',
        body: { nameEn: otherEn.trim(), nameAr: otherAr.trim(), price: Number(otherPrice) },
      });
      setTests(await apiFetch<Test[]>(paths.tests));
      setBooked(null);
      setPicked((prev) => new Set(prev).add(created.id));
      setOtherEn('');
      setOtherAr('');
      setOtherPrice('');
      setOtherOpen(false);
    } catch (err) {
      setOtherError(
        err instanceof ApiError && err.status === 409 ? to('errors.duplicate') : to('errors.save'),
      );
    } finally {
      setOtherBusy(false);
    }
  }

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
    setSearched(false);
    setRegistering(false);
  };

  const register = async (e: FormEvent) => {
    e.preventDefault();
    if (!paths.createPatient) return;
    setBusy(true);
    setError(null);
    try {
      const created = await apiFetch<Found>(paths.createPatient, {
        method: 'POST',
        body: { fullName: newName.trim(), phone: newPhone.trim() },
      });
      setNewName('');
      setNewPhone('');
      pickPatient(created);
    } catch (err) {
      // A duplicate number and a non-Egyptian number each get a plain message, not a raw error.
      if (err instanceof ApiError && err.status === 409) setError(t('errors.phoneTaken'));
      else if (err instanceof ApiError && err.status === 400) setError(t('errors.invalidPhone'));
      else setError(t('errors.register'));
    } finally {
      setBusy(false);
    }
  };

  const book = async () => {
    if (!patient || picked.size === 0 || !gender) return;
    setBusy(true);
    setError(null);
    try {
      const result = await apiFetch<Booked>(paths.book, {
        method: 'POST',
        body: {
          patientId: patient.id,
          testIds: [...picked],
          gender,
        },
      });
      setBooked(result);
      setPicked(new Set());
      setGender(null);
      setQuote(null);
      setPatient(null);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 400 ? t('errors.unavailable') : t('errors.book'),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="flex flex-col gap-6">
      {/* In the front desk drawer the page title is already the screen's, so the form starts at the patient step. */}
      {!embedded && (
        <div>
          <SectionTitle as="h1" icon={FlaskConical}>{t('title')}</SectionTitle>
          <p className="text-muted-foreground">{t('hint')}</p>
        </div>
      )}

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
                setGender(null);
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
            {searched && found.length === 0 && query.trim().length >= 2 && (
              <p className="text-sm text-muted-foreground">{t('noPatients')}</p>
            )}

            {paths.createPatient && !registering && (
              <Button variant="outline" onClick={() => setRegistering(true)} className="self-start">
                {t('registerNew')}
              </Button>
            )}
            {paths.createPatient && registering && (
              <form
                onSubmit={register}
                className="flex flex-col gap-2 rounded-md border bg-card p-4 text-sm"
              >
                <h3 className="font-medium">{t('registerTitle')}</h3>
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={t('registerName')}
                  required
                  minLength={2}
                  maxLength={120}
                  className="rounded-md border bg-background px-3 py-2"
                />
                <input
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder={t('registerPhone')}
                  required
                  minLength={10}
                  maxLength={20}
                  dir="ltr"
                  className="rounded-md border bg-background px-3 py-2"
                />
                <p className="text-xs text-muted-foreground">{t('registerHint')}</p>
                <div className="flex gap-2">
                  <Button type="submit" disabled={busy}>
                    {t('registerSave')}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setRegistering(false)}>
                    {t('cancel')}
                  </Button>
                </div>
              </form>
            )}
          </>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-medium">{t('testsTitle')}</h2>
        {paths.mainTests ? (
          <div className="flex flex-col gap-3">
            {tests === null ? (
              <PickListSkeleton label={t('loading')} />
            ) : picked.size === 0 ? (
              <p className="text-sm text-muted-foreground">{t('mainDrawer.none')}</p>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {tests
                  .filter((test) => picked.has(test.id))
                  .map((test) => (
                    <li
                      key={test.id}
                      className="flex items-center justify-between gap-3 rounded-md border bg-card px-4 py-3 text-sm"
                    >
                      <span>{name(test)}</span>
                      <span className="text-muted-foreground">{money.format(test.price)}</span>
                    </li>
                  ))}
              </ul>
            )}
            <div>
              <Button variant="outline" size="sm" onClick={() => setDrawerOpen(true)}>
                {t('mainDrawer.pick')}
              </Button>
            </div>
            {drawerOpen && (
              <div
                className="fixed inset-0 z-50 flex justify-end bg-black/40"
                onClick={() => setDrawerOpen(false)}
              >
                <aside
                  role="dialog"
                  aria-modal="true"
                  aria-label={t('mainDrawer.title')}
                  className="flex h-full w-full max-w-md flex-col gap-4 overflow-y-auto bg-background p-5 shadow-xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-lg font-medium">{t('mainDrawer.title')}</h3>
                    <Button variant="outline" size="sm" onClick={() => setDrawerOpen(false)}>
                      {t('mainDrawer.close')}
                    </Button>
                  </div>
                  <p className="text-sm text-muted-foreground">{t('mainDrawer.hint')}</p>
                  {mainList === null ? (
                    <PickListSkeleton label={t('loading')} />
                  ) : mainList.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{t('mainDrawer.empty')}</p>
                  ) : (
                    <ul className="flex flex-col gap-2">
                      {mainList.map((test) => (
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
                            <PriceStack
                              original={test.price}
                              final={
                                drawerQuote?.lines.find((line) => line.labTestId === test.id)?.finalPrice ??
                                test.finalPrice
                              }
                              money={money}
                            />
                          </label>
                        </li>
                      ))}
                    </ul>
                  )}
                </aside>
              </div>
            )}
          </div>
        ) : tests === null ? (
          <PickListSkeleton label={t('loading')} />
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
                    {test.outsourced && (
                      <span className="rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                        {to('badge')}
                      </span>
                    )}
                  </span>
                  <span className="text-muted-foreground">{money.format(test.price)}</span>
                </label>
              </li>
            ))}
          </ul>
        )}
        {!otherOpen ? (
          <div>
            <Button variant="outline" size="sm" onClick={() => setOtherOpen(true)}>
              {to('other')}
            </Button>
          </div>
        ) : (
          <form onSubmit={addOther} className="flex flex-col gap-3 rounded-md border bg-card p-4 text-sm">
            <div>
              <p className="font-medium">{to('addTitle')}</p>
              <p className="text-muted-foreground">{to('addHint')}</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="flex flex-col gap-1">
                {to('nameEn')}
                <input
                  required
                  value={otherEn}
                  onChange={(e) => setOtherEn(e.target.value)}
                  maxLength={100}
                  className="rounded-md border border-input bg-background px-3 py-1.5"
                />
              </label>
              <label className="flex flex-col gap-1">
                {to('nameAr')}
                <input
                  required
                  value={otherAr}
                  onChange={(e) => setOtherAr(e.target.value)}
                  maxLength={100}
                  className="rounded-md border border-input bg-background px-3 py-1.5"
                />
              </label>
              <label className="flex flex-col gap-1">
                {to('price')}
                <input
                  required
                  type="number"
                  min={0}
                  step="0.01"
                  value={otherPrice}
                  onChange={(e) => setOtherPrice(e.target.value)}
                  className="rounded-md border border-input bg-background px-3 py-1.5"
                />
              </label>
            </div>
            {otherError && (
              <p role="alert" className="text-destructive">
                {otherError}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" size="sm" disabled={otherBusy}>
                {otherBusy ? to('saving') : to('save')}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setOtherOpen(false);
                  setOtherError(null);
                }}
              >
                {to('cancel')}
              </Button>
            </div>
          </form>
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
                  {line.finalPrice !== line.priceSnapshot || line.typeDiscountPercent > 0 ? (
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
        <div className="flex flex-wrap items-center gap-3 rounded-md border bg-card px-4 py-3 text-sm">
          <p role="status">{t('booked', { total: money.format(booked.finalPrice) })}</p>
          {!HIDE_1_1_FEATURES && (
            <>
              <Button variant="outline" onClick={() => setReceiptMode('pay')}>
                {t('recordPayment')}
              </Button>
              <Button variant="outline" onClick={() => setReceiptMode('print')}>
                {t('printReceipt')}
              </Button>
            </>
          )}
        </div>
      )}

      {!HIDE_1_1_FEATURES && booked && receiptMode && (
        <LabReceiptDialog
          mode={receiptMode}
          receiptUrl={`${paths.bookings}/${booked.id}/receipt`}
          payUrl={`${paths.bookings}/${booked.id}/payment`}
          onClose={() => setReceiptMode(null)}
        />
      )}
    </section>
  );
}

/** The front desk's lab booking screen (card 12.2). Same simple layout as the front desk booking page (card A, D-312):
 * a title and a Book a test button; the booking opens as a side drawer and continues there. */
export function LabBookingScreen() {
  const t = useTranslations('labBooking');
  const [open, setOpen] = useState(false);
  return (
    <section className="flex flex-col gap-6">
      <div>
        <SectionTitle as="h1" icon={FlaskConical}>{t('title')}</SectionTitle>
        <p className="text-muted-foreground">{t('deskHint')}</p>
      </div>
      {/* Lab booking functionality is hidden in 1.1 (card 2). The day table below stays visible. Code kept. */}
      {!HIDE_1_1_FEATURES && (
        <div>
          <DeskButton onClick={() => setOpen(true)}>{t('bookButton')}</DeskButton>
        </div>
      )}
      <LabDayBoard />
      {!HIDE_1_1_FEATURES && open && (
        <WipeCurtain>
          <Panel title={t('bookTitle')} onClose={() => setOpen(false)}>
            <LabBookingForm paths={DESK_LAB_BOOKING_PATHS} embedded />
          </Panel>
        </WipeCurtain>
      )}
    </section>
  );
}
