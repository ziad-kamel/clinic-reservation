'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch, ApiError } from '@/lib/api';
import { useRouter } from '@/i18n/navigation';

// A patient sets their own password (card 10.7, D-212). Used on first sign-in after the desk created the account.
export function ChangePasswordForm() {
  const t = useTranslations('password');
  const router = useRouter();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (next !== confirm) {
      setError(t('errors.mismatch'));
      return;
    }
    setBusy(true);
    try {
      await apiFetch('/auth/patients/password', {
        method: 'POST',
        body: { currentPassword: current, newPassword: next },
      });
      router.replace('/');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) setError(t('errors.wrongCurrent'));
      else if (err instanceof ApiError && err.status === 403) setError(t('errors.signIn'));
      else setError(t('errors.network'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5 rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5">
      <div>
        <h1 className="text-xl font-semibold text-navy">{t('title')}</h1>
        <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
      </div>
      <label className="flex flex-col gap-1 text-sm">
        {t('current')}
        <input type="password" required value={current} onChange={(e) => setCurrent(e.target.value)} className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none" />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        {t('new')}
        <input type="password" required minLength={8} value={next} onChange={(e) => setNext(e.target.value)} className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none" />
        <span className="text-xs text-muted-foreground">{t('hint')}</span>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        {t('confirm')}
        <input type="password" required minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none" />
      </label>
      <Button type="submit" disabled={busy}>{busy ? t('saving') : t('submit')}</Button>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </form>
  );
}
