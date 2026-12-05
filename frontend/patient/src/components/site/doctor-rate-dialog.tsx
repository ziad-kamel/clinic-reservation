'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { StarPicker } from '@/components/site/star-picker';
import { apiFetch, ApiError } from '@/lib/api';

type Props = { doctorId: string; doctorName: string; onClose: () => void; onSaved: () => void };

/**
 * Rate a doctor without a visit (D-228). A signed-in patient gives 1 to 5 stars once per doctor.
 * Ratings cannot be changed afterwards (FR-P12).
 */
export function DoctorRateDialog({ doctorId, doctorName, onClose, onSaved }: Props) {
  const t = useTranslations('rating');
  const [stars, setStars] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (stars === null) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch('/ratings', { method: 'POST', body: { doctorId, stars } });
      onSaved();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setError(t('doctorAlreadyRated'));
      } else if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        setError(t('signInAgain'));
      } else {
        setError(t('error'));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="doctor-rate-title"
        className="flex w-full max-w-md flex-col gap-5 rounded-3xl border bg-card p-6 shadow-xl shadow-navy/10"
      >
        <div className="flex flex-col gap-2">
          <h2 id="doctor-rate-title" className="text-lg font-semibold text-navy">
            {t('doctorTitle', { doctor: doctorName })}
          </h2>
          <p className="text-sm text-muted-foreground">{t('doctorHint')}</p>
        </div>

        <StarPicker
          value={stars}
          onChange={setStars}
          label={t('doctorTitle', { doctor: doctorName })}
        />

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={busy}>
            {t('cancel')}
          </Button>
          <Button onClick={submit} disabled={busy || stars === null}>
            {busy ? t('submitting') : t('submit')}
          </Button>
        </div>
      </div>
    </div>
  );
}
