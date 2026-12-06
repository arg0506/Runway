import { analyzeTreasury } from './cashflow.ts';
import type {
  HistoricalPricePoint,
  HistoricalReplayResult,
  StressResult,
  StressScenario,
  TreasuryInput,
  WindowDrawdown,
} from './types.ts';

/**
 * Run deterministic stress test (§8.1–§8.2).
 * Price shocks never alter Stable runway; they reduce volatile valuations and Market runway.
 */
export function runStressTest(
  input: TreasuryInput,
  scenario: StressScenario,
): StressResult {
  const drawdownFrac = Math.min(1, Math.max(0, scenario.solDrawdownPct / 100));
  const expenseFactor = 1 + Math.max(0, scenario.expenseIncreasePct / 100);
  const revenueFactor = 1 - Math.min(1, Math.max(0, scenario.revenueReductionPct / 100));

  const stressedHoldings = input.holdings.map((h) => {
    if (h.isStablecoin || h.priceUsd === null) return h;
    const isSol = h.symbol.toUpperCase() === 'SOL' || h.symbol.toUpperCase() === 'WSOL';
    const shocked = scenario.applyToAllVolatile || isSol;
    if (!shocked) return h;
    return {
      ...h,
      priceUsd: h.priceUsd * (1 - drawdownFrac),
    };
  });

  const stressedObligations = input.obligations.map((o) => ({
    ...o,
    amountUsd: o.amountUsd * expenseFactor,
  }));

  const stressedRevenues = input.revenues.map((r) => ({
    ...r,
    monthlyAmountUsd: r.monthlyAmountUsd * revenueFactor,
  }));

  const snapshot = analyzeTreasury({
    ...input,
    holdings: stressedHoldings,
    obligations: stressedObligations,
    revenues: stressedRevenues,
  });

  return {
    ...snapshot,
    scenario,
    honestyLine:
      'Price shocks do not change Stable runway; they change how much extra runway your volatile assets actually provide and whether exposure limits are breached.',
  };
}

function worstPeakToTroughInWindow(
  points: HistoricalPricePoint[],
  windowDays: number,
): WindowDrawdown {
  if (points.length === 0) {
    throw new Error('Historical price dataset cannot be empty');
  }

  let best: WindowDrawdown = {
    windowDays,
    worstDrawdownPct: 0,
    peakDate: points[0]!.date,
    peakPriceUsd: points[0]!.priceUsd,
    troughDate: points[0]!.date,
    troughPriceUsd: points[0]!.priceUsd,
  };

  for (let start = 0; start < points.length; start++) {
    const endLimit = Math.min(points.length, start + windowDays);
    let peak = points[start]!;
    for (let idx = start; idx < endLimit; idx++) {
      const cur = points[idx]!;
      if (cur.priceUsd > peak.priceUsd) {
        peak = cur;
      }
      if (peak.priceUsd > 0) {
        const ddPct = ((peak.priceUsd - cur.priceUsd) / peak.priceUsd) * 100;
        if (ddPct > best.worstDrawdownPct) {
          best = {
            windowDays,
            worstDrawdownPct: ddPct,
            peakDate: peak.date,
            peakPriceUsd: peak.priceUsd,
            troughDate: cur.date,
            troughPriceUsd: cur.priceUsd,
          };
        }
      }
    }
  }

  return best;
}

/**
 * Compute worst peak-to-trough declines (7/30/90d) and 30d log-return volatility range (§8.3).
 */
export function computeHistoricalReplay(
  dailyPrices: HistoricalPricePoint[],
): HistoricalReplayResult {
  const sorted = [...dailyPrices].sort((a, b) => a.date.localeCompare(b.date));
  if (sorted.length < 2) {
    throw new Error('At least 2 daily prices are required for historical replay');
  }

  const d7 = worstPeakToTroughInWindow(sorted, 7);
  const d30 = worstPeakToTroughInWindow(sorted, 30);
  const d90 = worstPeakToTroughInWindow(sorted, 90);

  const recentSlice = sorted.slice(-31);
  const logReturns: number[] = [];
  for (let i = 1; i < recentSlice.length; i++) {
    const prev = recentSlice[i - 1]!.priceUsd;
    const curr = recentSlice[i]!.priceUsd;
    if (prev > 0 && curr > 0) {
      logReturns.push(Math.log(curr / prev));
    }
  }

  const mean =
    logReturns.length > 0
      ? logReturns.reduce((a, b) => a + b, 0) / logReturns.length
      : 0;
  const variance =
    logReturns.length > 1
      ? logReturns.reduce((sum, r) => sum + (r - mean) ** 2, 0) /
        (logReturns.length - 1)
      : 0;
  const sigmaDaily = Math.sqrt(variance);

  const horizonMovePct = (h: number) => (Math.exp(-1.645 * sigmaDaily * Math.sqrt(h)) - 1) * 100;

  return {
    observationStart: sorted[0]!.date,
    observationEnd: sorted[sorted.length - 1]!.date,
    windows: { d7, d30, d90 },
    parametric30d: {
      sigmaDaily,
      horizon95MovePct: {
        d7: horizonMovePct(7),
        d30: horizonMovePct(30),
        d90: horizonMovePct(90),
      },
    },
    disclaimer:
      'Past moves do not predict future moves. Parametric range is illustrative; it assumes independent, normally distributed returns and understates tail risk.',
  };
}
