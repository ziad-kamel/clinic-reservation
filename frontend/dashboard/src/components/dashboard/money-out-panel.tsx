'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { MoneyOutDialog } from './money-out-dialog';

// The money out button on the staff home page (card 14.3). It opens the popup.
export function MoneyOutPanel() {
  const t = useTranslations('money');
  const [open, setOpen] = useState(false);

  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold text-navy">{t('panelTitle')}</h2>
      <div>
        <Button onClick={() => setOpen(true)}>{t('openButton')}</Button>
      </div>
      {open && <MoneyOutDialog onClose={() => setOpen(false)} />}
    </section>
  );
}
