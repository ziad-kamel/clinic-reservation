// Staff roles and the dashboard menu. The backend enforces the same rules with @Roles() (D-132).
// The frontend only hides and redirects, so a user can never see a page the backend would refuse.

export const ROLES = ['super_admin', 'manager', 'doctor', 'staff', 'marketer', 'lab'] as const;
export type Role = (typeof ROLES)[number];

export type MenuKey =
  | 'accounts'
  | 'specialties'
  | 'patientTypes'
  | 'reports'
  | 'schedule'
  | 'today'
  | 'prescriptions'
  | 'bookings'
  | 'patients'
  | 'offers'
  | 'profile'
  | 'lab'
  | 'labBooking'
  | 'paychecks'
  | 'moneyOut';

// live: the screen is built, so the menu links to it. Other items show as coming soon.
export type MenuItem = { key: MenuKey; href: string; roles: readonly Role[]; live?: boolean };

// Each href is the route the screen will use. Items without live: true show as "coming soon".
export const MENU: readonly MenuItem[] = [
  { key: 'accounts', href: '/accounts', roles: ['super_admin', 'manager'], live: true },
  { key: 'specialties', href: '/specialties', roles: ['super_admin', 'manager'], live: true },
  { key: 'patientTypes', href: '/patient-types', roles: ['super_admin', 'manager'], live: true },
  { key: 'reports', href: '/reports', roles: ['super_admin', 'manager'], live: true },
  // Card 14.6: money out totals per type, with each money out listed for one type.
  { key: 'moneyOut', href: '/money-out', roles: ['super_admin', 'manager'], live: true },
  { key: 'today', href: '/today', roles: ['doctor'], live: true },
  { key: 'schedule', href: '/schedule', roles: ['doctor'], live: true },
  // D-223: the doctor's Prescriptions entry opens Today, where each visit has its prescriptions.
  { key: 'prescriptions', href: '/today', roles: ['doctor'], live: true },
  { key: 'bookings', href: '/bookings', roles: ['staff'], live: true },
  { key: 'patients', href: '/patients', roles: ['staff'], live: true },
  { key: 'offers', href: '/offers', roles: ['marketer'], live: true },
  { key: 'profile', href: '/profile', roles: ['doctor'], live: true },
  // Card 14.5: the doctor's own past paychecks.
  { key: 'paychecks', href: '/paychecks', roles: ['doctor'], live: true },
  // Card 12.1: only the lab role opens the lab dashboard (D-234).
  { key: 'lab', href: '/lab', roles: ['lab'], live: true },
  // Card 12.2: front-desk lab test booking, on its own screen (no lab access).
  { key: 'labBooking', href: '/lab-booking', roles: ['staff'], live: true },
];

export function menuFor(role: Role): MenuItem[] {
  return MENU.filter((item) => item.roles.includes(role));
}

// The home page is open to every staff role. Any other path needs a menu item that allows the role.
// Unknown paths are refused, so they redirect home.
export function canAccess(role: Role, pathname: string): boolean {
  if (pathname === '/' || pathname === '') {
    return true;
  }
  const item = MENU.find((m) => pathname === m.href || pathname.startsWith(`${m.href}/`));
  return item ? item.roles.includes(role) : false;
}
