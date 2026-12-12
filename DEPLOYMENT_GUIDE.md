# Runway Treasury - Vercel Deployment Guide

## Overview
This repository deploys as a **single multi-service Vercel project** configured via the root `vercel.json`:
- `web` (`apps/web`): Next.js frontend routed at `/(.*)`
- `api` (`apps/api`): Node.js API routed at `/api/(.*)`

Because both services share the same origin, browser requests go directly to `/api/v1/...` without cross-origin CORS issues or separate API URLs.

---

## Step 1: Configure Vercel Project Settings
1. Import this repository in the [Vercel Dashboard](https://vercel.com/dashboard).
2. Leave **Root Directory** blank (repository root) and clear any custom Build/Output Directory overrides so `vercel.json` controls both services.
3. Under **Settings → Environment Variables**, configure:

| Variable | Required | Notes |
|----------|----------|-------|
| `JWT_SECRET` | Yes | Random secret >= 32 chars (`node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`) |
| `COINGECKO_API_KEY` | Optional | CoinGecko Pro/Analyst API key (falls back to Solana RPC + public CoinGecko spot prices if omitted) |
| `SOLANA_RPC_URL` | Optional | Defaults to `https://api.mainnet-beta.solana.com` |
| `VAPID_PUBLIC_KEY` | Optional | Web Push VAPID public key |
| `VAPID_PRIVATE_KEY` | Optional | Web Push VAPID private key |
| `VAPID_SUBJECT` | Optional | Defaults to `mailto:alerts@runwaytreasury.example` |
| `ALERT_INTERVAL_SECONDS` | Optional | Defaults to `300` |

> **Note on SQLite on Vercel:** On Vercel serverless, `apps/api` automatically writes SQLite state to `/tmp/runway.db` (ephemeral across cold starts). Use an external persistent database if you require durable multi-instance storage.

---

## Step 2: Deploy & Verify
Run `vercel dev` locally to test both services together, or deploy with:
```bash
vercel deploy --prod
```

Verify the health endpoint on your deployment domain:
```bash
curl -s https://your-project.vercel.app/api/v1/health
# {"ok":true,"service":"runway-api","timestamp":...}
```
