'use client';

import { useTranslations } from 'next-intl';
import { Globe, MessageCircle, Phone, type LucideIcon } from 'lucide-react';
import type { ClinicContact } from '@/lib/clinic-contact';

type Option = { key: string; label: string; href: string; icon: LucideIcon; external: boolean };

// Floating contact options in the bottom corner (logical end, so it sits bottom-right in English and bottom-left in Arabic).
// The three options are always shown; there is no toggle button. They are kept clear of the phone's home bar with the
// safe-area inset. Only options whose environment variable is set are shown; with none set, nothing renders.
export function ContactFab({ contact }: { contact: ClinicContact }) {
  const t = useTranslations('contact');

  const options: Option[] = [];
  if (contact.whatsappUrl) {
    options.push({ key: 'whatsapp', label: t('whatsapp'), href: contact.whatsappUrl, icon: MessageCircle, external: true });
  }
  if (contact.facebookUrl) {
    options.push({ key: 'facebook', label: t('facebook'), href: contact.facebookUrl, icon: Globe, external: true });
  }
  if (contact.telUrl) {
    options.push({ key: 'call', label: t('call'), href: contact.telUrl, icon: Phone, external: false });
  }

  if (options.length === 0) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 flex justify-end px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pointer-events-none [&>*]:pointer-events-auto">
      <ul className="flex flex-col items-end gap-2.5">
        {options.map(({ key, label, href, icon: Icon, external }) => (
          <li key={key}>
            <a
              href={href}
              target={external ? '_blank' : undefined}
              rel={external ? 'noopener noreferrer' : undefined}
              className="flex min-h-14 items-center gap-3 rounded-full border bg-card px-5 py-3 text-base font-semibold text-foreground shadow-lg transition-colors hover:bg-accent"
            >
              <Icon className="size-5 text-primary" aria-hidden="true" />
              {label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
