'use client';

import { motion, useReducedMotion } from 'motion/react';

// Loading: jumping dots (style of motion.dev "Loading: Jumping dots", which is Motion+ and not available here, so it is
// written with the motion library). Four dots jump in turn while content is loading. Under reduced motion they stay still.
export function JumpingDots({ label }: Readonly<{ label: string }>) {
  const reduce = useReducedMotion();

  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center justify-center gap-4 py-16">
      <div className="flex h-8 items-end gap-2">
        {[0, 1, 2, 3].map((i) => (
          <motion.span
            key={i}
            aria-hidden="true"
            className="size-3 rounded-full bg-primary"
            animate={reduce ? undefined : { y: [0, -12, 0] }}
            transition={{ duration: 0.6, repeat: Infinity, ease: 'easeInOut', delay: i * 0.12 }}
          />
        ))}
      </div>
      <span className="text-sm text-muted-foreground">{label}</span>
    </div>
  );
}
