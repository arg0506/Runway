import { USDC_MINT, WRAPPED_SOL_MINT } from '@runway/engine';
import type { AppConfig } from './config.ts';

export interface JupiterQuoteResponse {
  inputMint: string;
  outputMint: string;
  inAmount: string;
  outAmount: string;
  otherAmountThreshold: string;
  priceImpactPct: string;
  slippageBps: number;
}

export class JupiterClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(config: AppConfig, fetchImpl: typeof fetch = fetch) {
    this.baseUrl = config.swapApiBaseUrl.replace(/\/$/, '');
    this.fetchImpl = fetchImpl;
  }

  async getSwapQuote(input: {
    solAmount: number;
    slippageBps: number;
    inputMint?: string;
    outputMint?: string;
  }): Promise<JupiterQuoteResponse> {
    const inputMint = input.inputMint ?? WRAPPED_SOL_MINT;
    const outputMint = input.outputMint ?? USDC_MINT;
    const lamports = Math.max(1, Math.round(input.solAmount * 1_000_000_000));

    const qs = new URLSearchParams({
      inputMint,
      outputMint,
      amount: String(lamports),
      slippageBps: String(input.slippageBps),
    });

    const res = await this.fetchImpl(`${this.baseUrl}/quote?${qs.toString()}`);
    if (!res.ok) {
      throw new Error(`Jupiter quote error (${res.status})`);
    }
    return (await res.json()) as JupiterQuoteResponse;
  }

  async buildSwapTransaction(input: {
    userPublicKey: string;
    quoteResponse: JupiterQuoteResponse;
  }): Promise<string> {
    const res = await this.fetchImpl(`${this.baseUrl}/swap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        quoteResponse: input.quoteResponse,
        userPublicKey: input.userPublicKey,
        wrapAndUnwrapSol: true,
      }),
    });
    if (!res.ok) {
      throw new Error(`Jupiter swap build error (${res.status})`);
    }
    const json = (await res.json()) as { swapTransaction?: string };
    if (!json.swapTransaction) {
      throw new Error('Jupiter swap build missing swapTransaction');
    }
    return json.swapTransaction;
  }
}
