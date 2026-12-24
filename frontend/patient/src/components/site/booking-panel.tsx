'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { apiFetch, ApiError } from '@/lib/api';
import { Link } from '@/i18n/navigation';

type Preview = {
  doctorPrice: number;
  typeDiscountPercent: number;
  typeDiscountAmount: number;
  offerDiscountPercent: number;
  offerDiscountAmount: number;
  finalPrice: number;
  patientType: { nameAr: string; nameEn: string };
  offer: { titleAr: string; titleEn: string; discountPercent: number | null } | null;
};

// Three steps shown above the booking card (V1.1-5c): the time is already picked when this card shows.
function BookingSteps({ current }: { current: 2 | 3 }) {
  const t = useTranslations('booking.steps');
  const items = [
    { n: 1, label: t('time') },
    { n: 2, label: t('details') },
    { n: 3, label: t('confirm') },
  ];
  return (
    <ol aria-label={t('label')} className="flex items-center gap-2 text-xs">
      {items.map(({ n, label }, i) => {
        const done = n < current;
        const active = n === current;
        return (
          <li key={n} aria-current={active ? 'step' : undefined} className="flex flex-1 items-center gap-2">
            <span
              className={cn(
                'flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold',
                (done || active) && 'border-primary text-primary',
                done && 'bg-primary text-white',
              )}
            >
              {n}
            </span>
            <span className={cn(active ? 'font-semibold text-navy' : 'text-muted-foreground')}>{label}</span>
            {i < items.length - 1 && <span className="ms-1 h-px flex-1 bg-muted" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}

// Books one free time (card 2.4). The booking is saved as pending, then the patient continues on WhatsApp (FR-P4, FR-P5).
export function BookingPanel({
  doctorId,
  startsAt,
  endsAt,
  timeZone,
}: {
  doctorId: string;
  // The window the patient picked. The visit takes the first free slot in it (D-326).
  startsAt: string;
  endsAt: string;
  timeZone: string;
}) {
  const t = useTranslations('booking');
  const locale = useLocale() === 'ar' ? 'ar' : 'en';
  const [preview, setPreview] = useState<Preview | null>(null);
  const [needsSignIn, setNeedsSignIn] = useState<'signIn' | 'wrongAccount' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // An appointment asks for a complaint; a consultation does not (D-205).
  const [kind, setKind] = useState<'appointment' | 'consultation'>('appointment');
  // After a successful booking, the patient sees the queue number before continuing to WhatsApp.
  const [booked, setBooked] = useState<{ kind: string; queueNumber: number | null; whatsappUrl: string } | null>(null);

  // Back to this doctor after signing in or up (the visitor picks the time again).
  const bookingPath = `/doctors/${doctorId}`;

  useEffect(() => {
    setPreview(null);
    setError(null);
    apiFetch<Preview>(`/appointments/price-preview?doctorId=${doctorId}&kind=${kind}`)
      .then(setPreview)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) setNeedsSignIn('signIn');
        else if (err instanceof ApiError && err.status === 403) setNeedsSignIn('wrongAccount');
        else if (err instanceof ApiError && err.status === 409)
          setError(kind === 'consultation' ? t('errors.noConsultation') : t('errors.notBookable'));
        else setError(t('errors.network'));
      });
  }, [doctorId, kind, t]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError(null);
    setBusy(true);
    try {
      const result = await apiFetch<{
        whatsappUrl: string;
        appointment: { kind: string; queueNumber: number | null };
      }>('/appointments', {
        method: 'POST',
        body: {
          doctorId,
          startsAt,
          kind,
          ...(kind === 'appointment' ? { complaint: String(data.get('complaint') ?? '').trim() } : {}),
          locale,
        },
      });
      // Show the queue number first. WhatsApp is a link the patient follows, not an automatic redirect.
      setBooked({
        kind: result.appointment.kind,
        queueNumber: result.appointment.queueNumber,
        whatsappUrl: result.whatsappUrl,
      });
      setBusy(false);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) setNeedsSignIn('signIn');
      else if (err instanceof ApiError && err.status === 403) setNeedsSignIn('wrongAccount');
      else if (err instanceof ApiError && err.status === 409)
        setError(kind === 'consultation' ? t('errors.noConsultation') : t('errors.taken'));
      else if (err instanceof ApiError && err.status === 400) setError(t('errors.invalid'));
      else setError(t('errors.network'));
      setBusy(false);
    }
  }

  if (needsSignIn) {
    return (
      <div className="flex flex-col gap-3">
        <p>{t(needsSignIn === 'wrongAccount' ? 'signInWrongAccount' : 'signInNeeded')}</p>
        <div className="flex flex-wrap gap-4">
          <Link href={`/login?next=${encodeURIComponent(bookingPath)}`} className="text-primary underline-offset-4 hover:underline">
            {t('signIn')}
          </Link>
          <Link href={`/register?next=${encodeURIComponent(bookingPath)}`} className="text-primary underline-offset-4 hover:underline">
            {t('createAccount')}
          </Link>
        </div>
      </div>
    );
  }

  const tag = locale === 'ar' ? 'ar-EG' : 'en-GB';
  const timeFmt = new Intl.DateTimeFormat(tag, { hour: '2-digit', minute: '2-digit', hour12: true, timeZone });
  const day = new Intl.DateTimeFormat(tag, { dateStyle: 'medium', timeZone }).format(new Date(startsAt));
  const when = `${day}, ${t('windowRange', { from: timeFmt.format(new Date(startsAt)), to: timeFmt.format(new Date(endsAt)) })}`;

  if (booked) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border bg-card p-6 text-sm shadow-sm shadow-navy/5">
        <BookingSteps current={3} />
        <h3 className="text-lg font-semibold text-navy">{t('done.title')}</h3>
        <p>{t('when', { when })}</p>
        <p>{t(`kind.${booked.kind}`)}</p>
        {booked.queueNumber !== null && (
          <p className="rounded-xl bg-accent p-4 text-lg font-semibold text-accent-foreground">{t('done.queue', { number: booked.queueNumber })}</p>
        )}
        <p className="text-xs text-muted-foreground">{t('done.queueHint')}</p>
        <a href={booked.whatsappUrl} className={cn(buttonVariants(), 'w-fit')}>
          {t('done.whatsapp')}
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5 rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5">
      <BookingSteps current={2} />
      <h3 className="text-lg font-semibold text-navy">{t('title')}</h3>
      <p className="text-sm">{t('when', { when })}</p>

      <fieldset className="flex flex-col gap-2 text-sm">
        <legend className="mb-1 font-medium">{t('kind.label')}</legend>
        <label className="flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition-colors hover:bg-accent has-[:checked]:border-primary has-[:checked]:bg-accent">
          <input type="radio" name="kind" value="appointment" className="accent-primary" checked={kind === 'appointment'} onChange={() => setKind('appointment')} />
          {t('kind.appointment')}
        </label>
        <label className="flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition-colors hover:bg-accent has-[:checked]:border-primary has-[:checked]:bg-accent">
          <input type="radio" name="kind" value="consultation" className="accent-primary" checked={kind === 'consultation'} onChange={() => setKind('consultation')} />
          {t('kind.consultation')}
        </label>
        {kind === 'consultation' && <span className="text-xs text-muted-foreground">{t('kind.consultationNote')}</span>}
      </fieldset>

      {preview && (
        <dl className="grid grid-cols-2 gap-2 rounded-xl bg-muted/60 p-4 text-sm">
          <dt className="text-muted-foreground">{t('doctorPrice')}</dt>
          <dd>{preview.doctorPrice.toFixed(2)}</dd>
          {preview.typeDiscountPercent > 0 && (
            <>
              <dt className="text-muted-foreground">
                {t('typeDiscount', {
                  name: locale === 'ar' ? preview.patientType.nameAr : preview.patientType.nameEn,
                  percent: preview.typeDiscountPercent,
                })}
              </dt>
              <dd>-{preview.typeDiscountAmount.toFixed(2)}</dd>
            </>
          )}
          {preview.offer && (
            <>
              <dt className="text-muted-foreground">
                {preview.offer.discountPercent !== null
                  ? t('offerDiscount', { title: locale === 'ar' ? preview.offer.titleAr : preview.offer.titleEn, percent: preview.offerDiscountPercent })
                  : t('offerAmountDiscount', { title: locale === 'ar' ? preview.offer.titleAr : preview.offer.titleEn })}
              </dt>
              <dd>-{preview.offerDiscountAmount.toFixed(2)}</dd>
            </>
          )}
          <dt className="mt-1 border-t pt-2 font-semibold text-navy">{t('finalPrice')}</dt>
          <dd className="mt-1 border-t pt-2 text-lg font-bold text-navy">{preview.finalPrice.toFixed(2)}</dd>
        </dl>
      )}

      {kind === 'appointment' && (
        <label className="flex flex-col gap-1 text-sm">
          {t('complaint')}
          <textarea name="complaint" required minLength={2} maxLength={1000} rows={3} className="rounded-xl border border-input bg-background px-3 py-2 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none" />
          <span className="text-xs text-muted-foreground">{t('complaintHint')}</span>
        </label>
      )}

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
