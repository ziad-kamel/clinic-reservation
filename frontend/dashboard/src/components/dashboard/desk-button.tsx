'use client';

import type { ComponentProps } from 'react';
import gsap from 'gsap';
import { Button } from '@/components/ui/button';

// A desk button with GSAP feedback (V1.1-7): it lifts and grows on hover, and presses in on click.
// Disabled buttons and reduced motion get no movement.
export function DeskButton({
  onPointerEnter,
  onPointerLeave,
  onPointerDown,
  onPointerUp,
  ...props
}: ComponentProps<typeof Button>) {
  const moves = () => !props.disabled && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  return (
    <Button
      {...props}
      onPointerEnter={(event) => {
        onPointerEnter?.(event);
        if (moves()) gsap.to(event.currentTarget, { y: -3, scale: 1.04, duration: 0.25, ease: 'power2.out' });
      }}
      onPointerLeave={(event) => {
        onPointerLeave?.(event);
        gsap.to(event.currentTarget, { y: 0, scale: 1, duration: 0.3, ease: 'power2.out' });
      }}
      onPointerDown={(event) => {
        onPointerDown?.(event);
        if (moves()) gsap.to(event.currentTarget, { scale: 0.92, duration: 0.1, ease: 'power1.out' });
      }}
      onPointerUp={(event) => {
        onPointerUp?.(event);
        if (moves()) gsap.to(event.currentTarget, { scale: 1.04, duration: 0.3, ease: 'back.out(3)' });
      }}
    />
  );
}
