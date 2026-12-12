/**
 * Знак сайта: скруглённая «плитка» с чипом — в духе иконок Apple.
 * Тот же рисунок лежит в `src/app/icon.svg` (иконка вкладки и телефона);
 * меняешь один — поменяй и второй.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="bm-bg" x1="88" y1="40" x2="424" y2="472" gradientUnits="userSpaceOnUse">
          <stop stopColor="#263140" />
          <stop offset="0.55" stopColor="#11151c" />
          <stop offset="1" stopColor="#07090c" />
        </linearGradient>
        <linearGradient id="bm-chip" x1="168" y1="156" x2="344" y2="356" gradientUnits="userSpaceOnUse">
          <stop stopColor="#a8ecff" />
          <stop offset="0.45" stopColor="#4cc2ff" />
          <stop offset="1" stopColor="#2f7dff" />
        </linearGradient>
        <linearGradient id="bm-shine" x1="256" y1="16" x2="256" y2="268" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffffff" stopOpacity="0.2" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="bm-die" x1="212" y1="212" x2="300" y2="300" gradientUnits="userSpaceOnUse">
          <stop stopColor="#101722" />
          <stop offset="1" stopColor="#05080c" />
        </linearGradient>
        <filter id="bm-shadow" x="-30%" y="-30%" width="160%" height="180%">
          <feDropShadow dx="0" dy="18" stdDeviation="20" floodColor="#000000" floodOpacity="0.45" />
        </filter>
        <filter id="bm-glow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="22" />
        </filter>
        <clipPath id="bm-squircle">
          <rect x="16" y="16" width="480" height="480" rx="116" />
        </clipPath>
        <clipPath id="bm-body">
          <rect x="166" y="166" width="180" height="180" rx="40" />
        </clipPath>
      </defs>

      <g clipPath="url(#bm-squircle)">
        <rect x="16" y="16" width="480" height="480" rx="116" fill="url(#bm-bg)" />
        <rect x="16" y="16" width="480" height="252" fill="url(#bm-shine)" />
      </g>
      <rect
        x="17.5"
        y="17.5"
        width="477"
        height="477"
        rx="114.5"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.12"
        strokeWidth="3"
      />

      <rect x="146" y="146" width="220" height="220" rx="56" fill="#4cc2ff" opacity="0.45" filter="url(#bm-glow)" />

      <g filter="url(#bm-shadow)">
        <g fill="url(#bm-chip)" opacity="0.9">
          <rect x="130" y="181" width="40" height="18" rx="9" />
          <rect x="130" y="226" width="40" height="18" rx="9" />
          <rect x="130" y="271" width="40" height="18" rx="9" />
          <rect x="130" y="316" width="40" height="18" rx="9" />
          <rect x="342" y="181" width="40" height="18" rx="9" />
          <rect x="342" y="226" width="40" height="18" rx="9" />
          <rect x="342" y="271" width="40" height="18" rx="9" />
          <rect x="342" y="316" width="40" height="18" rx="9" />
          <rect x="181" y="130" width="18" height="40" rx="9" />
          <rect x="226" y="130" width="18" height="40" rx="9" />
          <rect x="271" y="130" width="18" height="40" rx="9" />
          <rect x="316" y="130" width="18" height="40" rx="9" />
          <rect x="181" y="342" width="18" height="40" rx="9" />
          <rect x="226" y="342" width="18" height="40" rx="9" />
          <rect x="271" y="342" width="18" height="40" rx="9" />
          <rect x="316" y="342" width="18" height="40" rx="9" />
        </g>

        <rect x="166" y="166" width="180" height="180" rx="40" fill="url(#bm-chip)" />
        <g clipPath="url(#bm-body)">
          <ellipse cx="214" cy="194" rx="82" ry="32" fill="#ffffff" opacity="0.22" transform="rotate(-26 214 194)" />
        </g>
        <rect x="212" y="212" width="88" height="88" rx="24" fill="url(#bm-die)" />
        <rect
          x="213.5"
          y="213.5"
          width="85"
          height="85"
          rx="22.5"
          fill="none"
          stroke="#ffffff"
          strokeOpacity="0.14"
          strokeWidth="3"
        />
      </g>
    </svg>
  );
}
