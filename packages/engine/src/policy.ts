import type {
  AlertSeverity,
  CashflowProjection,
  PolicyAlert,
  PolicyConfig,
  PolicyStatus,
  RunwayMetrics,
  ValuationResult,
} from './types.ts';

export interface EvaluatePolicyInput {
  asOfDate: string;
  valuation: ValuationResult;
  runway: RunwayMetrics;
  cashflow: CashflowProjection;
  confirmedObligationCount: number;
  policy: PolicyConfig;
  dataAgeMinutes?: number;
  draftPaymentUsd?: number;
  depegAlert?: PolicyAlert | null;
}

export interface PolicyEvaluationResult {
  policyStatus: PolicyStatus;
  alerts: PolicyAlert[];
}

/**
 * Evaluate monitoring policy thresholds (§7, §9.1).
 * Never emits "safe" or "guaranteed".
 */
export function evaluatePolicyAlerts(input: EvaluatePolicyInput): PolicyEvaluationResult {
  const {
    valuation,
    runway,
    cashflow,
    confirmedObligationCount,
    policy,
    dataAgeMinutes = 0,
    draftPaymentUsd,
    depegAlert,
  } = input;

  const alerts: PolicyAlert[] = [];

  // 1. Payroll at risk (critical): stable balance goes negative inside lookahead window
  if (
    cashflow.stableUnderfundedDay !== null &&
    cashflow.stableUnderfundedDay <= policy.payrollLookaheadDays
  ) {
    alerts.push({
      type: 'PAYROLL_AT_RISK',
      severity: 'CRITICAL',
      metric: 'stable_underfunded_day',
      currentValue: cashflow.stableUnderfundedDay,
      threshold: policy.payrollLookaheadDays,
      message: `Stablecoin balance runs short on day ${cashflow.stableUnderfundedDay} (within ${policy.payrollLookaheadDays}-day payroll lookahead).`,
    });
  }

  // 2. Runway below target (warning): market runway < minMarketRunwayMonths
  if (runway.marketMonths !== null && runway.marketMonths < policy.minMarketRunwayMonths) {
    alerts.push({
      type: 'RUNWAY_BELOW_TARGET',
      severity: 'WARNING',
      metric: 'market_runway_months',
      currentValue: Number(runway.marketMonths.toFixed(2)),
      threshold: policy.minMarketRunwayMonths,
      message: `Market runway (${runway.marketMonths.toFixed(2)} mo) is below the ${policy.minMarketRunwayMonths}-month target.`,
    });
  }

  // 3. Volatile exposure high (warning): volatile exposure > cap
  if (valuation.volatileExposurePct > policy.maxVolatileExposurePct) {
    alerts.push({
      type: 'VOLATILE_EXPOSURE_HIGH',
      severity: 'WARNING',
      metric: 'volatile_exposure_pct',
      currentValue: Number(valuation.volatileExposurePct.toFixed(2)),
      threshold: policy.maxVolatileExposurePct,
      message: `Volatile asset exposure (${valuation.volatileExposurePct.toFixed(1)}%) exceeds ${policy.maxVolatileExposurePct}% cap.`,
    });
  }

  // 4. Stablecoin depeg (if pre-evaluated from 2 consecutive observations)
  if (depegAlert) {
    alerts.push(depegAlert);
  }

  // 5. Draft payment exceeds spendable_now (critical)
  if (draftPaymentUsd !== undefined && draftPaymentUsd > cashflow.spendableNowUsd) {
    alerts.push({
      type: 'PAYMENT_EXCEEDS_SPENDABLE',
      severity: 'CRITICAL',
      metric: 'draft_payment_usd',
      currentValue: Number(draftPaymentUsd.toFixed(2)),
      threshold: Number(cashflow.spendableNowUsd.toFixed(2)),
      message: `Draft payment ($${draftPaymentUsd.toFixed(2)}) exceeds spendable stablecoins ($${cashflow.spendableNowUsd.toFixed(2)}).`,
    });
  }

  // 6. Stale or missing data (info)
  const isStale = dataAgeMinutes > policy.dataFreshnessWindowMinutes;
  const hasHighUnpriced = valuation.unpricedRatio > 0.1 || valuation.unpricedCount > 0;
  if (isStale || hasHighUnpriced) {
    alerts.push({
      type: 'STALE_OR_MISSING_DATA',
      severity: 'INFO',
      metric: isStale ? 'data_age_minutes' : 'unpriced_assets',
      currentValue: isStale ? dataAgeMinutes : valuation.unpricedCount,
      threshold: isStale ? policy.dataFreshnessWindowMinutes : '10%',
      message: isStale
        ? `Market data is ${dataAgeMinutes} minutes old (freshness window: ${policy.dataFreshnessWindowMinutes} min).`
        : `${valuation.unpricedCount} liquid token(s) lacked a price and were excluded from USD totals.`,
    });
  }

  const insufficientData =
    confirmedObligationCount === 0 || valuation.unpricedRatio > 0.1;

  let policyStatus: PolicyStatus;
  if (insufficientData) {
    policyStatus = 'INSUFFICIENT_DATA';
  } else if (alerts.some((a) => a.severity === 'CRITICAL')) {
    policyStatus = 'ACTION_NEEDED';
  } else if (alerts.some((a) => a.severity === 'WARNING')) {
    policyStatus = 'WATCH';
  } else {
    policyStatus = 'HEALTHY';
  }

  return { policyStatus, alerts };
}

/**
 * Evaluate stablecoin depeg from ordered price observations (§9.4).
 * Requires 2 consecutive observations exceeding warning/critical bps thresholds.
 */
export function evaluateDepegObservations(input: {
  symbol: string;
  observations: number[];
  policy: PolicyConfig;
}): { severity: Exclude<AlertSeverity, 'INFO'> | null; deviationBps: number; alert: PolicyAlert | null } {
  const { symbol, observations, policy } = input;
  if (observations.length < 2) {
    const latest = observations[observations.length - 1];
    const deviationBps = latest !== undefined ? Math.abs(latest - 1) * 10_000 : 0;
    return { severity: null, deviationBps, alert: null };
  }

  const prev = observations[observations.length - 2]!;
  const curr = observations[observations.length - 1]!;
  const prevBps = Math.abs(prev - 1) * 10_000;
  const currBps = Math.abs(curr - 1) * 10_000;

  let severity: Exclude<AlertSeverity, 'INFO'> | null = null;
  let threshold = policy.depegWarningBps;

  if (prevBps >= policy.depegCriticalBps && currBps >= policy.depegCriticalBps) {
    severity = 'CRITICAL';
    threshold = policy.depegCriticalBps;
  } else if (prevBps >= policy.depegWarningBps && currBps >= policy.depegWarningBps) {
    severity = 'WARNING';
    threshold = policy.depegWarningBps;
  }

  if (!severity) {
    return { severity: null, deviationBps: currBps, alert: null };
  }

  return {
    severity,
    deviationBps: currBps,
    alert: {
      type: 'STABLECOIN_DEPEG',
      severity,
      metric: 'depeg_bps',
      currentValue: Number(currBps.toFixed(1)),
      threshold,
      message: `${symbol} observed price deviated by ${currBps.toFixed(0)} bps over 2 consecutive observations (note: aggregated price may differ from DEX execution price).`,
    },
  };
}

/**
 * Hysteresis check (§9.2): metric must clear its threshold by 5% (relative) before resolving.
 */
export function shouldResolveWithHysteresis(input: {
  current: number;
  threshold: number;
  direction: 'BELOW_MAX' | 'ABOVE_MIN';
  hysteresisPct?: number;
}): boolean {
  const factor = (input.hysteresisPct ?? 5) / 100;
  if (input.direction === 'BELOW_MAX') {
    return input.current <= input.threshold * (1 - factor);
  }
  return input.current >= input.threshold * (1 + factor);
}

export function isInCooldown(cooldownUntilIso: string | null | undefined, nowIso: string): boolean {
  if (!cooldownUntilIso) return false;
  return new Date(cooldownUntilIso).getTime() > new Date(nowIso).getTime();
}
