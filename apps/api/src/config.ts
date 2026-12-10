export interface AppConfig {
  port: number;
  databaseUrl: string;
  jwtSecret: string;
  siwsDomain: string;
  allowedOrigins: string[];
  coingeckoApiKey: string;
  coingeckoBaseUrl: string;
  solanaRpcUrl: string;
  swapApiBaseUrl: string;
  vapidPublicKey: string;
  vapidPrivateKey: string;
  vapidSubject: string;
  alertIntervalSeconds: number;
  webhookAllowedHosts?: string[];
}

export function loadConfigFromEnv(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const fallbackSecret = 'dev-only-insecure-secret-change-me-32chars';
  const jwtSecret = env['JWT_SECRET'] ?? '';
  const allowInsecure = env['ALLOW_INSECURE_DEV_SECRET'] === 'true';

  if (!allowInsecure && (jwtSecret.length < 32 || jwtSecret === fallbackSecret)) {
    throw new Error(
      'JWT_SECRET must be set to a random value of at least 32 characters. ' +
        "Generate one with: node -e \"console.log(require('crypto').randomBytes(48).toString('base64url'))\"",
    );
  }

  return {
    port: Number(env['PORT'] ?? 8080),
    databaseUrl: env['DATABASE_URL'] ?? 'file:./data/runway.db',
    jwtSecret: jwtSecret || fallbackSecret,
    siwsDomain: env['SIWS_DOMAIN'] ?? 'localhost:5173',
    allowedOrigins: (env['ALLOWED_ORIGINS'] ?? 'http://localhost:5173,http://127.0.0.1:5173')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    coingeckoApiKey: env['COINGECKO_API_KEY'] ?? '',
    coingeckoBaseUrl: env['COINGECKO_BASE_URL'] ?? 'https://pro-api.coingecko.com/api/v3',
    solanaRpcUrl: env['SOLANA_RPC_URL'] ?? 'https://api.mainnet-beta.solana.com',
    swapApiBaseUrl: env['SWAP_API_BASE_URL'] ?? 'https://lite-api.jup.ag/swap/v1',
    vapidPublicKey: env['VAPID_PUBLIC_KEY'] ?? '',
    vapidPrivateKey: env['VAPID_PRIVATE_KEY'] ?? '',
    vapidSubject: env['VAPID_SUBJECT'] ?? 'mailto:alerts@runwaytreasury.example',
    alertIntervalSeconds: Number(env['ALERT_INTERVAL_SECONDS'] ?? 300),
    webhookAllowedHosts: (env['WEBHOOK_ALLOWED_HOSTS'] ?? '')
      .split(',')
      .map((host) => host.trim().toLowerCase())
      .filter(Boolean),
  };
}
