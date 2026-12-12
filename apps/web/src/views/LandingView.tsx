'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Bell, ChevronDown, ChevronRight, Lock, ShieldCheck } from 'lucide-react';
import { CoinGeckoLogo, JupiterLogo, RunwayLogo, SolanaLogo } from '../components/BrandLogo.tsx';
import { ShowcaseArtStage } from '../components/LandingArtAssets.tsx';
import { LandingStatIllustration } from '../components/LandingIllustrations.tsx';

const STAT_ITEMS: Array<{
  id: string;
  kind: 'cycle' | 'scale' | 'shield';
  value: string;
  kicker: string;
  body: string;
}> = [
  {
    id: 'coverage',
    kind: 'cycle',
    value: '18.2D',
    kicker: 'STABLE COVERAGE · SAMPLE DATA',
    body: 'Sample treasury ($8,000 USDC + 100 SOL): isolates allowlisted USDC/USDT at observed prices from volatile SOL, scanning 120 days of recurring payroll and vendor obligations (30.4375 d/mo).',
  },
  {
    id: 'custody',
    kind: 'scale',
    value: '0 KEYS',
    kicker: 'NON-CUSTODIAL SIWS',
    body: 'Authenticate via Sign-In With Solana or inspect any Squads vault read-only. Rebalances enforce a 50 bps slippage cap and preserve a 0.05 SOL fee reserve.',
  },
  {
    id: 'guard',
    kind: 'shield',
    value: '21D',
    kicker: 'PAYROLL LOOKAHEAD',
    body: 'Checks projected payroll gaps within your 21-day lookahead and monitors stablecoin pegs with a 2-observation rule, 5% hysteresis, and VAPID Web Push.',
  },
];

const FEATURE_STEPS = [
  {
    id: 'smooth',
    kicker: '90-DAY PROJECTION',
    title: 'Separate liquid USDC solvency from SOL volatility.',
    cta: 'Learn more',
  },
  {
    id: 'power',
    kicker: 'JUPITER FIX SIZING',
    title: 'Size SOL-to-USDC rebalances with RPC simulation.',
  },
  {
    id: 'notifications',
    kicker: 'RUNWAY GUARD',
    title: 'Catch Day +17 payroll gaps and depeg drift early.',
  },
  {
    id: 'manage',
    kicker: 'WATCH & SOLANA PAY',
    title: 'Monitor Squads vaults read-only or fund via Solana Pay.',
  },
] as const;

const FAQ_ITEMS = [
  {
    q: 'How do I connect my Solana treasury wallet?',
    a: 'Click Get started to open the Wallet Standard connector. Select Phantom, Solflare, Backpack, or any detected browser wallet and approve a non-custodial SIWS message.',
  },
  {
    q: 'What is the difference between Stable Runway and Market Runway?',
    a: 'Stable Runway counts only liquid stablecoins (USDC/USDT) against recurring obligations, while Market Runway includes volatile tokens like SOL at current market prices.',
  },
  {
    q: 'Does Runway ever ask for seed phrases or take custody?',
    a: 'Never. Authentication uses Sign-In With Solana (SIWS) or read-only public addresses in Watch Mode, and every swap is simulated on Solana RPC before your wallet signs.',
  },
  {
    q: 'How does automatic payroll detection work?',
    a: 'Runway scans the trailing 120 days of SPL and SOL outflows to surface recurring salaries, retainers, and infrastructure bills so you can confirm them in one click.',
  },
  {
    q: 'Can I watch a Squads multisig vault without connecting a signer?',
    a: 'Yes. Open Watch Address and paste any 32-byte Solana or Squads vault address to track live balances, stress tests, and payday alerts read-only.',
  },
  {
    q: 'How fast are stress tests and Jupiter rebalance quotes?',
    a: 'Sample-mode simulations run directly in your browser, while live wallet stress tests (−30% SOL drawdowns, 365-day CoinGecko historical replay) and Jupiter rebalance quotes calculate exact USDC sizing via the Runway API.',
  },
  {
    q: 'Can I explore the full dashboard without a wallet?',
    a: 'Yes—click Try sample inside the Connect window or Interactive Sample below to launch the offline reference treasury ($8,000 USDC + 100 SOL) immediately.',
  },
];

const HERO_MARQUEE_ITEMS = [
  'OWN YOUR TREASURY WITH FAST, NON-CUSTODIAL INSIGHTS',
  'SEPARATE USDC SOLVENCY FROM SOL VOLATILITY',
  'SPOT PAYDAY GAPS WEEKS AHEAD',
];

const FOOTER_MARQUEE_ITEMS = [
  'POWERFUL, FAST, AND BUILT FOR YOUR TREASURY',
  'SOLANA TREASURY & PAYROLL INTELLIGENCE',
  'ZERO CUSTODY · SIMULATED REBALANCING',
];

function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export function LandingView({
  onEnterApp,
  onStartWatchFlow,
  onStartSample,
}: {
  onEnterApp: () => void;
  onStartWatchFlow: () => void;
  onStartSample: () => void;
}) {
  const [activeStat, setActiveStat] = useState(0);
  const [activeFeature, setActiveFeature] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const statRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const featureRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    const updateActiveSections = () => {
      const viewportMid = window.innerHeight * 0.36;

      let bestStat = 0;
      let bestStatDist = Infinity;
      statRefs.current.forEach((el, idx) => {
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const center = rect.top + rect.height * 0.5;
        const dist = Math.abs(center - viewportMid);
        if (dist < bestStatDist) {
          bestStatDist = dist;
          bestStat = idx;
        }
      });
      setActiveStat((prev) => (prev === bestStat ? prev : bestStat));

      let bestFeat = 0;
      let bestFeatDist = Infinity;
      featureRefs.current.forEach((el, idx) => {
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const center = rect.top + rect.height * 0.5;
        const dist = Math.abs(center - viewportMid);
        if (dist < bestFeatDist) {
          bestFeatDist = dist;
          bestFeat = idx;
        }
      });
      setActiveFeature((prev) => (prev === bestFeat ? prev : bestFeat));
    };

    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        updateActiveSections();
        raf = 0;
      });
    };

    updateActiveSections();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  const jumpToFeature = (idx: number) => {
    setActiveFeature(idx);
    featureRefs.current[idx]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const jumpToStat = (idx: number) => {
    setActiveStat(idx);
    statRefs.current[idx]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className="lp-page">
      {/* 1. Minimal Dark Header */}
      <header className="lp-header-bar lp-header--dark">
        <div className="lp-header lp-header--left-brand">
          <button
            type="button"
            className="lp-brand-link"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          >
            <RunwayLogo size={32} variant="light" />
            <span>Runway</span>
          </button>

          <div className="lp-header-actions">
            <Link href="/docs" className="lp-header-link" style={{ textDecoration: 'none' }}>
              Docs
            </Link>
            <button type="button" className="lp-header-link" onClick={onStartWatchFlow}>
              Watch
            </button>
            <button type="button" className="lp-header-link lp-header-link--bold" onClick={onEnterApp}>
              Sign in
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* 2. Hands Hero Canvas */}
        <section className="lp-hero">
          <div className="lp-hero-stage-frame">
            <img
              src="/images/hero-hands-1600.webp"
              srcSet="/images/hero-hands-800.webp 800w, /images/hero-hands-1600.webp 1600w"
              sizes="100vw"
              width={1600}
              height={900}
              fetchPriority="high"
              decoding="async"
              alt="Hands framing glowing orbital core"
              className="lp-hero-bg-img"
            />
            <div className="lp-hero-core-glow" aria-hidden="true" />
            <div className="lp-hero-vignette" aria-hidden="true" />

            {/* Crisp vector orbital shimmer + orbiting motes */}
            <svg
              className="lp-hero-orbital-svg"
              viewBox="0 0 800 500"
              fill="none"
              aria-hidden="true"
            >
              <defs>
                <radialGradient id="hero-orb-fade" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0.15" />
                  <stop offset="46%" stopColor="#ffffff" stopOpacity="0.9" />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                </radialGradient>
                <mask id="hero-orb-mask">
                  <rect width="800" height="500" fill="url(#hero-orb-fade)" />
                </mask>
              </defs>
              <g mask="url(#hero-orb-mask)">
                <g className="lp-orbit-spin-cw" style={{ transformOrigin: '400px 250px' }}>
                  <ellipse
                    cx="400"
                    cy="250"
                    rx="178"
                    ry="66"
                    transform="rotate(-29 400 250)"
                    stroke="#ffdca8"
                    strokeOpacity="0.46"
                    strokeWidth="1.25"
                    strokeDasharray="6 10"
                  />
                  <circle cx="556" cy="166" r="2.6" fill="#fff4dc" />
                </g>
                <g className="lp-orbit-spin-ccw" style={{ transformOrigin: '400px 250px' }}>
                  <ellipse
                    cx="400"
                    cy="250"
                    rx="184"
                    ry="68"
                    transform="rotate(31 400 250)"
                    stroke="#ffb86c"
                    strokeOpacity="0.44"
                    strokeWidth="1.15"
                  />
                  <circle cx="242" cy="158" r="2.4" fill="#ffd9a0" />
                </g>
                <g className="lp-orbit-spin-slow" style={{ transformOrigin: '400px 250px' }}>
                  <ellipse
                    cx="400"
                    cy="250"
                    rx="102"
                    ry="210"
                    stroke="#a5b4fc"
                    strokeOpacity="0.32"
                    strokeWidth="1"
                    strokeDasharray="3 8"
                  />
                  <circle cx="400" cy="40" r="2.2" fill="#e0e7ff" />
                </g>
              </g>
            </svg>

            <div className="lp-hero-sparks" aria-hidden="true">
              <span className="lp-hero-spark s1" />
              <span className="lp-hero-spark s2" />
              <span className="lp-hero-spark s3" />
              <span className="lp-hero-spark s4" />
              <span className="lp-hero-spark s5" />
              <span className="lp-hero-spark s6" />
            </div>

            <div className="lp-hero-inner">
              <div className="lp-hero-title-mask">
                <h1 className="lp-hero-title lp-anim-rise">TREASURY</h1>
              </div>

              <p className="lp-hero-sub lp-anim-fade-1">
                Solana treasury &amp; payroll intelligence: separate USDC cash from SOL volatility.
              </p>

              <div className="lp-anim-fade-2">
                <button type="button" className="lp-hero-cta-btn" onClick={onEnterApp}>
                  <span>Get started</span>
                  <ArrowUpRight size={15} className="lp-hero-cta-arrow" />
                </button>
              </div>
            </div>
          </div>

          {/* Periwinkle Marquee Strip at bottom of Hero */}
          <div className="lp-marquee" aria-label="Treasury highlights">
            <div className="lp-marquee-track">
              {[0, 1].map((dup) => (
                <div key={dup} className="lp-marquee-group" aria-hidden={dup === 1}>
                  {HERO_MARQUEE_ITEMS.map((item) => (
                    <span key={item} className="lp-marquee-item">
                      {item} <span className="lp-marquee-dot">•</span>
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </section>

      {/* 3. Matte Obsidian Floating Token Cloud Section */}
      <section id="control" className="lp-dark-cloud">
        <div className="lp-cloud-tokens" aria-hidden="true">
          <span className="lp-token-pill p1">
            <SolanaLogo size={16} /> SOLANA
          </span>
          <span className="lp-token-pill p2 lp-blur">
            <span className="lp-token-dot usdc">$</span> SOLANA PAY
          </span>
          <span className="lp-token-pill p3">
            <span className="lp-token-dot usdc">$</span> USDC
          </span>
          <span className="lp-token-pill p4 lp-blur">
            <span className="lp-token-dot amber">V</span> VAPID PUSH
          </span>
          <span className="lp-token-pill p5 lp-blur">
            <span className="lp-token-dot slate">S</span> SQUADS
          </span>
          <span className="lp-token-pill p6">
            <JupiterLogo size={16} /> JUPITER
          </span>
          <span className="lp-token-pill p7">
            <CoinGeckoLogo size={16} /> COINGECKO
          </span>
          <span className="lp-token-pill p8 lp-blur">
            <span className="lp-token-dot teal">U</span> USDT
          </span>
        </div>

        <h2 className="lp-cloud-title">
          TRACK, PROTECT, AND
          <br />
          MANAGE TREASURY
          <br />
          WITH FULL CONTROL
        </h2>
      </section>

      {/* 4. Sticky Scroll-Synced Isometric Stats Section */}
      <section id="about" className="lp-stats-section">
        <div className="lp-container lp-stats-grid">
          <div className="lp-stats-left">
            <div className="lp-iso-card">
              {STAT_ITEMS.map((item, idx) => (
                <div
                  key={item.id}
                  className={`lp-iso-layer ${activeStat === idx ? 'is-active' : ''}`}
                >
                  <LandingStatIllustration kind={item.kind} />
                </div>
              ))}
            </div>
          </div>

          <div className="lp-stats-right">
            {STAT_ITEMS.map((item, idx) => {
              const isActive = activeStat === idx;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    statRefs.current[idx] = el;
                  }}
                  type="button"
                  className={`lp-stat-block ${isActive ? 'is-active' : ''}`}
                  onClick={() => jumpToStat(idx)}
                >
                  <div className="lp-stat-head">
                    <span className="lp-stat-value">{item.value}</span>
                    <span className="lp-stat-kicker">{item.kicker}</span>
                  </div>
                  <div className="lp-stat-divider" />
                  <p className="lp-stat-body">{item.body}</p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Sticky Scroll-Synced 4-Step Phone Showcase */}
      <section id="features" className="lp-showcase-section">
        <div className="lp-container lp-showcase-grid">
          <div className="lp-step-rail" aria-label="Feature walkthrough steps">
            <div className="lp-step-dots">
              {FEATURE_STEPS.map((step, idx) => (
                <button
                  key={step.id}
                  type="button"
                  aria-label={step.kicker}
                  className={`lp-step-dot ${activeFeature === idx ? 'is-active' : ''}`}
                  onClick={() => jumpToFeature(idx)}
                />
              ))}
            </div>
          </div>

          <div className="lp-showcase-phone-col">
            <div className="lp-showcase-phone-sticky">
              <ShowcaseArtStage activeStep={activeFeature} />
            </div>
          </div>

          <div className="lp-showcase-copy-col">
            {FEATURE_STEPS.map((step, idx) => {
              const isActive = activeFeature === idx;
              return (
                <div
                  key={step.id}
                  ref={(el) => {
                    featureRefs.current[idx] = el;
                  }}
                  className={`lp-feature-step ${isActive ? 'is-active' : ''}`}
                >
                  <span className="lp-feature-kicker">{step.kicker}</span>
                  <h3 className="lp-feature-title">{step.title}</h3>

                  {step.id === 'smooth' && (
                    <div style={{ marginTop: 22 }}>
                      <button type="button" className="lp-dark-btn" onClick={onStartSample}>
                        Learn more
                      </button>
                    </div>
                  )}

                  {step.id === 'power' && (
                    <div className="lp-protocol-row" aria-label="Supported ecosystem">
                      <span className="lp-proto-badge">
                        <SolanaLogo size={28} />
                      </span>
                      <span className="lp-proto-badge">
                        <JupiterLogo size={28} />
                      </span>
                      <span className="lp-proto-badge">
                        <CoinGeckoLogo size={28} />
                      </span>
                    </div>
                  )}

                  {step.id === 'notifications' && (
                    <button
                      type="button"
                      className="lp-micro-card"
                      onClick={onStartSample}
                    >
                      <span className="lp-micro-icon">
                        <Bell size={16} />
                      </span>
                      <span className="lp-micro-text">
                        <strong>Payday Alert (Day +17)</strong>
                        <span>−$4,500 USDC shortfall</span>
                      </span>
                      <ChevronRight size={15} className="lp-micro-chev" />
                    </button>
                  )}

                  {step.id === 'manage' && (
                    <button
                      type="button"
                      className="lp-micro-card lp-micro-card--wide"
                      onClick={onStartWatchFlow}
                    >
                      <span className="lp-micro-text">
                        <span className="lp-micro-sub">SOL + USDC • Treasury</span>
                        <strong className="lp-micro-big">$23,000</strong>
                        <span className="lp-micro-green">52.4d Market · 18.2d Stable</span>
                      </span>
                      <span className="lp-micro-badge">
                        <ShieldCheck size={16} />
                      </span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. FAQ Accordion Section */}
      <section id="faq" className="lp-faq-section">
        <div className="lp-container lp-faq-grid">
          <div className="lp-faq-left">
            <span className="lp-feature-kicker">FAQ</span>
            <h2 className="lp-faq-title" style={{ marginTop: 10 }}>
              Got Questions? Find
              <br />
              Answers Here!
            </h2>
            <p className="lp-faq-sub">
              Clear answers on non-custodial SIWS access, stablecoin runway math, and Jupiter swaps.
            </p>
            <div className="lp-faq-actions">
              <button type="button" className="lp-dark-btn" style={{ marginTop: 0 }} onClick={onEnterApp}>
                Open Dashboard
              </button>
              <Link href="/docs" className="lp-faq-docs-link">
                Read Docs <ArrowUpRight size={14} />
              </Link>
            </div>
          </div>

          <div className="lp-faq-list">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className={`lp-faq-item ${isOpen ? 'is-open' : ''}`}>
                  <button
                    type="button"
                    className="lp-faq-trigger"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                  >
                    <span>{item.q}</span>
                    <span className="lp-faq-chev-badge" aria-hidden="true">
                      <ChevronDown size={14} className="lp-faq-chev" />
                    </span>
                  </button>
                  <div className="lp-faq-panel">
                    <div className="lp-faq-answer">{item.a}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
      </main>

      {/* 7. Bottom Periwinkle Marquee + Matte Dark Footer */}
      <footer className="lp-footer">
        <div className="lp-marquee" aria-label="Runway summary ticker">
          <div className="lp-marquee-track">
            {[0, 1].map((dup) => (
              <div key={dup} className="lp-marquee-group" aria-hidden={dup === 1}>
                {FOOTER_MARQUEE_ITEMS.map((item) => (
                  <span key={item} className="lp-marquee-item">
                    {item} <span className="lp-marquee-dot">•</span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>

        <div className="lp-footer-body">
          <div className="lp-footer-top">
            <div className="lp-footer-kicker">RUNWAY TREASURY</div>
            <div className="lp-footer-headline">
              <a
                href="https://www.coingecko.com"
                target="_blank"
                rel="noreferrer"
                style={{ color: '#ffffff', textDecoration: 'underline', textUnderlineOffset: 4 }}
              >
                Data by CoinGecko
              </a>{' '}
              · Built for Solana
            </div>
            <nav className="lp-footer-nav" aria-label="Footer navigation">
              <button type="button" onClick={() => scrollToId('about')}>
                Overview
              </button>
              <button type="button" onClick={() => scrollToId('features')}>
                Features
              </button>
              <button type="button" onClick={onStartWatchFlow}>
                Watch Vault
              </button>
              <button type="button" onClick={onStartSample}>
                Sample Demo
              </button>
              <button type="button" onClick={() => scrollToId('faq')}>
                FAQ
              </button>
              <Link href="/docs" className="lp-footer-link">
                Docs
              </Link>
            </nav>
          </div>

          <div className="lp-footer-divider" />

          <div className="lp-footer-pills">
            <button type="button" className="lp-footer-pill" onClick={onEnterApp}>
              <Lock size={14} /> OPEN DASHBOARD
            </button>
            <button type="button" className="lp-footer-pill" onClick={onStartWatchFlow}>
              <ArrowUpRight size={14} /> WATCH ADDRESS
            </button>
            <button type="button" className="lp-footer-pill" onClick={onStartSample}>
              <ArrowUpRight size={14} /> INTERACTIVE SAMPLE
            </button>
            <button
              type="button"
              className="lp-footer-pill"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            >
              <ArrowUpRight size={14} /> BACK TO TOP
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
