import type { IncomingMessage, ServerResponse } from 'node:http';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import {
  analyzeTreasury,
  computeHistoricalReplay,
  computeSwapSizing,
  createSampleTreasuryInput,
  DEFAULT_POLICY,
  detectRecurringFlows,
  runStressTest,
  USDC_MINT,
  WRAPPED_SOL_MINT,
} from '@runway/engine';
import type {
  Frequency,
  Obligation,
  ObligationCategory,
  PolicyConfig,
  RevenueStream,
  StressScenario,
} from '@runway/engine';
import { CoinGeckoClient } from './coingecko.ts';
import type { AppConfig } from './config.ts';
import {
  isValidSolanaAddress,
  randomId,
  randomNonce,
  signJwt,
  verifyEd25519Signature,
  verifyJwt,
  type SessionClaims,
} from './crypto.ts';
import { AppDatabase, type StoredAction } from './db.ts';
import { JupiterClient, type JupiterQuoteResponse } from './jupiter.ts';
import { syncWalletAlerts } from './scheduler.ts';
import { SolanaRpcClient } from './solana.ts';

export interface AppDependencies {
  fetchImpl?: typeof fetch;
  /** Injectable DNS resolver (tests can supply a fixed answer). */
  resolveHost?: (hostname: string) => Promise<string[]>;
}

export interface InjectRequest {
  method: string;
  url: string;
  headers?: Record<string, string>;
  body?: unknown;
}

export interface InjectResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
  json: <T = any>() => T;
}

class HttpError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

function isPrivateIp(address: string): boolean {
  const version = isIP(address);
  if (version === 4) {
    const [a, b] = address.split('.').map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b! >= 16 && b! <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b! >= 64 && b! <= 127)
    );
  }
  if (version === 6) {
    const lower = address.toLowerCase();
    if (lower === '::' || lower === '::1') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
    if (/^fe[89ab]/.test(lower)) return true;
    if (lower.startsWith('::ffff:')) return isPrivateIp(lower.slice(7));
    return false;
  }
  return true;
}

async function assertSafeWebhookUrl(
  rawUrl: string,
  allowedHosts: string[],
  resolveHost: (hostname: string) => Promise<string[]>,
): Promise<void> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new HttpError(400, 'INVALID_URL', 'Webhook URL must be valid.');
  }
  if (parsed.protocol !== 'https:') {
    throw new HttpError(400, 'INSECURE_URL', 'Webhook URL must use HTTPS.');
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local')
  ) {
    throw new HttpError(400, 'PRIVATE_ADDRESS', 'Webhook must not target localhost or a local domain.');
  }
  if (allowedHosts.length > 0 && !allowedHosts.includes(hostname)) {
    throw new HttpError(400, 'HOST_NOT_ALLOWED', 'Webhook host is not allow-listed.');
  }
  if (isIP(hostname) !== 0 && isPrivateIp(hostname)) {
    throw new HttpError(400, 'PRIVATE_ADDRESS', 'Webhook must not target a private address.');
  }

  let addresses: string[];
  try {
    addresses = await resolveHost(hostname);
  } catch {
    throw new HttpError(400, 'UNRESOLVABLE_HOST', 'Webhook host could not be resolved.');
  }
  if (addresses.length === 0 || addresses.some(isPrivateIp)) {
    throw new HttpError(
      400,
      'PRIVATE_ADDRESS',
      'Webhook must not resolve to a private address.',
    );
  }
}

function buildSiwsMessage(input: {
  domain: string;
  address: string;
  nonce: string;
  issuedAt: string;
  expiresAt: string;
}): string {
  return [
    `${input.domain} wants you to sign in with your Solana account:`,
    input.address,
    '',
    'Sign in to Runway Treasury (read & transaction-prep session, no custody).',
    '',
    `Domain: ${input.domain}`,
    `Nonce: ${input.nonce}`,
    `Issued At: ${input.issuedAt}`,
    `Expiration Time: ${input.expiresAt}`,
  ].join('\n');
}

function parseNonceFromMessage(message: string): string | null {
  const match = message.match(/^Nonce:\s*([a-f0-9]+)$/m);
  return match?.[1] ?? null;
}

export function createApp(config: AppConfig, deps: AppDependencies = {}) {
  const db = new AppDatabase(config.databaseUrl);
  const fetchImpl = deps.fetchImpl ?? fetch;
  const resolveHost =
    deps.resolveHost ??
    (async (hostname: string) => {
      const rows = await lookup(hostname, { all: true });
      return rows.map((row) => row.address);
    });
  const coingecko = new CoinGeckoClient(config, fetchImpl);
  const solanaRpc = new SolanaRpcClient(config, fetchImpl);
  const jupiter = new JupiterClient(config, fetchImpl);

  // Simple sliding-window rate limiter per IP/address (120 req/min)
  const rateBuckets = new Map<string, { count: number; resetAt: number }>();
  function checkRateLimit(key: string, limit = 120): void {
    const now = Date.now();
    if (rateBuckets.size > 500) {
      for (const [k, entry] of rateBuckets) {
        if (entry.resetAt <= now) rateBuckets.delete(k);
      }
    }
    const bucket = rateBuckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      rateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
      return;
    }
    if (bucket.count >= limit) {
      throw new HttpError(429, 'RATE_LIMITED', 'Too many requests; please wait a moment.');
    }
    bucket.count += 1;
  }

  function requireAuth(
    headers: Record<string, string | string[] | undefined>,
    requiredMode?: 'owner',
  ): SessionClaims {
    const rawAuth = headers['authorization'];
    const headerVal = Array.isArray(rawAuth) ? rawAuth[0] : rawAuth;
    if (!headerVal || !headerVal.startsWith('Bearer ')) {
      throw new HttpError(401, 'UNAUTHORIZED', 'Missing or invalid Authorization header.');
    }
    const claims = verifyJwt(headerVal.slice(7).trim(), config.jwtSecret);
    if (!claims) {
      throw new HttpError(401, 'INVALID_TOKEN', 'Session token is expired or invalid.');
    }
    if (requiredMode === 'owner' && claims.mode !== 'owner') {
      throw new HttpError(
        403,
        'WATCH_ONLY_FORBIDDEN',
        'Connect the owner wallet to perform actions.',
      );
    }
    return claims;
  }

  /**
   * Private treasury inputs (manually entered obligations/revenues and policy).
   * Watch sessions get a public preview only: live holdings + default policy,
   * never another wallet's stored data.
   */
  function storedTreasuryInput(claims: SessionClaims): {
    obligations: Obligation[];
    revenues: RevenueStream[];
    policy: PolicyConfig;
  } {
    if (claims.mode === 'watch') {
      return { obligations: [], revenues: [], policy: DEFAULT_POLICY };
    }
    return {
      obligations: db.listObligations(claims.sub),
      revenues: db.listRevenues(claims.sub),
      policy: db.getPolicy(claims.sub),
    };
  }

  async function dispatch(req: {
    method: string;
    url: string;
    headers: Record<string, string | string[] | undefined>;
    body: unknown;
    remoteKey: string;
  }): Promise<{ statusCode: number; headers: Record<string, string>; payload: unknown }> {
    const parsedUrl = new URL(req.url, 'http://localhost');
    const pathname = parsedUrl.pathname;
    const method = req.method.toUpperCase();

    const originHeader = req.headers['origin'];
    const origin = Array.isArray(originHeader) ? originHeader[0] : originHeader;
    const isLocalDevOrigin =
      typeof origin === 'string' && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
    const corsOrigin =
      origin && (config.allowedOrigins.includes(origin) || (config.siwsDomain.startsWith('localhost:') && isLocalDevOrigin))
        ? origin
        : config.allowedOrigins[0] ?? '*';

    const responseHeaders: Record<string, string> = {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': corsOrigin,
      ...(corsOrigin !== '*' ? { vary: 'Origin' } : {}),
      'access-control-allow-methods': 'GET,POST,PUT,DELETE,OPTIONS',
      'access-control-allow-headers': 'Content-Type,Authorization',
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
      'referrer-policy': 'no-referrer',
      'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
    };

    if (method === 'OPTIONS') {
      return { statusCode: 204, headers: responseHeaders, payload: null };
    }

    try {
      checkRateLimit(req.remoteKey);

      if (
        method === 'GET' &&
        (pathname === '/health' || pathname === '/api/health' || pathname === '/api/v1/health')
      ) {
        return {
          statusCode: 200,
          headers: responseHeaders,
          payload: { ok: true, service: 'runway-api', timestamp: new Date().toISOString() },
        };
      }

      if (method === 'GET' && pathname === '/api/v1/sample') {
        const sampleInput = createSampleTreasuryInput();
        const snapshot = analyzeTreasury(sampleInput);
        return {
          statusCode: 200,
          headers: responseHeaders,
          payload: {
            mode: 'sample',
            banner: 'Sample data — not a real wallet',
            input: sampleInput,
            snapshot,
          },
        };
      }

      // ---- AUTH ----
      if (method === 'POST' && pathname === '/api/v1/auth/nonce') {
        const body = (req.body ?? {}) as { address?: string };
        if (!body.address || !isValidSolanaAddress(body.address)) {
          throw new HttpError(400, 'INVALID_ADDRESS', 'Valid Solana base58 address is required.');
        }
        const nonce = randomNonce();
        const issuedAt = new Date().toISOString();
        const expiresAt = new Date(Date.now() + 5 * 60_000).toISOString();
        const message = buildSiwsMessage({
          domain: config.siwsDomain,
          address: body.address,
          nonce,
          issuedAt,
          expiresAt,
        });
        db.saveNonce({ nonce, address: body.address, message, expiresAt });
        return {
          statusCode: 200,
          headers: responseHeaders,
          payload: { nonce, message, expires_at: expiresAt },
        };
      }

      if (method === 'POST' && pathname === '/api/v1/auth/verify') {
        const body = (req.body ?? {}) as {
          address?: string;
          message?: string;
          signature?: string;
        };
        if (!body.address || !body.message || !body.signature) {
          throw new HttpError(400, 'BAD_REQUEST', 'address, message, and signature are required.');
        }
        if (!isValidSolanaAddress(body.address)) {
          throw new HttpError(400, 'INVALID_ADDRESS', 'Invalid Solana address.');
        }
        const allowedDomains = [config.siwsDomain];
        if (config.siwsDomain.startsWith('localhost:')) {
          allowedDomains.push(config.siwsDomain.replace(/^localhost:/, '127.0.0.1:'));
        }
        if (!allowedDomains.some((d) => body.message!.includes(`Domain: ${d}`))) {
          throw new HttpError(401, 'INVALID_DOMAIN', 'SIWS domain mismatch.');
        }
        const nonce = parseNonceFromMessage(body.message);
        if (!nonce) {
          throw new HttpError(401, 'INVALID_MESSAGE', 'Missing nonce in SIWS message.');
        }

        // Verify signature before consuming nonce so invalid attempts don't silently succeed
        const sigValid = verifyEd25519Signature({
          address: body.address,
          message: body.message,
          signatureBase58: body.signature,
        });
        if (!sigValid) {
          throw new HttpError(401, 'INVALID_SIGNATURE', 'Ed25519 signature verification failed.');
        }

        const consumed = db.consumeNonce(nonce, body.address, body.message);
        if (!consumed) {
          throw new HttpError(401, 'NONCE_INVALID', 'Nonce is expired, reused, or mismatched.');
        }

        // Ensure policy record exists so scheduler can track wallet if subscribed
        db.savePolicy(body.address, db.getPolicy(body.address));

        const { token, expiresAt } = signJwt(
          { sub: body.address, mode: 'owner' },
          config.jwtSecret,
          3600,
        );
        return {
          statusCode: 200,
          headers: responseHeaders,
          payload: {
            session_token: token,
            expires_at: expiresAt,
            mode: 'owner',
            address: body.address,
          },
        };
      }

      if (method === 'POST' && pathname === '/api/v1/auth/watch') {
        const body = (req.body ?? {}) as { address?: string };
        if (!body.address || !isValidSolanaAddress(body.address)) {
          throw new HttpError(400, 'INVALID_ADDRESS', 'Valid Solana base58 address is required.');
        }
        const { token, expiresAt } = signJwt(
          { sub: body.address, mode: 'watch' },
          config.jwtSecret,
          3600,
        );
        return {
          statusCode: 200,
          headers: responseHeaders,
          payload: {
            session_token: token,
            expires_at: expiresAt,
            mode: 'watch',
            address: body.address,
          },
        };
      }

      // ---- READ ----
      if (method === 'GET' && pathname === '/api/v1/wallet/overview') {
        const claims = requireAuth(req.headers);
        const { holdings, dataQuality, attribution } = await coingecko.getWalletHoldings(
          claims.sub,
        );
        const snapshot = analyzeTreasury({
          asOfDate: new Date().toISOString().slice(0, 10),
          holdings,
          ...storedTreasuryInput(claims),
          dataAgeMinutes: dataQuality.dataAgeMinutes,
        });
        return {
          statusCode: 200,
          headers: responseHeaders,
          payload: {
            address: claims.sub,
            mode: claims.mode,
            valuation: snapshot.valuation,
            data_quality: dataQuality,
            attribution,
          },
        };
      }

      if (method === 'GET' && pathname === '/api/v1/treasury/runway') {
        const claims = requireAuth(req.headers);
        const rawHorizon = Number(parsedUrl.searchParams.get('horizon_days') ?? 90);
        const horizonDays = Number.isFinite(rawHorizon)
          ? Math.min(365, Math.max(7, rawHorizon))
          : 90;
        const includeRevenue = parsedUrl.searchParams.get('include_revenue') === 'true';

        const { holdings, dataQuality, attribution } = await coingecko.getWalletHoldings(
          claims.sub,
        );
        const snapshot = analyzeTreasury({
          asOfDate: new Date().toISOString().slice(0, 10),
          holdings,
          ...storedTreasuryInput(claims),
          horizonDays,
          includeExpectedRevenue: includeRevenue,
          dataAgeMinutes: dataQuality.dataAgeMinutes,
        });

        return {
          statusCode: 200,
          headers: responseHeaders,
          payload: {
            ...snapshot,
            data_quality: dataQuality,
            attribution,
          },
        };
      }

      if (method === 'POST' && pathname === '/api/v1/treasury/stress-test') {
        const claims = requireAuth(req.headers);
        const body = (req.body ?? {}) as Record<string, unknown>;
        const scenario: StressScenario = {
          solDrawdownPct: Number(body['sol_drawdown_pct'] ?? 0),
          applyToAllVolatile: Boolean(body['apply_to_all_volatile']),
          revenueReductionPct: Number(body['revenue_reduction_pct'] ?? 0),
          revenueMonths: Number(body['revenue_months'] ?? 1),
          expenseIncreasePct: Number(body['expense_increase_pct'] ?? 0),
        };
        const { holdings, dataQuality, attribution } = await coingecko.getWalletHoldings(
          claims.sub,
        );
        const stressed = runStressTest(
          {
            asOfDate: new Date().toISOString().slice(0, 10),
            holdings,
            ...storedTreasuryInput(claims),
            dataAgeMinutes: dataQuality.dataAgeMinutes,
          },
          scenario,
        );

        return {
          statusCode: 200,
          headers: responseHeaders,
          payload: {
            ...stressed,
            honesty_line: stressed.honestyLine,
            data_quality: dataQuality,
            attribution,
          },
        };
      }

      if (method === 'GET' && pathname === '/api/v1/treasury/stress/replay') {
        requireAuth(req.headers);
        const coinId = parsedUrl.searchParams.get('coin_id') ?? 'solana';
        const { prices, observedAt } = await coingecko.getHistoricalPrices(coinId, 365);
        const replay = computeHistoricalReplay(prices);
        return {
          statusCode: 200,
          headers: responseHeaders,
          payload: {
            ...replay,
            coin_id: coinId,
            attribution: {
              provider: 'CoinGecko',
              label: 'Data by CoinGecko',
              observedAt,
            },
          },
        };
      }

      // ---- OBLIGATIONS, REVENUES & DETECTION ----
      if (method === 'POST' && pathname === '/api/v1/detect/refresh') {
        const claims = requireAuth(req.headers, 'owner');
        const [{ transfers, observedAt, warning }, { holdings }] = await Promise.all([
          coingecko.getWalletTransfers(claims.sub),
          coingecko.getWalletHoldings(claims.sub),
        ]);
        const priceByMint: Record<string, number> = {};
        for (const h of holdings) {
          if (h.priceUsd !== null && Number.isFinite(h.priceUsd) && h.priceUsd > 0) {
            priceByMint[h.mint] = h.priceUsd;
          }
        }
        const detection = detectRecurringFlows({
          walletAddress: claims.sub,
          asOfDate: new Date().toISOString().slice(0, 10),
          transfers,
          priceByMint,
        });

        const existing = db.listObligations(claims.sub);
        const savedObligations: Obligation[] = [];

        for (const item of detection.obligations) {
          const match = existing.find(
            (o) => o.payee === item.counterparty && o.asset === item.symbol,
          );
          if (match && match.status === 'CONFIRMED') {
            savedObligations.push(match);
            continue;
          }
          const obl: Obligation = {
            id: match?.id ?? randomId(),
            name:
              item.suggestedCategory === 'PAYROLL'
                ? `Payroll (${item.counterparty.slice(0, 6)}…)`
                : `Recurring (${item.counterparty.slice(0, 6)}…)`,
            category: item.suggestedCategory,
            payee: item.counterparty,
            asset: item.symbol,
            amountUsd: item.medianUsdValue,
            frequency: item.frequency === 'IRREGULAR' ? 'MONTHLY' : item.frequency,
            nextDueDate: item.nextDueDate,
            essential: true,
            active: item.frequency !== 'IRREGULAR',
            origin: 'DETECTED',
            status: 'SUGGESTED',
            confidence: item.confidence,
            evidenceSignatures: item.evidenceSignatures,
          };
          db.upsertObligation(claims.sub, obl);
          savedObligations.push(obl);
        }

        const existingRevs = db.listRevenues(claims.sub);
        const savedRevenues: RevenueStream[] = [];
        for (const item of detection.revenues) {
          const match = existingRevs.find(
            (r) => r.payer === item.counterparty && r.asset === item.symbol,
          );
          if (match && match.status === 'CONFIRMED') {
            savedRevenues.push(match);
            continue;
          }
          const rev: RevenueStream = {
            id: match?.id ?? randomId(),
            name: `Inflow (${item.counterparty.slice(0, 6)}…)`,
            payer: item.counterparty,
            asset: item.symbol,
            monthlyAmountUsd: Number(item.suggestedMonthlyUsd.toFixed(2)),
            frequency: item.frequency === 'IRREGULAR' ? 'MONTHLY' : item.frequency,
            nextExpectedDate: item.nextExpectedDate,
            active: false,
            origin: 'DETECTED',
            status: 'SUGGESTED',
            trailing90dMonthlyAvgUsd: Number((item.trailing90dTotalUsd / 3).toFixed(2)),
            evidenceSignatures: item.evidenceSignatures,
          };
          db.upsertRevenue(claims.sub, rev);
          savedRevenues.push(rev);
        }

        return {
          statusCode: 200,
          headers: responseHeaders,
          payload: {
            obligations: savedObligations,
            revenues: savedRevenues,
            trailing_90d_inflow_usd: detection.trailing90dInflowUsd,
            observed_at: observedAt,
            ...(warning ? { warning } : {}),
          },
        };
      }

      if (method === 'GET' && pathname === '/api/v1/obligations') {
        const claims = requireAuth(req.headers, 'owner');
        return {
          statusCode: 200,
          headers: responseHeaders,
          payload: {
            obligations: db.listObligations(claims.sub),
            revenues: db.listRevenues(claims.sub),
          },
        };
      }

      if (method === 'POST' && pathname === '/api/v1/obligations') {
        const claims = requireAuth(req.headers, 'owner');
        const body = (req.body ?? {}) as Record<string, unknown>;
        const amountUsd = Number(body['amount_usd'] ?? body['amountUsd'] ?? 0);
        if (!Number.isFinite(amountUsd) || amountUsd <= 0) {
          throw new HttpError(400, 'INVALID_AMOUNT', 'Obligation amountUsd must be > 0.');
        }
        const obl: Obligation = {
          id: randomId(),
          name: String(body['name'] ?? 'Manual obligation'),
          category: (String(body['category'] ?? 'OTHER') as ObligationCategory),
          payee: String(body['payee'] ?? ''),
          asset: String(body['asset'] ?? 'USDC'),
          amountUsd,
          frequency: (String(body['frequency'] ?? 'MONTHLY') as Frequency),
          nextDueDate: String(
            body['next_due_date'] ?? body['nextDueDate'] ?? new Date().toISOString().slice(0, 10),
          ),
          essential: body['essential'] !== false,
          active: body['active'] !== false,
          origin: 'MANUAL',
          status: 'CONFIRMED',
        };
        db.upsertObligation(claims.sub, obl);
        return { statusCode: 201, headers: responseHeaders, payload: { obligation: obl } };
      }

      const confirmMatch = pathname.match(/^\/api\/v1\/obligations\/([^/]+)\/confirm$/);
      if (method === 'POST' && confirmMatch) {
        const claims = requireAuth(req.headers, 'owner');
        const id = decodeURIComponent(confirmMatch[1]!);
        const existing = db.listObligations(claims.sub).find((o) => o.id === id);
        if (!existing) {
          throw new HttpError(404, 'NOT_FOUND', 'Obligation not found.');
        }
        const body = (req.body ?? {}) as Record<string, unknown>;
        const nextAmountUsd =
          body['amount_usd'] !== undefined ? Number(body['amount_usd']) : existing.amountUsd;
        if (!Number.isFinite(nextAmountUsd) || nextAmountUsd <= 0) {
          throw new HttpError(400, 'INVALID_AMOUNT', 'Obligation amountUsd must be > 0.');
        }
        const updated: Obligation = {
          ...existing,
          name: body['name'] ? String(body['name']) : existing.name,
          category: body['category']
            ? (String(body['category']) as ObligationCategory)
            : existing.category,
          amountUsd: nextAmountUsd,
          status: 'CONFIRMED',
          active: true,
        };
        db.upsertObligation(claims.sub, updated);
        return { statusCode: 200, headers: responseHeaders, payload: { obligation: updated } };
      }

      const oblIdMatch = pathname.match(/^\/api\/v1\/obligations\/([^/]+)$/);
      if (oblIdMatch && (method === 'PUT' || method === 'DELETE')) {
        const claims = requireAuth(req.headers, 'owner');
        const id = decodeURIComponent(oblIdMatch[1]!);
        if (method === 'DELETE') {
          const deleted = db.deleteObligation(claims.sub, id);
          if (!deleted) throw new HttpError(404, 'NOT_FOUND', 'Obligation not found.');
          return { statusCode: 200, headers: responseHeaders, payload: { deleted: true } };
        }
        const existing = db.listObligations(claims.sub).find((o) => o.id === id);
        if (!existing) throw new HttpError(404, 'NOT_FOUND', 'Obligation not found.');
        const body = (req.body ?? {}) as Record<string, unknown>;
        let nextAmountUsd: number | undefined;
        if (body['amount_usd'] !== undefined) {
          nextAmountUsd = Number(body['amount_usd']);
          if (!Number.isFinite(nextAmountUsd) || nextAmountUsd <= 0) {
            throw new HttpError(400, 'INVALID_AMOUNT', 'Obligation amountUsd must be > 0.');
          }
        }
        const updated: Obligation = {
          ...existing,
          ...(body['name'] !== undefined ? { name: String(body['name']) } : {}),
          ...(body['category'] !== undefined
            ? { category: String(body['category']) as ObligationCategory }
            : {}),
          ...(nextAmountUsd !== undefined ? { amountUsd: nextAmountUsd } : {}),
          ...(body['frequency'] !== undefined
            ? { frequency: String(body['frequency']) as Frequency }
            : {}),
          ...(body['next_due_date'] !== undefined
            ? { nextDueDate: String(body['next_due_date']) }
            : {}),
          ...(body['active'] !== undefined ? { active: Boolean(body['active']) } : {}),
          ...(body['status'] !== undefined
            ? { status: String(body['status']) as Obligation['status'] }
            : {}),
        };
        db.upsertObligation(claims.sub, updated);
        return { statusCode: 200, headers: responseHeaders, payload: { obligation: updated } };
      }

      if (method === 'POST' && pathname === '/api/v1/revenues') {
        const claims = requireAuth(req.headers, 'owner');
        const body = (req.body ?? {}) as Record<string, unknown>;
        const monthlyAmountUsd = Number(body['monthly_amount_usd'] ?? body['monthlyAmountUsd'] ?? 0);
        if (!Number.isFinite(monthlyAmountUsd) || monthlyAmountUsd <= 0) {
          throw new HttpError(400, 'INVALID_AMOUNT', 'Revenue monthlyAmountUsd must be > 0.');
        }
        const rev: RevenueStream = {
          id: randomId(),
          name: String(body['name'] ?? 'Manual revenue'),
          payer: String(body['payer'] ?? 'manual-payer'),
          asset: String(body['asset'] ?? 'USDC'),
          monthlyAmountUsd,
          frequency: (String(body['frequency'] ?? 'MONTHLY') as Frequency),
          nextExpectedDate: String(
            body['next_expected_date'] ?? body['nextExpectedDate'] ?? new Date().toISOString().slice(0, 10),
          ),
          active: body['active'] !== false,
          origin: 'MANUAL',
          status: 'CONFIRMED',
        };
        db.upsertRevenue(claims.sub, rev);
        return { statusCode: 201, headers: responseHeaders, payload: { revenue: rev } };
      }

      const revConfirmMatch = pathname.match(/^\/api\/v1\/revenues\/([^/]+)\/confirm$/);
      if (method === 'POST' && revConfirmMatch) {
        const claims = requireAuth(req.headers, 'owner');
        const id = decodeURIComponent(revConfirmMatch[1]!);
        const existing = db.listRevenues(claims.sub).find((r) => r.id === id);
        if (!existing) throw new HttpError(404, 'NOT_FOUND', 'Revenue stream not found.');
        const body = (req.body ?? {}) as Record<string, unknown>;
        const nextMonthlyUsd =
          body['monthly_amount_usd'] !== undefined
            ? Number(body['monthly_amount_usd'])
            : existing.monthlyAmountUsd;
        if (!Number.isFinite(nextMonthlyUsd) || nextMonthlyUsd <= 0) {
          throw new HttpError(400, 'INVALID_AMOUNT', 'Revenue monthlyAmountUsd must be > 0.');
        }
        const updated: RevenueStream = {
          ...existing,
          name: body['name'] ? String(body['name']) : existing.name,
          monthlyAmountUsd: nextMonthlyUsd,
          status: 'CONFIRMED',
          active: true,
        };
        db.upsertRevenue(claims.sub, updated);
        return { statusCode: 200, headers: responseHeaders, payload: { revenue: updated } };
      }

      const revIdMatch = pathname.match(/^\/api\/v1\/revenues\/([^/]+)$/);
      if (revIdMatch && (method === 'PUT' || method === 'DELETE')) {
        const claims = requireAuth(req.headers, 'owner');
        const id = decodeURIComponent(revIdMatch[1]!);
        if (method === 'DELETE') {
          const deleted = db.deleteRevenue(claims.sub, id);
          if (!deleted) throw new HttpError(404, 'NOT_FOUND', 'Revenue stream not found.');
          return { statusCode: 200, headers: responseHeaders, payload: { deleted: true } };
        }
        const existing = db.listRevenues(claims.sub).find((r) => r.id === id);
        if (!existing) throw new HttpError(404, 'NOT_FOUND', 'Revenue stream not found.');
        const body = (req.body ?? {}) as Record<string, unknown>;
        let nextMonthlyUsd: number | undefined;
        if (body['monthly_amount_usd'] !== undefined) {
          nextMonthlyUsd = Number(body['monthly_amount_usd']);
          if (!Number.isFinite(nextMonthlyUsd) || nextMonthlyUsd <= 0) {
            throw new HttpError(400, 'INVALID_AMOUNT', 'Revenue monthlyAmountUsd must be > 0.');
          }
        }
        const updated: RevenueStream = {
          ...existing,
          ...(body['name'] !== undefined ? { name: String(body['name']) } : {}),
          ...(nextMonthlyUsd !== undefined ? { monthlyAmountUsd: nextMonthlyUsd } : {}),
          ...(body['active'] !== undefined ? { active: Boolean(body['active']) } : {}),
          ...(body['status'] !== undefined
            ? { status: String(body['status']) as RevenueStream['status'] }
            : {}),
        };
        db.upsertRevenue(claims.sub, updated);
        return { statusCode: 200, headers: responseHeaders, payload: { revenue: updated } };
      }

      // ---- ALERTS ----
      if (method === 'GET' && pathname === '/api/v1/alerts') {
        const claims = requireAuth(req.headers, 'owner');
        const { alerts } = await syncWalletAlerts({
          walletAddress: claims.sub,
          db,
          coingecko,
        });
        return { statusCode: 200, headers: responseHeaders, payload: { alerts } };
      }

      const dismissMatch = pathname.match(/^\/api\/v1\/alerts\/([^/]+)\/dismiss$/);
      if (method === 'POST' && dismissMatch) {
        const claims = requireAuth(req.headers, 'owner');
        const id = decodeURIComponent(dismissMatch[1]!);
        const policy = db.getPolicy(claims.sub);
        const cooldownUntil = new Date(
          Date.now() + policy.alertCooldownHours * 3_600_000,
        ).toISOString();
        const ok = db.dismissAlert(claims.sub, id, cooldownUntil);
        if (!ok) throw new HttpError(404, 'NOT_FOUND', 'Alert not found.');
        return {
          statusCode: 200,
          headers: responseHeaders,
          payload: { dismissed: true, cooldown_until: cooldownUntil },
        };
      }

      // ---- POLICY & PUSH SUBSCRIPTIONS ----
      if (pathname === '/api/v1/policy' && (method === 'GET' || method === 'PUT')) {
        const claims = requireAuth(req.headers, 'owner');
        if (method === 'GET') {
          return {
            statusCode: 200,
            headers: responseHeaders,
            payload: { policy: db.getPolicy(claims.sub) },
          };
        }
        const current = db.getPolicy(claims.sub);
        const body = (req.body ?? {}) as Record<string, unknown>;
        const numField = (key: keyof PolicyConfig, min: number, max: number): number => {
          if (body[key] === undefined) return current[key] as number;
          const val = Number(body[key]);
          if (!Number.isFinite(val) || val < min || val > max) {
            throw new HttpError(400, 'INVALID_POLICY', `Policy ${key} must be between ${min} and ${max}.`);
          }
          return val;
        };
        const next: PolicyConfig = {
          minMarketRunwayMonths: numField('minMarketRunwayMonths', 0.5, 60),
          payrollLookaheadDays: numField('payrollLookaheadDays', 1, 365),
          maxVolatileExposurePct: numField('maxVolatileExposurePct', 0, 100),
          preferredStablecoin:
            typeof body['preferredStablecoin'] === 'string' && body['preferredStablecoin'].trim()
              ? body['preferredStablecoin'].trim()
              : current.preferredStablecoin,
          depegWarningBps: numField('depegWarningBps', 1, 5000),
          depegCriticalBps: numField('depegCriticalBps', 1, 5000),
          maxSwapSlippageBps: numField('maxSwapSlippageBps', 1, 5000),
          maxSwapPriceImpactBps: numField('maxSwapPriceImpactBps', 1, 5000),
          dataFreshnessWindowMinutes: numField('dataFreshnessWindowMinutes', 1, 1440),
          floatWindowDays: numField('floatWindowDays', 1, 90),
          largePaymentThresholdUsd: numField('largePaymentThresholdUsd', 1, 100_000_000),
          alertCooldownHours: numField('alertCooldownHours', 1, 720),
          hysteresisPct: numField('hysteresisPct', 0, 50),
          feeReserveSol: numField('feeReserveSol', 0, 10),
        };
        return {
          statusCode: 200,
          headers: responseHeaders,
          payload: { policy: db.savePolicy(claims.sub, next) },
        };
      }

      if (method === 'GET' && pathname === '/api/v1/subscriptions/push/vapid-key') {
        return {
          statusCode: 200,
          headers: responseHeaders,
          payload: { public_key: config.vapidPublicKey },
        };
      }

      if (method === 'POST' && pathname === '/api/v1/subscriptions/push') {
        const claims = requireAuth(req.headers, 'owner');
        const body = (req.body ?? {}) as {
          endpoint?: string;
          keys?: { p256dh?: string; auth?: string };
          user_agent?: string;
        };
        if (!body.endpoint || !body.keys?.p256dh || !body.keys?.auth) {
          throw new HttpError(400, 'BAD_REQUEST', 'Valid PushSubscription endpoint and keys are required.');
        }
        const sub = db.addPushSubscription({
          id: randomId(),
          walletAddress: claims.sub,
          endpoint: body.endpoint,
          p256dh: body.keys.p256dh,
          auth: body.keys.auth,
          userAgent: body.user_agent ?? null,
          createdAt: new Date().toISOString(),
        });
        return { statusCode: 201, headers: responseHeaders, payload: { subscription: sub } };
      }

      const pushDelMatch = pathname.match(/^\/api\/v1\/subscriptions\/push\/([^/]+)$/);
      if (method === 'DELETE' && pushDelMatch) {
        const claims = requireAuth(req.headers, 'owner');
        const id = decodeURIComponent(pushDelMatch[1]!);
        const deleted = db.deletePushSubscription(claims.sub, id);
        if (!deleted) throw new HttpError(404, 'NOT_FOUND', 'Subscription not found.');
        return { statusCode: 200, headers: responseHeaders, payload: { deleted: true } };
      }

      if (pathname === '/api/v1/subscriptions/webhook' && (method === 'GET' || method === 'PUT')) {
        const claims = requireAuth(req.headers, 'owner');
        if (method === 'GET') {
          return {
            statusCode: 200,
            headers: responseHeaders,
            payload: {
              webhook_url: db.getWebhookUrl(claims.sub),
              signing_secret: db.getOrCreateWebhookSecret(claims.sub),
            },
          };
        }
        const body = (req.body ?? {}) as { webhook_url?: string | null };
        const rawUrl = body.webhook_url ? body.webhook_url.trim() : null;
        if (rawUrl) {
          await assertSafeWebhookUrl(
            rawUrl,
            config.webhookAllowedHosts ?? [],
            resolveHost,
          );
        }
        const saved = db.saveWebhook(claims.sub, rawUrl);
        return {
          statusCode: 200,
          headers: responseHeaders,
          payload: { webhook_url: saved.webhookUrl, signing_secret: saved.secret },
        };
      }

      // ---- ACTIONS (OWNER MODE ONLY) ----
      if (method === 'POST' && pathname === '/api/v1/actions/swap/quote') {
        const claims = requireAuth(req.headers, 'owner');
        const body = (req.body ?? {}) as { alert_id?: string; sell_usd?: number };

        const { holdings } = await coingecko.getWalletHoldings(claims.sub);
        const policy = db.getPolicy(claims.sub);
        const obligations = db.listObligations(claims.sub);
        const revenues = db.listRevenues(claims.sub);
        const snapshot = analyzeTreasury({
          asOfDate: new Date().toISOString().slice(0, 10),
          holdings,
          obligations,
          revenues,
          policy,
        });

        const sizing = computeSwapSizing({
          snapshot,
          obligations,
          revenues,
          asOfDate: snapshot.asOfDate,
          policy,
        });

        const sellUsd = body.sell_usd !== undefined ? Number(body.sell_usd) : sizing.sellUsd;
        if (!Number.isFinite(sellUsd) || sellUsd <= 0) {
          throw new HttpError(400, 'NOTHING_TO_SWAP', 'No corrective swap amount is needed or convertible.');
        }

        const solHolding = snapshot.valuation.items.find(
          (h) => !h.isStablecoin && (h.symbol.toUpperCase() === 'SOL' || h.symbol.toUpperCase() === 'WSOL'),
        );
        if (!solHolding || solHolding.priceUsd === null || solHolding.priceUsd <= 0) {
          throw new HttpError(400, 'NO_SOL_PRICE', 'Live SOL price is unavailable for swap quoting.');
        }

        const solAmount = sellUsd / solHolding.priceUsd;
        const jupQuote = await jupiter.getSwapQuote({
          solAmount,
          slippageBps: policy.maxSwapSlippageBps,
          inputMint: WRAPPED_SOL_MINT,
          outputMint: USDC_MINT,
        });

        const rawPriceImpact = Number(jupQuote.priceImpactPct);
        const priceImpactBps = Number.isFinite(rawPriceImpact)
          ? Math.round(rawPriceImpact * 10_000)
          : 0;
        if (priceImpactBps > policy.maxSwapPriceImpactBps) {
          throw new HttpError(
            422,
            'PRICE_IMPACT_EXCEEDED',
            `Price impact (${priceImpactBps} bps) exceeds policy limit (${policy.maxSwapPriceImpactBps} bps).`,
          );
        }

        const quoteId = randomId();
        const expiresAt = new Date(Date.now() + 60_000).toISOString();
        const expectedOut = (Number(jupQuote.outAmount) / 1_000_000).toFixed(2);
        const minOut = (Number(jupQuote.otherAmountThreshold) / 1_000_000).toFixed(2);

        db.saveQuote({
          id: quoteId,
          walletAddress: claims.sub,
          alertId: body.alert_id ?? null,
          sellAsset: 'SOL',
          buyAsset: 'USDC',
          sellUsd,
          sellAmount: solAmount.toFixed(4),
          expectedOut,
          minOut,
          priceImpactBps,
          slippageBps: policy.maxSwapSlippageBps,
          rawQuoteJson: JSON.stringify(jupQuote),
          expiresAt,
          createdAt: new Date().toISOString(),
        });

        return {
          statusCode: 200,
          headers: responseHeaders,
          payload: {
            quote_id: quoteId,
            alert_id: body.alert_id ?? null,
            sell_asset: 'SOL',
            sell_amount: solAmount.toFixed(4),
            sell_usd: sellUsd.toFixed(2),
            buy_asset: 'USDC',
            expected_out: expectedOut,
            min_out: minOut,
            price_impact_bps: priceImpactBps,
            slippage_bps: policy.maxSwapSlippageBps,
            expires_at: expiresAt,
            remaining_gap_usd: sizing.remainingGapUsd.toFixed(2),
            burn_reduction_needed_monthly_usd: sizing.burnReductionNeededMonthlyUsd.toFixed(2),
            before: sizing.before,
            after: sizing.after,
            note: sizing.note,
          },
        };
      }

      if (method === 'POST' && pathname === '/api/v1/actions/swap/build') {
        const claims = requireAuth(req.headers, 'owner');
        const body = (req.body ?? {}) as { quote_id?: string; idempotency_key?: string };
        if (!body.quote_id) {
          throw new HttpError(400, 'BAD_REQUEST', 'quote_id is required.');
        }
        const quote = db.getQuote(claims.sub, body.quote_id);
        if (!quote) {
          throw new HttpError(404, 'QUOTE_NOT_FOUND', 'Swap quote not found.');
        }
        if (new Date(quote.expiresAt).getTime() <= Date.now()) {
          throw new HttpError(410, 'QUOTE_EXPIRED', 'Swap quote expired; please re-quote.');
        }

        const unsignedTx = await jupiter.buildSwapTransaction({
          userPublicKey: claims.sub,
          quoteResponse: JSON.parse(quote.rawQuoteJson) as JupiterQuoteResponse,
        });

        const sim = await solanaRpc.simulateTransaction(unsignedTx);
        if (!sim.ok) {
          throw new HttpError(
            422,
            'SIMULATION_FAILED',
            `Transaction simulation failed: ${JSON.stringify(sim.err)}`,
          );
        }

        const actionId = randomId();
        const nowIso = new Date().toISOString();
        const action: StoredAction = {
          id: actionId,
          walletAddress: claims.sub,
          kind: 'SWAP',
          quoteId: quote.id,
          recipient: claims.sub,
          asset: 'SOL->USDC',
          amount: quote.sellAmount,
          amountUsd: quote.sellUsd,
          status: 'AWAITING_WALLET',
          txSignature: null,
          simulationOk: true,
          idempotencyKey: body.idempotency_key ?? quote.id,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        db.saveAction(action);

        return {
          statusCode: 200,
          headers: responseHeaders,
          payload: {
            action_id: actionId,
            unsigned_transaction: unsignedTx,
            expires_at: quote.expiresAt,
            simulation_ok: true,
            units_consumed: sim.unitsConsumed,
            status: action.status,
          },
        };
      }

      if (method === 'POST' && pathname === '/api/v1/payments') {
        const claims = requireAuth(req.headers, 'owner');
        const body = (req.body ?? {}) as {
          recipient?: string;
          asset?: string;
          amount?: number;
          idempotency_key?: string;
        };
        if (!body.recipient || !isValidSolanaAddress(body.recipient)) {
          throw new HttpError(400, 'INVALID_RECIPIENT', 'Recipient must be a valid Solana address.');
        }
        const asset = String(body.asset ?? '').toUpperCase();
        if (asset !== 'USDC' && asset !== 'SOL') {
          throw new HttpError(400, 'INVALID_ASSET', 'Only USDC and SOL are allow-listed for payments.');
        }
        const amount = Number(body.amount ?? 0);
        if (!Number.isFinite(amount) || amount <= 0) {
          throw new HttpError(400, 'INVALID_AMOUNT', 'Payment amount must be > 0.');
        }

        const { holdings } = await coingecko.getWalletHoldings(claims.sub);
        const policy = db.getPolicy(claims.sub);
        const snapshot = analyzeTreasury({
          asOfDate: new Date().toISOString().slice(0, 10),
          holdings,
          obligations: db.listObligations(claims.sub),
          revenues: db.listRevenues(claims.sub),
          policy,
        });

        const assetHolding = snapshot.valuation.items.find((h) => h.symbol.toUpperCase() === asset);
        const amountUsd =
          assetHolding && assetHolding.priceUsd !== null ? amount * assetHolding.priceUsd : amount;

        const availableUnits = assetHolding ? Number(assetHolding.amount) : 0;
        if (amount > availableUnits) {
          throw new HttpError(
            422,
            'INSUFFICIENT_BALANCE',
            `Payment (${amount} ${asset}) exceeds held balance (${availableUnits} ${asset}).`,
          );
        }

        if (asset === 'USDC' && amountUsd > snapshot.cashflow.spendableNowUsd) {
          throw new HttpError(
            422,
            'EXCEEDS_SPENDABLE',
            `Payment ($${amountUsd.toFixed(2)}) exceeds spendable_now ($${snapshot.cashflow.spendableNowUsd.toFixed(2)}).`,
          );
        }

        const actionId = randomId();
        const idempotencyKey = body.idempotency_key ?? actionId;
        const duplicate = db.getActionByIdempotencyKey(claims.sub, idempotencyKey);
        if (duplicate) {
          return {
            statusCode: 200,
            headers: responseHeaders,
            payload: {
              payment: duplicate,
              requires_large_payment_confirmation:
                (duplicate.amountUsd ?? 0) > policy.largePaymentThresholdUsd,
              spendable_now_usd: snapshot.cashflow.spendableNowUsd,
              deduplicated: true,
            },
          };
        }

        const nowIso = new Date().toISOString();
        const action: StoredAction = {
          id: actionId,
          walletAddress: claims.sub,
          kind: 'PAYMENT',
          quoteId: null,
          recipient: body.recipient,
          asset,
          amount: String(amount),
          amountUsd,
          status: 'DRAFT',
          txSignature: null,
          simulationOk: false,
          idempotencyKey,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        db.saveAction(action);

        return {
          statusCode: 201,
          headers: responseHeaders,
          payload: {
            payment: action,
            requires_large_payment_confirmation: amountUsd > policy.largePaymentThresholdUsd,
            spendable_now_usd: snapshot.cashflow.spendableNowUsd,
          },
        };
      }

      const payBuildMatch = pathname.match(/^\/api\/v1\/payments\/([^/]+)\/build$/);
      if (method === 'POST' && payBuildMatch) {
        const claims = requireAuth(req.headers, 'owner');
        const paymentId = decodeURIComponent(payBuildMatch[1]!);
        const payment = db.getAction(claims.sub, paymentId);
        if (!payment || payment.kind !== 'PAYMENT') {
          throw new HttpError(404, 'PAYMENT_NOT_FOUND', 'Payment draft not found.');
        }
        const body = (req.body ?? {}) as { confirm_large_payment?: boolean };
        const policy = db.getPolicy(claims.sub);
        if (
          (payment.amountUsd ?? 0) > policy.largePaymentThresholdUsd &&
          !body.confirm_large_payment
        ) {
          throw new HttpError(
            400,
            'LARGE_PAYMENT_CONFIRMATION_REQUIRED',
            `Payments over $${policy.largePaymentThresholdUsd} require explicit confirmation.`,
          );
        }

        const updated: StoredAction = {
          ...payment,
          status: 'AWAITING_WALLET',
          updatedAt: new Date().toISOString(),
        };
        db.saveAction(updated);

        return {
          statusCode: 200,
          headers: responseHeaders,
          payload: {
            action_id: updated.id,
            status: updated.status,
            transfer: {
              from: claims.sub,
              to: updated.recipient,
              asset: updated.asset,
              mint: updated.asset === 'USDC' ? USDC_MINT : WRAPPED_SOL_MINT,
              amount: updated.amount,
              amount_usd: updated.amountUsd,
              estimated_ata_creation_sol: updated.asset === 'USDC' ? 0.00203928 : 0,
            },
          },
        };
      }

      const reportMatch = pathname.match(/^\/api\/v1\/actions\/([^/]+)\/report$/);
      if (method === 'POST' && reportMatch) {
        const claims = requireAuth(req.headers, 'owner');
        const actionId = decodeURIComponent(reportMatch[1]!);
        const action = db.getAction(claims.sub, actionId);
        if (!action) throw new HttpError(404, 'ACTION_NOT_FOUND', 'Action not found.');

        const body = (req.body ?? {}) as { signature?: string; rejected?: boolean };
        if (body.rejected) {
          const updated: StoredAction = {
            ...action,
            status: 'REJECTED',
            updatedAt: new Date().toISOString(),
          };
          db.saveAction(updated);
          return { statusCode: 200, headers: responseHeaders, payload: updated };
        }
        if (!body.signature) {
          throw new HttpError(400, 'BAD_REQUEST', 'Transaction signature is required.');
        }

        const statusCheck = await solanaRpc.getSignatureStatus(body.signature);
        const nextStatus = statusCheck.err
          ? 'FAILED'
          : statusCheck.confirmed
            ? 'CONFIRMED'
            : 'SUBMITTED';

        const updated: StoredAction = {
          ...action,
          txSignature: body.signature,
          status: nextStatus,
          updatedAt: new Date().toISOString(),
        };
        db.saveAction(updated);

        if (nextStatus === 'CONFIRMED') {
          await syncWalletAlerts({
            walletAddress: claims.sub,
            db,
            coingecko,
          }).catch(() => undefined);
        }

        return {
          statusCode: 200,
          headers: responseHeaders,
          payload: {
            ...updated,
            confirmation_status: statusCheck.confirmationStatus,
          },
        };
      }

      if (method === 'DELETE' && pathname === '/api/v1/account') {
        const claims = requireAuth(req.headers, 'owner');
        db.deleteAccount(claims.sub);
        return {
          statusCode: 200,
          headers: responseHeaders,
          payload: { deleted: true, address: claims.sub },
        };
      }

      throw new HttpError(404, 'NOT_FOUND', `Route not found: ${method} ${pathname}`);
    } catch (err) {
      if (err instanceof HttpError) {
        return {
          statusCode: err.statusCode,
          headers: responseHeaders,
          payload: { error: { code: err.code, message: err.message } },
        };
      }
      console.error('[runway-api] unhandled error', err);
      return {
        statusCode: 500,
        headers: responseHeaders,
        payload: { error: { code: 'INTERNAL_ERROR', message: 'Internal server error.' } },
      };
    }
  }

  return {
    db,
    coingecko,
    solanaRpc,
    jupiter,
    async inject(req: InjectRequest): Promise<InjectResponse> {
      const normalizedHeaders: Record<string, string> = {};
      for (const [k, v] of Object.entries(req.headers ?? {})) {
        normalizedHeaders[k.toLowerCase()] = v;
      }
      const res = await dispatch({
        method: req.method,
        url: req.url,
        headers: normalizedHeaders,
        body: req.body,
        remoteKey: 'test-client',
      });
      const serialized = res.payload === null ? '' : JSON.stringify(res.payload);
      return {
        statusCode: res.statusCode,
        headers: res.headers,
        body: serialized,
        json<T = any>() {
          return JSON.parse(serialized) as T;
        },
      };
    },
    async handleNodeRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
      const MAX_BODY_BYTES = 64 * 1024;
      const chunks: Buffer[] = [];
      let totalBytes = 0;
      for await (const chunk of req) {
        totalBytes += chunk.length;
        if (totalBytes > MAX_BODY_BYTES) {
          res.writeHead(413, { 'content-type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body too large.' },
            }),
          );
          return;
        }
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      const rawBody = Buffer.concat(chunks).toString('utf8');
      let parsedBody: unknown = undefined;
      if (rawBody.trim().length > 0) {
        try {
          parsedBody = JSON.parse(rawBody);
        } catch {
          res.writeHead(400, { 'content-type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: { code: 'INVALID_JSON', message: 'Invalid JSON body.' } }));
          return;
        }
      }

      const forwardedFor = req.headers['x-forwarded-for'];
      const rawForwarded = Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor;
      const clientIp =
        rawForwarded?.split(',')[0]?.trim() ||
        (Array.isArray(req.headers['x-real-ip'])
          ? req.headers['x-real-ip'][0]
          : req.headers['x-real-ip']) ||
        req.socket.remoteAddress ||
        'unknown';

      const result = await dispatch({
        method: req.method ?? 'GET',
        url: req.url ?? '/',
        headers: req.headers,
        body: parsedBody,
        remoteKey: clientIp,
      });
      res.writeHead(result.statusCode, result.headers);
      res.end(result.payload === null ? undefined : JSON.stringify(result.payload));
    },
  };
}
