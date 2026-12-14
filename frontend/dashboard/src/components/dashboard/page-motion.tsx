'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { usePathname } from '@/i18n/navigation';

// Dashboard motion with GSAP (V1.1-7). Each page rises in on route change. Two brand glows drift behind the page and
// follow the mouse. Everything is skipped when the user asks for less motion.
export function PageMotion({ children }: Readonly<{ children: ReactNode }>) {
  const pathname = usePathname();
  const page = useRef<HTMLDivElement>(null);
  const glowA = useRef<HTMLDivElement>(null);
  const glowB = useRef<HTMLDivElement>(null);
  const blobA = useRef<HTMLSpanElement>(null);
  const blobB = useRef<HTMLSpanElement>(null);

  // Each page rises in when its route changes.
  useGSAP(
    () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      gsap.fromTo(page.current, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out' });
    },
    { scope: page, dependencies: [pathname] },
  );

  // The glows drift on their own, and the outer glows follow the pointer with a little lag.
  useGSAP(
    () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      gsap.to(blobA.current, { x: 220, y: 160, scale: 1.2, duration: 10, repeat: -1, yoyo: true, ease: 'sine.inOut' });
      gsap.to(blobB.current, { x: -200, y: -140, scale: 0.85, duration: 13, repeat: -1, yoyo: true, ease: 'sine.inOut' });
    },
    { scope: page },
  );

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const toX = [gsap.quickTo(glowA.current, 'x', { duration: 1.4, ease: 'power3' }), gsap.quickTo(glowB.current, 'x', { duration: 1.4, ease: 'power3' })];
    const toY = [gsap.quickTo(glowA.current, 'y', { duration: 1.4, ease: 'power3' }), gsap.quickTo(glowB.current, 'y', { duration: 1.4, ease: 'power3' })];
    function onMove(event: PointerEvent) {
      const nx = event.clientX / window.innerWidth - 0.5;
      const ny = event.clientY / window.innerHeight - 0.5;
      toX[0](nx * -260);
      toY[0](ny * -180);
      toX[1](nx * 260);
      toY[1](ny * 180);
    }
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  return (
    <>
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div ref={glowA} className="absolute -start-24 -top-24">
          <span ref={blobA} className="block size-[36rem] rounded-full bg-[#40e0d0]/55 blur-3xl" />
        </div>
        <div ref={glowB} className="absolute -bottom-32 -end-24">
          <span ref={blobB} className="block size-[38rem] rounded-full bg-[#0B2A4A]/18 blur-3xl" />
        </div>
      </div>
      <div ref={page}>{children}</div>
    </>
  );
}
