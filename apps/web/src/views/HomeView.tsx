import { useState } from 'react';
import { AlertTriangle, Download, FileText, HelpCircle, Wrench } from 'lucide-react';
import {
  buildExecutiveBrief,
  buildTreasuryReportCsv,
  DAYS_PER_MONTH,
} from '@runway/engine';
import { StatusChip } from '../components/StatusChip.tsx';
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
}: {
  state: TreasuryAppState;
  onOpenWhy: (why: WhyExplanation) => void;
  onFixAlert: (alertId?: string) => void;
  onGoObligations: () => void;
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
        { label: 'Confirmed obligations', value: String(state.obligations.filter((o) => o.active && o.status === 'CONFIRMED').length) },
      ],
      source: 'Confirmed on-chain schedule + CoinGecko prices',
      timestamp: dataQuality.observedAt,
      assumptions: [
        'Revenue is excluded by default for conservative payroll safety.',
      ],
    });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="between">
        <div className="row">
          <StatusChip status={snapshot.policyStatus} />
          <span className="muted" style={{ fontSize: '0.85rem' }}>
            {attribution.label} · {dataQuality.dataAgeMinutes}m ago
          </span>
        </div>
        <div className="row">
          <button className="btn sm" onClick={() => setShowBrief((s) => !s)}>
            <FileText size={14} /> {showBrief ? 'Hide Brief' : 'Executive Brief'}
          </button>
          <button className="btn sm" onClick={handleExportCsv}>
            <Download size={14} /> Export CSV
          </button>
          {snapshot.burn.grossBurnMonthlyUsd === 0 && (
            <button className="btn primary sm" onClick={onGoObligations}>
              Confirm or add obligations
            </button>
          )}
        </div>
      </div>

      {showBrief && (
        <div className="card" style={{ background: '#0b1324', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="between">
            <strong>{brief.headline}</strong>
            <span className="chip info">Precomputed Summary</span>
          </div>
          <p style={{ margin: 0, lineHeight: 1.55, fontSize: '0.92rem' }}>{brief.summary}</p>
          <ul style={{ margin: 0, paddingLeft: 18, color: '#cbd5e1', fontSize: '0.86rem' }}>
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

      {topAlert && (
        <div
          className="card between"
          style={{
            borderColor:
              topAlert.severity === 'CRITICAL'
                ? 'rgba(239,68,68,0.55)'
                : 'rgba(245,158,11,0.5)',
            background:
              topAlert.severity === 'CRITICAL'
                ? 'rgba(239,68,68,0.10)'
                : 'rgba(245,158,11,0.09)',
          }}
        >
          <div className="row">
            <AlertTriangle
              size={20}
              color={topAlert.severity === 'CRITICAL' ? '#fca5a5' : '#fcd34d'}
            />
            <div>
              <strong>{topAlert.type.replaceAll('_', ' ')}</strong>
              <div className="muted" style={{ fontSize: '0.88rem', marginTop: 2 }}>
                {topAlert.message}
              </div>
            </div>
          </div>
          <button className="btn primary" onClick={() => onFixAlert(topAlert.id)}>
            <Wrench size={15} /> Fix it
          </button>
        </div>
      )}

      {/* Primary KPIs */}
      <div className="grid-2">
        <div className="card">
          <div className="kpi-label">
            <span>Days of payroll we can fund (Stable runway)</span>
            <button className="btn sm" onClick={openWhyStable}>
              <HelpCircle size={13} /> Why?
            </button>
          </div>
          <div className="kpi-value" style={{ color: '#2dd4bf' }}>
            {fmtDays(snapshot.runway.stableDays)}
          </div>
          <div className="kpi-sub">
            {snapshot.runway.stableMonths !== null
              ? `${snapshot.runway.stableMonths.toFixed(2)} months from $${snapshot.valuation.stableUsd.toLocaleString()} stablecoins alone`
              : 'Configure or confirm recurring obligations to calculate runway'}
          </div>
        </div>

        <div className="card">
          <div className="kpi-label">
            <span>Market runway (incl. volatile at market)</span>
            <button className="btn sm" onClick={openWhyMarket}>
              <HelpCircle size={13} /> Why?
            </button>
          </div>
          <div className="kpi-value" style={{ color: '#7dd3fc' }}>
            {fmtDays(snapshot.runway.marketDays)}
          </div>
          <div className="kpi-sub">
            {snapshot.runway.marketMonths !== null
              ? `${snapshot.runway.marketMonths.toFixed(2)} months across $${snapshot.valuation.totalUsd.toLocaleString()} total liquid`
              : 'Conversion costs ignored in Market runway'}
          </div>
        </div>
      </div>

      {snapshot.burn.hasConfirmedRevenue && (
        <div className="card between" style={{ background: '#0b1324' }}>
          <div>
            <div className="muted" style={{ fontSize: '0.82rem' }}>
              Net runway (with ${snapshot.burn.expectedRevenueMonthlyUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })}/mo expected revenue)
            </div>
            <div style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: 4 }} className="mono">
              {snapshot.runway.selfFunding
                ? 'Self-funding (net burn $0/mo)'
                : `${fmtDays(snapshot.runway.netDays)} (${snapshot.runway.netMonths?.toFixed(2) ?? '—'} mo)`}
            </div>
          </div>
          <button
            className="btn sm"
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

      {/* Secondary KPIs */}
      <div className="grid-4">
        <div className="card">
          <div className="kpi-label">
            <span>Funded-through</span>
            <button className="btn sm" onClick={openWhyFundedThrough}>
              <HelpCircle size={13} />
            </button>
          </div>
          <div style={{ fontSize: '1.25rem', fontWeight: 700 }} className="mono">
            {snapshot.cashflow.stableUnderfundedDay !== null
              ? `Day +${snapshot.cashflow.stableUnderfundedDay}`
              : '> 90 days'}
          </div>
          <div className="kpi-sub">
            {snapshot.cashflow.stableUnderfundedDate ?? 'No shortfall in 90d'}
          </div>
        </div>

        <div className="card">
          <div className="kpi-label">
            <span>Payroll coverage</span>
          </div>
          <div style={{ fontSize: '1.25rem', fontWeight: 700 }} className="mono">
            {snapshot.runway.payrollCoveragePaydays !== null
              ? `${snapshot.runway.payrollCoveragePaydays.toFixed(1)} paydays`
              : 'No payroll'}
          </div>
          <div className="kpi-sub">STABLE / next payroll</div>
        </div>

        <div className="card">
          <div className="kpi-label">
            <span>Volatile exposure</span>
          </div>
          <div style={{ fontSize: '1.25rem', fontWeight: 700 }} className="mono">
            {snapshot.valuation.volatileExposurePct.toFixed(1)}%
          </div>
          <div className="kpi-sub">Policy cap: {state.policy.maxVolatileExposurePct}%</div>
        </div>

        <div className="card">
          <div className="kpi-label">
            <span>Gross burn / mo</span>
          </div>
          <div style={{ fontSize: '1.25rem', fontWeight: 700 }} className="mono">
            ${snapshot.burn.grossBurnMonthlyUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })}
          </div>
          <div className="kpi-sub">
            Spendable now: ${snapshot.cashflow.spendableNowUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </div>
        </div>
      </div>

      {/* Holdings */}
      <div className="card">
        <div className="between" style={{ marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>Liquid & Listed Holdings</h3>
          <span className="muted" style={{ fontSize: '0.82rem' }}>
            Stablecoins valued at observed price · Staked/unpriced excluded from liquid totals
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
      </div>
    </div>
  );
}
