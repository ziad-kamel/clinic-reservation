'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useTranslations } from 'next-intl';
import { usePathname } from '@/i18n/navigation';
import { PointerField } from '@/components/dashboard/pointer-field';
import { PageLoadingOverlay } from '@/components/dashboard/page-loading-overlay';

// How long the loading overlay stays over a page after a route change, so the change reads as a load.
const OVERLAY_MS = 450;

// Dashboard motion (V1.1-7, motion library). Pages slide and fade between routes. The background dots react to the
// pointer. A loading overlay shows on each route change. Movement is off for people who ask for less motion (reducedMotion="user").
export function PageMotion({ children }: Readonly<{ children: React.ReactNode }>) {
  const t = useTranslations('shell');
  const pathname = usePathname();
  const [loading, setLoading] = useState(false);
  const firstPath = useRef(pathname);

  useEffect(() => {
    if (pathname === firstPath.current) {
      return;
    }
    firstPath.current = pathname;
    setLoading(true);
    const id = window.setTimeout(() => setLoading(false), OVERLAY_MS);
    return () => window.clearTimeout(id);
  }, [pathname]);

  return (
    <MotionConfig reducedMotion="user">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <PointerField />
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={pathname}
          initial={{ opacity: 0, x: 32 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -32 }}
          transition={{ type: 'spring', stiffness: 260, damping: 30 }}
        >
          {children}
        </motion.div>
      </AnimatePresence>
      <PageLoadingOverlay show={loading} label={t('loading')} />
    </MotionConfig>
  );
}
