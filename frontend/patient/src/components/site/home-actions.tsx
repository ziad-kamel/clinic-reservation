'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { usePatientSession } from './use-patient-session';

// Home page: the next steps for a signed-in patient, or a sign-in button for a visitor (card 2.6 fix).
export function HomeActions() {
  const t = useTranslations('home');
  const session = usePatientSession();

  if (session.status === 'loading') {
    return null;
  }
  if (session.status === 'guest') {
    return (
      <div className="flex flex-wrap gap-3">
        <Link href="/login" className="inline-block rounded-md bg-primary px-4 py-2 text-primary-foreground hover:opacity-90">
          {t('signIn')}
        </Link>
        <Link href="/register" className="inline-block rounded-md border px-4 py-2 hover:bg-muted">
          {t('register')}
        </Link>
      </div>
    );
  }
  const cards = [
    { href: '/doctors', title: t('browseDoctors'), hint: t('browseDoctorsHint') },
    { href: '/appointments', title: t('appointmentsCard'), hint: t('appointmentsHint') },
    { href: '/medical-history', title: t('historyCard'), hint: t('historyHint') },
  ];
  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground">{t('welcomeBack')}</p>
      <ul className="grid gap-4 sm:grid-cols-3">
        {cards.map((c) => (
          <li key={c.href}>
            <Link href={c.href} className="flex h-full flex-col gap-2 rounded-lg border bg-card p-5 hover:border-primary">
              <span className="font-medium">{c.title}</span>
              <span className="text-sm text-muted-foreground">{c.hint}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
