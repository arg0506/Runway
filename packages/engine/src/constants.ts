import type { Frequency, PolicyConfig } from './types.ts';

/** Single source-of-truth month constant (§6.2). */
export const DAYS_PER_MONTH = 365.25 / 12; // 30.4375

export const MS_PER_DAY = 86_400_000;

export const WRAPPED_SOL_MINT = 'So11111111111111111111111111111111111111112';
export const NATIVE_SOL_ADDRESS = '11111111111111111111111111111111';
export const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
export const USDT_MINT = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB';

export const ALLOWLISTED_STABLECOIN_MINTS = new Set<string>([
  USDC_MINT,
  USDT_MINT,
]);

export const FREQUENCY_TO_MONTHLY: Record<Frequency, number> = {
  WEEKLY: DAYS_PER_MONTH / 7,
  BIWEEKLY: DAYS_PER_MONTH / 14,
  MONTHLY: 1,
  QUARTERLY: 1 / 3,
  ONE_TIME: 0,
};

export const DEFAULT_POLICY: PolicyConfig = {
  minMarketRunwayMonths: 3,
  payrollLookaheadDays: 21,
  maxVolatileExposurePct: 25,
  preferredStablecoin: 'USDC',
  depegWarningBps: 50,
  depegCriticalBps: 200,
  maxSwapSlippageBps: 50,
  maxSwapPriceImpactBps: 100,
  dataFreshnessWindowMinutes: 15,
  floatWindowDays: 30,
  largePaymentThresholdUsd: 2500,
  alertCooldownHours: 6,
  hysteresisPct: 5,
  feeReserveSol: 0.05,
};
