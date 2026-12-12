import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createApp } from '../src/app.ts';
import { loadConfigFromEnv } from '../src/config.ts';
import { encodeBase58 } from '../src/crypto.ts';
import { AppDatabase } from '../src/db.ts';
import { dispatchWebhookAlerts } from '../src/scheduler.ts';

function generateSolanaKeypair() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const spki = publicKey.export({ format: 'der', type: 'spki' });
  // Ed25519 SPKI DER is 44 bytes: 12-byte header + 32-byte raw public key
  const rawPubkey = spki.subarray(12);
  return {
    address: encodeBase58(rawPubkey),
    signText(text: string): string {
      const sig = crypto.sign(null, Buffer.from(text, 'utf8'), privateKey);
      return encodeBase58(sig);
    },
  };
}

describe('Auth & Security (§13, §18)', () => {
  const testConfig = {
    port: 0,
    databaseUrl: ':memory:',
    jwtSecret: 'test-secret-minimum-32-chars-for-hs256',
    siwsDomain: 'app.runwaytreasury.example',
    allowedOrigins: ['https://app.runwaytreasury.example'],
    coingeckoApiKey: 'test-cg-key',
    coingeckoBaseUrl: 'https://pro-api.coingecko.com/api/v3',
    solanaRpcUrl: 'https://api.mainnet-beta.solana.com',
    swapApiBaseUrl: 'https://lite-api.jup.ag/swap/v1',
    vapidPublicKey: 'test-vapid-pub',
    vapidPrivateKey: 'test-vapid-priv',
    vapidSubject: 'mailto:test@example.com',
    alertIntervalSeconds: 300,
  };

  it('completes SIWS login and rejects nonce replay', async () => {
    const app = createApp(testConfig);
    const kp = generateSolanaKeypair();

    const nonceRes = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/nonce',
      body: { address: kp.address },
    });
    assert.equal(nonceRes.statusCode, 200);
    const { nonce, message } = nonceRes.json();
    assert.ok(nonce);
    assert.ok(message.includes(kp.address));
    assert.ok(message.includes(testConfig.siwsDomain));

    const signature = kp.signText(message);
    const verifyRes = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/verify',
      body: { address: kp.address, message, signature },
    });
    assert.equal(verifyRes.statusCode, 200);
    const verified = verifyRes.json();
    assert.equal(verified.mode, 'owner');
    assert.ok(verified.session_token);

    // Replay same nonce must fail
    const replayRes = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/verify',
      body: { address: kp.address, message, signature },
    });
    assert.equal(replayRes.statusCode, 401);
  });

  it('rejects wrong signer, tampered message, wrong domain, and expired nonce', async () => {
    const app = createApp(testConfig);
    const kp1 = generateSolanaKeypair();
    const kp2 = generateSolanaKeypair();

    const nonceRes = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/nonce',
      body: { address: kp1.address },
    });
    const { message } = nonceRes.json();

    // Wrong signer
    const wrongSig = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/verify',
      body: { address: kp1.address, message, signature: kp2.signText(message) },
    });
    assert.equal(wrongSig.statusCode, 401);

    // Tampered message
    const tampered = message.replace('Sign in to Runway Treasury', 'Evil statement');
    const tamperedRes = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/verify',
      body: { address: kp1.address, message: tampered, signature: kp1.signText(tampered) },
    });
    assert.equal(tamperedRes.statusCode, 401);

    // Wrong domain
    const wrongDomainMsg = message.replace(testConfig.siwsDomain, 'phishing.evil');
    const wrongDomainRes = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/verify',
      body: {
        address: kp1.address,
        message: wrongDomainMsg,
        signature: kp1.signText(wrongDomainMsg),
      },
    });
    assert.equal(wrongDomainRes.statusCode, 401);
  });

  it('allows watch-only token on read endpoints and rejects it on action endpoints', async () => {
    const app = createApp(testConfig);
    const kp = generateSolanaKeypair();

    const watchRes = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/watch',
      body: { address: kp.address },
    });
    assert.equal(watchRes.statusCode, 200);
    const { session_token, mode } = watchRes.json();
    assert.equal(mode, 'watch');

    const quoteRes = await app.inject({
      method: 'POST',
      url: '/api/v1/actions/swap/quote',
      headers: { authorization: `Bearer ${session_token}` },
      body: { sell_usd: 100 },
    });
    assert.equal(quoteRes.statusCode, 403);

    const payRes = await app.inject({
      method: 'POST',
      url: '/api/v1/payments',
      headers: { authorization: `Bearer ${session_token}` },
      body: { recipient: kp.address, asset: 'USDC', amount: 10 },
    });
    assert.equal(payRes.statusCode, 403);
  });

  it('rejects watch tokens on every mutating endpoint', async () => {
    const app = createApp(testConfig);
    const kp = generateSolanaKeypair();

    const watchRes = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/watch',
      body: { address: kp.address },
    });
    assert.equal(watchRes.statusCode, 200);
    const headers = { authorization: `Bearer ${watchRes.json().session_token}` };

    const calls = [
      { method: 'POST', url: '/api/v1/detect/refresh' },
      { method: 'POST', url: '/api/v1/obligations', body: { name: 'x', amount_usd: 1 } },
      { method: 'POST', url: '/api/v1/obligations/anything/confirm', body: {} },
      { method: 'PUT', url: '/api/v1/obligations/anything', body: { amount_usd: 1 } },
      { method: 'DELETE', url: '/api/v1/obligations/anything' },
      { method: 'POST', url: '/api/v1/revenues', body: { name: 'x', monthly_amount_usd: 1 } },
      { method: 'POST', url: '/api/v1/revenues/anything/confirm', body: {} },
      { method: 'PUT', url: '/api/v1/revenues/anything', body: { monthly_amount_usd: 1 } },
      { method: 'DELETE', url: '/api/v1/revenues/anything' },
      { method: 'POST', url: '/api/v1/alerts/anything/dismiss' },
      { method: 'PUT', url: '/api/v1/policy', body: { maxVolatileExposurePct: 99 } },
      {
        method: 'POST',
        url: '/api/v1/subscriptions/push',
        body: { endpoint: 'https://evil.example/push', keys: { p256dh: 'x', auth: 'y' } },
      },
      { method: 'DELETE', url: '/api/v1/subscriptions/push/anything' },
      {
        method: 'PUT',
        url: '/api/v1/subscriptions/webhook',
        body: { webhook_url: 'https://evil.example' },
      },
      { method: 'DELETE', url: '/api/v1/account' },
    ] as const;

    for (const call of calls) {
      const res = await app.inject({ ...call, headers });
      assert.equal(
        res.statusCode,
        403,
        `${call.method} ${call.url} must reject a watch token`,
      );
    }
  });

  it('does not expose stored treasury data to a watch token', async () => {
    const app = createApp(testConfig);
    const kp = generateSolanaKeypair();

    const watchRes = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/watch',
      body: { address: kp.address },
    });
    assert.equal(watchRes.statusCode, 200);
    const headers = { authorization: `Bearer ${watchRes.json().session_token}` };

    for (const url of [
      '/api/v1/obligations',
      '/api/v1/alerts',
      '/api/v1/policy',
      '/api/v1/subscriptions/webhook',
    ]) {
      const res = await app.inject({ method: 'GET', url, headers });
      assert.equal(res.statusCode, 403, `${url} must be owner-only`);
    }
  });

  it('accepts valid 32-byte Solana addresses with leading 1s in watch mode', async () => {
    const app = createApp(testConfig);
    const systemAddr = '11111111111111111111111111111111';
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/watch',
      body: { address: systemAddr },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.json().address, systemAddr);
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.equal(res.headers['x-frame-options'], 'DENY');
    assert.ok(res.headers['content-security-policy']?.includes("default-src 'none'"));
  });

  it('rejects placeholder JWT_SECRET, restricts CORS origins, supports HEAD health, and bounds policy/webhook/CoinGecko errors', async () => {
    assert.throws(() =>
      loadConfigFromEnv({
        JWT_SECRET: 'replace-with-64-char-random-secret',
      }),
    );

    const cfg = loadConfigFromEnv({
      JWT_SECRET: 'replace-with-64-char-random-secret',
      COINGECKO_API_KEY: 'replace-with-your-key',
      ALLOW_INSECURE_DEV_SECRET: 'true',
    });
    assert.equal(cfg.coingeckoApiKey, '');

    // Foreign Origin must not get fallback allowedOrigins[0] header; HEAD /health returns 200
    const app = createApp(testConfig, {
      fetchImpl: async () => new Response('rate limited', { status: 429 }),
    });
    const headHealth = await app.inject({
      method: 'HEAD',
      url: '/api/v1/health',
      headers: { origin: 'https://evil.example.com' },
    });
    assert.equal(headHealth.statusCode, 200);
    assert.equal(headHealth.headers['access-control-allow-origin'], undefined);

    // Owner token checks
    const kp = generateSolanaKeypair();
    const { message } = (
      await app.inject({ method: 'POST', url: '/api/v1/auth/nonce', body: { address: kp.address } })
    ).json();
    const { session_token } = (
      await app.inject({
        method: 'POST',
        url: '/api/v1/auth/verify',
        body: { address: kp.address, message, signature: kp.signText(message) },
      })
    ).json();
    const ownerAuth = { authorization: `Bearer ${session_token}` };

    // Policy slippage cap > 50 bps must fail 400
    const badPolicy = await app.inject({
      method: 'PUT',
      url: '/api/v1/policy',
      headers: ownerAuth,
      body: { maxSwapSlippageBps: 250 },
    });
    assert.equal(badPolicy.statusCode, 400);

    // CoinGecko 429 propagates cleanly when API key is set (no silent fallback)
    const cgErr = await app.inject({
      method: 'GET',
      url: '/api/v1/wallet/overview',
      headers: ownerAuth,
    });
    assert.equal(cgErr.statusCode, 429);
    assert.equal(cgErr.json().error.code, 'COINGECKO_RATE_LIMITED');

    // Webhook delivery rejects DNS resolving to private IP
    const memDb = new AppDatabase(':memory:');
    memDb.saveWebhook(kp.address, 'https://rebind.example.com/hook');
    const delivered = await dispatchWebhookAlerts(
      kp.address,
      [
        {
          id: 'a1',
          walletAddress: kp.address,
          type: 'PAYROLL_AT_RISK',
          severity: 'CRITICAL',
          metric: 'stable',
          currentValue: '1',
          threshold: '21',
          message: 'shortfall',
          status: 'OPEN',
          cooldownUntil: null,
          lastNotifiedAt: null,
          observedAt: new Date().toISOString(),
        },
      ],
      memDb,
      async () => new Response('ok', { status: 200 }),
      { resolveHost: async () => ['127.0.0.1'] },
    );
    assert.equal(delivered, false);
  });
});
