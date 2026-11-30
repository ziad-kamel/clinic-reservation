'use client';

import { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

export type SessionState = 'loading' | 'patient' | 'guest';

/** Whether the visitor is a signed-in patient. Reads the session from the backend (card 2.6 fix). */
export function usePatientSession(): SessionState {
  const [state, setState] = useState<SessionState>('loading');
  useEffect(() => {
    let active = true;
    apiFetch<{ subjectType: string }>('/auth/me')
      .then((me) => active && setState(me.subjectType === 'patient' ? 'patient' : 'guest'))
      .catch(() => active && setState('guest'));
    return () => {
      active = false;
    };
  }, []);
  return state;
}
