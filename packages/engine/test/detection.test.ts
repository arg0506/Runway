import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { detectRecurringFlows } from '../src/index.ts';

describe('Auto-detection fixtures (§5, §18)', () => {
  const wallet = 'OwnerWallet111111111111111111111111111111111';

  it('detects clean monthly payroll with HIGH confidence', () => {
    const result = detectRecurringFlows({
      walletAddress: wallet,
      asOfDate: '2026-12-06',
      transfers: [
        { signature: 'sig1', timestamp: '2026-09-01T10:00:00Z', direction: 'OUT', counterparty: 'DevA', mint: 'USDC', symbol: 'USDC', amount: 3000, usdValue: 3000 },
        { signature: 'sig2', timestamp: '2026-10-01T10:00:00Z', direction: 'OUT', counterparty: 'DevA', mint: 'USDC', symbol: 'USDC', amount: 3000, usdValue: 3000 },
        { signature: 'sig3', timestamp: '2026-11-01T10:00:00Z', direction: 'OUT', counterparty: 'DevA', mint: 'USDC', symbol: 'USDC', amount: 3000, usdValue: 3000 },
        { signature: 'sig4', timestamp: '2026-12-01T10:00:00Z', direction: 'OUT', counterparty: 'DevA', mint: 'USDC', symbol: 'USDC', amount: 3000, usdValue: 3000 },
      ],
    });

    assert.equal(result.obligations.length, 1);
    const item = result.obligations[0]!;
    assert.equal(item.frequency, 'MONTHLY');
    assert.equal(item.confidence, 'HIGH');
    assert.equal(item.amount, 3000);
    assert.equal(item.evidenceSignatures.length, 4);
    assert.equal(item.status, 'SUGGESTED');
  });

  it('detects jittered weekly payments within CV <= 0.25 and ±15% amount', () => {
    const result = detectRecurringFlows({
      walletAddress: wallet,
      asOfDate: '2026-12-06',
      transfers: [
        { signature: 'w1', timestamp: '2026-11-01T10:00:00Z', direction: 'OUT', counterparty: 'Mod1', mint: 'USDC', symbol: 'USDC', amount: 400, usdValue: 400 },
        { signature: 'w2', timestamp: '2026-11-09T10:00:00Z', direction: 'OUT', counterparty: 'Mod1', mint: 'USDC', symbol: 'USDC', amount: 420, usdValue: 420 }, // +8d
        { signature: 'w3', timestamp: '2026-11-15T10:00:00Z', direction: 'OUT', counterparty: 'Mod1', mint: 'USDC', symbol: 'USDC', amount: 390, usdValue: 390 }, // +6d
        { signature: 'w4', timestamp: '2026-11-22T10:00:00Z', direction: 'OUT', counterparty: 'Mod1', mint: 'USDC', symbol: 'USDC', amount: 400, usdValue: 400 }, // +7d
      ],
    });

    assert.equal(result.obligations.length, 1);
    assert.equal(result.obligations[0]!.frequency, 'WEEKLY');
  });

  it('rejects groups with only 2 transfers, dust (< $5), and self-transfers', () => {
    const result = detectRecurringFlows({
      walletAddress: wallet,
      asOfDate: '2026-12-06',
      transfers: [
        { signature: 't1', timestamp: '2026-11-01T10:00:00Z', direction: 'OUT', counterparty: 'TwoOnly', mint: 'USDC', symbol: 'USDC', amount: 1000, usdValue: 1000 },
        { signature: 't2', timestamp: '2026-12-01T10:00:00Z', direction: 'OUT', counterparty: 'TwoOnly', mint: 'USDC', symbol: 'USDC', amount: 1000, usdValue: 1000 },
        { signature: 'd1', timestamp: '2026-10-01T10:00:00Z', direction: 'OUT', counterparty: 'Dust', mint: 'USDC', symbol: 'USDC', amount: 2, usdValue: 2 },
        { signature: 'd2', timestamp: '2026-11-01T10:00:00Z', direction: 'OUT', counterparty: 'Dust', mint: 'USDC', symbol: 'USDC', amount: 2, usdValue: 2 },
        { signature: 'd3', timestamp: '2026-12-01T10:00:00Z', direction: 'OUT', counterparty: 'Dust', mint: 'USDC', symbol: 'USDC', amount: 2, usdValue: 2 },
        { signature: 's1', timestamp: '2026-10-01T10:00:00Z', direction: 'OUT', counterparty: wallet, mint: 'USDC', symbol: 'USDC', amount: 1000, usdValue: 1000 },
        { signature: 's2', timestamp: '2026-11-01T10:00:00Z', direction: 'OUT', counterparty: 'SelfIgnore', mint: 'USDC', symbol: 'USDC', amount: 1000, usdValue: 1000 },
      ],
    });
    assert.equal(result.obligations.length, 0);
  });

  it('tags >= 3 distinct payees paid on the same day ±1 on a repeating schedule as PAYROLL', () => {
    const makeSeries = (payee: string, amount: number) => [
      { signature: `${payee}-1`, timestamp: '2026-09-15T12:00:00Z', direction: 'OUT' as const, counterparty: payee, mint: 'USDC', symbol: 'USDC', amount, usdValue: amount },
      { signature: `${payee}-2`, timestamp: '2026-10-15T12:00:00Z', direction: 'OUT' as const, counterparty: payee, mint: 'USDC', symbol: 'USDC', amount, usdValue: amount },
      { signature: `${payee}-3`, timestamp: '2026-11-15T12:00:00Z', direction: 'OUT' as const, counterparty: payee, mint: 'USDC', symbol: 'USDC', amount, usdValue: amount },
    ];

    const result = detectRecurringFlows({
      walletAddress: wallet,
      asOfDate: '2026-12-06',
      transfers: [
        ...makeSeries('Emp1', 2500),
        ...makeSeries('Emp2', 3000),
        ...makeSeries('Emp3', 3500),
      ],
    });

    assert.equal(result.obligations.length, 3);
    assert.ok(result.obligations.every((o) => o.suggestedCategory === 'PAYROLL'));
  });

  it('detects recurring incoming revenue with 0.7x trailing-90-day default haircut and handles empty history', () => {
    const empty = detectRecurringFlows({ walletAddress: wallet, asOfDate: '2026-12-06', transfers: [] });
    assert.equal(empty.obligations.length, 0);
    assert.equal(empty.revenues.length, 0);
    assert.equal(empty.trailing90dInflowUsd, 0);

    const withRev = detectRecurringFlows({
      walletAddress: wallet,
      asOfDate: '2026-12-06',
      transfers: [
        { signature: 'r1', timestamp: '2026-09-20T10:00:00Z', direction: 'IN', counterparty: 'StripeVault', mint: 'USDC', symbol: 'USDC', amount: 6000, usdValue: 6000 },
        { signature: 'r2', timestamp: '2026-10-20T10:00:00Z', direction: 'IN', counterparty: 'StripeVault', mint: 'USDC', symbol: 'USDC', amount: 6000, usdValue: 6000 },
        { signature: 'r3', timestamp: '2026-11-20T10:00:00Z', direction: 'IN', counterparty: 'StripeVault', mint: 'USDC', symbol: 'USDC', amount: 6000, usdValue: 6000 },
      ],
    });

    assert.equal(withRev.revenues.length, 1);
    assert.equal(withRev.trailing90dInflowUsd, 18000);
    // 0.7 * (18000 / 3) = 4200
    assert.equal(withRev.suggestedExpectedMonthlyRevenueUsd, 4200);
  });

  it('enriches null usdValue transfers from priceByMint spot prices', () => {
    const solMint = 'So11111111111111111111111111111111111111112';
    const result = detectRecurringFlows({
      walletAddress: wallet,
      asOfDate: '2026-12-06',
      priceByMint: { [solMint]: 150 },
      transfers: [
        { signature: 's1', timestamp: '2026-09-01T10:00:00Z', direction: 'OUT', counterparty: 'InfraNode', mint: solMint, symbol: 'SOL', amount: 10, usdValue: null },
        { signature: 's2', timestamp: '2026-10-01T10:00:00Z', direction: 'OUT', counterparty: 'InfraNode', mint: solMint, symbol: 'SOL', amount: 10, usdValue: null },
        { signature: 's3', timestamp: '2026-11-01T10:00:00Z', direction: 'OUT', counterparty: 'InfraNode', mint: solMint, symbol: 'SOL', amount: 10, usdValue: null },
      ],
    });
    assert.equal(result.obligations.length, 1);
    assert.equal(result.obligations[0]!.amount, 10);
    assert.equal(result.obligations[0]!.medianUsdValue, 1500);
  });
});
