'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch } from '@/lib/api';
import { Link, useRouter } from '@/i18n/navigation';
import { notifySessionChanged, usePatientSession } from './use-patient-session';
import { HIDE_1_1_FEATURES } from '@/lib/version';

// Header links: a signed-in patient sees their pages and can sign out; a visitor sees Sign in (card 2.6 fix).
export function SiteNav() {
  const t = useTranslations('nav');
  const tLanding = useTranslations('landing');
  const router = useRouter();
  const session = usePatientSession();

  async function signOut() {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } finally {
      notifySessionChanged();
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
      <Link href="/offers" className="hover:underline">
        {t('offers')}
      </Link>
      {session.status === 'patient' && (
        <>
          {/* The greeting moved here from the home hero (ziad, 26 Dec). */}
          <span className="font-medium text-primary">{tLanding('welcomeBack', { name: session.name })}</span>
          <span className="flex items-center gap-2 border-s ps-4" aria-label={t('accountLabel')}>
            <span className="font-medium">{session.name}</span>
            <span className="text-muted-foreground">{t('patientType')}</span>
          </span>
          <Link href="/appointments" className="hover:underline">
            {t('appointments')}
          </Link>
          {!HIDE_1_1_FEATURES && (
            <>
              <Link href="/medical-history" className="hover:underline">
                {t('medicalHistory')}
              </Link>
              <Link href="/prescriptions" className="hover:underline">
                {t('prescriptions')}
              </Link>
              <Link href="/lab-results" className="hover:underline">
                {t('labResults')}
              </Link>
            </>
          )}
          <Button variant="outline" size="sm" onClick={signOut}>
            {t('signOut')}
          </Button>
        </>
      )}
      {session.status === 'guest' && (
        <Link
          href="/login"
          className="rounded-md bg-primary px-3 py-1.5 text-primary-foreground hover:opacity-90"
        >
          {t('signIn')}
        </Link>
      )}
    </nav>
  );
}
