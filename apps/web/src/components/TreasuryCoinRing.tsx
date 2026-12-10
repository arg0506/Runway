'use client';

import { useId } from 'react';

type CoinEmblemId = 'usd' | 'solana' | 'swap' | 'vault' | 'liquidity' | 'shield';

interface CoinSpec {
  id: CoinEmblemId;
  cx: number;
  cy: number;
  tiltDeg: number;
  emblemRotateDeg: number;
  rimDepthX: number;
  rimDepthY: number;
  topLabel: string;
  bottomLabel: string;
  scale?: number;
}

/**
 * Six metallic coins placed evenly on a 144px radius circle around (300, 300)
 * so the ring orbits smoothly round and round while each coin counter-rotates
 * to keep its emblem readable.
 */
const RING_CENTER = 300;
const RING_RADIUS = 144;

function orbitPos(angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    cx: Number((RING_CENTER + Math.cos(rad) * RING_RADIUS).toFixed(2)),
    cy: Number((RING_CENTER + Math.sin(rad) * RING_RADIUS).toFixed(2)),
  };
}

const COINS: CoinSpec[] = [
  {
    id: 'vault',
    ...orbitPos(90),
    tiltDeg: -10,
    emblemRotateDeg: -16,
    rimDepthX: -8,
    rimDepthY: 11,
    topLabel: 'TREASURY',
    bottomLabel: 'RUNWAY',
    scale: 0.99,
  },
  {
    id: 'solana',
    ...orbitPos(-30),
    tiltDeg: 14,
    emblemRotateDeg: 18,
    rimDepthX: -11,
    rimDepthY: 6,
    topLabel: 'SOLANA',
    bottomLabel: 'NETWORK',
    scale: 0.98,
  },
  {
    id: 'usd',
    ...orbitPos(-90),
    tiltDeg: -6,
    emblemRotateDeg: 0,
    rimDepthX: -10,
    rimDepthY: 7,
    topLabel: 'STABLE RESERVES',
    bottomLabel: 'USDC',
    scale: 1.02,
  },
  {
    id: 'liquidity',
    ...orbitPos(150),
    tiltDeg: -18,
    emblemRotateDeg: -30,
    rimDepthX: -10,
    rimDepthY: 8,
    topLabel: 'LIQUIDITY',
    bottomLabel: 'SOL / USDC',
    scale: 0.99,
  },
  {
    id: 'swap',
    ...orbitPos(30),
    tiltDeg: 12,
    emblemRotateDeg: 26,
    rimDepthX: -11,
    rimDepthY: 6,
    topLabel: 'JUPITER',
    bottomLabel: 'ROUTING',
    scale: 1.0,
  },
  {
    id: 'shield',
    ...orbitPos(210),
    tiltDeg: -14,
    emblemRotateDeg: -16,
    rimDepthX: -11,
    rimDepthY: 6,
    topLabel: 'NON-CUSTODIAL',
    bottomLabel: 'SIWS',
    scale: 1.0,
  },
];

const REED_COUNT = 54;
const REED_ANGLES = Array.from({ length: REED_COUNT }, (_, i) => (i / REED_COUNT) * Math.PI * 2);

function CoinEmblem({
  id,
  fill,
  shadowColor,
}: {
  id: CoinEmblemId;
  fill: string;
  shadowColor: string;
}) {
  switch (id) {
    case 'usd':
      return (
        <g>
          <path
            d="M3.2 -34 V-27.5 C12.5 -26.5 19.2 -21.2 19.8 -13.5 H10.4 C9.7 -17.8 6.4 -20.4 1 -20.4 C-5.1 -20.4 -8.8 -17.7 -8.8 -13.6 C-8.8 -9.4 -5.3 -7.3 3.4 -5.2 C14.6 -2.5 21.2 1.8 21.2 11.4 C21.2 19.8 14.3 25.8 3.2 26.8 V34 H-3.2 V26.8 C-14 25.8 -21 19.7 -21.6 11.1 H-12 C-11.2 16 -7.2 19.2 -0.6 19.2 C6.2 19.2 10.6 16.3 10.6 11.8 C10.6 7.4 7.2 5.2 -2.1 2.9 C-13.2 0.2 -19.2 -4.2 -19.2 -13.1 C-19.2 -20.9 -12.8 -26.4 -3.2 -27.5 V-34 Z"
            transform="translate(0, 1.8)"
            fill={shadowColor}
          />
          <path
            d="M3.2 -34 V-27.5 C12.5 -26.5 19.2 -21.2 19.8 -13.5 H10.4 C9.7 -17.8 6.4 -20.4 1 -20.4 C-5.1 -20.4 -8.8 -17.7 -8.8 -13.6 C-8.8 -9.4 -5.3 -7.3 3.4 -5.2 C14.6 -2.5 21.2 1.8 21.2 11.4 C21.2 19.8 14.3 25.8 3.2 26.8 V34 H-3.2 V26.8 C-14 25.8 -21 19.7 -21.6 11.1 H-12 C-11.2 16 -7.2 19.2 -0.6 19.2 C6.2 19.2 10.6 16.3 10.6 11.8 C10.6 7.4 7.2 5.2 -2.1 2.9 C-13.2 0.2 -19.2 -4.2 -19.2 -13.1 C-19.2 -20.9 -12.8 -26.4 -3.2 -27.5 V-34 Z"
            fill={fill}
          />
        </g>
      );
    case 'solana':
      return (
        <g>
          <g transform="translate(0, 1.6)" fill={shadowColor}>
            <path d="M-21 -18.5 C-20.3 -19.4 -19.2 -20 -18 -20 H24 C25.6 -20 26.4 -18 25.3 -16.8 L18.3 -9.3 C17.6 -8.5 16.5 -8 15.3 -8 H-26.7 C-28.3 -8 -29.1 -10 -28 -11.2 Z" />
            <path d="M-28 -2.8 C-29.1 -4 -28.3 -6 -26.7 -6 H15.3 C16.5 -6 17.6 -5.5 18.3 -4.7 L25.3 2.8 C26.4 4 25.6 6 24 6 H-18 C-19.2 6 -20.3 5.4 -21 4.5 Z" />
            <path d="M-21 9.5 C-20.3 8.6 -19.2 8 -18 8 H24 C25.6 8 26.4 10 25.3 11.2 L18.3 18.7 C17.6 19.5 16.5 20 15.3 20 H-26.7 C-28.3 20 -29.1 18 -28 16.8 Z" />
          </g>
          <g fill={fill}>
            <path d="M-21 -18.5 C-20.3 -19.4 -19.2 -20 -18 -20 H24 C25.6 -20 26.4 -18 25.3 -16.8 L18.3 -9.3 C17.6 -8.5 16.5 -8 15.3 -8 H-26.7 C-28.3 -8 -29.1 -10 -28 -11.2 Z" />
            <path d="M-28 -2.8 C-29.1 -4 -28.3 -6 -26.7 -6 H15.3 C16.5 -6 17.6 -5.5 18.3 -4.7 L25.3 2.8 C26.4 4 25.6 6 24 6 H-18 C-19.2 6 -20.3 5.4 -21 4.5 Z" />
            <path d="M-21 9.5 C-20.3 8.6 -19.2 8 -18 8 H24 C25.6 8 26.4 10 25.3 11.2 L18.3 18.7 C17.6 19.5 16.5 20 15.3 20 H-26.7 C-28.3 20 -29.1 18 -28 16.8 Z" />
          </g>
        </g>
      );
    case 'swap':
      return (
        <g>
          {/* Twin dynamic flame/orbit arcs reminiscent of the reference top-right emblem */}
          <g transform="translate(0, 1.8)" fill={shadowColor}>
            <path d="M-24 14 C-22 -6 -6 -20 18 -24 C24 -25 28 -21 24 -14 C16 -2 3 4 -10 7 C-16 8.5 -21 11 -24 14 Z" />
            <path d="M-12 24 C-3 12 10 6 24 4 C22 14 12 25 -2 27 C-7 28 -11 26 -12 24 Z" />
            <path d="M-24 -2 C-22 -14 -12 -24 2 -27 C-2 -18 -9 -10 -18 -5 Z" />
          </g>
          <g fill={fill}>
            <path d="M-24 14 C-22 -6 -6 -20 18 -24 C24 -25 28 -21 24 -14 C16 -2 3 4 -10 7 C-16 8.5 -21 11 -24 14 Z" />
            <path d="M-12 24 C-3 12 10 6 24 4 C22 14 12 25 -2 27 C-7 28 -11 26 -12 24 Z" />
            <path d="M-24 -2 C-22 -14 -12 -24 2 -27 C-2 -18 -9 -10 -18 -5 Z" />
          </g>
        </g>
      );
    case 'vault':
      return (
        <g>
          {/* Bold geometric Runway chevron / vault V */}
          <path
            d="M-24 -26 H-12 L0 6 L12 -26 H24 L6 28 H-6 Z"
            transform="translate(0, 1.8)"
            fill={shadowColor}
          />
          <path
            d="M-24 -26 H-12 L0 6 L12 -26 H24 L6 28 H-6 Z"
            fill={fill}
          />
        </g>
      );
    case 'liquidity':
      return (
        <g>
          {/* Concentric liquidity node emblem */}
          <g transform="translate(0, 1.8)" fill={shadowColor}>
            <path d="M0 -28 A28 28 0 1 0 28 0 A28 28 0 0 0 0 -28 Z M0 -18 A18 18 0 1 1 -18 0 A18 18 0 0 1 0 -18 Z" />
            <circle cx="0" cy="0" r="8.5" />
          </g>
          <g fill={fill}>
            <path d="M0 -28 A28 28 0 1 0 28 0 A28 28 0 0 0 0 -28 Z M0 -18 A18 18 0 1 1 -18 0 A18 18 0 0 1 0 -18 Z" />
            <circle cx="0" cy="0" r="8.5" />
          </g>
        </g>
      );
    case 'shield':
      return (
        <g>
          {/* Sculpted non-custodial shield */}
          <path
            d="M0 -30 L24 -20 V-2 C24 14 13.5 25.5 0 31 C-13.5 25.5 -24 14 -24 -2 V-20 Z M-9 0 L-2.5 6.5 L10 -6 L14 -2 L-2.5 14.5 L-13 4 Z"
            fillRule="evenodd"
            transform="translate(0, 1.8)"
            fill={shadowColor}
          />
          <path
            d="M0 -30 L24 -20 V-2 C24 14 13.5 25.5 0 31 C-13.5 25.5 -24 14 -24 -2 V-20 Z M-9 0 L-2.5 6.5 L10 -6 L14 -2 L-2.5 14.5 L-13 4 Z"
            fillRule="evenodd"
            fill={fill}
          />
        </g>
      );
  }
}

export function TreasuryCoinRing({ className = '' }: { className?: string }) {
  const uid = useId().replace(/:/g, '');
  const rimGradId = `rw-coin-rim-${uid}`;
  const bezelGradId = `rw-coin-bezel-${uid}`;
  const faceGradId = `rw-coin-face-${uid}`;
  const emblemGradId = `rw-coin-emblem-${uid}`;
  const sheenGradId = `rw-coin-sheen-${uid}`;
  const shadowFilterId = `rw-coin-shadow-${uid}`;
  const groundShadowId = `rw-coin-ground-${uid}`;

  return (
    <svg
      viewBox="0 0 600 600"
      fill="none"
      role="img"
      aria-label="Brushed metallic Solana treasury coins arranged in a ring"
      className={className}
      style={{ width: '100%', height: 'auto', maxWidth: 460, display: 'block', userSelect: 'none' }}
    >
      <defs>
        <radialGradient id={groundShadowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#111318" stopOpacity="0.12" />
          <stop offset="65%" stopColor="#111318" stopOpacity="0.04" />
          <stop offset="100%" stopColor="#111318" stopOpacity="0" />
        </radialGradient>

        <filter id={shadowFilterId} x="-28%" y="-28%" width="156%" height="156%">
          <feDropShadow dx="0" dy="10" stdDeviation="11" floodColor="#090b10" floodOpacity="0.28" />
        </filter>

        {/* Extruded 3D side rim gradient */}
        <linearGradient id={rimGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#d1d5df" />
          <stop offset="28%" stopColor="#4c525e" />
          <stop offset="56%" stopColor="#1b1e25" />
          <stop offset="82%" stopColor="#6a7180" />
          <stop offset="100%" stopColor="#262a33" />
        </linearGradient>

        {/* Polished outer chamfered chrome bezel */}
        <linearGradient id={bezelGradId} x1="12%" y1="8%" x2="88%" y2="92%">
          <stop offset="0%" stopColor="#f8fafc" />
          <stop offset="24%" stopColor="#858d9c" />
          <stop offset="50%" stopColor="#e6eaf0" />
          <stop offset="76%" stopColor="#2e333d" />
          <stop offset="100%" stopColor="#b8c0ce" />
        </linearGradient>

        {/* Brushed gunmetal coin face */}
        <linearGradient id={faceGradId} x1="14%" y1="10%" x2="86%" y2="90%">
          <stop offset="0%" stopColor="#4f5563" />
          <stop offset="32%" stopColor="#282c35" />
          <stop offset="64%" stopColor="#3c414d" />
          <stop offset="100%" stopColor="#181a20" />
        </linearGradient>

        {/* Embossed silver center icon */}
        <linearGradient id={emblemGradId} x1="15%" y1="10%" x2="85%" y2="90%">
          <stop offset="0%" stopColor="#eef2f7" />
          <stop offset="48%" stopColor="#b8c0cd" />
          <stop offset="100%" stopColor="#7a8291" />
        </linearGradient>

        {/* Diagonal specular sheen */}
        <linearGradient id={sheenGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.18" />
          <stop offset="45%" stopColor="#ffffff" stopOpacity="0.02" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.18" />
        </linearGradient>
      </defs>

      {/* Soft ambient floor shadow */}
      <ellipse cx="300" cy="318" rx="225" ry="215" fill={`url(#${groundShadowId})`} />

      <g className="rw-coin-orbit">
        {COINS.map((coin) => {
          const topTrackId = `rw-track-top-${uid}-${coin.id}`;
          const botTrackId = `rw-track-bot-${uid}-${coin.id}`;
          const rOuter = 82;
          const rInnerLip = 74;
          const rFace = 71;
          const rText = 58.5;

          return (
            <g
              key={coin.id}
              transform={`translate(${coin.cx}, ${coin.cy}) scale(${coin.scale ?? 1})`}
              filter={`url(#${shadowFilterId})`}
            >
              <g className="rw-coin-counter">
                {/* Invisible symmetric bounds so fill-box rotation pivots on exact (0, 0) */}
                <circle cx="0" cy="0" r="96" fill="none" pointerEvents="none" />
                {/* Extruded 3D thickness edge + fine reeded serrations */}
                <g transform={`translate(${coin.rimDepthX}, ${coin.rimDepthY}) rotate(${coin.tiltDeg}) scale(1, 0.93)`}>
                  <circle cx="0" cy="0" r={rOuter} fill={`url(#${rimGradId})`} />
                  {REED_ANGLES.map((ang, idx) => {
                    const x1 = Math.cos(ang) * (rOuter - 6);
                    const y1 = Math.sin(ang) * (rOuter - 6);
                    const x2 = Math.cos(ang) * rOuter;
                    const y2 = Math.sin(ang) * rOuter;
                    return (
                      <line
                        key={idx}
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={idx % 2 === 0 ? 'rgba(255,255,255,0.42)' : 'rgba(9,11,16,0.68)'}
                        strokeWidth="1.65"
                      />
                    );
                  })}
                </g>

                {/* Main front coin disc */}
                <g transform={`rotate(${coin.tiltDeg}) scale(1, 0.93)`}>
                  {/* Outer polished bevel */}
                  <circle cx="0" cy="0" r={rOuter} fill={`url(#${bezelGradId})`} />
                  {/* Thin dark groove between bevel and lip */}
                  <circle cx="0" cy="0" r={rInnerLip + 2.2} fill="#14161c" />
                  {/* Inner metallic lip */}
                  <circle cx="0" cy="0" r={rInnerLip} fill={`url(#${bezelGradId})`} />
                  {/* Recessed brushed gunmetal face */}
                  <circle cx="0" cy="0" r={rFace} fill={`url(#${faceGradId})`} />
                  {/* Specular sheen overlay */}
                  <circle cx="0" cy="0" r={rFace} fill={`url(#${sheenGradId})`} />

                  {/* Subtle lathe machining rings */}
                  <circle cx="0" cy="0" r="64" stroke="rgba(255,255,255,0.06)" strokeWidth="0.7" />
                  <circle cx="0" cy="0" r="49" stroke="rgba(255,255,255,0.05)" strokeWidth="0.7" />

                  {/* Curved text tracks */}
                  <defs>
                    <path
                      id={topTrackId}
                      d={`M ${-rText},0 A ${rText},${rText} 0 1,1 ${rText},0`}
                    />
                    <path
                      id={botTrackId}
                      d={`M ${rText},0 A ${rText},${rText} 0 1,1 ${-rText},0`}
                    />
                  </defs>

                  <text
                    fill="rgba(235, 240, 248, 0.56)"
                    fontSize="8.8"
                    fontWeight="600"
                    letterSpacing="2.1"
                    fontFamily="Plus Jakarta Sans, Inter, system-ui, sans-serif"
                  >
                    <textPath href={`#${topTrackId}`} startOffset="50%" textAnchor="middle">
                      {coin.topLabel}
                    </textPath>
                  </text>

                  <text
                    fill="rgba(235, 240, 248, 0.45)"
                    fontSize="8.5"
                    fontWeight="600"
                    letterSpacing="2.1"
                    fontFamily="Plus Jakarta Sans, Inter, system-ui, sans-serif"
                  >
                    <textPath href={`#${botTrackId}`} startOffset="50%" textAnchor="middle">
                      {coin.bottomLabel}
                    </textPath>
                  </text>

                  {/* Twin 4-point star sparkles on the coin track */}
                  <path
                    d="M0,-5.5 Q0,0 5.5,0 Q0,0 0,5.5 Q0,0 -5.5,0 Q0,0 0,-5.5 Z"
                    transform="translate(-58, 0) scale(0.9)"
                    fill="#e2e8f0"
                    opacity="0.75"
                  />
                  <path
                    d="M0,-5.5 Q0,0 5.5,0 Q0,0 0,5.5 Q0,0 -5.5,0 Q0,0 0,-5.5 Z"
                    transform="translate(58, 0) scale(0.9)"
                    fill="#e2e8f0"
                    opacity="0.75"
                  />

                  {/* Embossed center emblem */}
                  <g transform={`rotate(${coin.emblemRotateDeg}) scale(0.88)`}>
                    <CoinEmblem
                      id={coin.id}
                      fill={`url(#${emblemGradId})`}
                      shadowColor="rgba(7, 9, 14, 0.62)"
                    />
                  </g>
                </g>
              </g>
            </g>
          );
        })}
      </g>
    </svg>
  );
}
