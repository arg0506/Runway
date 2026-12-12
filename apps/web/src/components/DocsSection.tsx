'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Cpu,
  GitBranch,
  KeyRound,
  Lock,
  Search,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Terminal,
  Zap,
} from 'lucide-react';
import {
  analyzeTreasury,
  computeSwapSizing,
  DAYS_PER_MONTH,
  DEFAULT_POLICY,
  USDC_MINT,
  WRAPPED_SOL_MINT,
  type Obligation,
} from '@runway/engine';
import { CoinGeckoAttribution, RunwayLogo } from './BrandLogo.tsx';
import {
  ArchitectureDiagram,
  AuthSequenceDiagram,
  BenchmarkDiagram,
  DepegStateDiagram,
  EnginePipelineDiagram,
  SwapSequenceDiagram,
} from './DocsDiagrams.tsx';

type DocGroup = 'Start Here' | 'How It Works' | 'Integrations & Security' | 'Reference & Setup';

interface DocNavItem {
  id: string;
  num: string;
  title: string;
  kicker: string;
  group: DocGroup;
  keywords: string;
}

const NAV_ITEMS: DocNavItem[] = [
  {
    id: 'problem',
    num: '01',
    title: 'Problem & Thesis',
    kicker: 'STABLE VS MARKET',
    group: 'Start Here',
    keywords: 'problem thesis usdc sol payroll 23000 8000 18.2 30.4375',
  },
  {
    id: 'playground',
    num: '02',
    title: 'Live Runway Calculator',
    kicker: '§6.9 BENCHMARK',
    group: 'Start Here',
    keywords: 'playground calculator 6.9 golden example 9250 shock -30% interactive',
  },
  {
    id: 'features',
    num: '03',
    title: 'Core Capabilities',
    kicker: 'FEATURES OVERVIEW',
    group: 'Start Here',
    keywords: 'features detection cashflow stress replay swap sizing solana pay',
  },
  {
    id: 'architecture',
    num: '04',
    title: 'System Architecture',
    kicker: 'MONOREPO & PROXY',
    group: 'How It Works',
    keywords: 'architecture client api proxy sqlite engine packages web scripts',
  },
  {
    id: 'engine',
    num: '05',
    title: 'Engine Pipeline & Math',
    kicker: 'VALUATION · CASHFLOW',
    group: 'How It Works',
    keywords: 'engine pipeline valuation detection cashflow 30.4375 cv 0.25 haircut 0.7',
  },
  {
    id: 'auth',
    num: '06',
    title: 'Zero-Custody Access',
    kicker: 'SIWS · WATCH · SAMPLE',
    group: 'How It Works',
    keywords: 'auth siws ed25519 nonce watch only sample mode 403',
  },
  {
    id: 'depeg',
    num: '07',
    title: 'Depeg & Alert Rules',
    kicker: 'HYSTERESIS · PUSH',
    group: 'How It Works',
    keywords: 'depeg alert state machine 2 observation 50 bps 200 bps hysteresis 5% cooldown 6h 24h',
  },
  {
    id: 'swap',
    num: '08',
    title: 'Swaps & Payout Guards',
    kicker: 'JUPITER · SQUADS',
    group: 'How It Works',
    keywords: 'swap jupiter payout spendable_now 0.05 sol slippage 50 bps simulation squads multisig',
  },
  {
    id: 'coingecko',
    num: '09',
    title: 'How CoinGecko Is Used',
    kicker: 'PRICES · TRANSFERS',
    group: 'Integrations & Security',
    keywords: 'coingecko balances transfers market_chart simple price fallback rpc',
  },
  {
    id: 'solana',
    num: '10',
    title: 'How Solana Is Used',
    kicker: 'SPL · SIWS · SOLANA PAY',
    group: 'Integrations & Security',
    keywords: 'solana spl usdc usdt mint base58 ed25519 jupiter solana pay',
  },
  {
    id: 'security',
    num: '11',
    title: 'Security Audit Fixes',
    kicker: 'F1–F8 REMEDIATION',
    group: 'Integrations & Security',
    keywords: 'security audit f1 f2 f3 f4 f5 f6 f7 f8 ssrf hmac jwt body cap',
  },
  {
    id: 'reference',
    num: '12',
    title: 'Routes & API Reference',
    kicker: 'PAGES · ENDPOINTS',
    group: 'Reference & Setup',
    keywords: 'routes endpoints api rest get post put delete /overview /guard /stress',
  },
  {
    id: 'setup',
    num: '13',
    title: 'Setup & Release Gate',
    kicker: 'CLI · TESTS · CHECKS',
    group: 'Reference & Setup',
    keywords: 'setup install env dev test e2e release-gate attribution disclaimer',
  },
];

const APP_ROUTES = [
  { route: '/', screen: 'LandingView.tsx', desc: 'Product hero, token cloud, stat walkthrough, FAQ, and CoinGecko attribution footer' },
  { route: '/docs', screen: 'DocsSection.tsx', desc: 'Guided documentation portal, live §6.9 math playground, diagrams, and API reference' },
  { route: '/app', screen: 'ConnectView.tsx', desc: 'Wallet Standard SIWS sign-in, Watch-Only presets & input, and Sample launch' },
  { route: '/overview', screen: 'HomeView.tsx', desc: 'Dual runway cards, 90d cashflow chart, SPL holdings with pool depth warnings, brief & CSV' },
  { route: '/obligations', screen: 'ObligationsView.tsx', desc: '120d auto-detected payroll & burn queue, confirmation toggles, revenue streams, and Solscan links' },
  { route: '/stress', screen: 'StressView.tsx', desc: 'SOL crash shocks (−30%/−50%), What-If rebalance preview, and 365d CoinGecko replay' },
  { route: '/guard', screen: 'GuardView.tsx', desc: 'Depeg & 21d payroll alerts, Jupiter swap sizing + Squads export, Solana Pay URI, and Web Push' },
];

const API_ENDPOINTS = [
  { endpoint: '/health · /api/{,v1/}health', method: 'GET / HEAD', auth: 'Public', purpose: 'Service liveness & timestamp' },
  { endpoint: '/api/v1/sample', method: 'GET', auth: 'Public', purpose: '§6.9 deterministic reference treasury snapshot' },
  { endpoint: '/api/v1/auth/{nonce,verify,watch}', method: 'POST', auth: 'Public', purpose: 'SIWS nonce challenge, Ed25519 verify & watch-only JWT' },
  { endpoint: '/api/v1/subscriptions/push/vapid-key', method: 'GET', auth: 'Public', purpose: 'Public VAPID key for Web Push subscription registration' },
  { endpoint: '/api/v1/wallet/overview', method: 'GET', auth: 'Watch / Owner', purpose: 'Proxied CoinGecko balances, pool liquidity & freshness metadata' },
  { endpoint: '/api/v1/treasury/runway', method: 'GET', auth: 'Watch / Owner', purpose: 'Stable/Market/Net runway & 90-day daily projection' },
  { endpoint: '/api/v1/treasury/{stress-test,stress/replay}', method: 'POST / GET', auth: 'Watch / Owner', purpose: 'Custom drawdown shocks & 365d CoinGecko crash replay' },
  { endpoint: '/api/v1/detect/refresh', method: 'POST', auth: 'Owner', purpose: '120-day SPL transfer scan & recurring payroll/revenue clustering' },
  { endpoint: '/api/v1/obligations{,/:id,:id/confirm,:id/ignore}', method: 'GET / POST / PUT / DELETE', auth: 'Owner', purpose: 'Read obligations & revenues; create/confirm/ignore/edit recurring burn' },
  { endpoint: '/api/v1/revenues{,/:id,:id/confirm}', method: 'POST / PUT / DELETE', auth: 'Owner', purpose: 'Create/confirm/edit/delete 0.7× expected revenue streams (read via /obligations)' },
  { endpoint: '/api/v1/{alerts,alerts/:id/dismiss,policy}', method: 'GET / POST / PUT', auth: 'Owner', purpose: 'Active Runway Guard alerts, cooldown dismissals & threshold policy (<=50 bps slippage)' },
  { endpoint: '/api/v1/subscriptions/{push,push/:id,webhook}', method: 'GET / POST / PUT / DELETE', auth: 'Owner', purpose: 'VAPID Web Push subscriptions & SSRF-hardened HMAC webhooks' },
  { endpoint: '/api/v1/actions/swap/{quote,build} · /actions/:id/report', method: 'POST', auth: 'Owner', purpose: 'Jupiter quote sizing, simulated unsigned Base64 tx & confirmation reporting' },
  { endpoint: '/api/v1/payments · /payments/:id/build', method: 'POST', auth: 'Owner', purpose: 'Guarded payroll disbursement validation & unsigned SPL/SOL tx build' },
  { endpoint: '/api/v1/account', method: 'DELETE', auth: 'Owner', purpose: 'Delete all persisted workspace data for the wallet' },
];

const COINGECKO_USAGE = [
  {
    purpose: 'Wallet Holdings & Spot Prices',
    endpoint: '/onchain/wallets/{address}/balances?networks=solana',
    usage: 'Parses native SOL (11111111111111111111111111111111) and SPL balances with live price_usd, pool reserve depth (total_reserve_in_usd), and treats null value_usd safely as priceUnavailable.',
  },
  {
    purpose: 'Observed Stablecoin Peg',
    endpoint: '/onchain/wallets/{address}/balances & /simple/price',
    usage: 'Values USDC and USDT at live observed market price instead of assuming $1.00, powering 2-observation depeg detection (50 bps warning / 200 bps critical).',
  },
  {
    purpose: '120-Day Burn & Payroll Discovery',
    endpoint: '/onchain/networks/solana/wallets/{address}/transfers',
    usage: 'Streams recent SPL & SOL transfer history into detection.ts to cluster recurring payroll batches, vendor invoices, and inflows (enriched with live spot prices when volume_usd is omitted).',
  },
  {
    purpose: '365-Day Historical Crash Replay',
    endpoint: '/coins/{id}/market_chart/range & /market_chart',
    usage: 'Computes real worst peak-to-trough 7d, 30d, and 90d historical drawdowns (stress.ts) plus 30d 95% parametric stress moves against current holdings.',
  },
];

const SECURITY_FIXES = [
  { id: 'F1', title: 'Owner-Only Auth on All Write Routes', risk: 'Watch tokens could mutate obligations, policy, webhooks, payments, or delete account data.', fix: 'Enforced requireAuth(req.headers, "owner") on all 19 owner write/action routes; Watch tokens strictly receive 403.' },
  { id: 'F2', title: 'Watch-Mode Data Privacy & CORS Lock', risk: 'Watch tokens or foreign origins could read another wallet’s saved obligations, policy, or webhook URL.', fix: 'Private read routes return 403 for Watch sessions; CORS only echoes matched allowedOrigins with no localhost fallback.' },
  { id: 'F3', title: 'JWT Secret Fail-Fast (incl. Placeholders)', risk: 'Weak or .env.example placeholder JWT secrets allowed forged tokens if .env was misconfigured.', fix: 'loadConfigFromEnv() throws on startup if JWT_SECRET is missing, < 32 chars, or matches placeholder patterns.' },
  { id: 'F4', title: 'All-Asset Balance & 50 bps Slippage Guard', risk: 'Payment/policy validation could miss non-USDC overspends or relax slippage above 50 bps.', fix: 'Every asset verifies amount <= availableUnits before building transactions (422 INSUFFICIENT_BALANCE) and PUT /policy caps slippage at 50 bps.' },
  { id: 'F5', title: 'Webhook SSRF, Redirect Block & HMAC', risk: 'Webhooks could target localhost/private IPs via DNS rebinding or HTTP redirects and deliver unsigned payloads.', fix: 'Enforces HTTPS-only, registration & delivery DNS private-IP checks, redirect: "error", timeout, optional host allowlist, and sha256 HMAC.' },
  { id: 'F6', title: '64 KB Request Body Cap', risk: 'Unbounded POST bodies opened memory exhaustion / DoS vectors.', fix: 'API rejects request bodies exceeding 64 KB (65,536 bytes) with 413 PAYLOAD_TOO_LARGE.' },
  { id: 'F7', title: '500 Internal Error Masking', risk: 'Unhandled exceptions exposed stack traces and internal messages to clients.', fix: 'Logs full details server-side and returns a generic "Internal server error." payload to callers.' },
  { id: 'F8', title: 'Constant-Time Base64url JWT Check', risk: 'UTF-8 string signature checks risked encoding ambiguity and timing variance.', fix: 'Decodes JWT signatures to raw bytes via base64url and verifies with constant-time timingSafeEqual.' },
];

const BENCHMARK_ROWS = [
  { metric: 'Total Treasury', base: '$23,000.00', shock: '$18,500.00', swapped: '$23,000.00 (pre-fee)' },
  { metric: 'Stable Runway (30.4375 d/mo)', base: '18.2 days (0.60 mo)', shock: '18.2 days (unchanged)', swapped: '39.3 days (1.29 mo)' },
  { metric: 'Market Runway', base: '52.4 days (1.72 mo)', shock: '42.1 days (1.38 mo)', swapped: '52.4 days (1.72 mo)' },
  { metric: 'Volatile Exposure', base: '65.2% (over 25% cap)', shock: '56.8% (over 25% cap)', swapped: '25.0% (cap restored)' },
  { metric: 'First Underfunded Day', base: 'Day +17 (-$4,500)', shock: 'Day +17 (-$4,500)', swapped: 'Day +31 (cleared 21d)' },
  { metric: 'Guard Status', base: 'Action needed (Critical)', shock: 'Action needed (Critical)', swapped: 'Watch' },
];

function CopyCommandBlock({ title, code }: { title: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="lp-doc-codeblock">
      <div className="lp-doc-codebar">
        <span><Terminal size={12} /> {title}</span>
        <button type="button" className="lp-doc-copy-btn" onClick={() => void handleCopy()}>
          {copied ? <Check size={12} /> : <Copy size={12} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre><code>{code}</code></pre>
    </div>
  );
}

function InteractiveRunwayPlayground() {
  const [usdc, setUsdc] = useState(8000);
  const [solAmount, setSolAmount] = useState(100);
  const [solPrice, setSolPrice] = useState(150);
  const [monthlyBurn, setMonthlyBurn] = useState(13370.54);

  const result = useMemo(() => {
    const asOfDate = '2026-12-06';
    const obligations: Obligation[] =
      monthlyBurn > 0
        ? [
            {
              id: 'doc-sim-payroll',
              name: 'Simulated Monthly Burn',
              category: 'PAYROLL',
              payee: 'SamplePayrollBatch1111111111111111111111111',
              asset: 'USDC',
              amountUsd: monthlyBurn,
              frequency: 'MONTHLY',
              nextDueDate: '2026-12-23',
              essential: true,
              active: true,
              origin: 'MANUAL',
              status: 'CONFIRMED',
            },
          ]
        : [];

    const snapshot = analyzeTreasury({
      asOfDate,
      holdings: [
        { mint: USDC_MINT, symbol: 'USDC', name: 'USD Coin', amount: usdc, priceUsd: 1.0, isStablecoin: true },
        { mint: WRAPPED_SOL_MINT, symbol: 'SOL', name: 'Solana', amount: solAmount, priceUsd: solPrice, isStablecoin: false },
      ],
      obligations,
      revenues: [],
      policy: DEFAULT_POLICY,
      horizonDays: 90,
    });

    const sizing = computeSwapSizing({
      policy: DEFAULT_POLICY,
      snapshot,
      obligations,
      revenues: [],
      asOfDate,
    });

    return { snapshot, sizing };
  }, [usdc, solAmount, solPrice, monthlyBurn]);

  const { snapshot, sizing } = result;
  const totalUsd = snapshot.valuation.totalUsd;
  const volPct = snapshot.valuation.volatileExposurePct;

  return (
    <div className="lp-doc-playground">
      <div className="lp-doc-playground-head">
        <div>
          <span className="lp-doc-num">INTERACTIVE PLAYGROUND · POWERED BY @RUNWAY/ENGINE</span>
          <h4 style={{ margin: '4px 0 0', fontSize: '1.05rem', fontWeight: 700 }}>
            Test the Stable vs. Market Runway Math Yourself
          </h4>
        </div>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="lp-doc-preset-btn"
            onClick={() => {
              setUsdc(8000);
              setSolAmount(100);
              setSolPrice(150);
              setMonthlyBurn(13370.54);
            }}
          >
            §6.9 Baseline
          </button>
          <button
            type="button"
            className="lp-doc-preset-btn"
            onClick={() => {
              setUsdc(8000);
              setSolAmount(100);
              setSolPrice(105);
              setMonthlyBurn(13370.54);
            }}
          >
            SOL −30% Crash
          </button>
          <button
            type="button"
            className="lp-doc-preset-btn"
            onClick={() => {
              setUsdc(17250);
              setSolAmount(38.33);
              setSolPrice(150);
              setMonthlyBurn(13370.54);
            }}
          >
            After $9,250 Swap
          </button>
        </div>
      </div>

      <div className="lp-doc-playground-grid">
        <div className="lp-doc-sliders">
          <label className="lp-doc-slider-row">
            <div className="between">
              <span>Liquid USDC</span>
              <strong className="mono">${usdc.toLocaleString()}</strong>
            </div>
            <input type="range" min={0} max={30000} step={250} value={usdc} onChange={(e) => setUsdc(Number(e.target.value))} />
          </label>

          <label className="lp-doc-slider-row">
            <div className="between">
              <span>SOL Holdings</span>
              <strong className="mono">{solAmount} SOL</strong>
            </div>
            <input type="range" min={0} max={250} step={1} value={solAmount} onChange={(e) => setSolAmount(Number(e.target.value))} />
          </label>

          <label className="lp-doc-slider-row">
            <div className="between">
              <span>SOL Spot Price</span>
              <strong className="mono">${solPrice}</strong>
            </div>
            <input type="range" min={20} max={300} step={5} value={solPrice} onChange={(e) => setSolPrice(Number(e.target.value))} />
          </label>

          <label className="lp-doc-slider-row">
            <div className="between">
              <span>Monthly Burn</span>
              <strong className="mono">${Math.round(monthlyBurn).toLocaleString()}/mo</strong>
            </div>
            <input type="range" min={2000} max={30000} step={250} value={monthlyBurn} onChange={(e) => setMonthlyBurn(Number(e.target.value))} />
          </label>
        </div>

        <div className="lp-doc-outputs">
          <div className="lp-doc-out-card">
            <span>Total Treasury</span>
            <strong className="mono">${totalUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })}</strong>
            <small>{volPct.toFixed(1)}% volatile (25% cap)</small>
          </div>
          <div className="lp-doc-out-card is-accent">
            <span>Stable Runway</span>
            <strong className="mono">
              {snapshot.runway.stableDays !== null ? `${snapshot.runway.stableDays.toFixed(1)} days` : '—'}
            </strong>
            <small>Pure USDC coverage ({DAYS_PER_MONTH.toFixed(4)} d/mo)</small>
          </div>
          <div className="lp-doc-out-card">
            <span>Market Runway</span>
            <strong className="mono">
              {snapshot.runway.marketDays !== null ? `${snapshot.runway.marketDays.toFixed(1)} days` : '—'}
            </strong>
            <small>USDC + SOL at ${solPrice}</small>
          </div>
          <div className="lp-doc-out-card">
            <span>Recommended Swap</span>
            <strong className="mono" style={{ color: sizing.sellUsd > 0 ? '#4353e0' : '#15803d' }}>
              {sizing.sellUsd > 0 ? `$${Math.round(sizing.sellUsd).toLocaleString()} → USDC` : 'None needed'}
            </strong>
            <small>
              Status: {snapshot.policyStatus.replace('_', ' ')}
            </small>
          </div>
        </div>
      </div>
    </div>
  );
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
  const [searchQuery, setSearchQuery] = useState('');
  const [activeId, setActiveId] = useState<string>('problem');

  const query = searchQuery.trim().toLowerCase();
  const visibleIds = useMemo(() => {
    if (!query) return new Set(NAV_ITEMS.map((i) => i.id));
    return new Set(
      NAV_ITEMS.filter(
        (i) =>
          i.title.toLowerCase().includes(query) ||
          i.kicker.toLowerCase().includes(query) ||
          i.keywords.toLowerCase().includes(query),
      ).map((i) => i.id),
    );
  }, [query]);

  const groups: DocGroup[] = ['Start Here', 'How It Works', 'Integrations & Security', 'Reference & Setup'];

  const jumpTo = (id: string) => {
    setActiveId(id);
    document.getElementById(`doc-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const show = (id: string) => visibleIds.has(id);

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
            <Link href="/overview?sample=1" className="lp-header-link" style={{ textDecoration: 'none' }}>
              Try Sample
            </Link>
            <Link href="/app" className="lp-header-link lp-header-link--bold" style={{ textDecoration: 'none' }}>
              Launch App
            </Link>
          </div>
        </header>
      )}

      <div className="lp-container">
        {/* Hero Header */}
        <div className="lp-docs-head">
          <div>
            <span className="lp-feature-kicker">
              <BookOpen size={12} style={{ verticalAlign: '-1px', marginRight: 6 }} />
              COMPLETE PRODUCT &amp; TECHNICAL GUIDE
            </span>
            <h1 className="lp-docs-title">
              How Runway Treasury Works, End to End
            </h1>
            <p className="lp-docs-lead">
              Plain-English explanations first, backed by live math, architectural diagrams,
              security audit fixes, CoinGecko &amp; Solana integrations, and full API reference.
            </p>
          </div>

          <div className="lp-docs-head-actions">
            <label className="lp-docs-search">
              <Search size={14} />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search docs (e.g. depeg, SIWS, F8, Jupiter)…"
                aria-label="Search documentation"
              />
            </label>
            {mode === 'embedded' && (
              <Link href="/docs" className="lp-dark-btn lp-docs-full-link">
                Open Full Docs <ArrowUpRight size={14} />
              </Link>
            )}
          </div>
        </div>

        <div className="lp-docs-layout">
          {/* Sticky Grouped Sidebar */}
          <aside className="lp-docs-nav" aria-label="Documentation sections">
            {groups.map((grp) => {
              const items = NAV_ITEMS.filter((i) => i.group === grp && show(i.id));
              if (items.length === 0) return null;
              return (
                <div key={grp} className="lp-docs-nav-group">
                  <div className="lp-docs-nav-group-label">{grp}</div>
                  {items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`lp-docs-tab ${activeId === item.id ? 'is-active' : ''}`}
                      onClick={() => jumpTo(item.id)}
                    >
                      <span className="lp-docs-tab-num">{item.num}</span>
                      <span className="lp-docs-tab-text">
                        <strong>{item.title}</strong>
                        <small>{item.kicker}</small>
                      </span>
                    </button>
                  ))}
                </div>
              );
            })}

            {(onStartSample || onEnterApp) && (
              <div className="lp-docs-side-cta">
                <div className="lp-docs-side-title">
                  <Shield size={14} /> Try Runway Live
                </div>
                <p>Explore the §6.9 sample treasury offline or watch any public Solana vault.</p>
                <div className="lp-docs-side-btns">
                  {onStartSample && (
                    <button type="button" className="lp-dark-btn" style={{ marginTop: 0, width: '100%' }} onClick={onStartSample}>
                      Launch §6.9 Sample
                    </button>
                  )}
                  {onEnterApp && (
                    <button type="button" className="lp-docs-ghost-btn" onClick={onEnterApp}>
                      Connect / Watch Wallet
                    </button>
                  )}
                </div>
              </div>
            )}
          </aside>

          {/* Continuous Scrollable Documentation Content */}
          <div className="lp-docs-stack">
            {visibleIds.size === 0 && (
              <div className="lp-doc-card">
                <h3 className="lp-doc-h3">No matching documentation sections</h3>
                <p className="lp-doc-summary">
                  No sections matched <code>{searchQuery}</code>.{' '}
                  <button type="button" className="lp-doc-inline-link" onClick={() => setSearchQuery('')}>
                    Clear search filter
                  </button>
                </p>
              </div>
            )}

            {/* 01. Problem & Product Thesis */}
            {show('problem') && (
              <article id="doc-problem" className="lp-doc-card">
                <div className="lp-doc-card-head">
                  <div>
                    <span className="lp-doc-num">01 · START HERE</span>
                    <h2 className="lp-doc-h3">The Problem &amp; Product Thesis</h2>
                  </div>
                  <span className="lp-doc-badge">Why Runway Exists</span>
                </div>

                <div className="lp-doc-callout">
                  <strong>In Plain English:</strong> Standard crypto trackers add your stablecoins (<code>USDC</code>) and
                  volatile tokens (<code>SOL</code>) into one big number. If your multisig shows <strong>$23,000</strong>{' '}
                  total ($8,000 USDC + 100 SOL at $150), it looks safe—until you realize payroll needs $13,370/month in
                  cash and SOL drops 30% right before payday.
                </div>

                <p className="lp-doc-summary">
                  Runway Treasury separates <strong>Stable Runway</strong> (how many days pure, liquid allowlisted stablecoins
                  can pay your team) from <strong>Market Runway</strong> (total reserves including SOL at market price). Every
                  day-to-month conversion uses one fixed, deterministic constant: <code>DAYS_PER_MONTH = 365.25 / 12 = 30.4375</code>.
                </p>

                <div className="lp-doc-specs">
                  <div className="lp-doc-spec-pill">
                    <span>Stable Runway</span>
                    <strong>Liquid USDC/USDT only</strong>
                  </div>
                  <div className="lp-doc-spec-pill">
                    <span>Market Runway</span>
                    <strong>Stables + Volatile SOL</strong>
                  </div>
                  <div className="lp-doc-spec-pill">
                    <span>Month Constant</span>
                    <strong>30.4375 days/mo</strong>
                  </div>
                  <div className="lp-doc-spec-pill">
                    <span>Lookahead Window</span>
                    <strong>21-day payroll alert</strong>
                  </div>
                </div>
              </article>
            )}

            {/* 02. Live Runway Calculator & §6.9 Benchmark */}
            {show('playground') && (
              <article id="doc-playground" className="lp-doc-card">
                <div className="lp-doc-card-head">
                  <div>
                    <span className="lp-doc-num">02 · §6.9 GOLDEN EXAMPLE</span>
                    <h2 className="lp-doc-h3">Interactive Benchmark &amp; Math Playground</h2>
                  </div>
                  <span className="lp-doc-badge">
                    <SlidersHorizontal size={13} /> Live Engine
                  </span>
                </div>

                <p className="lp-doc-summary">
                  Every calculation in <code>@runway/engine</code> and the interactive demo workspace is verified against
                  the §6.9 golden scenario (<code>packages/engine/test/golden.test.ts</code>): <strong>$8,000 USDC + 100 SOL @ $150</strong>{' '}
                  against <strong>$13,370.54/mo</strong> recurring burn. Move the sliders below or click a preset to see why a
                  −30% SOL crash leaves Stable Runway frozen at 18.2 days—and how a $9,250 swap fixes Day +17.
                </p>

                <InteractiveRunwayPlayground />

                <div className="lp-doc-diagram-frame">
                  <BenchmarkDiagram />
                </div>

                <div className="lp-doc-table-wrap" style={{ marginTop: 20 }}>
                  <div className="lp-doc-table-title">
                    <CheckCircle2 size={13} /> §6.9 Reference Benchmark Numbers
                  </div>
                  <table className="lp-doc-table">
                    <thead>
                      <tr>
                        <th>Metric</th>
                        <th>Baseline ($8k USDC + 100 SOL @ $150)</th>
                        <th>SOL −30% Shock (SOL @ $105)</th>
                        <th>After $9,250 Corrective Swap</th>
                      </tr>
                    </thead>
                    <tbody>
                      {BENCHMARK_ROWS.map((row) => (
                        <tr key={row.metric}>
                          <td><strong>{row.metric}</strong></td>
                          <td className="mono">{row.base}</td>
                          <td className="mono">{row.shock}</td>
                          <td className="mono">{row.swapped}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>
            )}

            {/* 03. Core Capabilities */}
            {show('features') && (
              <article id="doc-features" className="lp-doc-card">
                <div className="lp-doc-card-head">
                  <div>
                    <span className="lp-doc-num">03 · PRODUCT CAPABILITIES</span>
                    <h2 className="lp-doc-h3">What Runway Does Automatically</h2>
                  </div>
                  <span className="lp-doc-badge">
                    <Zap size={13} /> 5 Core Pillars
                  </span>
                </div>

                <div className="lp-doc-feature-grid">
                  <div className="lp-doc-mini-card">
                    <strong>1. Stable vs. Market Split</strong>
                    <p>Values USDC/USDT at live observed market price (never blindly assuming $1.00) and isolates volatile tokens and unpriced lookalike tokens.</p>
                  </div>
                  <div className="lp-doc-mini-card">
                    <strong>2. Recurring Burn &amp; Payroll Detection</strong>
                    <p>Scans 120 days of Solana transfers, clusters repeating intervals (<code>CV ≤ 0.25</code>), and tags multi-payee same-day runs as <strong>Payroll</strong>.</p>
                  </div>
                  <div className="lp-doc-mini-card">
                    <strong>3. Exact Underfunded Date</strong>
                    <p>Simulates daily cashflow 90 days ahead to find the exact calendar date (e.g., Day +17) when liquid stablecoins drop below zero.</p>
                  </div>
                  <div className="lp-doc-mini-card">
                    <strong>4. Stress Lab &amp; 365d Crash Replay</strong>
                    <p>Test custom −30%/−50% SOL shocks, expense hikes, live What-If rebalances, or replay real worst 7d/30d/90d CoinGecko drawdowns.</p>
                  </div>
                  <div className="lp-doc-mini-card">
                    <strong>5. Sized Jupiter Swaps &amp; Solana Pay</strong>
                    <p>Calculates the exact volatile-to-USDC swap needed to clear deficits, preserves <code>0.05 SOL</code> for gas, caps slippage at <code>50 bps</code>, and supports Squads export.</p>
                  </div>
                </div>
              </article>
            )}

            {/* 04. System Architecture */}
            {show('architecture') && (
              <article id="doc-architecture" className="lp-doc-card">
                <div className="lp-doc-card-head">
                  <div>
                    <span className="lp-doc-num">04 · CLIENT · PROXY · ECOSYSTEM</span>
                    <h2 className="lp-doc-h3">System Architecture &amp; Monorepo</h2>
                  </div>
                  <span className="lp-doc-badge">
                    <GitBranch size={13} /> 3 Workspaces
                  </span>
                </div>

                <div className="lp-doc-callout">
                  <strong>In Plain English:</strong> All secret API keys (like CoinGecko Analyst credentials) live strictly on the
                  Node.js backend (<code>apps/api</code>). The frontend (<code>apps/web</code>) and backend share one deterministic math
                  library (<code>@runway/engine</code>) so browser simulations and server alerts always agree to the cent.
                </div>

                <div className="lp-doc-diagram-frame">
                  <ArchitectureDiagram />
                </div>

                <div className="lp-doc-specs">
                  <div className="lp-doc-spec-pill"><span>packages/engine</span><strong>Pure TS Core (21 tests)</strong></div>
                  <div className="lp-doc-spec-pill"><span>apps/api</span><strong>Node HTTP + SQLite (15 tests)</strong></div>
                  <div className="lp-doc-spec-pill"><span>apps/web</span><strong>Next.js 14 Static Export</strong></div>
                  <div className="lp-doc-spec-pill"><span>Push Channel</span><strong>Pure ES256 / RFC 8291</strong></div>
                </div>

                <CopyCommandBlock
                  title="Monorepo Workspace Layout"
                  code={`Runway/
├── packages/engine/   # Pure deterministic TypeScript core (@runway/engine)
├── apps/api/          # Node.js REST API, CoinGecko proxy, SQLite & VAPID push
├── apps/web/          # Next.js 14 App Router UI (/, /docs, /app, /overview, /obligations, /stress, /guard)
├── scripts/           # e2e-live.mjs (11-stage E2E) & release-gate.mjs (secret/attribution guard)
└── .env.example       # Safe environment placeholder template`}
                />
              </article>
            )}

            {/* 05. Engine Pipeline & Formulas */}
            {show('engine') && (
              <article id="doc-engine" className="lp-doc-card">
                <div className="lp-doc-card-head">
                  <div>
                    <span className="lp-doc-num">05 · VALUATION · DETECTION · CASHFLOW</span>
                    <h2 className="lp-doc-h3">Deterministic Engine Pipeline</h2>
                  </div>
                  <span className="lp-doc-badge">
                    <Cpu size={13} /> packages/engine
                  </span>
                </div>

                <p className="lp-doc-summary">
                  Every valuation, recurring flow detection, 90-day cashflow schedule, shock replay, and swap calculation
                  runs deterministically inside <code>packages/engine/src</code> with zero network calls or hidden state.
                </p>

                <div className="lp-doc-diagram-frame">
                  <EnginePipelineDiagram />
                </div>

                <ul className="lp-doc-notes">
                  <li><strong>Valuation (<code>valuation.ts</code>):</strong> Separates allowlisted stablecoins (USDC/USDT) from volatile tokens; flags null <code>value_usd</code> tokens as <code>priceUnavailable</code> so spam/lookalike tokens never inflate runway.</li>
                  <li><strong>Detection (<code>detection.ts</code>):</strong> Requires <code>≥ 3</code> transfers within ±15% of median amount and cadence <code>CV ≤ 0.25</code>. Applies a conservative <code>0.7×</code> haircut to recurring incoming revenue.</li>
                  <li><strong>Cashflow (<code>cashflow.ts</code>):</strong> Projects daily inflows &amp; outflows 90 days forward and calculates <code>spendable_now</code> (liquid stables minus upcoming 30-day float) to block accidental payroll overspending.</li>
                  <li><strong>Stress &amp; Sizing (<code>stress.ts</code>, <code>sizing.ts</code>):</strong> Stress shocks never artificially raise Stable Runway; swap sizing computes the exact volatile → USDC trade to clear 21d deficits and restore the 25% volatile cap.</li>
                </ul>
              </article>
            )}

            {/* 06. Zero-Custody Auth */}
            {show('auth') && (
              <article id="doc-auth" className="lp-doc-card">
                <div className="lp-doc-card-head">
                  <div>
                    <span className="lp-doc-num">06 · SIWS ED25519 · WATCH · SAMPLE</span>
                    <h2 className="lp-doc-h3">Zero-Custody Access Flow</h2>
                  </div>
                  <span className="lp-doc-badge">
                    <KeyRound size={13} /> 0 Seed Phrases
                  </span>
                </div>

                <p className="lp-doc-summary">
                  Runway never asks for seed phrases or private keys. Choose between full cryptographic ownership,
                  public read-only inspection, or zero-network offline exploration:
                </p>

                <div className="lp-doc-diagram-frame">
                  <AuthSequenceDiagram />
                </div>

                <div className="lp-doc-specs">
                  <div className="lp-doc-spec-pill"><span>Owner Mode</span><strong>SIWS Ed25519 + Full Actions</strong></div>
                  <div className="lp-doc-spec-pill"><span>Watch Mode</span><strong>Live Snapshot Only (Writes 403)</strong></div>
                  <div className="lp-doc-spec-pill"><span>Sample Mode</span><strong>Offline §6.9 Sandbox</strong></div>
                  <div className="lp-doc-spec-pill"><span>Replay Guard</span><strong>Single-use Domain Nonce</strong></div>
                </div>
              </article>
            )}

            {/* 07. Depeg & Alert State Machine */}
            {show('depeg') && (
              <article id="doc-depeg" className="lp-doc-card">
                <div className="lp-doc-card-head">
                  <div>
                    <span className="lp-doc-num">07 · HYSTERESIS · COOLDOWN · VAPID PUSH</span>
                    <h2 className="lp-doc-h3">Depeg &amp; Alert State Machine</h2>
                  </div>
                  <span className="lp-doc-badge">Anti-Flap Guardrails</span>
                </div>

                <div className="lp-doc-callout">
                  <strong>In Plain English:</strong> A 1-second price blip shouldn&apos;t wake your CFO up at 3 AM. Runway waits
                  for <strong>two consecutive observations</strong> before escalating a stablecoin depeg to Critical, uses a{' '}
                  <strong>5% hysteresis buffer</strong> to clear alerts cleanly, and caps reminders at 6h (in-app) / 24h (Web Push).
                </div>

                <div className="lp-doc-diagram-frame">
                  <DepegStateDiagram />
                </div>

                <ul className="lp-doc-notes">
                  <li><strong>Healthy → Watch:</strong> Volatile share exceeds <code>25%</code> or 1st stablecoin depeg check is <code>≥ 50 bps</code> ($0.995).</li>
                  <li><strong>Watch → Critical:</strong> Projected payroll shortfall within <code>21 days</code> or <code>2</code> consecutive depeg checks <code>≥ 200 bps</code> ($0.980).</li>
                  <li><strong>Recovery Hysteresis:</strong> Returning to Healthy requires clearing the threshold by a full <code>5%</code> margin so alerts don&apos;t flicker on/off.</li>
                </ul>
              </article>
            )}

            {/* 08. Swaps & Payout Guards */}
            {show('swap') && (
              <article id="doc-swap" className="lp-doc-card">
                <div className="lp-doc-card-head">
                  <div>
                    <span className="lp-doc-num">08 · JUPITER V1 · RPC SIMULATION · SQUADS</span>
                    <h2 className="lp-doc-h3">Corrective Swaps &amp; Guarded Payouts</h2>
                  </div>
                  <span className="lp-doc-badge">Pre-Sign Simulated</span>
                </div>

                <p className="lp-doc-summary">
                  Before any wallet prompt opens, Runway quotes the exact deficit-sized swap through Jupiter v1, simulates
                  the transaction on Solana RPC, checks <code>spendable_now</code> for payouts, and lets multisig teams copy
                  both a human-readable proposal summary and the raw unsigned Base64 transaction for Squads.
                </p>

                <div className="lp-doc-diagram-frame">
                  <SwapSequenceDiagram />
                </div>

                <div className="lp-doc-specs">
                  <div className="lp-doc-spec-pill"><span>Max Slippage</span><strong>50 bps (0.50%)</strong></div>
                  <div className="lp-doc-spec-pill"><span>Gas Reserve</span><strong>0.05 SOL preserved</strong></div>
                  <div className="lp-doc-spec-pill"><span>Payout Guard</span><strong>spendable_now 30d float</strong></div>
                  <div className="lp-doc-spec-pill"><span>Multisig Ready</span><strong>Squads Summary + Base64 Tx</strong></div>
                </div>
              </article>
            )}

            {/* 09. How CoinGecko Is Used */}
            {show('coingecko') && (
              <article id="doc-coingecko" className="lp-doc-card">
                <div className="lp-doc-card-head">
                  <div>
                    <span className="lp-doc-num">09 · SERVER-SIDE PROXY</span>
                    <h2 className="lp-doc-h3">How CoinGecko API Is Used</h2>
                  </div>
                  <span className="lp-doc-badge">apps/api/src/coingecko.ts</span>
                </div>

                <p className="lp-doc-summary">
                  Every CoinGecko request routes strictly through the backend proxy using <code>COINGECKO_API_KEY</code> from{' '}
                  <code>.env</code> (never bundled into client JavaScript). If the key is omitted in offline/local dev runs,
                  Runway falls back to Solana Mainnet RPC balances + public spot pricing.
                </p>

                <div className="lp-doc-table-wrap">
                  <div className="lp-doc-table-title">
                    <Terminal size={13} /> CoinGecko Endpoints Used by Runway
                  </div>
                  <table className="lp-doc-table">
                    <thead>
                      <tr>
                        <th>Purpose</th>
                        <th>Endpoint</th>
                        <th>How Runway Uses It</th>
                      </tr>
                    </thead>
                    <tbody>
                      {COINGECKO_USAGE.map((row) => (
                        <tr key={row.purpose}>
                          <td><strong>{row.purpose}</strong></td>
                          <td className="mono">{row.endpoint}</td>
                          <td>{row.usage}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>
            )}

            {/* 10. How Solana Is Used */}
            {show('solana') && (
              <article id="doc-solana" className="lp-doc-card">
                <div className="lp-doc-card-head">
                  <div>
                    <span className="lp-doc-num">10 · ON-CHAIN INTEGRATION</span>
                    <h2 className="lp-doc-h3">How Solana Is Used</h2>
                  </div>
                  <span className="lp-doc-badge">Mainnet-Beta</span>
                </div>

                <div className="lp-doc-feature-grid">
                  <div className="lp-doc-mini-card">
                    <strong>SPL Treasury &amp; Vault Reading</strong>
                    <p>Validates 32-byte Base58 addresses (including leading-<code>1</code> keys) and reads native SOL + SPL balances (USDC <code>EPjF…TDt1v</code>, USDT <code>Es9v…wNYB</code>) via <code>solana.ts</code>.</p>
                  </div>
                  <div className="lp-doc-mini-card">
                    <strong>Wallet Standard SIWS Auth</strong>
                    <p>Verifies detached Ed25519 signatures in <code>crypto.ts</code> against single-use, domain-bound nonces with strict expiry.</p>
                  </div>
                  <div className="lp-doc-mini-card">
                    <strong>Jupiter v1 Rebalance Routing</strong>
                    <p>Builds deficit-sized SOL/volatile → USDC swaps via <code>lite-api.jup.ag/swap/v1</code>, enforcing 50 bps slippage and 0.05 SOL fee reserve.</p>
                  </div>
                  <div className="lp-doc-mini-card">
                    <strong>Solana Pay Disbursements</strong>
                    <p>Generates standard <code>solana:</code> payment request URIs and SPL <code>TransferChecked</code> payouts with automatic ATA creation checks.</p>
                  </div>
                </div>
              </article>
            )}

            {/* 11. Security Fixes Applied */}
            {show('security') && (
              <article id="doc-security" className="lp-doc-card">
                <div className="lp-doc-card-head">
                  <div>
                    <span className="lp-doc-num">11 · AUDIT REMEDIATION</span>
                    <h2 className="lp-doc-h3">Security Hardening &amp; Fixes (F1–F8)</h2>
                  </div>
                  <span className="lp-doc-badge">
                    <ShieldCheck size={13} /> Hardened
                  </span>
                </div>

                <p className="lp-doc-summary">
                  Runway underwent a full security audit and enforces strict separation between public Watch-Only previews
                  and cryptographically signed Owner sessions, alongside SSRF, DoS, and token-verification protections.
                </p>

                <div className="lp-doc-table-wrap">
                  <div className="lp-doc-table-title">
                    <Lock size={13} /> Applied Security Fixes
                  </div>
                  <table className="lp-doc-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Control</th>
                        <th>Risk Addressed</th>
                        <th>Remediation</th>
                      </tr>
                    </thead>
                    <tbody>
                      {SECURITY_FIXES.map((item) => (
                        <tr key={item.id}>
                          <td className="mono"><strong>{item.id}</strong></td>
                          <td><strong>{item.title}</strong></td>
                          <td>{item.risk}</td>
                          <td>{item.fix}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>
            )}

            {/* 12. Routes & API Reference */}
            {show('reference') && (
              <article id="doc-reference" className="lp-doc-card">
                <div className="lp-doc-card-head">
                  <div>
                    <span className="lp-doc-num">12 · SCREENS &amp; REST API</span>
                    <h2 className="lp-doc-h3">Application Routes &amp; Endpoints</h2>
                  </div>
                  <span className="lp-doc-badge">
                    <Code2 size={13} /> 7 Pages · 15 Route Groups
                  </span>
                </div>

                <div className="lp-doc-tables">
                  <div className="lp-doc-table-wrap">
                    <div className="lp-doc-table-title">
                      <Terminal size={13} /> Next.js Frontend Routes (apps/web/src/app)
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
                      <Terminal size={13} /> Backend REST Endpoints (apps/api/src/app.ts)
                    </div>
                    <table className="lp-doc-table">
                      <thead>
                        <tr>
                          <th>Endpoint</th>
                          <th>Methods</th>
                          <th>Auth</th>
                          <th>Description</th>
                        </tr>
                      </thead>
                      <tbody>
                        {API_ENDPOINTS.map((e) => (
                          <tr key={e.endpoint}>
                            <td className="mono">{e.endpoint}</td>
                            <td className="mono">{e.method}</td>
                            <td><strong>{e.auth}</strong></td>
                            <td>{e.purpose}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </article>
            )}

            {/* 13. Setup, Verification & Attribution */}
            {show('setup') && (
              <article id="doc-setup" className="lp-doc-card">
                <div className="lp-doc-card-head">
                  <div>
                    <span className="lp-doc-num">13 · LOCAL SETUP &amp; RELEASE GATE</span>
                    <h2 className="lp-doc-h3">Run Locally, Verify &amp; Ship Safely</h2>
                  </div>
                  <span className="lp-doc-badge">Node.js ≥ 24</span>
                </div>

                <p className="lp-doc-summary">
                  Configure environment secrets in <code>.env</code> (gitignored), start the API proxy on <code>:8080</code> and
                  Next.js frontend on <code>:5173</code>, and run the automated release gate to verify zero leaked keys and
                  required attributions before deploying.
                </p>

                <CopyCommandBlock
                  title="1. Install & Run Development Servers"
                  code={`npm install
cp .env.example .env
# Populate COINGECKO_API_KEY and JWT_SECRET (min 32 chars) in .env

# Terminal 1 — Backend API & Proxy (:8080)
npm run dev:api

# Terminal 2 — Next.js Web App (:5173)
npm run dev:web`}
                />

                <CopyCommandBlock
                  title="2. Run Tests, E2E & Release Gate"
                  code={`npm test                       # Engine (22) + API (19) + Web (1) = 42 tests
npm run e2e                    # 11-stage live HTTP E2E verification
npm run release-gate           # Build + Tests + E2E + Secret & Attribution Gate`}
                />

                <div className="lp-doc-callout" style={{ marginTop: 18 }}>
                  <div className="between" style={{ gap: 12, flexWrap: 'wrap' }}>
                    <div>
                      <CoinGeckoAttribution label="Data by CoinGecko" />
                      <div style={{ marginTop: 6, fontSize: '0.84rem', color: '#4b5563' }}>
                        All runway days, shortfall dates, stress simulations, and swap recommendations are{' '}
                        <strong>computed by Runway Treasury</strong> using non-custodial client/server logic.
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
