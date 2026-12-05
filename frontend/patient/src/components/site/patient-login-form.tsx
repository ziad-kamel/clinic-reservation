'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch, ApiError, CLINIC_ID } from '@/lib/api';
import { Link, useRouter } from '@/i18n/navigation';
import { notifySessionChanged } from './use-patient-session';
import { nextFromLocation } from '@/lib/safe-next';

export function PatientLoginForm() {
  const t = useTranslations('login');
  const tRegister = useTranslations('register');
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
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
      const res = await apiFetch<{ mustChangePassword?: boolean }>('/auth/patients/login', {
        method: 'POST',
        body: { clinicId: CLINIC_ID, phone, password },
      });
      notifySessionChanged();
      // The desk set the first password (the phone number): change it before anything else (D-212).
      // A visitor who came from a booking goes back to it (?next=...). The password change still comes first.
      router.replace(res.mustChangePassword ? '/account/password' : (nextFromLocation() ?? '/'));
    } catch (err) {
      const unauthorized = err instanceof ApiError && err.status === 401;
      setError(unauthorized ? t('errors.invalid') : t('errors.network'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5 rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5">
      <h1 className="text-2xl font-semibold text-navy">{t('title')}</h1>

      <label className="flex flex-col gap-1 text-sm">
        {t('phone')}
        <input
          type="tel"
          inputMode="tel"
          dir="ltr"
          autoComplete="tel"
          required
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm">
        {t('password')}
        <input
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
        />
      </label>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <Button type="submit" disabled={busy}>
        {busy ? t('submitting') : t('submit')}
      </Button>

      <Link href="/register" className="text-center text-sm text-primary underline-offset-4 hover:underline">
        {tRegister('fromLogin')}
      </Link>
    </form>
  );
}
