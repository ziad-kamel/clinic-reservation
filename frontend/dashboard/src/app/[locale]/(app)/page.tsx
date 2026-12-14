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
import { MotionConfig, motion } from 'motion/react';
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
    // reducedMotion="user": motion turns its movement off for people who ask for less motion (V1.1-7).
    <MotionConfig reducedMotion="user">
    <section className="relative isolate flex flex-col gap-6">
      {role === 'staff' && (
        // Two soft colour blobs drift behind the staff home. They sit behind the content and take no clicks.
        <>
          <motion.span
            aria-hidden="true"
            className="pointer-events-none absolute -start-24 -top-24 -z-10 size-80 rounded-full bg-accent blur-3xl"
            animate={{ x: [0, 60, 0], y: [0, 40, 0] }}
            transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.span
            aria-hidden="true"
            className="pointer-events-none absolute -end-24 bottom-0 -z-10 size-96 rounded-full bg-navy/10 blur-3xl"
            animate={{ x: [0, -50, 0], y: [0, -30, 0] }}
            transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
          />
        </>
      )}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: 'easeOut' }}>
        <h1 className="text-2xl font-semibold">{t('home.welcome')}</h1>
        <p className="text-muted-foreground">{t('home.role', { role: t(`roles.${role}`) })}</p>
      </motion.div>

      {role === 'staff' && <DeskBooking />}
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
    </MotionConfig>
  );
}
