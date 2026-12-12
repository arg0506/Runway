import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { USDC_MINT } from '@runway/engine';
import { CoinGeckoClient } from '../src/coingecko.ts';
import type { AppConfig } from '../src/config.ts';
import { AppDatabase } from '../src/db.ts';
import { syncWalletAlerts, dispatchWebhookAlerts } from '../src/scheduler.ts';
import {
  buildVapidJwt,
  dispatchWebPushAlerts,
  encryptWebPushPayload,
  isVapidConfigured,
} from '../src/webpush.ts';

function generateVapidKeys() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const pubJwk = publicKey.export({ format: 'jwk' });
  const privJwk = privateKey.export({ format: 'jwk' });
  const x = Buffer.from(pubJwk.x!, 'base64url');
  const y = Buffer.from(pubJwk.y!, 'base64url');
  return {
    publicKeyObj: publicKey,
    vapidPublicKey: Buffer.concat([Buffer.from([0x04]), x, y]).toString('base64url'),
    vapidPrivateKey: privJwk.d!,
  };
}

function decryptAes128Gcm(blob: Buffer, uaEcdh: crypto.ECDH, authSecret: Buffer): string {
  const salt = blob.subarray(0, 16);
  const idLen = blob.readUInt8(20);
  const asPublic = blob.subarray(21, 21 + idLen);
  const ciphertext = blob.subarray(21 + idLen);

  const shared = uaEcdh.computeSecret(asPublic);
  const info = Buffer.concat([Buffer.from('WebPush: info\0', 'utf8'), uaEcdh.getPublicKey(), asPublic]);
  const ikm = Buffer.from(crypto.hkdfSync('sha256', shared, authSecret, info, 32));
  const cek = Buffer.from(
    crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0', 'utf8'), 16),
  );
  const nonce = Buffer.from(
    crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0', 'utf8'), 12),
  );

  const tag = ciphertext.subarray(ciphertext.length - 16);
  const data = ciphertext.subarray(0, ciphertext.length - 16);
  const decipher = crypto.createDecipheriv('aes-128-gcm', cek, nonce);
  decipher.setAuthTag(tag);
  const plain = Buffer.concat([decipher.update(data), decipher.final()]);
  assert.equal(plain[plain.length - 1], 0x02);
  return plain.subarray(0, plain.length - 1).toString('utf8');
}

describe('VAPID Web Push & Scheduler (§9.2)', () => {
  it('validates VAPID keys, signs ES256 JWT, and round-trip encrypts RFC 8291 payloads', () => {
    const keys = generateVapidKeys();
    assert.equal(isVapidConfigured({ vapidPublicKey: 'replace-with-vapid-public-key', vapidPrivateKey: 'abc' }), false);
    assert.equal(isVapidConfigured(keys), true);

    const jwt = buildVapidJwt({
      endpoint: 'https://fcm.googleapis.com/fcm/send/sub123',
      subject: 'mailto:alerts@runwaytreasury.example',
      vapidPublicKey: keys.vapidPublicKey,
      vapidPrivateKey: keys.vapidPrivateKey,
      nowSeconds: 1_700_000_000,
    });
    const parts = jwt.split('.');
    assert.equal(parts.length, 3);
    const claims = JSON.parse(Buffer.from(parts[1]!, 'base64url').toString('utf8')) as { aud: string; sub: string };
    assert.equal(claims.aud, 'https://fcm.googleapis.com');
    const verified = crypto.verify(
      'sha256',
      Buffer.from(`${parts[0]}.${parts[1]}`, 'utf8'),
      { key: keys.publicKeyObj, dsaEncoding: 'ieee-p1363' },
      Buffer.from(parts[2]!, 'base64url'),
    );
    assert.equal(verified, true);

    const ua = crypto.createECDH('prime256v1');
    ua.generateKeys();
    const authSecret = crypto.randomBytes(16);
    const payload = JSON.stringify({ title: 'Runway Guard', body: 'Payroll at risk', url: '/guard?alert=1&action=fix' });
    const encrypted = encryptWebPushPayload({
      payload,
      p256dh: ua.getPublicKey().toString('base64url'),
      auth: authSecret.toString('base64url'),
    });
    assert.equal(decryptAes128Gcm(encrypted, ua, authSecret), payload);
  });

  it('dispatches Web Push notifications and prunes 410 expired subscriptions', async () => {
    const keys = generateVapidKeys();
    const db = new AppDatabase(':memory:');
    const ua = crypto.createECDH('prime256v1');
    ua.generateKeys();
    const authSecret = crypto.randomBytes(16);

    db.addPushSubscription({
      id: 'sub-live',
      walletAddress: 'Wallet1111111111111111111111111111111111111',
      endpoint: 'https://push.example/live',
      p256dh: ua.getPublicKey().toString('base64url'),
      auth: authSecret.toString('base64url'),
      userAgent: 'test',
      createdAt: new Date().toISOString(),
    });
    db.addPushSubscription({
      id: 'sub-gone',
      walletAddress: 'Wallet1111111111111111111111111111111111111',
      endpoint: 'https://push.example/gone',
      p256dh: ua.getPublicKey().toString('base64url'),
      auth: authSecret.toString('base64url'),
      userAgent: 'test',
      createdAt: new Date().toISOString(),
    });

    const delivered: Array<{ url: string; authHeader: string; decrypted: string }> = [];
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.endsWith('/gone')) return new Response('', { status: 410 });
      const headers = init?.headers as Record<string, string>;
      const decrypted = decryptAes128Gcm(Buffer.from(init?.body as Uint8Array), ua, authSecret);
      delivered.push({ url, authHeader: headers['Authorization']!, decrypted });
      return new Response('', { status: 201 });
    };

    const sent = await dispatchWebPushAlerts({
      walletAddress: 'Wallet1111111111111111111111111111111111111',
      alerts: [
        {
          id: 'al-1',
          walletAddress: 'Wallet1111111111111111111111111111111111111',
          type: 'PAYROLL_AT_RISK',
          severity: 'CRITICAL',
          metric: 'stable_underfunded_day',
          currentValue: '17',
          threshold: '21',
          message: 'Payroll at risk on day 17',
          status: 'OPEN',
          cooldownUntil: null,
          lastNotifiedAt: null,
          observedAt: new Date().toISOString(),
        },
      ],
      db,
      config: {
        vapidPublicKey: keys.vapidPublicKey,
        vapidPrivateKey: keys.vapidPrivateKey,
        vapidSubject: 'mailto:alerts@runwaytreasury.example',
      },
      fetchImpl: mockFetch,
    });

    assert.equal(sent, 1);
    assert.equal(delivered.length, 1);
    assert.ok(delivered[0]!.authHeader.startsWith('vapid t='));
    assert.ok(delivered[0]!.decrypted.includes('/guard?alert=al-1&action=fix'));
    assert.equal(db.listPushSubscriptions('Wallet1111111111111111111111111111111111111').length, 1);
  });

  it('enforces 24h reminder cap for still-open alerts', async () => {
    const db = new AppDatabase(':memory:');
    const wallet = 'Wallet2222222222222222222222222222222222222';
    const config: AppConfig = {
      port: 0,
      databaseUrl: ':memory:',
      jwtSecret: 'test-secret-minimum-32-chars-for-hs256',
      siwsDomain: 'localhost:5173',
      allowedOrigins: ['http://localhost:5173'],
      coingeckoApiKey: 'test-key',
      coingeckoBaseUrl: 'https://pro-api.coingecko.com/api/v3',
      solanaRpcUrl: 'https://api.mainnet-beta.solana.com',
      swapApiBaseUrl: 'https://lite-api.jup.ag/swap/v1',
      vapidPublicKey: '',
      vapidPrivateKey: '',
      vapidSubject: 'mailto:test@example.com',
      alertIntervalSeconds: 300,
    };

    const coingecko = new CoinGeckoClient(config, async () =>
      new Response(
        JSON.stringify({
          data: [
            { attributes: { token_address: USDC_MINT, symbol: 'USDC', amount: '1000', price_usd: '1.0' } },
          ],
        }),
        { status: 200 },
      ),
    );

    db.upsertObligation(wallet, {
      id: 'obl-1',
      name: 'Payroll',
      category: 'PAYROLL',
      payee: 'Payee1',
      asset: 'USDC',
      amountUsd: 5000,
      frequency: 'MONTHLY',
      nextDueDate: new Date().toISOString().slice(0, 10),
      essential: true,
      active: true,
      origin: 'MANUAL',
      status: 'CONFIRMED',
    });

    const first = await syncWalletAlerts({ walletAddress: wallet, db, coingecko });
    assert.ok(first.newlyTriggered.length > 0);

    // Immediate re-sync must NOT re-notify
    const second = await syncWalletAlerts({ walletAddress: wallet, db, coingecko });
    assert.equal(second.newlyTriggered.length, 0);

    // Backdate lastNotifiedAt by 25 hours -> reminder fires
    for (const al of second.alerts) {
      db.upsertAlert({
        ...al,
        lastNotifiedAt: new Date(Date.now() - 25 * 3_600_000).toISOString(),
      });
    }
    const third = await syncWalletAlerts({ walletAddress: wallet, db, coingecko });
    assert.ok(third.newlyTriggered.length > 0);
  });

  it('signs webhook deliveries with the per-wallet secret', async () => {
    const db = new AppDatabase(':memory:');
    const wallet = 'Wallet3333333333333333333333333333333333333';
    const { secret } = db.saveWebhook(wallet, 'https://hooks.example.com/runway');
    assert.equal(typeof secret, 'string');

    let captured: { headers: Headers; body: string } | null = null;
    const fetchImpl: typeof fetch = async (_input, init) => {
      captured = {
        headers: new Headers(init?.headers),
        body: String(init?.body ?? ''),
      };
      return new Response('{}', { status: 200 });
    };

    const ok = await dispatchWebhookAlerts(
      wallet,
      [
        {
          id: 'al-1',
          walletAddress: wallet,
          type: 'RUNWAY_BELOW_TARGET',
          severity: 'HIGH',
          metric: 'market_months',
          currentValue: '1.2',
          threshold: '3',
          message: 'Runway below target',
          status: 'OPEN',
          cooldownUntil: null,
          lastNotifiedAt: null,
          observedAt: new Date().toISOString(),
        },
      ],
      db,
      fetchImpl,
    );

    assert.equal(ok, true);
    assert.ok(captured, 'webhook should be delivered');
    const delivered = captured as { headers: Headers; body: string };
    const header = delivered.headers.get('x-runway-signature');
    const expected = `sha256=${crypto.createHmac('sha256', secret!).update(delivered.body).digest('hex')}`;
    assert.equal(header, expected);
  });
});
