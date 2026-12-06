import type { Obligation, RevenueStream, TreasurySnapshot } from './types.ts';

export interface ExecutiveBrief {
  headline: string;
  summary: string;
  highlights: string[];
  disclaimer: string;
}

function csvCell(value: string | number): string {
  const s = String(value);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

/**
 * Generate a plain-English executive summary strictly from precomputed snapshot values (§3.3, §6).
 */
export function buildExecutiveBrief(
  snapshot: TreasurySnapshot,
  obligations: Obligation[],
  revenues: RevenueStream[],
): ExecutiveBrief {
  const statusLabel = snapshot.policyStatus.replaceAll('_', ' ');
  const stableDays =
    snapshot.runway.stableDays !== null ? `${snapshot.runway.stableDays.toFixed(1)} days` : 'unconfigured';
  const marketDays =
    snapshot.runway.marketDays !== null ? `${snapshot.runway.marketDays.toFixed(1)} days` : 'unconfigured';

  const underfundedPhrase =
    snapshot.cashflow.stableUnderfundedDay !== null
      ? `Stablecoins are projected to go negative on day +${snapshot.cashflow.stableUnderfundedDay} (${snapshot.cashflow.stableUnderfundedDate}).`
      : 'Stablecoins remain positive across the 90-day projection horizon.';

  const confirmedOblCount = obligations.filter((o) => o.active && o.status === 'CONFIRMED').length;
  const confirmedRevCount = revenues.filter((r) => r.active && r.status === 'CONFIRMED').length;

  const summary =
    `Status is ${statusLabel}. Liquid treasury totals $${snapshot.valuation.totalUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })} ` +
    `($${snapshot.valuation.stableUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })} stablecoins, ` +
    `$${snapshot.valuation.volatileUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })} volatile). ` +
    `Against $${snapshot.burn.grossBurnMonthlyUsd.toFixed(2)}/mo confirmed gross burn (${confirmedOblCount} active obligations), ` +
    `Stable runway is ${stableDays} and Market runway is ${marketDays}. ${underfundedPhrase}`;

  const highlights: string[] = [
    `Volatile exposure: ${snapshot.valuation.volatileExposurePct.toFixed(1)}% of liquid treasury.`,
    `Spendable now (after 30-day float): $${snapshot.cashflow.spendableNowUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })}.`,
  ];

  if (snapshot.runway.payrollCoveragePaydays !== null) {
    highlights.push(
      `Next payroll coverage: ${snapshot.runway.payrollCoveragePaydays.toFixed(1)} paydays from stablecoins.`,
    );
  }
  if (confirmedRevCount > 0) {
    highlights.push(
      snapshot.runway.selfFunding
        ? `Net runway: Self-funding ($${snapshot.burn.expectedRevenueMonthlyUsd.toFixed(2)}/mo expected revenue covers gross burn).`
        : `Net runway: ${snapshot.runway.netDays?.toFixed(1) ?? '—'} days after $${snapshot.burn.expectedRevenueMonthlyUsd.toFixed(2)}/mo expected revenue.`,
    );
  }
  if (snapshot.alerts.length > 0) {
    highlights.push(
      `Active policy alerts (${snapshot.alerts.length}): ${snapshot.alerts.map((a) => a.type).join(', ')}.`,
    );
  }

  return {
    headline: `${statusLabel} · ${stableDays} Stable runway (${snapshot.asOfDate})`,
    summary,
    highlights,
    disclaimer:
      'Generated strictly from precomputed Runway Treasury engine numbers (not CoinGecko advice or financial guarantees).',
  };
}

/**
 * Export monthly treasury snapshot, confirmed obligations, and revenues as CSV (§3.3 P2).
 */
export function buildTreasuryReportCsv(
  snapshot: TreasurySnapshot,
  obligations: Obligation[],
  revenues: RevenueStream[],
): string {
  const rows: string[][] = [
    ['section', 'name', 'value', 'unit_or_frequency', 'notes'],
    ['meta', 'as_of_date', snapshot.asOfDate, 'ISO-8601', snapshot.policyStatus],
    ['valuation', 'STABLE', snapshot.valuation.stableUsd.toFixed(2), 'USD', 'Observed stablecoin prices'],
    ['valuation', 'VOLATILE', snapshot.valuation.volatileUsd.toFixed(2), 'USD', `${snapshot.valuation.volatileExposurePct.toFixed(1)}% exposure`],
    ['valuation', 'TOTAL', snapshot.valuation.totalUsd.toFixed(2), 'USD', 'Liquid treasury'],
    ['burn', 'gross_burn_monthly', snapshot.burn.grossBurnMonthlyUsd.toFixed(2), 'USD/month', 'Confirmed active obligations'],
    ['burn', 'expected_revenue_monthly', snapshot.burn.expectedRevenueMonthlyUsd.toFixed(2), 'USD/month', 'Confirmed active revenue'],
    ['burn', 'net_burn_monthly', snapshot.burn.netBurnMonthlyUsd.toFixed(2), 'USD/month', 'max(0, gross - revenue)'],
    ['runway', 'stable_runway_days', snapshot.runway.stableDays !== null ? snapshot.runway.stableDays.toFixed(1) : 'N/A', 'days', 'Stablecoins only'],
    ['runway', 'market_runway_days', snapshot.runway.marketDays !== null ? snapshot.runway.marketDays.toFixed(1) : 'N/A', 'days', 'Conversion costs ignored'],
    ['runway', 'stable_underfunded_date', snapshot.cashflow.stableUnderfundedDate ?? 'None (>90d)', 'date', snapshot.cashflow.stableUnderfundedDay !== null ? `day +${snapshot.cashflow.stableUnderfundedDay}` : ''],
  ];

  for (const o of obligations.filter((item) => item.status === 'CONFIRMED')) {
    rows.push([
      'obligation',
      o.name,
      o.amountUsd.toFixed(2),
      o.frequency,
      `${o.category} · ${o.active ? 'ACTIVE' : 'PAUSED'} · due ${o.nextDueDate}`,
    ]);
  }

  for (const r of revenues.filter((item) => item.status === 'CONFIRMED')) {
    rows.push([
      'revenue',
      r.name,
      r.monthlyAmountUsd.toFixed(2),
      r.frequency,
      `${r.active ? 'ACTIVE' : 'PAUSED'} · next ${r.nextExpectedDate}`,
    ]);
  }

  return rows.map((r) => r.map(csvCell).join(',')).join('\n') + '\n';
}
