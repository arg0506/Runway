import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  valuateHoldings,
  computeBurnMetrics,
  detectRecurringFlows,
  analyzeTreasury,
  runStressTest,
  computeHistoricalReplay,
  computeSwapSizing,
  evaluateDepegObservations,
  shouldResolveWithHysteresis,
  isInCooldown,
  DEFAULT_POLICY,
  USDC_MINT,
  WRAPPED_SOL_MINT,
} from '../src/index.ts';

describe('Valuation & data quality rules (§6.1, §9.4)', () => {
  it('sets valueUsd to null for unpriced tokens, excludes them from totals, and flags priceUnavailable', () => {
    const res = valuateHoldings([
      { mint: 'USDC', symbol: 'USDC', amount: 1000, priceUsd: 1, isStablecoin: true },
      { mint: 'SCAM', symbol: 'LOOKALIKE', amount: 50000, priceUsd: null, isStablecoin: false },
      { mint: 'SOL_STAKED', symbol: 'mSOL', amount: 10, priceUsd: 150, isStablecoin: false, isStakedOrLocked: true },
    ]);

    assert.equal(res.stableUsd, 1000);
    assert.equal(res.volatileUsd, 0);
    assert.equal(res.totalUsd, 1000);
    assert.equal(res.unpricedCount, 1);
    assert.deepEqual(res.priceUnavailableMints, ['SCAM']);
    assert.equal(res.items.find((i) => i.mint === 'SCAM')?.valueUsd, null);
    assert.equal(res.items.find((i) => i.mint === 'SOL_STAKED')?.excludedFromLiquid, true);
  });

  it('values stablecoins at observed market price, not assumed $1.00', () => {
    const res = valuateHoldings([
      { mint: 'USDC', symbol: 'USDC', amount: 10000, priceUsd: 0.985, isStablecoin: true },
    ]);
    assert.equal(res.stableUsd, 9850);
    assert.equal(res.totalUsd, 9850);
  });

  it('returns null runway (not Infinity/0) when gross burn is zero and marks INSUFFICIENT_DATA', () => {
    const snap = analyzeTreasury({
      asOfDate: '2026-12-06',
      holdings: [{ mint: 'USDC', symbol: 'USDC', amount: 10000, priceUsd: 1, isStablecoin: true }],
      obligations: [],
      revenues: [],
      policy: DEFAULT_POLICY,
    });
    assert.equal(snap.runway.stableMonths, null);
    assert.equal(snap.runway.marketMonths, null);
    assert.equal(snap.policyStatus, 'INSUFFICIENT_DATA');
  });
});

describe('Property checks (§18)', () => {
  const baseObligations = [
    {
      id: 'o1',
      name: 'Payroll',
      category: 'PAYROLL' as const,
      payee: 'p1',
      asset: 'USDC',
      amountUsd: 4000,
      frequency: 'MONTHLY' as const,
      nextDueDate: '2026-12-10',
      essential: true,
      active: true,
      origin: 'MANUAL' as const,
      status: 'CONFIRMED' as const,
    },
  ];

  it('runway is non-decreasing in STABLE and non-increasing in burn', () => {
    const lowStable = analyzeTreasury({
      asOfDate: '2026-12-06',
      holdings: [{ mint: 'USDC', symbol: 'USDC', amount: 4000, priceUsd: 1, isStablecoin: true }],
      obligations: baseObligations,
      revenues: [],
      policy: DEFAULT_POLICY,
    });
    const highStable = analyzeTreasury({
      asOfDate: '2026-12-06',
      holdings: [{ mint: 'USDC', symbol: 'USDC', amount: 8000, priceUsd: 1, isStablecoin: true }],
      obligations: baseObligations,
      revenues: [],
      policy: DEFAULT_POLICY,
    });
    const highBurn = analyzeTreasury({
      asOfDate: '2026-12-06',
      holdings: [{ mint: 'USDC', symbol: 'USDC', amount: 8000, priceUsd: 1, isStablecoin: true }],
      obligations: [
        ...baseObligations,
        { ...baseObligations[0]!, id: 'o2', amountUsd: 2000 },
      ],
      revenues: [],
      policy: DEFAULT_POLICY,
    });

    assert.ok((highStable.runway.stableDays ?? 0) >= (lowStable.runway.stableDays ?? 0));
    assert.ok((highBurn.runway.stableDays ?? 0) <= (highStable.runway.stableDays ?? 0));
  });

  it('swap sizing leaves TOTAL unchanged (before fees) and reports remainingGap when volatile is insufficient', () => {
    const snap = analyzeTreasury({
      asOfDate: '2026-12-06',
      holdings: [
        { mint: 'USDC', symbol: 'USDC', amount: 1000, priceUsd: 1, isStablecoin: true },
        { mint: 'SOL', symbol: 'SOL', amount: 10, priceUsd: 100, isStablecoin: false },
      ],
      obligations: baseObligations, // 4000 * 1.1 = 4400 required -> 3400 shortfall
      revenues: [],
      policy: DEFAULT_POLICY,
    });

    const sizing = computeSwapSizing({
      snapshot: snap,
      obligations: baseObligations,
      asOfDate: '2026-12-06',
      policy: DEFAULT_POLICY,
      feeReserveUsd: 5, // 0.05 SOL * $100
    });

    assert.equal(sizing.sellUsd, 995);
    assert.equal(sizing.after.totalUsd, snap.valuation.totalUsd);
    assert.equal(sizing.remainingGapUsd, 2405);
    assert.ok(sizing.burnReductionNeededMonthlyUsd > 0);
  });

  it('stress never raises Stable runway', () => {
    const holdings = [
      { mint: 'USDC', symbol: 'USDC', amount: 5000, priceUsd: 1, isStablecoin: true },
      { mint: 'SOL', symbol: 'SOL', amount: 50, priceUsd: 150, isStablecoin: false },
    ];
    const base = analyzeTreasury({
      asOfDate: '2026-12-06',
      holdings,
      obligations: baseObligations,
      revenues: [],
      policy: DEFAULT_POLICY,
    });
    const stressed = runStressTest(
      { asOfDate: '2026-12-06', holdings, obligations: baseObligations, revenues: [], policy: DEFAULT_POLICY },
      { solDrawdownPct: 40, applyToAllVolatile: true, revenueReductionPct: 50, revenueMonths: 1, expenseIncreasePct: 25 },
    );

    assert.ok((stressed.runway.stableDays ?? 0) <= (base.runway.stableDays ?? 0));
  });
});

describe('Historical replay, depeg, hysteresis & cooldown (§8.3, §9.2, §9.4)', () => {
  it('computes worst peak-to-trough declines for 7/30/90-day windows and parametric log-return range', () => {
    // Price path: 100 -> 120 -> 60 (-50% drawdown within 10 days) -> 90
    const prices = [
      ...Array.from({ length: 20 }, (_, i) => ({ date: `2026-10-${String(i + 1).padStart(2, '0')}`, priceUsd: 100 })),
      { date: '2026-10-21', priceUsd: 120 },
      { date: '2026-10-25', priceUsd: 60 },
      ...Array.from({ length: 15 }, (_, i) => ({ date: `2026-11-${String(i + 1).padStart(2, '0')}`, priceUsd: 90 })),
    ];

    const replay = computeHistoricalReplay(prices);
    assert.ok(Math.abs(replay.windows.d7.worstDrawdownPct - 50) < 0.01);
    assert.ok(Math.abs(replay.windows.d30.worstDrawdownPct - 50) < 0.01);
    assert.ok(Math.abs(replay.windows.d90.worstDrawdownPct - 50) < 0.01);
    assert.ok(replay.parametric30d.sigmaDaily > 0);
    assert.ok(replay.parametric30d.horizon95MovePct.d30 < 0);
  });

  it('triggers depeg alert only after 2 consecutive observations above threshold', () => {
    const singleDip = evaluateDepegObservations({
      symbol: 'USDC',
      observations: [1.0, 0.992], // 80 bps once
      policy: DEFAULT_POLICY,
    });
    assert.equal(singleDip.severity, null);

    const twoDips = evaluateDepegObservations({
      symbol: 'USDC',
      observations: [0.992, 0.993], // >=50 bps twice
      policy: DEFAULT_POLICY,
    });
    assert.equal(twoDips.severity, 'WARNING');

    const criticalTwoDips = evaluateDepegObservations({
      symbol: 'USDC',
      observations: [0.975, 0.97], // >=200 bps twice
      policy: DEFAULT_POLICY,
    });
    assert.equal(criticalTwoDips.severity, 'CRITICAL');
  });

  it('enforces 5% hysteresis to resolve and respects alert cooldown', () => {
    // Exposure cap is 25%; must clear by 5% relative -> <= 23.75%
    assert.equal(shouldResolveWithHysteresis({ current: 24.5, threshold: 25, direction: 'BELOW_MAX', hysteresisPct: 5 }), false);
    assert.equal(shouldResolveWithHysteresis({ current: 23.7, threshold: 25, direction: 'BELOW_MAX', hysteresisPct: 5 }), true);

    assert.equal(isInCooldown('2026-12-06T12:00:00Z', '2026-12-06T10:00:00Z'), true);
    assert.equal(isInCooldown('2026-12-06T12:00:00Z', '2026-12-06T14:00:00Z'), false);
  });

  it('guards against negative/NaN holding & burn inputs and deduplicates duplicate transfer signatures', () => {
    const val = valuateHoldings([
      { mint: USDC_MINT, symbol: 'USDC', amount: -500, priceUsd: 1, isStablecoin: true },
      { mint: WRAPPED_SOL_MINT, symbol: 'SOL', amount: Number.NaN, priceUsd: 150, isStablecoin: false },
      { mint: 'GOOD', symbol: 'GOOD', amount: 100, priceUsd: 2, isStablecoin: false },
    ]);
    assert.equal(val.stableUsd, 0);
    assert.equal(val.volatileUsd, 200);
    assert.equal(val.totalUsd, 200);

    const burn = computeBurnMetrics(
      [
        {
          id: 'neg',
          name: 'Neg',
          category: 'OTHER',
          payee: 'P',
          asset: 'USDC',
          amountUsd: -100,
          frequency: 'MONTHLY',
          nextDueDate: '2026-12-10',
          essential: true,
          active: true,
          origin: 'MANUAL',
          status: 'CONFIRMED',
        },
      ],
      [],
    );
    assert.equal(burn.grossBurnMonthlyUsd, 0);

    const detected = detectRecurringFlows({
      walletAddress: 'Treasury111',
      asOfDate: '2026-12-10',
      transfers: [
        { signature: 'in1', timestamp: '2026-10-10T00:00:00Z', direction: 'IN', counterparty: 'Cust1', mint: USDC_MINT, symbol: 'USDC', amount: 1000, usdValue: 1000 },
        { signature: 'in1', timestamp: '2026-10-10T00:00:00Z', direction: 'IN', counterparty: 'Cust1', mint: USDC_MINT, symbol: 'USDC', amount: 1000, usdValue: 1000 },
        { signature: 'o1', timestamp: '2026-10-01T00:00:00Z', direction: 'OUT', counterparty: 'Emp1', mint: USDC_MINT, symbol: 'USDC', amount: 500, usdValue: 500 },
        { signature: 'o1', timestamp: '2026-10-01T00:00:00Z', direction: 'OUT', counterparty: 'Emp1', mint: USDC_MINT, symbol: 'USDC', amount: 500, usdValue: 500 },
        { signature: 'o2', timestamp: '2026-11-01T00:00:00Z', direction: 'OUT', counterparty: 'Emp1', mint: USDC_MINT, symbol: 'USDC', amount: 500, usdValue: 500 },
        { signature: 'o3', timestamp: '2026-12-01T00:00:00Z', direction: 'OUT', counterparty: 'Emp1', mint: USDC_MINT, symbol: 'USDC', amount: 500, usdValue: 500 },
      ],
    });
    assert.equal(detected.trailing90dInflowUsd, 1000);
    assert.equal(detected.obligations.length, 1);
  });
});
