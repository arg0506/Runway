/*
 * DocumentationSection.tsx
 * Runway Treasury — Clean, readable documentation section for the web app.
 * Collapsible sections with structured content.
 */

import React, { useState } from 'react';
import './DocumentationSection.css';

interface DocItem {
  id: string;
  title: string;
  level?: 1 | 2 | 3;
  titleText: string;
  text?: string;
  children?: DocItem[];
  expanded?: boolean;
}

const docs: DocItem[] = [
  {
    id: '1',
    title: '1',
    titleText: 'The Problem & Product Thesis',
    level: 1,
    text: `Standard crypto portfolio trackers merge stablecoins (USDC, USDT) and volatile tokens (SOL, ecosystem assets) into a single USD total. A multisig showing $23,000 can look healthy on paper while holding only $8,000 in spendable stablecoins—creating an invisible payroll failure 17 days later if SOL drops 30%.

Runway Treasury solves this by separating Stable Runway from Market Runway. It measures how many days liquid stablecoins cover recurring payroll versus total market reserves, using a fixed constant DAYS_PER_MONTH = 365.25 / 12 (30.4375).`,
  },
  {
    id: '2',
    title: '2',
    titleText: 'Key Features',
    level: 1,
    children: [
      {
        id: '2-a',
        title: '3',
        titleText: 'Stable vs Market Runway',
        text: `Stable Runway = days of liquid USDC/USDT cover payroll. Market Runway = total reserves including SOL/volatiles. The gap between them is the risk.`},
      {
        id: '2-b',
        title: '4',
        titleText: 'Recurring Transaction Detection',
        text: `Scans 120 days of Solana SPL transfers, clusters repeating cadence (CV <= 0.25), and identifies multi-payee same-day runs as Payroll.`},
      {
        id: '2-c',
        title: '5',
        titleText: 'Underfunded Date Projection',
        text: `Projects daily inflows and obligations forward 90 days and flags payroll breaches within a 21-day lookahead policy window.`},
      {
        id: '2-d',
        title: '6',
        titleText: 'Corrective Swap Sizing',
        text: `Computes the exact volatile-to-USDC swap required to clear deficits, routed through Jupiter v6 under 50 bps slippage caps, preserving a 0.05 SOL fee reserve.`},
    ],
  },
  {
    id: '3',
    title: '7',
    titleText: 'Authentication & Access Flow',
    text: `Runway never asks for seed phrases or custodial signing keys. Three access modes:

- Owner Mode (SIWS ed25519): Connect wallet, sign cryptographic nonce → full read + swap/pay actions.
- Watch-Only Mode: Paste any Solana/Squads address → read-only JWT. Actions strictly blocked (403).
- Interactive Demo Mode: Launch the §6.9 Sample → explore deterministic math offline without wallet connection.`},
  {
    id: '4',
    title: '8',
    titleText: 'Authentication Methods',
    children: [
      {
        id: '4-a',
        title: '9',
        titleText: 'Sign-In With Solana (SIWS)',
        text: `Ed25519 detached signatures against domain-bound nonces. Strict expiry and replay protection.`},
      {
        id: '4-b',
        title: '10',
        titleText: 'Watch-Only Mode',
        text: `Any public Solana address can get a read-only token. Stored obligations/revenues/policy are hidden—live on-chain snapshot only.`},
      {
        id: '4-c',
        title: '11',
        titleText: 'Interactive Demo',
        text: `Runs computeSampleState() via @runway/engine offline. No wallet needed. Validates against the §6.9 golden scenario.`},
    ],
  },
  {
    id: '5',
    title: '12',
    titleText: 'How CoinGecko API Is Used',
    text: `All CoinGecko requests route server-side through apps/api/src/coingecko.ts using x-cg-pro-api-key from .env (never bundled into the web app).

Purpose | Endpoint | Usage
--- | --- | ---
Wallet Holdings & Spot Prices | /onchain/wallets/{address}/balances?networks=solana | Normalizes SOL and top 50 SPL tokens; treats null valueUsd as priceUnavailable
Observed Stablecoin Peg | /onchain/wallets/{address}/balances & /simple/price | Values USDC/USDT at live market price, driving 2-observation depeg detection (50 bps warning / 200 bps critical)
120-Day Burn Discovery | /onchain/networks/solana/wallets/{address}/transfers | Feeds the recurring outflow/inflow clustering engine to detect payroll schedules and contributor invoices
Historical Crash Replay | /coins/{id}/market_chart/range & /market_chart | Computes actual worst peak-to-trough 7d, 30d, and 90d drawdowns (stress.ts) to replay historical crypto crashes against current reserves`},
  {
    id: '6',
    title: '13',
    titleText: 'How Solana Is Used',
    text: `1. On-Chain Treasury & Vault Reading (apps/api/src/solana.ts): Reads SPL token balances, mint metadata (EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v USDC, Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB USDT, wrapped/native SOL), and validates 32-byte Base58 Solana addresses including addresses with leading 1s.
2. Wallet Standard SIWS Auth (apps/api/src/crypto.ts): Verifies ed25519 detached signatures against domain-bound nonces with strict expiry and replay protection.
3. Jupiter Rebalance Swaps (apps/api/src/jupiter.ts): Builds deficit-sized SOL/volatile -> USDC swap transactions via lite-api.jup.ag/swap/v1 while enforcing maxSwapSlippageBps = 50 and feeReserveSol = 0.05.
4. Solana Pay Disbursements (SolanaPayDrawer.tsx): Generates guarded Solana Pay transfer requests paired with spendable_now payroll checks.`},
  {
    id: '7',
    title: '14',
    titleText: 'Alert & 2-Observation Depeg State Machine',
    text: `False-positive flickers are suppressed using a 2-observation depeg rule, 5% recovery hysteresis, a 6-hour alert cooldown, and a 24-hour VAPID Web Push reminder cap (packages/engine/src/constants.ts, apps/api/src/scheduler.ts).

State transitions:
- Healthy → Watch: Volatile share above 25% or 1st depeg check >= 50 bps
- Watch → Critical: Payroll gap within 21d or 2 consecutive depeg checks >= 200 bps
- Watch → Healthy: Deficit cleared with 5% hysteresis margin
- Critical → Watch: Corrective swap restores runway above 21d
- Critical → Healthy: Full policy cap and peg restored`},
  {
    id: '8',
    title: '15',
    titleText: 'Corrective Swap & Guarded Payout Sequence',
    text: `Swaps and payouts are simulated before wallet signing, enforcing fee reserves (0.05 SOL) and slippage bounds (50 bps max). Confirmed actions trigger immediate alert re-evaluation and push state synchronization.

Sequence: UI opens action → API requests Jupiter quote → UI previews post-swap state → signer confirms → UI builds unsigned transaction → wallet broadcasts → API notifies completion → scheduler re-runs alert check & clears resolved alert`},
  {
    id: '9',
    title: '16',
    titleText: '§6.9 Golden Example',
    text: `The deterministic math across @runway/engine and the interactive demo workspace (computeSampleState) validates against the §6.9 golden scenario (packages/engine/test/golden.test.ts).

| Metric | Baseline ($8k USDC + 100 SOL @ $150) | SOL -30% Shock (SOL @ $105) | After $9,250 Corrective Swap |
| :--- | :--- | :--- | :--- |
| Total Treasury | $23,000.00 | $18,500.00 | $23,000.00 (before fees) |
| Stable Runway (30.4375d/mo) | 18.2 days (0.60 mo) | 18.2 days (unchanged) | 39.3 days (1.29 mo) |
| Market Runway | 52.4 days (1.72 mo) | 42.1 days (1.38 mo) | 52.4 days (1.72 mo) |
| Volatile Exposure | 65.2% (over 25% cap) | 56.8% (over 25% cap) | 25.0% (cap restored) |
| First Underfunded Day | Day +17 (-$4,500) | Day +17 (-$4,500) | Day +31 (cleared from 21d) |
| Guard Status | Action needed (Critical) | Action needed (Critical) | Watch`},
  {
    id: '10',
    title: '17',
    titleText: 'System Architecture',
    text: `The codebase is a monorepo with three packages:

- packages/engine (Pure deterministic TypeScript core): valuation, detection, cashflow, stress, sizing, report, sample — 20 unit/property/golden tests
- apps/api (Node.js API + SQLite proxy): CoinGecko proxy, SIWS auth, Jupiter orchestration, Web Push scheduler, Solana RPC fallback — 11 integration/auth/push tests
- apps/web (Next.js 14 App Router UI, output: 'export'): Landing page, docs, connect flow, obligations, stress lab, guard drawer — Lighthouse: 98 Performance / 100 Accessibility / 100 Best Practices / 100 SEO

All CoinGecko keys stay strictly behind the backend proxy. The frontend and backend share one pure deterministic TypeScript core (@runway/engine).`,
  },
  {
    id: '11',
    title: '18',
    titleText: 'Local Setup & Verification',
    text: `Prerequisites:
- Node.js >= 20 and npm
- CoinGecko Analyst API key (optional for Watch/Sample fallback; required for live CoinGecko Pro endpoints)

1. Install & Configure Environment:
npm install
cp .env.example .env
Populate COINGECKO_API_KEY, JWT_SECRET, and (optionally) VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY in .env (gitignored). Frontend variables use the NEXT_PUBLIC_* prefix and never include secret keys.

2. Run Development Servers:
- Terminal 1 — Backend API & Proxy (:8080): npm run dev:api
- Terminal 2 — Next.js App (:5173): npm run dev:web

3. Run Full Build, Tests, E2E & Release Gate:
npm run release-gate
npm run release-gate runs cleanly end-to-end:
- npm run build (tsc --noEmit && next build, static export of 9 pages into apps/web/dist)
- npm test (20 engine tests + 14 API tests + 1 web test — 35/35 passing)
- npm run e2e (11-stage live HTTP E2E + built PWA artifact verification)
- node scripts/release-gate.mjs (verifies zero leaked CG-* keys or x-cg-pro-api-key headers in client JS, verifies "Data by CoinGecko" and "computed by Runway Treasury" strings, and validates .env.example placeholders)`},
  {
    id: '11',
    title: '19',
    titleText: 'Release Gate',
    text: `Run node scripts/release-gate.mjs before any commit/deploy. It runs these checks:

- Client bundle clean: Zero CG-* keys or x-cg-pro-api-key headers in built JS
- Repo source clean: No accidental live keys in source files
- Attribution verified: "Data by CoinGecko" string present in bundle
- Disclaimer verified: "computed by Runway Treasury" string present
- .env.example placeholders: COINGECKO_API_KEY=replace-with-your-key present

Result: PASSED (if all checks pass) or FAILED with detailed violations.`,
  },
];

export default function DocumentationSection() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  const toggleTheme = () => setTheme(theme === 'light' ? 'dark' : 'light');

  const renderDocs = (items: DocItem[], level: number = 1): React.ReactNode => {
    return (
      <div className="docs-container">
        {items.map((item) => (
          <div key={item.id} className="doc-section">
            <div
              className="doc-header"
              onClick={() => setExpanded(!expanded)}
              style={{ cursor: 'pointer', userSelect: 'none' }}
            >
              <span className="doc-icon">
                {item.children ? '▼' : '▶'}
              </span>
              <h3 
                className="doc-title"
                style={{ 
                  marginLeft: `${level * 20}px`, 
                  fontWeight: 500,
                  ...(item.level === 1 && 'font-2xl md:font-3xl lg:font-4xl border-b pb-2'),
                  ...(item.level === 2 && 'font-md text-lg'),
                  ...(item.level === 3 && 'font-sm text-base')
                }}
              >
                {item.titleText}
              </h3>
            </div>

            {expanded && item.children ? (
              <div className="doc-content">
                <p className="doc-text">{item.text}</p>
                {item.children && (
                  <div className="sub-sections">
                    {renderDocs(item.children, level + 1)}
                  </div>
                )}
              </div>
            ) : (
              <p className="doc-preview">
                {item.text?.substring(0, 150)}...
              </p>
            )}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="docs-page">
      <header className="docs-header">
        <div className="header-left">
          <h1 className="site-title">Runway Treasury Documentation</h1>
          <p className="site-subtitle">Non-custodial on-chain payroll intelligence & runway guard</p>
        </div>
        <div className="header-right">
          <button 
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          >
            {theme === 'light' ? '🌞' : '🌙'}
          </button>
        </div>
      </header>

      <main className="docs-main">
        <section className="docs-toolbar">
          <button className="btn-search" aria-label="Search documentation">🔍</button>
          <button className="btn-print" aria-label="Print this page">🖨️</button>
        </section>

        <div className="docs-content">
          {renderDocs(docs)}
        </div>
      </main>

      <footer className="docs-footer">
        <p>
          Generated from source code. <a href="https://www.coingecko.com" target="_blank" rel="noopener">Data by CoinGecko</a>. 
          <span>Computed by Runway Treasury (proprietary formulas).</span>
        </p>
        <p>© {new Date().getFullYear()} Runway Treasury. MIT License.</p>
      </footer>
    </div>
  );
}

export { docs };