import { createHmac } from 'node:crypto';
import {
  analyzeTreasury,
  evaluateDepegObservations,
  isInCooldown,
  shouldResolveWithHysteresis,
} from '@runway/engine';
import type { PolicyAlert } from '@runway/engine';
import type { CoinGeckoClient } from './coingecko.ts';
import type { AppConfig } from './config.ts';
import { randomId } from './crypto.ts';
import type { AppDatabase, StoredAlert } from './db.ts';
import { assertSafeWebhookUrl, defaultResolveHost } from './security.ts';
import { dispatchWebPushAlerts } from './webpush.ts';

export async function syncWalletAlerts(input: {
  walletAddress: string;
  db: AppDatabase;
  coingecko: CoinGeckoClient;
}): Promise<{ alerts: StoredAlert[]; newlyTriggered: StoredAlert[] }> {
  const { walletAddress, db, coingecko } = input;
  const nowIso = new Date().toISOString();
  const asOfDate = nowIso.slice(0, 10);

  const policy = db.getPolicy(walletAddress);
  const obligations = db.listObligations(walletAddress);
  const revenues = db.listRevenues(walletAddress);
  const { holdings, dataQuality } = await coingecko.getWalletHoldings(walletAddress);

  // Record stablecoin price observations for 2-consecutive-observation depeg checks (§9.4)
  let depegAlert: PolicyAlert | null = null;
  for (const h of holdings) {
    if (!h.isStablecoin || h.priceUsd === null) continue;
    db.recordPriceObservation(h.mint, h.symbol, h.priceUsd, nowIso);
    const recent = db.getRecentPriceObservations(h.mint, 2);
    const evalDepeg = evaluateDepegObservations({
      symbol: h.symbol,
      observations: recent,
      policy,
    });
    if (evalDepeg.alert) {
      depegAlert = evalDepeg.alert;
      break;
    }
  }

  const snapshot = analyzeTreasury({
    asOfDate,
    holdings,
    obligations,
    revenues,
    policy,
    dataAgeMinutes: dataQuality.dataAgeMinutes,
    depegAlert,
  });

  const existingAlerts = db.listAlerts(walletAddress);
  const activeTypes = new Set(snapshot.alerts.map((a) => a.type));
  const newlyTriggered: StoredAlert[] = [];

  for (const alert of snapshot.alerts) {
    const existing = existingAlerts.find(
      (a) => a.type === alert.type && a.status !== 'RESOLVED',
    );
    const inCooldown = existing ? isInCooldown(existing.cooldownUntil, nowIso) : false;

    const record: StoredAlert = {
      id: existing?.id ?? randomId(),
      walletAddress,
      type: alert.type,
      severity: alert.severity,
      metric: alert.metric,
      currentValue: String(alert.currentValue),
      threshold: String(alert.threshold),
      message: alert.message,
      status: existing?.status === 'DISMISSED' && inCooldown ? 'DISMISSED' : 'OPEN',
      cooldownUntil: existing?.cooldownUntil ?? null,
      lastNotifiedAt: existing?.lastNotifiedAt ?? null,
      observedAt: nowIso,
    };

    const escalated = existing && existing.severity !== alert.severity && alert.severity === 'CRITICAL';
    const reminderDue =
      existing &&
      record.status === 'OPEN' &&
      (!existing.lastNotifiedAt ||
        new Date(nowIso).getTime() - new Date(existing.lastNotifiedAt).getTime() >= 24 * 3_600_000);
    if ((!existing || escalated || reminderDue) && !inCooldown) {
      record.lastNotifiedAt = nowIso;
      newlyTriggered.push(record);
    }
    db.upsertAlert(record);
  }

  // Resolve alerts that cleared (with 5% hysteresis on numeric threshold metrics)
  for (const existing of existingAlerts) {
    if (existing.status !== 'OPEN' || activeTypes.has(existing.type as PolicyAlert['type'])) {
      continue;
    }

    let canResolve = true;
    if (existing.type === 'VOLATILE_EXPOSURE_HIGH') {
      canResolve = shouldResolveWithHysteresis({
        current: snapshot.valuation.volatileExposurePct,
        threshold: policy.maxVolatileExposurePct,
        direction: 'BELOW_MAX',
        hysteresisPct: policy.hysteresisPct,
      });
    } else if (existing.type === 'RUNWAY_BELOW_TARGET' && snapshot.runway.marketMonths !== null) {
      canResolve = shouldResolveWithHysteresis({
        current: snapshot.runway.marketMonths,
        threshold: policy.minMarketRunwayMonths,
        direction: 'ABOVE_MIN',
        hysteresisPct: policy.hysteresisPct,
      });
    }

    if (canResolve) {
      db.upsertAlert({
        ...existing,
        status: 'RESOLVED',
        observedAt: nowIso,
      });
    }
  }

  return {
    alerts: db.listAlerts(walletAddress),
    newlyTriggered,
  };
}

export async function dispatchWebhookAlerts(
  walletAddress: string,
  alerts: StoredAlert[],
  db: AppDatabase,
  fetchImpl: typeof fetch = fetch,
  options?: {
    allowedHosts?: string[];
    resolveHost?: (hostname: string) => Promise<string[]>;
  },
): Promise<boolean> {
  const webhookUrl = db.getWebhookUrl(walletAddress);
  if (!webhookUrl || alerts.length === 0) return false;
  try {
    const resolver =
      options?.resolveHost ?? (fetchImpl === fetch ? defaultResolveHost : undefined);
    await assertSafeWebhookUrl(webhookUrl, options?.allowedHosts ?? [], resolver);

    const body = JSON.stringify({
      service: 'runway-treasury',
      wallet_address: walletAddress,
      alerts: alerts.map((a) => ({
        id: a.id,
        type: a.type,
        severity: a.severity,
        message: a.message,
        observed_at: a.observedAt,
      })),
    });

    const headers: Record<string, string> = { 'content-type': 'application/json' };
    const secret = db.getOrCreateWebhookSecret(walletAddress);
    if (secret) {
      const signature = createHmac('sha256', secret).update(body).digest('hex');
      headers['x-runway-signature'] = `sha256=${signature}`;
    }

    const res = await fetchImpl(webhookUrl, {
      method: 'POST',
      headers,
      body,
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function startAlertScheduler(input: {
  intervalSeconds: number;
  db: AppDatabase;
  coingecko: CoinGeckoClient;
  config?: Pick<AppConfig, 'vapidPublicKey' | 'vapidPrivateKey' | 'vapidSubject'>;
  fetchImpl?: typeof fetch;
  onNotify?: (walletAddress: string, alerts: StoredAlert[]) => Promise<void> | void;
}): NodeJS.Timeout {
  const intervalMs = Math.max(30, input.intervalSeconds) * 1000;
  return setInterval(async () => {
    const wallets = input.db.listWatchedWallets();
    for (const walletAddress of wallets) {
      try {
        const { newlyTriggered } = await syncWalletAlerts({
          walletAddress,
          db: input.db,
          coingecko: input.coingecko,
        });
        if (newlyTriggered.length > 0) {
          if (input.config) {
            await dispatchWebPushAlerts({
              walletAddress,
              alerts: newlyTriggered,
              db: input.db,
              config: input.config,
              ...(input.fetchImpl ? { fetchImpl: input.fetchImpl } : {}),
            });
          }
          await dispatchWebhookAlerts(walletAddress, newlyTriggered, input.db, input.fetchImpl);
          if (input.onNotify) {
            await input.onNotify(walletAddress, newlyTriggered);
          }
        }
      } catch {
        // Keep scheduler resilient across individual wallet fetch failures
      }
    }
  }, intervalMs);
}
