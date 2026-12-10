import crypto from 'node:crypto';

const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const BASE58_MAP = new Map<string, number>(
  [...BASE58_ALPHABET].map((ch, idx) => [ch, idx]),
);

const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');

export function encodeBase58(bytes: Uint8Array): string {
  if (bytes.length === 0) return '';
  const digits = [0];
  for (const byte of bytes) {
    let carry = byte;
    for (let i = 0; i < digits.length; i++) {
      carry += digits[i]! << 8;
      digits[i] = carry % 58;
      carry = (carry / 58) | 0;
    }
    while (carry > 0) {
      digits.push(carry % 58);
      carry = (carry / 58) | 0;
    }
  }
  let out = '';
  for (const byte of bytes) {
    if (byte === 0) out += '1';
    else break;
  }
  for (let i = digits.length - 1; i >= 0; i--) {
    out += BASE58_ALPHABET[digits[i]!]!;
  }
  return out;
}

export function decodeBase58(input: string): Uint8Array {
  if (!input) throw new Error('Empty base58 string');
  let leadingOnes = 0;
  while (leadingOnes < input.length && input[leadingOnes] === '1') {
    leadingOnes += 1;
  }
  const bytes: number[] = [];
  for (let idx = 0; idx < input.length; idx++) {
    const ch = input[idx]!;
    const val = BASE58_MAP.get(ch);
    if (val === undefined) throw new Error(`Invalid base58 character: ${ch}`);
    if (idx < leadingOnes) continue;
    let carry = val;
    for (let i = 0; i < bytes.length; i++) {
      carry += bytes[i]! * 58;
      bytes[i] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  const out = new Uint8Array(leadingOnes + bytes.length);
  for (let i = 0; i < bytes.length; i++) {
    out[leadingOnes + i] = bytes[bytes.length - 1 - i]!;
  }
  return out;
}

export function isValidSolanaAddress(address: string): boolean {
  try {
    return decodeBase58(address).length === 32;
  } catch {
    return false;
  }
}

export function verifyEd25519Signature(input: {
  address: string;
  message: string;
  signatureBase58: string;
}): boolean {
  try {
    const pubkeyBytes = decodeBase58(input.address);
    const sigBytes = decodeBase58(input.signatureBase58);
    if (pubkeyBytes.length !== 32 || sigBytes.length !== 64) return false;
    const spkiDer = Buffer.concat([ED25519_SPKI_PREFIX, pubkeyBytes]);
    const keyObj = crypto.createPublicKey({ key: spkiDer, format: 'der', type: 'spki' });
    return crypto.verify(null, Buffer.from(input.message, 'utf8'), keyObj, sigBytes);
  } catch {
    return false;
  }
}

export interface SessionClaims {
  sub: string; // wallet address
  mode: 'owner' | 'watch';
  iat: number;
  exp: number;
}

function base64UrlEncode(data: Buffer | string): string {
  return Buffer.from(data)
    .toString('base64')
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

function base64UrlDecode(str: string): Buffer {
  const padded = str.replaceAll('-', '+').replaceAll('_', '/') + '='.repeat((4 - (str.length % 4)) % 4);
  return Buffer.from(padded, 'base64');
}

export function signJwt(
  claims: Omit<SessionClaims, 'iat' | 'exp'>,
  secret: string,
  ttlSeconds = 3600,
): { token: string; expiresAt: string } {
  const now = Math.floor(Date.now() / 1000);
  const fullClaims: SessionClaims = {
    ...claims,
    iat: now,
    exp: now + ttlSeconds,
  };
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64UrlEncode(JSON.stringify(fullClaims));
  const signingInput = `${header}.${payload}`;
  const sig = base64UrlEncode(
    crypto.createHmac('sha256', secret).update(signingInput).digest(),
  );
  return {
    token: `${signingInput}.${sig}`,
    expiresAt: new Date(fullClaims.exp * 1000).toISOString(),
  };
}

export function verifyJwt(token: string, secret: string): SessionClaims | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, sig] = parts as [string, string, string];
  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', secret).update(`${header}.${payload}`).digest(),
  );
  const sigBuf = base64UrlDecode(sig);
  const expectedBuf = base64UrlDecode(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(base64UrlDecode(payload).toString('utf8')) as SessionClaims;
    const now = Math.floor(Date.now() / 1000);
    if (!parsed.sub || (parsed.mode !== 'owner' && parsed.mode !== 'watch')) return null;
    if (typeof parsed.exp !== 'number' || parsed.exp <= now) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function randomId(): string {
  return crypto.randomUUID();
}

export function randomNonce(): string {
  return crypto.randomBytes(16).toString('hex');
}
