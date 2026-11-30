'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch } from '@/lib/api';
import { Link, useRouter } from '@/i18n/navigation';
import { usePatientSession } from './use-patient-session';

// Header links: a signed-in patient sees their pages and can sign out; a visitor sees Sign in (card 2.6 fix).
export function SiteNav() {
  const t = useTranslations('nav');
  const router = useRouter();
  const session = usePatientSession();

  async function signOut() {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } finally {
      router.replace('/');
      router.refresh();
    }
  }

  return (
    <nav className="flex flex-wrap items-center gap-4 text-sm">
      <Link href="/" className="hover:underline">
        {t('home')}
      </Link>
      <Link href="/doctors" className="hover:underline">
        {t('doctors')}
      </Link>
      {session === 'patient' && (
        <>
          <Link href="/appointments" className="hover:underline">
            {t('appointments')}
          </Link>
          <Link href="/medical-history" className="hover:underline">
            {t('medicalHistory')}
          </Link>
          <Button variant="outline" size="sm" onClick={signOut}>
            {t('signOut')}
          </Button>
        </>
      )}
      {session === 'guest' && (
        <Link href="/login" className="rounded-md bg-primary px-3 py-1.5 text-primary-foreground hover:opacity-90">
          {t('signIn')}
        </Link>
      )}
    </nav>
  );
}
