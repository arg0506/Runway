import { DAYS_PER_MONTH, FREQUENCY_TO_MONTHLY } from './constants.ts';
import { addDaysUtc, advanceByFrequency, diffDaysUtc, formatUtcDate, parseUtcDate } from './date.ts';
import { evaluatePolicyAlerts } from './policy.ts';
import { valuateHoldings } from './valuation.ts';
import type {
  BurnMetrics,
  CashflowDayPoint,
  CashflowEvent,
  CashflowProjection,
  Obligation,
  RevenueStream,
  RunwayMetrics,
  TreasuryInput,
  TreasurySnapshot,
} from './types.ts';

export function computeBurnMetrics(
  obligations: Obligation[],
  revenues: RevenueStream[],
): BurnMetrics {
  const confirmedObligations = obligations.filter(
    (o) => o.active && o.status === 'CONFIRMED',
  );
  const confirmedRevenues = revenues.filter(
    (r) => r.active && r.status === 'CONFIRMED',
  );

  const grossBurnMonthlyUsd = confirmedObligations.reduce((sum, o) => {
    const safeAmount = Number.isFinite(o.amountUsd) && o.amountUsd > 0 ? o.amountUsd : 0;
    return sum + safeAmount * FREQUENCY_TO_MONTHLY[o.frequency];
  }, 0);
  const expectedRevenueMonthlyUsd = confirmedRevenues.reduce((sum, r) => {
    const safeMonthly =
      Number.isFinite(r.monthlyAmountUsd) && r.monthlyAmountUsd > 0 ? r.monthlyAmountUsd : 0;
    return sum + safeMonthly;
  }, 0);
  const netBurnMonthlyUsd = Math.max(0, grossBurnMonthlyUsd - expectedRevenueMonthlyUsd);

  return {
    grossBurnMonthlyUsd,
    expectedRevenueMonthlyUsd,
    netBurnMonthlyUsd,
    hasConfirmedRevenue: confirmedRevenues.length > 0,
  };
}

export function computeRunwayMetrics(input: {
  stableUsd: number;
  totalUsd: number;
  burn: BurnMetrics;
  obligations: Obligation[];
  asOfDate: string;
}): RunwayMetrics {
  const { stableUsd, totalUsd, burn, obligations, asOfDate } = input;

  if (burn.grossBurnMonthlyUsd <= 0) {
    return {
      stableMonths: null,
      stableDays: null,
      marketMonths: null,
      marketDays: null,
      netMonths: null,
      netDays: null,
      selfFunding: false,
      payrollCoveragePaydays: computeNextPayrollCoverage(stableUsd, obligations, asOfDate),
    };
  }

  const stableMonths = stableUsd / burn.grossBurnMonthlyUsd;
  const marketMonths = totalUsd / burn.grossBurnMonthlyUsd;

  let netMonths: number | null = null;
  let netDays: number | null = null;
  let selfFunding = false;

  if (burn.hasConfirmedRevenue) {
    if (burn.netBurnMonthlyUsd <= 0) {
      selfFunding = true;
    } else {
      netMonths = totalUsd / burn.netBurnMonthlyUsd;
      netDays = netMonths * DAYS_PER_MONTH;
    }
  }

  return {
    stableMonths,
    stableDays: stableMonths * DAYS_PER_MONTH,
    marketMonths,
    marketDays: marketMonths * DAYS_PER_MONTH,
    netMonths,
    netDays,
    selfFunding,
    payrollCoveragePaydays: computeNextPayrollCoverage(stableUsd, obligations, asOfDate),
  };
}

function computeNextPayrollCoverage(
  stableUsd: number,
  obligations: Obligation[],
  asOfDate: string,
): number | null {
  const activePayroll = obligations.filter(
    (o) => o.active && o.status === 'CONFIRMED' && o.category === 'PAYROLL',
  );
  if (activePayroll.length === 0) return null;

  const baseDate = parseUtcDate(asOfDate);
  let earliestOffset: number | null = null;
  let earliestAmount = 0;

  for (const item of activePayroll) {
    let cursor = parseUtcDate(item.nextDueDate);
    let offset = diffDaysUtc(cursor, baseDate);

    while (offset < 0) {
      const next = advanceByFrequency(cursor, item.frequency);
      if (!next) break;
      cursor = next;
      offset = diffDaysUtc(cursor, baseDate);
    }

    if (offset < 0) continue;
    if (earliestOffset === null || offset < earliestOffset) {
      earliestOffset = offset;
      earliestAmount = item.amountUsd;
    } else if (offset === earliestOffset) {
      earliestAmount += item.amountUsd;
    }
  }

  if (earliestOffset === null || earliestAmount <= 0) return null;
  return stableUsd / earliestAmount;
}

/**
 * Expand confirmed obligations (and optionally confirmed revenues) across [0..horizonDays].
 */
export function buildCashflowProjection(input: {
  asOfDate: string;
  stableUsd: number;
  totalUsd: number;
  obligations: Obligation[];
  revenues: RevenueStream[];
  horizonDays?: number;
  floatWindowDays?: number;
  includeExpectedRevenue?: boolean;
}): CashflowProjection {
  const horizonDays = input.horizonDays ?? 90;
  const floatWindowDays = input.floatWindowDays ?? 30;
  const includeRevenue = input.includeExpectedRevenue ?? false;
  const startDate = parseUtcDate(input.asOfDate);

  const eventsByDay = new Map<number, CashflowEvent[]>();
  const pushEvent = (dayOffset: number, event: CashflowEvent) => {
    if (dayOffset < 0 || dayOffset > horizonDays) return;
    const list = eventsByDay.get(dayOffset) ?? [];
    list.push(event);
    eventsByDay.set(dayOffset, list);
  };

  let obligationsInFloatWindow = 0;

  for (const obl of input.obligations) {
    if (!obl.active || obl.status !== 'CONFIRMED') continue;
    const safeAmount = Number.isFinite(obl.amountUsd) && obl.amountUsd > 0 ? obl.amountUsd : 0;
    if (safeAmount <= 0) continue;
    let cursor: Date | null = parseUtcDate(obl.nextDueDate);

    while (cursor !== null) {
      const offset = diffDaysUtc(cursor, startDate);
      if (offset > horizonDays) break;
      if (offset >= 0) {
        pushEvent(offset, {
          id: obl.id,
          name: obl.name,
          kind: 'OBLIGATION',
          category: obl.category,
          amountUsd: safeAmount,
        });
        if (offset <= floatWindowDays) {
          obligationsInFloatWindow += safeAmount;
        }
      }
      cursor = advanceByFrequency(cursor, obl.frequency);
    }
  }

  if (includeRevenue) {
    for (const rev of input.revenues) {
      if (!rev.active || rev.status !== 'CONFIRMED') continue;
      const safeMonthly =
        Number.isFinite(rev.monthlyAmountUsd) && rev.monthlyAmountUsd > 0
          ? rev.monthlyAmountUsd
          : 0;
      if (safeMonthly <= 0) continue;
      const perEventUsd =
        safeMonthly / (FREQUENCY_TO_MONTHLY[rev.frequency] || 1);
      let cursor: Date | null = parseUtcDate(rev.nextExpectedDate);

      while (cursor !== null) {
        const offset = diffDaysUtc(cursor, startDate);
        if (offset > horizonDays) break;
        if (offset >= 0) {
          pushEvent(offset, {
            id: rev.id,
            name: rev.name,
            kind: 'REVENUE',
            amountUsd: perEventUsd,
          });
        }
        cursor = advanceByFrequency(cursor, rev.frequency);
      }
    }
  }

  const series: CashflowDayPoint[] = [];
  let stableBal = input.stableUsd;
  let marketBal = input.totalUsd;
  let stableUnderfundedDay: number | null = null;
  let stableUnderfundedDate: string | null = null;
  let marketUnderfundedDay: number | null = null;
  let marketUnderfundedDate: string | null = null;

  for (let day = 0; day <= horizonDays; day++) {
    const dateStr = formatUtcDate(addDaysUtc(startDate, day));
    const dayEvents = eventsByDay.get(day) ?? [];

    for (const ev of dayEvents) {
      const delta = ev.kind === 'OBLIGATION' ? -ev.amountUsd : ev.amountUsd;
      stableBal += delta;
      marketBal += delta;
    }

    if (stableUnderfundedDay === null && stableBal < 0) {
      stableUnderfundedDay = day;
      stableUnderfundedDate = dateStr;
    }
    if (marketUnderfundedDay === null && marketBal < 0) {
      marketUnderfundedDay = day;
      marketUnderfundedDate = dateStr;
    }

    series.push({
      dayOffset: day,
      date: dateStr,
      stableBalanceUsd: stableBal,
      marketBalanceUsd: marketBal,
      events: dayEvents,
    });
  }

  return {
    stableUnderfundedDay,
    stableUnderfundedDate,
    marketUnderfundedDay,
    marketUnderfundedDate,
    stableSeries: series,
    marketSeries: series,
    spendableNowUsd: Math.max(0, input.stableUsd - obligationsInFloatWindow),
  };
}

/**
 * Compute full deterministic treasury snapshot (§6).
 */
export function analyzeTreasury(input: TreasuryInput): TreasurySnapshot {
  const valuation = valuateHoldings(input.holdings);
  const burn = computeBurnMetrics(input.obligations, input.revenues);
  const runway = computeRunwayMetrics({
    stableUsd: valuation.stableUsd,
    totalUsd: valuation.totalUsd,
    burn,
    obligations: input.obligations,
    asOfDate: input.asOfDate,
  });
  const cashflow = buildCashflowProjection({
    asOfDate: input.asOfDate,
    stableUsd: valuation.stableUsd,
    totalUsd: valuation.totalUsd,
    obligations: input.obligations,
    revenues: input.revenues,
    horizonDays: input.horizonDays ?? 90,
    floatWindowDays: input.policy.floatWindowDays,
    includeExpectedRevenue: input.includeExpectedRevenue ?? false,
  });

  const confirmedObligationCount = input.obligations.filter(
    (o) => o.active && o.status === 'CONFIRMED',
  ).length;

  const { policyStatus, alerts } = evaluatePolicyAlerts({
    asOfDate: input.asOfDate,
    valuation,
    runway,
    cashflow,
    confirmedObligationCount,
    policy: input.policy,
    ...(input.dataAgeMinutes !== undefined ? { dataAgeMinutes: input.dataAgeMinutes } : {}),
    ...(input.draftPaymentUsd !== undefined ? { draftPaymentUsd: input.draftPaymentUsd } : {}),
    ...(input.depegAlert !== undefined ? { depegAlert: input.depegAlert } : {}),
  });

  return {
    asOfDate: input.asOfDate,
    valuation,
    burn,
    runway,
    cashflow,
    policyStatus,
    alerts,
    assumptions: [
      { name: 'days_per_month', value: String(DAYS_PER_MONTH) },
      {
        name: 'revenue_included',
        value: String(input.includeExpectedRevenue ?? false),
      },
      { name: 'conversion_costs', value: 'ignored in market runway' },
      { name: 'computed_by', value: 'Runway Treasury deterministic engine (not CoinGecko)' },
    ],
  };
}
