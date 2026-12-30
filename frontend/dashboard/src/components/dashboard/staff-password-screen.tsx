'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch, ApiError } from '@/lib/api';

// Staff set their own password (ziad, 30 Dec). The current password must be right. Other sessions stay open.
export function StaffPasswordScreen() {
  const t = useTranslations('staffPassword');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setDone(false);
    if (next !== confirm) {
      setError(t('errors.mismatch'));
      return;
    }
    setBusy(true);
    try {
      await apiFetch('/auth/staff/password', {
        method: 'POST',
        body: { currentPassword: current, newPassword: next },
      });
      setCurrent('');
      setNext('');
      setConfirm('');
      setDone(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) setError(t('errors.wrongCurrent'));
      else setError(t('errors.network'));
    } finally {
      setBusy(false);
    }
  }

  const input = 'h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none';

  return (
    <form onSubmit={onSubmit} className="flex max-w-md flex-col gap-5 rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5">
      <div>
        <h1 className="text-xl font-semibold text-navy">{t('title')}</h1>
        <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
      </div>
      <label className="flex flex-col gap-1 text-sm">
        {t('current')}
        <input type="password" required value={current} onChange={(e) => setCurrent(e.target.value)} className={input} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        {t('new')}
        <input type="password" required minLength={8} value={next} onChange={(e) => setNext(e.target.value)} className={input} />
        <span className="text-xs text-muted-foreground">{t('hint')}</span>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        {t('confirm')}
        <input type="password" required minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} className={input} />
      </label>
      <Button type="submit" disabled={busy}>{busy ? t('saving') : t('submit')}</Button>
      {done && <p role="status" className="text-sm text-navy">{t('done')}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </form>
  );
}
