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
import { usePatientSession } from './use-patient-session';

type Profile = { fullName: string; phone: string };
type Booked = { id: string; price: number; offerTitleAr: string; offerTitleEn: string };

/**
 * The Book button of a general offer (card 3, 24 Dec). The popup asks for a name and a phone. A signed-in patient
 * sees their own name and phone from the account, and the booking uses the account. A guest types them in.
 */
export function GeneralOfferBook({ offerId, offerTitle, price }: { offerId: string; offerTitle: string; price: number | null }) {
  const t = useTranslations('offers');
  const locale = useLocale();
  const session = usePatientSession();
  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [booked, setBooked] = useState<Booked | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // A signed-in patient's own name and phone fill the popup. They are shown, not typed.
  useEffect(() => {
    if (!open || session.status !== 'patient') return;
    apiFetch<Profile>('/me/offer-booking-profile')
      .then((profile) => {
        setFullName(profile.fullName);
        setPhone(profile.phone);
      })
      .catch(() => setError(t('booking.errors.save')));
  }, [open, session.status, t]);

  const openPopup = () => {
    setBooked(null);
    setError(null);
    setOpen(true);
  };

  const book = async () => {
    setBusy(true);
    setError(null);
    try {
      const result =
        session.status === 'patient'
          ? await apiFetch<Booked>(`/me/offers/${offerId}/book`, { method: 'POST' })
          : await apiFetch<Booked>(`/offers/${offerId}/book`, {
              method: 'POST',
              body: { clinicId: CLINIC_ID, fullName: fullName.trim(), phone: phone.trim() },
            });
      setBooked(result);
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) setError(t('booking.errors.invalid'));
      else if (err instanceof ApiError && err.status === 409) setError(t('booking.errors.unavailable'));
      else setError(t('booking.errors.save'));
    } finally {
      setBusy(false);
    }
  };

  const money = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', { style: 'currency', currency: 'EGP' });
  const signedIn = session.status === 'patient';

  return (
    <>
      <Button size="sm" onClick={openPopup}>
        {t('bookNow')}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent closeLabel={t('booking.close')}>
          <DialogHeader>
            <DialogTitle>{offerTitle}</DialogTitle>
            <DialogDescription>
              {price !== null ? t('booking.priceLine', { price: money.format(price) }) : null}
            </DialogDescription>
          </DialogHeader>

          {booked ? (
            <p role="status" className="text-sm">
              {t('booking.done')}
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
                {t('booking.name')}
                <input
                  required
                  minLength={2}
                  maxLength={80}
                  readOnly={signedIn}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none read-only:bg-muted"
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                {t('booking.phone')}
                <input
                  required
                  dir="ltr"
                  inputMode="tel"
                  readOnly={signedIn}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none read-only:bg-muted"
                />
              </label>
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={busy || session.status === 'loading'}>
                  {busy ? t('booking.saving') : t('booking.confirm')}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
