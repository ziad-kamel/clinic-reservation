'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { MoneyCashSummary } from './money-cash-summary';
import { MoneyInDialog } from './money-in-dialog';
import { MoneyOutDialog } from './money-out-dialog';

// The money panel on the staff home page (cards 14.3 and 14.4): record money in or out, and today's cash position.
export function MoneyOutPanel() {
  const t = useTranslations('money');
  const [open, setOpen] = useState<'in' | 'out' | null>(null);
  // Bumped after each saved entry, so the cash position is read again.
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold text-navy">{t('panelTitle')}</h2>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setOpen('in')}>{t('openInButton')}</Button>
        <Button variant="outline" onClick={() => setOpen('out')}>
          {t('openButton')}
        </Button>
      </div>
      <MoneyCashSummary refreshKey={refreshKey} />
      {open === 'out' && (
        <MoneyOutDialog onClose={() => setOpen(null)} onSaved={() => setRefreshKey((k) => k + 1)} />
      )}
      {open === 'in' && (
        <MoneyInDialog onClose={() => setOpen(null)} onSaved={() => setRefreshKey((k) => k + 1)} />
      )}
    </section>
  );
}
