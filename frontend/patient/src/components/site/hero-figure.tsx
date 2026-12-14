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
      <g className="hero-figure-beat">
      <path
        d="M640 220 A180 180 0 0 1 1000 220 V318 Q1000 340 978 340 H662 Q640 340 640 318 Z"
        fill="#E6FAF8"
        fillOpacity="0.95"
      />
      {/* Doctor: smiling, white coat, stethoscope. Drawn in the same palette as the rest of the art. */}
      <path
        d="M738 340 V270 Q738 226 786 214 L820 230 L854 214 Q902 226 902 270 V340 Z"
        fill="#FFFFFF"
        stroke="#D5E3EA"
        strokeWidth="3"
      />
      <path d="M806 214 L820 256 L834 214 Z" fill="#0F9D8F" />
      <path d="M790 216 L816 262 M850 216 L824 262" stroke="#D5E3EA" strokeWidth="3" strokeLinecap="round" />
      <rect x="762" y="272" width="24" height="26" rx="5" fill="none" stroke="#D5E3EA" strokeWidth="3" />
      <path d="M774 279 V291 M768 285 H780" stroke="#0F9D8F" strokeWidth="3" strokeLinecap="round" />
      <rect x="806" y="186" width="28" height="30" rx="10" fill="#F2C9A5" />
      <circle cx="820" cy="150" r="44" fill="#F2C9A5" />
      <path
        d="M774 152 Q768 98 820 96 Q872 98 866 152 Q862 124 842 116 Q820 124 796 116 Q778 124 774 152 Z"
        fill="#0B2A4A"
      />
      <circle cx="805" cy="152" r="4.5" fill="#0B2A4A" />
      <circle cx="835" cy="152" r="4.5" fill="#0B2A4A" />
      <circle cx="795" cy="168" r="6" fill="#FF9EB0" fillOpacity="0.45" />
      <circle cx="845" cy="168" r="6" fill="#FF9EB0" fillOpacity="0.45" />
      <path d="M805 170 Q820 184 835 170" stroke="#0B2A4A" strokeWidth="4" strokeLinecap="round" />
      <path d="M792 222 Q786 274 820 282 Q854 274 848 222" stroke="#0B2A4A" strokeWidth="5" strokeLinecap="round" />
      <path d="M792 222 V212 M848 222 V212" stroke="#0B2A4A" strokeWidth="5" strokeLinecap="round" />
      <circle cx="820" cy="300" r="12" fill="#FFFFFF" stroke="#0B2A4A" strokeWidth="5" />
      <circle cx="820" cy="300" r="4" fill="#0F9D8F" />
      <rect x="906" y="214" width="84" height="104" rx="12" fill="#FFFFFF" />
      <path d="M922 240 L930 248 L944 232" stroke="#0F9D8F" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="922" y="264" width="52" height="7" rx="3.5" fill="#0B2A4A" fillOpacity="0.35" />
      <rect x="922" y="280" width="40" height="7" rx="3.5" fill="#0B2A4A" fillOpacity="0.2" />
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
      </g>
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
