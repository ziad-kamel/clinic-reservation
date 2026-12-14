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
import type { MenuKey } from '@/lib/roles';

// One icon per menu item. The sidebar shows them, and the sidebar icons stay when it is collapsed.
export const MENU_ICONS: Record<MenuKey, LucideIcon> = {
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
