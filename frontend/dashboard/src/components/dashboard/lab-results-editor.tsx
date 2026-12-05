'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch, ApiError } from '@/lib/api';

export type ResultFlag = 'high' | 'normal' | 'low';
const FLAGS: ResultFlag[] = ['high', 'normal', 'low'];

export type ResultItem = {
  itemId: string;
  nameAr: string;
  nameEn: string;
  value: string | null;
  flag: ResultFlag | null;
  /** A calculated test (card 12.10): its value is worked out from other tests, so only the flag is chosen. */
  calculated?: boolean;
};

// Result entry for one booking (card 12.6, D-245). Each test is saved on its own. Publishing needs every test filled in
// and a paid booking. Once published, the values are locked and the patient can see them.
export function LabResultsEditor({
  bookingId,
  items,
  paid,
  publishedAt,
  onChanged,
}: {
  bookingId: string;
  items: ResultItem[];
  paid: boolean;
  publishedAt: string | null;
  onChanged: () => void;
}) {
  const t = useTranslations('labResults');
  const locale = useLocale();
  const [values, setValues] = useState<Record<string, string>>({});
  const [flags, setFlags] = useState<Record<string, ResultFlag | ''>>({});
  // Calculated values that the last save changed. They show at once, before the booking reloads (card 12.10).
  const [computed, setComputed] = useState<Record<string, string | null>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Show what is saved on the server whenever the booking reloads.
  useEffect(() => {
    setValues(Object.fromEntries(items.map((item) => [item.itemId, item.value ?? ''])));
    setFlags(Object.fromEntries(items.map((item) => [item.itemId, item.flag ?? ''])));
    setComputed({});
  }, [items]);

  // What a row shows: a calculated test follows the latest save, other tests show what the lab typed.
  function valueOf(item: ResultItem): string | null {
    if (item.calculated === true && item.itemId in computed) return computed[item.itemId];
    return item.value;
  }

  const locked = publishedAt !== null;
  const name = (item: ResultItem) => (locale === 'ar' ? item.nameAr : item.nameEn);
  const allFilled = items.every((item) => item.value !== null && item.flag !== null);
  const when = publishedAt
    ? new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
        dateStyle: 'medium',
        timeStyle: 'short',
        hour12: true,
      }).format(new Date(publishedAt))
    : '';

  function refusedMessage(err: unknown): string {
    if (err instanceof ApiError && err.status === 409) return t('errors.refused');
    if (err instanceof ApiError && err.status === 400) return t('errors.check');
    return t('errors.network');
  }

  async function save(item: ResultItem) {
    // A calculated value is sent as it is shown; the server works it out again and keeps its own figure.
    const value = (values[item.itemId] ?? '').trim();
    const flag = flags[item.itemId] || null;
    setError(null);
    setBusyId(item.itemId);
    try {
      const saved = await apiFetch<{
        calculated: { itemId: string; value: string | null }[];
      }>(`/lab/bookings/${bookingId}/items/${item.itemId}/result`, {
        method: 'PUT',
        body: { value, flag },
      });
      setComputed(Object.fromEntries(saved.calculated.map((row) => [row.itemId, row.value])));
      onChanged();
    } catch (err) {
      setError(refusedMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  async function publish() {
    setError(null);
    setPublishing(true);
    try {
      await apiFetch(`/lab/bookings/${bookingId}/publish`, { method: 'POST' });
      onChanged();
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 409 ? t('errors.publishRefused') : t('errors.network'),
      );
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 border-t pt-3">
      <h3 className="text-sm font-semibold">{t('title')}</h3>

      {locked && <p className="text-sm">{t('published', { date: when })}</p>}
      {!locked && !paid && <p className="text-sm text-muted-foreground">{t('payFirst')}</p>}

      <ul className="flex flex-col gap-2">
        {items.map((item) => {
          const calculated = item.calculated === true;
          const shown = calculated ? valueOf(item) : null;
          const value = calculated ? '' : (values[item.itemId] ?? '').trim();
          const flag = flags[item.itemId] || '';
          // A calculated value is never typed, so only a changed flag makes it dirty.
          const dirty = calculated
            ? flag !== (item.flag ?? '')
            : value !== (item.value ?? '') || flag !== (item.flag ?? '');
          const ready = (calculated ? shown !== null : value !== '') && flag !== '';
          return (
            <li key={item.itemId} className="flex flex-wrap items-center gap-2 text-sm">
              <span className="min-w-40 flex-1">
                {name(item)}
                {calculated && (
                  <span className="ms-2 text-xs text-muted-foreground">
                    {shown === null ? t('calculatedWaiting') : t('calculated')}
                  </span>
                )}
              </span>
              <input
                aria-label={name(item)}
                value={calculated ? (shown ?? '') : (values[item.itemId] ?? '')}
                onChange={(e) => setValues((prev) => ({ ...prev, [item.itemId]: e.target.value }))}
                disabled={locked || !paid || calculated}
                maxLength={500}
                className="w-40 h-10 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none disabled:opacity-60"
              />
              <select
                aria-label={`${name(item)} · ${t('flagLabel')}`}
                value={flag}
                onChange={(e) =>
                  setFlags((prev) => ({ ...prev, [item.itemId]: e.target.value as ResultFlag | '' }))
                }
                disabled={locked || !paid}
                className="h-10 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none disabled:opacity-60"
              >
                <option value="">{t('selectFlag')}</option>
                {FLAGS.map((option) => (
                  <option key={option} value={option}>
                    {t(`flags.${option}`)}
                  </option>
                ))}
              </select>
              {!locked && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => save(item)}
                  disabled={!paid || busyId !== null || !dirty || !ready}
                >
                  {busyId === item.itemId ? t('saving') : t('save')}
                </Button>
              )}
            </li>
          );
        })}
      </ul>

      {!locked && (
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={publish} disabled={!paid || !allFilled || publishing}>
            {publishing ? t('publishing') : t('publish')}
          </Button>
          {paid && !allFilled && <span className="text-xs text-muted-foreground">{t('incomplete')}</span>}
        </div>
      )}

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
