'use client';

import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { usePathname } from '@/i18n/navigation';
import { PointerField } from '@/components/dashboard/pointer-field';
import { CursorMultiFollow } from '@/components/dashboard/cursor-multi-follow';

// Dashboard motion (V1.1-7, motion library). Pages slide and fade between routes. The background dots react to the
// pointer. Movement is off for people who ask for less motion (reducedMotion="user").
export function PageMotion({ children }: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname();

  return (
    <MotionConfig reducedMotion="user">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <PointerField />
        <CursorMultiFollow />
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
    </MotionConfig>
  );
}
