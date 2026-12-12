import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createApp } from './app.ts';
import { loadConfigFromEnv } from './config.ts';
import { startAlertScheduler } from './scheduler.ts';

function loadLocalEnv(): void {
  if (process.env['VERCEL'] === '1' || typeof process.loadEnvFile !== 'function') {
    return;
  }
  const candidates = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), '../../.env'),
  ];
  for (const envPath of candidates) {
    if (fs.existsSync(envPath)) {
      process.loadEnvFile(envPath);
      break;
    }
  }
}

loadLocalEnv();
const config = loadConfigFromEnv();
const app = createApp(config);

export default async function handler(
  req: http.IncomingMessage,
  res: http.ServerResponse,
): Promise<void> {
  await app.handleNodeRequest(req, res);
}

if (process.env['VERCEL'] !== '1') {
  const server = http.createServer((req, res) => {
    void app.handleNodeRequest(req, res);
  });

  const schedulerTimer = startAlertScheduler({
    intervalSeconds: config.alertIntervalSeconds,
    db: app.db,
    coingecko: app.coingecko,
    config,
  });
  schedulerTimer.unref?.();

  server.listen(config.port, () => {
    console.log(`Runway Treasury API listening on http://localhost:${config.port}`);
  });

  process.on('SIGINT', () => {
    clearInterval(schedulerTimer);
    server.close();
  });
}
