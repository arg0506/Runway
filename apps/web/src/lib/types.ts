import type {
  HistoricalReplayResult,
  Obligation,
  PolicyConfig,
  RevenueStream,
  StressResult,
  TreasurySnapshot,
} from '@runway/engine';

export type SessionMode = 'owner' | 'watch' | 'sample';
export type ViewTab = 'landing' | 'connect' | 'overview' | 'obligations' | 'stress' | 'guard';

export interface AuthSession {
  mode: SessionMode;
  address: string;
  token: string | null;
  expiresAt: string | null;
}

export interface DataQualityMeta {
  observedAt: string;
  dataAgeMinutes: number;
  cached: boolean;
  source: string;
  stale: boolean;
  error: string | null;
}

export interface AttributionMeta {
  provider: 'CoinGecko';
  label: 'Data by CoinGecko';
  url?: string;
  observedAt: string;
}

export interface ApiAlertRecord {
  id: string;
  walletAddress: string;
  type: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  metric: string;
  currentValue: string;
  threshold: string;
  message: string;
  status: 'OPEN' | 'RESOLVED' | 'DISMISSED';
  cooldownUntil: string | null;
  observedAt: string;
}

export interface SwapQuoteResponse {
  quote_id: string;
  alert_id: string | null;
  sell_asset: string;
  sell_amount: string;
  sell_usd: string;
  buy_asset: string;
  expected_out: string;
  min_out: string;
  price_impact_bps: number;
  slippage_bps: number;
  expires_at: string;
  remaining_gap_usd: string;
  burn_reduction_needed_monthly_usd: string;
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

export interface WhyExplanation {
  title: string;
  valueDisplay: string;
  formula: string;
  inputs: Array<{ label: string; value: string }>;
  source: string;
  timestamp: string;
  assumptions: string[];
}

export interface TreasuryAppState {
  snapshot: TreasurySnapshot;
  obligations: Obligation[];
  revenues: RevenueStream[];
  policy: PolicyConfig;
  alerts: ApiAlertRecord[];
  stressResult: StressResult | null;
  replayResult: (HistoricalReplayResult & { coin_id?: string }) | null;
  dataQuality: DataQualityMeta;
  attribution: AttributionMeta;
}
