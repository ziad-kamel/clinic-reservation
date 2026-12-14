'use client';

import { useRef, useState, type ComponentProps, type MouseEvent } from 'react';
import { motion } from 'motion/react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type Ripple = { id: number; x: number; y: number; size: number };


// A desk button with a ripple that spreads from the point you press (V1.1-7). The ripple takes the button's text colour,
// so it reads on the filled and the outline buttons. It is off under reduced motion (see globals.css).
export function DeskButton({ className, children, onPointerDown, ...props }: ComponentProps<typeof Button>) {
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const nextId = useRef(0);

  function spawnRipple(event: MouseEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2;
    const id = nextId.current++;
    setRipples((current) => [
      ...current,
      { id, x: event.clientX - rect.left - size / 2, y: event.clientY - rect.top - size / 2, size },
    ]);
    window.setTimeout(() => setRipples((current) => current.filter((r) => r.id !== id)), 600);
  }

  // The motion wrapper lifts the button a little on hover and presses it in on click. Disabled buttons do not react.
  return (
    <motion.span
      className="inline-flex"
      whileHover={props.disabled ? undefined : { y: -4, scale: 1.04 }}
      whileTap={props.disabled ? undefined : { scale: 0.9 }}
      transition={{ type: 'spring', stiffness: 500, damping: 26 }}
    >
    <Button
      {...props}
      className={cn('relative overflow-hidden', className)}
      onPointerDown={(event) => {
        if (!props.disabled) spawnRipple(event);
        onPointerDown?.(event);
      }}
    >
      {children}
      {ripples.map((r) => (
        <span
          key={r.id}
          aria-hidden="true"
          className="desk-ripple"
          style={{ left: r.x, top: r.y, width: r.size, height: r.size }}
        />
      ))}
    </Button>
    </motion.span>
  );
}
