'use client';

import { useTranslations } from 'next-intl';

// Lab dashboard: only the lab role can open it (menu and backend both enforce this, D-234).
// The lab screens are built in cards 12.2 to 12.12.
export default function LabPage() {
  const t = useTranslations('lab');

  return (
    <section className="flex flex-col gap-2">
      <h1 className="text-2xl font-semibold">{t('title')}</h1>
      <p className="text-muted-foreground">{t('subtitle')}</p>
    </section>
  );
}
