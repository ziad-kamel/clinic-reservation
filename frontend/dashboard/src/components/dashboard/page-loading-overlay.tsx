'use client';

import { AnimatePresence, motion } from 'motion/react';

// Loading overlay for page loads (V1.1-7). It sits over the page while a new page is opening, and the background dots
// stay visible behind it. Under reduced motion the dots stop moving (MotionConfig in PageMotion), and the overlay only fades.
export function PageLoadingOverlay({ show, label }: Readonly<{ show: boolean; label: string }>) {
  return (
    <AnimatePresence>
      {show ? (
        <motion.div
          key="page-loading"
          role="status"
          aria-live="polite"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-40 flex items-center justify-center bg-background/60 backdrop-blur-[2px]"
        >
          <div className="flex items-center gap-2 rounded-full border bg-card px-5 py-3 shadow-sm">
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                aria-hidden="true"
                className="size-2.5 rounded-full bg-primary"
                animate={{ y: [0, -7, 0], opacity: [0.4, 1, 0.4] }}
                transition={{ duration: 0.7, repeat: Infinity, delay: i * 0.14, ease: 'easeInOut' }}
              />
            ))}
            <span className="sr-only">{label}</span>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
