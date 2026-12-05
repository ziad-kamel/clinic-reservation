'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch, ApiError, CLINIC_ID } from '@/lib/api';
import { Link, useRouter } from '@/i18n/navigation';
import { notifySessionChanged } from './use-patient-session';
import { nextFromLocation } from '@/lib/safe-next';

// Public sign-up for patients (card 2.1). A new patient gets the "normal" type and is signed in straight away.
export function PatientRegisterForm() {
  const t = useTranslations('register');
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!CLINIC_ID) {
      setError(t('errors.config'));
      return;
    }
    setBusy(true);
    try {
      await apiFetch('/auth/patients/register', {
        method: 'POST',
        body: { clinicId: CLINIC_ID, fullName: fullName.trim(), phone, password, consentWhatsapp: consent },
      });
      notifySessionChanged();
      router.replace(nextFromLocation() ?? '/');
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) setError(t('errors.duplicate'));
      else if (err instanceof ApiError && err.status === 400) setError(t('errors.invalid'));
      else setError(t('errors.network'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5 rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5">
      <div>
        <h1 className="text-2xl font-semibold text-navy">{t('title')}</h1>
        <p className="text-muted-foreground">{t('subtitle')}</p>
      </div>

      <label className="flex flex-col gap-1 text-sm">
        {t('fullName')}
        <input
          name="fullName"
          autoComplete="name"
          required
          minLength={2}
          maxLength={120}
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm">
        {t('phone')}
        <input
          type="tel"
          inputMode="tel"
          dir="ltr"
          autoComplete="tel"
          required
          maxLength={20}
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
        />
        <span className="text-xs text-muted-foreground">{t('phoneHint')}</span>
      </label>

      <label className="flex flex-col gap-1 text-sm">
        {t('password')}
        <input
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={200}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
        />
        <span className="text-xs text-muted-foreground">{t('passwordHint')}</span>
      </label>

      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1" />
        <span>{t('consent')}</span>
      </label>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <Button type="submit" disabled={busy}>
        {busy ? t('submitting') : t('submit')}
      </Button>

      <Link href="/login" className="text-sm text-primary underline-offset-4 hover:underline">
        {t('toLogin')}
      </Link>
    </form>
  );
}
