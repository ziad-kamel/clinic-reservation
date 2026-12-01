'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch, ApiError } from '@/lib/api';
import { Link } from '@/i18n/navigation';

type Preview = {
  doctorPrice: number;
  typeDiscountPercent: number;
  typeDiscountAmount: number;
  offerDiscountPercent: number;
  offerDiscountAmount: number;
  finalPrice: number;
  offer: { titleAr: string; titleEn: string; discountPercent: number } | null;
};

// Books one free time (card 2.4). The booking is saved as pending, then the patient continues on WhatsApp (FR-P4, FR-P5).
export function BookingPanel({
  doctorId,
  startsAt,
  timeZone,
}: {
  doctorId: string;
  startsAt: string;
  timeZone: string;
}) {
  const t = useTranslations('booking');
  const locale = useLocale() === 'ar' ? 'ar' : 'en';
  const [preview, setPreview] = useState<Preview | null>(null);
  const [needsSignIn, setNeedsSignIn] = useState<'signIn' | 'wrongAccount' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiFetch<Preview>(`/appointments/price-preview?doctorId=${doctorId}`)
      .then(setPreview)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) setNeedsSignIn('signIn');
        else if (err instanceof ApiError && err.status === 403) setNeedsSignIn('wrongAccount');
        else if (err instanceof ApiError && err.status === 409) setError(t('errors.notBookable'));
        else setError(t('errors.network'));
      });
  }, [doctorId, t]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError(null);
    setBusy(true);
    try {
      const result = await apiFetch<{ whatsappUrl: string }>('/appointments', {
        method: 'POST',
        body: { doctorId, startsAt, complaint: String(data.get('complaint') ?? '').trim(), locale },
      });
      // Hand over to WhatsApp with the booking filled in.
      window.location.assign(result.whatsappUrl);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) setNeedsSignIn('signIn');
      else if (err instanceof ApiError && err.status === 403) setNeedsSignIn('wrongAccount');
      else if (err instanceof ApiError && err.status === 409) setError(t('errors.taken'));
      else if (err instanceof ApiError && err.status === 400) setError(t('errors.invalid'));
      else setError(t('errors.network'));
      setBusy(false);
    }
  }

  if (needsSignIn) {
    return (
      <div className="flex flex-col gap-3">
        <p>{t(needsSignIn === 'wrongAccount' ? 'signInWrongAccount' : 'signInNeeded')}</p>
        <Link href="/login" className="text-primary underline-offset-4 hover:underline">
          {t('signIn')}
        </Link>
      </div>
    );
  }

  const when = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
  }).format(new Date(startsAt));

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 rounded-lg border bg-card p-5">
      <h3 className="font-medium">{t('title')}</h3>
      <p className="text-sm">{t('when', { when })}</p>

      {preview && (
        <dl className="grid grid-cols-2 gap-1 text-sm">
          <dt className="text-muted-foreground">{t('doctorPrice')}</dt>
          <dd>{preview.doctorPrice.toFixed(2)}</dd>
          {preview.typeDiscountPercent > 0 && (
            <>
              <dt className="text-muted-foreground">{t('typeDiscount', { percent: preview.typeDiscountPercent })}</dt>
              <dd>-{preview.typeDiscountAmount.toFixed(2)}</dd>
            </>
          )}
          {preview.offer && (
            <>
              <dt className="text-muted-foreground">
                {t('offerDiscount', { title: locale === 'ar' ? preview.offer.titleAr : preview.offer.titleEn, percent: preview.offerDiscountPercent })}
              </dt>
              <dd>-{preview.offerDiscountAmount.toFixed(2)}</dd>
            </>
          )}
          <dt className="font-medium">{t('finalPrice')}</dt>
          <dd className="font-medium">{preview.finalPrice.toFixed(2)}</dd>
        </dl>
      )}

      <label className="flex flex-col gap-1 text-sm">
        {t('complaint')}
        <textarea name="complaint" required minLength={2} maxLength={1000} rows={3} className="rounded-md border border-input bg-background px-3 py-2" />
        <span className="text-xs text-muted-foreground">{t('complaintHint')}</span>
      </label>

      <Button type="submit" disabled={busy || !preview} className="w-fit">
        {busy ? t('confirming') : t('confirm')}
      </Button>
      {!preview && !error && <p className="text-xs text-muted-foreground">{t('pricePending')}</p>}
      <p className="text-xs text-muted-foreground">{t('afterNote')}</p>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}
