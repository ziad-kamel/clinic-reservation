'use client';

import { motion } from 'motion/react';

// Page transition in the style of motion.dev "Curtains: Pixels" (which is Motion+ and not available here). A grid of
// square tiles covers the page in a wave from the top-left, then shrinks away in the same order to show the new page.
// PageMotion sets the phase and turns the curtain off under reduced motion.
export type CurtainPhase = 'idle' | 'cover' | 'reveal';

const COLS = 12;
const ROWS = 8;
const WAVE = 0.3; // seconds from the first tile to the last one

export function PixelCurtain({ phase }: Readonly<{ phase: CurtainPhase }>) {
  const tiles = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const wave = ((col + row) / (COLS + ROWS - 2)) * WAVE;
      tiles.push(
        <motion.span
          key={`${row}-${col}`}
          className="bg-primary"
          initial={{ scale: 0 }}
          animate={{ scale: phase === 'cover' ? 1 : 0 }}
          transition={{ duration: 0.22, delay: phase === 'reveal' ? WAVE - wave : wave }}
        />,
      );
    }
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40 grid"
      style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)`, gridTemplateRows: `repeat(${ROWS}, 1fr)` }}
    >
      {tiles}
    </div>
  );
}
