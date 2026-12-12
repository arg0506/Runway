import fs from 'node:fs';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { DEFAULT_POLICY } from '@runway/engine';
import type {
  Frequency,
  ItemOrigin,
  ItemStatus,
  Obligation,
  ObligationCategory,
  PolicyConfig,
  RevenueStream,
} from '@runway/engine';

export interface StoredNonce {
  nonce: string;
  address: string;
  message: string;
  expiresAt: string;
  used: number;
}

export interface StoredPushSub {
  id: string;
  walletAddress: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent: string | null;
  createdAt: string;
}

export interface StoredAlert {
  id: string;
  walletAddress: string;
  type: string;
  severity: string;
  metric: string;
  currentValue: string;
  threshold: string;
  message: string;
  status: 'OPEN' | 'RESOLVED' | 'DISMISSED';
  cooldownUntil: string | null;
  lastNotifiedAt: string | null;
  observedAt: string;
}

export interface StoredQuote {
  id: string;
  walletAddress: string;
  alertId: string | null;
  sellAsset: string;
  buyAsset: string;
  sellUsd: number;
  sellAmount: string;
  expectedOut: string;
  minOut: string;
  priceImpactBps: number;
  slippageBps: number;
  rawQuoteJson: string;
  expiresAt: string;
  createdAt: string;
}

export type ActionStatus =
  | 'DRAFT'
  | 'AWAITING_WALLET'
  | 'SUBMITTED'
  | 'CONFIRMED'
  | 'REJECTED'
  | 'FAILED';

export interface StoredAction {
  id: string;
  walletAddress: string;
  kind: 'SWAP' | 'PAYMENT';
  quoteId: string | null;
  recipient: string | null;
  asset: string;
  amount: string;
  amountUsd: number | null;
  status: ActionStatus;
  txSignature: string | null;
  simulationOk: boolean;
  idempotencyKey: string;
  createdAt: string;
  updatedAt: string;
}

function resolveSqlitePath(databaseUrl: string): string {
  if (databaseUrl === ':memory:') return ':memory:';
  let cleaned = databaseUrl.startsWith('file:') ? databaseUrl.slice(5) : databaseUrl;
  // On Vercel serverless, the deployment bundle is read-only; only /tmp is writable.
  if (process.env['VERCEL'] === '1' && !cleaned.startsWith('/tmp/')) {
    cleaned = path.posix.join('/tmp', path.basename(cleaned) || 'runway.db');
  }
  const dir = path.dirname(cleaned);
  if (dir && dir !== '.') {
    fs.mkdirSync(dir, { recursive: true });
  }
  return cleaned;
}

export class AppDatabase {
  readonly db: DatabaseSync;

  constructor(databaseUrl: string) {
    const targetPath = resolveSqlitePath(databaseUrl);
    try {
      this.db = new DatabaseSync(targetPath);
      this.migrate();
    } catch (err) {
      const code = (err as NodeJS.ErrnoException | undefined)?.code;
      if (targetPath !== ':memory:' && (code === 'EROFS' || code === 'EACCES' || code === 'SQLITE_READONLY')) {
        const fallbackPath = path.posix.join('/tmp', path.basename(targetPath) || 'runway.db');
        console.warn(`[runway-db] Falling back to ${fallbackPath} because ${targetPath} is read-only.`);
        this.db = new DatabaseSync(fallbackPath);
        this.migrate();
      } else {
        throw err;
      }
    }
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS nonces (
        nonce TEXT PRIMARY KEY,
        address TEXT NOT NULL,
        message TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        used INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS policies (
        wallet_address TEXT PRIMARY KEY,
        config_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS obligations (
        id TEXT PRIMARY KEY,
        wallet_address TEXT NOT NULL,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        payee TEXT NOT NULL,
        asset TEXT NOT NULL,
        amount_usd REAL NOT NULL,
        frequency TEXT NOT NULL,
        next_due_date TEXT NOT NULL,
        essential INTEGER NOT NULL DEFAULT 1,
        active INTEGER NOT NULL DEFAULT 1,
        origin TEXT NOT NULL,
        status TEXT NOT NULL,
        confidence TEXT,
        evidence_json TEXT,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS revenues (
        id TEXT PRIMARY KEY,
        wallet_address TEXT NOT NULL,
        name TEXT NOT NULL,
        payer TEXT NOT NULL,
        asset TEXT NOT NULL,
        monthly_amount_usd REAL NOT NULL,
        frequency TEXT NOT NULL,
        next_expected_date TEXT NOT NULL,
        active INTEGER NOT NULL DEFAULT 1,
        origin TEXT NOT NULL,
        status TEXT NOT NULL,
        trailing_90d_avg_usd REAL,
        evidence_json TEXT,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS alerts (
        id TEXT PRIMARY KEY,
        wallet_address TEXT NOT NULL,
        type TEXT NOT NULL,
        severity TEXT NOT NULL,
        metric TEXT NOT NULL,
        current_value TEXT NOT NULL,
        threshold TEXT NOT NULL,
        message TEXT NOT NULL,
        status TEXT NOT NULL,
        cooldown_until TEXT,
        last_notified_at TEXT,
        observed_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS push_subscriptions (
        id TEXT PRIMARY KEY,
        wallet_address TEXT NOT NULL,
        endpoint TEXT NOT NULL,
        p256dh TEXT NOT NULL,
        auth TEXT NOT NULL,
        user_agent TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS swap_quotes (
        id TEXT PRIMARY KEY,
        wallet_address TEXT NOT NULL,
        alert_id TEXT,
        sell_asset TEXT NOT NULL,
        buy_asset TEXT NOT NULL,
        sell_usd REAL NOT NULL,
        sell_amount TEXT NOT NULL,
        expected_out TEXT NOT NULL,
        min_out TEXT NOT NULL,
        price_impact_bps REAL NOT NULL,
        slippage_bps INTEGER NOT NULL,
        raw_quote_json TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS actions (
        id TEXT PRIMARY KEY,
        wallet_address TEXT NOT NULL,
        kind TEXT NOT NULL,
        quote_id TEXT,
        recipient TEXT,
        asset TEXT NOT NULL,
        amount TEXT NOT NULL,
        amount_usd REAL,
        status TEXT NOT NULL,
        tx_signature TEXT,
        simulation_ok INTEGER NOT NULL DEFAULT 0,
        idempotency_key TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS price_observations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        mint TEXT NOT NULL,
        symbol TEXT NOT NULL,
        price_usd REAL NOT NULL,
        observed_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS webhook_channels (
        wallet_address TEXT PRIMARY KEY,
        webhook_url TEXT NOT NULL,
        secret TEXT,
        updated_at TEXT NOT NULL
      );
    `);

    // Lightweight migration for databases created before signing secrets existed.
    const webhookColumns = this.db
      .prepare('PRAGMA table_info(webhook_channels)')
      .all() as Array<{ name: string }>;
    if (!webhookColumns.some((column) => column.name === 'secret')) {
      this.db.exec('ALTER TABLE webhook_channels ADD COLUMN secret TEXT');
    }
  }

  saveNonce(entry: Omit<StoredNonce, 'used'>): void {
    this.db
      .prepare(
        'INSERT INTO nonces (nonce, address, message, expires_at, used) VALUES (?, ?, ?, ?, 0)',
      )
      .run(entry.nonce, entry.address, entry.message, entry.expiresAt);
  }

  consumeNonce(nonce: string, address: string, message: string): boolean {
    const row = this.db
      .prepare('SELECT nonce, address, message, expires_at, used FROM nonces WHERE nonce = ?')
      .get(nonce) as
      | { nonce: string; address: string; message: string; expires_at: string; used: number }
      | undefined;

    if (!row || row.used !== 0) return false;
    if (row.address !== address || row.message !== message) return false;
    if (new Date(row.expires_at).getTime() <= Date.now()) return false;

    const result = this.db
      .prepare('UPDATE nonces SET used = 1 WHERE nonce = ? AND used = 0')
      .run(nonce);
    return Number(result.changes) === 1;
  }

  getPolicy(walletAddress: string): PolicyConfig {
    const row = this.db
      .prepare('SELECT config_json FROM policies WHERE wallet_address = ?')
      .get(walletAddress) as { config_json: string } | undefined;
    if (!row) return { ...DEFAULT_POLICY };
    return { ...DEFAULT_POLICY, ...(JSON.parse(row.config_json) as Partial<PolicyConfig>) };
  }

  savePolicy(walletAddress: string, policy: PolicyConfig): PolicyConfig {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO policies (wallet_address, config_json, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(wallet_address) DO UPDATE SET config_json = excluded.config_json, updated_at = excluded.updated_at`,
      )
      .run(walletAddress, JSON.stringify(policy), now);
    return policy;
  }

  listObligations(walletAddress: string): Obligation[] {
    const rows = this.db
      .prepare('SELECT * FROM obligations WHERE wallet_address = ? ORDER BY next_due_date ASC')
      .all(walletAddress) as Array<Record<string, unknown>>;

    return rows.map((r) => ({
      id: String(r['id']),
      name: String(r['name']),
      category: String(r['category']) as ObligationCategory,
      payee: String(r['payee']),
      asset: String(r['asset']),
      amountUsd: Number(r['amount_usd']),
      frequency: String(r['frequency']) as Frequency,
      nextDueDate: String(r['next_due_date']),
      essential: Boolean(r['essential']),
      active: Boolean(r['active']),
      origin: String(r['origin']) as ItemOrigin,
      status: String(r['status']) as ItemStatus,
      ...(r['confidence'] ? { confidence: String(r['confidence']) as 'HIGH' | 'MEDIUM' | 'LOW' } : {}),
      ...(r['evidence_json']
        ? { evidenceSignatures: JSON.parse(String(r['evidence_json'])) as string[] }
        : {}),
    }));
  }

  upsertObligation(walletAddress: string, obl: Obligation): Obligation {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO obligations (
           id, wallet_address, name, category, payee, asset, amount_usd, frequency,
           next_due_date, essential, active, origin, status, confidence, evidence_json, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           category = excluded.category,
           payee = excluded.payee,
           asset = excluded.asset,
           amount_usd = excluded.amount_usd,
           frequency = excluded.frequency,
           next_due_date = excluded.next_due_date,
           essential = excluded.essential,
           active = excluded.active,
           status = excluded.status,
           confidence = excluded.confidence,
           evidence_json = excluded.evidence_json,
           updated_at = excluded.updated_at`,
      )
      .run(
        obl.id,
        walletAddress,
        obl.name,
        obl.category,
        obl.payee,
        obl.asset,
        obl.amountUsd,
        obl.frequency,
        obl.nextDueDate,
        obl.essential ? 1 : 0,
        obl.active ? 1 : 0,
        obl.origin,
        obl.status,
        obl.confidence ?? null,
        obl.evidenceSignatures ? JSON.stringify(obl.evidenceSignatures) : null,
        now,
      );
    return obl;
  }

  deleteObligation(walletAddress: string, id: string): boolean {
    const res = this.db
      .prepare('DELETE FROM obligations WHERE wallet_address = ? AND id = ?')
      .run(walletAddress, id);
    return Number(res.changes) > 0;
  }

  listRevenues(walletAddress: string): RevenueStream[] {
    const rows = this.db
      .prepare('SELECT * FROM revenues WHERE wallet_address = ? ORDER BY next_expected_date ASC')
      .all(walletAddress) as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      id: String(r['id']),
      name: String(r['name']),
      payer: String(r['payer']),
      asset: String(r['asset']),
      monthlyAmountUsd: Number(r['monthly_amount_usd']),
      frequency: String(r['frequency']) as Frequency,
      nextExpectedDate: String(r['next_expected_date']),
      active: Boolean(r['active']),
      origin: String(r['origin']) as ItemOrigin,
      status: String(r['status']) as ItemStatus,
      ...(r['trailing_90d_avg_usd'] !== null
        ? { trailing90dMonthlyAvgUsd: Number(r['trailing_90d_avg_usd']) }
        : {}),
      ...(r['evidence_json']
        ? { evidenceSignatures: JSON.parse(String(r['evidence_json'])) as string[] }
        : {}),
    }));
  }

  upsertRevenue(walletAddress: string, rev: RevenueStream): RevenueStream {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO revenues (
           id, wallet_address, name, payer, asset, monthly_amount_usd, frequency,
           next_expected_date, active, origin, status, trailing_90d_avg_usd, evidence_json, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           monthly_amount_usd = excluded.monthly_amount_usd,
           active = excluded.active,
           status = excluded.status,
           updated_at = excluded.updated_at`,
      )
      .run(
        rev.id,
        walletAddress,
        rev.name,
        rev.payer,
        rev.asset,
        rev.monthlyAmountUsd,
        rev.frequency,
        rev.nextExpectedDate,
        rev.active ? 1 : 0,
        rev.origin,
        rev.status,
        rev.trailing90dMonthlyAvgUsd ?? null,
        rev.evidenceSignatures ? JSON.stringify(rev.evidenceSignatures) : null,
        now,
      );
    return rev;
  }

  deleteRevenue(walletAddress: string, id: string): boolean {
    const res = this.db
      .prepare('DELETE FROM revenues WHERE wallet_address = ? AND id = ?')
      .run(walletAddress, id);
    return Number(res.changes) > 0;
  }

  getWebhookUrl(walletAddress: string): string | null {
    const row = this.db
      .prepare('SELECT webhook_url FROM webhook_channels WHERE wallet_address = ?')
      .get(walletAddress) as { webhook_url: string } | undefined;
    return row?.webhook_url ?? null;
  }

  getOrCreateWebhookSecret(walletAddress: string): string | null {
    const row = this.db
      .prepare('SELECT secret FROM webhook_channels WHERE wallet_address = ?')
      .get(walletAddress) as { secret: string | null } | undefined;
    if (!row) return null;
    if (row.secret) return row.secret;

    const secret = randomBytes(32).toString('hex');
    this.db
      .prepare('UPDATE webhook_channels SET secret = ? WHERE wallet_address = ?')
      .run(secret, walletAddress);
    return secret;
  }

  saveWebhook(
    walletAddress: string,
    webhookUrl: string | null,
  ): { webhookUrl: string | null; secret: string | null } {
    if (!webhookUrl) {
      this.db.prepare('DELETE FROM webhook_channels WHERE wallet_address = ?').run(walletAddress);
      return { webhookUrl: null, secret: null };
    }
    const secret = randomBytes(32).toString('hex');
    this.db
      .prepare(
        `INSERT INTO webhook_channels (wallet_address, webhook_url, secret, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(wallet_address) DO UPDATE SET webhook_url = excluded.webhook_url, secret = excluded.secret, updated_at = excluded.updated_at`,
      )
      .run(walletAddress, webhookUrl, secret, new Date().toISOString());
    return { webhookUrl, secret };
  }

  listAlerts(walletAddress: string): StoredAlert[] {
    const rows = this.db
      .prepare('SELECT * FROM alerts WHERE wallet_address = ? ORDER BY observed_at DESC')
      .all(walletAddress) as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      id: String(r['id']),
      walletAddress: String(r['wallet_address']),
      type: String(r['type']),
      severity: String(r['severity']),
      metric: String(r['metric']),
      currentValue: String(r['current_value']),
      threshold: String(r['threshold']),
      message: String(r['message']),
      status: String(r['status']) as 'OPEN' | 'RESOLVED' | 'DISMISSED',
      cooldownUntil: r['cooldown_until'] ? String(r['cooldown_until']) : null,
      lastNotifiedAt: r['last_notified_at'] ? String(r['last_notified_at']) : null,
      observedAt: String(r['observed_at']),
    }));
  }

  upsertAlert(alert: StoredAlert): void {
    this.db
      .prepare(
        `INSERT INTO alerts (
           id, wallet_address, type, severity, metric, current_value, threshold,
           message, status, cooldown_until, last_notified_at, observed_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           severity = excluded.severity,
           current_value = excluded.current_value,
           threshold = excluded.threshold,
           message = excluded.message,
           status = excluded.status,
           cooldown_until = excluded.cooldown_until,
           last_notified_at = excluded.last_notified_at,
           observed_at = excluded.observed_at`,
      )
      .run(
        alert.id,
        alert.walletAddress,
        alert.type,
        alert.severity,
        alert.metric,
        alert.currentValue,
        alert.threshold,
        alert.message,
        alert.status,
        alert.cooldownUntil,
        alert.lastNotifiedAt,
        alert.observedAt,
      );
  }

  dismissAlert(walletAddress: string, id: string, cooldownUntil: string): boolean {
    const res = this.db
      .prepare(
        `UPDATE alerts SET status = 'DISMISSED', cooldown_until = ? WHERE wallet_address = ? AND id = ?`,
      )
      .run(cooldownUntil, walletAddress, id);
    return Number(res.changes) > 0;
  }

  addPushSubscription(sub: StoredPushSub): StoredPushSub {
    this.db
      .prepare(
        `INSERT INTO push_subscriptions (id, wallet_address, endpoint, p256dh, auth, user_agent, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        sub.id,
        sub.walletAddress,
        sub.endpoint,
        sub.p256dh,
        sub.auth,
        sub.userAgent,
        sub.createdAt,
      );
    return sub;
  }

  listPushSubscriptions(walletAddress: string): StoredPushSub[] {
    const rows = this.db
      .prepare('SELECT * FROM push_subscriptions WHERE wallet_address = ?')
      .all(walletAddress) as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      id: String(r['id']),
      walletAddress: String(r['wallet_address']),
      endpoint: String(r['endpoint']),
      p256dh: String(r['p256dh']),
      auth: String(r['auth']),
      userAgent: r['user_agent'] ? String(r['user_agent']) : null,
      createdAt: String(r['created_at']),
    }));
  }

  deletePushSubscription(walletAddress: string, id: string): boolean {
    const res = this.db
      .prepare('DELETE FROM push_subscriptions WHERE wallet_address = ? AND id = ?')
      .run(walletAddress, id);
    return Number(res.changes) > 0;
  }

  saveQuote(q: StoredQuote): void {
    this.db
      .prepare(
        `INSERT INTO swap_quotes (
           id, wallet_address, alert_id, sell_asset, buy_asset, sell_usd, sell_amount,
           expected_out, min_out, price_impact_bps, slippage_bps, raw_quote_json, expires_at, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        q.id,
        q.walletAddress,
        q.alertId,
        q.sellAsset,
        q.buyAsset,
        q.sellUsd,
        q.sellAmount,
        q.expectedOut,
        q.minOut,
        q.priceImpactBps,
        q.slippageBps,
        q.rawQuoteJson,
        q.expiresAt,
        q.createdAt,
      );
  }

  getQuote(walletAddress: string, quoteId: string): StoredQuote | null {
    const r = this.db
      .prepare('SELECT * FROM swap_quotes WHERE wallet_address = ? AND id = ?')
      .get(walletAddress, quoteId) as Record<string, unknown> | undefined;
    if (!r) return null;
    return {
      id: String(r['id']),
      walletAddress: String(r['wallet_address']),
      alertId: r['alert_id'] ? String(r['alert_id']) : null,
      sellAsset: String(r['sell_asset']),
      buyAsset: String(r['buy_asset']),
      sellUsd: Number(r['sell_usd']),
      sellAmount: String(r['sell_amount']),
      expectedOut: String(r['expected_out']),
      minOut: String(r['min_out']),
      priceImpactBps: Number(r['price_impact_bps']),
      slippageBps: Number(r['slippage_bps']),
      rawQuoteJson: String(r['raw_quote_json']),
      expiresAt: String(r['expires_at']),
      createdAt: String(r['created_at']),
    };
  }

  saveAction(a: StoredAction): void {
    this.db
      .prepare(
        `INSERT INTO actions (
           id, wallet_address, kind, quote_id, recipient, asset, amount, amount_usd,
           status, tx_signature, simulation_ok, idempotency_key, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           status = excluded.status,
           tx_signature = excluded.tx_signature,
           simulation_ok = excluded.simulation_ok,
           updated_at = excluded.updated_at`,
      )
      .run(
        a.id,
        a.walletAddress,
        a.kind,
        a.quoteId,
        a.recipient,
        a.asset,
        a.amount,
        a.amountUsd,
        a.status,
        a.txSignature,
        a.simulationOk ? 1 : 0,
        a.idempotencyKey,
        a.createdAt,
        a.updatedAt,
      );
  }

  getAction(walletAddress: string, actionId: string): StoredAction | null {
    const r = this.db
      .prepare('SELECT * FROM actions WHERE wallet_address = ? AND id = ?')
      .get(walletAddress, actionId) as Record<string, unknown> | undefined;
    return r ? this.mapActionRow(r) : null;
  }

  getActionByIdempotencyKey(walletAddress: string, idempotencyKey: string): StoredAction | null {
    const r = this.db
      .prepare('SELECT * FROM actions WHERE wallet_address = ? AND idempotency_key = ?')
      .get(walletAddress, idempotencyKey) as Record<string, unknown> | undefined;
    return r ? this.mapActionRow(r) : null;
  }

  private mapActionRow(r: Record<string, unknown>): StoredAction {
    return {
      id: String(r['id']),
      walletAddress: String(r['wallet_address']),
      kind: String(r['kind']) as 'SWAP' | 'PAYMENT',
      quoteId: r['quote_id'] ? String(r['quote_id']) : null,
      recipient: r['recipient'] ? String(r['recipient']) : null,
      asset: String(r['asset']),
      amount: String(r['amount']),
      amountUsd: r['amount_usd'] !== null ? Number(r['amount_usd']) : null,
      status: String(r['status']) as ActionStatus,
      txSignature: r['tx_signature'] ? String(r['tx_signature']) : null,
      simulationOk: Boolean(r['simulation_ok']),
      idempotencyKey: String(r['idempotency_key']),
      createdAt: String(r['created_at']),
      updatedAt: String(r['updated_at']),
    };
  }

  recordPriceObservation(mint: string, symbol: string, priceUsd: number, observedAt: string): void {
    this.db
      .prepare('INSERT INTO price_observations (mint, symbol, price_usd, observed_at) VALUES (?, ?, ?, ?)')
      .run(mint, symbol, priceUsd, observedAt);
  }

  getRecentPriceObservations(mint: string, limit = 2): number[] {
    const rows = this.db
      .prepare('SELECT price_usd FROM price_observations WHERE mint = ? ORDER BY id DESC LIMIT ?')
      .all(mint, limit) as Array<{ price_usd: number }>;
    return rows.map((r) => Number(r.price_usd)).reverse();
  }

  listWatchedWallets(): string[] {
    const rows = this.db
      .prepare('SELECT DISTINCT wallet_address FROM policies')
      .all() as Array<{ wallet_address: string }>;
    return rows.map((r) => r.wallet_address);
  }

  deleteAccount(walletAddress: string): void {
    for (const table of [
      'obligations',
      'revenues',
      'alerts',
      'push_subscriptions',
      'swap_quotes',
      'actions',
      'policies',
      'webhook_channels',
    ]) {
      this.db.prepare(`DELETE FROM ${table} WHERE wallet_address = ?`).run(walletAddress);
    }
  }
}
