'use client';

import { useEffect } from 'react';
import { motion, useMotionValue, useSpring, useTransform, type MotionValue } from 'motion/react';

// Background dots for the dashboard (V1.1-7). Each dot is pushed away from the pointer when the pointer comes near,
// and grows while it is in the pointer's reach. Motion is on the page layer only, behind the content.
const COLS = 16;
const ROWS = 10;
const REACH = 170;
const PUSH = 46;

function distance(col: number, row: number, mx: number, my: number) {
  const cx = ((col + 0.5) / COLS) * window.innerWidth;
  const cy = ((row + 0.5) / ROWS) * window.innerHeight;
  const dx = cx - mx;
  const dy = cy - my;
  return { dx, dy, d: Math.hypot(dx, dy) };
}

function PointerDot({ col, row, px, py }: { col: number; row: number; px: MotionValue<number>; py: MotionValue<number> }) {
  const offsetX = useTransform([px, py], ([mx, my]: number[]) => {
    const { dx, d } = distance(col, row, mx, my);
    if (d === 0 || d >= REACH) return 0;
    return (dx / d) * (1 - d / REACH) * PUSH;
  });
  const offsetY = useTransform([px, py], ([mx, my]: number[]) => {
    const { dy, d } = distance(col, row, mx, my);
    if (d === 0 || d >= REACH) return 0;
    return (dy / d) * (1 - d / REACH) * PUSH;
  });
  const grow = useTransform([px, py], ([mx, my]: number[]) => {
    const { d } = distance(col, row, mx, my);
    return 1 + Math.max(0, 1 - d / REACH) * 2.2;
  });

  const x = useSpring(offsetX, { stiffness: 160, damping: 14 });
  const y = useSpring(offsetY, { stiffness: 160, damping: 14 });
  const scale = useSpring(grow, { stiffness: 220, damping: 18 });

  return (
    <motion.span
      className="absolute size-1.5 rounded-full bg-primary/40"
      style={{
        left: `${((col + 0.5) / COLS) * 100}%`,
        top: `${((row + 0.5) / ROWS) * 100}%`,
        x,
        y,
        scale,
        marginLeft: -3,
        marginTop: -3,
      }}
    />
  );
}

export function PointerField() {
  const px = useMotionValue(-9999);
  const py = useMotionValue(-9999);

  useEffect(() => {
    function onMove(event: PointerEvent) {
      px.set(event.clientX);
      py.set(event.clientY);
    }
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, [px, py]);

  const dots = [];
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      dots.push(<PointerDot key={`${col}-${row}`} col={col} row={row} px={px} py={py} />);
    }
  }
  return <div className="absolute inset-0">{dots}</div>;
}
