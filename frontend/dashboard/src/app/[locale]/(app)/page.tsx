'use client';

import { useTranslations } from 'next-intl';
import { useSession } from '@/components/dashboard/dashboard-shell';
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
            <li key={item.key} className="rounded-md border bg-card px-4 py-3 text-sm">
              {t(`menu.${item.key}`)}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
