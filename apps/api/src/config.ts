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
}

export function loadConfigFromEnv(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return {
    port: Number(env['PORT'] ?? 8080),
    databaseUrl: env['DATABASE_URL'] ?? 'file:./data/runway.db',
    jwtSecret: env['JWT_SECRET'] ?? 'dev-only-insecure-secret-change-me-32chars',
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
  };
}
