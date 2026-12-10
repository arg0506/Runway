'use client';

export type DocsDiagramId =
  | 'architecture'
  | 'engine'
  | 'auth'
  | 'depeg'
  | 'swap'
  | 'benchmark';

function ArrowDefs({ idPrefix }: { idPrefix: string }) {
  return (
    <defs>
      <marker
        id={`${idPrefix}-arrow`}
        viewBox="0 0 10 10"
        refX="8.5"
        refY="5"
        markerWidth="6.5"
        markerHeight="6.5"
        orient="auto-start-reverse"
      >
        <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#111216" />
      </marker>
      <marker
        id={`${idPrefix}-arrow-peri`}
        viewBox="0 0 10 10"
        refX="8.5"
        refY="5"
        markerWidth="6.5"
        markerHeight="6.5"
        orient="auto-start-reverse"
      >
        <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#5d6df2" />
      </marker>
    </defs>
  );
}

export function ArchitectureDiagram() {
  return (
    <svg
      viewBox="0 0 820 400"
      fill="none"
      role="img"
      aria-label="Runway Treasury three-tier system architecture diagram"
      className="lp-doc-svg"
    >
      <ArrowDefs idPrefix="arch" />

      {/* Column Containers */}
      <rect x="16" y="18" width="236" height="364" rx="18" fill="#f6f6f7" stroke="#d9dce4" />
      <text x="34" y="44" fill="#6b7280" fontSize="10.5" fontWeight="700" letterSpacing="0.08em">
        NEXT.JS 14 WEB APP (:5173)
      </text>

      <rect x="292" y="18" width="256" height="364" rx="18" fill="#111216" />
      <text x="310" y="44" fill="#9aa6ff" fontSize="10.5" fontWeight="700" letterSpacing="0.08em">
        NODE.JS PROXY &amp; API (:8080)
      </text>

      <rect x="588" y="18" width="216" height="364" rx="18" fill="#f6f6f7" stroke="#d9dce4" />
      <text x="606" y="44" fill="#6b7280" fontSize="10.5" fontWeight="700" letterSpacing="0.08em">
        EXTERNAL PROVIDERS
      </text>

      {/* Client Nodes */}
      {[
        { y: 64, title: 'Landing & Connect (/ · /app)', sub: 'Wallet Standard SIWS · Watch · Sample' },
        { y: 126, title: 'Overview & Obligations', sub: 'Dual gauges · 120d burn confirmation' },
        { y: 188, title: 'Stress Lab & Guard', sub: '-30%/-50% shocks · Depeg & Fix quotes' },
        { y: 250, title: '@runway/engine (Browser)', sub: 'Deterministic client sample & previews' },
        { y: 312, title: 'Service Worker (sw.js)', sub: 'VAPID Web Push notifications' },
      ].map((n) => (
        <g key={n.title}>
          <rect x="32" y={n.y} width="204" height="48" rx="11" fill="#ffffff" stroke="#d4d8e2" />
          <text x="44" y={n.y + 20} fill="#111216" fontSize="11.5" fontWeight="700">
            {n.title}
          </text>
          <text x="44" y={n.y + 36} fill="#6b7280" fontSize="9.5">
            {n.sub}
          </text>
        </g>
      ))}

      {/* API Nodes */}
      {[
        { y: 64, title: 'REST API & SIWS Auth', sub: 'server.ts · app.ts · JWT Bearer', accent: '#9aa6ff' },
        { y: 126, title: 'CoinGecko Proxy + Cache', sub: 'coingecko.ts · Pro key isolated', accent: '#ffffff' },
        { y: 188, title: 'Solana & Jupiter Services', sub: 'solana.ts · jupiter.ts (50 bps cap)', accent: '#ffffff' },
        { y: 250, title: 'Scheduler & Web Push', sub: 'scheduler.ts · ES256 RFC 8291', accent: '#ffffff' },
        { y: 312, title: 'SQLite Store (runway.db)', sub: 'Nonces · Policies · Alerts · Subs', accent: '#9aa6ff' },
      ].map((n) => (
        <g key={n.title}>
          <rect
            x="308"
            y={n.y}
            width="224"
            height="48"
            rx="11"
            fill="#1b1d24"
            stroke="rgba(255,255,255,0.12)"
          />
          <text x="320" y={n.y + 20} fill={n.accent} fontSize="11.5" fontWeight="700">
            {n.title}
          </text>
          <text x="320" y={n.y + 36} fill="#9ca3af" fontSize="9.5">
            {n.sub}
          </text>
        </g>
      ))}

      {/* External Nodes */}
      {[
        { y: 86, title: 'CoinGecko Analyst API', sub: 'pro-api.coingecko.com · Spot & 90d', badge: 'x-cg-pro-api-key' },
        { y: 182, title: 'Solana Mainnet RPC', sub: 'SPL balances · Tx simulation', badge: 'api.mainnet-beta' },
        { y: 278, title: 'Jupiter Swap v1', sub: 'lite-api.jup.ag · Route quotes', badge: 'SOL → USDC' },
      ].map((n) => (
        <g key={n.title}>
          <rect x="604" y={n.y} width="184" height="68" rx="12" fill="#ffffff" stroke="#d4d8e2" />
          <text x="616" y={n.y + 22} fill="#111216" fontSize="11.5" fontWeight="700">
            {n.title}
          </text>
          <text x="616" y={n.y + 38} fill="#6b7280" fontSize="9.5">
            {n.sub}
          </text>
          <rect x="616" y={n.y + 45} width="106" height="16" rx="8" fill="#eef1ff" />
          <text x="624" y={n.y + 56} fill="#4c5ce6" fontSize="8.8" fontWeight="700">
            {n.badge}
          </text>
        </g>
      ))}

      {/* Connectors */}
      <line x1="236" y1="88" x2="306" y2="88" stroke="#5d6df2" strokeWidth="1.8" markerEnd="url(#arch-arrow-peri)" />
      <line x1="236" y1="150" x2="306" y2="150" stroke="#5d6df2" strokeWidth="1.8" markerEnd="url(#arch-arrow-peri)" />
      <line x1="236" y1="212" x2="306" y2="212" stroke="#5d6df2" strokeWidth="1.8" markerEnd="url(#arch-arrow-peri)" />
      <path d="M 308 274 L 270 274 L 270 336 L 238 336" stroke="#5d6df2" strokeWidth="1.8" strokeDasharray="4 3" markerEnd="url(#arch-arrow-peri)" />

      <line x1="532" y1="150" x2="602" y2="120" stroke="#111216" strokeWidth="1.7" markerEnd="url(#arch-arrow)" />
      <line x1="532" y1="212" x2="602" y2="216" stroke="#111216" strokeWidth="1.7" markerEnd="url(#arch-arrow)" />
      <line x1="532" y1="224" x2="602" y2="312" stroke="#111216" strokeWidth="1.7" markerEnd="url(#arch-arrow)" />

      <text x="249" y="81" fill="#4c5ce6" fontSize="8.5" fontWeight="700">JWT</text>
      <text x="245" y="352" fill="#4c5ce6" fontSize="8.5" fontWeight="700">Push</text>
    </svg>
  );
}

export function EnginePipelineDiagram() {
  return (
    <svg
      viewBox="0 0 820 340"
      fill="none"
      role="img"
      aria-label="Deterministic Runway Engine data pipeline diagram"
      className="lp-doc-svg"
    >
      <ArrowDefs idPrefix="eng" />

      {/* Input Node */}
      <rect x="18" y="114" width="144" height="112" rx="14" fill="#111216" />
      <text x="32" y="140" fill="#9aa6ff" fontSize="9.5" fontWeight="700">INPUT SNAPSHOT</text>
      <text x="32" y="162" fill="#ffffff" fontSize="12" fontWeight="700">Balances &amp;</text>
      <text x="32" y="178" fill="#ffffff" fontSize="12" fontWeight="700">120d Transfers</text>
      <text x="32" y="204" fill="#9ca3af" fontSize="9.2">SPL + Native SOL</text>

      {/* Valuation & Detection */}
      <rect x="198" y="34" width="188" height="122" rx="14" fill="#ffffff" stroke="#d4d8e2" />
      <text x="214" y="58" fill="#5d6df2" fontSize="9.5" fontWeight="700">VALUATION.TS</text>
      <text x="214" y="77" fill="#111216" fontSize="12" fontWeight="700">Asset Separation</text>
      <rect x="214" y="88" width="156" height="22" rx="6" fill="#ecfdf5" />
      <text x="222" y="102" fill="#047857" fontSize="9.5" fontWeight="600">USDC / USDT (Observed Spot)</text>
      <rect x="214" y="116" width="156" height="22" rx="6" fill="#fef3c7" />
      <text x="222" y="130" fill="#b45309" fontSize="9.5" fontWeight="600">Volatile + priceUnavailable</text>

      <rect x="198" y="182" width="188" height="122" rx="14" fill="#ffffff" stroke="#d4d8e2" />
      <text x="214" y="206" fill="#5d6df2" fontSize="9.5" fontWeight="700">DETECTION.TS</text>
      <text x="214" y="225" fill="#111216" fontSize="12" fontWeight="700">Pattern Clustering</text>
      <text x="214" y="246" fill="#4b5563" fontSize="9.8">• Min 3 txs, cadence CV ≤ 0.25</text>
      <text x="214" y="264" fill="#4b5563" fontSize="9.8">• Same-day multi-payee → Payroll</text>
      <text x="214" y="282" fill="#4b5563" fontSize="9.8">• Confirmed inflows weighted 0.7×</text>

      {/* Cashflow Projection */}
      <rect x="424" y="96" width="176" height="148" rx="16" fill="#9aa6ff" />
      <text x="440" y="122" fill="#111216" fontSize="9.5" fontWeight="800">CASHFLOW.TS</text>
      <text x="440" y="144" fill="#111216" fontSize="13.5" fontWeight="800">90-Day Daily</text>
      <text x="440" y="162" fill="#111216" fontSize="13.5" fontWeight="800">Projection</text>
      <rect x="440" y="176" width="144" height="24" rx="7" fill="rgba(255,255,255,0.72)" />
      <text x="448" y="191" fill="#111216" fontSize="9.5" fontWeight="700">30.4375 days / month</text>
      <text x="440" y="222" fill="#111216" fontSize="9.5" fontWeight="600">Stable vs. Market Runway</text>

      {/* Outputs */}
      <rect x="638" y="42" width="164" height="114" rx="14" fill="#ffffff" stroke="#d4d8e2" />
      <text x="652" y="66" fill="#5d6df2" fontSize="9.5" fontWeight="700">SIZING.TS &amp; POLICY.TS</text>
      <text x="652" y="85" fill="#111216" fontSize="12" fontWeight="700">Corrective Swap</text>
      <text x="652" y="106" fill="#4b5563" fontSize="9.5">• Clears 21d payroll gap</text>
      <text x="652" y="122" fill="#4b5563" fontSize="9.5">• Restores 25% volatile cap</text>
      <text x="652" y="138" fill="#4b5563" fontSize="9.5">• Keeps 0.05 SOL fee reserve</text>

      <rect x="638" y="184" width="164" height="114" rx="14" fill="#ffffff" stroke="#d4d8e2" />
      <text x="652" y="208" fill="#5d6df2" fontSize="9.5" fontWeight="700">STRESS.TS</text>
      <text x="652" y="227" fill="#111216" fontSize="12" fontWeight="700">Shock &amp; Replay</text>
      <text x="652" y="248" fill="#4b5563" fontSize="9.5">• -30% / -50% SOL shocks</text>
      <text x="652" y="264" fill="#4b5563" fontSize="9.5">• 7d / 30d / 90d drawdowns</text>
      <text x="652" y="280" fill="#4b5563" fontSize="9.5">• Stable runway isolated</text>

      {/* Arrows */}
      <path d="M 162 150 L 196 100" stroke="#111216" strokeWidth="1.8" markerEnd="url(#eng-arrow)" />
      <path d="M 162 190 L 196 240" stroke="#111216" strokeWidth="1.8" markerEnd="url(#eng-arrow)" />
      <path d="M 386 98 L 422 146" stroke="#111216" strokeWidth="1.8" markerEnd="url(#eng-arrow)" />
      <path d="M 386 242 L 422 194" stroke="#111216" strokeWidth="1.8" markerEnd="url(#eng-arrow)" />
      <path d="M 600 146 L 636 102" stroke="#5d6df2" strokeWidth="2" markerEnd="url(#eng-arrow-peri)" />
      <path d="M 600 196 L 636 240" stroke="#5d6df2" strokeWidth="2" markerEnd="url(#eng-arrow-peri)" />
    </svg>
  );
}

export function AuthSequenceDiagram() {
  return (
    <svg
      viewBox="0 0 820 350"
      fill="none"
      role="img"
      aria-label="Zero-custody authentication sequence diagram for SIWS, Watch-Only, and Sample modes"
      className="lp-doc-svg"
    >
      <ArrowDefs idPrefix="auth" />

      {/* Three Access Mode Swimlanes */}
      {/* Mode 1: SIWS */}
      <rect x="16" y="18" width="252" height="314" rx="16" fill="#ffffff" stroke="#d4d8e2" />
      <rect x="32" y="34" width="128" height="22" rx="11" fill="#111216" />
      <text x="44" y="49" fill="#ffffff" fontSize="9.5" fontWeight="700">1. OWNER (SIWS)</text>
      <text x="32" y="78" fill="#111216" fontSize="12" fontWeight="700">Cryptographic Sign-In</text>

      {[
        { y: 96, step: 'POST /api/v1/auth/nonce', note: 'Domain-bound challenge (TTL)' },
        { y: 152, step: 'wallet.signMessage(msg)', note: 'Ed25519 signature in browser' },
        { y: 208, step: 'POST /api/v1/auth/verify', note: 'Verify sig & consume nonce once' },
        { y: 264, step: 'Owner Session JWT', note: 'Unlocks read + swap/pay quotes' },
      ].map((s, idx) => (
        <g key={s.step}>
          <rect x="32" y={s.y} width="220" height="42" rx="10" fill={idx === 3 ? '#eef1ff' : '#f6f6f7'} />
          <text x="42" y={s.y + 18} fill={idx === 3 ? '#4c5ce6' : '#111216'} fontSize="10.2" fontWeight="700">
            {s.step}
          </text>
          <text x="42" y={s.y + 33} fill="#6b7280" fontSize="9">{s.note}</text>
          {idx < 3 && (
            <line x1="142" y1={s.y + 42} x2="142" y2={s.y + 54} stroke="#111216" strokeWidth="1.5" markerEnd="url(#auth-arrow)" />
          )}
        </g>
      ))}

      {/* Mode 2: Watch-Only */}
      <rect x="284" y="18" width="252" height="314" rx="16" fill="#ffffff" stroke="#d4d8e2" />
      <rect x="300" y="34" width="136" height="22" rx="11" fill="#9aa6ff" />
      <text x="312" y="49" fill="#111216" fontSize="9.5" fontWeight="700">2. WATCH-ONLY MODE</text>
      <text x="300" y="78" fill="#111216" fontSize="12" fontWeight="700">Public Vault Monitor</text>

      {[
        { y: 96, step: 'Paste Base58 Address', note: 'Solana wallet or Squads vault' },
        { y: 152, step: 'POST /api/v1/auth/watch', note: 'Validates 32-byte pubkey' },
        { y: 208, step: 'Read-Only Session JWT', note: 'Live balances, stress & alerts' },
        { y: 264, step: 'Signing Actions Blocked', note: 'No swaps or payouts permitted' },
      ].map((s, idx) => (
        <g key={s.step}>
          <rect x="300" y={s.y} width="220" height="42" rx="10" fill={idx === 3 ? '#fef2f2' : '#f6f6f7'} />
          <text x="310" y={s.y + 18} fill={idx === 3 ? '#b91c1c' : '#111216'} fontSize="10.2" fontWeight="700">
            {s.step}
          </text>
          <text x="310" y={s.y + 33} fill="#6b7280" fontSize="9">{s.note}</text>
          {idx < 3 && (
            <line x1="410" y1={s.y + 42} x2="410" y2={s.y + 54} stroke="#5d6df2" strokeWidth="1.5" markerEnd="url(#auth-arrow-peri)" />
          )}
        </g>
      ))}

      {/* Mode 3: Sample */}
      <rect x="552" y="18" width="252" height="314" rx="16" fill="#111216" />
      <rect x="568" y="34" width="144" height="22" rx="11" fill="rgba(154,166,255,0.2)" />
      <text x="580" y="49" fill="#9aa6ff" fontSize="9.5" fontWeight="700">3. OFFLINE SAMPLE</text>
      <text x="568" y="78" fill="#ffffff" fontSize="12" fontWeight="700">Zero-Network Benchmark</text>

      {[
        { y: 96, step: 'createInitialSampleInput()', note: '$8,000 USDC + 100 SOL @ $150' },
        { y: 152, step: 'computeSampleState()', note: 'Runs @runway/engine in browser' },
        { y: 208, step: 'computeSampleSwapQuote()', note: 'Deterministic $9,250 swap preview' },
        { y: 264, step: '0 Keys · 0 API Required', note: 'Full interactive sandbox' },
      ].map((s, idx) => (
        <g key={s.step}>
          <rect x="568" y={s.y} width="220" height="42" rx="10" fill="#1b1d24" stroke="rgba(255,255,255,0.1)" />
          <text x="578" y={s.y + 18} fill="#ffffff" fontSize="10.2" fontWeight="700">
            {s.step}
          </text>
          <text x="578" y={s.y + 33} fill="#9ca3af" fontSize="9">{s.note}</text>
          {idx < 3 && (
            <line x1="678" y1={s.y + 42} x2="678" y2={s.y + 54} stroke="#9aa6ff" strokeWidth="1.5" markerEnd="url(#auth-arrow-peri)" />
          )}
        </g>
      ))}
    </svg>
  );
}

export function DepegStateDiagram() {
  return (
    <svg
      viewBox="0 0 820 300"
      fill="none"
      role="img"
      aria-label="Alert and two-observation depeg state machine diagram"
      className="lp-doc-svg"
    >
      <ArrowDefs idPrefix="dep" />

      {/* Healthy State */}
      <rect x="34" y="88" width="192" height="104" rx="18" fill="#ecfdf5" stroke="#10b981" strokeWidth="2" />
      <text x="54" y="118" fill="#047857" fontSize="10" fontWeight="800">STATE 01</text>
      <text x="54" y="142" fill="#111216" fontSize="16" fontWeight="800">Healthy</text>
      <text x="54" y="164" fill="#4b5563" fontSize="10">Runway ≥ 21d · Volatile ≤ 25%</text>
      <text x="54" y="178" fill="#4b5563" fontSize="10">Peg within 50 bps</text>

      {/* Watch State */}
      <rect x="314" y="88" width="192" height="104" rx="18" fill="#fffbeb" stroke="#f59e0b" strokeWidth="2" />
      <text x="334" y="118" fill="#b45309" fontSize="10" fontWeight="800">STATE 02</text>
      <text x="334" y="142" fill="#111216" fontSize="16" fontWeight="800">Watch</text>
      <text x="334" y="164" fill="#4b5563" fontSize="10">Cap breach (&gt;25%) or</text>
      <text x="334" y="178" fill="#4b5563" fontSize="10">1st depeg check ≥ 50 bps</text>

      {/* Critical State */}
      <rect x="594" y="88" width="192" height="104" rx="18" fill="#fef2f2" stroke="#ef4444" strokeWidth="2" />
      <text x="614" y="118" fill="#b91c1c" fontSize="10" fontWeight="800">STATE 03</text>
      <text x="614" y="142" fill="#111216" fontSize="16" fontWeight="800">Critical</text>
      <text x="614" y="164" fill="#4b5563" fontSize="10">Payroll gap ≤ 21d or</text>
      <text x="614" y="178" fill="#4b5563" fontSize="10">2 checks ≥ 200 bps</text>

      {/* Transitions */}
      <path d="M 226 116 L 312 116" stroke="#111216" strokeWidth="1.8" markerEnd="url(#dep-arrow)" />
      <text x="234" y="106" fill="#111216" fontSize="9.2" fontWeight="600">Cap &gt;25% / 1st check</text>

      <path d="M 314 166 L 228 166" stroke="#059669" strokeWidth="1.8" strokeDasharray="4 3" markerEnd="url(#dep-arrow)" />
      <text x="236" y="182" fill="#047857" fontSize="9.2" fontWeight="600">5% hysteresis clear</text>

      <path d="M 506 116 L 592 116" stroke="#b91c1c" strokeWidth="1.8" markerEnd="url(#dep-arrow)" />
      <text x="512" y="106" fill="#b91c1c" fontSize="9.2" fontWeight="600">Gap ≤21d / 2nd check</text>

      <path d="M 594 166 L 508 166" stroke="#5d6df2" strokeWidth="1.8" strokeDasharray="4 3" markerEnd="url(#dep-arrow-peri)" />
      <text x="515" y="182" fill="#4c5ce6" fontSize="9.2" fontWeight="600">Swap restores &gt;21d</text>

      {/* Full recovery arc */}
      <path d="M 690 88 C 650 28, 170 28, 130 86" stroke="#059669" strokeWidth="1.6" strokeDasharray="4 3" markerEnd="url(#dep-arrow)" />
      <text x="330" y="34" fill="#047857" fontSize="9.5" fontWeight="700">
        Full policy cap &amp; stablecoin peg restored
      </text>

      {/* Guardrails strip */}
      <rect x="130" y="234" width="560" height="42" rx="21" fill="#111216" />
      <text x="164" y="259" fill="#ffffff" fontSize="10.2" fontWeight="600">
        2-Observation Depeg Rule   •   5% Hysteresis Margin   •   6h Alert Cooldown   •   24h Push Cap
      </text>
    </svg>
  );
}

export function SwapSequenceDiagram() {
  const lanes = [
    { x: 76, label: 'Signer' },
    { x: 244, label: 'Guard UI' },
    { x: 412, label: 'API Proxy' },
    { x: 580, label: 'Jupiter v1' },
    { x: 744, label: 'Solana RPC' },
  ];

  const steps = [
    { y: 84, from: 76, to: 244, text: '1. Review Fix / Payout', peri: false },
    { y: 120, from: 244, to: 412, text: '2. POST /actions/swap/quote', peri: true },
    { y: 156, from: 412, to: 580, text: '3. Route (≤50 bps slippage)', peri: true },
    { y: 192, from: 412, to: 244, text: '4. Preview Post-Swap Runway', peri: false },
    { y: 228, from: 244, to: 412, text: '5. Build Unsigned Tx (0.05 SOL kept)', peri: true },
    { y: 264, from: 76, to: 744, text: '6. Wallet Signs & Submits On-Chain', peri: false },
    { y: 300, from: 244, to: 412, text: '7. Report Sig & Sync Alert State', peri: true },
  ];

  return (
    <svg
      viewBox="0 0 820 340"
      fill="none"
      role="img"
      aria-label="Corrective swap and guarded payout sequence diagram"
      className="lp-doc-svg"
    >
      <ArrowDefs idPrefix="swap" />

      {lanes.map((lane) => (
        <g key={lane.label}>
          <rect x={lane.x - 58} y="16" width="116" height="34" rx="10" fill="#111216" />
          <text x={lane.x} y="37" textAnchor="middle" fill="#ffffff" fontSize="10.5" fontWeight="700">
            {lane.label}
          </text>
          <line
            x1={lane.x}
            y1="50"
            x2={lane.x}
            y2="324"
            stroke="#d4d8e2"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />
        </g>
      ))}

      {steps.map((s) => (
        <g key={s.text}>
          <line
            x1={s.from}
            y1={s.y}
            x2={s.to}
            y2={s.y}
            stroke={s.peri ? '#5d6df2' : '#111216'}
            strokeWidth="1.8"
            markerEnd={s.peri ? 'url(#swap-arrow-peri)' : 'url(#swap-arrow)'}
          />
          <rect
            x={(s.from + s.to) / 2 - 102}
            y={s.y - 18}
            width="204"
            height="15"
            rx="4"
            fill="#f6f6f7"
          />
          <text
            x={(s.from + s.to) / 2}
            y={s.y - 7}
            textAnchor="middle"
            fill={s.peri ? '#4c5ce6' : '#111216'}
            fontSize="9.4"
            fontWeight="700"
          >
            {s.text}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function BenchmarkDiagram() {
  const groups = [
    {
      label: 'Baseline ($8k USDC + 100 SOL @ $150)',
      total: '$23,000',
      stable: '18.2d',
      market: '52.4d',
      vol: '65.2%',
      stableW: 112,
      marketW: 320,
      volW: 260,
      status: 'Day +17 Shortfall · Critical',
      color: '#ef4444',
    },
    {
      label: 'SOL -30% Shock (SOL @ $105)',
      total: '$18,500',
      stable: '18.2d',
      market: '42.1d',
      vol: '56.8%',
      stableW: 112,
      marketW: 258,
      volW: 226,
      status: 'Stable Runway Unchanged (18.2d)',
      color: '#f59e0b',
    },
    {
      label: 'After $9,250 Corrective Swap',
      total: '$23,000',
      stable: '39.3d',
      market: '52.4d',
      vol: '25.0%',
      stableW: 242,
      marketW: 320,
      volW: 100,
      status: 'Day +31 · 25% Cap Restored',
      color: '#10b981',
    },
  ];

  return (
    <svg
      viewBox="0 0 820 340"
      fill="none"
      role="img"
      aria-label="Reference benchmark scenario comparing baseline, SOL -30% shock, and after $9,250 swap"
      className="lp-doc-svg"
    >
      {/* Legend */}
      <rect x="24" y="16" width="12" height="12" rx="3" fill="#5d6df2" />
      <text x="42" y="26" fill="#111216" fontSize="10.5" fontWeight="700">Stable Runway (days)</text>

      <rect x="190" y="16" width="12" height="12" rx="3" fill="#111216" />
      <text x="208" y="26" fill="#111216" fontSize="10.5" fontWeight="700">Market Runway (days)</text>

      <rect x="364" y="16" width="12" height="12" rx="3" fill="#d97706" />
      <text x="382" y="26" fill="#111216" fontSize="10.5" fontWeight="700">Volatile Share (%)</text>

      {/* 21d Threshold guide */}
      <line x1="258" y1="44" x2="258" y2="320" stroke="#ef4444" strokeWidth="1.2" strokeDasharray="4 4" />
      <text x="264" y="54" fill="#b91c1c" fontSize="9" fontWeight="700">21d Lookahead Threshold</text>

      {groups.map((g, idx) => {
        const y = 68 + idx * 86;
        return (
          <g key={g.label}>
            <rect x="20" y={y} width="780" height="74" rx="12" fill="#ffffff" stroke="#e2e5ed" />
            <text x="36" y={y + 22} fill="#111216" fontSize="11.5" fontWeight="700">
              {g.label}
            </text>
            <text x="36" y={y + 40} fill="#6b7280" fontSize="10">
              Total: {g.total}
            </text>
            <text x="36" y={y + 56} fill={g.color} fontSize="9.8" fontWeight="700">
              {g.status}
            </text>

            {/* Bars */}
            <rect x="290" y={y + 13} width={g.stableW} height="13" rx="6.5" fill="#5d6df2" />
            <text x={298 + g.stableW} y={y + 23} fill="#4c5ce6" fontSize="9.8" fontWeight="700">
              {g.stable}
            </text>

            <rect x="290" y={y + 32} width={g.marketW} height="13" rx="6.5" fill="#111216" />
            <text x={298 + g.marketW} y={y + 42} fill="#111216" fontSize="9.8" fontWeight="700">
              {g.market}
            </text>

            <rect x="290" y={y + 51} width={g.volW} height="13" rx="6.5" fill="#f59e0b" />
            <text x={298 + g.volW} y={y + 61} fill="#b45309" fontSize="9.8" fontWeight="700">
              {g.vol}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
