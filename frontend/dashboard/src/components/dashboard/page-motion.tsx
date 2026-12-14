'use client';

import { motion, MotionConfig } from 'motion/react';
import { usePathname } from '@/i18n/navigation';

// Motion for the dashboard (V1.1-7). Each page fades and rises in when its route changes. Two soft brand blobs drift
// slowly behind every page. Movement is off for people who ask for less motion (MotionConfig reducedMotion="user").
export function PageMotion({ children }: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname();
  return (
    <MotionConfig reducedMotion="user">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <motion.span
          className="absolute -start-32 -top-32 size-[28rem] rounded-full bg-accent/60 blur-3xl"
          animate={{ x: [0, 70, 0], y: [0, 50, 0] }}
          transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.span
          className="absolute -bottom-40 -end-32 size-[30rem] rounded-full bg-navy/10 blur-3xl"
          animate={{ x: [0, -60, 0], y: [0, -40, 0] }}
          transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
        />
      </div>
      <motion.div
        key={pathname}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: 'easeOut' }}
      >
        {children}
      </motion.div>
    </MotionConfig>
  );
}
