'use client';

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Coins,
  Download,
  FileText,
  Flame,
  MoreVertical,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react';
import {
  buildExecutiveBrief,
  buildTreasuryReportCsv,
  DAYS_PER_MONTH,
} from '@runway/engine';
import { AssetLogo } from '../components/AssetLogo.tsx';
import { CoinGeckoAttribution, RunwayWatermark } from '../components/BrandLogo.tsx';
import { ProjectionChart } from '../components/ProjectionChart.tsx';
import type { TreasuryAppState, WhyExplanation } from '../lib/types.ts';

function fmtDays(days: number | null): string {
  if (days === null) return 'No obligations';
  return `${days.toFixed(1)} days`;
}

export function HomeView({
  state,
  onOpenWhy,
  onFixAlert,
  onGoObligations,
  onGoStress,
}: {
  state: TreasuryAppState;
  onOpenWhy: (why: WhyExplanation) => void;
  onFixAlert: (alertId?: string) => void;
  onGoObligations: () => void;
  onGoStress: () => void;
}) {
  const { snapshot, alerts, dataQuality, attribution } = state;
  const [horizonDays, setHorizonDays] = useState<7 | 30 | 90>(90);
  const [ledgerTab, setLedgerTab] = useState<'holdings' | 'schedule'>('holdings');
  const [bucketFilter, setBucketFilter] = useState<'all' | 'stable' | 'volatile'>('all');
  const [showBrief, setShowBrief] = useState(false);

  const brief = useMemo(
    () => buildExecutiveBrief(snapshot, state.obligations, state.revenues),
    [snapshot, state.obligations, state.revenues],
  );

  const handleExportCsv = () => {
    const csv = buildTreasuryReportCsv(snapshot, state.obligations, state.revenues);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `runway-treasury-report-${snapshot.asOfDate}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const topAlert =
    alerts.find((a) => a.status === 'OPEN' && a.severity === 'CRITICAL') ??
    alerts.find((a) => a.status === 'OPEN');

  const upcomingEvents = useMemo(
    () => snapshot.cashflow.stableSeries.filter((pt) => pt.events.length > 0).slice(0, 5),
    [snapshot.cashflow.stableSeries],
  );

  const filteredHoldings = useMemo(
    () =>
      snapshot.valuation.items.filter((h) => {
        if (bucketFilter === 'stable') return !h.excludedFromLiquid && h.isStablecoin;
        if (bucketFilter === 'volatile') return !h.excludedFromLiquid && !h.isStablecoin;
        return true;
      }),
    [snapshot.valuation.items, bucketFilter],
  );

  const openWhyStable = () =>
    onOpenWhy({
      title: 'Stable runway (days)',
      valueDisplay: fmtDays(snapshot.runway.stableDays),
      formula: `(STABLE / gross_burn) × ${DAYS_PER_MONTH}`,
      inputs: [
        { label: 'Allow-listed STABLE', value: `$${snapshot.valuation.stableUsd.toLocaleString()}` },
        { label: 'Gross monthly burn', value: `$${snapshot.burn.grossBurnMonthlyUsd.toFixed(2)} / mo` },
        { label: 'Days per month', value: String(DAYS_PER_MONTH) },
      ],
      source: `${attribution.label} (${dataQuality.source})`,
      timestamp: dataQuality.observedAt,
      assumptions: [
        'Counts liquid allow-listed stablecoins at observed market price (not assumed $1.00).',
        'Assumes zero incoming revenue unless toggled in Stress Lab.',
      ],
    });

  const openWhyMarket = () =>
    onOpenWhy({
      title: 'Market runway (days)',
      valueDisplay: fmtDays(snapshot.runway.marketDays),
      formula: `(TOTAL / gross_burn) × ${DAYS_PER_MONTH}`,
      inputs: [
        { label: 'STABLE', value: `$${snapshot.valuation.stableUsd.toLocaleString()}` },
        { label: 'VOLATILE', value: `$${snapshot.valuation.volatileUsd.toLocaleString()}` },
        { label: 'TOTAL liquid', value: `$${snapshot.valuation.totalUsd.toLocaleString()}` },
        { label: 'Gross monthly burn', value: `$${snapshot.burn.grossBurnMonthlyUsd.toFixed(2)} / mo` },
      ],
      source: `${attribution.label} (${dataQuality.source})`,
      timestamp: dataQuality.observedAt,
      assumptions: [
        'Includes volatile assets at current market price.',
        'Conversion fees, slippage, and price impact are ignored in Market runway.',
      ],
    });

  const openWhyBurn = () =>
    onOpenWhy({
      title: 'Gross monthly burn & volatile exposure',
      valueDisplay: `$${snapshot.burn.grossBurnMonthlyUsd.toFixed(2)} / mo`,
      formula: 'Σ active confirmed obligation_i × monthly_multiplier(frequency_i)',
      inputs: [
        {
          label: 'Confirmed obligations',
          value: String(state.obligations.filter((o) => o.active && o.status === 'CONFIRMED').length),
        },
        { label: 'Volatile exposure', value: `${snapshot.valuation.volatileExposurePct.toFixed(1)}%` },
        { label: 'Policy volatile cap', value: `${state.policy.maxVolatileExposurePct}%` },
        { label: 'Spendable now (30d float)', value: `$${snapshot.cashflow.spendableNowUsd.toLocaleString()}` },
      ],
      source: 'Confirmed on-chain & manual obligations',
      timestamp: dataQuality.observedAt,
      assumptions: [
        'Weekly × 4.3482, Biweekly × 2.1741, Monthly × 1, Quarterly ÷ 3; one-time excluded from recurring burn.',
      ],
    });

  const openWhyFundedThrough = () =>
    onOpenWhy({
      title: 'Funded-through date (Stable)',
      valueDisplay:
        snapshot.cashflow.stableUnderfundedDay !== null
          ? `Day +${snapshot.cashflow.stableUnderfundedDay} (${snapshot.cashflow.stableUnderfundedDate})`
          : 'Funded beyond 90d horizon',
      formula: 'First day t ∈ [0..90] where simulated STABLE(t) < 0',
      inputs: [
        { label: 'Starting STABLE', value: `$${snapshot.valuation.stableUsd.toLocaleString()}` },
        { label: 'Spendable now (30d float)', value: `$${snapshot.cashflow.spendableNowUsd.toLocaleString()}` },
        {
          label: 'Confirmed obligations',
          value: String(state.obligations.filter((o) => o.active && o.status === 'CONFIRMED').length),
        },
      ],
      source: 'Confirmed on-chain schedule + CoinGecko prices',
      timestamp: dataQuality.observedAt,
      assumptions: ['Revenue is excluded by default for conservative payroll safety.'],
    });

  const totalFormatted = snapshot.valuation.totalUsd.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const [totalWhole, totalCents = '00'] = totalFormatted.split('.');

  return (
    <div className="stack" style={{ gap: 26 }}>
      {dataQuality.error && (
        <div className="banner sample">
          <span>
            <strong>Data quality notice:</strong> {dataQuality.error}
          </span>
        </div>
      )}

      {/* Top Bento Row: Ice-Blue Treasury Card + 3 Pastel Pillar Cards */}
      <div className="rw-bento-top">
        <div>
          <div className="rw-section-head">
            <h2 className="rw-section-title">Treasury</h2>
          </div>

          <div className="rw-portfolio-card">
            <div className="between" style={{ alignItems: 'flex-start' }}>
              <div>
                <div className="rw-card-kicker">LIQUID TREASURY BALANCE</div>
                <div className="rw-hero-figure">
                  ${totalWhole}
                  <span className="rw-hero-cents">.{totalCents}</span>
                </div>
                <div className="muted" style={{ fontSize: '0.82rem', marginTop: 4 }}>
                  Allow-listed USDC &amp; volatile market reserves
                </div>
              </div>
              <button
                type="button"
                className="btn sm ghost"
                onClick={openWhyFundedThrough}
                title="Why this projection?"
                aria-label="Explain treasury projection"
                style={{ padding: '4px 6px' }}
              >
                <MoreVertical size={16} />
              </button>
            </div>

            <ProjectionChart
              series={snapshot.cashflow.stableSeries}
              horizonDays={horizonDays}
              stableUnderfundedDay={snapshot.cashflow.stableUnderfundedDay}
              marketUnderfundedDay={snapshot.cashflow.marketUnderfundedDay}
              compact
            />

            <div className="between" style={{ paddingTop: 4 }}>
              <div className="rw-horizon-pills" role="group" aria-label="Projection horizon">
                {([7, 30, 90] as const).map((h) => (
                  <button
                    key={h}
                    type="button"
                    aria-pressed={horizonDays === h}
                    className={`rw-horizon-pill ${horizonDays === h ? 'active' : ''}`}
                    onClick={() => setHorizonDays(h)}
                  >
                    {h}D
                  </button>
                ))}
              </div>
              <span className="rw-shortfall-pill mono">
                {snapshot.cashflow.stableUnderfundedDay !== null
                  ? `Day +${snapshot.cashflow.stableUnderfundedDay} shortfall`
                  : 'Funded >90d'}
              </span>
            </div>
          </div>
        </div>

        {/* Right: 3 Clean Pastel Bento Cards */}
        <div>
          <div className="rw-section-head">
            <h2 className="rw-section-title">Your Reserves</h2>
            <button
              type="button"
              className="btn sm ghost"
              onClick={onGoStress}
              title="Open Stress Lab"
              aria-label="Open Stress Lab"
              style={{ padding: '4px 6px' }}
            >
              <SlidersHorizontal size={16} />
            </button>
          </div>

          <div className="rw-pastel-grid">
            {/* Card 1: Lavender — Stable Runway */}
            <div className="rw-pastel-card lavender">
              <div className="between" style={{ alignItems: 'flex-start' }}>
                <div>
                  <div className="rw-card-kicker">STABLE COVERAGE</div>
                  <div className="rw-pastel-val">
                    {snapshot.runway.stableDays !== null
                      ? `${snapshot.runway.stableDays.toFixed(1)} days`
                      : '—'}
                  </div>
                  <div className="rw-pastel-sub row" style={{ gap: 6 }}>
                    <span>
                      ${snapshot.valuation.stableUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                    </span>
                    <span className="row" style={{ gap: 4 }}>
                      <AssetLogo symbol="USDC" size={15} />
                      <span>USDC</span>
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={openWhyStable}
                  aria-label="Why Stable Runway"
                  style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#4b5563', padding: 2 }}
                >
                  <MoreVertical size={15} />
                </button>
              </div>
              <div className="rw-pastel-foot">
                <span className="rw-tile-badge" style={{ color: '#5b21b6' }}>
                  <ShieldCheck size={18} />
                </span>
                <span
                  className="mono"
                  style={{
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    color:
                      snapshot.cashflow.stableUnderfundedDay !== null &&
                      snapshot.cashflow.stableUnderfundedDay <= state.policy.payrollLookaheadDays
                        ? '#b91c1c'
                        : '#15803d',
                  }}
                >
                  {snapshot.runway.stableMonths !== null
                    ? `${snapshot.runway.stableMonths.toFixed(2)} mo`
                    : 'No burn'}
                </span>
              </div>
            </div>

            {/* Card 2: Mint — Market Runway */}
            <div className="rw-pastel-card mint">
              <div className="between" style={{ alignItems: 'flex-start' }}>
                <div>
                  <div className="rw-card-kicker">MARKET RUNWAY</div>
                  <div className="rw-pastel-val">
                    {snapshot.runway.marketDays !== null
                      ? `${snapshot.runway.marketDays.toFixed(1)} days`
                      : '—'}
                  </div>
                  <div className="rw-pastel-sub">
                    ${snapshot.valuation.volatileUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })} volatile
                  </div>
                </div>
                <button
                  type="button"
                  onClick={openWhyMarket}
                  aria-label="Why Market Runway"
                  style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#4b5563', padding: 2 }}
                >
                  <MoreVertical size={15} />
                </button>
              </div>
              <div className="rw-pastel-foot">
                <span className="rw-tile-badge" style={{ color: '#15803d' }}>
                  <TrendingUp size={18} />
                </span>
                <span className="mono" style={{ fontSize: '0.8rem', fontWeight: 700, color: '#15803d' }}>
                  {snapshot.runway.marketMonths !== null
                    ? `${snapshot.runway.marketMonths.toFixed(2)} mo`
                    : 'No burn'}
                </span>
              </div>
            </div>

            {/* Card 3: Cream — Monthly Burn */}
            <div className="rw-pastel-card cream">
              <div className="between" style={{ alignItems: 'flex-start' }}>
                <div>
                  <div className="rw-card-kicker">MONTHLY BURN</div>
                  <div className="rw-pastel-val">
                    ${Math.round(snapshot.burn.grossBurnMonthlyUsd).toLocaleString()}
                  </div>
                  <div className="rw-pastel-sub">Monthly Burn</div>
                </div>
                <button
                  type="button"
                  onClick={openWhyBurn}
                  aria-label="Why Monthly Burn"
                  style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#4b5563', padding: 2 }}
                >
                  <MoreVertical size={15} />
                </button>
              </div>
              <div className="rw-pastel-foot">
                <span className="rw-tile-badge" style={{ color: '#b45309' }}>
                  <Flame size={18} />
                </span>
                <span
                  className="mono"
                  style={{
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    color:
                      snapshot.valuation.volatileExposurePct > state.policy.maxVolatileExposurePct
                        ? '#b45309'
                        : '#15803d',
                  }}
                >
                  {snapshot.valuation.volatileExposurePct.toFixed(1)}% vol
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Expandable Executive Brief */}
      {showBrief && (
        <div className="card-surface stack" style={{ gap: 10 }}>
          <div className="between">
            <strong>{brief.headline}</strong>
            <span className="chip info">Precomputed Brief</span>
          </div>
          <p style={{ margin: 0, lineHeight: 1.55, fontSize: '0.88rem', color: 'var(--rw-text-secondary)' }}>
            {brief.summary}
          </p>
          <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--rw-text-secondary)', fontSize: '0.84rem' }}>
            {brief.highlights.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
          <div className="muted" style={{ fontSize: '0.75rem' }}>{brief.disclaimer}</div>
        </div>
      )}

      {/* Bottom Row: Borderless Clean Table on White Canvas + Stacked Dark Action Card */}
      <div className="rw-bento-bottom">
        {/* Left: Clean Borderless Table directly on white canvas */}
        <div className="stack" style={{ gap: 12 }}>
          <div className="between">
            <h2 className="rw-section-title" style={{ fontSize: '1.14rem' }}>
              {ledgerTab === 'holdings'
                ? `Volatile exposure is ${snapshot.valuation.volatileExposurePct.toFixed(1)}%`
                : 'Upcoming cash-flow schedule'}
            </h2>

            <div className="row" style={{ gap: 8 }}>
              <select
                className="select"
                aria-label="Ledger view"
                value={ledgerTab}
                onChange={(e) => setLedgerTab(e.target.value as 'holdings' | 'schedule')}
                style={{ width: 'auto', padding: '6px 12px', borderRadius: 999, fontSize: '0.78rem', fontWeight: 600 }}
              >
                <option value="holdings">Holdings</option>
                <option value="schedule">Schedule</option>
              </select>

              {ledgerTab === 'holdings' && (
                <select
                  className="select"
                  aria-label="Filter holdings bucket"
                  value={bucketFilter}
                  onChange={(e) => setBucketFilter(e.target.value as 'all' | 'stable' | 'volatile')}
                  style={{ width: 'auto', padding: '6px 12px', borderRadius: 999, fontSize: '0.78rem', fontWeight: 600 }}
                >
                  <option value="all">All assets</option>
                  <option value="stable">Stable only</option>
                  <option value="volatile">Volatile only</option>
                </select>
              )}

              <button
                type="button"
                className="btn sm"
                onClick={() => setShowBrief((s) => !s)}
                title="Toggle executive brief"
              >
                <FileText size={13} /> Brief
              </button>
              <button
                type="button"
                className="btn sm"
                onClick={handleExportCsv}
                title="Export CSV report"
              >
                <Download size={13} /> CSV
              </button>
            </div>
          </div>

          {ledgerTab === 'holdings' ? (
            <div className="table-wrap">
              <table className="rw-clean-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Price</th>
                    <th>Balance</th>
                    <th>Bucket</th>
                    <th style={{ textAlign: 'right' }}>Value</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredHoldings.map((h) => (
                    <tr key={h.mint}>
                      <td>
                        <div className="row" style={{ gap: 12 }}>
                          <AssetLogo
                            symbol={h.symbol}
                            mint={h.mint}
                            {...(h.logoUrl ? { logoUrl: h.logoUrl } : {})}
                            size={38}
                            className="rw-asset-logo-ring"
                          />
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{h.name ?? h.symbol}</div>
                            <div className="muted" style={{ fontSize: '0.72rem' }}>{h.symbol}</div>
                          </div>
                        </div>
                      </td>
                      <td className="mono" style={{ fontWeight: 600 }}>
                        {h.priceUsd !== null ? `$${h.priceUsd.toFixed(2)}` : 'Unpriced'}
                      </td>
                      <td className="mono" style={{ color: '#15803d', fontWeight: 600 }}>
                        {h.amount.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                      </td>
                      <td>
                        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                          {h.excludedFromLiquid ? (
                            <span className="chip info">Excluded</span>
                          ) : h.isStablecoin ? (
                            <span className="chip healthy">Stable</span>
                          ) : (
                            <span className="chip watch">Volatile</span>
                          )}
                          {!h.excludedFromLiquid &&
                            !h.isStablecoin &&
                            h.poolLiquidityUsd !== undefined &&
                            h.valueUsd !== null &&
                            (h.poolLiquidityUsd < 10_000 || h.poolLiquidityUsd < h.valueUsd * 2) && (
                              <span
                                className="chip critical"
                                title={`Shallow DEX pool ($${Math.round(h.poolLiquidityUsd).toLocaleString()} liquidity) — swapping may incur high slippage`}
                              >
                                Low Pool
                              </span>
                            )}
                        </div>
                      </td>
                      <td className="mono" style={{ textAlign: 'right', fontWeight: 700 }}>
                        {h.valueUsd !== null
                          ? `$${h.valueUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })}`
                          : '—'}
                      </td>
                    </tr>
                  ))}
                  {filteredHoldings.length === 0 && (
                    <tr>
                      <td colSpan={5} className="muted">
                        No holdings match this filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="rw-clean-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Obligations / Inflows</th>
                    <th style={{ textAlign: 'right' }}>Stable After</th>
                  </tr>
                </thead>
                <tbody>
                  {upcomingEvents.map((pt) => (
                    <tr key={pt.dayOffset}>
                      <td className="mono">
                        <strong>Day +{pt.dayOffset}</strong>
                        <div className="muted" style={{ fontSize: '0.72rem' }}>{pt.date}</div>
                      </td>
                      <td>
                        {pt.events.map((ev) => `${ev.name} ($${ev.amountUsd.toLocaleString()})`).join(', ')}
                      </td>
                      <td
                        className="mono"
                        style={{
                          textAlign: 'right',
                          fontWeight: 700,
                          color: pt.stableBalanceUsd < 0 ? '#b91c1c' : '#15803d',
                        }}
                      >
                        ${pt.stableBalanceUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                      </td>
                    </tr>
                  ))}
                  {upcomingEvents.length === 0 && (
                    <tr>
                      <td colSpan={3} className="muted">
                        No confirmed obligations in the 90-day horizon.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right: Stacked Dark Action Card */}
        <div className="rw-dark-cta-stack">
          <div className="rw-dark-cta">
            <span className="rw-dark-watermark" aria-hidden="true">
              <RunwayWatermark size={148} />
            </span>
            <div style={{ position: 'relative', zIndex: 2 }}>
              <div style={{ fontSize: '1.38rem', fontWeight: 700, lineHeight: 1.32 }}>
                {topAlert ? (
                  <>
                    Fix{' '}
                    <span className="rw-dark-cta-tag">
                      {topAlert.severity === 'CRITICAL' ? 'critical' : 'watch'}
                    </span>{' '}
                    shortfall with Guard!
                  </>
                ) : snapshot.burn.grossBurnMonthlyUsd === 0 ? (
                  <>
                    Add <span className="rw-dark-cta-tag">payroll</span> items to start Guard
                  </>
                ) : (
                  <>
                    Replay <span className="rw-dark-cta-tag">365d</span> crashes in Stress Lab
                  </>
                )}
              </div>
              <p style={{ margin: '12px 0 0', fontSize: '0.84rem', lineHeight: 1.55, color: '#9ca3af' }}>
                {topAlert
                  ? topAlert.message
                  : snapshot.burn.grossBurnMonthlyUsd === 0
                    ? 'Scan 120-day Solana SPL history or add recurring payroll to compute shortfalls.'
                    : `Spendable now: $${snapshot.cashflow.spendableNowUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })} after 30-day float.`}
              </p>
            </div>

            <div className="row" style={{ position: 'relative', zIndex: 2 }}>
              {topAlert ? (
                <button
                  type="button"
                  className="rw-blue-cta-btn"
                  onClick={() => onFixAlert(topAlert.id)}
                >
                  <AlertTriangle size={15} /> Fix Now
                </button>
              ) : snapshot.burn.grossBurnMonthlyUsd === 0 ? (
                <button
                  type="button"
                  className="rw-blue-cta-btn"
                  onClick={onGoObligations}
                >
                  <CalendarClock size={15} /> Set Obligations
                </button>
              ) : (
                <button
                  type="button"
                  className="rw-blue-cta-btn"
                  onClick={onGoStress}
                >
                  <Coins size={15} /> Stress Lab <ArrowRight size={15} />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="between muted" style={{ fontSize: '0.74rem', paddingTop: 2 }}>
        <CoinGeckoAttribution
          label={attribution.label}
          {...(attribution.url ? { url: attribution.url } : {})}
          suffix={`· ${dataQuality.dataAgeMinutes}m ago`}
        />
        <span>
          Runway metrics, policy statuses, and swap recommendations are computed by Runway Treasury.
        </span>
      </div>
    </div>
  );
}
