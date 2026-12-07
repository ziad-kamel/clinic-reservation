import { cn } from '@/lib/utils';
import type { TipIcon } from './health-tips';

// Arched panel with a white disc and a teal line icon (hero concept 2, approved by ziad 7 Dec 2026).
// Same arch shape as the hero figure. The icon changes per tip. Decorative only.
const ICON_PATHS: Record<TipIcon, string> = {
  drop: 'M12 3C12 3 5 11 5 15a7 7 0 0 0 14 0C19 11 12 3 12 3Z',
  pulse: 'M3 12h4l2-5 3 10 2-5h7',
  moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z',
  checkup: 'M4 6h16v14H4Z M4 11h16 M9 3v4 M15 3v4',
};

export function HealthTipArt({ icon, className }: { icon: TipIcon; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 360 300"
      fill="none"
      className={cn('h-auto w-44 shrink-0 sm:w-[260px] lg:w-[316px]', className)}
    >
      <path d="M0 180A180 180 0 0 1 360 180V278Q360 300 338 300H22Q0 300 0 278Z" fill="#E6FAF8" fillOpacity="0.95" />
      <circle cx="180" cy="150" r="72" fill="#FFFFFF" />
      <g transform="translate(144 114) scale(3)" stroke="#0F9D8F" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={ICON_PATHS[icon]} />
      </g>
    </svg>
  );
}
