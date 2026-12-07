'use client';

import { ShellSkeleton } from './loading-shapes';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { LanguageSwitcher } from '@/components/language-switcher';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { apiFetch, ApiError } from '@/lib/api';
import { canAccess, menuFor, type Role } from '@/lib/roles';

export type StaffSession = {
  subjectType: 'staff' | 'patient';
  subjectId: string;
  clinicId: string;
  role?: Role;
};

const SessionContext = createContext<StaffSession | null>(null);

// Screens inside the shell read the signed-in staff member from here.
export function useSession(): StaffSession {
  const session = useContext(SessionContext);
  if (!session) {
    throw new Error('useSession must be used inside DashboardShell');
  }
  return session;
}

type Status = 'loading' | 'ready' | 'error';

export function DashboardShell({ children }: Readonly<{ children: ReactNode }>) {
  const t = useTranslations();
  const router = useRouter();
  const pathname = usePathname();
  const [session, setSession] = useState<StaffSession | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [attempt, setAttempt] = useState(0);

  // Checks the session once per attempt. A 401 means signed out, so go to the login page.
  useEffect(() => {
    let active = true;
    apiFetch<StaffSession>('/auth/me')
      .then((me) => {
        if (active) {
          setSession(me);
          setStatus('ready');
        }
      })
      .catch((err: unknown) => {
        if (!active) {
          return;
        }
        if (err instanceof ApiError && err.status === 401) {
          router.replace('/login');
        } else {
          setStatus('error');
        }
      });
    return () => {
      active = false;
    };
  }, [router, attempt]);

  // Route protection: a staff member who opens a page outside their role goes home.
  const staffRole = session?.subjectType === 'staff' ? session.role : undefined;
  const allowed = staffRole !== undefined && canAccess(staffRole, pathname);
  useEffect(() => {
    if (status === 'ready' && staffRole !== undefined && !allowed) {
      router.replace('/');
    }
  }, [status, staffRole, allowed, router]);

  async function signOut() {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // Even if the call fails, the login page is the right place to go next.
    }
    router.replace('/login');
  }

  if (status === 'loading') {
    return <ShellSkeleton label={t('shell.loading')} />;
  }

  if (status === 'error') {
    return (
      <div className="flex flex-col items-start gap-3 p-6">
        <p role="alert" className="text-destructive">
          {t('shell.networkError')}
        </p>
        <Button variant="outline" onClick={() => setAttempt((n) => n + 1)}>
          {t('shell.retry')}
        </Button>
      </div>
    );
  }

  if (!session || session.subjectType !== 'staff' || !staffRole) {
    return (
      <div className="flex flex-col items-start gap-3 p-6">
        <p>{t('shell.patientOnly')}</p>
        <Button variant="outline" onClick={signOut}>
          {t('nav.signOut')}
        </Button>
      </div>
    );
  }

  if (!allowed) {
    return null; // The effect above is redirecting.
  }

  return (
    <SessionContext.Provider value={session}>
      <div className="flex min-h-screen">
        <aside className="flex w-64 shrink-0 flex-col gap-4 border-e bg-card p-4">
          <Link href="/" className="text-lg font-semibold">
            {t('meta.title')}
          </Link>
          <nav aria-label={t('nav.menu')} className="flex flex-col gap-1 text-sm">
            {menuFor(staffRole).map((item) =>
              item.live ? (
                <Link
                  key={item.key}
                  href={item.href}
                  className="rounded-md px-3 py-2 hover:bg-muted"
                >
                  {t(`menu.${item.key}`)}
                </Link>
              ) : (
                <div key={item.key} className="flex items-center justify-between rounded-md px-3 py-2 text-muted-foreground">
                  <span>{t(`menu.${item.key}`)}</span>
                  <span className="rounded bg-muted px-1.5 py-0.5 text-xs">{t('soon')}</span>
                </div>
              ),
            )}
          </nav>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-background px-6 py-3">
            <span className="text-sm text-muted-foreground">{t(`roles.${staffRole}`)}</span>
            <div className="flex items-center gap-3">
              <LanguageSwitcher />
              <Button variant="outline" onClick={signOut}>
                {t('nav.signOut')}
              </Button>
            </div>
          </header>
          <main className="flex-1 p-6">{children}</main>
        </div>
      </div>
    </SessionContext.Provider>
  );
}
