'use client';

import { useTranslations } from 'next-intl';
import { LayoutDashboard } from 'lucide-react';
import { useSession } from '@/components/dashboard/dashboard-shell';
import { SectionTitle } from '@/components/dashboard/section-title';
import { BookingsScreen } from '@/components/dashboard/bookings-screen';
import { DeskBooking } from '@/components/dashboard/desk-booking';
import { MoneyOutPanel } from '@/components/dashboard/money-out-panel';
import { HomeMenu } from '@/components/dashboard/home-menu';
import { HIDE_1_1_FEATURES } from '@/lib/version';

// Home page: a welcome for each role. Staff see their bookings here. The other roles get buttons for their menu (ziad 27 Dec).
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
        <SectionTitle as="h1" icon={LayoutDashboard}>{t('home.welcome')}</SectionTitle>
        <p className="text-muted-foreground">{t('home.role', { role: t(`roles.${role}`) })}</p>
      </div>

      {/* Front desk booking is hidden in 1.1 (card 2). Only the patient dashboard books visits. Code kept. */}
      {role === 'staff' && !HIDE_1_1_FEATURES && <DeskBooking />}
      {role === 'staff' && !HIDE_1_1_FEATURES && <MoneyOutPanel />}

      {role !== 'staff' && <HomeMenu role={role} />}

      {role === 'staff' && <BookingsScreen embedded />}
    </section>
  );
}
