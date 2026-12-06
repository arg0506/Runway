import { useState } from 'react';
import { History, TrendingDown } from 'lucide-react';
import type { StressScenario } from '@runway/engine';
import { ProjectionChart } from '../components/ProjectionChart.tsx';
import type { TreasuryAppState } from '../lib/types.ts';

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
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="between">
        <div>
          <h2 style={{ margin: 0 }}>Stress Tests & Cash-Flow Projection</h2>
          <div className="muted" style={{ fontSize: '0.88rem', marginTop: 4 }}>
            Simulate asset drawdowns, expense spikes, or replay worst historical SOL moves.
          </div>
        </div>
        {!state.replayResult && (
          <button className="btn" onClick={onLoadReplay}>
            <History size={15} /> Load 365d Replay
          </button>
        )}
      </div>

      {/* Controls */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div>
          <div className="muted" style={{ fontSize: '0.82rem', marginBottom: 8 }}>
            SOL Drawdown Presets
          </div>
          <div className="row">
            {[0, 10, 20, 30, 50].map((pct) => (
              <button
                key={pct}
                className={`btn sm ${scenario.solDrawdownPct === pct ? 'primary' : ''}`}
                onClick={() => void applyAndRun({ ...scenario, solDrawdownPct: pct })}
                disabled={busy}
              >
                {pct === 0 ? 'Baseline (0%)' : `SOL −${pct}%`}
              </button>
            ))}
            <label className="row" style={{ marginLeft: 8, fontSize: '0.86rem' }}>
              <input
                type="checkbox"
                checked={scenario.applyToAllVolatile}
                onChange={(e) =>
                  void applyAndRun({ ...scenario, applyToAllVolatile: e.target.checked })
                }
              />
              Apply to all volatile assets
            </label>
          </div>
        </div>

        <div className="grid-2">
          <div>
            <div className="muted" style={{ fontSize: '0.82rem', marginBottom: 8 }}>
              Expense Shock (+{scenario.expenseIncreasePct}%)
            </div>
            <div className="row">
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
            <div>
              <div className="muted" style={{ fontSize: '0.82rem', marginBottom: 8 }}>
                Revenue Shock (−{scenario.revenueReductionPct}%)
              </div>
              <div className="row">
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
            </div>
          )}
        </div>

        {state.replayResult && (
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
            <div className="between" style={{ marginBottom: 8 }}>
              <span className="muted" style={{ fontSize: '0.82rem' }}>
                Historical Replay ({state.replayResult.observationStart} → {state.replayResult.observationEnd})
              </span>
              <span className="muted" style={{ fontSize: '0.78rem' }}>
                30d 95% parametric move: {state.replayResult.parametric30d.horizon95MovePct.d30.toFixed(1)}%
              </span>
            </div>
            <div className="row">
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
                  onClick={() =>
                    void applyAndRun({
                      ...scenario,
                      solDrawdownPct: Number(w.worstDrawdownPct.toFixed(1)),
                    })
                  }
                >
                  <TrendingDown size={14} /> Replay worst {w.windowDays}d (−{w.worstDrawdownPct.toFixed(1)}%)
                </button>
              ))}
            </div>
            <div className="muted" style={{ fontSize: '0.78rem', marginTop: 8 }}>
              {state.replayResult.disclaimer}
            </div>
          </div>
        )}
      </div>

      {/* Before / After table */}
      {stressed && (
        <div className="card" style={{ padding: 0 }}>
          <table>
            <thead>
              <tr>
                <th>Metric</th>
                <th>Baseline</th>
                <th>Stressed</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Total liquid treasury</td>
                <td className="mono">${base.valuation.totalUsd.toLocaleString()}</td>
                <td className="mono">${stressed.valuation.totalUsd.toLocaleString()}</td>
              </tr>
              <tr>
                <td>Stable runway</td>
                <td className="mono">{base.runway.stableDays?.toFixed(1) ?? '—'} days</td>
                <td className="mono">{stressed.runway.stableDays?.toFixed(1) ?? '—'} days</td>
              </tr>
              <tr>
                <td>Market runway</td>
                <td className="mono">{base.runway.marketDays?.toFixed(1) ?? '—'} days</td>
                <td className="mono" style={{ color: '#fcd34d' }}>
                  {stressed.runway.marketDays?.toFixed(1) ?? '—'} days
                </td>
              </tr>
              <tr>
                <td>Volatile exposure</td>
                <td className="mono">{base.valuation.volatileExposurePct.toFixed(1)}%</td>
                <td className="mono">{stressed.valuation.volatileExposurePct.toFixed(1)}%</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      <div className="honesty-box">
        Price shocks do not change Stable runway; they change how much extra runway your volatile assets
        actually provide and whether exposure limits are breached.
      </div>

      {/* Projection chart */}
      <div className="card">
        <div className="between" style={{ marginBottom: 12 }}>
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
          <div className="row">
            {([7, 30, 90] as const).map((h) => (
              <button
                key={h}
                className={`btn sm ${horizonDays === h ? 'primary' : ''}`}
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
  );
}
