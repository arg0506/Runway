import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

export class WebhookValidationError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export function isPrivateIp(address: string): boolean {
  const version = isIP(address);
  if (version === 4) {
    const [a, b] = address.split('.').map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b! >= 16 && b! <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b! >= 64 && b! <= 127)
    );
  }
  if (version === 6) {
    const lower = address.toLowerCase();
    if (lower === '::' || lower === '::1') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
    if (/^fe[89ab]/.test(lower)) return true;
    if (lower.startsWith('::ffff:')) return isPrivateIp(lower.slice(7));
    return false;
  }
  return true;
}

export async function defaultResolveHost(hostname: string): Promise<string[]> {
  const rows = await lookup(hostname, { all: true });
  return rows.map((row) => row.address);
}

export async function assertSafeWebhookUrl(
  rawUrl: string,
  allowedHosts: string[],
  resolveHost?: (hostname: string) => Promise<string[]>,
): Promise<void> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new WebhookValidationError('INVALID_URL', 'Webhook URL must be valid.');
  }
  if (parsed.protocol !== 'https:') {
    throw new WebhookValidationError('INSECURE_URL', 'Webhook URL must use HTTPS.');
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local')
  ) {
    throw new WebhookValidationError(
      'PRIVATE_ADDRESS',
      'Webhook must not target localhost or a local domain.',
    );
  }
  if (allowedHosts.length > 0 && !allowedHosts.includes(hostname)) {
    throw new WebhookValidationError('HOST_NOT_ALLOWED', 'Webhook host is not allow-listed.');
  }
  if (isIP(hostname) !== 0 && isPrivateIp(hostname)) {
    throw new WebhookValidationError('PRIVATE_ADDRESS', 'Webhook must not target a private address.');
  }

  if (!resolveHost) {
    return;
  }

  let addresses: string[];
  try {
    addresses = await resolveHost(hostname);
  } catch {
    throw new WebhookValidationError('UNRESOLVABLE_HOST', 'Webhook host could not be resolved.');
  }
  if (addresses.length === 0 || addresses.some(isPrivateIp)) {
    throw new WebhookValidationError(
      'PRIVATE_ADDRESS',
      'Webhook must not resolve to a private address.',
    );
  }
}
