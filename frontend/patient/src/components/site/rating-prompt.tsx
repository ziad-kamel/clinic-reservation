'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePatientSession } from '@/components/site/use-patient-session';
import { apiFetch, ApiError } from '@/lib/api';

type Pending = { appointmentId: string; startsAt: string; doctorName: string };
type PendingList = { timeZone: string; items: Pending[] };

const STARS = [1, 2, 3, 4, 5];

/**
 * Rating popup (card 5.1, FR-P11). When a patient signs in, it asks for a 1 to 5 star rating of each completed
 * visit they have not rated. Closing it without rating only hides it until the next sign-in or page load,
 * so it shows again next login (no expiry).
 */
export function RatingPrompt() {
  const t = useTranslations('rating');
  const locale = useLocale() === 'ar' ? 'ar' : 'en';
  const session = usePatientSession();
  const status = session.status;
  const [data, setData] = useState<PendingList | null>(null);
  const [open, setOpen] = useState(false);
  const [stars, setStars] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Runs once per sign-in: when the session becomes a patient session (page load or a sign-in).
  // Page changes inside the site do not change the status, so the popup is not shown again.
  useEffect(() => {
    if (status !== 'patient') {
      setData(null);
      setOpen(false);
      return;
    }
    let active = true;
    apiFetch<PendingList>('/me/pending-ratings')
      .then((list) => {
        if (!active) return;
        setData(list);
        setOpen(list.items.length > 0);
      })
      .catch(() => {
        // A failed check just means no popup this time.
      });
    return () => {
      active = false;
    };
  }, [status]);

  const current = data?.items[0];

  function close() {
    setOpen(false);
    setStars(null);
    setError(null);
  }

  // After a rating is saved, or when the visit turns out to be rated already, move to the next visit or close.
  function advance() {
    setStars(null);
    setError(null);
    if (!data) return;
    const items = data.items.slice(1);
    setData({ ...data, items });
    setOpen(items.length > 0);
  }

  async function submit() {
    if (!current || stars === null) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch('/ratings', { method: 'POST', body: { appointmentId: current.appointmentId, stars } });
      advance();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        advance();
      } else {
        setError(t('error'));
      }
    } finally {
      setBusy(false);
    }
  }

  if (!open || !current) return null;

  const when = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
    dateStyle: 'medium',
    timeZone: data?.timeZone,
  }).format(new Date(current.startsAt));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="rating-title"
        className="flex w-full max-w-md flex-col gap-5 rounded-lg border bg-card p-6 shadow-lg"
      >
        <div className="flex flex-col gap-2">
          <h2 id="rating-title" className="text-lg font-semibold">
            {t('title')}
          </h2>
          <p className="text-sm text-muted-foreground">{t('question', { doctor: current.doctorName, when })}</p>
        </div>

        <div className="flex justify-center gap-2" role="radiogroup" aria-label={t('title')}>
          {STARS.map((value) => {
            const selected = stars !== null && value <= stars;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={stars === value}
                aria-label={t('starsLabel', { count: value })}
                onClick={() => setStars(value)}
                className="rounded p-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <Star
                  className={selected ? 'size-9 fill-amber-400 text-amber-400' : 'size-9 text-muted-foreground'}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={close} disabled={busy}>
            {t('later')}
          </Button>
          <Button onClick={submit} disabled={busy || stars === null}>
            {busy ? t('submitting') : t('submit')}
          </Button>
        </div>
      </div>
    </div>
  );
}
