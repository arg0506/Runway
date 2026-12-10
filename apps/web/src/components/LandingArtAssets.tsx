'use client';

import { useId } from 'react';

/**
 * Sycomore-inspired risograph grain + isometric 3D workstation & glowing reserve cube
 * centerpiece for the Runway Treasury hero.
 */
export function HeroArtisticCenterpiece({
  onEnterApp,
  onStartSample,
}: {
  onEnterApp: () => void;
  onStartSample: () => void;
}) {
  const uid = useId().replace(/:/g, '');
  const grainId = `lp-riso-hero-${uid}`;
  const cobaltTop = `lp-cb-top-${uid}`;
  const cobaltFront = `lp-cb-front-${uid}`;
  const cobaltSide = `lp-cb-side-${uid}`;
  const screenGlare = `lp-scr-glare-${uid}`;
  const shadowGrad = `lp-shd-${uid}`;
  const cubeMint = `lp-cube-mint-${uid}`;
  const glassRim = `lp-glass-rim-${uid}`;

  return (
    <div
      className="lp-art-hero-wrap"
      onClick={onStartSample}
      role="button"
      tabIndex={0}
      aria-label="Explore Runway Treasury interactive sample"
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onStartSample();
      }}
    >
      <svg
        viewBox="0 0 880 410"
        fill="none"
        role="img"
        aria-label="Isometric risograph treasury terminal and glowing stablecoin reserve cube"
        className="lp-art-hero-svg"
      >
        <defs>
          {/* Fine risograph stipple grain applied cleanly atop shaded planes */}
          <filter id={grainId} x="-4%" y="-4%" width="108%" height="108%">
            <feTurbulence type="fractalNoise" baseFrequency="0.82" numOctaves="3" seed="11" result="noise" />
            <feColorMatrix type="saturate" values="0" in="noise" result="mono" />
            <feComponentTransfer in="mono" result="grainAlpha">
              <feFuncA type="linear" slope="0.22" />
            </feComponentTransfer>
            <feComposite in="grainAlpha" in2="SourceGraphic" operator="atop" />
          </filter>

          <linearGradient id={cobaltTop} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#9aa3e6" />
            <stop offset="100%" stopColor="#5c66bf" />
          </linearGradient>

          <linearGradient id={cobaltFront} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#6973c8" />
            <stop offset="55%" stopColor="#3d4699" />
            <stop offset="100%" stopColor="#262c6e" />
          </linearGradient>

          <linearGradient id={cobaltSide} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#282e6e" />
            <stop offset="100%" stopColor="#12153d" />
          </linearGradient>

          <linearGradient id={screenGlare} x1="85%" y1="10%" x2="15%" y2="90%">
            <stop offset="0%" stopColor="#272c5e" />
            <stop offset="48%" stopColor="#121426" />
            <stop offset="100%" stopColor="#080912" />
          </linearGradient>

          <linearGradient id={shadowGrad} x1="0%" y1="0%" x2="100%" y2="85%">
            <stop offset="0%" stopColor="#141844" stopOpacity="0.48" />
            <stop offset="65%" stopColor="#2c3480" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#2c3480" stopOpacity="0" />
          </linearGradient>

          <linearGradient id={cubeMint} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fff9eb" />
            <stop offset="48%" stopColor="#b2f7d4" />
            <stop offset="100%" stopColor="#38c488" />
          </linearGradient>

          <linearGradient id={glassRim} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#2c9c78" stopOpacity="0.58" />
            <stop offset="45%" stopColor="#c9fae2" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#efb69f" stopOpacity="0.62" />
          </linearGradient>
        </defs>

        <g filter={`url(#${grainId})`}>
          {/* Soft ground directional shadows */}
          <polygon points="348,272 520,210 676,304 490,378" fill={`url(#${shadowGrad})`} />
          <polygon points="622,312 694,284 786,342 706,374" fill={`url(#${shadowGrad})`} />

          {/* ---- Isometric Treasury Workstation (Left-Center) ---- */}
          <g transform="translate(185, 36)">
            {/* Base Console Unit */}
            <polygon points="74,218 214,148 342,218 202,288" fill={`url(#${cobaltTop})`} />
            <polygon points="74,218 74,264 202,334 202,288" fill={`url(#${cobaltSide})`} />
            <polygon points="202,288 202,334 342,264 342,218" fill={`url(#${cobaltFront})`} />

            {/* Console front drive bay & status dot */}
            <polygon points="244,274 328,232 328,252 244,294" fill="#171b4a" />
            <polygon points="254,282 318,250 318,256 254,288" fill="#9aa6ff" opacity="0.65" />
            <ellipse cx="218" cy="306" rx="4.5" ry="6" fill="#34d399" />

            {/* Monitor Swivel Pedestal */}
            <ellipse cx="212" cy="202" rx="42" ry="20" fill="#171b4a" />

            {/* Isometric CRT Monitor Rear Housing */}
            <polygon points="74,72 194,14 268,54 148,112" fill="#232968" />
            <polygon points="74,72 74,174 148,214 148,112" fill={`url(#${cobaltSide})`} />
            {/* Cooling vents on side */}
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <polygon
                key={i}
                points={`82,${124 + i * 9} 112,${140 + i * 9} 112,${145 + i * 9} 82,${129 + i * 9}`}
                fill="#e5e8f4"
              />
            ))}

            {/* Monitor Main Chassis */}
            <polygon points="104,84 226,24 300,64 178,124" fill={`url(#${cobaltTop})`} />
            <polygon points="104,84 104,196 178,236 178,124" fill="#1d2259" />
            <polygon points="178,124 178,236 300,176 300,64" fill={`url(#${cobaltFront})`} />

            {/* Recessed Dark Glass Screen */}
            <polygon points="190,132 290,82 290,168 190,218" fill={`url(#${screenGlare})`} />

            {/* Specular highlight on upper-right glass */}
            <ellipse
              cx="270"
              cy="112"
              rx="10"
              ry="20"
              transform="rotate(-24 270 112)"
              fill="#ffffff"
              opacity="0.22"
            />

            {/* Illuminated Runway Treasury Screen Card */}
            <g transform="translate(216, 114) skewY(-26)">
              <rect x="0" y="0" width="46" height="58" rx="4" fill="#f7f5ec" />
              {/* Mini Runway mark + burn projection line */}
              <path
                d="M15 21 L12 11 C11.5 9.5 13 8.5 14 9.5 L22 18 M31 21 L34 11 C34.5 9.5 33 8.5 32 9.5 L24 18"
                stroke="#171c5c"
                strokeWidth="2.4"
                strokeLinecap="square"
              />
              <path
                d="M23 15 L27 18 L35 20 L33 29 L23 38 L13 29 L11 20 L19 18 Z"
                fill="#171c5c"
              />
              <path
                d="M9 44 L19 46 L27 49 L37 52"
                stroke="#5c66bf"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <circle cx="27" cy="49" r="2.2" fill="#ef4444" />
            </g>

            {/* Isometric Tactile Keyboard */}
            <g transform="translate(156, 266)">
              <polygon points="0,66 154,-10 218,24 64,100" fill="#d5daf2" />
              <polygon points="0,66 0,76 64,110 64,100" fill="#7c85cf" />
              <polygon points="64,100 64,110 218,34 218,24" fill="#4650a8" />

              {/* Key clusters */}
              <polygon points="22,62 126,11 142,20 38,71" fill="#2c3378" />
              <polygon points="46,74 150,23 166,32 62,83" fill="#4f59b5" />
              <polygon points="68,85 134,53 144,58 78,90" fill="#2c3378" />
              <polygon points="148,14 184,-3 200,6 164,23" fill="#2c3378" />
            </g>

            {/* Connected Mouse */}
            <path
              d="M 332 246 C 362 242, 366 258, 392 254"
              stroke="#282e6e"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <g transform="translate(390, 244)">
              <ellipse cx="14" cy="14" rx="18" ry="11" transform="rotate(24 14 14)" fill="#8e97dc" />
              <ellipse cx="14" cy="10" rx="17" ry="10" transform="rotate(24 14 10)" fill="#e7eaf8" />
              <line x1="16" y1="6" x2="26" y2="11" stroke="#4650a8" strokeWidth="1.4" />
            </g>
          </g>

          {/* ---- Translucent Glass Cylinder & Glowing Mint Reserve Cube (Right) ---- */}
          <g
            transform="translate(612, 224)"
            className="lp-art-float-slow"
            onClick={(e) => {
              e.stopPropagation();
              onEnterApp();
            }}
            style={{ cursor: 'pointer' }}
          >
            {/* Warm peach horizon base disc */}
            <ellipse cx="54" cy="96" rx="54" ry="20" fill="#efb69f" opacity="0.88" />
            <ellipse cx="54" cy="92" rx="48" ry="16" fill="#246e5a" opacity="0.45" />

            {/* Cylinder back glass rim */}
            <ellipse cx="54" cy="24" rx="48" ry="16" fill="#9de8c8" fillOpacity="0.22" stroke="#d5faea" strokeOpacity="0.6" strokeWidth="1.4" />

            {/* Glowing Mint-Cream Reserve Cube suspended inside */}
            <g transform="translate(20, 14)">
              <polygon points="34,0 68,17 34,34 0,17" fill="#fffdf5" />
              <polygon points="0,17 0,58 34,75 34,34" fill="#ffe7cc" />
              <polygon points="34,34 34,75 68,58 68,17" fill={`url(#${cubeMint})`} />
            </g>

            {/* Front glass cylinder wall & warm specular highlight */}
            <path
              d="M 6 24 V 92 A 48 16 0 0 0 102 92 V 24 A 48 16 0 0 1 6 24 Z"
              fill={`url(#${glassRim})`}
            />
            <path
              d="M 16 32 V 86"
              stroke="#ffffff"
              strokeOpacity="0.42"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </g>
        </g>
      </svg>
    </div>
  );
}

function ShowcaseArtScene({ kind }: { kind: 'projection' | 'rebalance' | 'guard' | 'vault' }) {
  const uid = useId().replace(/:/g, '');
  const grainId = `lp-sc-riso-${uid}`;
  const bgCobalt = `lp-sc-bg-cb-${uid}`;
  const bgCoral = `lp-sc-bg-cr-${uid}`;
  const mintGrad = `lp-sc-mint-${uid}`;
  const cobaltDark = `lp-sc-cbdark-${uid}`;

  return (
    <svg viewBox="0 0 380 380" fill="none" aria-hidden="true" className="lp-art-stage-svg">
      <defs>
        <filter id={grainId} x="-4%" y="-4%" width="108%" height="108%">
          <feTurbulence type="fractalNoise" baseFrequency="0.82" numOctaves="3" seed="17" result="noise" />
          <feColorMatrix type="saturate" values="0" in="noise" result="mono" />
          <feComponentTransfer in="mono" result="grainAlpha">
            <feFuncA type="linear" slope="0.24" />
          </feComponentTransfer>
          <feComposite in="grainAlpha" in2="SourceGraphic" operator="atop" />
        </filter>

        <linearGradient id={bgCobalt} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1b26b8" />
          <stop offset="65%" stopColor="#3c49d8" />
          <stop offset="100%" stopColor="#6572ee" />
        </linearGradient>

        <linearGradient id={bgCoral} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f3baa6" />
          <stop offset="60%" stopColor="#de8f7f" />
          <stop offset="100%" stopColor="#5a65d8" />
        </linearGradient>

        <linearGradient id={mintGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fff9eb" />
          <stop offset="50%" stopColor="#aaf4cf" />
          <stop offset="100%" stopColor="#32b87d" />
        </linearGradient>

        <linearGradient id={cobaltDark} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#4651ad" />
          <stop offset="100%" stopColor="#121647" />
        </linearGradient>
      </defs>

      <g filter={`url(#${grainId})`}>
        {kind === 'projection' && (
          <g>
            {/* Atmospheric cobalt sky + warm coral-peach tilted horizon plane (Sycomore style) */}
            <rect width="380" height="380" rx="22" fill={`url(#${bgCobalt})`} />
            <polygon points="0,164 380,308 380,380 0,380" fill={`url(#${bgCoral})`} />

            {/* Diagonal cast shadow */}
            <polygon points="154,218 228,194 344,264 252,298" fill="#0d1145" opacity="0.55" />

            {/* Glowing mint/ivory isometric cashflow blocks stepping down toward Day +17 */}
            <g transform="translate(88, 128)">
              <polygon points="36,0 72,18 36,36 0,18" fill="#fffdf6" />
              <polygon points="0,18 0,92 36,110 36,36" fill="#f7dec8" />
              <polygon points="36,36 36,110 72,92 72,18" fill={`url(#${mintGrad})`} />
            </g>
            <g transform="translate(156, 168)">
              <polygon points="34,0 68,17 34,34 0,17" fill="#fffdf6" />
              <polygon points="0,17 0,68 34,85 34,34" fill="#f7dec8" />
              <polygon points="34,34 34,85 68,68 68,17" fill={`url(#${mintGrad})`} />
            </g>
            {/* Coral Day +17 Shortfall Marker */}
            <circle cx="256" cy="242" r="24" fill="#ef4444" opacity="0.25" />
            <circle cx="256" cy="242" r="10" fill="#ffedd5" />
            <circle cx="256" cy="242" r="5.5" fill="#dc2626" />
          </g>
        )}

        {kind === 'rebalance' && (
          <g>
            <rect width="380" height="380" rx="22" fill="#f5f5ed" />
            <polygon points="0,248 380,152 380,380 0,380" fill={`url(#${bgCoral})`} opacity="0.72" />

            {/* Long diagonal shadow */}
            <polygon points="172,246 244,218 358,284 268,320" fill="#181e5a" opacity="0.45" />

            {/* Glass Cylinder cradling the glowing USDC mint cube */}
            <g transform="translate(136, 124)">
              <ellipse cx="58" cy="116" rx="54" ry="18" fill="#1e5e4e" opacity="0.48" />
              <ellipse cx="58" cy="24" rx="54" ry="18" fill="#b7f5d8" fillOpacity="0.3" />
              {/* Glowing Cube */}
              <g transform="translate(22, 16)">
                <polygon points="36,0 72,18 36,36 0,18" fill="#fffdf5" />
                <polygon points="0,18 0,66 36,84 36,36" fill="#ffe6cb" />
                <polygon points="36,36 36,84 72,66 72,18" fill={`url(#${mintGrad})`} />
              </g>
              {/* Translucent cylinder wall */}
              <path
                d="M 4 24 V 116 A 54 18 0 0 0 112 116 V 24 A 54 18 0 0 1 4 24 Z"
                fill="#59c99e"
                fillOpacity="0.28"
              />
              <path d="M 16 36 V 104" stroke="#ffffff" strokeOpacity="0.52" strokeWidth="4" strokeLinecap="round" />
            </g>

            {/* Cobalt volatile ring orbiting top-left */}
            <ellipse
              cx="190"
              cy="176"
              rx="116"
              ry="44"
              transform="rotate(-18 190 176)"
              stroke="#242c82"
              strokeWidth="5"
              strokeOpacity="0.65"
            />
          </g>
        )}

        {kind === 'guard' && (
          <g>
            <rect width="380" height="380" rx="22" fill={`url(#${bgCobalt})`} />
            <polygon points="0,234 380,140 380,380 0,380" fill="#0d1142" opacity="0.5" />

            {/* Long shadow */}
            <polygon points="154,264 234,242 332,324 218,354" fill="#070926" opacity="0.62" />

            {/* 2.5D Sculpted Cobalt & Mint Sentinel Shield */}
            <g transform="translate(120, 74)">
              <path
                d="M 80 14 L 146 42 V 112 C 146 164 118 202 80 224 L 66 218 C 104 196 132 158 132 106 V 36 L 66 8 Z"
                fill="#efb69f"
              />
              <path
                d="M 66 8 L 132 36 V 106 C 132 158 104 196 66 218 C 28 196 0 158 0 106 V 36 Z"
                fill={`url(#${cobaltDark})`}
              />
              <path
                d="M 44 108 L 60 124 L 92 88"
                stroke="#b2f7d4"
                strokeWidth="10"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>

            {/* Twin 2-observation nodes */}
            <circle cx="76" cy="116" r="14" fill="#efb69f" />
            <circle cx="304" cy="108" r="14" fill="#9af0c4" />
          </g>
        )}

        {kind === 'vault' && (
          <g>
            <rect width="380" height="380" rx="22" fill="#f5f5ed" />
            <polygon points="0,192 380,312 380,380 0,380" fill={`url(#${bgCobalt})`} />

            {/* Cast shadow */}
            <polygon points="164,254 248,224 342,272 246,310" fill="#0b0e36" opacity="0.45" />

            {/* Isometric Vault Monolith */}
            <g transform="translate(106, 98)">
              <polygon points="84,0 168,42 84,84 0,42" fill="#9aa3e6" />
              <polygon points="0,42 0,148 84,190 84,84" fill="#232968" />
              <polygon points="84,84 84,190 168,148 168,42" fill="#4f59b5" />
              {/* Illuminated settlement aperture */}
              <polygon points="104,114 148,92 148,136 104,158" fill="#10133a" />
              <polygon points="116,120 136,110 136,130 116,140" fill={`url(#${mintGrad})`} />
            </g>

            {/* Floating mint key cube */}
            <g transform="translate(166, 46)">
              <polygon points="24,0 48,12 24,24 0,12" fill="#fffdf5" />
              <polygon points="0,12 0,38 24,50 24,24" fill="#efb69f" />
              <polygon points="24,24 24,50 48,38 48,12" fill={`url(#${mintGrad})`} />
            </g>
          </g>
        )}
      </g>
    </svg>
  );
}

export function ShowcaseArtStage({ activeStep }: { activeStep: number }) {
  const scenes: Array<'projection' | 'rebalance' | 'guard' | 'vault'> = [
    'projection',
    'rebalance',
    'guard',
    'vault',
  ];

  return (
    <div className="lp-art-stage" role="region" aria-label="Runway Treasury visual showcase">
      {scenes.map((scene, idx) => (
        <div
          key={scene}
          className={`lp-art-stage-layer ${activeStep === idx ? 'is-active' : ''}`}
        >
          <ShowcaseArtScene kind={scene} />
        </div>
      ))}
    </div>
  );
}
