import { DAYS_PER_MONTH } from './constants.ts';
import { buildCashflowProjection } from './cashflow.ts';
import { advanceByFrequency, diffDaysUtc, parseUtcDate } from './date.ts';
import type {
  Obligation,
  PolicyConfig,
  RevenueStream,
  SwapSizingResult,
  TreasurySnapshot,
} from './types.ts';

export interface ComputeSwapSizingInput {
  snapshot: TreasurySnapshot;
  obligations: Obligation[];
  revenues?: RevenueStream[];
  asOfDate: string;
  policy: PolicyConfig;
  /** Optional override in USD (defaults to feeReserveSol * solPriceUsd, or 0 if SOL price unavailable). */
  feeReserveUsd?: number;
  horizonDays?: number;
}

/**
 * Sum confirmed obligations due within the payroll lookahead window [0..payrollLookaheadDays].
 */
function sumObligationsInLookahead(
  obligations: Obligation[],
  asOfDate: string,
  lookaheadDays: number,
): number {
  const start = parseUtcDate(asOfDate);
  let total = 0;

  for (const obl of obligations) {
    if (!obl.active || obl.status !== 'CONFIRMED') continue;
    let cursor: Date | null = parseUtcDate(obl.nextDueDate);
    while (cursor !== null) {
      const offset = diffDaysUtc(cursor, start);
      if (offset > lookaheadDays) break;
      if (offset >= 0) total += obl.amountUsd;
      cursor = advanceByFrequency(cursor, obl.frequency);
    }
  }
  return total;
}

/**
 * Compute sized corrective swap (volatile -> stable) and before/after runway (§6.8, §9.3).
 */
export function computeSwapSizing(input: ComputeSwapSizingInput): SwapSizingResult {
  const { snapshot, obligations, revenues = [], asOfDate, policy } = input;
  const { stableUsd, volatileUsd, totalUsd, volatileExposurePct } = snapshot.valuation;
  const grossBurn = snapshot.burn.grossBurnMonthlyUsd;

  const solHolding = snapshot.valuation.items.find(
    (h) => !h.isStablecoin && (h.symbol.toUpperCase() === 'SOL' || h.symbol.toUpperCase() === 'WSOL'),
  );
  const defaultFeeReserveUsd =
    solHolding && solHolding.priceUsd !== null
      ? policy.feeReserveSol * solHolding.priceUsd
      : 0;
  const feeReserveUsd = input.feeReserveUsd ?? defaultFeeReserveUsd;

  const lookaheadObligations = sumObligationsInLookahead(
    obligations,
    asOfDate,
    policy.payrollLookaheadDays,
  );
  const requiredStableUsd = lookaheadObligations * 1.1;
  const stableShortfallUsd = Math.max(0, requiredStableUsd - stableUsd);

  const capFraction = policy.maxVolatileExposurePct / 100;
  const exposureSellUsd = Math.max(0, volatileUsd - capFraction * totalUsd);
  const payrollSellUsd = stableShortfallUsd;

  const maxConvertibleUsd = Math.max(0, volatileUsd - feeReserveUsd);
  const sellUsd = Math.min(maxConvertibleUsd, Math.max(exposureSellUsd, payrollSellUsd));

  const convertibleForPayroll = Math.min(stableShortfallUsd, maxConvertibleUsd);
  const remainingGapUsd = Math.max(0, stableShortfallUsd - convertibleForPayroll);
  const burnReductionNeededMonthlyUsd =
    policy.minMarketRunwayMonths > 0
      ? Math.max(0, grossBurn - totalUsd / policy.minMarketRunwayMonths)
      : 0;

  const afterStableUsd = stableUsd + sellUsd;
  const afterVolatileUsd = Math.max(0, volatileUsd - sellUsd);
  const afterTotalUsd = afterStableUsd + afterVolatileUsd;
  const afterExposurePct =
    afterTotalUsd > 0 ? (afterVolatileUsd / afterTotalUsd) * 100 : 0;

  const afterStableRunwayMonths =
    grossBurn > 0 ? afterStableUsd / grossBurn : null;
  const afterStableRunwayDays =
    afterStableRunwayMonths !== null
      ? afterStableRunwayMonths * DAYS_PER_MONTH
      : null;

  const afterCashflow = buildCashflowProjection({
    asOfDate,
    stableUsd: afterStableUsd,
    totalUsd: afterTotalUsd,
    obligations,
    revenues,
    horizonDays: input.horizonDays ?? 90,
    floatWindowDays: policy.floatWindowDays,
    includeExpectedRevenue: false,
  });

  return {
    requiredStableUsd,
    stableShortfallUsd,
    exposureSellUsd,
    payrollSellUsd,
    maxConvertibleUsd,
    sellUsd,
    remainingGapUsd,
    burnReductionNeededMonthlyUsd,
    before: {
      stableUsd,
      volatileUsd,
      totalUsd,
      volatileExposurePct,
      stableRunwayMonths: snapshot.runway.stableMonths,
      stableRunwayDays: snapshot.runway.stableDays,
      stableUnderfundedDay: snapshot.cashflow.stableUnderfundedDay,
      stableUnderfundedDate: snapshot.cashflow.stableUnderfundedDate,
    },
    after: {
      stableUsd: afterStableUsd,
      volatileUsd: afterVolatileUsd,
      totalUsd: afterTotalUsd,
      volatileExposurePct: afterExposurePct,
      stableRunwayMonths: afterStableRunwayMonths,
      stableRunwayDays: afterStableRunwayDays,
      stableUnderfundedDay: afterCashflow.stableUnderfundedDay,
      stableUnderfundedDate: afterCashflow.stableUnderfundedDate,
    },
    note: 'A swap converts volatile runway into stable runway; it does not create runway.',
  };
}
