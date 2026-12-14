'use client';

import { useTranslations } from 'next-intl';
import {
  Banknote,
  BarChart3,
  CalendarCheck,
  CalendarDays,
  CalendarPlus,
  ClipboardList,
  FlaskConical,
  Pill,
  Percent,
  Stethoscope,
  Tags,
  UserCog,
  UserRound,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { useSession } from '@/components/dashboard/dashboard-shell';
import { Link } from '@/i18n/navigation';
import { menuFor, type MenuKey } from '@/lib/roles';
import { BookingsScreen } from '@/components/dashboard/bookings-screen';
import { DeskBooking } from '@/components/dashboard/desk-booking';
import { MoneyOutPanel } from '@/components/dashboard/money-out-panel';
import { Badge } from '@/components/ui/badge';
import { HIDE_1_1_FEATURES } from '@/lib/version';

// One icon per menu item, so each box in the grid is easy to recognise.
const MENU_ICONS: Record<MenuKey, LucideIcon> = {
  accounts: UserCog,
  specialties: Stethoscope,
  patientTypes: Tags,
  reports: BarChart3,
  schedule: CalendarDays,
  today: ClipboardList,
  prescriptions: Pill,
  bookings: CalendarCheck,
  patients: Users,
  offers: Percent,
  profile: UserRound,
  lab: FlaskConical,
  labBooking: CalendarPlus,
  paychecks: Wallet,
  moneyOut: Banknote,
};

// Home page: an empty welcome for each role, with the modules that role will get.
export default function DashboardHomePage() {
  const t = useTranslations();
  const session = useSession();
  const role = session.role;

  if (!role) {
    return null;
  }

  return (
    <section className="relative flex flex-col gap-6">
      {role === 'staff' && (
        <div className="desk-ambient" aria-hidden="true">
          <span className="desk-blob desk-blob-a" />
          <span className="desk-blob desk-blob-b" />
        </div>
      )}
      <div className="desk-view relative z-10">
        <h1 className="text-2xl font-semibold">{t('home.welcome')}</h1>
        <p className="text-muted-foreground">{t('home.role', { role: t(`roles.${role}`) })}</p>
      </div>

      {role === 'staff' && (
        <div className="desk-rise relative z-10" style={{ animationDelay: '120ms' }}>
          <DeskBooking />
        </div>
      )}
      {role === 'staff' && !HIDE_1_1_FEATURES && <MoneyOutPanel />}

      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-navy">{t('home.menuTitle')}</h2>
        <p className="text-sm text-muted-foreground">{t('home.menuHint')}</p>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {menuFor(role).map((item) => {
            const Icon = MENU_ICONS[item.key];
            return (
              <li key={item.key}>
                {item.live ? (
                  // Live modules are box cards that lift and highlight on hover (D-222).
                  <Link
                    href={item.href}
                    className="group flex h-full flex-col gap-4 rounded-2xl border bg-card p-5 shadow-sm shadow-navy/5 transition hover:-translate-y-0.5 hover:border-primary hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
                  >
                    <span className="flex size-12 items-center justify-center rounded-xl bg-accent text-primary transition group-hover:bg-primary group-hover:text-primary-foreground">
                      <Icon className="size-6" aria-hidden="true" />
                    </span>
                    <span className="text-base font-semibold text-navy">
                      {t(`menu.${item.key}`)}
                    </span>
                  </Link>
                ) : (
                  // Coming-soon items stay unclickable (D-222).
                  <div
                    aria-disabled="true"
                    className="flex h-full flex-col gap-4 rounded-2xl border bg-muted p-5 text-muted-foreground"
                  >
                    <span className="flex size-12 items-center justify-center rounded-xl bg-background text-muted-foreground">
                      <Icon className="size-6" aria-hidden="true" />
                    </span>
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-base font-semibold">{t(`menu.${item.key}`)}</span>
                      <Badge variant="neutral">{t('soon')}</Badge>
                    </span>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {role === 'staff' && <BookingsScreen embedded />}
    </section>
  );
}
