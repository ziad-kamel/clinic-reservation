'use client';

import { useEffect } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring, type MotionValue } from 'motion/react';

// Cursor multi-follow (motion.dev "Cursor: Multi-follow", React). Stacked rings follow the pointer, each with
// different spring settings, so the inner ring is quick and the outer ring lags behind. Off under reduced motion.
const RINGS = [
  { size: 36, stiffness: 520, damping: 42, className: 'border-primary/70' },
  { size: 58, stiffness: 260, damping: 28, className: 'border-primary/45' },
  { size: 84, stiffness: 120, damping: 20, className: 'border-primary/25' },
];

export function CursorMultiFollow() {
  const reduce = useReducedMotion();
  const x = useMotionValue(-200);
  const y = useMotionValue(-200);

  useEffect(() => {
    if (reduce) {
      return;
    }
    function move(event: PointerEvent) {
      x.set(event.clientX);
      y.set(event.clientY);
    }
    window.addEventListener('pointermove', move);
    return () => window.removeEventListener('pointermove', move);
  }, [reduce, x, y]);

  if (reduce) {
    return null;
  }

  return (
    <>
      {RINGS.map((ring) => (
        <Ring key={ring.size} x={x} y={y} {...ring} />
      ))}
    </>
  );
}

function Ring({
  x,
  y,
  size,
  stiffness,
  damping,
  className,
}: Readonly<{
  x: MotionValue<number>;
  y: MotionValue<number>;
  size: number;
  stiffness: number;
  damping: number;
  className: string;
}>) {
  const sx = useSpring(x, { stiffness, damping });
  const sy = useSpring(y, { stiffness, damping });

  return (
    <motion.div
      aria-hidden="true"
      className={`pointer-events-none fixed left-0 top-0 rounded-full border ${className}`}
      style={{ x: sx, y: sy, width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2 }}
    />
  );
}
