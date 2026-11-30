'use client';

import { useEffect, useState } from 'react';
import { usePathname } from '@/i18n/navigation';
import { apiFetch } from '@/lib/api';

const SESSION_CHANGED = 'clinic:session-changed';

/** Call after signing in, registering or signing out, so the header and home page re-read the session. */
export function notifySessionChanged(): void {
  window.dispatchEvent(new Event(SESSION_CHANGED));
}

export type SessionState = { status: 'loading' } | { status: 'patient'; name: string } | { status: 'guest' };

/**
 * Whether the visitor is a signed-in patient, and their name. Re-reads /auth/me on every page change
 * (the site layout stays mounted, so a sign-in on another page would otherwise leave a stale header),
 * and when notifySessionChanged() runs.
 */
export function usePatientSession(): SessionState {
  const pathname = usePathname();
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<SessionState>({ status: 'loading' });

  useEffect(() => {
    const bump = () => setVersion((v) => v + 1);
    window.addEventListener(SESSION_CHANGED, bump);
    return () => window.removeEventListener(SESSION_CHANGED, bump);
  }, []);

  useEffect(() => {
    let active = true;
    apiFetch<{ subjectType: string; displayName?: string }>('/auth/me')
      .then((me) => {
        if (!active) return;
        setState(me.subjectType === 'patient' ? { status: 'patient', name: me.displayName ?? '' } : { status: 'guest' });
      })
      .catch(() => {
        if (active) setState({ status: 'guest' });
      });
    return () => {
      active = false;
    };
  }, [pathname, version]);

  return state;
}
