'use client';

import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, Lock, PlayCircle } from 'lucide-react';
import { AtmosphereCardArt } from '../components/AtmosphereCardArt.tsx';
import {
  CoinGeckoLogo,
  JupiterLogo,
  RunwayLogo,
  RunwayWatermark,
  SolanaLogo,
} from '../components/BrandLogo.tsx';
import { DotMatrixText } from '../components/DotMatrixText.tsx';
import { ScrollProgressHairline, ScrollReveal } from '../components/ScrollReveal.tsx';
import { SculpturalHorizon } from '../components/SculpturalHorizon.tsx';

type ShowcaseMode = 'baseline' | 'stress' | 'swapped';
type LandingNavId = 'about' | 'features' | 'preview' | 'testimonials';

const SHOWCASE_DATA: Record<
  ShowcaseMode,
  {
    label: string;
    subtitle: string;
    statusChip: 'critical' | 'watch';
    statusText: string;
    stableDays: string;
    marketDays: string;
    underfunded: string;
    exposurePct: number;
    stablePct: number;
    usdcVal: string;
    solVal: string;
    pathD: string;
    markerX: number;
    markerY: number;
    paydayStatus: string;
    note: string;
  }
> = {
  baseline: {
    label: 'Default Treasury',
    subtitle: '8,000 USDC + 100 SOL @ $150 · $13,370.54 monthly burn',
    statusChip: 'critical',
    statusText: 'Action needed',
    stableDays: '18.2D',
    marketDays: '52.4D',
    underfunded: 'DAY +17',
    exposurePct: 65.2,
    stablePct: 34.8,
    usdcVal: '$8,000',
    solVal: '$15,000 (100 SOL)',
    pathD: 'M 12 40 L 66 54 L 114 64 L 154 76 L 194 96 L 260 108',
    markerX: 154,
    markerY: 76,
    paydayStatus: 'Shortfall -$4,500 on Day +17',
    note: 'Liquid stablecoins run short on Day +17 before the next payroll batch, while volatile SOL exceeds policy limits.',
  },
  stress: {
    label: 'SOL -30% Drop',
    subtitle: 'SOL drops $150 -> $105 · Stablecoin buffer unchanged',
    statusChip: 'critical',
    statusText: 'Action needed',
    stableDays: '18.2D',
    marketDays: '42.1D',
    underfunded: 'DAY +17',
    exposurePct: 56.8,
    stablePct: 43.2,
    usdcVal: '$8,000',
    solVal: '$10,500 (100 SOL)',
    pathD: 'M 12 40 L 66 54 L 114 64 L 154 76 L 194 96 L 260 108',
    markerX: 154,
    markerY: 76,
    paydayStatus: 'Shortfall -$4,500 on Day +17',
    note: 'Market drawdowns never distort Stable Runway, letting your team see guaranteed cash coverage even when SOL falls 30%.',
  },
  swapped: {
    label: 'After Rebalance',
    subtitle: '61.67 SOL converted to USDC · Policy cap restored',
    statusChip: 'watch',
    statusText: 'Protected',
    stableDays: '39.3D',
    marketDays: '52.4D',
    underfunded: 'DAY +31',
    exposurePct: 25.0,
    stablePct: 75.0,
    usdcVal: '$17,250',
    solVal: '$5,750 (38.3 SOL)',
    pathD: 'M 12 18 L 88 30 L 160 44 L 240 60 L 292 76 L 368 94',
    markerX: 292,
    markerY: 76,
    paydayStatus: 'Funded through Day +31',
    note: 'Rebalancing converts volatile token exposure into guaranteed stablecoin payroll buffer without changing total treasury value.',
  },
};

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
  const [scrollY, setScrollY] = useState(0);
  const [activeNav, setActiveNav] = useState<LandingNavId>('about');
  const [activeShowcase, setActiveShowcase] = useState<ShowcaseMode>('baseline');

  useEffect(() => {
    let raf = 0;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const onScroll = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        const y = window.scrollY;
        if (!reduceMotion) {
          setScrollY(Math.min(540, y));
        }
        const offset = y + 200;
        const testTop = document.getElementById('testimonials')?.offsetTop ?? Infinity;
        const prevTop = document.getElementById('preview')?.offsetTop ?? Infinity;
        const featTop = document.getElementById('features')?.offsetTop ?? Infinity;
        if (offset >= testTop) setActiveNav('testimonials');
        else if (offset >= prevTop) setActiveNav('preview');
        else if (offset >= featTop) setActiveNav('features');
        else setActiveNav('about');
        raf = 0;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  const heroParallaxY = -(scrollY * 0.16);
  const heroOpacity = Math.max(0.25, 1 - scrollY / 560);
  const activeData = SHOWCASE_DATA[activeShowcase];

  return (
    <div className="ms-page">
      <ScrollProgressHairline />

      {/* Simple Centered Navbar */}
      <div className="ms-nav-wrap">
        <header className="ms-nav">
          <button
            type="button"
            className="ms-brand-btn"
            aria-label="Runway Treasury Home"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          >
            <RunwayLogo size={26} />
            <span>RUNWAY</span>
          </button>

          <nav className="ms-nav-links" aria-label="Landing navigation">
            <button
              type="button"
              className={`ms-nav-link ${activeNav === 'about' ? 'active' : ''}`}
              onClick={() => scrollToId('about')}
            >
              About
            </button>
            <button
              type="button"
              className={`ms-nav-link ${activeNav === 'features' ? 'active' : ''}`}
              onClick={() => scrollToId('features')}
            >
              Features
            </button>
            <button
              type="button"
              className={`ms-nav-link ${activeNav === 'preview' ? 'active' : ''}`}
              onClick={() => scrollToId('preview')}
            >
              Preview
            </button>
            <button
              type="button"
              className={`ms-nav-link ${activeNav === 'testimonials' ? 'active' : ''}`}
              onClick={() => scrollToId('testimonials')}
            >
              Testimonials
            </button>
          </nav>

          <button type="button" className="ms-nav-cta" onClick={onEnterApp}>
            Launch App <ArrowUpRight size={14} />
          </button>
        </header>
      </div>

      {/* 1. Hero Section */}
      <section className="ms-hero">
        <SculpturalHorizon />

        <div
          className="ms-hero-center"
          style={{
            transform: `translate3d(0, ${heroParallaxY}px, 0)`,
            opacity: heroOpacity,
          }}
        >
          <div className="ms-trust-cluster ms-hero-stagger-1">
            <span className="ms-trust-sol">
              <SolanaLogo size={20} />
              <span>SOLANA</span>
            </span>
            <span className="ms-trust-sep" aria-hidden="true" />
            <span className="ms-trust-label">Treasury &amp; Payroll Intelligence</span>
          </div>

          <div className="ms-hero-stagger-2">
            <DotMatrixText lines={['Know Your True', 'Payroll Runway']} />
          </div>

          <p className="ms-hero-sub ms-hero-stagger-3">
            Separate liquid USDC from SOL volatility—so payroll never wakes up short.
          </p>

          <div className="ms-hero-actions ms-hero-stagger-4">
            <button type="button" className="ms-white-cta" onClick={onEnterApp}>
              Open Dashboard
            </button>
            <button type="button" className="ms-ghost-cta" onClick={onStartSample}>
              <PlayCircle size={15} /> Explore Interactive Demo
            </button>
          </div>
        </div>

        <div className="ms-hero-metrics">
          <div className="ms-metric-item">
            <span className="ms-metric-glyph">&lt;</span>
            <span className="ms-metric-val">18.2d</span>
            <span className="ms-metric-label">Stable Payroll Coverage</span>
          </div>
          <div className="ms-metric-item">
            <span className="ms-metric-glyph">%</span>
            <span className="ms-metric-val">120d</span>
            <span className="ms-metric-label">Automatic Transfer Scan</span>
          </div>
          <div className="ms-metric-item">
            <span className="ms-metric-glyph">*</span>
            <span className="ms-metric-val">21d</span>
            <span className="ms-metric-label">Early Payday Warning</span>
          </div>
          <div className="ms-metric-item">
            <span className="ms-metric-glyph">#</span>
            <span className="ms-metric-val">0 Keys</span>
            <span className="ms-metric-label">Non-Custodial Security</span>
          </div>
        </div>
      </section>

      {/* 2. Built-On Moving Logo Marquee (Pure Logos Only, Zero Text) */}
      <section
        id="built-on"
        className="built-strip-section"
        aria-label="Solana, CoinGecko, and Jupiter logos"
      >
        <div className="built-marquee">
          <div className="built-marquee-track">
            <div className="built-marquee-group">
              <span className="built-logo-slot" title="Solana">
                <SolanaLogo size={42} />
              </span>
              <span className="built-logo-slot" title="CoinGecko">
                <CoinGeckoLogo size={42} />
              </span>
              <span className="built-logo-slot" title="Jupiter">
                <JupiterLogo size={42} />
              </span>
              <span className="built-logo-slot" title="Solana">
                <SolanaLogo size={42} />
              </span>
              <span className="built-logo-slot" title="CoinGecko">
                <CoinGeckoLogo size={42} />
              </span>
              <span className="built-logo-slot" title="Jupiter">
                <JupiterLogo size={42} />
              </span>
            </div>
            <div className="built-marquee-group" aria-hidden="true">
              <span className="built-logo-slot">
                <SolanaLogo size={42} />
              </span>
              <span className="built-logo-slot">
                <CoinGeckoLogo size={42} />
              </span>
              <span className="built-logo-slot">
                <JupiterLogo size={42} />
              </span>
              <span className="built-logo-slot">
                <SolanaLogo size={42} />
              </span>
              <span className="built-logo-slot">
                <CoinGeckoLogo size={42} />
              </span>
              <span className="built-logo-slot">
                <JupiterLogo size={42} />
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Product About Section */}
      <section id="about" className="saas-section saas-section--ambient">
        <div className="saas-container">
          <div className="saas-head saas-head--center">
            <span className="saas-kicker">About Runway</span>
            <div style={{ marginTop: 18 }}>
              <DotMatrixText
                lines={['Why Wallets Hide', 'Payroll Risk']}
                as="h2"
                size="section"
                align="center"
              />
            </div>
            <p className="saas-lead">
              Portfolio trackers blend stablecoins and volatile SOL into one number. Runway isolates
              liquid USDC coverage, detects recurring team payroll, and spots shortfalls early.
            </p>
            <div className="row" style={{ gap: 12, marginTop: 22, justifyContent: 'center' }}>
              <button type="button" className="ms-white-cta" onClick={onStartWatchFlow}>
                Watch Any Wallet
              </button>
              <button type="button" className="ms-ghost-cta" onClick={() => scrollToId('preview')}>
                Workspace Preview
              </button>
            </div>
          </div>

          <div className="st-cards-grid">
            <ScrollReveal delayMs={0} variant="up">
              <article className="st-art-card">
                <AtmosphereCardArt scene="orbit" />
                <div className="st-art-card-veil" />
                <div className="st-art-card-top">
                  <h3 className="st-art-card-title">Blended Balance</h3>
                  <p className="st-art-card-desc">
                    Hides market risk inside one total.
                  </p>
                </div>
                <div className="st-art-card-foot">
                  <span className="mono muted" style={{ fontSize: '0.72rem' }}>
                    TRACKER VIEW
                  </span>
                  <strong className="mono" style={{ fontSize: '1.15rem', color: 'var(--text-muted)' }}>
                    $23,000
                  </strong>
                </div>
              </article>
            </ScrollReveal>

            <ScrollReveal delayMs={90} variant="up">
              <article className="st-art-card">
                <AtmosphereCardArt scene="thruster" />
                <div className="st-art-card-veil" />
                <div className="st-art-card-top">
                  <h3 className="st-art-card-title">Stables Alone</h3>
                  <p className="st-art-card-desc">
                    Liquid USDC coverage excluding volatile SOL.
                  </p>
                </div>
                <div className="st-art-card-foot">
                  <span className="mono muted" style={{ fontSize: '0.72rem' }}>
                    TRUE SOLVENCY
                  </span>
                  <strong className="mono" style={{ fontSize: '1.15rem', color: '#34d399' }}>
                    18.2 DAYS
                  </strong>
                </div>
              </article>
            </ScrollReveal>

            <ScrollReveal delayMs={180} variant="up">
              <article className="st-art-card">
                <AtmosphereCardArt scene="monoliths" />
                <div className="st-art-card-veil" />
                <div className="st-art-card-top">
                  <h3 className="st-art-card-title">Payday Alert</h3>
                  <p className="st-art-card-desc">
                    Spots payroll deficits weeks ahead.
                  </p>
                </div>
                <div className="st-art-card-foot">
                  <span className="mono muted" style={{ fontSize: '0.72rem' }}>
                    DAY +17 FIX
                  </span>
                  <strong className="mono" style={{ fontSize: '1.15rem', color: '#fca5a5' }}>
                    −$4,500
                  </strong>
                </div>
              </article>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* 4. Features Section */}
      <section id="features" className="saas-section saas-section--cosmos">
        <div className="saas-container">
          <div className="saas-head saas-head--center">
            <span className="saas-kicker">Features</span>
            <div style={{ marginTop: 18 }}>
              <DotMatrixText
                lines={['Built For', 'On-Chain Finance']}
                as="h2"
                size="section"
                align="center"
              />
            </div>
            <p className="saas-lead">
              Six minimal tools built for Solana finance teams to detect burn, stress-test reserves,
              and protect upcoming paydays.
            </p>
          </div>

          <div className="st-cards-grid">
            <ScrollReveal delayMs={0} variant="up">
              <article className="st-art-card">
                <AtmosphereCardArt scene="orbit" />
                <div className="st-art-card-veil" />
                <div className="st-art-card-top">
                  <h3 className="st-art-card-title">Auto Payroll Detection</h3>
                  <p className="st-art-card-desc">
                    Detects recurring salaries from 120d wallet history.
                  </p>
                </div>
                <div className="st-art-card-foot">
                  <span className="mono muted" style={{ fontSize: '0.72rem' }}>
                    01 · DISCOVERY
                  </span>
                </div>
              </article>
            </ScrollReveal>

            <ScrollReveal delayMs={75} variant="up">
              <article className="st-art-card">
                <AtmosphereCardArt scene="thruster" />
                <div className="st-art-card-veil" />
                <div className="st-art-card-top">
                  <h3 className="st-art-card-title">Stablecoin Solvency</h3>
                  <p className="st-art-card-desc">
                    Isolates USDC buffer from volatile SOL exposure.
                  </p>
                </div>
                <div className="st-art-card-foot">
                  <span className="mono muted" style={{ fontSize: '0.72rem' }}>
                    02 · SOLVENCY
                  </span>
                </div>
              </article>
            </ScrollReveal>

            <ScrollReveal delayMs={150} variant="up">
              <article className="st-art-card">
                <AtmosphereCardArt scene="monoliths" />
                <div className="st-art-card-veil" />
                <div className="st-art-card-top">
                  <h3 className="st-art-card-title">90-Day Projection</h3>
                  <p className="st-art-card-desc">
                    Pinpoints the exact date cash reserves dip short.
                  </p>
                </div>
                <div className="st-art-card-foot">
                  <span className="mono muted" style={{ fontSize: '0.72rem' }}>
                    03 · TIMELINE
                  </span>
                </div>
              </article>
            </ScrollReveal>

            <ScrollReveal delayMs={225} variant="up">
              <article className="st-art-card">
                <AtmosphereCardArt scene="horizon" />
                <div className="st-art-card-veil" />
                <div className="st-art-card-top">
                  <h3 className="st-art-card-title">Crash Stress Lab</h3>
                  <p className="st-art-card-desc">
                    Test −30% SOL shocks against historical market candles.
                  </p>
                </div>
                <div className="st-art-card-foot">
                  <span className="mono muted" style={{ fontSize: '0.72rem' }}>
                    04 · STRESS TEST
                  </span>
                </div>
              </article>
            </ScrollReveal>

            <ScrollReveal delayMs={300} variant="up">
              <article className="st-art-card">
                <AtmosphereCardArt scene="pulse" />
                <div className="st-art-card-veil" />
                <div className="st-art-card-top">
                  <h3 className="st-art-card-title">Depeg &amp; Fix Quotes</h3>
                  <p className="st-art-card-desc">
                    Real-time alerts paired with exact swap sizing.
                  </p>
                </div>
                <div className="st-art-card-foot">
                  <span className="mono muted" style={{ fontSize: '0.72rem' }}>
                    05 · GUARD
                  </span>
                </div>
              </article>
            </ScrollReveal>

            <ScrollReveal delayMs={375} variant="up">
              <article className="st-art-card">
                <AtmosphereCardArt scene="vault" />
                <div className="st-art-card-veil" />
                <div className="st-art-card-top">
                  <h3 className="st-art-card-title">Zero-Custody Access</h3>
                  <p className="st-art-card-desc">
                    Monitor read-only or sign in without storing keys.
                  </p>
                </div>
                <div className="st-art-card-foot">
                  <span className="mono muted" style={{ fontSize: '0.72rem' }}>
                    06 · ACCESS
                  </span>
                </div>
              </article>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* 5. Clean Product Screenshot Section */}
      <section id="preview" className="saas-section saas-section--ambient">
        <div className="saas-container">
          <div className="saas-head saas-head--center">
            <span className="saas-kicker">Product Preview</span>
            <div style={{ marginTop: 18 }}>
              <DotMatrixText
                lines={['Inside The', 'Runway Workspace']}
                as="h2"
                size="section"
                align="center"
              />
            </div>
            <p className="saas-lead">
              A live look inside the dashboard. Toggle scenarios below to inspect how stablecoin
              runway, stress tests, and rebalance fixes respond.
            </p>
          </div>

          <ScrollReveal delayMs={100} variant="scale">
            <div className="shot-window">
              {/* Clean App Window Chrome */}
              <div className="shot-chrome">
                <div className="shot-dots" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </div>

                <div className="shot-url">
                  <Lock size={11} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                  runway.treasury / overview
                </div>

                <div className="shot-tabs" role="tablist" aria-label="Workspace screenshot scenario">
                  {(['baseline', 'stress', 'swapped'] as const).map((key) => {
                    const item = SHOWCASE_DATA[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={activeShowcase === key}
                        className={`shot-tab ${activeShowcase === key ? 'active' : ''}`}
                        onClick={() => setActiveShowcase(key)}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Miniature App Workspace Screen */}
              <div className="shot-body">
                <div className="shot-app-bar">
                  <div className="row" style={{ gap: 10 }}>
                    <RunwayLogo size={20} />
                    <strong style={{ fontSize: '0.88rem', color: '#ffffff' }}>
                      Runway Overview · Example Treasury Vault
                    </strong>
                    <SolanaLogo size={15} />
                  </div>
                  <div className="row" style={{ gap: 10 }}>
                    <span className="mono muted" style={{ fontSize: '0.72rem' }}>
                      {activeData.subtitle}
                    </span>
                    <span className={`chip ${activeData.statusChip}`}>{activeData.statusText}</span>
                  </div>
                </div>

                {/* Top KPI Strip */}
                <div className="inst-wall" style={{ border: '1px solid rgba(255,255,255,0.1)' }}>
                  <div className="inst-wall-cell">
                    <div className="muted mono" style={{ fontSize: '0.7rem' }}>
                      STABLE RUNWAY
                    </div>
                    <div style={{ marginTop: 8 }}>
                      <DotMatrixText
                        lines={[activeData.stableDays]}
                        as="h3"
                        size="kpi"
                        align="left"
                        color="#34d399"
                      />
                    </div>
                  </div>
                  <div className="inst-wall-cell">
                    <div className="muted mono" style={{ fontSize: '0.7rem' }}>
                      MARKET RUNWAY
                    </div>
                    <div style={{ marginTop: 8 }}>
                      <DotMatrixText
                        lines={[activeData.marketDays]}
                        as="h3"
                        size="kpi"
                        align="left"
                        color="#c2b8de"
                      />
                    </div>
                  </div>
                  <div className="inst-wall-cell">
                    <div className="muted mono" style={{ fontSize: '0.7rem' }}>
                      FUNDED THROUGH
                    </div>
                    <div style={{ marginTop: 8 }}>
                      <DotMatrixText
                        lines={[activeData.underfunded]}
                        as="h3"
                        size="kpi"
                        align="left"
                        color="#e6aeb9"
                      />
                    </div>
                  </div>
                </div>

                {/* Split: Projection Chart + Vault & Payday Schedule */}
                <div className="shot-subgrid">
                  <div className="shot-panel">
                    <div className="between mono muted" style={{ fontSize: '0.72rem', marginBottom: 10 }}>
                      <span>90-DAY STABLE CASH-FLOW PROJECTION</span>
                      <span>
                        STABLE {activeData.stablePct.toFixed(1)}% · VOLATILE {activeData.exposurePct.toFixed(1)}%
                      </span>
                    </div>
                    <svg
                      viewBox="0 0 400 116"
                      style={{
                        width: '100%',
                        height: 'auto',
                        display: 'block',
                        border: '1px solid rgba(255,255,255,0.08)',
                        background: '#050609',
                      }}
                    >
                      <line
                        x1="10"
                        y1="76"
                        x2="390"
                        y2="76"
                        stroke="#ef4444"
                        strokeDasharray="3 3"
                        strokeOpacity="0.6"
                      />
                      <path
                        d={activeData.pathD}
                        fill="none"
                        stroke="#34d399"
                        strokeWidth="2.4"
                        style={{ transition: 'd 0.45s cubic-bezier(0.16, 1, 0.3, 1)' }}
                      />
                      <circle cx={activeData.markerX} cy={activeData.markerY} r="4.5" fill="#ef4444" />
                    </svg>
                    <p className="muted" style={{ fontSize: '0.8rem', margin: '10px 0 0' }}>
                      {activeData.note}
                    </p>
                  </div>

                  <div
                    className="shot-panel"
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 14,
                    }}
                  >
                    <div>
                      <div className="mono muted" style={{ fontSize: '0.7rem', marginBottom: 8 }}>
                        TREASURY HOLDINGS &amp; NEXT PAYDAY
                      </div>
                      <div className="shot-list-row">
                        <span className="muted">USDC Liquid Buffer</span>
                        <strong className="mono" style={{ color: '#34d399' }}>
                          {activeData.usdcVal}
                        </strong>
                      </div>
                      <div className="shot-list-row">
                        <span className="muted">Volatile Reserve (SOL)</span>
                        <strong className="mono">{activeData.solVal}</strong>
                      </div>
                      <div className="shot-list-row">
                        <span className="muted">Monthly Burn Rate</span>
                        <strong className="mono">$13,370.54</strong>
                      </div>
                      <div className="shot-list-row">
                        <span className="muted">Payroll Alert Status</span>
                        <strong
                          className="mono"
                          style={{
                            color: activeData.statusChip === 'critical' ? '#fca5a5' : '#fde68a',
                          }}
                        >
                          {activeData.paydayStatus}
                        </strong>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="plate-action plate-action--solid"
                      onClick={onStartSample}
                    >
                      <span>Open Interactive Workspace</span>
                      <ArrowRight size={15} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* 6. Testimonials Section */}
      <section id="testimonials" className="saas-section saas-section--cosmos">
        <div className="saas-container">
          <div className="saas-head saas-head--center">
            <span className="saas-kicker">Testimonials</span>
            <div style={{ marginTop: 18 }}>
              <DotMatrixText
                lines={['Trusted By', 'Solana Teams']}
                as="h2"
                size="section"
                align="center"
              />
            </div>
            <p className="saas-lead">
              How treasury leads, operations heads, and protocol founders keep every upcoming payroll
              funded and calm.
            </p>
          </div>

          <div className="st-cards-grid">
            <ScrollReveal delayMs={0} variant="up">
              <article className="st-art-card st-art-card--compact">
                <AtmosphereCardArt scene="orbit" subtle />
                <div className="st-art-card-veil" />
                <div className="st-art-card-top">
                  <h3 className="st-art-card-title">Driftwood Labs</h3>
                  <p className="st-art-card-quote">
                    &ldquo;Spotted a payroll gap 18 days ahead and sized our USDC rebalance in
                    seconds.&rdquo;
                  </p>
                </div>
                <div className="st-art-card-foot">
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.86rem', color: '#ffffff' }}>
                      Rohan Kulkarni
                    </div>
                    <div className="mono muted" style={{ fontSize: '0.7rem', marginTop: 2 }}>
                      Treasury Lead
                    </div>
                  </div>
                  <div className="testi-avatar">RK</div>
                </div>
              </article>
            </ScrollReveal>

            <ScrollReveal delayMs={90} variant="up">
              <article className="st-art-card st-art-card--compact">
                <AtmosphereCardArt scene="thruster" subtle />
                <div className="st-art-card-veil" />
                <div className="st-art-card-top">
                  <h3 className="st-art-card-title">Northstar Validator</h3>
                  <p className="st-art-card-quote">
                    &ldquo;Watch Mode lets ops track our Squads payroll read-only without touching
                    keys.&rdquo;
                  </p>
                </div>
                <div className="st-art-card-foot">
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.86rem', color: '#ffffff' }}>
                      Elena Sorokina
                    </div>
                    <div className="mono muted" style={{ fontSize: '0.7rem', marginTop: 2 }}>
                      Head of Ops
                    </div>
                  </div>
                  <div className="testi-avatar">ES</div>
                </div>
              </article>
            </ScrollReveal>

            <ScrollReveal delayMs={180} variant="up">
              <article className="st-art-card st-art-card--compact">
                <AtmosphereCardArt scene="monoliths" subtle />
                <div className="st-art-card-veil" />
                <div className="st-art-card-top">
                  <h3 className="st-art-card-title">Kestrel Protocol</h3>
                  <p className="st-art-card-quote">
                    &ldquo;Historical SOL stress replay replaced three treasury spreadsheets
                    overnight.&rdquo;
                  </p>
                </div>
                <div className="st-art-card-foot">
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.86rem', color: '#ffffff' }}>
                      Marcus Chen
                    </div>
                    <div className="mono muted" style={{ fontSize: '0.7rem', marginTop: 2 }}>
                      Co-Founder
                    </div>
                  </div>
                  <div className="testi-avatar">MC</div>
                </div>
              </article>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* 7. Closing Get Started Section */}
      <section className="ms-closing">
        <SculpturalHorizon variant="closing" />
        <ScrollReveal variant="up">
          <div
            style={{
              position: 'relative',
              zIndex: 5,
              maxWidth: 780,
              margin: '0 auto',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 20,
            }}
          >
            <span className="saas-kicker">Get Started</span>
            <DotMatrixText lines={['Protect Every', 'Payday Ahead']} as="h2" />
            <p className="ms-hero-sub" style={{ marginTop: 4 }}>
              Paste any Solana address in Watch Mode to inspect live payroll runway in seconds, or
              explore the interactive demo workspace immediately.
            </p>
            <div className="ms-hero-actions" style={{ marginTop: 10 }}>
              <button type="button" className="ms-white-cta" onClick={onEnterApp}>
                Open Dashboard
              </button>
              <button type="button" className="ms-ghost-cta" onClick={onStartWatchFlow}>
                Watch Address
              </button>
            </div>
          </div>
        </ScrollReveal>
      </section>

      {/* 8. Standalone Rounded Dark Footer Below Get Started */}
      <footer className="st-footer-shell">
        <ScrollReveal variant="fade">
          <div className="st-footer-card">
            <div className="st-footer-watermark" aria-hidden="true">
              <RunwayWatermark size={235} />
            </div>

            <div className="st-footer-main">
              <div className="st-footer-left">
                <div className="st-footer-brand-row">
                  <RunwayLogo size={34} />
                  <span className="st-footer-wordmark">runway</span>
                </div>
                <p className="st-footer-tagline">
                  Separate liquid USDC solvency from SOL volatility—so team payroll stays protected.
                </p>
                <div className="st-footer-status">
                  <span className="st-footer-dot" aria-hidden="true" />
                  <SolanaLogo size={14} />
                  <span>SOLANA TREASURY MONITOR</span>
                </div>
              </div>

              <div className="st-footer-cols">
                <nav className="st-footer-col" aria-label="Product links">
                  <div className="st-footer-col-title">Product</div>
                  <button
                    type="button"
                    className="st-footer-link"
                    onClick={() => scrollToId('about')}
                  >
                    About
                  </button>
                  <button
                    type="button"
                    className="st-footer-link"
                    onClick={() => scrollToId('features')}
                  >
                    Features
                  </button>
                  <button
                    type="button"
                    className="st-footer-link"
                    onClick={() => scrollToId('preview')}
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    className="st-footer-link"
                    onClick={() => scrollToId('testimonials')}
                  >
                    Testimonials
                  </button>
                </nav>

                <nav className="st-footer-col" aria-label="Workspace links">
                  <div className="st-footer-col-title">Workspace</div>
                  <button type="button" className="st-footer-link" onClick={onEnterApp}>
                    Open Dashboard <ArrowUpRight size={13} />
                  </button>
                  <button type="button" className="st-footer-link" onClick={onStartWatchFlow}>
                    Watch Wallet <ArrowUpRight size={13} />
                  </button>
                  <button type="button" className="st-footer-link" onClick={onStartSample}>
                    Interactive Demo <ArrowUpRight size={13} />
                  </button>
                </nav>
              </div>
            </div>

            <div className="st-footer-meta">
              <div className="st-footer-meta-left">
                <SolanaLogo size={15} />
                <span>Solana · Data by CoinGecko</span>
              </div>
              <div>Runway metrics computed by Runway Treasury</div>
            </div>
          </div>
        </ScrollReveal>
      </footer>
    </div>
  );
}
