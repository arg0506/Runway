import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSampleState,
  computeSampleSwapQuote,
  createInitialSampleInput,
} from '../src/lib/sampleRuntime.ts';

describe('Web Sample Runtime (§6.9 offline demo & swap preview)', () => {
  it('produces §6.9 baseline, SOL -30% stress, and corrective swap preview', () => {
    const input = createInitialSampleInput();
    const base = computeSampleState(input, 90, false);

    assert.equal(base.snapshot.valuation.totalUsd, 23000);
    assert.ok(Math.abs((base.snapshot.runway.stableDays ?? 0) - 18.2) < 0.1);
    assert.ok(Math.abs((base.snapshot.runway.marketDays ?? 0) - 52.4) < 0.1);
    assert.equal(base.snapshot.cashflow.stableUnderfundedDay, 17);
    assert.equal(base.attribution.label, 'Data by CoinGecko');

    const stressed = computeSampleState(input, 90, false, {
      solDrawdownPct: 30,
      applyToAllVolatile: false,
      revenueReductionPct: 0,
      revenueMonths: 1,
      expenseIncreasePct: 0,
    });
    assert.equal(stressed.stressResult?.valuation.totalUsd, 18500);
    assert.equal(stressed.stressResult?.runway.stableDays, base.snapshot.runway.stableDays);
    assert.ok(Math.abs((stressed.stressResult?.runway.marketDays ?? 0) - 42.1) < 0.1);

    const quote = computeSampleSwapQuote(input, base.obligations, base.policy);
    assert.equal(Number(quote.sell_usd), 9250);
    assert.equal(quote.after.stableUnderfundedDay, 31);
  });
});
