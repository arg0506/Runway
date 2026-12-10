import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createApp } from '../apps/api/src/app.ts';
import { encodeBase58 } from '../apps/api/src/crypto.ts';
import { USDC_MINT, WRAPPED_SOL_MINT } from '../packages/engine/src/constants.ts';

function makeKeypair() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const rawPub = publicKey.export({ format: 'der', type: 'spki' }).subarray(12);
  return {
    address: encodeBase58(rawPub),
    sign(msg) {
      return encodeBase58(crypto.sign(null, Buffer.from(msg, 'utf8'), privateKey));
    },
  };
}

const config = {
  port: 0,
  databaseUrl: ':memory:',
  jwtSecret: 'e2e-test-secret-minimum-32-characters-long',
  siwsDomain: 'localhost:5173',
  allowedOrigins: ['http://localhost:5173'],
  coingeckoApiKey: 'e2e-cg-key',
  coingeckoBaseUrl: 'https://pro-api.coingecko.com/api/v3',
  solanaRpcUrl: 'https://api.mainnet-beta.solana.com',
  swapApiBaseUrl: 'https://lite-api.jup.ag/swap/v1',
  vapidPublicKey: 'e2e-vapid-pub',
  vapidPrivateKey: 'e2e-vapid-priv',
  vapidSubject: 'mailto:e2e@example.com',
  alertIntervalSeconds: 300,
};

const wallet = makeKeypair();
const now = Date.now();
const daysAgo = (d) => new Date(now - d * 86_400_000).toISOString();

const mockFetch = async (input, init) => {
  const url = String(input);
  if (url.includes('/balances')) {
    return new Response(
      JSON.stringify({
        data: [
          { attributes: { token_address: USDC_MINT, symbol: 'USDC', amount: '8000', price_usd: '1.0' } },
          { attributes: { token_address: '11111111111111111111111111111111', symbol: 'SOL', amount: '100', price_usd: '150' } },
        ],
      }),
      { status: 200 },
    );
  }
  if (url.includes('/transfers')) {
    return new Response(
      JSON.stringify({
        data: [
          { id: 't1', attributes: { block_timestamp: daysAgo(90), tx_hash: 't1', from_address: wallet.address, to_address: 'Payroll111111111111111111111111111111111111', token_address: USDC_MINT, token_symbol: 'USDC', token_amount: '5000', volume_usd: '5000' } },
          { id: 't2', attributes: { block_timestamp: daysAgo(60), tx_hash: 't2', from_address: wallet.address, to_address: 'Payroll111111111111111111111111111111111111', token_address: USDC_MINT, token_symbol: 'USDC', token_amount: '5000', volume_usd: '5000' } },
          { id: 't3', attributes: { block_timestamp: daysAgo(30), tx_hash: 't3', from_address: wallet.address, to_address: 'Payroll111111111111111111111111111111111111', token_address: USDC_MINT, token_symbol: 'USDC', token_amount: '5000', volume_usd: '5000' } },
        ],
      }),
      { status: 200 },
    );
  }
  if (url.includes('/market_chart/range')) {
    return new Response(
      JSON.stringify({
        prices: Array.from({ length: 35 }, (_, i) => [now - (35 - i) * 86_400_000, i === 20 ? 100 : 150]),
      }),
      { status: 200 },
    );
  }
  if (url.includes('/quote')) {
    return new Response(
      JSON.stringify({
        inputMint: WRAPPED_SOL_MINT,
        outputMint: USDC_MINT,
        inAmount: '61666666667',
        outAmount: '9250000000',
        otherAmountThreshold: '9203750000',
        priceImpactPct: '0.001',
        slippageBps: 50,
      }),
      { status: 200 },
    );
  }
  if (url.includes('/swap')) {
    return new Response(
      JSON.stringify({ swapTransaction: Buffer.from('e2e-tx').toString('base64') }),
      { status: 200 },
    );
  }
  if (url === config.solanaRpcUrl) {
    const body = JSON.parse(String(init?.body ?? '{}'));
    if (body.method === 'simulateTransaction') {
      return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: { value: { err: null, unitsConsumed: 35000 } } }), { status: 200 });
    }
    if (body.method === 'getSignatureStatuses') {
      return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: { value: [{ confirmationStatus: 'confirmed', err: null }] } }), { status: 200 });
    }
  }
  return new Response('{}', { status: 404 });
};

const app = createApp(config, { fetchImpl: mockFetch });
const server = http.createServer((req, res) => void app.handleNodeRequest(req, res));

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const addr = server.address();
const baseUrl = `http://127.0.0.1:${addr.port}`;

try {
  // 1. Verify built web assets exist (Next.js export mode)
  const distDir = path.join(process.cwd(), 'apps/web/dist');
  const hasExport = fs.existsSync(distDir) && fs.readdirSync(distDir).length > 0;
  const hasNext = fs.existsSync(path.join(process.cwd(), '.next'));
  assert.ok(hasExport || hasNext, 'Missing built web artifacts (dist or .next)');

  // 2. Real HTTP E2E flow
  const health = await fetch(`${baseUrl}/health`).then((r) => r.json());
  assert.equal(health.ok, true);

  const sample = await fetch(`${baseUrl}/api/v1/sample`).then((r) => r.json());
  assert.equal(sample.snapshot.valuation.totalUsd, 23000);

  const nonceData = await fetch(`${baseUrl}/api/v1/auth/nonce`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ address: wallet.address }),
  }).then((r) => r.json());

  const verify = await fetch(`${baseUrl}/api/v1/auth/verify`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      address: wallet.address,
      message: nonceData.message,
      signature: wallet.sign(nonceData.message),
    }),
  }).then((r) => r.json());
  assert.equal(verify.mode, 'owner');

  const headers = {
    'content-type': 'application/json',
    authorization: `Bearer ${verify.session_token}`,
  };

  const detected = await fetch(`${baseUrl}/api/v1/detect/refresh`, { method: 'POST', headers, body: '{}' }).then((r) => r.json());
  assert.equal(detected.obligations.length, 1);

  await fetch(`${baseUrl}/api/v1/obligations/${detected.obligations[0].id}/confirm`, {
    method: 'POST',
    headers,
    body: '{}',
  });

  const runway = await fetch(`${baseUrl}/api/v1/treasury/runway`, { headers }).then((r) => r.json());
  assert.ok(runway.runway.stableDays > 0);

  const stress = await fetch(`${baseUrl}/api/v1/treasury/stress-test`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ sol_drawdown_pct: 30, apply_to_all_volatile: false, revenue_reduction_pct: 0, revenue_months: 1, expense_increase_pct: 0 }),
  }).then((r) => r.json());
  assert.equal(stress.valuation.totalUsd, 18500);

  const replay = await fetch(`${baseUrl}/api/v1/treasury/stress/replay`, { headers }).then((r) => r.json());
  assert.ok(replay.windows.d30.worstDrawdownPct > 30);

  const quote = await fetch(`${baseUrl}/api/v1/actions/swap/quote`, { method: 'POST', headers, body: '{}' }).then((r) => r.json());
  const built = await fetch(`${baseUrl}/api/v1/actions/swap/build`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ quote_id: quote.quote_id }),
  }).then((r) => r.json());
  assert.equal(built.simulation_ok, true);

  const report = await fetch(`${baseUrl}/api/v1/actions/${built.action_id}/report`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ signature: '5E2EConfirmedSig111111111111111111111111111111' }),
  }).then((r) => r.json());
  assert.equal(report.status, 'CONFIRMED');

  const del = await fetch(`${baseUrl}/api/v1/account`, { method: 'DELETE', headers }).then((r) => r.json());
  assert.equal(del.deleted, true);

  console.log('Live HTTP E2E verification PASSED (all 11 stages + built web PWA artifacts)');
} finally {
  server.close();
}
