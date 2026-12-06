import crypto from 'node:crypto';
import type { AppConfig } from './config.ts';
import type { AppDatabase, StoredAlert, StoredPushSub } from './db.ts';

function encodeBase64Url(buf: Buffer): string {
  return buf.toString('base64url');
}

function decodeBase64Url(str: string): Buffer {
  return Buffer.from(str, 'base64url');
}

export function isVapidConfigured(config: Pick<AppConfig, 'vapidPublicKey' | 'vapidPrivateKey'>): boolean {
  if (!config.vapidPublicKey || !config.vapidPrivateKey) return false;
  if (
    config.vapidPublicKey.startsWith('replace-with-') ||
    config.vapidPrivateKey.startsWith('replace-with-')
  ) {
    return false;
  }
  try {
    const pub = decodeBase64Url(config.vapidPublicKey);
    const priv = decodeBase64Url(config.vapidPrivateKey);
    return pub.length === 65 && pub[0] === 0x04 && priv.length === 32;
  } catch {
    return false;
  }
}

export function buildVapidJwt(input: {
  endpoint: string;
  subject: string;
  vapidPublicKey: string;
  vapidPrivateKey: string;
  nowSeconds?: number;
}): string {
  const origin = new URL(input.endpoint).origin;
  const now = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  const header = encodeBase64Url(Buffer.from(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const payload = encodeBase64Url(
    Buffer.from(
      JSON.stringify({
        aud: origin,
        exp: now + 12 * 3600,
        sub: input.subject || 'mailto:alerts@runwaytreasury.example',
      }),
    ),
  );
  const signingInput = `${header}.${payload}`;

  const pubRaw = decodeBase64Url(input.vapidPublicKey);
  const x = pubRaw.subarray(1, 33).toString('base64url');
  const y = pubRaw.subarray(33, 65).toString('base64url');
  const privateKey = crypto.createPrivateKey({
    key: {
      kty: 'EC',
      crv: 'P-256',
      x,
      y,
      d: input.vapidPrivateKey,
    },
    format: 'jwk',
  });

  const sig = crypto.sign('sha256', Buffer.from(signingInput, 'utf8'), {
    key: privateKey,
    dsaEncoding: 'ieee-p1363',
  });

  return `${signingInput}.${encodeBase64Url(sig)}`;
}

/**
 * Encrypt Web Push payload per RFC 8291 (aes128gcm) using Node built-in crypto.
 */
export function encryptWebPushPayload(input: {
  payload: string | Buffer;
  p256dh: string;
  auth: string;
}): Buffer {
  const plaintext = Buffer.isBuffer(input.payload)
    ? input.payload
    : Buffer.from(input.payload, 'utf8');
  const uaPublic = decodeBase64Url(input.p256dh);
  const authSecret = decodeBase64Url(input.auth);

  if (uaPublic.length !== 65 || uaPublic[0] !== 0x04) {
    throw new Error('Invalid subscriber p256dh public key');
  }
  if (authSecret.length !== 16) {
    throw new Error('Invalid subscriber auth secret');
  }

  const ecdh = crypto.createECDH('prime256v1');
  ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey();
  const sharedSecret = ecdh.computeSecret(uaPublic);

  const webPushInfo = Buffer.concat([
    Buffer.from('WebPush: info\0', 'utf8'),
    uaPublic,
    asPublic,
  ]);
  const ikm = Buffer.from(crypto.hkdfSync('sha256', sharedSecret, authSecret, webPushInfo, 32));

  const salt = crypto.randomBytes(16);
  const cek = Buffer.from(
    crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0', 'utf8'), 16),
  );
  const nonce = Buffer.from(
    crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0', 'utf8'), 12),
  );

  const paddedPlaintext = Buffer.concat([plaintext, Buffer.from([0x02])]);
  const cipher = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const encrypted = Buffer.concat([cipher.update(paddedPlaintext), cipher.final(), cipher.getAuthTag()]);

  const header = Buffer.alloc(16 + 4 + 1 + asPublic.length);
  salt.copy(header, 0);
  header.writeUInt32BE(4096, 16);
  header.writeUInt8(asPublic.length, 20);
  asPublic.copy(header, 21);

  return Buffer.concat([header, encrypted]);
}

export async function sendWebPushNotification(input: {
  subscription: StoredPushSub;
  payload: Record<string, unknown>;
  config: Pick<AppConfig, 'vapidPublicKey' | 'vapidPrivateKey' | 'vapidSubject'>;
  fetchImpl?: typeof fetch;
}): Promise<{ ok: boolean; status: number; expired: boolean }> {
  const { subscription, payload, config, fetchImpl = fetch } = input;
  if (!isVapidConfigured(config)) {
    return { ok: false, status: 0, expired: false };
  }

  const body = encryptWebPushPayload({
    payload: JSON.stringify(payload),
    p256dh: subscription.p256dh,
    auth: subscription.auth,
  });

  const jwt = buildVapidJwt({
    endpoint: subscription.endpoint,
    subject: config.vapidSubject,
    vapidPublicKey: config.vapidPublicKey,
    vapidPrivateKey: config.vapidPrivateKey,
  });

  const res = await fetchImpl(subscription.endpoint, {
    method: 'POST',
    headers: {
      Authorization: `vapid t=${jwt}, k=${config.vapidPublicKey}`,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '86400',
      Urgency: 'high',
    },
    body: new Uint8Array(body),
  });

  return {
    ok: res.ok,
    status: res.status,
    expired: res.status === 404 || res.status === 410,
  };
}

export async function dispatchWebPushAlerts(input: {
  walletAddress: string;
  alerts: StoredAlert[];
  db: AppDatabase;
  config: Pick<AppConfig, 'vapidPublicKey' | 'vapidPrivateKey' | 'vapidSubject'>;
  fetchImpl?: typeof fetch;
}): Promise<number> {
  const { walletAddress, alerts, db, config, fetchImpl = fetch } = input;
  if (alerts.length === 0 || !isVapidConfigured(config)) return 0;

  const subs = db.listPushSubscriptions(walletAddress);
  if (subs.length === 0) return 0;

  const topAlert =
    alerts.find((a) => a.severity === 'CRITICAL') ??
    alerts[0]!;

  const payload = {
    title: `Runway Guard · ${topAlert.severity}`,
    body: topAlert.message,
    alertId: topAlert.id,
    url: `/guard?alert=${encodeURIComponent(topAlert.id)}&action=fix`,
  };

  let sent = 0;
  for (const sub of subs) {
    try {
      const result = await sendWebPushNotification({
        subscription: sub,
        payload,
        config,
        fetchImpl,
      });
      if (result.ok) {
        sent += 1;
      } else if (result.expired) {
        db.deletePushSubscription(walletAddress, sub.id);
      }
    } catch {
      // Resilient across transient push service errors
    }
  }
  return sent;
}
