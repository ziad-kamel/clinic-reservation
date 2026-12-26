'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { apiFetch, ApiError, CLINIC_ID } from '@/lib/api';

type DoctorOption = { id: string; fullName: string; bookable: boolean };
type DayWindow = { startsAt: string; endsAt: string; free: boolean };
type Booked = { id: string; price: number; doctorName: string; startsAt: string };

/**
 * The Book button of a doctor offer for a guest (D-355). The popup asks for the name, phone and gender, then the doctor,
 * the day and a free working window. The clinic confirms the visit. Signed-in patients book from the doctor page.
 */
export function DoctorOfferBook({ offerId, offerTitle, specialtyId }: { offerId: string; offerTitle: string; specialtyId: string | null }) {
  const t = useTranslations('offers.doctorBook');
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | ''>('');
  const [doctors, setDoctors] = useState<DoctorOption[]>([]);
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState('');
  const [days, setDays] = useState<string[] | null>(null);
  const [timeZone, setTimeZone] = useState('Africa/Cairo');
  const [windows, setWindows] = useState<DayWindow[]>([]);
  const [windowStart, setWindowStart] = useState('');
  const [booked, setBooked] = useState<Booked | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const specialtyQuery = specialtyId ? `&specialtyId=${specialtyId}` : '';
  const today = new Date().toISOString().slice(0, 10);

  // The doctors who take this offer, once the popup opens.
  useEffect(() => {
    if (!open) return;
    apiFetch<DoctorOption[]>(`/doctors?clinicId=${CLINIC_ID}${specialtyQuery}`)
      .then((list) => setDoctors(list.filter((d) => d.bookable)))
      .catch(() => setError(t('errors.load')));
  }, [open, specialtyQuery, t]);

  // The days this doctor works and has a free time, for this month and the next (the same list the doctor page uses).
  // A guest picks only from these days.
  useEffect(() => {
    setDays(null);
    setDate('');
    if (!open || !doctorId) return;
    const now = new Date();
    const months = [0, 1].map((add) => {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + add, 1));
      return d.toISOString().slice(0, 7);
    });
    Promise.all(
      months.map((month) =>
        apiFetch<{ dates: string[]; timeZone: string }>(
          `/doctors/${doctorId}/bookable-dates?clinicId=${CLINIC_ID}&month=${month}`,
        ),
      ),
    )
      .then((results) => {
        setTimeZone(results[0].timeZone);
        setDays(results.flatMap((r) => r.dates).filter((d) => d >= today));
      })
      .catch(() => setError(t('errors.load')));
  }, [open, doctorId, today, t]);

  // The free working windows of the chosen doctor on the chosen day.
  useEffect(() => {
    setWindows([]);
    setWindowStart('');
    if (!open || !doctorId || !date) return;
    apiFetch<{ timeZone: string; windows: DayWindow[] }>(
      `/doctors/${doctorId}/availability?clinicId=${CLINIC_ID}&date=${date}`,
    )
      .then((r) => {
        setTimeZone(r.timeZone);
        setWindows(r.windows.filter((w) => w.free));
      })
      .catch(() => setError(t('errors.load')));
  }, [open, doctorId, date, t]);

  const openPopup = () => {
    setBooked(null);
    setError(null);
    setOpen(true);
  };

  const book = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await apiFetch<Booked>(`/offers/${offerId}/doctor-book`, {
        method: 'POST',
        body: {
          clinicId: CLINIC_ID,
          fullName: fullName.trim(),
          phone: phone.trim(),
          gender,
          doctorId,
          date,
          windowStartsAt: windowStart,
        },
      });
      setBooked(result);
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) setError(t('errors.invalid'));
      else if (err instanceof ApiError && err.status === 409) setError(t('errors.taken'));
      else setError(t('errors.save'));
    } finally {
      setBusy(false);
    }
  };

  const timeFmt = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hour12: true, timeZone });

  return (
    <>
      <Button size="sm" onClick={openPopup}>
        {t('open')}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent closeLabel={t('close')}>
          <DialogHeader>
            <DialogTitle>{offerTitle}</DialogTitle>
            <DialogDescription>{t('intro')}</DialogDescription>
          </DialogHeader>

          {booked ? (
            <p role="status" className="text-sm">
              {t('done', { doctor: booked.doctorName, time: timeFmt.format(new Date(booked.startsAt)) })}
            </p>
          ) : (
            <form
              className="flex flex-col gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                void book();
              }}
            >
              <label className="flex flex-col gap-1 text-sm">
                {t('name')}
                <input
                  required
                  minLength={2}
                  maxLength={80}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                {t('phone')}
                <input
                  required
                  dir="ltr"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
                />
              </label>
              <fieldset className="flex flex-col gap-2">
                <legend className="font-medium">{t('genderTitle')}</legend>
                <div className="flex gap-4">
                  {(['male', 'female'] as const).map((g) => (
                    <label key={g} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name={`doctor-offer-gender-${offerId}`}
                        value={g}
                        checked={gender === g}
                        onChange={() => setGender(g)}
                      />
                      {t(`genders.${g}`)}
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="flex flex-col gap-1 text-sm">
                {t('doctor')}
                <select
                  required
                  value={doctorId}
                  onChange={(e) => setDoctorId(e.target.value)}
                  className="h-11 rounded-xl border border-input bg-background px-3"
                >
                  <option value="">{t('chooseDoctor')}</option>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.fullName}
                    </option>
                  ))}
                </select>
              </label>
              {doctorId && (
                <label className="flex flex-col gap-1 text-sm">
                  {t('date')}
                  <select
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    disabled={days === null}
                    className="h-11 rounded-xl border border-input bg-background px-3"
                  >
                    <option value="">{days !== null && days.length === 0 ? t('noDays') : t('chooseDay')}</option>
                    {(days ?? []).map((d) => (
                      <option key={d} value={d}>
                        {new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`))}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {doctorId && date && (
                <fieldset className="flex flex-col gap-2">
                  <legend className="font-medium">{t('window')}</legend>
                  {windows.length === 0 ? (
                    <p className="text-xs text-muted-foreground">{t('noWindows')}</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {windows.map((w) => (
                        <button
                          key={w.startsAt}
                          type="button"
                          aria-pressed={windowStart === w.startsAt}
                          onClick={() => setWindowStart(w.startsAt)}
                          className={`rounded-xl border px-3 py-2 text-sm ${windowStart === w.startsAt ? 'border-primary bg-primary/10' : 'border-input'}`}
                        >
                          {t('windowRange', { from: timeFmt.format(new Date(w.startsAt)), to: timeFmt.format(new Date(w.endsAt)) })}
                        </button>
                      ))}
                    </div>
                  )}
                </fieldset>
              )}
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={busy || !gender || !windowStart}>
                  {busy ? t('saving') : t('confirm')}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
