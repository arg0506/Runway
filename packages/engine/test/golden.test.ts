import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DAYS_PER_MONTH,
  DEFAULT_POLICY,
  analyzeTreasury,
  runStressTest,
  computeSwapSizing,
  evaluatePolicyAlerts,
} from '../src/index.ts';

describe('§6.9 Golden Example — Demo Treasury & Swap', () => {
  const asOfDate = '2026-12-06';

  const holdings = [
    {
      mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
      symbol: 'USDC',
      amount: 8000,
      priceUsd: 1.0,
      isStablecoin: true,
    },
    {
      mint: 'So11111111111111111111111111111111111111112',
      symbol: 'SOL',
      amount: 100,
      priceUsd: 150,
      isStablecoin: false,
    },
  ];

  const obligations = [
    {
      id: 'obl-payroll',
      name: 'Team payroll',
      category: 'PAYROLL' as const,
      payee: 'payroll-batch',
      asset: 'USDC',
      amountUsd: 5000,
      frequency: 'BIWEEKLY' as const,
      nextDueDate: '2026-12-09', // day +3
      essential: true,
      active: true,
      origin: 'DETECTED' as const,
      status: 'CONFIRMED' as const,
    },
    {
      id: 'obl-contractors',
      name: 'Contractors',
      category: 'CONTRACTOR' as const,
      payee: 'contractors-wallet',
      asset: 'USDC',
      amountUsd: 2000,
      frequency: 'MONTHLY' as const,
      nextDueDate: '2026-12-11', // day +5
      essential: true,
      active: true,
      origin: 'DETECTED' as const,
      status: 'CONFIRMED' as const,
    },
    {
      id: 'obl-infra',
      name: 'Infrastructure',
      category: 'INFRA' as const,
      payee: 'infra-wallet',
      asset: 'USDC',
      amountUsd: 500,
      frequency: 'MONTHLY' as const,
      nextDueDate: '2026-12-13', // day +7
      essential: true,
      active: true,
      origin: 'MANUAL' as const,
      status: 'CONFIRMED' as const,
    },
  ];

  it('uses single month constant DAYS_PER_MONTH = 30.4375', () => {
    assert.equal(DAYS_PER_MONTH, 365.25 / 12);
    assert.equal(DAYS_PER_MONTH, 30.4375);
  });

  it('matches every golden baseline metric and cash-flow date in §6.9', () => {
    const snapshot = analyzeTreasury({
      asOfDate,
      holdings,
      obligations,
      revenues: [],
      policy: DEFAULT_POLICY,
      horizonDays: 90,
    });

    assert.equal(snapshot.valuation.stableUsd, 8000);
    assert.equal(snapshot.valuation.volatileUsd, 15000);
    assert.equal(snapshot.valuation.totalUsd, 23000);
    assert.ok(Math.abs(snapshot.valuation.volatileExposurePct - 65.21739) < 0.01);

    // 5000 * (30.4375 / 14) + 2000 + 500 = 13370.5357...
    assert.ok(Math.abs(snapshot.burn.grossBurnMonthlyUsd - 13370.54) < 0.01);

    // Stable runway: 8000 / 13370.5357 = 0.59833 mo -> 18.21 days
    assert.ok(Math.abs((snapshot.runway.stableMonths ?? 0) - 0.6) < 0.01);
    assert.ok(Math.abs((snapshot.runway.stableDays ?? 0) - 18.2) < 0.05);

    // Market runway: 23000 / 13370.5357 = 1.7202 mo -> 52.36 days
    assert.ok(Math.abs((snapshot.runway.marketMonths ?? 0) - 1.72) < 0.01);
    assert.ok(Math.abs((snapshot.runway.marketDays ?? 0) - 52.4) < 0.06);

    // Payroll coverage: 8000 / 5000 = 1.6 paydays
    assert.equal(snapshot.runway.payrollCoveragePaydays, 1.6);

    // Cash flow stable series: d3=3000, d5=1000, d7=500, d17=-4500 -> underfunded day 17
    assert.equal(snapshot.cashflow.stableUnderfundedDay, 17);
    assert.equal(snapshot.cashflow.stableSeries[3]?.stableBalanceUsd, 3000);
    assert.equal(snapshot.cashflow.stableSeries[5]?.stableBalanceUsd, 1000);
    assert.equal(snapshot.cashflow.stableSeries[7]?.stableBalanceUsd, 500);
    assert.equal(snapshot.cashflow.stableSeries[17]?.stableBalanceUsd, -4500);

    // Alerts
    const alertTypes = snapshot.alerts.map((a) => a.type);
    assert.ok(alertTypes.includes('PAYROLL_AT_RISK'));
    assert.ok(alertTypes.includes('VOLATILE_EXPOSURE_HIGH'));
    assert.ok(alertTypes.includes('RUNWAY_BELOW_TARGET'));
    assert.equal(snapshot.policyStatus, 'ACTION_NEEDED');
  });

  it('matches §6.9 stress tests (SOL -30% and SOL -50%) without changing Stable runway', () => {
    const base = analyzeTreasury({
      asOfDate,
      holdings,
      obligations,
      revenues: [],
      policy: DEFAULT_POLICY,
    });

    const stress30 = runStressTest(
      { asOfDate, holdings, obligations, revenues: [], policy: DEFAULT_POLICY },
      { solDrawdownPct: 30, applyToAllVolatile: false, revenueReductionPct: 0, revenueMonths: 1, expenseIncreasePct: 0 },
    );
    assert.equal(stress30.valuation.totalUsd, 18500);
    assert.ok(Math.abs((stress30.runway.marketMonths ?? 0) - 1.38) < 0.01);
    assert.ok(Math.abs((stress30.runway.marketDays ?? 0) - 42.1) < 0.05);
    assert.equal(stress30.runway.stableDays, base.runway.stableDays);

    const stress50 = runStressTest(
      { asOfDate, holdings, obligations, revenues: [], policy: DEFAULT_POLICY },
      { solDrawdownPct: 50, applyToAllVolatile: false, revenueReductionPct: 0, revenueMonths: 1, expenseIncreasePct: 0 },
    );
    assert.equal(stress50.valuation.totalUsd, 15500);
    assert.ok(Math.abs((stress50.runway.marketMonths ?? 0) - 1.16) < 0.01);
    assert.ok(Math.abs((stress50.runway.marketDays ?? 0) - 35.3) < 0.05);
    assert.equal(stress50.runway.stableDays, base.runway.stableDays);
  });

  it('matches §6.9 corrective swap sizing and post-swap runway & alert downgrade', () => {
    const base = analyzeTreasury({
      asOfDate,
      holdings,
      obligations,
      revenues: [],
      policy: DEFAULT_POLICY,
    });

    // Exclude fee reserve for the pure §6.9 golden swap math check
    const sizing = computeSwapSizing({
      snapshot: base,
      obligations,
      asOfDate,
      policy: DEFAULT_POLICY,
      feeReserveUsd: 0,
    });

    assert.equal(sizing.sellUsd, 9250);
    assert.ok(Math.abs(sizing.after.stableUsd - 17250) < 0.01);
    assert.ok(Math.abs((sizing.after.stableRunwayMonths ?? 0) - 1.29) < 0.01);
    assert.ok(Math.abs((sizing.after.stableRunwayDays ?? 0) - 39.3) < 0.06);
    assert.equal(sizing.after.stableUnderfundedDay, 31);
    assert.ok(Math.abs(sizing.after.volatileExposurePct - 25) < 0.01);

    // Post-swap holdings: 17,250 USDC + 5,750 SOL -> PAYROLL_AT_RISK clears, WATCH remains
    const afterAlerts = evaluatePolicyAlerts({
      asOfDate,
      valuation: {
        stableUsd: 17250,
        volatileUsd: 5750,
        totalUsd: 23000,
        volatileExposurePct: 25,
        unpricedCount: 0,
        unpricedRatio: 0,
        priceUnavailableMints: [],
        items: [],
      },
      runway: {
        stableMonths: sizing.after.stableRunwayMonths,
        stableDays: sizing.after.stableRunwayDays,
        marketMonths: base.runway.marketMonths,
        marketDays: base.runway.marketDays,
        netMonths: null,
        netDays: null,
        selfFunding: false,
        payrollCoveragePaydays: 3.45,
      },
      cashflow: {
        stableUnderfundedDay: 31,
        stableUnderfundedDate: '2027-01-06',
        marketUnderfundedDay: null,
        marketUnderfundedDate: null,
        stableSeries: [],
        marketSeries: [],
        spendableNowUsd: 4750,
      },
      confirmedObligationCount: 3,
      policy: DEFAULT_POLICY,
    });

    assert.equal(afterAlerts.policyStatus, 'WATCH');
    assert.equal(
      afterAlerts.alerts.some((a) => a.type === 'PAYROLL_AT_RISK'),
      false,
    );
    assert.equal(
      afterAlerts.alerts.some((a) => a.type === 'RUNWAY_BELOW_TARGET'),
      true,
    );
  });
});
