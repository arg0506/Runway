'use client';

import { useState } from 'react';
import { History, SlidersHorizontal, TrendingDown } from 'lucide-react';
import type { StressScenario } from '@runway/engine';
import { DotMatrixText } from '../components/DotMatrixText.tsx';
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
  const [busy, setBusy] = useState(false);

  const applyAndRun = async (next: StressScenario) => {
    setScenario(next);
    setBusy(true);
    try {
      await onRunStress(next);
    } finally {
      setBusy(false);
    }
  };

  const base = state.snapshot;
  const stressed = state.stressResult;
  const chartSource = stressed ?? base;

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="between">
        <div>
          <div className="eyebrow" style={{ marginBottom: 8 }}>Stress Lab</div>
          <DotMatrixText lines={['Drawdown & Cash Flow']} as="h2" size="page" align="left" />
          <div className="muted" style={{ fontSize: '0.86rem', marginTop: 8 }}>
            Test SOL / volatile asset shocks, expense spikes, and 365-day historical market drawdowns.
          </div>
        </div>
        {!state.replayResult && (
          <button className="btn" onClick={onLoadReplay}>
            <History size={15} /> Load 365d Historical Replay
          </button>
        )}
      </div>

      <div className="split-workbench">
        {/* Left Control Rail */}
        <div className="card stack" style={{ gap: 16 }}>
          <div className="row" style={{ gap: 8 }}>
            <SlidersHorizontal size={16} color="#34d399" />
            <strong>Scenario Controls</strong>
          </div>

          <div className="stack" style={{ gap: 8 }}>
            <div className="between" style={{ fontSize: '0.82rem' }}>
              <span className="muted">SOL Drawdown</span>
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
                  void applyAndRun({ ...scenario, solDrawdownPct: val });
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

          <div className="stack" style={{ gap: 8, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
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
            <div className="stack" style={{ gap: 8, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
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
                    void applyAndRun({ ...scenario, revenueMonths: months });
                  }}
                  style={{ width: 72, padding: '5px 8px' }}
                />
              </label>
            </div>
          )}

          {state.replayResult && (
            <div className="stack" style={{ gap: 8, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
              <div className="between" style={{ fontSize: '0.8rem' }}>
                <span className="muted">
                  Replay ({state.replayResult.observationStart} → {state.replayResult.observationEnd})
                </span>
              </div>
              <div className="stack" style={{ gap: 6 }}>
                {(
                  [
                    state.replayResult.windows.d7,
                    state.replayResult.windows.d30,
                    state.replayResult.windows.d90,
                  ] as const
                ).map((w) => (
                  <button
                    key={w.windowDays}
                    className="btn sm"
                    style={{ justifyContent: 'space-between' }}
                    onClick={() =>
                      void applyAndRun({
                        ...scenario,
                        solDrawdownPct: Number(w.worstDrawdownPct.toFixed(1)),
                      })
                    }
                  >
                    <span className="row" style={{ gap: 6 }}>
                      <TrendingDown size={13} /> Worst {w.windowDays}d
                    </span>
                    <span className="mono">−{w.worstDrawdownPct.toFixed(1)}%</span>
                  </button>
                ))}
              </div>
              <div className="muted" style={{ fontSize: '0.75rem', lineHeight: 1.45 }}>
                30d 95% parametric: {state.replayResult.parametric30d.horizon95MovePct.d30.toFixed(1)}%.{' '}
                {state.replayResult.disclaimer}
              </div>
            </div>
          )}
        </div>

        {/* Right Stage: Before/After Delta Strip + Chart */}
        <div className="stack" style={{ gap: 16 }}>
          {stressed && (
            <div className="grid-4">
              <div className="card-surface">
                <div className="muted" style={{ fontSize: '0.76rem' }}>
                  Total Liquid
                </div>
                <div className="mono" style={{ fontSize: '1.25rem', fontWeight: 700, marginTop: 4 }}>
                  ${stressed.valuation.totalUsd.toLocaleString()}
                </div>
                <div className="muted mono" style={{ fontSize: '0.75rem' }}>
                  Base ${base.valuation.totalUsd.toLocaleString()}
                </div>
              </div>

              <div className="card-surface">
                <div className="muted" style={{ fontSize: '0.76rem' }}>
                  Stable Runway
                </div>
                <div className="mono" style={{ fontSize: '1.25rem', fontWeight: 700, color: '#34d399', marginTop: 4 }}>
                  {stressed.runway.stableDays?.toFixed(1) ?? '—'}d
                </div>
                <div className="muted mono" style={{ fontSize: '0.75rem' }}>
                  Base {base.runway.stableDays?.toFixed(1) ?? '—'}d (
                  {fmtDeltaDays(base.runway.stableDays, stressed.runway.stableDays)})
                </div>
              </div>

              <div className="card-surface">
                <div className="muted" style={{ fontSize: '0.76rem' }}>
                  Market Runway
                </div>
                <div className="mono" style={{ fontSize: '1.25rem', fontWeight: 700, color: '#fcd34d', marginTop: 4 }}>
                  {stressed.runway.marketDays?.toFixed(1) ?? '—'}d
                </div>
                <div className="muted mono" style={{ fontSize: '0.75rem' }}>
                  Base {base.runway.marketDays?.toFixed(1) ?? '—'}d (
                  {fmtDeltaDays(base.runway.marketDays, stressed.runway.marketDays)})
                </div>
              </div>

              <div className="card-surface">
                <div className="muted" style={{ fontSize: '0.76rem' }}>
                  Volatile Exposure
                </div>
                <div className="mono" style={{ fontSize: '1.25rem', fontWeight: 700, marginTop: 4 }}>
                  {stressed.valuation.volatileExposurePct.toFixed(1)}%
                </div>
                <div className="muted mono" style={{ fontSize: '0.75rem' }}>
                  Base {base.valuation.volatileExposurePct.toFixed(1)}%
                </div>
              </div>
            </div>
          )}

          <div className="honesty-box">
            Price shocks do not change Stable runway; they change how much extra runway your volatile assets
            actually provide and whether exposure limits are breached.
          </div>

          <div className="card">
            <div className="between" style={{ marginBottom: 14 }}>
              <div className="row">
                <h3 style={{ margin: 0 }}>Cash-Flow Projection</h3>
                {state.snapshot.burn.hasConfirmedRevenue && (
                  <label className="row" style={{ fontSize: '0.84rem', marginLeft: 8 }}>
                    <input
                      type="checkbox"
                      checked={includeRevenue}
                      onChange={(e) => void onToggleIncludeRevenue(e.target.checked)}
                    />
                    Include expected revenue
                  </label>
                )}
              </div>
              <div className="nav-pills">
                {([7, 30, 90] as const).map((h) => (
                  <button
                    key={h}
                    className={`nav-pill ${horizonDays === h ? 'active' : ''}`}
                    style={{ padding: '4px 10px', fontSize: '0.8rem' }}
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
