import {
  ALLOWLISTED_STABLECOIN_MINTS,
  USDC_MINT,
  USDT_MINT,
  WRAPPED_SOL_MINT,
} from '@runway/engine';
import type { HoldingInput } from '@runway/engine';
import type { AppConfig } from './config.ts';

const SPL_TOKEN_PROGRAM_ID = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';

const KNOWN_SOLANA_MINTS: Record<string, { symbol: string; name: string }> = {
  [USDC_MINT]: { symbol: 'USDC', name: 'USD Coin' },
  [USDT_MINT]: { symbol: 'USDT', name: 'Tether USD' },
  '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo': { symbol: 'PYUSD', name: 'PayPal USD' },
  HzwqbKZw8HxMN6bF2yFZNrht3c2iXXzpKcFu7uBEDKtr: { symbol: 'EURC', name: 'Euro Coin' },
  A1KLoBrKBde8Ty9qtNQUtq3C2ortoC3u7twggz7sEto6: { symbol: 'USDY', name: 'Ondo US Dollar Yield' },
  USDSwr9ApdHk5bvJKMjzff41FfuX8bSxdKcR81vTwcA: { symbol: 'USDS', name: 'Sky Dollar' },
  '2u1tszSeqZ3qBWF3uNGPFc8TzMk2tdiwknnRMWGWjGWH': { symbol: 'USDG', name: 'Global Dollar' },
  mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So: { symbol: 'mSOL', name: 'Marinade Staked SOL' },
  J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn: { symbol: 'JitoSOL', name: 'Jito Staked SOL' },
  bSo13r4TkiE4KumL71LsHTPpL2euBYLFx6h9HP3piy1: { symbol: 'bSOL', name: 'BlazeStake Staked SOL' },
  JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN: { symbol: 'JUP', name: 'Jupiter' },
  '27G8MtK7VtTcCHkpASjSDdkWWYfoqT6ggEuKidVJidD4': { symbol: 'JLP', name: 'Jupiter Perps LP' },
  DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263: { symbol: 'BONK', name: 'Bonk' },
  '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R': { symbol: 'RAY', name: 'Raydium' },
  orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE: { symbol: 'ORCA', name: 'Orca' },
  HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3: { symbol: 'PYTH', name: 'Pyth Network' },
  EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm: { symbol: 'WIF', name: 'dogwifhat' },
  rndrizKT3MK1iimdxRdWabcF7Zg7AR5T4nud4EkHBof: { symbol: 'RENDER', name: 'Render Token' },
  hntyVP6YFm1Hg25TN9WGLqM12b8TQmcknKrdu1oxWux: { symbol: 'HNT', name: 'Helium' },
  '3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh': { symbol: 'WBTC', name: 'Wrapped Bitcoin' },
  '7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs': { symbol: 'WETH', name: 'Wrapped Ether' },
};

export interface SimulationResult {
  ok: boolean;
  err: unknown;
  unitsConsumed: number | null;
}

export interface SignatureConfirmation {
  found: boolean;
  confirmed: boolean;
  err: unknown;
  confirmationStatus: string | null;
}

export class SolanaRpcClient {
  private readonly rpcUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(config: AppConfig, fetchImpl: typeof fetch = fetch) {
    this.rpcUrl = config.solanaRpcUrl;
    this.fetchImpl = fetchImpl;
  }

  private async rpcCall<T>(method: string, params: unknown[]): Promise<T> {
    const res = await this.fetchImpl(this.rpcUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    });
    if (!res.ok) {
      throw new Error(`Solana RPC error (${res.status}) on ${method}`);
    }
    const json = (await res.json()) as { result?: T; error?: { message?: string } };
    if (json.error) {
      throw new Error(json.error.message ?? `Solana RPC error on ${method}`);
    }
    return json.result as T;
  }

  async getBalances(address: string): Promise<HoldingInput[]> {
    const [lamportsRes, splRes] = await Promise.all([
      this.rpcCall<{ value?: number }>('getBalance', [address]),
      this.rpcCall<{
        value?: Array<{
          account?: {
            data?: {
              parsed?: {
                info?: {
                  mint?: string;
                  tokenAmount?: { uiAmount?: number | null };
                };
              };
            };
          };
        }>;
      }>('getTokenAccountsByOwner', [
        address,
        { programId: SPL_TOKEN_PROGRAM_ID },
        { encoding: 'jsonParsed' },
      ]),
    ]);

    const holdings: HoldingInput[] = [];
    const solAmount = Number(lamportsRes?.value ?? 0) / 1_000_000_000;
    if (solAmount > 0) {
      holdings.push({
        mint: WRAPPED_SOL_MINT,
        symbol: 'SOL',
        name: 'Solana',
        amount: solAmount,
        priceUsd: null,
        isStablecoin: false,
      });
    }

    for (const acc of splRes?.value ?? []) {
      const info = acc?.account?.data?.parsed?.info;
      const mint = info?.mint ?? '';
      const uiAmount = Number(info?.tokenAmount?.uiAmount ?? 0);
      if (!mint || !Number.isFinite(uiAmount) || uiAmount <= 0) continue;

      const meta = KNOWN_SOLANA_MINTS[mint];
      const symbol = meta?.symbol ?? `${mint.slice(0, 4)}…`;

      holdings.push({
        mint,
        symbol,
        ...(meta ? { name: meta.name } : {}),
        amount: uiAmount,
        priceUsd: null,
        isStablecoin: ALLOWLISTED_STABLECOIN_MINTS.has(mint),
      });
    }

    return holdings;
  }

  async simulateTransaction(txBase64: string): Promise<SimulationResult> {
    const result = await this.rpcCall<{
      value?: { err?: unknown; unitsConsumed?: number };
    }>('simulateTransaction', [txBase64, { encoding: 'base64', sigVerify: false }]);
    const val = result?.value;
    return {
      ok: Boolean(val && val.err === null),
      err: val?.err ?? null,
      unitsConsumed: val?.unitsConsumed ?? null,
    };
  }

  async getSignatureStatus(signature: string): Promise<SignatureConfirmation> {
    const result = await this.rpcCall<{
      value?: Array<{ confirmationStatus?: string; err?: unknown } | null>;
    }>('getSignatureStatuses', [[signature], { searchTransactionHistory: true }]);

    const status = result?.value?.[0];
    if (!status) {
      return { found: false, confirmed: false, err: null, confirmationStatus: null };
    }
    const confirmed =
      status.err === null &&
      (status.confirmationStatus === 'confirmed' || status.confirmationStatus === 'finalized');

    return {
      found: true,
      confirmed,
      err: status.err ?? null,
      confirmationStatus: status.confirmationStatus ?? null,
    };
  }
}
