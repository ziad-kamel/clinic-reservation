// Decorative figure for the home hero band (Figma concept A, "Pulse line and rings", approved by ziad 7 Dec 2026).
// Sits on the end side of the band; mirrored in RTL so it stays on the side away from the text. Purely decorative. On phones it sits low and faint so the text stays readable.
export function HeroFigure() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 1152 483"
      fill="none"
      preserveAspectRatio="xMaxYMid slice"
      className="pointer-events-none absolute bottom-0 end-0 h-2/3 w-1/2 opacity-40 rtl:scale-x-[-1] sm:inset-y-0 sm:h-full sm:w-3/5 sm:opacity-100"
    >
      <circle cx="960" cy="240" r="210" stroke="#FFFFFF" strokeOpacity="0.18" strokeWidth="2" />
      <circle cx="960" cy="240" r="140" stroke="#FFFFFF" strokeOpacity="0.12" strokeWidth="2" />
      <circle cx="960" cy="240" r="70" fill="#2DD4BF" fillOpacity="0.22" />
      <path
        d="M700 340 H790 L815 290 L845 395 L875 200 L905 340 H1000"
        stroke="#2DD4BF"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M960 212 V268 M932 240 H988" stroke="#FFFFFF" strokeWidth="10" strokeLinecap="round" />
    </svg>
  );
}
