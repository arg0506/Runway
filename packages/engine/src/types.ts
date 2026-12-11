export type Frequency = 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'ONE_TIME';
export type DetectedFrequency = Frequency | 'IRREGULAR';

export type ObligationCategory = 'PAYROLL' | 'CONTRACTOR' | 'INFRA' | 'OPERATIONS' | 'OTHER';
export type ItemOrigin = 'DETECTED' | 'MANUAL';
export type ItemStatus = 'SUGGESTED' | 'CONFIRMED' | 'IGNORED';
export type ConfidenceLevel = 'HIGH' | 'MEDIUM' | 'LOW';

export type PolicyStatus = 'HEALTHY' | 'WATCH' | 'ACTION_NEEDED' | 'INSUFFICIENT_DATA';
export type AlertSeverity = 'INFO' | 'WARNING' | 'CRITICAL';
export type AlertType =
  | 'PAYROLL_AT_RISK'
  | 'RUNWAY_BELOW_TARGET'
  | 'VOLATILE_EXPOSURE_HIGH'
  | 'STABLECOIN_DEPEG'
  | 'PAYMENT_EXCEEDS_SPENDABLE'
  | 'STALE_OR_MISSING_DATA';

export interface HoldingInput {
  mint: string;
  symbol: string;
  name?: string;
  amount: number;
  priceUsd: number | null;
  isStablecoin: boolean;
  isStakedOrLocked?: boolean;
  /** Optional rough estimate when unpriced, used only for >10% unpriced threshold checks. */
  estimatedValueUsd?: number;
  observedAt?: string;
  logoUrl?: string;
  /** Total DEX pool liquidity reserve in USD (used for low-liquidity warnings). */
  poolLiquidityUsd?: number;
}

export interface ValuatedHolding extends HoldingInput {
  valueUsd: number | null;
  excludedFromLiquid: boolean;
}

export interface ValuationResult {
  stableUsd: number;
  volatileUsd: number;
  totalUsd: number;
  volatileExposurePct: number;
  unpricedCount: number;
  unpricedRatio: number;
  priceUnavailableMints: string[];
  items: ValuatedHolding[];
}

export interface Obligation {
  id: string;
  name: string;
  category: ObligationCategory;
  payee: string;
  asset: string;
  amountUsd: number;
  frequency: Frequency;
  nextDueDate: string; // YYYY-MM-DD
  essential: boolean;
  active: boolean;
  origin: ItemOrigin;
  status: ItemStatus;
  confidence?: ConfidenceLevel;
  evidenceSignatures?: string[];
}

export interface RevenueStream {
  id: string;
  name: string;
  payer: string;
  asset: string;
  /** Confirmed monthly USD amount (defaults to 0.7 * trailing90dMonthlyAvgUsd). */
  monthlyAmountUsd: number;
  frequency: Frequency;
  nextExpectedDate: string; // YYYY-MM-DD
  active: boolean;
  origin: ItemOrigin;
  status: ItemStatus;
  trailing90dMonthlyAvgUsd?: number;
  evidenceSignatures?: string[];
}

export interface PolicyConfig {
  minMarketRunwayMonths: number;
  payrollLookaheadDays: number;
  maxVolatileExposurePct: number;
  preferredStablecoin: string;
  depegWarningBps: number;
  depegCriticalBps: number;
  maxSwapSlippageBps: number;
  maxSwapPriceImpactBps: number;
  dataFreshnessWindowMinutes: number;
  floatWindowDays: number;
  largePaymentThresholdUsd: number;
  alertCooldownHours: number;
  hysteresisPct: number;
  feeReserveSol: number;
}

export interface BurnMetrics {
  grossBurnMonthlyUsd: number;
  expectedRevenueMonthlyUsd: number;
  netBurnMonthlyUsd: number;
  hasConfirmedRevenue: boolean;
}

export interface RunwayMetrics {
  stableMonths: number | null;
  stableDays: number | null;
  marketMonths: number | null;
  marketDays: number | null;
  netMonths: number | null;
  netDays: number | null;
  selfFunding: boolean;
  payrollCoveragePaydays: number | null;
}

export interface CashflowEvent {
  id: string;
  name: string;
  kind: 'OBLIGATION' | 'REVENUE';
  category?: ObligationCategory;
  amountUsd: number;
}

export interface CashflowDayPoint {
  dayOffset: number;
  date: string;
  stableBalanceUsd: number;
  marketBalanceUsd: number;
  events: CashflowEvent[];
}

export interface CashflowProjection {
  stableUnderfundedDay: number | null;
  stableUnderfundedDate: string | null;
  marketUnderfundedDay: number | null;
  marketUnderfundedDate: string | null;
  stableSeries: CashflowDayPoint[];
  marketSeries: CashflowDayPoint[];
  spendableNowUsd: number;
}

export interface PolicyAlert {
  type: AlertType;
  severity: AlertSeverity;
  metric: string;
  currentValue: number | string;
  threshold: number | string;
  message: string;
}

export interface TreasuryInput {
  asOfDate: string;
  holdings: HoldingInput[];
  obligations: Obligation[];
  revenues: RevenueStream[];
  policy: PolicyConfig;
  horizonDays?: number;
  includeExpectedRevenue?: boolean;
  dataAgeMinutes?: number;
  draftPaymentUsd?: number;
  depegAlert?: PolicyAlert | null;
}

export interface TreasurySnapshot {
  asOfDate: string;
  valuation: ValuationResult;
  burn: BurnMetrics;
  runway: RunwayMetrics;
  cashflow: CashflowProjection;
  policyStatus: PolicyStatus;
  alerts: PolicyAlert[];
  assumptions: Array<{ name: string; value: string }>;
}

export interface StressScenario {
  solDrawdownPct: number;
  applyToAllVolatile: boolean;
  revenueReductionPct: number;
  revenueMonths: number;
  expenseIncreasePct: number;
}

export interface StressResult extends TreasurySnapshot {
  scenario: StressScenario;
  honestyLine: string;
}

export interface HistoricalPricePoint {
  date: string;
  priceUsd: number;
}

export interface WindowDrawdown {
  windowDays: number;
  worstDrawdownPct: number;
  peakDate: string;
  peakPriceUsd: number;
  troughDate: string;
  troughPriceUsd: number;
}

export interface HistoricalReplayResult {
  observationStart: string;
  observationEnd: string;
  windows: {
    d7: WindowDrawdown;
    d30: WindowDrawdown;
    d90: WindowDrawdown;
  };
  parametric30d: {
    sigmaDaily: number;
    horizon95MovePct: {
      d7: number;
      d30: number;
      d90: number;
    };
  };
  disclaimer: string;
}

export interface SwapSizingResult {
  requiredStableUsd: number;
  stableShortfallUsd: number;
  exposureSellUsd: number;
  payrollSellUsd: number;
  maxConvertibleUsd: number;
  sellUsd: number;
  remainingGapUsd: number;
  burnReductionNeededMonthlyUsd: number;
  before: {
    stableUsd: number;
    volatileUsd: number;
    totalUsd: number;
    volatileExposurePct: number;
    stableRunwayMonths: number | null;
    stableRunwayDays: number | null;
    stableUnderfundedDay: number | null;
    stableUnderfundedDate: string | null;
  };
  after: {
    stableUsd: number;
    volatileUsd: number;
    totalUsd: number;
    volatileExposurePct: number;
    stableRunwayMonths: number | null;
    stableRunwayDays: number | null;
    stableUnderfundedDay: number | null;
    stableUnderfundedDate: string | null;
  };
  note: string;
}

export interface TransferRecord {
  signature: string;
  timestamp: string; // ISO-8601
  direction: 'OUT' | 'IN';
  counterparty: string;
  mint: string;
  symbol: string;
  amount: number;
  usdValue: number | null;
}

export interface DetectedObligation {
  counterparty: string;
  mint: string;
  symbol: string;
  amount: number;
  medianUsdValue: number;
  frequency: DetectedFrequency;
  suggestedCategory: ObligationCategory;
  confidence: ConfidenceLevel;
  nextDueDate: string;
  medianGapDays: number;
  gapCv: number;
  evidenceSignatures: string[];
  status: 'SUGGESTED';
}

export interface DetectedRevenue {
  counterparty: string;
  mint: string;
  symbol: string;
  amount: number;
  medianUsdValue: number;
  frequency: DetectedFrequency;
  confidence: ConfidenceLevel;
  nextExpectedDate: string;
  trailing90dTotalUsd: number;
  suggestedMonthlyUsd: number;
  evidenceSignatures: string[];
  status: 'SUGGESTED';
}

export interface DetectionResult {
  obligations: DetectedObligation[];
  revenues: DetectedRevenue[];
  trailing90dInflowUsd: number;
  suggestedExpectedMonthlyRevenueUsd: number;
}
