'use client';

import { useId } from 'react';

/**
 * Sycomore-inspired risograph-grain 2.5D illustrations (cobalt-indigo, warm peach,
 * and luminous mint planes with directional shadows and zero harsh strokes).
 */
export function LandingStatIllustration({ kind }: { kind: 'cycle' | 'scale' | 'shield' }) {
  const uid = useId().replace(/:/g, '');
  const grainId = `lp-iso-riso-${uid}`;
  const cobaltGrad = `lp-iso-cb-${uid}`;
  const mintGrad = `lp-iso-mt-${uid}`;
  const peachGrad = `lp-iso-pc-${uid}`;

  return (
    <svg
      viewBox="0 0 320 340"
      fill="none"
      role="img"
      aria-hidden="true"
      className="lp-iso-svg"
    >
      <defs>
        <filter id={grainId} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.82" numOctaves="3" seed="23" result="noise" />
          <feColorMatrix type="saturate" values="0" in="noise" result="mono" />
          <feComponentTransfer in="mono" result="grainAlpha">
            <feFuncA type="linear" slope="0.22" />
          </feComponentTransfer>
          <feComposite in="grainAlpha" in2="SourceGraphic" operator="atop" />
        </filter>

        <linearGradient id={cobaltGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#828ce0" />
          <stop offset="55%" stopColor="#3c469e" />
          <stop offset="100%" stopColor="#161b56" />
        </linearGradient>

        <linearGradient id={mintGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fff9eb" />
          <stop offset="50%" stopColor="#a7f3ce" />
          <stop offset="100%" stopColor="#2eb87c" />
        </linearGradient>

        <linearGradient id={peachGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f7d5c6" />
          <stop offset="100%" stopColor="#df8f7d" />
        </linearGradient>
      </defs>

      <g filter={`url(#${grainId})`}>
        {kind === 'cycle' && (
          <g>
            <ellipse cx="164" cy="274" rx="84" ry="18" fill="#232968" opacity="0.14" />

            {/* Tilted Isometric USDC Coin */}
            <g transform="translate(158, 170) rotate(-24) skewY(12)">
              <ellipse cx="-10" cy="7" rx="46" ry="56" fill="#232968" />
              <ellipse cx="0" cy="0" rx="46" ry="56" fill={`url(#${mintGrad})`} />
              <ellipse cx="0" cy="0" rx="35" ry="44" fill="#fffdf6" fillOpacity="0.55" />
              <path
                d="M4 -24 V-18 C12 -17 17 -12 17 -6 H9 C9 -10 5 -12 0 -12 C-5 -12 -8 -10 -8 -6 C-8 -2 -4 0 3 2 C12 4 18 8 18 16 C18 22 12 27 4 28 V34 H-3 V28 C-11 27 -17 22 -18 15 H-10 C-9 19 -5 22 1 22 C6 22 10 20 10 16 C10 12 6 10 -2 8 C-11 5 -16 1 -16 -6 C-16 -12 -11 -17 -3 -18 V-24 Z"
                fill="#181e5c"
              />
            </g>

            {/* Peach & Cobalt Sweeping Orbital Arrows */}
            <path
              d="M112 248 C74 224 60 176 75 135 L56 130 L94 90 L118 142 L100 137 C90 168 102 206 130 223 Z"
              fill={`url(#${peachGrad})`}
            />
            <path
              d="M204 94 C246 118 264 172 245 219 L266 225 L224 266 L202 208 L220 214 C232 176 218 138 188 119 Z"
              fill={`url(#${cobaltGrad})`}
            />
          </g>
        )}

        {kind === 'scale' && (
          <g>
            {/* Base shadow */}
            <ellipse cx="168" cy="284" rx="82" ry="18" fill="#181e5c" opacity="0.18" />

            {/* Pedestal & Column */}
            <ellipse cx="160" cy="272" rx="52" ry="13" fill="#232968" />
            <ellipse cx="160" cy="264" rx="40" ry="10" fill="#7c85cf" />
            <path d="M148 262 L154 112 H166 L172 262 Z" fill={`url(#${cobaltGrad})`} />
            <circle cx="160" cy="106" r="11" fill="#efb69f" />

            {/* Crossbeam */}
            <path
              d="M72 118 C102 106 132 112 160 104 C188 112 218 106 248 118"
              stroke="#1e2466"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <circle cx="72" cy="118" r="6" fill="#232968" />
            <circle cx="248" cy="118" r="6" fill="#232968" />

            {/* Left Pan (Mint Stable) */}
            <path d="M72 122 L40 198 M72 122 L104 198 M72 122 V198" stroke="#5c66bf" strokeWidth="1.8" />
            <path d="M38 198 C38 228 106 228 106 198 Z" fill={`url(#${mintGrad})`} />
            <ellipse cx="72" cy="198" rx="34" ry="9" fill="#e8fff3" />

            {/* Right Pan (Cobalt Volatile) */}
            <path d="M248 122 L216 198 M248 122 L280 198 M248 122 V198" stroke="#5c66bf" strokeWidth="1.8" />
            <path d="M214 198 C214 228 282 228 282 198 Z" fill={`url(#${cobaltGrad})`} />
            <ellipse cx="248" cy="198" rx="34" ry="9" fill="#c7cdf2" />
          </g>
        )}

        {kind === 'shield' && (
          <g>
            <polygon points="94,254 184,214 268,256 176,296" fill="#181e5c" opacity="0.18" />

            {/* Isometric Mint Reserve Stack */}
            <g>
              <polygon points="56,196 134,160 202,196 124,232" fill="#fffdf6" />
              <polygon points="56,196 56,236 124,272 124,232" fill="#e4e8f7" />
              <polygon points="124,232 124,272 202,236 202,196" fill={`url(#${mintGrad})`} />
              <polygon points="90,180 124,165 166,187 132,202" fill={`url(#${peachGrad})`} />
              <polygon points="132,202 166,187 166,227 132,242" fill={`url(#${peachGrad})`} />
            </g>

            {/* 2.5D Cobalt & Peach Security Shield */}
            <g transform="translate(34, -6)">
              <path
                d="M170 92 L230 116 V174 C230 214 204 246 170 262 L156 256 C190 240 216 208 216 168 V110 L156 86 Z"
                fill={`url(#${peachGrad})`}
              />
              <path
                d="M156 86 L216 110 V168 C216 208 190 240 156 256 C122 240 96 208 96 168 V110 Z"
                fill={`url(#${cobaltGrad})`}
              />
              <circle cx="156" cy="156" r="13" fill="#fff9eb" />
              <path d="M150 164 L147 192 H165 L162 164 Z" fill="#fff9eb" />
            </g>
          </g>
        )}
      </g>
    </svg>
  );
}
