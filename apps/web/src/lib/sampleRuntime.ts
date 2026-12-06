import {
  analyzeTreasury,
  computeHistoricalReplay,
  computeSwapSizing,
  createSampleTreasuryInput,
  DEFAULT_POLICY,
  runStressTest,
} from '@runway/engine';
import type {
  HistoricalPricePoint,
  Obligation,
  PolicyConfig,
  StressScenario,
  TreasuryInput,
} from '@runway/engine';
import type { ApiAlertRecord, SwapQuoteResponse, TreasuryAppState } from './types.ts';

/**
 * Deterministic 365-day illustrative SOL series for offline Sample Data Mode replay preview.
 */
function buildSampleHistoricalPrices(): HistoricalPricePoint[] {
  const start = new Date('2025-12-07T00:00:00Z').getTime();
  const points: HistoricalPricePoint[] = [];
  for (let i = 0; i < 365; i++) {
    const date = new Date(start + i * 86_400_000).toISOString().slice(0, 10);
    // Synthetic wave with a realistic ~38% peak-to-trough drawdown mid-year
    let price = 165 + Math.sin(i / 18) * 32;
    if (i >= 180 && i <= 210) {
      price = 195 - ((i - 180) / 30) * 74;
    }
    points.push({ date, priceUsd: Number(price.toFixed(2)) });
  }
  return points;
}

export function createInitialSampleInput(): TreasuryInput {
  const base = createSampleTreasuryInput(new Date().toISOString().slice(0, 10));
  // Keep §6.9 day offsets (+3, +5, +7) aligned to today's date in Sample Mode
  const todayMs = new Date(`${base.asOfDate}T00:00:00Z`).getTime();
  const plusDays = (d: number) => new Date(todayMs + d * 86_400_000).toISOString().slice(0, 10);

  return {
    ...base,
    obligations: [
      { ...base.obligations[0]!, nextDueDate: plusDays(3) },
      { ...base.obligations[1]!, nextDueDate: plusDays(5) },
      { ...base.obligations[2]!, nextDueDate: plusDays(7) },
      {
        id: 'sample-suggested-design',
        name: 'Design retainer (Suggested)',
        category: 'CONTRACTOR',
        payee: 'SampleDesign9999999999999999999999999999999',
        asset: 'USDC',
        amountUsd: 1200,
        frequency: 'MONTHLY',
        nextDueDate: plusDays(12),
        essential: false,
        active: false,
        origin: 'DETECTED',
        status: 'SUGGESTED',
        confidence: 'MEDIUM',
        evidenceSignatures: ['sample-sig-d1', 'sample-sig-d2', 'sample-sig-d3'],
      },
    ],
  };
}

export function computeSampleState(
  input: TreasuryInput,
  horizonDays = 90,
  includeRevenue = false,
  stressScenario?: StressScenario | null,
): TreasuryAppState {
  const nowIso = new Date().toISOString();
  const effectiveInput: TreasuryInput = {
    ...input,
    horizonDays,
    includeExpectedRevenue: includeRevenue,
  };
  const snapshot = analyzeTreasury(effectiveInput);
  const stressResult = stressScenario ? runStressTest(effectiveInput, stressScenario) : null;
  const replayResult = computeHistoricalReplay(buildSampleHistoricalPrices());

  const alerts: ApiAlertRecord[] = snapshot.alerts.map((a, idx) => ({
    id: `sample-alert-${idx}-${a.type}`,
    walletAddress: 'SampleTreasury111111111111111111111111111111',
    type: a.type,
    severity: a.severity,
    metric: a.metric,
    currentValue: String(a.currentValue),
    threshold: String(a.threshold),
    message: a.message,
    status: 'OPEN',
    cooldownUntil: null,
    observedAt: nowIso,
  }));

  return {
    snapshot,
    obligations: effectiveInput.obligations,
    revenues: effectiveInput.revenues,
    policy: effectiveInput.policy ?? DEFAULT_POLICY,
    alerts,
    stressResult,
    replayResult: { ...replayResult, coin_id: 'solana (sample)' },
    dataQuality: {
      observedAt: nowIso,
      dataAgeMinutes: 0,
      cached: false,
      source: 'sample_fixture',
      stale: false,
      error: null,
    },
    attribution: {
      provider: 'CoinGecko',
      label: 'Data by CoinGecko',
      observedAt: nowIso,
    },
  };
}

export function computeSampleSwapQuote(
  input: TreasuryInput,
  obligations: Obligation[],
  policy: PolicyConfig,
): SwapQuoteResponse {
  const snapshot = analyzeTreasury({ ...input, obligations, policy });
  const sizing = computeSwapSizing({
    snapshot,
    obligations,
    asOfDate: snapshot.asOfDate,
    policy,
    feeReserveUsd: 0,
  });
  const solAmount = sizing.sellUsd / 150;
  return {
    quote_id: 'sample-quote-1',
    alert_id: 'sample-alert-0-PAYROLL_AT_RISK',
    sell_asset: 'SOL',
    sell_amount: solAmount.toFixed(2),
    sell_usd: sizing.sellUsd.toFixed(2),
    buy_asset: 'USDC',
    expected_out: sizing.sellUsd.toFixed(2),
    min_out: (sizing.sellUsd * (1 - policy.maxSwapSlippageBps / 10_000)).toFixed(2),
    price_impact_bps: 4,
    slippage_bps: policy.maxSwapSlippageBps,
    expires_at: new Date(Date.now() + 60_000).toISOString(),
    remaining_gap_usd: sizing.remainingGapUsd.toFixed(2),
    burn_reduction_needed_monthly_usd: sizing.burnReductionNeededMonthlyUsd.toFixed(2),
    before: sizing.before,
    after: sizing.after,
    note: sizing.note,
  };
}
