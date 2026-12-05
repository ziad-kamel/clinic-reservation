'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Globe, MessageCircle, Phone, X, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { ClinicContact } from '@/lib/clinic-contact';

type Option = { key: string; label: string; href: string; icon: LucideIcon; external: boolean };

// Floating contact menu in the bottom corner (logical end, so it follows the language direction).
// Only options whose environment variable is set are shown; with none set, nothing renders.
export function ContactFab({ contact }: { contact: ClinicContact }) {
  const t = useTranslations('contact');
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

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

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (options.length === 0) return null;

  return (
    <div ref={rootRef} className="fixed bottom-5 end-5 z-40 flex flex-col items-end gap-3">
      {open && (
        <ul id={menuId} className="flex flex-col items-end gap-2">
          {options.map(({ key, label, href, icon: Icon, external }) => (
            <li key={key}>
              <a
                href={href}
                target={external ? '_blank' : undefined}
                rel={external ? 'noopener noreferrer' : undefined}
                onClick={() => setOpen(false)}
                className="flex items-center gap-2 rounded-full border bg-card px-4 py-2.5 text-sm font-semibold text-foreground shadow-lg transition-colors hover:bg-accent"
              >
                <Icon className="size-4 text-primary" aria-hidden="true" />
                {label}
              </a>
            </li>
          ))}
        </ul>
      )}
      <Button
        type="button"
        size="icon"
        className="size-14 rounded-full shadow-lg"
        aria-label={t('open')}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? <X className="size-6" aria-hidden="true" /> : <MessageCircle className="size-6" aria-hidden="true" />}
      </Button>
    </div>
  );
}
