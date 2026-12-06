# Runway Treasury

**Early-warning payroll runway and corrective action dashboard for Solana-native teams — built for the browser.**

> *"Connect or watch a Solana wallet. In seconds you see how many days of payroll you can fund — and what happens if SOL falls."*

Built for the **Long Tail Hackathon** (CoinGecko API × Superteam).

---

## What It Does

1. **Zero-setup onboarding:** Connect a browser wallet via **Solana Wallet Standard** (SIWS), paste any public address (or Squads vault) in **Watch-only** mode, or explore **Sample Data Mode** offline.
2. **Auto-detected obligations & revenue:** Scans 120 days of transfer history to detect recurring payroll, contractors, and inflows (`CV ≤ 0.25`, `±15%` amount consistency, `≥ 3` same-day payees tagged as Payroll), with a conservative `0.7×` trailing-90-day haircut on suggested revenue.
3. **Deterministic Runway & "Why?" transparency:** Separates **Stable runway** (stablecoins alone) from **Market runway** (including volatile holdings at market) and **Net runway**, with daily 90-day cash-flow projections and funded-through dates.
4. **Stress & Historical Replay:** Tests SOL/volatile drawdowns, expense spikes, and worst 7/30/90-day historical moves.
5. **Runway Guard & One-Click Corrective Fix:** Monitors policy thresholds (payroll lookahead, volatile exposure cap, 2-observation stablecoin depeg), delivers alerts via Web Push (VAPID) or optional HTTPS webhook, and builds sized Jupiter swaps (`simulateTransaction` guarded) plus `spendable_now`-guarded USDC/SOL payments signed directly by your browser wallet.

---

## Architecture

- [`packages/engine`](./packages/engine): Pure, zero-dependency TypeScript calculation and detection engine shared by backend and frontend.
- [`apps/api`](./apps/api): Node `v26` + `node:sqlite` REST API, SIWS ed25519 auth, CoinGecko Analyst caching proxy, Solana RPC fallback/simulation, Jupiter swap builder, and alert scheduler.
- [`apps/web`](./apps/web): Responsive React + TypeScript + Vite web app (desktop sidebar + mobile bottom nav + PWA Service Worker).

---

## How CoinGecko API Is Used

All CoinGecko requests go through the backend proxy ([`coingecko.ts`](./apps/api/src/coingecko.ts)) using `x-cg-pro-api-key` stored strictly in `.env` — never in the browser bundle.

| Feature | CoinGecko Endpoint | Notes |
|---|---|---|
| Wallet holdings, native SOL & USD valuation | `/onchain/wallets/{address}/balances?networks=solana` | Preserves `priceUsd: null` for unvalued tokens; falls back to Solana RPC + public spot prices when no Pro key is set |
| Parsed SPL token transfer history (120d) | `/onchain/networks/solana/wallets/{address}/transfers` | Feeds recurring obligation & revenue detection |
| Historical-replay stress (365d) | `/coins/{id}/market_chart/range` | Computes worst 7/30/90-day peak-to-trough drawdowns and 30d log-return volatility range |

All market-derived views attribute **Data by CoinGecko** ([brand.coingecko.com/resources/attribution-guide](https://brand.coingecko.com/resources/attribution-guide)) and explicitly note that runway metrics, policy statuses, and swap recommendations are computed by Runway Treasury.

---

## How Solana Is Used

- **Solana Wallet Standard + Sign-In With Solana (SIWS):** Client discovery via `@solana/wallet-adapter-react` (`wallets={[]}`), server-issued single-use 5-minute nonce bound to origin (`SIWS_DOMAIN`), ed25519 verification via `node:crypto` ([`crypto.ts`](./apps/api/src/crypto.ts)), and short-lived `owner` vs read-only `watch` JWTs.
- **Transaction Safety & Execution:** Sized volatile → stable swaps quoted via Jupiter ([`jupiter.ts`](./apps/api/src/jupiter.ts)) and simulated with Solana RPC `simulateTransaction` ([`solana.ts`](./apps/api/src/solana.ts)) before prompting the browser wallet. Supports native SOL and SPL USDC transfers (including Associated Token Account creation check) in [`PayDrawer.tsx`](./apps/web/src/components/PayDrawer.tsx), updating status only after on-chain `getSignatureStatuses` confirmation.

---

## Local Setup

Requirements: **Node.js ≥ 24** (tested on `v26.13.1` with native TypeScript & `node:sqlite`) and `npm`.

```bash
# 1. Install dependencies
npm install --legacy-peer-deps

# 2. Configure environment variables (placeholders in .env.example)
cp .env.example .env
# Edit .env and add your COINGECKO_API_KEY (and SOLANA_RPC_URL / JWT_SECRET)

# 3. Run unit, integration, and sample runtime tests
npm test

# 4. Run full build + release gate (secrets scan + attribution verification)
npm run release-gate

# 5. Start backend API (port 8080) and web UI (port 5173)
npm run dev:api
npm run dev:web
```

Open `http://localhost:5173/` (try **Launch Sample Treasury** immediately with zero API keys).

---

## Environment Variables

See [`.env.example`](./.env.example) for the complete list of backend (`PORT`, `DATABASE_URL`, `JWT_SECRET`, `SIWS_DOMAIN`, `ALLOWED_ORIGINS`, `COINGECKO_API_KEY`, `COINGECKO_BASE_URL`, `SOLANA_RPC_URL`, `SWAP_API_BASE_URL`, `VAPID_*`) and frontend (`VITE_API_BASE_URL`, `VITE_SOLANA_CLUSTER`, `VITE_MOCK_WALLET_ENABLED`) variables.

---

## Security & Privacy

- **Non-custodial:** Never asks for seed phrases or private keys; the browser wallet signs and submits all transactions.
- **Zero leaked secrets:** `COINGECKO_API_KEY` stays in backend `.env`; `npm run release-gate` scans `apps/web/dist` and source files for `CG-*`, `x-cg-pro-api-key`, and private key headers.
- **Privacy & deletion:** Stores only public wallet address, policy, obligations, revenues, alerts, push subscriptions, and optional webhook URL; one-click `DELETE /api/v1/account` deletes all stored records.

---

## Claims Verification Table

| Claim | Proof (File / Endpoint / Test) |
|---|---|
| Auto-detects recurring obligations & revenue | [`detection.ts`](./packages/engine/src/detection.ts) · `POST /api/v1/detect/refresh` · [`detection.test.ts`](./packages/engine/test/detection.test.ts) |
| Stable, Market & Net runway in days with "Why?" | [`cashflow.ts`](./packages/engine/src/cashflow.ts) · [`HomeView.tsx`](./apps/web/src/views/HomeView.tsx) · [`golden.test.ts`](./packages/engine/test/golden.test.ts) |
| Historical-replay & drawdown stress | [`stress.ts`](./packages/engine/src/stress.ts) · `GET /api/v1/treasury/stress/replay` · [`engine.test.ts`](./packages/engine/test/engine.test.ts) |
| Depeg & policy alerts with hysteresis | [`policy.ts`](./packages/engine/src/policy.ts) · [`scheduler.ts`](./apps/api/src/scheduler.ts) · [`api.test.ts`](./apps/api/test/api.test.ts) |
| One-click sized swap & guarded payments | [`sizing.ts`](./packages/engine/src/sizing.ts) · `POST /api/v1/actions/swap/*` · [`FixDrawer.tsx`](./apps/web/src/components/FixDrawer.tsx) · [`PayDrawer.tsx`](./apps/web/src/components/PayDrawer.tsx) |
| No custody / no leaked keys | [`auth.test.ts`](./apps/api/test/auth.test.ts) · [`release-gate.mjs`](./scripts/release-gate.mjs) |

---

## Known Limitations

- **Monitoring, not enforcement:** Single-wallet accounts cannot enforce spending caps on-chain; policy breaches raise alerts and sized recommendations rather than blocking external wallet transactions.
- **Market runway assumptions:** Ignores DEX conversion fees/slippage in the headline Market runway metric (quoted slippage and price impact are shown before executing any corrective swap).
- **Heuristic detection:** Auto-detection uses a 120-day transfer window and regularity thresholds; irregular or first-time obligations require manual confirmation or entry.
- **Submission placeholders:** Capture 2–4 screenshots, deploy `apps/web` + `apps/api` over HTTPS, and attach your public demo video link (≤ 3 minutes) before submitting.

---

## License

[MIT](./LICENSE)
