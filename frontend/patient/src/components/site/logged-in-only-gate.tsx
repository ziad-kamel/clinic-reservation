'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Link, usePathname } from '@/i18n/navigation';
import { usePatientSession } from './use-patient-session';

/**
 * Shows the book control of an offer. A logged-in-only offer (26 Dec, ziad) shows it to signed-in patients only; a guest
 * sees a Log in to book button instead. While the session is still loading, nothing shows, so a patient never sees
 * the login button for a moment. Offers that are open to everyone show their book control as before.
 */
export function LoggedInOnlyGate({ loggedInOnly, children }: { loggedInOnly: boolean; children: ReactNode }) {
  const session = usePatientSession();
  if (!loggedInOnly || session.status === 'patient') return <>{children}</>;
  if (session.status === 'loading') return null;
  return <LoginToBook />;
}

function LoginToBook() {
  const t = useTranslations('offers');
  const pathname = usePathname();
  return (
    <Button asChild size="sm" variant="outline">
      <Link href={`/login?next=${encodeURIComponent(pathname)}`}>{t('loginToBook')}</Link>
    </Button>
  );
}
