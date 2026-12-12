import {
  ALLOWLISTED_STABLECOIN_MINTS,
  NATIVE_SOL_ADDRESS,
  USDC_MINT,
  USDT_MINT,
  WRAPPED_SOL_MINT,
} from '@runway/engine';
import type {
  HistoricalPricePoint,
  HoldingInput,
  TransferRecord,
} from '@runway/engine';
import type { AppConfig } from './config.ts';
import { SolanaRpcClient } from './solana.ts';

interface CacheEntry<T> {
  value: T;
  fetchedAtMs: number;
  expiresAtMs: number;
}

export interface DataQualityMeta {
  observedAt: string;
  dataAgeMinutes: number;
  cached: boolean;
  source: 'coingecko_pro';
  stale: boolean;
  error: string | null;
}

export interface AttributionMeta {
  provider: 'CoinGecko';
  label: 'Data by CoinGecko';
  url: 'https://www.coingecko.com';
  observedAt: string;
}

export class CoinGeckoUpstreamError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export class CoinGeckoClient {
  private readonly config: AppConfig;
  private readonly fetchImpl: typeof fetch;
  private readonly solanaRpc: SolanaRpcClient;
  private readonly cache = new Map<string, CacheEntry<unknown>>();

  constructor(config: AppConfig, fetchImpl: typeof fetch = fetch) {
    this.config = config;
    this.fetchImpl = fetchImpl;
    this.solanaRpc = new SolanaRpcClient(config, fetchImpl);
  }

  private async requestJson<T>(
    path: string,
    ttlMs: number,
  ): Promise<{ data: T; cached: boolean; fetchedAtMs: number }> {
    const now = Date.now();
    const existing = this.cache.get(path) as CacheEntry<T> | undefined;
    if (existing && existing.expiresAtMs > now) {
      return { data: existing.value, cached: true, fetchedAtMs: existing.fetchedAtMs };
    }

    const base = this.config.coingeckoBaseUrl.replace(/\/$/, '');
    const headers: Record<string, string> = { accept: 'application/json' };
    if (this.config.coingeckoApiKey) {
      headers['x-cg-pro-api-key'] = this.config.coingeckoApiKey;
    }

    const json = await this.fetchValidatedJson<T>(`${base}${path}`, headers, path);
    if (this.cache.size > 200) {
      for (const [k, entry] of this.cache) {
        if (entry.expiresAtMs <= now) this.cache.delete(k);
      }
    }
    this.cache.set(path, {
      value: json,
      fetchedAtMs: now,
      expiresAtMs: now + ttlMs,
    });

    return { data: json, cached: false, fetchedAtMs: now };
  }

  private async fetchValidatedJson<T>(
    url: string,
    headers: Record<string, string>,
    label: string,
  ): Promise<T> {
    let res: Response;
    try {
      res = await this.fetchImpl(url, {
        headers,
        signal: AbortSignal.timeout(8000),
      });
    } catch (err) {
      if (err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
        throw new CoinGeckoUpstreamError(504, 'COINGECKO_TIMEOUT', `CoinGecko request timed out (${label}).`);
      }
      throw new CoinGeckoUpstreamError(502, 'COINGECKO_NETWORK_ERROR', `Unable to reach CoinGecko (${label}).`);
    }

    if (!res.ok) {
      if (res.status === 429) {
        throw new CoinGeckoUpstreamError(429, 'COINGECKO_RATE_LIMITED', 'CoinGecko API rate limit exceeded; retry shortly.');
      }
      if (res.status === 401 || res.status === 403) {
        throw new CoinGeckoUpstreamError(502, 'COINGECKO_AUTH_ERROR', `CoinGecko API rejected key (${res.status}).`);
      }
      throw new CoinGeckoUpstreamError(502, 'COINGECKO_HTTP_ERROR', `CoinGecko API error (${res.status}) on ${label}.`);
    }

    const rawText = await res.text();
    if (!rawText.trim()) {
      throw new CoinGeckoUpstreamError(502, 'COINGECKO_EMPTY_RESPONSE', `CoinGecko returned empty body on ${label}.`);
    }
    try {
      return JSON.parse(rawText) as T;
    } catch {
      throw new CoinGeckoUpstreamError(502, 'COINGECKO_INVALID_JSON', `CoinGecko returned invalid JSON on ${label}.`);
    }
  }

  /**
   * Extract balance entries from both CoinGecko's live Onchain Wallet Balances schema
   * (`data.attributes.balances[]`) and legacy JSON:API array responses (`data: [{ attributes }]`).
   */
  private extractBalanceRows(data: unknown): Array<Record<string, unknown>> {
    if (!data || typeof data !== 'object') return [];
    const payload = (data as { data?: unknown }).data;
    if (Array.isArray(payload)) {
      return payload.map((entry) => {
        if (entry && typeof entry === 'object' && 'attributes' in entry && entry.attributes && typeof entry.attributes === 'object') {
          return entry.attributes as Record<string, unknown>;
        }
        return (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
      });
    }
    if (payload && typeof payload === 'object') {
      const attrs = (payload as { attributes?: { balances?: unknown } }).attributes;
      if (attrs && Array.isArray(attrs.balances)) {
        return attrs.balances.filter((b): b is Record<string, unknown> => Boolean(b && typeof b === 'object'));
      }
    }
    return [];
  }

  async getWalletHoldings(address: string): Promise<{
    holdings: HoldingInput[];
    dataQuality: DataQualityMeta;
    attribution: AttributionMeta;
  }> {
    const path = `/onchain/wallets/${encodeURIComponent(address)}/balances?networks=solana`;

    if (this.config.coingeckoApiKey) {
      const { data, cached, fetchedAtMs } = await this.requestJson<unknown>(path, 45_000);

      const observedAt = new Date(fetchedAtMs).toISOString();
      const dataAgeMinutes = Math.max(0, Math.round((Date.now() - fetchedAtMs) / 60_000));
      const rows = this.extractBalanceRows(data);

      const holdings: HoldingInput[] = rows.map((attrs) => {
        const rawMint = String(attrs['address'] ?? attrs['token_address'] ?? '');
        const mint =
          rawMint === NATIVE_SOL_ADDRESS ||
          String(attrs['token_type'] ?? '').toLowerCase() === 'native'
            ? WRAPPED_SOL_MINT
            : rawMint;
        const symbol = String(attrs['symbol'] ?? (mint === WRAPPED_SOL_MINT ? 'SOL' : 'UNKNOWN'));
        const name = attrs['name'] ? String(attrs['name']) : undefined;
        const rawLogo = attrs['image_url'] ?? attrs['logo_url'] ?? attrs['image'];
        const logoUrl = typeof rawLogo === 'string' && rawLogo.startsWith('http') ? rawLogo : undefined;
        const amount = Number(attrs['balance'] ?? attrs['amount'] ?? 0);
        const rawPrice = attrs['price_usd'];
        const rawValue = attrs['value_usd'];
        const parsedPrice =
          rawPrice === null || rawPrice === undefined || rawPrice === '' || rawValue === null
            ? null
            : Number(rawPrice);
        const rawReserve = attrs['total_reserve_in_usd'];
        const poolLiquidityUsd =
          rawReserve !== null && rawReserve !== undefined && rawReserve !== '' && Number.isFinite(Number(rawReserve))
            ? Number(rawReserve)
            : undefined;
        const isStablecoin = ALLOWLISTED_STABLECOIN_MINTS.has(mint);

        return {
          mint,
          symbol,
          ...(name ? { name } : {}),
          ...(logoUrl ? { logoUrl } : {}),
          ...(poolLiquidityUsd !== undefined ? { poolLiquidityUsd } : {}),
          amount: Number.isFinite(amount) ? amount : 0,
          priceUsd: parsedPrice !== null && Number.isFinite(parsedPrice) ? parsedPrice : null,
          isStablecoin,
          observedAt,
        };
      });

      return {
        holdings,
        dataQuality: {
          observedAt,
          dataAgeMinutes,
          cached,
          source: 'coingecko_pro',
          stale: false,
          error: null,
        },
        attribution: {
          provider: 'CoinGecko',
          label: 'Data by CoinGecko',
          url: 'https://www.coingecko.com',
          observedAt,
        },
      };
    }

    return this.fallbackHoldingsFromRpc(
      address,
      'COINGECKO_API_KEY not configured in .env; using Solana RPC balances + public CoinGecko spot prices where available.',
    );
  }

  private async fallbackHoldingsFromRpc(
    address: string,
    reason: string,
  ): Promise<{
    holdings: HoldingInput[];
    dataQuality: DataQualityMeta;
    attribution: AttributionMeta;
  }> {
    const observedAt = new Date().toISOString();
    let holdings: HoldingInput[] = [];

    try {
      holdings = await this.solanaRpc.getBalances(address);
    } catch {
      return {
        holdings: [],
        dataQuality: {
          observedAt,
          dataAgeMinutes: 0,
          cached: false,
          source: 'coingecko_pro',
          stale: true,
          error: `${reason} (and Solana RPC fallback failed)`,
        },
        attribution: {
          provider: 'CoinGecko',
          label: 'Data by CoinGecko',
          url: 'https://www.coingecko.com',
          observedAt,
        },
      };
    }

    // Best-effort keyless CoinGecko spot prices for SOL, USDC, USDT (cached 30s)
    try {
      const spotCacheKey = '__public_spot_prices__';
      const nowMs = Date.now();
      const cachedSpot = this.cache.get(spotCacheKey) as
        | CacheEntry<{
            solana?: { usd?: number };
            'usd-coin'?: { usd?: number };
            tether?: { usd?: number };
          }>
        | undefined;
      let prices = cachedSpot && cachedSpot.expiresAtMs > nowMs ? cachedSpot.value : null;

      if (!prices) {
        const priceRes = await this.fetchImpl(
          'https://api.coingecko.com/api/v3/simple/price?ids=solana,usd-coin,tether&vs_currencies=usd',
          { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(8000) },
        );
        if (priceRes.ok) {
          prices = (await priceRes.json()) as {
            solana?: { usd?: number };
            'usd-coin'?: { usd?: number };
            tether?: { usd?: number };
          };
          this.cache.set(spotCacheKey, {
            value: prices,
            fetchedAtMs: nowMs,
            expiresAtMs: nowMs + 30_000,
          });
        }
      }

      if (prices) {
        holdings = holdings.map((h) => {
          if (h.mint === WRAPPED_SOL_MINT && prices.solana?.usd !== undefined) {
            return { ...h, priceUsd: prices.solana.usd, observedAt };
          }
          if (h.mint === USDC_MINT && prices['usd-coin']?.usd !== undefined) {
            return { ...h, priceUsd: prices['usd-coin'].usd, observedAt };
          }
          if (h.mint === USDT_MINT && prices.tether?.usd !== undefined) {
            return { ...h, priceUsd: prices.tether.usd, observedAt };
          }
          return h;
        });
      }
    } catch {
      // Leave unpriced tokens as priceUsd: null per §6.1
    }

    return {
      holdings,
      dataQuality: {
        observedAt,
        dataAgeMinutes: 0,
        cached: false,
        source: 'coingecko_pro',
        stale: true,
        error: reason,
      },
      attribution: {
        provider: 'CoinGecko',
        label: 'Data by CoinGecko',
        url: 'https://www.coingecko.com',
        observedAt,
      },
    };
  }

  async getWalletTransfers(address: string): Promise<{
    transfers: TransferRecord[];
    observedAt: string;
    warning?: string;
  }> {
    if (!this.config.coingeckoApiKey) {
      return {
        transfers: [],
        observedAt: new Date().toISOString(),
        warning: 'COINGECKO_API_KEY not configured in .env; auto-detection requires CoinGecko Analyst API access.',
      };
    }
    const path = `/onchain/networks/solana/wallets/${encodeURIComponent(address)}/transfers`;
    const { data, fetchedAtMs } = await this.requestJson<{
      data?: Array<{ id?: string; attributes?: Record<string, unknown> }>;
    }>(path, 60_000);

    const rows = Array.isArray(data.data) ? data.data : [];
    const normalizedAddr = address.trim();

    const transfers: TransferRecord[] = rows.map((entry, idx) => {
      const attrs = entry.attributes ?? {};
      const fromAddr = String(attrs['from_address'] ?? '');
      const toAddr = String(attrs['to_address'] ?? '');
      const rawDir = String(attrs['direction'] ?? '').toLowerCase();
      const isOutgoing =
        rawDir === 'out' || rawDir === 'send'
          ? true
          : rawDir === 'in' || rawDir === 'receive'
            ? false
            : fromAddr === normalizedAddr || (toAddr !== normalizedAddr && fromAddr !== '');
      const direction: 'OUT' | 'IN' = isOutgoing ? 'OUT' : 'IN';
      const counterparty = direction === 'OUT' ? toAddr : fromAddr;
      const rawMint = String(attrs['token_address'] ?? '');
      const mint = rawMint === NATIVE_SOL_ADDRESS ? WRAPPED_SOL_MINT : rawMint;
      const amount = Math.abs(Number(attrs['token_amount'] ?? attrs['amount'] ?? 0));
      const rawUsd = attrs['volume_usd'] ?? attrs['value_usd'];
      const usdValue =
        rawUsd === null || rawUsd === undefined || rawUsd === '' ? null : Math.abs(Number(rawUsd));

      return {
        signature: String(attrs['tx_hash'] ?? entry.id ?? `tx-${idx}`),
        timestamp: String(attrs['block_timestamp'] ?? new Date(fetchedAtMs).toISOString()),
        direction,
        counterparty,
        mint,
        symbol: String(attrs['token_symbol'] ?? attrs['symbol'] ?? (mint === WRAPPED_SOL_MINT ? 'SOL' : 'TOKEN')),
        amount: Number.isFinite(amount) ? amount : 0,
        usdValue: usdValue !== null && Number.isFinite(usdValue) ? usdValue : null,
      };
    });

    return {
      transfers,
      observedAt: new Date(fetchedAtMs).toISOString(),
    };
  }

  async getHistoricalPrices(coinId = 'solana', days = 365): Promise<{
    prices: HistoricalPricePoint[];
    observedAt: string;
  }> {
    let rawPrices: Array<[number, number]> = [];
    let fetchedAtMs = Date.now();

    if (this.config.coingeckoApiKey) {
      const toSec = Math.floor(Date.now() / 1000);
      const fromSec = toSec - days * 86_400;
      const path = `/coins/${encodeURIComponent(coinId)}/market_chart/range?vs_currency=usd&from=${fromSec}&to=${toSec}`;
      const res = await this.requestJson<{
        prices?: Array<[number, number]>;
      }>(path, 15 * 60_000);
      rawPrices = res.data.prices ?? [];
      fetchedAtMs = res.fetchedAtMs;
    } else {
      const json = await this.fetchValidatedJson<{ prices?: Array<[number, number]> }>(
        `https://api.coingecko.com/api/v3/coins/${encodeURIComponent(coinId)}/market_chart?vs_currency=usd&days=${days}`,
        { accept: 'application/json' },
        `/coins/${coinId}/market_chart`,
      );
      rawPrices = json.prices ?? [];
    }

    const byDate = new Map<string, number>();
    for (const pair of rawPrices) {
      const [tsMs, price] = pair;
      if (typeof tsMs === 'number' && typeof price === 'number' && Number.isFinite(price)) {
        const day = new Date(tsMs).toISOString().slice(0, 10);
        byDate.set(day, price);
      }
    }

    const prices: HistoricalPricePoint[] = [...byDate.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, priceUsd]) => ({ date, priceUsd }));

    if (prices.length === 0) {
      throw new CoinGeckoUpstreamError(
        502,
        'COINGECKO_EMPTY_HISTORY',
        'CoinGecko returned no historical price points.',
      );
    }

    return {
      prices,
      observedAt: new Date(fetchedAtMs).toISOString(),
    };
  }
}
