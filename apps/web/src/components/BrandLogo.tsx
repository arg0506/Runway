'use client';

import { useId } from 'react';

/**
 * Official Runway rabbit tech mark: two rising tapered ears and a faceted
 * obsidian-cut insignia rendered in pearl-white, blush-rose, and platinum gradient.
 */
export function RunwayLogo({
  size = 26,
  badge = false,
  variant = 'light',
}: {
  size?: number;
  color?: string;
  badge?: boolean;
  variant?: 'light' | 'dark';
}) {
  const uid = useId().replace(/:/g, '');
  const gradId = `runway-platinum-${uid}`;
  const mainStroke = variant === 'dark' ? '#111215' : `url(#${gradId})`;
  const cutoutFill = variant === 'dark' ? '#F5F0DD' : '#090A0F';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      fill="none"
      shapeRendering="geometricPrecision"
      role="img"
      aria-label="Runway Treasury logo"
      style={{ display: 'block', flexShrink: 0 }}
    >
      <defs>
        <linearGradient
          id={gradId}
          x1="134"
          y1="66"
          x2="384"
          y2="439"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#FFFFFF" />
          <stop offset="0.48" stopColor="#F2DFE3" />
          <stop offset="1" stopColor="#B7B3D6" />
        </linearGradient>
      </defs>
      {badge && (
        <rect
          width="512"
          height="512"
          rx="124"
          fill="#090A0F"
        />
      )}
      <g transform={badge ? 'translate(41 41) scale(0.84)' : undefined}>
        {/* Twin fast, tapered ears */}
        <path
          d="M155 227 111 95c-5-15 13-26 24-14l101 110M357 227l44-132c5-15-13-26-24-14L276 191"
          stroke={mainStroke}
          strokeWidth="25"
          strokeLinecap="square"
          strokeLinejoin="bevel"
        />
        {/* Faceted rabbit mask */}
        <path
          d="m256 164 48 37 91 20-24 113-115 104-115-104-24-113 91-20 48-37Z"
          fill={mainStroke}
        />
        {/* Sharp negative-space eyes and central bridge */}
        <path
          d="m169 245 70 16-45 43-38-10 13-49ZM343 245l-70 16 45 43 38-10-13-49Z"
          fill={cutoutFill}
        />
        <path
          d="m244 291 12-14 12 14-12 50-12-50Z"
          fill={cutoutFill}
        />
        {/* Crisp lower cheek cuts */}
        <path
          d="m211 346 45 28 45-28-45 58-45-58Z"
          fill={cutoutFill}
        />
      </g>
    </svg>
  );
}

/**
 * Oversized low-contrast tonal rabbit watermark fading top-to-bottom for the footer monolith.
 */
export function RunwayWatermark({ size = 210 }: { size?: number }) {
  const uid = useId().replace(/:/g, '');
  const gradId = `rwWater-${uid}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      fill="none"
      aria-hidden="true"
      style={{ display: 'block', pointerEvents: 'none' }}
    >
      <defs>
        <linearGradient id={gradId} x1="256" y1="60" x2="256" y2="460" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#26272D" />
          <stop offset="65%" stopColor="#19191D" />
          <stop offset="100%" stopColor="#101012" />
        </linearGradient>
      </defs>
      <path
        d="M155 227 111 95c-5-15 13-26 24-14l101 110M357 227l44-132c5-15-13-26-24-14L276 191"
        stroke={`url(#${gradId})`}
        strokeWidth="25"
        strokeLinecap="square"
        strokeLinejoin="bevel"
      />
      <path
        d="m256 164 48 37 91 20-24 113-115 104-115-104-24-113 91-20 48-37Z"
        fill={`url(#${gradId})`}
      />
      <path
        d="m169 245 70 16-45 43-38-10 13-49ZM343 245l-70 16 45 43 38-10-13-49Z"
        fill="#101012"
      />
      <path d="m244 291 12-14 12 14-12 50-12-50Z" fill="#101012" />
      <path d="m211 346 45 28 45-28-45 58-45-58Z" fill="#101012" />
    </svg>
  );
}

/**
 * Clean vector Solana badge: matte black disc with three evenly spaced,
 * alternating-slant gradient bars matching the official Solana emblem geometry.
 */
export function SolanaLogo({ size = 20 }: { size?: number }) {
  const uid = useId().replace(/:/g, '');
  const gradId = `solGrad-${uid}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      shapeRendering="geometricPrecision"
      aria-label="Solana"
      style={{ display: 'block', flexShrink: 0 }}
    >
      <defs>
        <linearGradient id={gradId} x1="10.5" y1="29" x2="29.5" y2="11" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#DC1FFF" />
          <stop offset="50%" stopColor="#4E8EFF" />
          <stop offset="100%" stopColor="#00FFA3" />
        </linearGradient>
      </defs>
      <circle
        cx="20"
        cy="20"
        r="19"
        fill="#06070B"
        stroke="rgba(255, 255, 255, 0.16)"
        strokeWidth="1"
      />
      {/* Top bar (/) */}
      <path
        d="M14.1 11.7C14.3 11.45 14.6 11.3 14.95 11.3H28.35C28.85 11.3 29.1 11.9 28.75 12.28L26.25 14.9C26.05 15.12 25.75 15.25 25.4 15.25H12C11.5 15.25 11.25 14.65 11.6 14.27L14.1 11.7Z"
        fill={`url(#${gradId})`}
      />
      {/* Middle bar (\) */}
      <path
        d="M11.6 19.03C11.25 18.65 11.5 18.05 12 18.05H25.4C25.75 18.05 26.05 18.18 26.25 18.4L28.75 21.02C29.1 21.4 28.85 22 28.35 22H14.95C14.6 22 14.3 21.85 14.1 21.6L11.6 19.03Z"
        fill={`url(#${gradId})`}
      />
      {/* Bottom bar (/) */}
      <path
        d="M14.1 25.15C14.3 24.9 14.6 24.75 14.95 24.75H28.35C28.85 24.75 29.1 25.35 28.75 25.73L26.25 28.35C26.05 28.57 25.75 28.7 25.4 28.7H12C11.5 28.7 11.25 28.1 11.6 27.72L14.1 25.15Z"
        fill={`url(#${gradId})`}
      />
    </svg>
  );
}

/**
 * CoinGecko official circular gecko coin mark (clean vector, zero text).
 */
export function CoinGeckoLogo({ size = 40 }: { size?: number }) {
  const uid = useId().replace(/:/g, '');
  const clipId = `cgClip-${uid}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      shapeRendering="geometricPrecision"
      aria-label="CoinGecko"
      style={{ display: 'block', flexShrink: 0 }}
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="20" cy="20" r="17.2" />
        </clipPath>
      </defs>
      {/* Yellow coin medallion & green rim */}
      <circle cx="20" cy="20" r="18" fill="#FAE88E" stroke="#8DC63F" strokeWidth="2" />
      <g clipPath={`url(#${clipId})`}>
        {/* Gecko head & neck silhouette */}
        <path
          d="M5.5 39C4.2 31 6.5 23.2 10.6 18.2C13.6 14.5 18.6 12.6 22.8 14.5C24.1 15.1 25.1 15.8 26.2 15.9C29.4 16.2 32.8 17.7 32.8 20.5C32.8 23.3 29.8 25.3 25.4 25.7C23.5 25.9 22.3 26.9 22 28.9C21.6 31.8 22.3 35.8 23.6 39H5.5Z"
          fill="#7DC242"
        />
        {/* Subtle brow bump */}
        <path
          d="M17.2 13.7C18.5 12.4 20.8 12.5 22.1 13.9"
          stroke="#65A30D"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        {/* Smile line */}
        <path
          d="M22.2 23.6C25.2 24.4 28.2 23.8 30.2 22.2"
          stroke="#4D7C0F"
          strokeWidth="0.95"
          strokeLinecap="round"
        />
        {/* Eye */}
        <circle cx="17.7" cy="17.4" r="3.8" fill="#FFFFFF" />
        <circle cx="17.7" cy="17.4" r="2.2" fill="#4B5563" />
        <circle cx="18.4" cy="16.6" r="0.75" fill="#FFFFFF" />
        {/* Nostril dots */}
        <circle cx="28.3" cy="19.4" r="0.65" fill="#FEF9C3" />
        <circle cx="30" cy="19.9" r="0.55" fill="#FEF9C3" />
      </g>
      {/* Top-right specular coin highlight */}
      <path
        d="M21 4.4A15.6 15.6 0 0 1 35 16.2"
        stroke="#FFFFFF"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeOpacity="0.88"
      />
    </svg>
  );
}

/**
 * Jupiter official striped globe mark (clean vector, zero text).
 */
export function JupiterLogo({ size = 40 }: { size?: number }) {
  const uid = useId().replace(/:/g, '');
  const gradId = `jupGrad-${uid}`;
  const clipId = `jupClip-${uid}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      shapeRendering="geometricPrecision"
      aria-label="Jupiter"
      style={{ display: 'block', flexShrink: 0 }}
    >
      <defs>
        <linearGradient id={gradId} x1="8" y1="33" x2="32" y2="7" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#19D3DC" />
          <stop offset="52%" stopColor="#5BE29A" />
          <stop offset="100%" stopColor="#C7F284" />
        </linearGradient>
        <clipPath id={clipId}>
          <circle cx="20" cy="20" r="17.5" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`} transform="rotate(-16 20 20)">
        {/* Top thin curved stripe */}
        <path d="M2 5.4Q20 1.4 38 7.4L38 10.1Q20 4.3 2 8.1Z" fill={`url(#${gradId})`} />
        {/* Second stripe */}
        <path d="M2 11.4Q20 6.8 38 13.6L38 16.8Q20 10.2 2 14.5Z" fill={`url(#${gradId})`} />
        {/* Main middle stripe */}
        <path d="M2 17.8Q20 12.8 38 19.8L38 23.4Q20 16.8 2 21.3Z" fill={`url(#${gradId})`} />
        {/* Fourth stripe */}
        <path d="M2 24.4Q20 19.5 38 26.2L38 29.2Q20 22.8 2 27.3Z" fill={`url(#${gradId})`} />
        {/* Bottom stripe */}
        <path d="M2 30.4Q20 26.1 38 32L38 34.4Q20 28.9 2 32.7Z" fill={`url(#${gradId})`} />
      </g>
    </svg>
  );
}

/**
 * Next.js monochrome circle vector emblem.
 */
export function NextJsLogo({ size = 32 }: { size?: number }) {
  const uid = useId().replace(/:/g, '');
  const gradId = `nextGrad-${uid}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      shapeRendering="geometricPrecision"
      aria-label="Next.js"
      style={{ display: 'block', flexShrink: 0 }}
    >
      <defs>
        <linearGradient id={gradId} x1="16" y1="13" x2="29" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>
      <circle cx="20" cy="20" r="19" fill="#06070B" stroke="rgba(255, 255, 255, 0.24)" strokeWidth="1.2" />
      <path
        d="M14.2 27.2V13H16.5L26.8 27.8L24.8 29.1L16.3 16.9V27.2H14.2Z"
        fill={`url(#${gradId})`}
      />
      <rect x="24.2" y="13" width="2.1" height="9.2" fill="#FFFFFF" />
    </svg>
  );
}

/**
 * TypeScript vector emblem rendered cleanly with geometric strokes.
 */
export function TypeScriptLogo({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      shapeRendering="geometricPrecision"
      aria-label="TypeScript"
      style={{ display: 'block', flexShrink: 0 }}
    >
      <rect
        x="2"
        y="2"
        width="36"
        height="36"
        rx="8"
        fill="#1E3A5F"
        stroke="rgba(147, 197, 253, 0.35)"
        strokeWidth="1.2"
      />
      {/* Geometric T */}
      <path d="M10.5 19.5H20.5V21.9H16.8V31.5H14.2V21.9H10.5V19.5Z" fill="#FFFFFF" />
      {/* Geometric S */}
      <path
        d="M30.5 22.1C29.7 21.4 28.6 21.1 27.5 21.1C26 21.1 25.1 21.7 25.1 22.6C25.1 23.5 26 23.9 27.6 24.4C29.9 25.1 31.3 26.1 31.3 28.2C31.3 30.4 29.4 31.8 26.7 31.8C25 31.8 23.4 31.3 22.3 30.3L23.5 28.4C24.5 29.2 25.7 29.6 26.8 29.6C28.1 29.6 28.8 29.1 28.8 28.3C28.8 27.4 28 26.9 26.3 26.4C24.1 25.7 22.7 24.7 22.7 22.7C22.7 20.5 24.6 19.1 27.3 19.1C28.9 19.1 30.4 19.5 31.5 20.3L30.5 22.1Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}
