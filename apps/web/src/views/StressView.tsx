'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { History, SlidersHorizontal, Sparkles, TrendingDown } from 'lucide-react';
import { analyzeTreasury, USDC_MINT, type StressScenario } from '@runway/engine';
import { AssetLogo } from '../components/AssetLogo.tsx';
import { CoinGeckoAttribution, RunwayWatermark } from '../components/BrandLogo.tsx';
import { ProjectionChart } from '../components/ProjectionChart.tsx';
import type { TreasuryAppState } from '../lib/types.ts';

function fmtDeltaDays(base: number | null, next: number | null): string {
  if (base === null || next === null) return '';
  const diff = next - base;
  if (Math.abs(diff) < 0.05) return '0.0d';
  return `${diff > 0 ? '+' : ''}${diff.toFixed(1)}d`;
}

export function StressView({
  state,
  includeRevenue,
  onToggleIncludeRevenue,
  onRunStress,
  onLoadReplay,
}: {
  state: TreasuryAppState;
  includeRevenue: boolean;
  onToggleIncludeRevenue: (include: boolean) => Promise<void>;
  onRunStress: (scenario: StressScenario) => Promise<void>;
  onLoadReplay: () => Promise<void>;
}) {
  const [scenario, setScenario] = useState<StressScenario>({
    solDrawdownPct: 30,
    applyToAllVolatile: false,
    revenueReductionPct: 0,
    revenueMonths: 1,
    expenseIncreasePct: 0,
  });
  const [horizonDays, setHorizonDays] = useState<7 | 30 | 90>(90);
  const [rebalanceUsd, setRebalanceUsd] = useState<number>(0);
  const [busy, setBusy] = useState(false);
  const debounceRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (debounceRef.current !== null) window.clearTimeout(debounceRef.current);
    };
  }, []);

  const applyAndRun = async (next: StressScenario) => {
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    setScenario(next);
    setBusy(true);
    try {
      await onRunStress(next);
    } finally {
      setBusy(false);
    }
  };

  const scheduleRun = (next: StressScenario) => {
    setScenario(next);
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
    }
    debounceRef.current = window.setTimeout(() => {
      debounceRef.current = null;
      void applyAndRun(next);
    }, 240);
  };

  const base = state.snapshot;
  const stressed = state.stressResult;

  const maxRebalanceUsd = Math.floor(base.valuation.volatileUsd);
  const clampedRebalanceUsd = Math.min(maxRebalanceUsd, Math.max(0, rebalanceUsd));

  // Instant 0ms browser-side What-If simulation via @runway/engine when rebalance slider > $0
  const whatIfSnapshot = useMemo(() => {
    if (clampedRebalanceUsd <= 0) return null;
    const simulatedHoldings = base.valuation.items
      .filter((h) => !h.excludedFromLiquid)
      .map((h) => {
        if (h.isStablecoin || h.valueUsd === null || base.valuation.volatileUsd <= 0) return h;
        const share = h.valueUsd / base.valuation.volatileUsd;
        const cutUsd = clampedRebalanceUsd * share;
        const nextAmount = h.priceUsd && h.priceUsd > 0 ? Math.max(0, h.amount - cutUsd / h.priceUsd) : h.amount;
        return { ...h, amount: nextAmount };
      });
    simulatedHoldings.push({
      mint: USDC_MINT,
      symbol: 'USDC',
      name: 'Simulated Rebalance USDC',
      amount: clampedRebalanceUsd,
      priceUsd: 1,
      isStablecoin: true,
      valueUsd: clampedRebalanceUsd,
      excludedFromLiquid: false,
    });
    return analyzeTreasury({
      asOfDate: base.asOfDate,
      holdings: simulatedHoldings,
      obligations: state.obligations,
      revenues: state.revenues,
      policy: state.policy,
      horizonDays: 90,
      includeExpectedRevenue: includeRevenue,
    });
  }, [base, clampedRebalanceUsd, includeRevenue, state.obligations, state.policy, state.revenues]);

  const chartSource = whatIfSnapshot ?? stressed ?? base;

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="split-workbench">
        {/* Left Control Rail */}
        <div className="stack" style={{ gap: 16 }}>
          <div className="card-surface stack" style={{ gap: 16 }}>
            <div className="row" style={{ gap: 8 }}>
              <SlidersHorizontal size={16} color="#111318" />
              <strong>Scenario Controls</strong>
            </div>

            <div className="stack" style={{ gap: 8 }}>
              <div className="between" style={{ fontSize: '0.82rem' }}>
                <span className="muted row" style={{ gap: 6 }}>
                  <AssetLogo symbol="SOL" size={17} />
                  <span>SOL Drawdown</span>
                </span>
                <span className="mono" style={{ fontWeight: 700 }}>
                  −{scenario.solDrawdownPct}%
                </span>
              </div>
              <div className="row" style={{ gap: 6 }}>
                {[0, 10, 20, 30, 50].map((pct) => (
                  <button
                    key={pct}
                    className={`btn sm ${scenario.solDrawdownPct === pct ? 'primary' : ''}`}
                    onClick={() => void applyAndRun({ ...scenario, solDrawdownPct: pct })}
                    disabled={busy}
                  >
                    {pct === 0 ? '0%' : `−${pct}%`}
                  </button>
                ))}
              </div>
              <label className="row" style={{ fontSize: '0.82rem', justifyContent: 'space-between' }}>
                <span className="muted">Custom drawdown %</span>
                <input
                  className="input mono"
                  type="number"
                  min="0"
                  max="99"
                  step="1"
                  value={scenario.solDrawdownPct}
                  onChange={(e) => {
                    const val = Math.min(99, Math.max(0, Number(e.target.value) || 0));
                    scheduleRun({ ...scenario, solDrawdownPct: val });
                  }}
                  style={{ width: 84, padding: '5px 8px' }}
                />
              </label>
              <label className="row" style={{ fontSize: '0.84rem' }}>
                <input
                  type="checkbox"
                  checked={scenario.applyToAllVolatile}
                  onChange={(e) =>
                    void applyAndRun({ ...scenario, applyToAllVolatile: e.target.checked })
                  }
                />
                Apply shock to all volatile assets
              </label>
            </div>

            <div className="stack" style={{ gap: 8, borderTop: '1px solid var(--rw-border)', paddingTop: 12 }}>
              <div className="between" style={{ fontSize: '0.82rem' }}>
                <span className="muted">Expense Shock</span>
                <span className="mono">+{scenario.expenseIncreasePct}%</span>
              </div>
              <div className="row" style={{ gap: 6 }}>
                {[0, 10, 25, 50].map((pct) => (
                  <button
                    key={pct}
                    className={`btn sm ${scenario.expenseIncreasePct === pct ? 'primary' : ''}`}
                    onClick={() => void applyAndRun({ ...scenario, expenseIncreasePct: pct })}
                    disabled={busy}
                  >
                    +{pct}%
                  </button>
                ))}
              </div>
            </div>

            {base.burn.hasConfirmedRevenue && (
              <div className="stack" style={{ gap: 8, borderTop: '1px solid var(--rw-border)', paddingTop: 12 }}>
                <div className="between" style={{ fontSize: '0.82rem' }}>
                  <span className="muted">Revenue Shock</span>
                  <span className="mono">−{scenario.revenueReductionPct}%</span>
                </div>
                <div className="row" style={{ gap: 6 }}>
                  {[0, 25, 50, 100].map((pct) => (
                    <button
                      key={pct}
                      className={`btn sm ${scenario.revenueReductionPct === pct ? 'primary' : ''}`}
                      onClick={() => void applyAndRun({ ...scenario, revenueReductionPct: pct })}
                      disabled={busy}
                    >
                      −{pct}%
                    </button>
                  ))}
                </div>
                <label className="row" style={{ fontSize: '0.82rem', justifyContent: 'space-between' }}>
                  <span className="muted">Duration (months)</span>
                  <input
                    className="input mono"
                    type="number"
                    min="1"
                    max="12"
                    value={scenario.revenueMonths}
                    onChange={(e) => {
                      const months = Math.min(12, Math.max(1, Number(e.target.value) || 1));
                      scheduleRun({ ...scenario, revenueMonths: months });
                    }}
                    style={{ width: 72, padding: '5px 8px' }}
                  />
                </label>
              </div>
            )}

            {maxRebalanceUsd > 0 && (
              <div className="stack" style={{ gap: 8, borderTop: '1px solid var(--rw-border)', paddingTop: 12 }}>
                <div className="between" style={{ fontSize: '0.82rem' }}>
                  <span className="row" style={{ gap: 6, fontWeight: 700 }}>
                    <Sparkles size={14} color="#4c5ce6" />
                    <span>What-If Rebalance</span>
                  </span>
                  <span className="mono" style={{ fontWeight: 700, color: '#4c5ce6' }}>
                    +${clampedRebalanceUsd.toLocaleString()} USDC
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={maxRebalanceUsd}
                  step={Math.max(50, Math.round(maxRebalanceUsd / 100))}
                  value={clampedRebalanceUsd}
                  aria-label="Simulated volatile to USDC rebalance amount"
                  onChange={(e) => setRebalanceUsd(Number(e.target.value))}
                  style={{ width: '100%', accentColor: '#4c5ce6' }}
                />
                <div className="between muted" style={{ fontSize: '0.75rem' }}>
                  <span>$0</span>
                  {whatIfSnapshot ? (
                    <span className="mono" style={{ color: '#15803d', fontWeight: 700 }}>
                      Stable: {whatIfSnapshot.runway.stableDays?.toFixed(1) ?? '—'}d · Vol {whatIfSnapshot.valuation.volatileExposurePct.toFixed(0)}%
                    </span>
                  ) : (
                    <span>Drag to preview 0ms rebalance</span>
                  )}
                  <button
                    type="button"
                    className="btn sm ghost"
                    style={{ padding: '1px 6px', fontSize: '0.72rem' }}
                    onClick={() => setRebalanceUsd(0)}
                    disabled={clampedRebalanceUsd === 0}
                  >
                    Reset
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Dark Historical Replay Card */}
          <div className="rw-dark-cta-stack">
            <div className="rw-dark-cta" style={{ minHeight: 190, padding: 22 }}>
              <span className="rw-dark-watermark" aria-hidden="true">
                <RunwayWatermark size={132} />
              </span>
              <div style={{ position: 'relative', zIndex: 2 }}>
                <div style={{ fontSize: '1.08rem', fontWeight: 700, display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                  <span>365d</span>
                  <a
                    href="https://www.coingecko.com"
                    target="_blank"
                    rel="noreferrer"
                    className="rw-dark-cta-tag"
                    style={{ textDecoration: 'none', gap: 5 }}
                  >
                    <span>CoinGecko</span>
                  </a>
                  <span>Crash Replay</span>
                </div>

                {state.replayResult ? (
                  <div className="stack" style={{ gap: 8, marginTop: 12 }}>
                    {(
                      [
                        state.replayResult.windows.d7,
                        state.replayResult.windows.d30,
                        state.replayResult.windows.d90,
                      ] as const
                    ).map((w) => (
                      <button
                        key={w.windowDays}
                        type="button"
                        onClick={() =>
                          void applyAndRun({
                            ...scenario,
                            solDrawdownPct: Number(w.worstDrawdownPct.toFixed(1)),
                          })
                        }
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '8px 12px',
                          borderRadius: 12,
                          border: '1px solid rgba(255,255,255,0.14)',
                          background: 'rgba(255,255,255,0.06)',
                          color: '#ffffff',
                          cursor: 'pointer',
                          fontSize: '0.82rem',
                        }}
                      >
                        <span className="row" style={{ gap: 6 }}>
                          <TrendingDown size={13} /> Worst {w.windowDays}d
                        </span>
                        <span className="mono">−{w.worstDrawdownPct.toFixed(1)}%</span>
                      </button>
                    ))}
                  <div style={{ fontSize: '0.72rem', color: '#9ca3af', lineHeight: 1.45, marginTop: 4 }}>
                      30d 95% parametric: {state.replayResult.parametric30d.horizon95MovePct.d30.toFixed(1)}%.{' '}
                      {state.replayResult.disclaimer}
                    </div>
                    <div style={{ fontSize: '0.72rem', marginTop: 4 }}>
                      <CoinGeckoAttribution label="Data by CoinGecko" tone="dark" />
                    </div>
                  </div>
                ) : (
                  <>
                    <p style={{ margin: '8px 0 14px', fontSize: '0.82rem', color: '#a1a7b5', lineHeight: 1.5 }}>
                      Replay worst 7d, 30d, and 90d historical SOL peak-to-trough crashes against current reserves.
                    </p>
                    <button type="button" className="rw-blue-cta-btn" onClick={onLoadReplay}>
                      <History size={15} /> Load 365d Replay
                    </button>
                    <div style={{ fontSize: '0.72rem', marginTop: 12 }}>
                      <CoinGeckoAttribution label="Data by CoinGecko" tone="dark" />
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Stage: Pastel Before/After Delta Cards + Ice-Blue Chart */}
        <div className="stack" style={{ gap: 16 }}>
          {whatIfSnapshot ? (
            <div className="grid-4">
              <div className="rw-pastel-card blue" style={{ minHeight: 110, padding: 16 }}>
                <div className="muted" style={{ fontSize: '0.76rem' }}>What-If Rebalance</div>
                <div className="mono" style={{ fontSize: '1.25rem', fontWeight: 800, marginTop: 4, color: '#4c5ce6' }}>
                  +${clampedRebalanceUsd.toLocaleString()}
                </div>
                <div className="muted mono" style={{ fontSize: '0.74rem', marginTop: 6 }}>
                  SOL → USDC simulation
                </div>
              </div>
              <div className="rw-pastel-card lavender" style={{ minHeight: 110, padding: 16 }}>
                <div className="muted" style={{ fontSize: '0.76rem' }}>Projected Stable</div>
                <div className="mono" style={{ fontSize: '1.25rem', fontWeight: 800, color: '#15803d', marginTop: 4 }}>
                  {whatIfSnapshot.runway.stableDays?.toFixed(1) ?? '—'}d
                </div>
                <div className="muted mono" style={{ fontSize: '0.74rem', marginTop: 6 }}>
                  Base {base.runway.stableDays?.toFixed(1) ?? '—'}d ({fmtDeltaDays(base.runway.stableDays, whatIfSnapshot.runway.stableDays)})
                </div>
              </div>
              <div className="rw-pastel-card mint" style={{ minHeight: 110, padding: 16 }}>
                <div className="muted" style={{ fontSize: '0.76rem' }}>Underfunded Day</div>
                <div className="mono" style={{ fontSize: '1.25rem', fontWeight: 800, color: '#15803d', marginTop: 4 }}>
                  {whatIfSnapshot.cashflow.stableUnderfundedDay !== null ? `Day +${whatIfSnapshot.cashflow.stableUnderfundedDay}` : '>90d'}
                </div>
                <div className="muted mono" style={{ fontSize: '0.74rem', marginTop: 6 }}>
                  Base {base.cashflow.stableUnderfundedDay !== null ? `Day +${base.cashflow.stableUnderfundedDay}` : '>90d'}
                </div>
              </div>
              <div className="rw-pastel-card cream" style={{ minHeight: 110, padding: 16 }}>
                <div className="muted" style={{ fontSize: '0.76rem' }}>Volatile Exposure</div>
                <div className="mono" style={{ fontSize: '1.25rem', fontWeight: 800, marginTop: 4 }}>
                  {whatIfSnapshot.valuation.volatileExposurePct.toFixed(1)}%
                </div>
                <div className="muted mono" style={{ fontSize: '0.74rem', marginTop: 6 }}>
                  Base {base.valuation.volatileExposurePct.toFixed(1)}%
                </div>
              </div>
            </div>
          ) : stressed && (
            <div className="grid-4">
              <div className="rw-pastel-card blue" style={{ minHeight: 110, padding: 16 }}>
                <div className="muted" style={{ fontSize: '0.76rem' }}>Total Liquid</div>
                <div className="mono" style={{ fontSize: '1.25rem', fontWeight: 800, marginTop: 4 }}>
                  ${stressed.valuation.totalUsd.toLocaleString()}
                </div>
                <div className="muted mono" style={{ fontSize: '0.74rem', marginTop: 6 }}>
                  Base ${base.valuation.totalUsd.toLocaleString()}
                </div>
              </div>

              <div className="rw-pastel-card lavender" style={{ minHeight: 110, padding: 16 }}>
                <div className="muted" style={{ fontSize: '0.76rem' }}>Stable Runway</div>
                <div className="mono" style={{ fontSize: '1.25rem', fontWeight: 800, color: '#15803d', marginTop: 4 }}>
                  {stressed.runway.stableDays?.toFixed(1) ?? '—'}d
                </div>
                <div className="muted mono" style={{ fontSize: '0.74rem', marginTop: 6 }}>
                  Base {base.runway.stableDays?.toFixed(1) ?? '—'}d ({fmtDeltaDays(base.runway.stableDays, stressed.runway.stableDays)})
                </div>
              </div>

              <div className="rw-pastel-card mint" style={{ minHeight: 110, padding: 16 }}>
                <div className="muted" style={{ fontSize: '0.76rem' }}>Market Runway</div>
                <div className="mono" style={{ fontSize: '1.25rem', fontWeight: 800, color: '#b45309', marginTop: 4 }}>
                  {stressed.runway.marketDays?.toFixed(1) ?? '—'}d
                </div>
                <div className="muted mono" style={{ fontSize: '0.74rem', marginTop: 6 }}>
                  Base {base.runway.marketDays?.toFixed(1) ?? '—'}d ({fmtDeltaDays(base.runway.marketDays, stressed.runway.marketDays)})
                </div>
              </div>

              <div className="rw-pastel-card cream" style={{ minHeight: 110, padding: 16 }}>
                <div className="muted" style={{ fontSize: '0.76rem' }}>Volatile Exposure</div>
                <div className="mono" style={{ fontSize: '1.25rem', fontWeight: 800, marginTop: 4 }}>
                  {stressed.valuation.volatileExposurePct.toFixed(1)}%
                </div>
                <div className="muted mono" style={{ fontSize: '0.74rem', marginTop: 6 }}>
                  Base {base.valuation.volatileExposurePct.toFixed(1)}%
                </div>
              </div>
            </div>
          )}

          <div className="honesty-box">
            Price shocks do not change Stable runway; they change how much extra runway your volatile assets
            actually provide and whether exposure limits are breached.
          </div>

          <div className="rw-portfolio-card" style={{ padding: 22 }}>
            <div className="between" style={{ marginBottom: 8 }}>
              <div className="row">
                <h3 className="rw-section-title" style={{ margin: 0 }}>Cash-Flow Projection</h3>
                {state.snapshot.burn.hasConfirmedRevenue && (
                  <label className="row" style={{ fontSize: '0.82rem', marginLeft: 8 }}>
                    <input
                      type="checkbox"
                      checked={includeRevenue}
                      onChange={(e) => void onToggleIncludeRevenue(e.target.checked)}
                    />
                    Include expected revenue
                  </label>
                )}
              </div>
              <div className="nav-pills" style={{ background: '#ffffff' }}>
                {([7, 30, 90] as const).map((h) => (
                  <button
                    key={h}
                    className={`nav-pill ${horizonDays === h ? 'active' : ''}`}
                    style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                    onClick={() => setHorizonDays(h)}
                  >
                    {h}d
                  </button>
                ))}
              </div>
            </div>

            <ProjectionChart
              series={chartSource.cashflow.stableSeries}
              horizonDays={horizonDays}
              stableUnderfundedDay={chartSource.cashflow.stableUnderfundedDay}
              marketUnderfundedDay={chartSource.cashflow.marketUnderfundedDay}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
