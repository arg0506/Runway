#!/bin/bash
# Runway Treasury Vercel Deployment Helper
# Deploys the multi-service Vercel project defined in ./vercel.json

set -euo pipefail

echo "Starting Runway Treasury Vercel Deployment..."

if ! command -v vercel &> /dev/null; then
  echo "Vercel CLI not found. Install it with: npm i -g vercel"
  exit 1
fi

echo "Ensure these environment variables are configured in your Vercel project:"
echo "  JWT_SECRET               (random >= 32-char string)"
echo "  COINGECKO_API_KEY        (optional; leave unset for RPC fallback)"
echo "  VAPID_PUBLIC_KEY         (optional; Web Push public key)"
echo "  VAPID_PRIVATE_KEY        (optional; Web Push private key)"
echo "  VAPID_SUBJECT            (e.g. mailto:alerts@runwaytreasury.example)"
echo "  ALERT_INTERVAL_SECONDS   (e.g. 300)"
echo ""

vercel deploy --prod
