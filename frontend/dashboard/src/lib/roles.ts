// Staff roles and the dashboard menu. The backend enforces the same rules with @Roles() (D-132).
// The frontend only hides and redirects, so a user can never see a page the backend would refuse.

import { HIDE_1_1_FEATURES } from './version';

export const ROLES = ['super_admin', 'chef_admin', 'manager', 'doctor', 'staff', 'marketer', 'lab'] as const;

// The roles a chef-admin can view as (ziad, 30 Dec). The header picks one; the backend ignores it for other accounts.
export const VIEWABLE_ROLES: readonly Role[] = ['super_admin', 'manager', 'doctor', 'staff', 'marketer', 'lab'];
export type Role = (typeof ROLES)[number];

export type MenuKey =
  | 'accounts'
  | 'specialties'
  | 'patientTypes'
  | 'heroPicture'
  | 'heroText'
  | 'doctorSettings'
  | 'reports'
  | 'schedule'
  | 'today'
  | 'prescriptions'
  | 'bookings'
  | 'patients'
  | 'offers'
  | 'offerTypes'
  | 'otherBookings'
  | 'patientBookings'
  | 'profile'
  | 'lab'
  | 'labBooking'
  | 'paychecks'
  | 'moneyOut'
  | 'break'
  | 'breakGames'
  | 'password';

// live: the screen is built, so the menu links to it. Other items show as coming soon.
// hiddenIn11: part of the doctor or lab dashboard, hidden while HIDE_1_1_FEATURES is true (D-274).
export type MenuItem = {
  key: MenuKey;
  href: string;
  roles: readonly Role[];
  live?: boolean;
  hiddenIn11?: boolean;
};

// Each href is the route the screen will use. Items without live: true show as "coming soon".
export const MENU: readonly MenuItem[] = [
  { key: 'accounts', href: '/accounts', roles: ['super_admin', 'chef_admin', 'manager'], live: true },
  { key: 'specialties', href: '/specialties', roles: ['super_admin', 'chef_admin', 'manager'], live: true },
  { key: 'patientTypes', href: '/patient-types', roles: ['super_admin', 'chef_admin', 'manager'], live: true },
  // Card 1: one clinic picture for the patient home hero. The manager uploads it.
  { key: 'heroPicture', href: '/hero-picture', roles: ['super_admin', 'chef_admin', 'manager'], live: true },
  // Hero text and colour (D-356, D-357): the manager edits the large text at the top of the patient home.
  { key: 'heroText', href: '/hero-text', roles: ['super_admin', 'chef_admin', 'manager'], live: true },
  // Hidden in 1.1: the whole Reports page, including visit statistics and the offers report (D-293).
  { key: 'reports', href: '/reports', roles: ['super_admin', 'chef_admin', 'manager'], live: true, hiddenIn11: true },
  // Card 14.6: money out totals per type, with each money out listed for one type.
  { key: 'moneyOut', href: '/money-out', roles: ['super_admin', 'chef_admin', 'manager'], live: true, hiddenIn11: true },
  { key: 'today', href: '/today', roles: ['doctor'], live: true },
  // Doctor pages are back in 1.1 (ziad 20 Dec, D-325). Schedule is where doctors set working days and hours.
  { key: 'schedule', href: '/schedule', roles: ['doctor'], live: true },
  // D-223: the doctor's Prescriptions entry opens Today, where each visit has its prescriptions.
  { key: 'prescriptions', href: '/today', roles: ['doctor'], live: true },
  { key: 'bookings', href: '/bookings', roles: ['staff'], live: true },
  // Card 3 (24 Dec): the bookings of general offers, such as medicine and radiology, by day.
  { key: 'otherBookings', href: '/other-bookings', roles: ['staff'], live: true },
  { key: 'patients', href: '/patients', roles: ['staff'], live: true },
  // Card 4 (24 Dec): patient bookings per doctor and per specialization, active and cancelled apart.
  { key: 'patientBookings', href: '/patient-bookings', roles: ['super_admin', 'chef_admin', 'manager'], live: true },
  // Doctor settings (D-366): the super admin edits each doctor's price, slot, working hours and time off.
  { key: 'doctorSettings', href: '/doctor-settings', roles: ['super_admin', 'chef_admin'], live: true },
  // Offers and offer types: marketer, and super admin with full edit control (D-365).
  { key: 'offers', href: '/offers', roles: ['super_admin', 'chef_admin', 'marketer'], live: true },
  // Card 3: the offer types the offers page picks from (name, specialization, Book now).
  { key: 'offerTypes', href: '/offer-types', roles: ['super_admin', 'chef_admin', 'marketer'], live: true },
  { key: 'profile', href: '/profile', roles: ['doctor'], live: true },
  // Card 14.5: the doctor's own past paychecks.
  { key: 'paychecks', href: '/paychecks', roles: ['doctor'], live: true },
  // Card 12.1: only the lab role opens the lab dashboard (D-234).
  // Visible in 1.1 so lab staff can manage the lab tests and the main list (D-303, ziad 17 Dec).
  { key: 'lab', href: '/lab', roles: ['lab'], live: true },
  // Card 12.2: front-desk lab test booking, on its own screen (no lab access).
  // Card 12.2: front-desk lab test booking, on its own screen (no lab access). Kept in 1.1 (D-290).
  { key: 'labBooking', href: '/lab-booking', roles: ['staff'], live: true },
  // Break page (card 130, ziad 20 Dec): a games page for the staff role only. The games are client-only, so no backend check is needed.
  { key: 'break', href: '/break', roles: ['staff'], live: true },
  // Break games on or off (D-377, ziad 30 Dec): only the chef-admin switches games.
  { key: 'breakGames', href: '/break-games', roles: ['chef_admin'], live: true },
  // Change password (ziad, 30 Dec): every staff role sets its own password here.
  { key: 'password', href: '/password', roles: ROLES, live: true },
];

// An item is shown only when it is not hidden by the 1.1 switch.
export function isVisible(item: MenuItem): boolean {
  return !(HIDE_1_1_FEATURES && item.hiddenIn11 === true);
}

export function menuFor(role: Role): MenuItem[] {
  return MENU.filter((item) => isVisible(item) && item.roles.includes(role));
}

// The home page is open to every staff role. Any other path needs a menu item that allows the role.
// Unknown paths are refused, so they redirect home.
// Money report pages with no menu entry of their own (D-276). Hidden in 1.1 by path.
const HIDDEN_IN_11_PATHS = ['/reports/daily', '/reports/monthly'] as const;

function isHiddenPath(pathname: string): boolean {
  return (
    HIDE_1_1_FEATURES &&
    HIDDEN_IN_11_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))
  );
}

export function canAccess(role: Role, pathname: string): boolean {
  if (pathname === '/' || pathname === '') {
    return true;
  }
  if (isHiddenPath(pathname)) {
    return false;
  }
  return MENU.some(
    (m) =>
      (pathname === m.href || pathname.startsWith(`${m.href}/`)) &&
      isVisible(m) &&
      m.roles.includes(role),
  );
}
