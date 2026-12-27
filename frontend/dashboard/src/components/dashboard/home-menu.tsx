'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { MENU_ICONS } from '@/components/dashboard/menu-icons';
import { menuFor, type Role } from '@/lib/roles';

// Home page buttons for the roles other than staff. Each button is one sidebar item, with the same icon and label.
export function HomeMenu({ role }: Readonly<{ role: Role }>) {
  const t = useTranslations();
  const items = menuFor(role).filter((item) => item.live);

  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((item) => {
        const Icon = MENU_ICONS[item.key];
        return (
          <li key={item.key}>
            <Link
              href={item.href}
              className="group flex h-full flex-col gap-4 rounded-2xl border bg-card p-5 shadow-sm shadow-navy/5 hover:border-primary hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <span className="flex size-12 items-center justify-center rounded-xl bg-accent text-primary transition group-hover:bg-primary group-hover:text-primary-foreground">
                <Icon className="size-6" aria-hidden="true" />
              </span>
              <span className="text-base font-semibold text-navy">{t(`menu.${item.key}`)}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
