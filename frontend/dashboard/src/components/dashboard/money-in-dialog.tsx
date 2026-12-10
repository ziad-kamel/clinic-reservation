'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch, ApiError } from '@/lib/api';

const MAX_REASON = 500;

// Records other income for today (card 14.4, D-261). Patient and lab payments are recorded at the desk, not here.
export function MoneyInDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const t = useTranslations('money');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const value = Number(amount);
  const amountValid =
    amount.trim() !== '' &&
    Number.isFinite(value) &&
    value > 0 &&
    /^\d+(\.\d{1,2})?$/.test(amount.trim());
  const reasonValid = reason.trim() !== '';

  async function save() {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await apiFetch('/money/in', {
        method: 'POST',
        body: { amount: value, reason: reason.trim() },
      });
      setNotice(t('inSaved'));
      setAmount('');
      setReason('');
      onSaved();
    } catch (err) {
      setError(
        err instanceof ApiError && err.serverMessage ? err.serverMessage : t('errors.network'),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside
      role="dialog"
      aria-modal="true"
      aria-label={t('inTitle')}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4"
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col gap-4 overflow-y-auto rounded-lg bg-background p-5 shadow-lg">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-lg font-semibold">{t('inTitle')}</h2>
          <Button variant="outline" size="sm" onClick={onClose}>
            {t('close')}
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">{t('inHint')}</p>
        <label className="flex flex-col gap-1 text-sm">
          {t('amount')}
          <input
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            dir="ltr"
            className="rounded-md border border-input bg-background px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t('inReason')}
          <textarea
            value={reason}
            maxLength={MAX_REASON}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            className="rounded-md border border-input bg-background px-3 py-2"
          />
        </label>
        <Button
          className="self-start"
          disabled={busy || !amountValid || !reasonValid}
          onClick={save}
        >
          {busy ? t('saving') : t('save')}
        </Button>
        {notice && (
          <p role="status" className="text-sm text-navy">
            {notice}
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </aside>
  );
}
