'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Download,
  FileText,
  HelpCircle,
  Wrench,
} from 'lucide-react';
import {
  buildExecutiveBrief,
  buildTreasuryReportCsv,
  DAYS_PER_MONTH,
} from '@runway/engine';
import { DotMatrixText } from '../components/DotMatrixText.tsx';
import { StatusChip } from '../components/StatusChip.tsx';
import { ScrollReveal } from '../components/ScrollReveal.tsx';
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
  const [showBrief, setShowBrief] = useState(false);
  const brief = buildExecutiveBrief(snapshot, state.obligations, state.revenues);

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

  const upcomingEvents = snapshot.cashflow.stableSeries
    .filter((pt) => pt.events.length > 0)
    .slice(0, 5);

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
        'Assumes zero incoming revenue unless toggled in Cash-flow.',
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

  return (
    <div className="stack" style={{ gap: 18 }}>
      {/* Top Status & Action Bar */}
      <div className="between">
        <div className="stack" style={{ gap: 8 }}>
          <DotMatrixText lines={['Treasury Overview']} as="h1" size="page" align="left" />
          <div className="row">
            <StatusChip status={snapshot.policyStatus} />
            <span className="muted" style={{ fontSize: '0.82rem' }}>
              {attribution.label} · {dataQuality.dataAgeMinutes}m ago
            </span>
          </div>
        </div>
        <div className="row">
          <button className="btn sm ghost" onClick={() => setShowBrief((s) => !s)}>
            <FileText size={14} /> {showBrief ? 'Hide Brief' : 'Executive Brief'}
          </button>
          <button className="btn sm ghost" onClick={handleExportCsv}>
            <Download size={14} /> Export CSV
          </button>
          <button className="btn sm" onClick={onGoStress}>
            Stress Lab <ArrowRight size={14} />
          </button>
          {snapshot.burn.grossBurnMonthlyUsd === 0 && (
            <button className="btn primary sm" onClick={onGoObligations}>
              Confirm or add obligations
            </button>
          )}
        </div>
      </div>

      {showBrief && (
        <div className="card-surface stack" style={{ gap: 10 }}>
          <div className="between">
            <strong>{brief.headline}</strong>
            <span className="chip info">Precomputed Summary</span>
          </div>
          <p style={{ margin: 0, lineHeight: 1.55, fontSize: '0.92rem', color: 'var(--text-secondary)' }}>
            {brief.summary}
          </p>
          <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
            {brief.highlights.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
          <div className="muted" style={{ fontSize: '0.78rem' }}>{brief.disclaimer}</div>
        </div>
      )}

      {dataQuality.error && (
        <div className="honesty-box" style={{ borderColor: 'rgba(245,158,11,0.45)' }}>
          <strong>Data quality notice:</strong> {dataQuality.error}
        </div>
      )}

      {/* Critical / Warning Action Rail */}
      {topAlert && (
        <div
          className={`card between alert-rail ${topAlert.severity === 'CRITICAL' ? '' : 'warning'}`}
        >
          <div className="row">
            <AlertTriangle
              size={20}
              color={topAlert.severity === 'CRITICAL' ? '#fca5a5' : '#fcd34d'}
            />
            <div>
              <div className="row" style={{ gap: 8 }}>
                <strong>{topAlert.type.replaceAll('_', ' ')}</strong>
                <span className={`chip ${topAlert.severity === 'CRITICAL' ? 'critical' : 'watch'}`}>
                  {topAlert.severity}
                </span>
              </div>
              <div className="muted" style={{ fontSize: '0.88rem', marginTop: 4 }}>
                {topAlert.message}
              </div>
            </div>
          </div>
          <button className="btn primary" onClick={() => onFixAlert(topAlert.id)}>
            <Wrench size={15} /> Fix it
          </button>
        </div>
      )}

      {/* Asymmetric Primary Runway Stage */}
      <ScrollReveal variant="up">
        <div className="split-hero">
          <div className="card-hero stack" style={{ justifyContent: 'space-between', gap: 16 }}>
            <div>
              <div className="between">
                <span className="eyebrow">Conservative Cash Runway · Stablecoins Alone</span>
                <button className="btn sm ghost" onClick={openWhyStable}>
                  <HelpCircle size={13} /> Why?
                </button>
              </div>
              <div style={{ marginTop: 14 }}>
                <DotMatrixText
                  lines={[
                    snapshot.runway.stableDays !== null
                      ? `${snapshot.runway.stableDays.toFixed(1)} DAYS`
                      : 'NO OBLIGATIONS',
                  ]}
                  as="h2"
                  size="kpi"
                  align="left"
                  color="#34d399"
                />
              </div>
              <div className="muted" style={{ marginTop: 8, fontSize: '0.9rem' }}>
                {snapshot.runway.stableMonths !== null
                  ? `${snapshot.runway.stableMonths.toFixed(2)} months funded from $${snapshot.valuation.stableUsd.toLocaleString()} stablecoins`
                  : 'Confirm or add recurring obligations to calculate payroll runway'}
              </div>
            </div>

            <div
              className="grid-2"
              style={{
                borderTop: '1px solid var(--border)',
                paddingTop: 14,
                gap: 12,
              }}
            >
              <div>
                <div className="muted" style={{ fontSize: '0.76rem' }}>
                  Funded-through date
                </div>
                <div className="mono" style={{ fontSize: '1.05rem', fontWeight: 700, marginTop: 2 }}>
                  {snapshot.cashflow.stableUnderfundedDay !== null
                    ? `Day +${snapshot.cashflow.stableUnderfundedDay}`
                    : '> 90 days'}
                </div>
                <div className="muted" style={{ fontSize: '0.75rem' }}>
                  {snapshot.cashflow.stableUnderfundedDate ?? 'No shortfall in 90d'}
                </div>
              </div>
              <div>
                <div className="muted" style={{ fontSize: '0.76rem' }}>
                  Spendable now (30d float)
                </div>
                <div className="mono" style={{ fontSize: '1.05rem', fontWeight: 700, marginTop: 2 }}>
                  ${snapshot.cashflow.spendableNowUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </div>
                <div className="muted" style={{ fontSize: '0.75rem' }}>
                  Safe to spend outside 30d obligations
                </div>
              </div>
            </div>
          </div>

          <div className="card stack" style={{ justifyContent: 'space-between', gap: 16 }}>
            <div>
              <div className="between">
                <span className="muted" style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                  Market Runway (incl. volatile at market)
                </span>
                <button className="btn sm ghost" onClick={openWhyMarket}>
                  <HelpCircle size={13} /> Why?
                </button>
              </div>
              <div style={{ marginTop: 12 }}>
                <DotMatrixText
                  lines={[
                    snapshot.runway.marketDays !== null
                      ? `${snapshot.runway.marketDays.toFixed(1)} DAYS`
                      : 'NO OBLIGATIONS',
                  ]}
                  as="h3"
                  size="kpi"
                  align="left"
                  color="#c2b8de"
                />
              </div>
              <div className="muted" style={{ marginTop: 6, fontSize: '0.86rem' }}>
                {snapshot.runway.marketMonths !== null
                  ? `${snapshot.runway.marketMonths.toFixed(2)} months across $${snapshot.valuation.totalUsd.toLocaleString()} total liquid (conversion costs ignored)`
                  : 'Conversion costs ignored in Market runway'}
              </div>
            </div>

            {snapshot.burn.hasConfirmedRevenue && (
              <div className="card-surface between" style={{ padding: '10px 14px' }}>
                <div>
                  <div className="muted" style={{ fontSize: '0.76rem' }}>
                    Net runway (+${snapshot.burn.expectedRevenueMonthlyUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })}/mo revenue)
                  </div>
                  <div className="mono" style={{ fontWeight: 700, marginTop: 2 }}>
                    {snapshot.runway.selfFunding
                      ? 'Self-funding ($0 net burn)'
                      : `${fmtDays(snapshot.runway.netDays)} (${snapshot.runway.netMonths?.toFixed(2) ?? '—'} mo)`}
                  </div>
                </div>
                <button
                  className="btn sm ghost"
                  onClick={() =>
                    onOpenWhy({
                      title: 'Net runway (incl. expected revenue)',
                      valueDisplay: snapshot.runway.selfFunding
                        ? 'Self-funding'
                        : fmtDays(snapshot.runway.netDays),
                      formula: `TOTAL / max(0, gross_burn − expected_revenue) × ${DAYS_PER_MONTH}`,
                      inputs: [
                        { label: 'TOTAL liquid', value: `$${snapshot.valuation.totalUsd.toLocaleString()}` },
                        { label: 'Gross burn / mo', value: `$${snapshot.burn.grossBurnMonthlyUsd.toFixed(2)}` },
                        { label: 'Expected revenue / mo', value: `$${snapshot.burn.expectedRevenueMonthlyUsd.toFixed(2)}` },
                        { label: 'Net burn / mo', value: `$${snapshot.burn.netBurnMonthlyUsd.toFixed(2)}` },
                      ],
                      source: 'Confirmed revenue streams (default 0.7× trailing-90d average)',
                      timestamp: dataQuality.observedAt,
                      assumptions: [
                        'Shown only when confirmed revenue exists; excluded from payroll safety alerts by default.',
                      ],
                    })
                  }
                >
                  <HelpCircle size={13} /> Why?
                </button>
              </div>
            )}

            {/* Allocation Gauge */}
            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
              <div className="between" style={{ marginBottom: 8, fontSize: '0.82rem' }}>
                <span>
                  <strong>Allocation</strong> · Stable{' '}
                  {snapshot.valuation.totalUsd > 0
                    ? ((snapshot.valuation.stableUsd / snapshot.valuation.totalUsd) * 100).toFixed(1)
                    : '0.0'}
                  % vs Volatile {snapshot.valuation.volatileExposurePct.toFixed(1)}%
                </span>
                <span className="muted">Cap {state.policy.maxVolatileExposurePct}%</span>
              </div>
              {snapshot.valuation.totalUsd > 0 ? (
                <div className="composition-bar" role="img" aria-label="Stable versus volatile treasury allocation">
                  <div
                    className="composition-stable"
                    style={{ width: `${Math.max(0, 100 - snapshot.valuation.volatileExposurePct)}%` }}
                  />
                  <div
                    className="composition-volatile"
                    style={{ width: `${Math.min(100, snapshot.valuation.volatileExposurePct)}%` }}
                  />
                  <div
                    className="composition-cap-marker"
                    style={{ left: `${Math.max(0, Math.min(100, 100 - state.policy.maxVolatileExposurePct))}%` }}
                    title={`Volatile cap: ${state.policy.maxVolatileExposurePct}%`}
                  />
                </div>
              ) : (
                <div className="muted" style={{ fontSize: '0.82rem' }}>
                  No priced liquid assets to display allocation.
                </div>
              )}
            </div>
          </div>
        </div>
      </ScrollReveal>

      {/* Secondary Metric Ledger Strip */}
      <div className="ledger-strip">
        <div className="ledger-cell">
          <div className="kpi-label">
            <span>Total Liquid</span>
          </div>
          <div className="kpi-value mono">
            ${snapshot.valuation.totalUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </div>
          <div className="kpi-sub">
            ${snapshot.valuation.stableUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })} stable · $
            {snapshot.valuation.volatileUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })} volatile
          </div>
        </div>

        <div className="ledger-cell">
          <div className="kpi-label">
            <span>Gross Burn / mo</span>
            <button
              className="btn sm ghost"
              onClick={() =>
                onOpenWhy({
                  title: 'Gross monthly burn',
                  valueDisplay: `$${snapshot.burn.grossBurnMonthlyUsd.toFixed(2)} / mo`,
                  formula: 'Σ active confirmed obligation_i × monthly_multiplier(frequency_i)',
                  inputs: [
                    {
                      label: 'Confirmed obligations',
                      value: String(
                        state.obligations.filter((o) => o.active && o.status === 'CONFIRMED').length,
                      ),
                    },
                    { label: 'Days per month', value: String(DAYS_PER_MONTH) },
                    { label: 'Spendable now', value: `$${snapshot.cashflow.spendableNowUsd.toLocaleString()}` },
                  ],
                  source: 'Confirmed on-chain & manual obligations',
                  timestamp: dataQuality.observedAt,
                  assumptions: [
                    'Weekly × 4.3482, Biweekly × 2.1741, Monthly × 1, Quarterly ÷ 3; one-time excluded from recurring burn.',
                  ],
                })
              }
            >
              <HelpCircle size={13} />
            </button>
          </div>
          <div className="kpi-value mono">
            ${snapshot.burn.grossBurnMonthlyUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })}
          </div>
          <div className="kpi-sub">Normalized 30.4375-day month</div>
        </div>

        <div className="ledger-cell">
          <div className="kpi-label">
            <span>Payroll Coverage</span>
            <button
              className="btn sm ghost"
              onClick={() =>
                onOpenWhy({
                  title: 'Payroll coverage (paydays)',
                  valueDisplay:
                    snapshot.runway.payrollCoveragePaydays !== null
                      ? `${snapshot.runway.payrollCoveragePaydays.toFixed(1)} paydays`
                      : 'No payroll scheduled',
                  formula: 'STABLE / next_payroll_amount',
                  inputs: [
                    { label: 'Allow-listed STABLE', value: `$${snapshot.valuation.stableUsd.toLocaleString()}` },
                    {
                      label: 'Confirmed payroll items',
                      value: String(
                        state.obligations.filter(
                          (o) => o.active && o.status === 'CONFIRMED' && o.category === 'PAYROLL',
                        ).length,
                      ),
                    },
                  ],
                  source: 'Confirmed payroll obligations + CoinGecko stablecoin prices',
                  timestamp: dataQuality.observedAt,
                  assumptions: [
                    'Measures how many upcoming payroll runs current stablecoins alone can cover.',
                  ],
                })
              }
            >
              <HelpCircle size={13} />
            </button>
          </div>
          <div className="kpi-value mono">
            {snapshot.runway.payrollCoveragePaydays !== null
              ? `${snapshot.runway.payrollCoveragePaydays.toFixed(1)}×`
              : '—'}
          </div>
          <div className="kpi-sub">Upcoming payroll paydays covered</div>
        </div>

        <div className="ledger-cell">
          <div className="kpi-label">
            <span>Volatile Exposure</span>
            <button
              className="btn sm ghost"
              onClick={() =>
                onOpenWhy({
                  title: 'Volatile asset exposure (%)',
                  valueDisplay: `${snapshot.valuation.volatileExposurePct.toFixed(1)}%`,
                  formula: '(VOLATILE / TOTAL) × 100',
                  inputs: [
                    { label: 'VOLATILE', value: `$${snapshot.valuation.volatileUsd.toLocaleString()}` },
                    { label: 'TOTAL liquid', value: `$${snapshot.valuation.totalUsd.toLocaleString()}` },
                    { label: 'Policy cap', value: `${state.policy.maxVolatileExposurePct}%` },
                  ],
                  source: `${attribution.label} (${dataQuality.source})`,
                  timestamp: dataQuality.observedAt,
                  assumptions: ['Excludes locked/staked and unpriced assets from TOTAL liquid.'],
                })
              }
            >
              <HelpCircle size={13} />
            </button>
          </div>
          <div
            className="kpi-value mono"
            style={{
              color:
                snapshot.valuation.volatileExposurePct > state.policy.maxVolatileExposurePct
                  ? '#fcd34d'
                  : '#86efac',
            }}
          >
            {snapshot.valuation.volatileExposurePct.toFixed(1)}%
          </div>
          <div className="kpi-sub">
            <button
              className="btn sm ghost"
              style={{ padding: 0, border: 'none' }}
              onClick={openWhyFundedThrough}
            >
              Policy cap {state.policy.maxVolatileExposurePct}% · Why?
            </button>
          </div>
        </div>
      </div>

      {/* Bottom 2-Column Stage: Upcoming Cash-Flow Timeline + Holdings Ledger */}
      <div className="split-workbench" style={{ gridTemplateColumns: '0.85fr 1.15fr' }}>
        <div className="card stack" style={{ gap: 14 }}>
          <div className="between">
            <div className="row" style={{ gap: 8 }}>
              <CalendarClock size={17} color="#34d399" />
              <h3 style={{ margin: 0 }}>Upcoming Cash-Flow Schedule</h3>
            </div>
            <button className="btn sm ghost" onClick={onGoObligations}>
              Manage
            </button>
          </div>

          {upcomingEvents.length === 0 ? (
            <div className="muted" style={{ fontSize: '0.88rem' }}>
              No upcoming confirmed obligations in the next 90 days.
            </div>
          ) : (
            <div className="stack" style={{ gap: 8 }}>
              {upcomingEvents.map((pt) => (
                <div
                  key={pt.dayOffset}
                  className="card-surface between"
                  style={{
                    padding: '10px 12px',
                    borderColor: pt.stableBalanceUsd < 0 ? 'rgba(239,68,68,0.45)' : undefined,
                  }}
                >
                  <div>
                    <div className="mono" style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                      Day +{pt.dayOffset} · {pt.date}
                    </div>
                    <div className="muted" style={{ fontSize: '0.8rem', marginTop: 2 }}>
                      {pt.events.map((e) => `${e.name} ($${e.amountUsd.toLocaleString()})`).join(', ')}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div
                      className="mono"
                      style={{
                        fontWeight: 700,
                        color: pt.stableBalanceUsd < 0 ? '#fca5a5' : '#86efac',
                      }}
                    >
                      ${pt.stableBalanceUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                    </div>
                    <div className="muted" style={{ fontSize: '0.72rem' }}>
                      Stable after
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="between" style={{ marginBottom: 12 }}>
            <h3 style={{ margin: 0 }}>Liquid &amp; Listed Holdings</h3>
            <span className="muted" style={{ fontSize: '0.8rem' }}>
              Stablecoins valued at observed price · Unpriced/locked excluded
            </span>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Asset</th>
                  <th>Bucket</th>
                  <th>Balance</th>
                  <th>Price</th>
                  <th>Value (USD)</th>
                </tr>
              </thead>
              <tbody>
                {snapshot.valuation.items.map((h) => (
                  <tr key={h.mint}>
                    <td>
                      <strong>{h.symbol}</strong>
                      {h.name && <span className="muted"> · {h.name}</span>}
                    </td>
                    <td>
                      {h.excludedFromLiquid ? (
                        <span className="chip info">Locked / Excluded</span>
                      ) : h.isStablecoin ? (
                        <span className="chip healthy">Stable</span>
                      ) : (
                        <span className="chip watch">Volatile</span>
                      )}
                    </td>
                    <td className="mono">{h.amount.toLocaleString(undefined, { maximumFractionDigits: 4 })}</td>
                    <td className="mono">
                      {h.priceUsd !== null ? `$${h.priceUsd.toFixed(4)}` : <span className="chip info">Price unavailable</span>}
                    </td>
                    <td className="mono">
                      {h.valueUsd !== null ? `$${h.valueUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : '—'}
                    </td>
                  </tr>
                ))}
                {snapshot.valuation.items.length === 0 && (
                  <tr>
                    <td colSpan={5} className="muted">
                      No token holdings found for this address.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="muted" style={{ fontSize: '0.77rem', marginTop: 12 }}>
            {attribution.label} · Runway metrics, policy statuses, and swap recommendations are computed by Runway Treasury.
          </div>
        </div>
      </div>
    </div>
  );
}
