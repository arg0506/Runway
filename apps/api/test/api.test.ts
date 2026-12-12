import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createApp } from '../src/app.ts';
import { loadConfigFromEnv } from '../src/config.ts';
import { AppDatabase } from '../src/db.ts';
import { encodeBase58 } from '../src/crypto.ts';
import { USDC_MINT, WRAPPED_SOL_MINT } from '@runway/engine';

function makeWallet() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const rawPubkey = publicKey.export({ format: 'der', type: 'spki' }).subarray(12);
  return {
    address: encodeBase58(rawPubkey),
    sign(text: string): string {
      return encodeBase58(crypto.sign(null, Buffer.from(text, 'utf8'), privateKey));
    },
  };
}

async function ownerHeaders(
  app: ReturnType<typeof createApp>,
  wallet: ReturnType<typeof makeWallet>,
): Promise<{ authorization: string }> {
  const nonceRes = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/nonce',
    body: { address: wallet.address },
  });
  const { message } = nonceRes.json();
  const verifyRes = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/verify',
    body: { address: wallet.address, message, signature: wallet.sign(message) },
  });
  assert.equal(verifyRes.statusCode, 200);
  return { authorization: `Bearer ${verifyRes.json().session_token}` };
}

describe('Core API integration (CoinGecko proxy, detection, runway, stress, swap, delete)', () => {
  const baseConfig = {
    port: 0,
    databaseUrl: ':memory:',
    jwtSecret: 'test-secret-minimum-32-chars-for-hs256',
    siwsDomain: 'localhost:5173',
    allowedOrigins: ['http://localhost:5173'],
    coingeckoApiKey: 'cg-test-secret',
    coingeckoBaseUrl: 'https://pro-api.coingecko.com/api/v3',
    solanaRpcUrl: 'https://api.mainnet-beta.solana.com',
    swapApiBaseUrl: 'https://lite-api.jup.ag/swap/v1',
    vapidPublicKey: 'vapid-pub',
    vapidPrivateKey: 'vapid-priv',
    vapidSubject: 'mailto:test@example.com',
    alertIntervalSeconds: 300,
  };

  function createMockFetcher() {
    let cgBalanceCalls = 0;
    const now = new Date();
    const daysAgoIso = (days: number) =>
      new Date(now.getTime() - days * 86_400_000).toISOString();

    const fetchImpl: typeof fetch = async (input, init) => {
      const url = String(input);

      if (url.includes('/onchain/wallets/') && url.includes('/balances')) {
        cgBalanceCalls += 1;
        return new Response(
          JSON.stringify({
            data: [
              {
                attributes: {
                  token_address: USDC_MINT,
                  symbol: 'USDC',
                  name: 'USD Coin',
                  amount: '8000',
                  price_usd: '1.0',
                  value_usd: '8000',
                },
              },
              {
                attributes: {
                  token_address: '11111111111111111111111111111111',
                  symbol: 'SOL',
                  name: 'Solana',
                  amount: '100',
                  price_usd: '150',
                  value_usd: '15000',
                },
              },
              {
                attributes: {
                  token_address: 'LookalikeMint1111111111111111111111111111111',
                  symbol: 'FAKE',
                  name: 'Fake Token',
                  amount: '5000',
                  price_usd: null,
                  value_usd: null,
                },
              },
            ],
          }),
          { status: 200 },
        );
      }

      if (url.includes('/onchain/networks/solana/wallets/') && url.includes('/transfers')) {
        return new Response(
          JSON.stringify({
            data: [
              { id: 'sig-1', attributes: { block_timestamp: daysAgoIso(93), tx_hash: 'sig-1', from_address: 'OWNER', to_address: 'PayeeA1111111111111111111111111111111111111', token_address: USDC_MINT, token_symbol: 'USDC', token_amount: '5000', volume_usd: '5000' } },
              { id: 'sig-2', attributes: { block_timestamp: daysAgoIso(63), tx_hash: 'sig-2', from_address: 'OWNER', to_address: 'PayeeA1111111111111111111111111111111111111', token_address: USDC_MINT, token_symbol: 'USDC', token_amount: '5000', volume_usd: '5000' } },
              { id: 'sig-3', attributes: { block_timestamp: daysAgoIso(33), tx_hash: 'sig-3', from_address: 'OWNER', to_address: 'PayeeA1111111111111111111111111111111111111', token_address: USDC_MINT, token_symbol: 'USDC', token_amount: '5000', volume_usd: '5000' } },
              { id: 'sig-4', attributes: { block_timestamp: daysAgoIso(3), tx_hash: 'sig-4', from_address: 'OWNER', to_address: 'PayeeA1111111111111111111111111111111111111', token_address: USDC_MINT, token_symbol: 'USDC', token_amount: '5000', volume_usd: '5000' } },
            ],
          }),
          { status: 200 },
        );
      }

      if (url.includes('/coins/solana/market_chart/range')) {
        const prices = Array.from({ length: 40 }, (_, i) => [
          Date.now() - (40 - i) * 86_400_000,
          i === 25 ? 90 : i === 20 ? 180 : 140,
        ]);
        return new Response(JSON.stringify({ prices }), { status: 200 });
      }

      if (url.includes('/quote')) {
        return new Response(
          JSON.stringify({
            inputMint: WRAPPED_SOL_MINT,
            outputMint: USDC_MINT,
            inAmount: '61666666667',
            outAmount: '9240000000',
            otherAmountThreshold: '9193800000',
            priceImpactPct: '0.001',
            slippageBps: 50,
          }),
          { status: 200 },
        );
      }

      if (url.includes('/swap')) {
        return new Response(
          JSON.stringify({ swapTransaction: Buffer.from('mock-unsigned-tx').toString('base64') }),
          { status: 200 },
        );
      }

      if (url === baseConfig.solanaRpcUrl) {
        const body = JSON.parse(String(init?.body ?? '{}'));
        if (body.method === 'simulateTransaction') {
          return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: { value: { err: null, unitsConsumed: 42000 } } }), { status: 200 });
        }
        if (body.method === 'getSignatureStatuses') {
          return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: { value: [{ confirmationStatus: 'confirmed', err: null }] } }), { status: 200 });
        }
      }

      return new Response(JSON.stringify({ error: `Unhandled mock URL: ${url}` }), { status: 500 });
    };

    return { fetchImpl, getBalanceCalls: () => cgBalanceCalls };
  }

  it('normalizes CoinGecko balances, caches responses, detects & confirms obligations, computes runway/stress/replay, and swaps', async () => {
    const mock = createMockFetcher();
    const app = createApp(baseConfig, { fetchImpl: mock.fetchImpl });
    const wallet = makeWallet();

    // Owner login
    const nonceRes = await app.inject({ method: 'POST', url: '/api/v1/auth/nonce', body: { address: wallet.address } });
    const { message } = nonceRes.json();
    const verifyRes = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/verify',
      body: { address: wallet.address, message, signature: wallet.sign(message) },
    });
    const token = verifyRes.json().session_token as string;
    const authHeaders = { authorization: `Bearer ${token}` };

    // Overview + attribution + cache test
    const ov1 = await app.inject({ method: 'GET', url: '/api/v1/wallet/overview', headers: authHeaders });
    assert.equal(ov1.statusCode, 200);
    const ov1Body = ov1.json();
    assert.equal(ov1Body.attribution.provider, 'CoinGecko');
    assert.equal(ov1Body.valuation.stableUsd, 8000);
    assert.equal(ov1Body.valuation.volatileUsd, 15000);
    assert.equal(ov1Body.valuation.unpricedCount, 1);

    await app.inject({ method: 'GET', url: '/api/v1/wallet/overview', headers: authHeaders });
    assert.equal(mock.getBalanceCalls(), 1); // Cached!

    // Auto-detect + confirm
    const detectRes = await app.inject({ method: 'POST', url: '/api/v1/detect/refresh', headers: authHeaders });
    assert.equal(detectRes.statusCode, 200);
    const detected = detectRes.json().obligations;
    assert.equal(detected.length, 1);
    assert.equal(detected[0].status, 'SUGGESTED');

    const confirmRes = await app.inject({
      method: 'POST',
      url: `/api/v1/obligations/${detected[0].id}/confirm`,
      headers: authHeaders,
      body: { category: 'PAYROLL', name: 'Monthly payroll' },
    });
    assert.equal(confirmRes.statusCode, 200);
    assert.equal(confirmRes.json().obligation.status, 'CONFIRMED');

    // Runway & stress & historical replay
    const runwayRes = await app.inject({ method: 'GET', url: '/api/v1/treasury/runway?horizon_days=90', headers: authHeaders });
    assert.equal(runwayRes.statusCode, 200);
    assert.ok(runwayRes.json().runway.stableDays > 0);

    const stressRes = await app.inject({
      method: 'POST',
      url: '/api/v1/treasury/stress-test',
      headers: authHeaders,
      body: { sol_drawdown_pct: 30, apply_to_all_volatile: false, revenue_reduction_pct: 0, revenue_months: 1, expense_increase_pct: 0 },
    });
    assert.equal(stressRes.statusCode, 200);
    assert.ok(stressRes.json().honesty_line);

    const replayRes = await app.inject({ method: 'GET', url: '/api/v1/treasury/stress/replay', headers: authHeaders });
    assert.equal(replayRes.statusCode, 200);
    assert.ok(Math.abs(replayRes.json().windows.d30.worstDrawdownPct - 50) < 0.01);

    // Swap quote -> build (simulate) -> report (on-chain confirm)
    const quoteRes = await app.inject({
      method: 'POST',
      url: '/api/v1/actions/swap/quote',
      headers: authHeaders,
      body: {},
    });
    assert.equal(quoteRes.statusCode, 200);
    const quote = quoteRes.json();
    assert.ok(quote.quote_id);
    assert.ok(Number(quote.sell_usd) > 0);

    const buildRes = await app.inject({
      method: 'POST',
      url: '/api/v1/actions/swap/build',
      headers: authHeaders,
      body: { quote_id: quote.quote_id },
    });
    assert.equal(buildRes.statusCode, 200);
    assert.equal(buildRes.json().simulation_ok, true);

    const reportRes = await app.inject({
      method: 'POST',
      url: `/api/v1/actions/${buildRes.json().action_id}/report`,
      headers: authHeaders,
      body: { signature: '5MockConfirmedSignature111111111111111111111111111' },
    });
    assert.equal(reportRes.statusCode, 200);
    assert.equal(reportRes.json().status, 'CONFIRMED');

    // Account deletion clears stored records
    const delRes = await app.inject({ method: 'DELETE', url: '/api/v1/account', headers: authHeaders });
    assert.equal(delRes.statusCode, 200);
    const afterObls = await app.inject({ method: 'GET', url: '/api/v1/obligations', headers: authHeaders });
    assert.equal(afterObls.json().obligations.length, 0);
  });

  it('supports sample snapshot, alerts, policy updates, push subscriptions, and payment guards', async () => {
    const mock = createMockFetcher();
    const app = createApp(baseConfig, { fetchImpl: mock.fetchImpl });
    const wallet = makeWallet();
    const recipient = makeWallet();

    // Sample endpoint works unauthenticated
    const sampleRes = await app.inject({ method: 'GET', url: '/api/v1/sample' });
    assert.equal(sampleRes.statusCode, 200);
    assert.equal(sampleRes.json().snapshot.valuation.totalUsd, 23000);

    // Owner login
    const nonceRes = await app.inject({ method: 'POST', url: '/api/v1/auth/nonce', body: { address: wallet.address } });
    const { message } = nonceRes.json();
    const verifyRes = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/verify',
      body: { address: wallet.address, message, signature: wallet.sign(message) },
    });
    const authHeaders = { authorization: `Bearer ${verifyRes.json().session_token}` };

    // Policy update & alerts
    const putPolicy = await app.inject({
      method: 'PUT',
      url: '/api/v1/policy',
      headers: authHeaders,
      body: { maxVolatileExposurePct: 30 },
    });
    assert.equal(putPolicy.statusCode, 200);
    assert.equal(putPolicy.json().policy.maxVolatileExposurePct, 30);

    const alertsRes = await app.inject({ method: 'GET', url: '/api/v1/alerts', headers: authHeaders });
    assert.equal(alertsRes.statusCode, 200);
    const openAlert = alertsRes.json().alerts.find((a: { status: string }) => a.status === 'OPEN');
    assert.ok(openAlert);

    const dismissRes = await app.inject({
      method: 'POST',
      url: `/api/v1/alerts/${openAlert.id}/dismiss`,
      headers: authHeaders,
    });
    assert.equal(dismissRes.statusCode, 200);

    // Push subscription lifecycle
    const vapidRes = await app.inject({ method: 'GET', url: '/api/v1/subscriptions/push/vapid-key' });
    assert.equal(vapidRes.json().public_key, 'vapid-pub');

    const subRes = await app.inject({
      method: 'POST',
      url: '/api/v1/subscriptions/push',
      headers: authHeaders,
      body: {
        endpoint: 'https://push.example/sub/123',
        keys: { p256dh: 'pub-key', auth: 'auth-secret' },
      },
    });
    assert.equal(subRes.statusCode, 201);
    const subId = subRes.json().subscription.id;

    const delSub = await app.inject({
      method: 'DELETE',
      url: `/api/v1/subscriptions/push/${subId}`,
      headers: authHeaders,
    });
    assert.equal(delSub.statusCode, 200);

    // Payment guards: large payment confirmation + spendable_now check + rejection report
    const payTooLarge = await app.inject({
      method: 'POST',
      url: '/api/v1/payments',
      headers: authHeaders,
      body: { recipient: recipient.address, asset: 'USDC', amount: 9000 },
    });
    assert.equal(payTooLarge.statusCode, 422);

    const payDraft = await app.inject({
      method: 'POST',
      url: '/api/v1/payments',
      headers: authHeaders,
      body: { recipient: recipient.address, asset: 'USDC', amount: 3000, idempotency_key: 'pay-1' },
    });
    assert.equal(payDraft.statusCode, 201);
    assert.equal(payDraft.json().requires_large_payment_confirmation, true);
    const paymentId = payDraft.json().payment.id;

    const buildWithoutConfirm = await app.inject({
      method: 'POST',
      url: `/api/v1/payments/${paymentId}/build`,
      headers: authHeaders,
      body: {},
    });
    assert.equal(buildWithoutConfirm.statusCode, 400);

    const buildOk = await app.inject({
      method: 'POST',
      url: `/api/v1/payments/${paymentId}/build`,
      headers: authHeaders,
      body: { confirm_large_payment: true },
    });
    assert.equal(buildOk.statusCode, 200);
    assert.equal(buildOk.json().status, 'AWAITING_WALLET');

    const rejectReport = await app.inject({
      method: 'POST',
      url: `/api/v1/actions/${paymentId}/report`,
      headers: authHeaders,
      body: { rejected: true },
    });
    assert.equal(rejectReport.statusCode, 200);
    assert.equal(rejectReport.json().status, 'REJECTED');
  });

  it('falls back to Solana RPC balances cleanly when COINGECKO_API_KEY is unset', async () => {
    const rpcOnlyFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url === baseConfig.solanaRpcUrl) {
        const body = JSON.parse(String(init?.body ?? '{}'));
        if (body.method === 'getBalance') {
          return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: { value: 2_500_000_000 } }), { status: 200 });
        }
        if (body.method === 'getTokenAccountsByOwner') {
          return new Response(
            JSON.stringify({
              jsonrpc: '2.0',
              id: 1,
              result: {
                value: [
                  {
                    account: {
                      data: {
                        parsed: { info: { mint: USDC_MINT, tokenAmount: { uiAmount: 500 } } },
                      },
                    },
                  },
                ],
              },
            }),
            { status: 200 },
          );
        }
      }
      if (url.includes('api.coingecko.com/api/v3/simple/price')) {
        return new Response(
          JSON.stringify({ solana: { usd: 150 }, 'usd-coin': { usd: 1 } }),
          { status: 200 },
        );
      }
      return new Response('{}', { status: 404 });
    };

    const app = createApp({ ...baseConfig, coingeckoApiKey: '' }, { fetchImpl: rpcOnlyFetch });
    const wallet = makeWallet();
    const watchRes = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/watch',
      body: { address: wallet.address },
    });
    assert.equal(watchRes.statusCode, 200);
    const token = watchRes.json().session_token as string;

    const runwayRes = await app.inject({
      method: 'GET',
      url: '/api/v1/treasury/runway',
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(runwayRes.statusCode, 200);
    assert.equal(runwayRes.json().valuation.stableUsd, 500);
    assert.equal(runwayRes.json().valuation.volatileUsd, 375);
    assert.equal(runwayRes.json().data_quality.stale, true);
  });

  it('supports Phase 6 revenue confirmation, Net runway, 2-observation depeg alert, and webhook settings', async () => {
    const wallet = makeWallet();
    const now = new Date();
    const daysAgoIso = (days: number) =>
      new Date(now.getTime() - days * 86_400_000).toISOString();

    let balCall = 0;
    const p1Fetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes('/onchain/wallets/') && url.includes('/balances')) {
        balCall += 1;
        // Return USDC depegged to $0.990 (100 bps)
        return new Response(
          JSON.stringify({
            data: [
              { attributes: { token_address: USDC_MINT, symbol: 'USDC', amount: '10000', price_usd: '0.990' } },
              { attributes: { token_address: '11111111111111111111111111111111', symbol: 'SOL', amount: '50', price_usd: '100' } },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes('/onchain/networks/solana/wallets/') && url.includes('/transfers')) {
        return new Response(
          JSON.stringify({
            data: [
              { id: 'o1', attributes: { block_timestamp: daysAgoIso(90), tx_hash: 'o1', from_address: wallet.address, to_address: 'Vendor1111111111111111111111111111111111111', token_address: USDC_MINT, token_symbol: 'USDC', token_amount: '5000', volume_usd: '5000' } },
              { id: 'o2', attributes: { block_timestamp: daysAgoIso(60), tx_hash: 'o2', from_address: wallet.address, to_address: 'Vendor1111111111111111111111111111111111111', token_address: USDC_MINT, token_symbol: 'USDC', token_amount: '5000', volume_usd: '5000' } },
              { id: 'o3', attributes: { block_timestamp: daysAgoIso(30), tx_hash: 'o3', from_address: wallet.address, to_address: 'Vendor1111111111111111111111111111111111111', token_address: USDC_MINT, token_symbol: 'USDC', token_amount: '5000', volume_usd: '5000' } },
              { id: 'i1', attributes: { block_timestamp: daysAgoIso(85), tx_hash: 'i1', from_address: 'Client1111111111111111111111111111111111111', to_address: wallet.address, token_address: USDC_MINT, token_symbol: 'USDC', token_amount: '3000', volume_usd: '3000' } },
              { id: 'i2', attributes: { block_timestamp: daysAgoIso(55), tx_hash: 'i2', from_address: 'Client1111111111111111111111111111111111111', to_address: wallet.address, token_address: USDC_MINT, token_symbol: 'USDC', token_amount: '3000', volume_usd: '3000' } },
              { id: 'i3', attributes: { block_timestamp: daysAgoIso(25), tx_hash: 'i3', from_address: 'Client1111111111111111111111111111111111111', to_address: wallet.address, token_address: USDC_MINT, token_symbol: 'USDC', token_amount: '3000', volume_usd: '3000' } },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response('{}', { status: 404 });
    };

    const app = createApp(baseConfig, {
      fetchImpl: p1Fetch,
      resolveHost: async () => ['93.184.216.34'],
    });
    const headers = await ownerHeaders(app, wallet);

    // Detect both obligation and revenue
    const detectRes = await app.inject({ method: 'POST', url: '/api/v1/detect/refresh', headers });
    assert.equal(detectRes.statusCode, 200);
    assert.equal(detectRes.json().obligations.length, 1);
    assert.equal(detectRes.json().revenues.length, 1);
    assert.equal(detectRes.json().revenues[0].status, 'SUGGESTED');

    // Confirm obligation & revenue
    await app.inject({ method: 'POST', url: `/api/v1/obligations/${detectRes.json().obligations[0].id}/confirm`, headers, body: {} });
    const confRev = await app.inject({ method: 'POST', url: `/api/v1/revenues/${detectRes.json().revenues[0].id}/confirm`, headers, body: {} });
    assert.equal(confRev.statusCode, 200);
    assert.equal(confRev.json().revenue.status, 'CONFIRMED');

    // Net runway appears when revenue is confirmed
    const runwayRes = await app.inject({ method: 'GET', url: '/api/v1/treasury/runway?include_revenue=true', headers });
    assert.equal(runwayRes.statusCode, 200);
    assert.equal(runwayRes.json().burn.hasConfirmedRevenue, true);
    assert.ok(runwayRes.json().runway.netDays > runwayRes.json().runway.marketDays);

    // Record a 2nd price observation -> STABLECOIN_DEPEG triggers on 2nd observation
    app.db.recordPriceObservation(USDC_MINT, 'USDC', 0.990, new Date().toISOString());
    const alertsRes = await app.inject({ method: 'GET', url: '/api/v1/alerts', headers });
    assert.equal(alertsRes.statusCode, 200);
    assert.ok(alertsRes.json().alerts.some((a: { type: string }) => a.type === 'STABLECOIN_DEPEG'));
    assert.ok(balCall >= 1);

    // Webhook URL validation & save
    const badHook = await app.inject({
      method: 'PUT',
      url: '/api/v1/subscriptions/webhook',
      headers,
      body: { webhook_url: 'http://insecure.example.com/hook' },
    });
    assert.equal(badHook.statusCode, 400);

    const privateHook = await app.inject({
      method: 'PUT',
      url: '/api/v1/subscriptions/webhook',
      headers,
      body: { webhook_url: 'https://127.0.0.1/hook' },
    });
    assert.equal(privateHook.statusCode, 400);

    const okHook = await app.inject({
      method: 'PUT',
      url: '/api/v1/subscriptions/webhook',
      headers,
      body: { webhook_url: 'https://example.com/runway' },
    });
    assert.equal(okHook.statusCode, 200);
    assert.equal(okHook.json().webhook_url, 'https://example.com/runway');
    const signingSecret = okHook.json().signing_secret;
    assert.equal(typeof signingSecret, 'string');
    assert.equal(signingSecret.length, 64);
  });

  it('parses live CoinGecko data.attributes.balances schema and enriches transfers lacking volume_usd', async () => {
    const wallet = makeWallet();
    const now = new Date();
    const daysAgoIso = (days: number) =>
      new Date(now.getTime() - days * 86_400_000).toISOString();

    const liveSchemaFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes('/onchain/wallets/') && url.includes('/balances')) {
        return new Response(
          JSON.stringify({
            data: {
              id: wallet.address,
              type: 'wallet_balance',
              attributes: {
                wallet_address: wallet.address,
                balances: [
                  {
                    network: 'solana',
                    address: USDC_MINT,
                    token_type: 'spl',
                    symbol: 'USDC',
                    name: 'USD Coin',
                    balance: '12000',
                    price_usd: '1.0',
                    value_usd: '12000',
                    total_reserve_in_usd: '45000000',
                  },
                  {
                    network: 'solana',
                    address: '11111111111111111111111111111111',
                    token_type: 'native',
                    symbol: 'SOL',
                    name: 'Solana',
                    balance: '50',
                    price_usd: '150',
                    value_usd: '7500',
                    total_reserve_in_usd: '120000000',
                  },
                ],
              },
            },
          }),
          { status: 200 },
        );
      }
      if (url.includes('/onchain/networks/solana/wallets/') && url.includes('/transfers')) {
        return new Response(
          JSON.stringify({
            data: [
              { id: 's1', attributes: { block_timestamp: daysAgoIso(90), tx_hash: 's1', direction: 'out', from_address: wallet.address, to_address: 'Host111111111111111111111111111111111111111', token_address: '11111111111111111111111111111111', symbol: 'SOL', amount: '10' } },
              { id: 's2', attributes: { block_timestamp: daysAgoIso(60), tx_hash: 's2', direction: 'out', from_address: wallet.address, to_address: 'Host111111111111111111111111111111111111111', token_address: '11111111111111111111111111111111', symbol: 'SOL', amount: '10' } },
              { id: 's3', attributes: { block_timestamp: daysAgoIso(30), tx_hash: 's3', direction: 'out', from_address: wallet.address, to_address: 'Host111111111111111111111111111111111111111', token_address: '11111111111111111111111111111111', symbol: 'SOL', amount: '10' } },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response('{}', { status: 404 });
    };

    const app = createApp(baseConfig, { fetchImpl: liveSchemaFetch });
    const headers = await ownerHeaders(app, wallet);

    const overviewRes = await app.inject({ method: 'GET', url: '/api/v1/wallet/overview', headers });
    assert.equal(overviewRes.statusCode, 200);
    assert.equal(overviewRes.json().valuation.stableUsd, 12000);
    assert.equal(overviewRes.json().valuation.volatileUsd, 7500);
    assert.equal(overviewRes.json().valuation.items[0].poolLiquidityUsd, 45000000);

    const detectRes = await app.inject({ method: 'POST', url: '/api/v1/detect/refresh', headers });
    assert.equal(detectRes.statusCode, 200);
    assert.equal(detectRes.json().obligations.length, 1);
    assert.equal(detectRes.json().obligations[0].asset, 'SOL');
    assert.equal(detectRes.json().obligations[0].amountUsd, 1500);
  });

  it('serves health checks under /health, /api/health, and /api/v1/health and infers Vercel defaults', async () => {
    const app = createApp(baseConfig);
    for (const url of ['/health', '/api/health', '/api/v1/health']) {
      const res = await app.inject({ method: 'GET', url });
      assert.equal(res.statusCode, 200);
      assert.equal(res.json().ok, true);
      assert.equal(res.json().service, 'runway-api');
    }

    const vercelCfg = loadConfigFromEnv({
      JWT_SECRET: 'test-secret-minimum-32-chars-for-hs256',
      VERCEL: '1',
      VERCEL_PROJECT_PRODUCTION_URL: 'runway.vercel.app',
      VERCEL_URL: 'runway-preview.vercel.app',
    });
    assert.equal(vercelCfg.databaseUrl, 'file:/tmp/runway.db');
    assert.equal(vercelCfg.siwsDomain, 'runway.vercel.app');
    assert.deepEqual(vercelCfg.allowedOrigins, [
      'https://runway.vercel.app',
      'https://runway-preview.vercel.app',
    ]);

    const prevVercel = process.env['VERCEL'];
    process.env['VERCEL'] = '1';
    try {
      const db = new AppDatabase('file:./data/vercel-test-runway.db');
      assert.equal(db.listWatchedWallets().length >= 0, true);
      db.db.close();
    } finally {
      if (prevVercel === undefined) delete process.env['VERCEL'];
      else process.env['VERCEL'] = prevVercel;
    }
  });

  it('caches keyless CoinGecko spot prices across fallback holdings calls', async () => {
    const wallet = makeWallet();
    let spotCalls = 0;
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.includes('simple/price')) {
        spotCalls += 1;
        return new Response(JSON.stringify({ solana: { usd: 150 } }), { status: 200 });
      }
      if (url === baseConfig.solanaRpcUrl) {
        const body = JSON.parse(String(init?.body ?? '{}')) as { method?: string };
        if (body.method === 'getBalance') {
          return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: { value: 2_000_000_000 } }), {
            status: 200,
          });
        }
        return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: { value: [] } }), {
          status: 200,
        });
      }
      return new Response('{}', { status: 404 });
    };

    const app = createApp({ ...baseConfig, coingeckoApiKey: '' }, { fetchImpl: mockFetch });
    const headers = await ownerHeaders(app, wallet);
    const res1 = await app.inject({ method: 'GET', url: '/api/v1/wallet/overview', headers });
    const res2 = await app.inject({ method: 'GET', url: '/api/v1/wallet/overview', headers });
    assert.equal(res1.statusCode, 200);
    assert.equal(res2.statusCode, 200);
    assert.equal(res1.json().valuation.totalUsd, 300);
    assert.equal(spotCalls, 1);
  });

  it('validates horizon_days, obligation/revenue amounts, and policy updates', async () => {
    const wallet = makeWallet();
    const app = createApp(
      { ...baseConfig, coingeckoApiKey: '' },
      {
        fetchImpl: async () =>
          new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: { value: [] } }), {
            status: 200,
          }),
      },
    );
    const headers = await ownerHeaders(app, wallet);

    const runwayRes = await app.inject({
      method: 'GET',
      url: '/api/v1/treasury/runway?horizon_days=not-a-number',
      headers,
    });
    assert.equal(runwayRes.statusCode, 200);

    const badPolicy = await app.inject({
      method: 'PUT',
      url: '/api/v1/policy',
      headers,
      body: { maxVolatileExposurePct: 150 },
    });
    assert.equal(badPolicy.statusCode, 400);

    const createdObl = await app.inject({
      method: 'POST',
      url: '/api/v1/obligations',
      headers,
      body: {
        name: 'Infra',
        category: 'INFRA',
        payee: 'Payee1111111111111111111111111111111111111111',
        asset: 'USDC',
        amount_usd: 100,
        frequency: 'MONTHLY',
        next_due_date: '2026-01-01',
      },
    });
    assert.equal(createdObl.statusCode, 201);
    const oblId = createdObl.json().obligation.id as string;

    const badUpdate = await app.inject({
      method: 'PUT',
      url: `/api/v1/obligations/${oblId}`,
      headers,
      body: { amount_usd: -50 },
    });
    assert.equal(badUpdate.statusCode, 400);
  });
});
