'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from '@/i18n/navigation';
import { apiFetch } from '@/lib/api';

const PASSWORD_PAGE = '/account/password';

/**
 * A patient whose password is still the phone number (set by the front desk) must choose their own
 * before using any other page (D-212). Every page except the password page sends them there.
 */
export function PasswordGate() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (pathname === PASSWORD_PAGE) return;
    let active = true;
    apiFetch<{ subjectType: string; mustChangePassword?: boolean }>('/auth/me')
      .then((me) => {
        if (active && me.subjectType === 'patient' && me.mustChangePassword) {
          router.replace(PASSWORD_PAGE);
        }
      })
      .catch(() => {
        // Not signed in, or the check failed: nothing to gate.
      });
    return () => {
      active = false;
    };
  }, [pathname, router]);

  return null;
}
