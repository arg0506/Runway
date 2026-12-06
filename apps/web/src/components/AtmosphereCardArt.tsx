'use client';

import { useId } from 'react';

export type CardArtScene =
  | 'orbit'
  | 'thruster'
  | 'monoliths'
  | 'horizon'
  | 'vault'
  | 'pulse';

/**
 * Clean linear twilight vector geometry anchored inside dark obsidian cards,
 * using strictly linear gradients (zero circular radial smudges) in Runway's palette.
 */
export function AtmosphereCardArt({
  scene,
  subtle = false,
}: {
  scene: CardArtScene;
  subtle?: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  const washId = `wash-${uid}`;
  const blockId = `blk-${uid}`;
  const opacity = subtle ? 0.36 : 0.56;

  return (
    <svg
      viewBox="0 0 360 440"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        opacity,
      }}
    >
      <defs>
        <linearGradient id={washId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0B0C11" />
          <stop offset="55%" stopColor="#12131C" />
          <stop offset="100%" stopColor="#1B1926" />
        </linearGradient>
        <linearGradient id={blockId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#12131B" />
          <stop offset="72%" stopColor="#1F2032" />
          <stop offset="100%" stopColor="#5F5A82" />
        </linearGradient>
      </defs>

      <rect width="360" height="440" fill={`url(#${washId})`} />

      {scene === 'orbit' && (
        <g>
          <path
            d="M-10 318Q45 304 96 318T204 316T312 320T380 314"
            fill="none"
            stroke="#B8C2DB"
            strokeOpacity="0.28"
            strokeWidth="1.2"
          />
          <path
            d="M-10 344Q55 328 112 344T228 340T372 344"
            fill="none"
            stroke="#E6AEB9"
            strokeOpacity="0.34"
            strokeWidth="1.2"
          />
          <path
            d="M-10 370Q62 354 128 370T252 367T375 372"
            fill="none"
            stroke="#C2B8DE"
            strokeOpacity="0.24"
            strokeWidth="1.2"
          />
          <path
            d="M-10 398Q75 384 150 398T290 394T375 400"
            fill="none"
            stroke="#E6AEB9"
            strokeOpacity="0.2"
            strokeWidth="1.2"
          />
          <polygon
            points="92,226 126,214 134,268 100,280"
            fill="#0A0B10"
            stroke="#A6B2E8"
            strokeOpacity="0.52"
            strokeWidth="1.2"
          />
          <polygon
            points="204,202 246,188 258,256 216,270"
            fill="#0A0B10"
            stroke="#F2DFE3"
            strokeOpacity="0.58"
            strokeWidth="1.3"
          />
        </g>
      )}

      {scene === 'thruster' && (
        <g>
          <line x1="180" y1="130" x2="180" y2="440" stroke="#C2B8DE" strokeOpacity="0.16" strokeWidth="1" />
          <line x1="25" y1="240" x2="180" y2="440" stroke="#B8C2DB" strokeOpacity="0.14" strokeWidth="1" />
          <line x1="335" y1="240" x2="180" y2="440" stroke="#B8C2DB" strokeOpacity="0.14" strokeWidth="1" />
          <path d="M24 220L96 286L56 296L118 352" fill="none" stroke="#E6AEB9" strokeOpacity="0.3" strokeWidth="1.2" />
          <path d="M336 220L264 286L304 296L242 352" fill="none" stroke="#E6AEB9" strokeOpacity="0.3" strokeWidth="1.2" />
          <path
            d="M180 244L214 316L228 440H132L146 316L180 244Z"
            fill="#141522"
            stroke="#F2DFE3"
            strokeWidth="1.5"
            strokeOpacity="0.68"
          />
          <path d="M180 272L192 332H168L180 272Z" fill="#F2DFE3" fillOpacity="0.45" />
        </g>
      )}

      {scene === 'monoliths' && (
        <g>
          <g stroke="#B8C2DB" strokeOpacity="0.16" strokeWidth="1">
            <line x1="180" y1="160" x2="-40" y2="430" />
            <line x1="180" y1="160" x2="70" y2="440" />
            <line x1="180" y1="160" x2="180" y2="440" />
            <line x1="180" y1="160" x2="290" y2="440" />
            <line x1="180" y1="160" x2="400" y2="430" />
            <line x1="0" y1="295" x2="360" y2="295" />
            <line x1="0" y1="355" x2="360" y2="355" />
          </g>
          <g>
            <polygon points="88,196 132,178 132,256 88,274" fill={`url(#${blockId})`} />
            <polygon points="50,180 88,196 88,274 50,258" fill="#0B0C13" stroke="#E6AEB9" strokeOpacity="0.45" strokeWidth="0.9" />
            <polygon points="50,180 94,162 132,178 88,196" fill="#1A1B2A" />
          </g>
          <g>
            <polygon points="246,238 276,226 276,276 246,288" fill={`url(#${blockId})`} />
            <polygon points="218,226 246,238 246,288 218,276" fill="#0B0C13" stroke="#E6AEB9" strokeOpacity="0.4" strokeWidth="0.9" />
            <polygon points="218,226 248,214 276,226 246,238" fill="#1D1E30" />
          </g>
          <polygon points="104,322 158,298 158,440 104,440" fill="#131420" stroke="#E6AEB9" strokeOpacity="0.42" strokeWidth="1.1" />
          <polygon points="158,298 212,322 212,440 158,440" fill={`url(#${blockId})`} />
        </g>
      )}

      {scene === 'horizon' && (
        <g>
          <line x1="0" y1="322" x2="360" y2="322" stroke="#B8C2DB" strokeOpacity="0.22" strokeWidth="1" />
          <line x1="0" y1="352" x2="360" y2="352" stroke="#E6AEB9" strokeOpacity="0.42" strokeWidth="1.3" />
          <line x1="0" y1="382" x2="360" y2="382" stroke="#C2B8DE" strokeOpacity="0.24" strokeWidth="1" />
          <path d="M24 352L126 308L234 308L336 352" fill="none" stroke="#F2DFE3" strokeOpacity="0.4" strokeWidth="1.2" />
          <polygon points="140,352 180,282 220,352" fill="#131422" stroke="#E6AEB9" strokeOpacity="0.45" strokeWidth="1.1" />
        </g>
      )}

      {scene === 'vault' && (
        <g>
          <polygon
            points="180,220 264,268 232,380 128,380 96,268"
            fill="#121320"
            stroke="#C2B8DE"
            strokeOpacity="0.42"
            strokeWidth="1.2"
          />
          <polygon
            points="180,252 228,280 208,354 152,354 132,280"
            fill="#0A0B10"
            stroke="#E6AEB9"
            strokeOpacity="0.56"
            strokeWidth="1.2"
          />
          <line x1="180" y1="220" x2="180" y2="380" stroke="#E6AEB9" strokeOpacity="0.25" strokeWidth="1" />
        </g>
      )}

      {scene === 'pulse' && (
        <g>
          <path
            d="M0 326C56 326 84 274 134 274C184 274 196 346 244 346C292 346 312 298 360 298"
            fill="none"
            stroke="#F2DFE3"
            strokeOpacity="0.55"
            strokeWidth="1.8"
          />
          <path
            d="M0 356C66 356 96 312 146 312C196 312 208 378 256 378C304 378 320 334 360 334"
            fill="none"
            stroke="#B8C2DB"
            strokeOpacity="0.38"
            strokeWidth="1.4"
          />
          <rect x="131" y="271" width="6" height="6" fill="#F2DFE3" />
          <rect x="241" y="343" width="6" height="6" fill="#C2B8DE" />
        </g>
      )}
    </svg>
  );
}
