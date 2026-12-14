'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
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
  const locale = useLocale();
  const session = useSession();
  const role = session.role;
  const scope = useRef<HTMLElement>(null);

  // Redesigned staff home (V1.1-7, GSAP): the sections rise in one after another, and the hero glows drift.
  // Skipped when the user asks for less motion.
  useGSAP(
    () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      gsap.from('[data-reveal]', { opacity: 0, y: 22, duration: 0.6, stagger: 0.1, ease: 'power3.out', clearProps: 'transform,opacity' });
      gsap.to('[data-glow]', { x: 46, y: 26, duration: 7, repeat: -1, yoyo: true, ease: 'sine.inOut', stagger: 1.4 });
    },
    { scope, dependencies: [role] },
  );

  if (!role) {
    return null;
  }

  const today = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
    dateStyle: 'full',
    timeZone: 'Africa/Cairo',
  }).format(new Date());

  return (
    <section ref={scope} className="flex flex-col gap-6">
      <div data-reveal className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-r from-navy to-primary p-6 text-white shadow-lg shadow-navy/10 sm:p-8">
        <span aria-hidden="true" data-glow className="pointer-events-none absolute -end-16 -top-16 -z-10 size-72 rounded-full bg-bright-teal/40 blur-3xl" />
        <span aria-hidden="true" data-glow className="pointer-events-none absolute -bottom-24 start-1/3 -z-10 size-64 rounded-full bg-white/15 blur-3xl" />
        <p className="text-sm text-bright-teal">{t('home.role', { role: t(`roles.${role}`) })}</p>
        <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">{t('home.welcome')}</h1>
        <p className="mt-2 text-sm text-white/80">{today}</p>
      </div>

      {role === 'staff' && <div data-reveal><DeskBooking /></div>}
      {role === 'staff' && !HIDE_1_1_FEATURES && <MoneyOutPanel />}

      <div data-reveal className="flex flex-col gap-3">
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

      {role === 'staff' && <div data-reveal><BookingsScreen embedded /></div>}
    </section>
  );
}
