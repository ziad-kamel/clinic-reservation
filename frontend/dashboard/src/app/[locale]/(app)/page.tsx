'use client';

import { useTranslations } from 'next-intl';
import { useSession } from '@/components/dashboard/dashboard-shell';
import { Link } from '@/i18n/navigation';
import { menuFor } from '@/lib/roles';
import { DeskBooking } from '@/components/dashboard/desk-booking';
import { StaffHomeStats } from '@/components/dashboard/staff-home-stats';

// Home page: an empty welcome for each role, with the modules that role will get.
export default function DashboardHomePage() {
  const t = useTranslations();
  const session = useSession();
  const role = session.role;

  if (!role) {
    return null;
  }

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">{t('home.welcome')}</h1>
        <p className="text-muted-foreground">{t('home.role', { role: t(`roles.${role}`) })}</p>
      </div>

      {role === 'staff' && <StaffHomeStats />}
      {role === 'staff' && <DeskBooking />}

      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-medium">{t('home.menuTitle')}</h2>
        <p className="text-sm text-muted-foreground">{t('home.menuHint')}</p>
        <ul className="grid gap-2 sm:grid-cols-2">
          {menuFor(role).map((item) => (
            <li key={item.key}>
              {item.live ? (
                // Live modules are link cards with a hover effect (D-222).
                <Link
                  href={item.href}
                  className="flex rounded-md border bg-card px-4 py-3 text-sm transition-colors hover:border-primary hover:bg-muted"
                >
                  {t(`menu.${item.key}`)}
                </Link>
              ) : (
                // Coming-soon items stay unclickable (D-222).
                <div
                  aria-disabled="true"
                  className="flex items-center justify-between rounded-md border bg-muted px-4 py-3 text-sm text-muted-foreground"
                >
                  <span>{t(`menu.${item.key}`)}</span>
                  <span className="rounded bg-background px-1.5 py-0.5 text-xs">{t('soon')}</span>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
