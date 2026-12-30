'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch } from '@/lib/api';

export type BreakGameKey = 'xo' | 'sudoku' | 'memory' | 'game2048';

const GAME_KEYS: readonly BreakGameKey[] = ['xo', 'sudoku', 'memory', 'game2048'];

// The chef-admin switches each break game on or off (D-377). Off games are hidden from staff and their pages refuse to open.
export function BreakGamesScreen() {
  const t = useTranslations();
  const [disabled, setDisabled] = useState<BreakGameKey[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ disabled: BreakGameKey[] }>('/break/games')
      .then((res) => setDisabled(res.disabled))
      .catch(() => setError(t('breakGamesAdmin.error')));
  }, [t]);

  function toggle(key: BreakGameKey) {
    setNotice(null);
    setDisabled((current) => {
      const list = current ?? [];
      return list.includes(key) ? list.filter((k) => k !== key) : [...list, key];
    });
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!disabled) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<{ disabled: BreakGameKey[] }>('/admin/break-games', {
        method: 'PUT',
        body: { disabled },
      });
      setDisabled(res.disabled);
      setNotice(t('breakGamesAdmin.saved'));
    } catch {
      setError(t('breakGamesAdmin.error'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex max-w-md flex-col gap-5 rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5">
      <div>
        <h1 className="text-xl font-semibold text-navy">{t('breakGamesAdmin.title')}</h1>
        <p className="text-sm text-muted-foreground">{t('breakGamesAdmin.subtitle')}</p>
      </div>
      <ul className="flex flex-col gap-3">
        {GAME_KEYS.map((key) => {
          const on = disabled !== null && !disabled.includes(key);
          return (
            <li key={key} className="flex items-center justify-between gap-3">
              <span>{t(`break.games.${key}`)}</span>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={on} disabled={disabled === null} onChange={() => toggle(key)} className="size-5 accent-primary" />
                {on ? t('breakGamesAdmin.on') : t('breakGamesAdmin.off')}
              </label>
            </li>
          );
        })}
      </ul>
      <Button type="submit" disabled={busy || disabled === null}>{t('breakGamesAdmin.save')}</Button>
      {notice && <p role="status" className="text-sm text-navy">{notice}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </form>
  );
}
