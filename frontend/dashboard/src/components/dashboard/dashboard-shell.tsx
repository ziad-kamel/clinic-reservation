'use client';

import { ShellSkeleton } from './loading-shapes';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { LanguageSwitcher } from '@/components/language-switcher';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { MENU_ICONS } from '@/components/dashboard/menu-icons';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { apiFetch, ApiError, VIEW_AS_STORAGE_KEY } from '@/lib/api';
import { canAccess, menuFor, VIEWABLE_ROLES, type Role } from '@/lib/roles';

export type StaffSession = {
  subjectType: 'staff' | 'patient';
  subjectId: string;
  clinicId: string;
  role?: Role;
  /** The role in the token. Differs from role only when a chef-admin views as another role (ziad, 30 Dec). */
  actualRole?: Role;
};

// The chef-admin's view-as choice. Empty means its own view. The page reloads so every screen loads as that role.
function ViewAsSelect() {
  const t = useTranslations();
  const [choice, setChoice] = useState<string>(() =>
    typeof window === 'undefined' ? '' : (window.localStorage.getItem(VIEW_AS_STORAGE_KEY) ?? ''),
  );

  function onChange(value: string) {
    if (value) window.localStorage.setItem(VIEW_AS_STORAGE_KEY, value);
    else window.localStorage.removeItem(VIEW_AS_STORAGE_KEY);
    setChoice(value);
    window.location.reload();
  }

  return (
    <label className="flex items-center gap-2 text-sm text-muted-foreground">
      {t('viewAs.label')}
      <select
        value={choice}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 rounded-lg border border-input bg-background px-2 text-foreground"
      >
        <option value="">{t('viewAs.own')}</option>
        {VIEWABLE_ROLES.map((role) => (
          <option key={role} value={role}>
            {t(`roles.${role}`)}
          </option>
        ))}
      </select>
    </label>
  );
}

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
  const [collapsed, setCollapsed] = useState(false);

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
        <aside
          className={`flex shrink-0 flex-col gap-4 border-e bg-card transition-[width] duration-300 ${
            collapsed ? 'w-16 items-center p-3' : 'w-64 p-4'
          }`}
        >
          <div className={`flex items-center gap-2 ${collapsed ? 'flex-col' : 'justify-between'}`}>
            {!collapsed && (
              <Link href="/" className="text-lg font-semibold">
                {t('meta.title')}
              </Link>
            )}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCollapsed((c) => !c)}
              aria-expanded={!collapsed}
              aria-label={collapsed ? t('nav.expand') : t('nav.collapse')}
              title={collapsed ? t('nav.expand') : t('nav.collapse')}
            >
              {collapsed ? <PanelLeftOpen className="size-5" aria-hidden="true" /> : <PanelLeftClose className="size-5" aria-hidden="true" />}
            </Button>
          </div>
          <nav aria-label={t('nav.menu')} className={`flex w-full flex-col gap-1 text-sm ${collapsed ? 'items-center' : ''}`}>
            {menuFor(staffRole).map((item) => {
              const Icon = MENU_ICONS[item.key];
              const label = t(`menu.${item.key}`);
              const rowClass = `flex items-center gap-3 rounded-md px-3 py-2 ${collapsed ? 'justify-center px-0' : ''}`;
              return item.live ? (
                <Link key={item.key} href={item.href} title={collapsed ? label : undefined} className={`${rowClass} hover:bg-muted`}>
                  <Icon className="size-5 shrink-0" aria-hidden="true" />
                  {collapsed ? <span className="sr-only">{label}</span> : <span>{label}</span>}
                </Link>
              ) : (
                <div key={item.key} title={collapsed ? label : undefined} className={`${rowClass} text-muted-foreground`}>
                  <Icon className="size-5 shrink-0" aria-hidden="true" />
                  {collapsed ? (
                    <span className="sr-only">{label}</span>
                  ) : (
                    <>
                      <span className="flex-1">{label}</span>
                      <span className="rounded bg-muted px-1.5 py-0.5 text-xs">{t('soon')}</span>
                    </>
                  )}
                </div>
              );
            })}
          </nav>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-background px-6 py-3">
            <span className="text-sm text-muted-foreground">{t(`roles.${staffRole}`)}</span>
            <div className="flex items-center gap-3">
              {session.actualRole === 'chef_admin' && <ViewAsSelect />}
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
