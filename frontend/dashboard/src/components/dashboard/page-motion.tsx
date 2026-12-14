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
          className="absolute -start-24 -top-24 size-[32rem] rounded-full bg-accent/80 blur-2xl"
          animate={{ x: [0, 140, 40, 0], y: [0, 80, 160, 0], scale: [1, 1.15, 0.95, 1] }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.span
          className="absolute -bottom-32 -end-24 size-[34rem] rounded-full bg-primary/25 blur-2xl"
          animate={{ x: [0, -160, -60, 0], y: [0, -120, -40, 0], scale: [1, 0.9, 1.12, 1] }}
          transition={{ duration: 17, repeat: Infinity, ease: 'easeInOut' }}
        />
      </div>
      <motion.div
        key={pathname}
        initial={{ opacity: 0, y: 28, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
      >
        {children}
      </motion.div>
    </MotionConfig>
  );
}
