'use client';

import { useEffect } from 'react';
import { motion, MotionConfig, useMotionValue, useSpring, useTransform } from 'motion/react';
import { usePathname } from '@/i18n/navigation';

// Motion for the dashboard (V1.1-7). Each page rises in when its route changes. The background glows follow the mouse,
// so the page reacts as you move and hover. Movement is off for people who ask for less motion (reducedMotion="user").
export function PageMotion({ children }: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname();

  // Mouse position as 0..1 across the window, smoothed with a spring so the glows drift after the cursor.
  const mouseX = useMotionValue(0.5);
  const mouseY = useMotionValue(0.5);
  const smoothX = useSpring(mouseX, { stiffness: 60, damping: 20 });
  const smoothY = useSpring(mouseY, { stiffness: 60, damping: 20 });

  // Glows move opposite ways, so the background has depth. Each one moves a different distance.
  const aX = useTransform(smoothX, [0, 1], [-160, 160]);
  const aY = useTransform(smoothY, [0, 1], [-120, 120]);
  const bX = useTransform(smoothX, [0, 1], [120, -120]);
  const bY = useTransform(smoothY, [0, 1], [90, -90]);

  useEffect(() => {
    function onMove(event: PointerEvent) {
      mouseX.set(event.clientX / window.innerWidth);
      mouseY.set(event.clientY / window.innerHeight);
    }
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, [mouseX, mouseY]);

  return (
    <MotionConfig reducedMotion="user">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <motion.span
          className="absolute -start-24 -top-24 size-[32rem] rounded-full bg-accent/70 blur-2xl"
          style={{ x: aX, y: aY }}
        />
        <motion.span
          className="absolute -bottom-32 -end-24 size-[34rem] rounded-full bg-primary/25 blur-2xl"
          style={{ x: bX, y: bY }}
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
