'use client';

import { useEffect, useRef, useState } from 'react';
import { MotionConfig, useReducedMotion } from 'motion/react';
import { usePathname } from '@/i18n/navigation';
import { PointerField } from '@/components/dashboard/pointer-field';
import { CursorMultiFollow } from '@/components/dashboard/cursor-multi-follow';
import { PixelCurtain, type CurtainPhase } from '@/components/dashboard/pixel-curtain';

// Time for the pixel tiles to cover the page, and then to show the new one. Each covers the wave (0.3 s) plus the tile (0.22 s).
const COVER_MS = 520;
const REVEAL_MS = 520;

// Dashboard motion (V1.1-7, motion library). A pixel curtain covers the page on each route change, the background dots
// and the cursor rings react to the pointer. Movement is off for people who ask for less motion (reducedMotion="user").
export function PageMotion({ children }: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<CurtainPhase>('idle');
  const firstPath = useRef(pathname);

  useEffect(() => {
    if (pathname === firstPath.current) {
      return;
    }
    firstPath.current = pathname;
    if (reduce) {
      return;
    }
    setPhase('cover');
    const toReveal = window.setTimeout(() => setPhase('reveal'), COVER_MS);
    const toIdle = window.setTimeout(() => setPhase('idle'), COVER_MS + REVEAL_MS);
    return () => {
      window.clearTimeout(toReveal);
      window.clearTimeout(toIdle);
    };
  }, [pathname, reduce]);

  return (
    <MotionConfig reducedMotion="user">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <PointerField />
        <CursorMultiFollow />
      </div>
      <PixelCurtain phase={phase} />
      {children}
    </MotionConfig>
  );
}
