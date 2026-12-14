'use client';

import { useEffect } from 'react';
import { AnimatePresence, motion, MotionConfig, useMotionTemplate, useMotionValue, useSpring } from 'motion/react';
import { usePathname } from '@/i18n/navigation';

// Dashboard motion (V1.1-7, motion library). Pages slide and fade between routes. A soft spotlight follows the mouse
// across the background. Movement is off for people who ask for less motion (reducedMotion="user").
export function PageMotion({ children }: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname();

  // Pointer position in pixels, smoothed with a spring so the spotlight glides after the cursor.
  const x = useMotionValue(-400);
  const y = useMotionValue(-400);
  const sx = useSpring(x, { stiffness: 120, damping: 24, mass: 0.6 });
  const sy = useSpring(y, { stiffness: 120, damping: 24, mass: 0.6 });
  const spotlight = useMotionTemplate`radial-gradient(520px circle at ${sx}px ${sy}px, rgb(64 224 208 / 0.22), transparent 70%)`;

  useEffect(() => {
    function onMove(event: PointerEvent) {
      x.set(event.clientX);
      y.set(event.clientY);
    }
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, [x, y]);

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10"
        style={{ backgroundImage: spotlight }}
      />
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
