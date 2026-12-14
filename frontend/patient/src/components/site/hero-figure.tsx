import { cn } from '@/lib/utils';

// Decorative art for the home hero (Figma concept D, "Arched panel (own art)", approved by ziad 7 Dec 2026).
// Our own art, not the reference site's. Coordinates match the Figma frame, cropped to the panel and its badges.
// Sits at the end side of the band through flex order, so it moves to the left in Arabic with no mirroring.
export function HeroFigure({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="600 40 420 300"
      fill="none"
      className={cn('hero-float h-auto w-56 shrink-0 sm:w-[380px] lg:w-[500px]', className)}
    >
      <path
        d="M640 220 A180 180 0 0 1 1000 220 V318 Q1000 340 978 340 H662 Q640 340 640 318 Z"
        fill="#E6FAF8"
        fillOpacity="0.95"
      />
      <path d="M788 130 V196 Q788 256 834 256 Q880 256 880 196 V130" stroke="#0B2A4A" strokeWidth="10" strokeLinecap="round" />
      <path d="M834 256 V282" stroke="#0B2A4A" strokeWidth="10" strokeLinecap="round" />
      <circle cx="834" cy="298" r="16" stroke="#0F9D8F" strokeWidth="10" />
      <rect x="872" y="206" width="84" height="104" rx="12" fill="#FFFFFF" />
      <path d="M888 232 L896 240 L910 224" stroke="#0F9D8F" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="888" y="256" width="52" height="7" rx="3.5" fill="#0B2A4A" fillOpacity="0.35" />
      <rect x="888" y="272" width="40" height="7" rx="3.5" fill="#0B2A4A" fillOpacity="0.2" />
      <rect x="600" y="60" width="76" height="76" rx="20" fill="#FFFFFF" />
      <rect x="608" y="90" width="60" height="16" rx="6" fill="#0F9D8F" />
      <rect x="630" y="68" width="16" height="60" rx="6" fill="#0F9D8F" />
      <rect x="900" y="70" width="120" height="64" rx="16" fill="#FFFFFF" />
      <path
        d="M914 102 H936 L944 88 L954 116 L962 102 H1006"
        stroke="#0F9D8F"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const HEART_PATH =
  'M90 330 C60 310 50 292 62 282 C74 272 86 280 90 290 C94 280 106 272 118 282 C130 292 120 310 90 330 Z';

// One monitor cycle, 48 units wide, in relative moves: flat line, a small bump, then the spike.
const ECG_CYCLE = 'h14 l4-5 l3 5 h3 l3-12 l4 28 l3-16 h6 l3-4 l3 4 h2';
// Four cycles from x=40. The trace moves one cycle (48 units) and then repeats, so the loop is seamless.
const ECG_PATH = `M40 302 ${Array.from({ length: 4 }, () => ECG_CYCLE).join(' ')}`;

// Heart-pulse icon for the bottom of the band (desktop only). The heart beats slowly, and a light red-pink
// monitor trace scrolls through it, clipped to the heart. Motion lives in globals.css and is off under reduced motion.
export function HeroHeartPulse({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="44 266 96 80" fill="none" className={cn('h-16 w-20', className)}>
      <defs>
        <clipPath id="hero-heart-clip">
          <path d={HEART_PATH} />
        </clipPath>
      </defs>
      <g className="hero-heartbeat">
        <path d={HEART_PATH} stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="3" strokeLinejoin="round" />
        <g clipPath="url(#hero-heart-clip)">
          <path
            className="hero-ecg"
            d={ECG_PATH}
            stroke="#FF9EB0"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </g>
    </svg>
  );
}
