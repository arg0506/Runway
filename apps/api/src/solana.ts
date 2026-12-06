import {
  ALLOWLISTED_STABLECOIN_MINTS,
  USDC_MINT,
  USDT_MINT,
  WRAPPED_SOL_MINT,
} from '@runway/engine';
import type { HoldingInput } from '@runway/engine';
import type { AppConfig } from './config.ts';

const SPL_TOKEN_PROGRAM_ID = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';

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

      const symbol =
        mint === USDC_MINT ? 'USDC' : mint === USDT_MINT ? 'USDT' : `${mint.slice(0, 4)}…`;

      holdings.push({
        mint,
        symbol,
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
