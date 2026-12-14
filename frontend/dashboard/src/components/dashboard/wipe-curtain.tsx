'use client';

import { motion, useReducedMotion } from 'motion/react';

// Wipe curtain for the internal booking panel (style of motion.dev "Curtains: Wipe", which is Motion+ and not available
// here, so it is built with the motion library). Two curtains cover the panel and open outward when it appears.
// Under reduced motion the panel shows at once.
export function WipeCurtain({ children }: Readonly<{ children: React.ReactNode }>) {
  const reduce = useReducedMotion();

  if (reduce) {
    return <>{children}</>;
  }

  const ease = [0.76, 0, 0.24, 1] as const;

  return (
    <div className="relative overflow-hidden rounded-xl">
      {children}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-primary"
        initial={{ x: '0%' }}
        animate={{ x: '-100%' }}
        transition={{ duration: 0.7, ease }}
      />
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 w-1/2 bg-primary"
        initial={{ x: '0%' }}
        animate={{ x: '100%' }}
        transition={{ duration: 0.7, ease }}
      />
    </div>
  );
}
