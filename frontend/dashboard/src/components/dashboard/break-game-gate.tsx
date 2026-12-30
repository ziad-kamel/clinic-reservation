'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { apiFetch } from '@/lib/api';
import { Link } from '@/i18n/navigation';
import type { BreakGameKey } from './break-games-screen';

// Shows a break game only while the chef-admin has it on (D-377). A switched-off game shows a note instead.
export function BreakGameGate({ game, children }: Readonly<{ game: BreakGameKey; children: ReactNode }>) {
  const t = useTranslations('breakPage');
  const [state, setState] = useState<'loading' | 'on' | 'off'>('loading');

  useEffect(() => {
    let active = true;
    apiFetch<{ disabled: BreakGameKey[] }>('/break/games')
      .then((res) => {
        if (active) setState(res.disabled.includes(game) ? 'off' : 'on');
      })
      .catch(() => {
        // If the list cannot load, keep the game on. The break page itself still needs a signed-in staff member.
        if (active) setState('on');
      });
    return () => {
      active = false;
    };
  }, [game]);

  if (state === 'loading') return null;
  if (state === 'off') {
    return (
      <div className="flex flex-col items-start gap-3 rounded-2xl border bg-card p-6">
        <p>{t('off')}</p>
        <Link href="/break" className="text-primary underline">{t('back')}</Link>
      </div>
    );
  }
  return <>{children}</>;
}
