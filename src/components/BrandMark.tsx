/**
 * Знак сайта: скруглённая «плитка» с чипом — в духе иконок Apple.
 * Тот же рисунок лежит в `src/app/icon.svg` (иконка вкладки и телефона);
 * меняешь один — поменяй и второй, потом `npm run icons`.
 * Плитка занимает весь квадрат, поэтому тень снаружи вешаем обычным box-shadow со скруглением 22.5%.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="16 16 480 480" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="bm-bg" x1="88" y1="40" x2="424" y2="472" gradientUnits="userSpaceOnUse">
          <stop stopColor="#2a3444" />
          <stop offset="0.55" stopColor="#141922" />
          <stop offset="1" stopColor="#090b0f" />
        </linearGradient>
        <linearGradient id="bm-shine" x1="256" y1="16" x2="256" y2="268" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffffff" stopOpacity="0.09" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="bm-rim" x1="256" y1="16" x2="256" y2="496" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffffff" stopOpacity="0.28" />
          <stop offset="0.4" stopColor="#ffffff" stopOpacity="0.08" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.05" />
        </linearGradient>
        <linearGradient id="bm-chip" x1="168" y1="156" x2="344" y2="356" gradientUnits="userSpaceOnUse">
          <stop stopColor="#a8ecff" />
          <stop offset="0.45" stopColor="#4cc2ff" />
          <stop offset="1" stopColor="#2f7dff" />
        </linearGradient>
        <linearGradient id="bm-light" x1="256" y1="168" x2="256" y2="250" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffffff" stopOpacity="0.7" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="bm-die" x1="256" y1="212" x2="256" y2="300" gradientUnits="userSpaceOnUse">
          <stop stopColor="#070b12" />
          <stop offset="1" stopColor="#121a28" />
        </linearGradient>
        <filter id="bm-shadow" x="-30%" y="-30%" width="160%" height="180%">
          <feDropShadow dx="0" dy="14" stdDeviation="14" floodColor="#000000" floodOpacity="0.5" />
        </filter>
        <filter id="bm-glow" x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="34" />
        </filter>
      </defs>

      <rect x="16" y="16" width="480" height="480" rx="108" fill="url(#bm-bg)" />
      <rect x="16" y="16" width="480" height="480" rx="108" fill="url(#bm-shine)" />
      <rect x="18" y="18" width="476" height="476" rx="106" fill="none" stroke="url(#bm-rim)" strokeWidth="4" />

      <rect x="166" y="174" width="180" height="180" rx="44" fill="#4cc2ff" opacity="0.38" filter="url(#bm-glow)" />

      <g transform="translate(256 256) scale(1.14) translate(-256 -256)">
        <g filter="url(#bm-shadow)">
          <g fill="url(#bm-chip)">
            <rect x="130" y="194" width="40" height="24" rx="12" />
            <rect x="130" y="244" width="40" height="24" rx="12" />
            <rect x="130" y="294" width="40" height="24" rx="12" />
            <rect x="342" y="194" width="40" height="24" rx="12" />
            <rect x="342" y="244" width="40" height="24" rx="12" />
            <rect x="342" y="294" width="40" height="24" rx="12" />
            <rect x="194" y="130" width="24" height="40" rx="12" />
            <rect x="244" y="130" width="24" height="40" rx="12" />
            <rect x="294" y="130" width="24" height="40" rx="12" />
            <rect x="194" y="342" width="24" height="40" rx="12" />
            <rect x="244" y="342" width="24" height="40" rx="12" />
            <rect x="294" y="342" width="24" height="40" rx="12" />
          </g>
          <rect x="166" y="166" width="180" height="180" rx="40" fill="url(#bm-chip)" />
        </g>
        <rect
          x="167.5"
          y="167.5"
          width="177"
          height="177"
          rx="38.5"
          fill="none"
          stroke="url(#bm-light)"
          strokeWidth="3"
        />
        <rect x="212" y="212" width="88" height="88" rx="22" fill="url(#bm-die)" />
      </g>
    </svg>
  );
}
