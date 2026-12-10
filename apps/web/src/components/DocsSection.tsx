'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight, BookOpen, GitBranch, Layers, Shield, Terminal } from 'lucide-react';
import { RunwayLogo } from './BrandLogo.tsx';
import {
  ArchitectureDiagram,
  AuthSequenceDiagram,
  BenchmarkDiagram,
  DepegStateDiagram,
  EnginePipelineDiagram,
  SwapSequenceDiagram,
} from './DocsDiagrams.tsx';

type DocChapterId =
  | 'architecture'
  | 'engine'
  | 'auth'
  | 'depeg'
  | 'swap'
  | 'benchmark'
  | 'reference';

interface DocChapter {
  id: DocChapterId;
  num: string;
  title: string;
  kicker: string;
  summary: string;
  specs: Array<{ label: string; value: string }>;
  notes: string[];
}

const CHAPTERS: DocChapter[] = [
  {
    id: 'architecture',
    num: '01',
    title: 'System Architecture',
    kicker: 'CLIENT · API PROXY · ECOSYSTEM',
    summary:
      'All CoinGecko Analyst credentials stay strictly behind the Node.js proxy (apps/api). Both the backend alert scheduler and Next.js frontend share one pure deterministic TypeScript core (@runway/engine).',
    specs: [
      { label: 'Frontend', value: 'Next.js 14 App Router (:5173)' },
      { label: 'API & Proxy', value: 'Node.js HTTP + SQLite (:8080)' },
      { label: 'Shared Core', value: 'packages/engine (@runway/engine)' },
      { label: 'Notifications', value: 'Pure Node ES256 / RFC 8291 Push' },
    ],
    notes: [
      'CoinGecko Pro headers (x-cg-pro-api-key) never leave the backend process.',
      'When COINGECKO_API_KEY is unset, the proxy falls back cleanly to Solana RPC balances.',
      'Service Worker (public/sw.js) receives encrypted VAPID push payloads for critical payroll alerts.',
    ],
  },
  {
    id: 'engine',
    num: '02',
    title: 'Deterministic Engine Pipeline',
    kicker: 'VALUATION · DETECTION · PROJECTION',
    summary:
      'Every valuation, recurring transfer cluster, 90-day daily projection, stress shock, and swap sizing calculation runs deterministically inside packages/engine/src.',
    specs: [
      { label: 'Month Constant', value: '30.4375 days (365.25 / 12)' },
      { label: 'Scan Window', value: '120 days of Solana transfers' },
      { label: 'Cadence Rule', value: '≥ 3 transfers, CV ≤ 0.25' },
      { label: 'Inflow Haircut', value: '0.7× confirmed recurring revenue' },
    ],
    notes: [
      'valuation.ts isolates allowlisted stablecoins (USDC / USDT at live spot price) from volatile holdings and flags null valueUsd tokens as priceUnavailable.',
      'detection.ts groups same-day multi-payee disbursements automatically as Payroll.',
      'cashflow.ts projects daily inflows and outflows 90 days ahead to pinpoint the exact first underfunded date.',
    ],
  },
  {
    id: 'auth',
    num: '03',
    title: 'Zero-Custody Auth Flow',
    kicker: 'SIWS ED25519 · WATCH · SAMPLE',
    summary:
      'Runway never requests seed phrases or custodial signing keys. Teams authenticate via Sign-In With Solana (SIWS), inspect any public vault read-only in Watch Mode, or explore offline.',
    specs: [
      { label: 'Owner Auth', value: 'Domain-bound SIWS Ed25519' },
      { label: 'Watch Mode', value: 'Read-only JWT (actions blocked)' },
      { label: 'Sample Mode', value: 'Offline @runway/engine sandbox' },
      { label: 'Address Check', value: '32-byte Base58 validation' },
    ],
    notes: [
      'POST /api/v1/auth/nonce issues a single-use domain-bound challenge with strict expiry.',
      'POST /api/v1/auth/verify validates the detached Ed25519 signature and consumes the nonce before minting an Owner JWT.',
      'Watch-only tokens work on all read endpoints and strictly reject swap or payment mutation routes.',
    ],
  },
  {
    id: 'depeg',
    num: '04',
    title: 'Depeg & Alert State Machine',
    kicker: 'HYSTERESIS · COOLDOWN · GUARDRAILS',
    summary:
      'Transient price flickers are suppressed using a two-observation depeg rule, a 5% recovery hysteresis margin, a 6-hour alert cooldown, and a 24-hour VAPID Web Push reminder cap.',
    specs: [
      { label: 'Depeg Watch', value: '1st check ≥ 50 bps deviation' },
      { label: 'Depeg Critical', value: '2 consecutive checks ≥ 200 bps' },
      { label: 'Lookahead', value: '21-day early payroll warning' },
      { label: 'Volatile Cap', value: '25% default treasury limit' },
    ],
    notes: [
      'Healthy → Watch triggers when volatile exposure exceeds 25% or a single check detects ≥ 50 bps peg drift.',
      'Watch → Critical triggers on an un-funded payroll gap within 21 days or two consecutive checks ≥ 200 bps.',
      'Clearing back to Healthy requires restoring the buffer with a 5% hysteresis margin to prevent alert flapping.',
    ],
  },
  {
    id: 'swap',
    num: '05',
    title: 'Corrective Swap & Payouts',
    kicker: 'JUPITER V1 · RPC SIMULATION · SIGNER',
    summary:
      'Corrective volatile-to-USDC swaps and guarded payouts are sized by sizing.ts and simulated before wallet signing, enforcing fee reserves and strict slippage limits.',
    specs: [
      { label: 'Max Slippage', value: '50 bps (maxSwapSlippageBps)' },
      { label: 'Fee Reserve', value: '0.05 SOL preserved (feeReserveSol)' },
      { label: 'Router', value: 'Jupiter v1 (lite-api.jup.ag)' },
      { label: 'Signing', value: 'Browser wallet approval required' },
    ],
    notes: [
      'POST /api/v1/actions/swap/quote previews post-swap Stable Runway and projected alert downgrade before building a transaction.',
      'POST /api/v1/actions/swap/build returns an unsigned serialized transaction; the backend never holds signing keys.',
      'Once submitted on Solana Mainnet, reporting the signature re-runs alert evaluation and clears resolved notifications.',
    ],
  },
  {
    id: 'benchmark',
    num: '06',
    title: '§6.9 Reference Benchmark',
    kicker: 'GOLDEN TEST · STRESS ISOLATION',
    summary:
      'Deterministic math across @runway/engine and the browser sample workspace validates against the §6.9 golden scenario ($8,000 USDC + 100 SOL @ $150, $13,370.54/mo burn).',
    specs: [
      { label: 'Baseline Total', value: '$23,000.00 (65.2% volatile)' },
      { label: 'Baseline Stable', value: '18.2 days (Day +17 shortfall)' },
      { label: 'SOL -30% Shock', value: '$18,500 total · 18.2d stable' },
      { label: 'After $9,250 Swap', value: '39.3d stable · 25.0% volatile' },
    ],
    notes: [
      'When SOL drops 30% ($150 → $105), Market Runway falls from 52.4d to 42.1d while Stable Runway stays strictly 18.2d.',
      'Executing the $9,250 corrective SOL → USDC swap clears the Day +17 shortfall (moves to Day +31) and restores the 25% exposure cap.',
    ],
  },
  {
    id: 'reference',
    num: '07',
    title: 'Routes & API Reference',
    kicker: 'APP PAGES · REST ENDPOINTS',
    summary:
      'Complete map of Next.js App Router pages and backend REST endpoints across authentication, CoinGecko proxy valuation, detection, stress replay, alerts, and guarded actions.',
    specs: [
      { label: 'App Routes', value: '7 screens (/ through /docs)' },
      { label: 'REST Endpoints', value: '13 endpoint groups (/api/v1)' },
      { label: 'Auth Header', value: 'Authorization: Bearer <jwt>' },
      { label: 'Data Deletion', value: 'DELETE /api/v1/account' },
    ],
    notes: [
      'Every endpoint returns structured JSON error payloads and enforces CORS + rate limits in apps/api/src/app.ts.',
    ],
  },
];

const APP_ROUTES = [
  { route: '/', screen: 'LandingView.tsx', desc: 'Overview, scroll-synced feature walkthrough, FAQ & docs' },
  { route: '/app', screen: 'ConnectView.tsx', desc: 'Wallet Standard SIWS, Watch-Only address, & §6.9 sample' },
  { route: '/overview', screen: 'HomeView.tsx', desc: 'Dual runway gauges, 90d cash-flow chart, & CSV export' },
  { route: '/obligations', screen: 'ObligationsView.tsx', desc: '120d recurring burn queue, confirmation toggles & Solscan' },
  { route: '/stress', screen: 'StressView.tsx', desc: 'Custom SOL shocks (-30%/-50%) & 7d/30d/90d historical replay' },
  { route: '/guard', screen: 'GuardView.tsx', desc: 'Depeg alerts, 21d payroll breaches, swap sizing & Web Push' },
  { route: '/docs', screen: 'DocsSection.tsx', desc: 'Full technical documentation & architectural diagrams' },
];

const API_ENDPOINTS = [
  { endpoint: '/health', method: 'GET', purpose: 'Service liveness & timestamp' },
  { endpoint: '/api/v1/sample', method: 'GET', purpose: '§6.9 deterministic reference snapshot' },
  { endpoint: '/api/v1/auth/{nonce,verify,watch}', method: 'POST', purpose: 'SIWS nonce challenge, verify & watch JWT' },
  { endpoint: '/api/v1/treasury/runway', method: 'GET', purpose: 'Stable/Market/Net runway & 90d daily projection' },
  { endpoint: '/api/v1/treasury/{stress-test,stress/replay}', method: 'POST / GET', purpose: 'Token shock & CoinGecko crash replay' },
  { endpoint: '/api/v1/detect/refresh', method: 'POST', purpose: '120-day SPL transfer scan & payroll clustering' },
  { endpoint: '/api/v1/{obligations,revenues}', method: 'GET / POST', purpose: 'Confirm recurring burn & 0.7× inflows' },
  { endpoint: '/api/v1/{alerts,policy}', method: 'GET / PUT', purpose: 'Active alerts, hysteresis state & cap rules' },
  { endpoint: '/api/v1/subscriptions/{push,webhook}', method: 'GET / POST / PUT', purpose: 'VAPID Web Push & webhook configuration' },
  { endpoint: '/api/v1/actions/swap/{quote,build}', method: 'POST', purpose: 'Jupiter quote sizing & unsigned tx build' },
  { endpoint: '/api/v1/payments', method: 'POST', purpose: 'Guarded payroll disbursement validation' },
  { endpoint: '/api/v1/account', method: 'DELETE', purpose: 'Delete persisted workspace account data' },
];

function renderDiagram(id: DocChapterId) {
  switch (id) {
    case 'architecture':
      return <ArchitectureDiagram />;
    case 'engine':
      return <EnginePipelineDiagram />;
    case 'auth':
      return <AuthSequenceDiagram />;
    case 'depeg':
      return <DepegStateDiagram />;
    case 'swap':
      return <SwapSequenceDiagram />;
    case 'benchmark':
      return <BenchmarkDiagram />;
    case 'reference':
      return null;
  }
}

export function DocsSection({
  mode = 'embedded',
  onEnterApp,
  onStartSample,
}: {
  mode?: 'embedded' | 'page';
  onEnterApp?: () => void;
  onStartSample?: () => void;
}) {
  const [activeChapter, setActiveChapter] = useState<DocChapterId>('architecture');
  const [showAllDiagrams, setShowAllDiagrams] = useState(mode === 'page');

  const current = CHAPTERS.find((c) => c.id === activeChapter) ?? CHAPTERS[0]!;

  return (
    <section id="docs" className={`lp-docs-section ${mode === 'page' ? 'lp-docs-section--page' : ''}`}>
      {mode === 'page' && (
        <header className="lp-header lp-header--left-brand">
          <Link href="/" className="lp-brand-link" style={{ textDecoration: 'none' }}>
            <RunwayLogo size={30} variant="dark" />
            <span>Runway</span>
          </Link>
          <div className="lp-header-actions">
            <Link href="/" className="lp-header-link" style={{ textDecoration: 'none' }}>
              <ArrowLeft size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              Landing
            </Link>
            <Link href="/app" className="lp-header-link lp-header-link--bold" style={{ textDecoration: 'none' }}>
              Launch App
            </Link>
          </div>
        </header>
      )}

      <div className="lp-container">
        {/* Section Header */}
        <div className="lp-docs-head">
          <div>
            <span className="lp-feature-kicker">
              <BookOpen size={12} style={{ verticalAlign: '-1px', marginRight: 6 }} />
              TECHNICAL DOCUMENTATION &amp; ARCHITECTURE
            </span>
            <h2 className="lp-docs-title">
              Inside Runway&apos;s Engine, Security &amp; Diagrams
            </h2>
            <p className="lp-docs-lead">
              Explore how Runway isolates USDC solvency from SOL volatility, verifies non-custodial
              SIWS sessions, suppresses false depeg alarms, and builds simulated Jupiter rebalances.
            </p>
          </div>

          <div className="lp-docs-head-actions">
            <button
              type="button"
              className={`lp-docs-mode-btn ${showAllDiagrams ? 'is-active' : ''}`}
              onClick={() => setShowAllDiagrams((v) => !v)}
            >
              <Layers size={14} />
              {showAllDiagrams ? 'Tabbed View' : 'Show All 6 Diagrams'}
            </button>

            {mode === 'embedded' && (
              <Link href="/docs" className="lp-dark-btn lp-docs-full-link">
                Open Full Docs <ArrowUpRight size={14} />
              </Link>
            )}
          </div>
        </div>

        {/* Either Stacked All-Diagrams View or Interactive Chapter Tabs */}
        {showAllDiagrams ? (
          <div className="lp-docs-stack">
            {CHAPTERS.map((ch) => {
              const diagram = renderDiagram(ch.id);
              return (
                <article key={ch.id} className="lp-doc-card lp-doc-card--full">
                  <div className="lp-doc-card-head">
                    <div>
                      <span className="lp-doc-num">{ch.num} · {ch.kicker}</span>
                      <h3 className="lp-doc-h3">{ch.title}</h3>
                    </div>
                  </div>
                  <p className="lp-doc-summary">{ch.summary}</p>

                  {diagram && <div className="lp-doc-diagram-frame">{diagram}</div>}

                  <div className="lp-doc-specs">
                    {ch.specs.map((s) => (
                      <div key={s.label} className="lp-doc-spec-pill">
                        <span>{s.label}</span>
                        <strong>{s.value}</strong>
                      </div>
                    ))}
                  </div>

                  {ch.id === 'reference' ? (
                    <ReferenceTables />
                  ) : (
                    <ul className="lp-doc-notes">
                      {ch.notes.map((n) => (
                        <li key={n}>{n}</li>
                      ))}
                    </ul>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="lp-docs-layout">
            {/* Left Chapter Sidebar */}
            <aside className="lp-docs-nav" aria-label="Documentation chapters">
              {CHAPTERS.map((ch) => {
                const isActive = ch.id === activeChapter;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    className={`lp-docs-tab ${isActive ? 'is-active' : ''}`}
                    onClick={() => setActiveChapter(ch.id)}
                  >
                    <span className="lp-docs-tab-num">{ch.num}</span>
                    <span className="lp-docs-tab-text">
                      <strong>{ch.title}</strong>
                      <small>{ch.kicker}</small>
                    </span>
                  </button>
                );
              })}

              {(onStartSample || onEnterApp) && (
                <div className="lp-docs-side-cta">
                  <div className="lp-docs-side-title">
                    <Shield size={14} /> Try it interactively
                  </div>
                  <p>Inspect the §6.9 benchmark offline or connect a Solana wallet.</p>
                  <div className="lp-docs-side-btns">
                    {onStartSample && (
                      <button type="button" className="lp-dark-btn" style={{ marginTop: 0, width: '100%' }} onClick={onStartSample}>
                        Launch Sample
                      </button>
                    )}
                    {onEnterApp && (
                      <button type="button" className="lp-docs-ghost-btn" onClick={onEnterApp}>
                        Connect Wallet
                      </button>
                    )}
                  </div>
                </div>
              )}
            </aside>

            {/* Right Active Chapter Panel */}
            <article className="lp-doc-card">
              <div className="lp-doc-card-head">
                <div>
                  <span className="lp-doc-num">{current.num} · {current.kicker}</span>
                  <h3 className="lp-doc-h3">{current.title}</h3>
                </div>
                <span className="lp-doc-badge">
                  <GitBranch size={13} /> @runway/engine
                </span>
              </div>

              <p className="lp-doc-summary">{current.summary}</p>

              {renderDiagram(current.id) && (
                <div className="lp-doc-diagram-frame">{renderDiagram(current.id)}</div>
              )}

              <div className="lp-doc-specs">
                {current.specs.map((s) => (
                  <div key={s.label} className="lp-doc-spec-pill">
                    <span>{s.label}</span>
                    <strong>{s.value}</strong>
                  </div>
                ))}
              </div>

              {current.id === 'reference' ? (
                <ReferenceTables />
              ) : (
                <ul className="lp-doc-notes">
                  {current.notes.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
              )}
            </article>
          </div>
        )}
      </div>
    </section>
  );
}

function ReferenceTables() {
  return (
    <div className="lp-doc-tables">
      <div className="lp-doc-table-wrap">
        <div className="lp-doc-table-title">
          <Terminal size={13} /> Next.js Frontend Routes
        </div>
        <table className="lp-doc-table">
          <thead>
            <tr>
              <th>Route</th>
              <th>View</th>
              <th>Purpose</th>
            </tr>
          </thead>
          <tbody>
            {APP_ROUTES.map((r) => (
              <tr key={r.route}>
                <td className="mono">{r.route}</td>
                <td className="mono">{r.screen}</td>
                <td>{r.desc}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="lp-doc-table-wrap">
        <div className="lp-doc-table-title">
          <Terminal size={13} /> Backend REST Endpoints (apps/api)
        </div>
        <table className="lp-doc-table">
          <thead>
            <tr>
              <th>Endpoint</th>
              <th>Methods</th>
              <th>Description</th>
            </tr>
          </thead>
          <tbody>
            {API_ENDPOINTS.map((e) => (
              <tr key={e.endpoint}>
                <td className="mono">{e.endpoint}</td>
                <td className="mono">{e.method}</td>
                <td>{e.purpose}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
