import { DEFAULT_POLICY, USDC_MINT, WRAPPED_SOL_MINT } from './constants.ts';
import type { TreasuryInput } from './types.ts';

/**
 * Golden example fixture (§6.9) used for deterministic tests and offline Sample Data Mode.
 */
export function createSampleTreasuryInput(asOfDate = '2026-12-06'): TreasuryInput {
  return {
    asOfDate,
    holdings: [
      {
        mint: USDC_MINT,
        symbol: 'USDC',
        name: 'USD Coin',
        amount: 8000,
        priceUsd: 1.0,
        isStablecoin: true,
      },
      {
        mint: WRAPPED_SOL_MINT,
        symbol: 'SOL',
        name: 'Solana',
        amount: 100,
        priceUsd: 150,
        isStablecoin: false,
      },
    ],
    obligations: [
      {
        id: 'sample-payroll',
        name: 'Team payroll',
        category: 'PAYROLL',
        payee: 'SamplePayrollBatch1111111111111111111111111',
        asset: 'USDC',
        amountUsd: 5000,
        frequency: 'BIWEEKLY',
        nextDueDate: '2026-12-09',
        essential: true,
        active: true,
        origin: 'DETECTED',
        status: 'CONFIRMED',
        confidence: 'HIGH',
        evidenceSignatures: ['sample-sig-1', 'sample-sig-2', 'sample-sig-3'],
      },
      {
        id: 'sample-contractors',
        name: 'Contractors',
        category: 'CONTRACTOR',
        payee: 'SampleContractor11111111111111111111111111',
        asset: 'USDC',
        amountUsd: 2000,
        frequency: 'MONTHLY',
        nextDueDate: '2026-12-11',
        essential: true,
        active: true,
        origin: 'DETECTED',
        status: 'CONFIRMED',
        confidence: 'HIGH',
        evidenceSignatures: ['sample-sig-4', 'sample-sig-5', 'sample-sig-6'],
      },
      {
        id: 'sample-infra',
        name: 'Infrastructure',
        category: 'INFRA',
        payee: 'SampleInfra1111111111111111111111111111111',
        asset: 'USDC',
        amountUsd: 500,
        frequency: 'MONTHLY',
        nextDueDate: '2026-12-13',
        essential: true,
        active: true,
        origin: 'MANUAL',
        status: 'CONFIRMED',
      },
    ],
    revenues: [],
    policy: DEFAULT_POLICY,
    horizonDays: 90,
  };
}
