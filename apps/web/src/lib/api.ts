import type { Obligation, PolicyConfig, RevenueStream, StressScenario } from '@runway/engine';
import type { ApiAlertRecord, AuthSession, SwapQuoteResponse } from './types.ts';

function resolveApiBase(): string {
  const configured = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (configured) return configured;
  if (
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') &&
    window.location.port === '5173'
  ) {
    return 'http://localhost:8080/api/v1';
  }
  return '/api/v1';
}

const API_BASE = resolveApiBase();

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    ...((options.headers as Record<string, string>) ?? {}),
  };
  if (token) {
    headers['authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE.replace(/\/$/, '')}${path}`, {
    ...options,
    headers,
  });

  const text = await res.text();
  const data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  if (!res.ok) {
    const errObj = data['error'] as { message?: string; code?: string } | undefined;
    throw new Error(errObj?.message ?? `Request failed (${res.status})`);
  }
  return data as T;
}

export const runwayApi = {
  requestNonce(address: string) {
    return apiFetch<{ nonce: string; message: string; expires_at: string }>('/auth/nonce', {
      method: 'POST',
      body: JSON.stringify({ address }),
    });
  },

  verifySiws(address: string, message: string, signature: string) {
    return apiFetch<{ session_token: string; expires_at: string; mode: 'owner'; address: string }>(
      '/auth/verify',
      {
        method: 'POST',
        body: JSON.stringify({ address, message, signature }),
      },
    );
  },

  startWatch(address: string) {
    return apiFetch<{ session_token: string; expires_at: string; mode: 'watch'; address: string }>(
      '/auth/watch',
      {
        method: 'POST',
        body: JSON.stringify({ address }),
      },
    );
  },

  getRunway(session: AuthSession, horizonDays = 90, includeRevenue = false) {
    return apiFetch<Record<string, unknown>>(
      `/treasury/runway?horizon_days=${horizonDays}&include_revenue=${includeRevenue}`,
      { method: 'GET' },
      session.token,
    );
  },

  getObligations(session: AuthSession) {
    return apiFetch<{ obligations: Obligation[]; revenues: RevenueStream[] }>(
      '/obligations',
      { method: 'GET' },
      session.token,
    );
  },

  refreshDetection(session: AuthSession) {
    return apiFetch<{
      obligations: Obligation[];
      revenues: RevenueStream[];
      trailing_90d_inflow_usd: number;
      warning?: string;
    }>(
      '/detect/refresh',
      { method: 'POST', body: JSON.stringify({}) },
      session.token,
    );
  },

  confirmRevenue(session: AuthSession, id: string, updates?: { name?: string; monthly_amount_usd?: number }) {
    return apiFetch<{ revenue: RevenueStream }>(
      `/revenues/${encodeURIComponent(id)}/confirm`,
      { method: 'POST', body: JSON.stringify(updates ?? {}) },
      session.token,
    );
  },

  addRevenue(session: AuthSession, payload: {
    name: string;
    payer: string;
    asset: string;
    monthly_amount_usd: number;
    frequency: string;
    next_expected_date: string;
  }) {
    return apiFetch<{ revenue: RevenueStream }>(
      '/revenues',
      { method: 'POST', body: JSON.stringify(payload) },
      session.token,
    );
  },

  updateRevenue(session: AuthSession, id: string, patch: Record<string, unknown>) {
    return apiFetch<{ revenue: RevenueStream }>(
      `/revenues/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(patch) },
      session.token,
    );
  },

  deleteRevenue(session: AuthSession, id: string) {
    return apiFetch<{ deleted: boolean }>(
      `/revenues/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      session.token,
    );
  },

  confirmObligation(session: AuthSession, id: string, updates?: { name?: string; category?: string }) {
    return apiFetch<{ obligation: Obligation }>(
      `/obligations/${encodeURIComponent(id)}/confirm`,
      { method: 'POST', body: JSON.stringify(updates ?? {}) },
      session.token,
    );
  },

  addObligation(session: AuthSession, payload: {
    name: string;
    category: string;
    payee: string;
    asset: string;
    amount_usd: number;
    frequency: string;
    next_due_date: string;
  }) {
    return apiFetch<{ obligation: Obligation }>(
      '/obligations',
      { method: 'POST', body: JSON.stringify(payload) },
      session.token,
    );
  },

  updateObligation(session: AuthSession, id: string, patch: Record<string, unknown>) {
    return apiFetch<{ obligation: Obligation }>(
      `/obligations/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(patch) },
      session.token,
    );
  },

  deleteObligation(session: AuthSession, id: string) {
    return apiFetch<{ deleted: boolean }>(
      `/obligations/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      session.token,
    );
  },

  runStress(session: AuthSession, scenario: StressScenario) {
    return apiFetch<Record<string, unknown>>(
      '/treasury/stress-test',
      {
        method: 'POST',
        body: JSON.stringify({
          sol_drawdown_pct: scenario.solDrawdownPct,
          apply_to_all_volatile: scenario.applyToAllVolatile,
          revenue_reduction_pct: scenario.revenueReductionPct,
          revenue_months: scenario.revenueMonths,
          expense_increase_pct: scenario.expenseIncreasePct,
        }),
      },
      session.token,
    );
  },

  getReplay(session: AuthSession) {
    return apiFetch<Record<string, unknown>>(
      '/treasury/stress/replay?coin_id=solana',
      { method: 'GET' },
      session.token,
    );
  },

  getAlerts(session: AuthSession) {
    return apiFetch<{ alerts: ApiAlertRecord[] }>('/alerts', { method: 'GET' }, session.token);
  },

  dismissAlert(session: AuthSession, alertId: string) {
    return apiFetch<{ dismissed: boolean }>(
      `/alerts/${encodeURIComponent(alertId)}/dismiss`,
      { method: 'POST', body: JSON.stringify({}) },
      session.token,
    );
  },

  getPolicy(session: AuthSession) {
    return apiFetch<{ policy: PolicyConfig }>('/policy', { method: 'GET' }, session.token);
  },

  updatePolicy(session: AuthSession, policy: Partial<PolicyConfig>) {
    return apiFetch<{ policy: PolicyConfig }>(
      '/policy',
      { method: 'PUT', body: JSON.stringify(policy) },
      session.token,
    );
  },

  getVapidPublicKey() {
    return apiFetch<{ public_key: string }>('/subscriptions/push/vapid-key', { method: 'GET' });
  },

  registerPushSubscription(session: AuthSession, sub: PushSubscriptionJSON) {
    return apiFetch<{ subscription: { id: string } }>(
      '/subscriptions/push',
      {
        method: 'POST',
        body: JSON.stringify({
          endpoint: sub.endpoint,
          keys: sub.keys,
          user_agent: navigator.userAgent,
        }),
      },
      session.token,
    );
  },

  getWebhook(session: AuthSession) {
    return apiFetch<{ webhook_url: string | null }>('/subscriptions/webhook', { method: 'GET' }, session.token);
  },

  saveWebhook(session: AuthSession, webhookUrl: string | null) {
    return apiFetch<{ webhook_url: string | null }>(
      '/subscriptions/webhook',
      { method: 'PUT', body: JSON.stringify({ webhook_url: webhookUrl }) },
      session.token,
    );
  },

  getSwapQuote(session: AuthSession, payload: { alert_id?: string; sell_usd?: number }) {
    return apiFetch<SwapQuoteResponse>(
      '/actions/swap/quote',
      { method: 'POST', body: JSON.stringify(payload) },
      session.token,
    );
  },

  buildSwap(session: AuthSession, quoteId: string) {
    return apiFetch<{
      action_id: string;
      unsigned_transaction: string;
      expires_at: string;
      simulation_ok: boolean;
      units_consumed: number | null;
      status: string;
    }>(
      '/actions/swap/build',
      { method: 'POST', body: JSON.stringify({ quote_id: quoteId }) },
      session.token,
    );
  },

  createPaymentDraft(session: AuthSession, payload: {
    recipient: string;
    asset: 'USDC' | 'SOL';
    amount: number;
    idempotency_key: string;
  }) {
    return apiFetch<{
      payment: { id: string; status: string };
      requires_large_payment_confirmation: boolean;
      spendable_now_usd: number;
    }>(
      '/payments',
      { method: 'POST', body: JSON.stringify(payload) },
      session.token,
    );
  },

  buildPayment(session: AuthSession, paymentId: string, confirmLargePayment: boolean) {
    return apiFetch<{
      action_id: string;
      status: string;
      transfer: {
        from: string;
        to: string;
        asset: 'USDC' | 'SOL';
        mint: string;
        amount: string;
        amount_usd: number;
        estimated_ata_creation_sol: number;
      };
    }>(
      `/payments/${encodeURIComponent(paymentId)}/build`,
      { method: 'POST', body: JSON.stringify({ confirm_large_payment: confirmLargePayment }) },
      session.token,
    );
  },

  reportAction(session: AuthSession, actionId: string, payload: { signature?: string; rejected?: boolean }) {
    return apiFetch<{ status: string; confirmation_status?: string | null }>(
      `/actions/${encodeURIComponent(actionId)}/report`,
      { method: 'POST', body: JSON.stringify(payload) },
      session.token,
    );
  },

  deleteAccount(session: AuthSession) {
    return apiFetch<{ deleted: boolean }>('/account', { method: 'DELETE' }, session.token);
  },
};
