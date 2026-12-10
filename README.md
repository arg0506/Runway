# Runway Treasury

<div align="center">
  <img src="apps/web/public/runway-logo.svg" alt="Runway Treasury Logo" width="84" height="84" />
  <h1>Runway Treasury</h1>
  <p><strong>Separate liquid USDC from SOL volatility—so payroll never wakes up short.</strong></p>
  <p>
    Non-custodial on-chain payroll intelligence, stablecoin solvency monitoring,
    historical crash stress testing, and corrective swap sizing for
    Solana-native teams.
  </p>
</div>

---

## Table of Contents

1. [The Problem & Product Thesis](#1-the-problem--product-thesis)
2. [Product Screenshots](#2-product-screenshots)
3. [What Was Built From 1 Dec Onwards](#3-what-was-built-from-1-dec-onwards)
4. [System Architecture Diagram](#4-system-architecture-diagram)
5. [Deterministic Runway Engine Pipeline](#5-deterministic-runway-engine-pipeline)
6. [Authentication & Zero-Custody Access Flow](#6-authentication--zero-custody-access-flow)
7. [Alert & 2-Observation Depeg State Machine](#7-alert--2-observation-depeg-state-machine)
8. [Corrective Swap & Guarded Payout Sequence](#8-corrective-swap--guarded-payout-sequence)
9. [Reference Benchmark Scenario (§6.9 Golden Example)](#9-reference-benchmark-scenario-69-golden-example)
10. [How CoinGecko API Is Used](#10-how-coingecko-api-is-used)
11. [How Solana Is Used](#11-how-solana-is-used)
12. [Application Routes & API Endpoints](#12-application-routes--api-endpoints)
13. [Workspace Structure](#13-workspace-structure)
14. [Local Setup & Verification](#14-local-setup--verification)
15. [Security Fixes Applied (Audit Remediation)](#15-security-fixes-applied-audit-remediation)
16. [Attribution & Non-Custodial Guardrails](#16-attribution--non-custodial-guardrails)

---

## 1. The Problem & Product Thesis

Standard crypto portfolio trackers merge stablecoins (`USDC`, `USDT`) and volatile governance/native tokens (`SOL`, ecosystem assets) into a single comforting USD total. A multisig showing **$23,000** can look healthy on paper while holding only **$8,000** in spendable stablecoins—creating an invisible payroll failure 17 days later if SOL drops 30%.

**Runway Treasury** solves this cleanly:

- **Separates Stable Runway from Market Runway**: Measures how many days liquid allowlisted stablecoins (`USDC` / `USDT`, valued at observed CoinGecko spot price rather than assuming `$1.00`) cover recurring team payroll vs. total market reserves using a fixed constant `DAYS_PER_MONTH = 365.25 / 12` (`30.4375`).
- **Auto-Detects Recurring Burn & Payroll**: Scans up to 120 days of Solana SPL transfers, clusters repeating cadence (`CV <= 0.25`, median amount tolerance), and identifies multi-payee same-day runs as **Payroll**.
- **Pinpoints First Underfunded Date**: Projects daily inflows and obligations forward 90 days and flags payroll breaches within the `21`-day lookahead policy window.
- **Sizes Exact Corrective Actions**: Computes the exact volatile-to-USDC swap required to clear deficits and restore volatile exposure caps (`25%` default), routed through Jupiter v6 under strict `50 bps` slippage caps and preserving a `0.05 SOL` fee reserve.

---

## 2. Product Screenshots

| Landing Hero & Abstract Brand Navigation | Treasury Overview & Asset Holdings |
| :---: | :---: |
| ![Landing Hero](apps/web/public/screenshots/landing-hero.png) | ![Overview Dashboard](apps/web/public/screenshots/overview-dashboard.png) |

| Stress Lab (−30% Shock & CoinGecko Replay) | Runway Guard & Jupiter Corrective Swap Drawer |
| :---: | :---: |
| ![Stress Lab](apps/web/public/screenshots/stress-lab.png) | ![Runway Guard Swap](apps/web/public/screenshots/runway-guard.png) |

---

## 3. What Was Built From 1 Dec Onwards

- **Deterministic Runway Engine (`@runway/engine`)**: Implemented split Stable vs. Market runway valuation (`30.4375 d/mo`), 120-day recurring transfer detection (`CV <= 0.25`), 90-day daily cash-flow projection with `spendable_now` float protection, −30%/−50% drawdown stress modeling, historical CoinGecko peak-to-trough replay, and exact corrective swap sizing (`20` unit & §6.9 golden tests).
- **CoinGecko Pro Proxy, SIWS Auth & Alert Scheduler (`apps/api`)**: Built the Node.js REST API + SQLite persistence layer keeping `x-cg-pro-api-key` strictly server-side with Solana RPC fallback, Ed25519 Sign-In With Solana (SIWS) + Watch-only JWT modes, Jupiter v6 quote/build orchestration, 2-observation depeg checks, 5% hysteresis, and VAPID Web Push alerts (`11` integration/auth/push tests).
- **Web App, Technical Docs & Responsive UI (`apps/web`)**: Shipped the landing page with orbital hero artwork, separate `/docs` architecture page with interactive SVG diagrams, Wallet-Standard connect flow with 6-coin orbital ring, inline SPL token `AssetLogo` set (`SOL`, `USDC`, `USDT`, `JUP`, `mSOL`, `JitoSOL`, `PYUSD`, `BONK`, plus live CoinGecko `logoUrl` support), abstract `R` monogram branding, mobile compatibility (`375px`+), and clickable `Data by CoinGecko` attributions across views.
- **Performance & Release Hardening**: Split wallet/Solana client bundles into the `(dashboard)` route group (cutting landing First Load JS to `107 kB`), self-hosted `.woff2` fonts and responsive WebP hero imagery, added `robots.txt` + semantic landmarks + WCAG AA contrast fixes (`Lighthouse: 98 Performance / 100 Accessibility / 100 Best Practices / 100 SEO`), and verified `release-gate`.

---

## 4. System Architecture Diagram

All CoinGecko Analyst keys remain strictly behind the backend Node.js proxy (`apps/api`). Both the backend scheduler and Next.js frontend share one pure deterministic TypeScript core (`@runway/engine`).

```mermaid
flowchart TD
    subgraph Client["Next.js 14 Web App (apps/web · :5173)"]
        L["Landing Page (/)"]
        C["Connect / Watch / Sample (/app)"]
        O["Overview (/overview)"]
        OB["Obligations (/obligations)"]
        ST["Stress Lab (/stress)"]
        GU["Runway Guard (/guard)"]
        ENG_FE["@runway/engine (Browser Simulation)"]
        SW["Service Worker (sw.js · VAPID Push)"]
    end

    subgraph API["Backend Server & Proxy (apps/api · :8080)"]
        HTTP["REST API & Auth Middleware (server.ts / app.ts)"]
        PROXY["CoinGecko Proxy + Response Cache (coingecko.ts)"]
        SOL_SVC["Solana RPC & Solana Pay Reader (solana.ts)"]
        JUP_SVC["Jupiter Swap Quoter & Builder (jupiter.ts)"]
        SCH["Background Alert Scheduler (scheduler.ts)"]
        PUSH["Pure Node ES256 / RFC 8291 Web Push (webpush.ts)"]
        ENG_BE["@runway/engine (Shared Core)"]
        DB[("SQLite State Store (runway.db)")]
    end

    subgraph External["External Ecosystem Providers"]
        CG["CoinGecko Analyst API (pro-api.coingecko.com)"]
        RPC["Solana Mainnet RPC"]
        JUP["Jupiter Aggregator (lite-api.jup.ag/swap/v1)"]
    end

    L --> C
    C --> O & OB & ST & GU
    O & OB & ST & GU --> ENG_FE
    O & OB & ST & GU -->|JWT Bearer| HTTP
    HTTP --> PROXY & SOL_SVC & JUP_SVC & ENG_BE
    HTTP <--> DB
    SCH --> ENG_BE & DB & PUSH
    PUSH -->|Encrypted Push| SW
    PROXY -->|x-cg-pro-api-key| CG
    SOL_SVC --> RPC
    JUP_SVC --> JUP
```

---

## 5. Deterministic Runway Engine Pipeline

Every valuation, detection heuristic, runway forecast, stress shock, and swap sizing calculation runs deterministically inside `packages/engine/src`.

```mermaid
flowchart LR
    A["Wallet Balances & 120d Transfers"] --> B["Valuation Filter (valuation.ts)"]
    B -->|"Null valueUsd isolated"| B1["Flag priceUnavailable Tokens"]
    B -->|"Allowlisted Mints"| C["Liquid Stables (USDC / USDT)"]
    B -->|"Non-Stable Tokens"| D["Volatile Holdings"]

    A --> E["Obligation & Revenue Detector (detection.ts)"]
    E -->|"Groups >= 3 tx, CV <= 0.25"| F["Confirmed Outflows & 0.7x Revenue"]

    C & D & F --> G["90-Day Daily Projection (cashflow.ts)"]
    G --> H["Stable Runway vs Market Runway (30.4375 d/mo)"]
    H -->|"Payroll Risk or Cap Breach"| I["Swap Sizer & Policy Guard (sizing.ts / policy.ts)"]
    D & F --> J["-30% / -50% Shock & 7d/30d/90d Replay (stress.ts)"]
```

---

## 6. Authentication & Zero-Custody Access Flow

Runway never asks for seed phrases or custodial signing keys. Teams can inspect any public vault read-only (**Watch Mode**), sign in cryptographically with **Sign-In With Solana (SIWS)**, or explore the deterministic **Interactive Sample** offline.

```mermaid
sequenceDiagram
    actor User
    participant Web as Next.js Client
    participant Wallet as Phantom / Solflare
    participant API as Backend API (:8080)

    alt Owner Mode (SIWS ed25519)
        User->>Web: Click "Connect & Sign In"
        Web->>API: POST /api/v1/auth/nonce
        API-->>Web: One-time domain-bound nonce (TTL)
        Web->>Wallet: signMessage(SIWS statement + nonce)
        Wallet-->>Web: Detached ed25519 signature
        Web->>API: POST /api/v1/auth/verify
        API-->>Web: Signed Owner JWT (read + swap/pay actions)
    else Watch-Only Mode
        User->>Web: Paste Solana / Squads address
        Web->>API: POST /api/v1/auth/watch
        API-->>Web: Read-Only JWT (actions strictly blocked)
    else Interactive Demo Mode
        User->>Web: Launch §6.9 Sample
        Web->>Web: Run computeSampleState() via @runway/engine
    end
```

---

## 7. Alert & 2-Observation Depeg State Machine

False-positive flickers are suppressed using a **2-observation depeg rule**, **5% recovery hysteresis**, a **6-hour alert cooldown**, and a **24-hour VAPID Web Push reminder cap** (`packages/engine/src/constants.ts`, `apps/api/src/scheduler.ts`).

```mermaid
stateDiagram-v2
    [*] --> Healthy
    Healthy --> Watch: Volatile share above 25% or 1st depeg check >= 50 bps
    Watch --> Critical: Payroll gap within 21d or 2 consecutive depeg checks >= 200 bps
    Watch --> Healthy: Deficit cleared with 5% hysteresis margin
    Critical --> Watch: Corrective swap restores runway above 21d
    Critical --> Healthy: Full policy cap and peg restored
```

---

## 8. Corrective Swap & Guarded Payout Sequence

Swaps and payouts are **simulated before wallet signing**, enforcing fee reserves (`0.05 SOL`) and slippage bounds (`50 bps` max). Confirmed actions trigger immediate alert re-evaluation and push state synchronization.

```mermaid
sequenceDiagram
    actor Signer
    participant UI as Guard / Overview Drawer
    participant API as Backend Proxy (:8080)
    participant JUP as Jupiter Aggregator
    participant Chain as Solana Mainnet
    participant Push as VAPID Push Scheduler

    Signer->>UI: Open Corrective Action ("Fix Shortfall")
    UI->>API: POST /api/v1/actions/swap/quote
    API->>JUP: Request SOL -> USDC route (slippage <= 50 bps)
    JUP-->>API: Quote + Price Impact check
    API-->>UI: Preview post-swap Stable Runway & Alert downgrade
    Signer->>UI: Confirm & Sign
    UI->>API: POST /api/v1/actions/swap/build
    API-->>UI: Serialized unsigned transaction
    UI->>Signer: Wallet approval & broadcast
    Signer->>Chain: Submit signed transaction
    UI->>API: Notify completion / POST /api/v1/payments
    API->>Push: Re-run alert check & clear resolved alert
```

---

## 9. Reference Benchmark Scenario (§6.9 Golden Example)

The deterministic math across `@runway/engine` and the interactive demo workspace (`computeSampleState`) validates against the §6.9 golden scenario (`packages/engine/test/golden.test.ts`):

| Metric | Baseline (`$8k USDC + 100 SOL @ $150`) | `SOL -30%` Shock (`SOL @ $105`) | After `$9,250` Corrective Swap |
| :--- | :--- | :--- | :--- |
| **Total Treasury** | `$23,000.00` | `$18,500.00` | `$23,000.00` *(before fees)* |
| **Stable Runway (`30.4375d/mo`)** | `18.2 days` *(0.60 mo)* | `18.2 days` *(unchanged)* | `39.3 days` *(1.29 mo)* |
| **Market Runway** | `52.4 days` *(1.72 mo)* | `42.1 days` *(1.38 mo)* | `52.4 days` *(1.72 mo)* |
| **Volatile Exposure** | `65.2%` *(over 25% cap)* | `56.8%` *(over 25% cap)* | `25.0%` *(cap restored)* |
| **First Underfunded Day** | `Day +17` *(-$4,500)* | `Day +17` *(-$4,500)* | `Day +31` *(cleared from 21d)* |
| **Guard Status** | `Action needed (Critical)` | `Action needed (Critical)` | `Watch` |

---

## 10. How CoinGecko API Is Used

All requests to CoinGecko are routed server-side through [apps/api/src/coingecko.ts](apps/api/src/coingecko.ts) using `x-cg-pro-api-key` from `.env` (never bundled into `apps/web`).

| Purpose | CoinGecko Endpoint | How Runway Uses It |
| :--- | :--- | :--- |
| **Wallet Holdings & Spot Prices** | `/onchain/wallets/{address}/balances?networks=solana` | Normalizes native SOL (`11111111111111111111111111111111`) and top 50 SPL tokens; treats null `value_usd` safely as unpriced (`priceUnavailable`). |
| **Observed Stablecoin Peg** | `/onchain/wallets/{address}/balances` & `/simple/price` | Values `USDC` and `USDT` at **live observed market price** rather than `$1.00`, driving 2-observation depeg detection (`50 bps` warning / `200 bps` critical). |
| **120-Day Burn Discovery** | `/onchain/networks/solana/wallets/{address}/transfers` | Feeds the recurring outflow/inflow clustering engine to detect payroll schedules and contributor invoices. |
| **Historical Crash Replay** | `/coins/{id}/market_chart/range` & `/market_chart` | Computes actual worst peak-to-trough 7d, 30d, and 90d drawdowns (`stress.ts`) to replay historical crypto crashes against current reserves. |

When `COINGECKO_API_KEY` is omitted in offline/development runs, the backend cleanly falls back to Solana RPC balance inspection paired with public fallback pricing without leaking Pro headers.

---

## 11. How Solana Is Used

1. **On-Chain Treasury & Vault Reading ([apps/api/src/solana.ts](apps/api/src/solana.ts))**: Reads SPL token balances, mint metadata (`EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v` USDC, `Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB` USDT, wrapped/native SOL), and validates 32-byte Base58 Solana addresses including addresses with leading `1`s.
2. **Wallet Standard SIWS Auth ([apps/api/src/crypto.ts](apps/api/src/crypto.ts))**: Verifies ed25519 detached signatures against domain-bound nonces with strict expiry and replay protection.
3. **Jupiter Rebalance Swaps ([apps/api/src/jupiter.ts](apps/api/src/jupiter.ts))**: Builds deficit-sized SOL/volatile -> USDC swap transactions via `lite-api.jup.ag/swap/v1` while enforcing `maxSwapSlippageBps = 50` and `feeReserveSol = 0.05`.
4. **Solana Pay Disbursements ([SolanaPayDrawer.tsx](apps/web/src/components/SolanaPayDrawer.tsx))**: Generates guarded Solana Pay transfer requests paired with `spendable_now` payroll checks.

---

## 12. Application Routes & API Endpoints

### Next.js Frontend Routes (`apps/web/src/app`)

| Route | Screen | Description |
| :--- | :--- | :--- |
| `/` | [LandingView.tsx](apps/web/src/views/LandingView.tsx) | Product hero, token cloud, isometric stat highlights, 4-step interactive showcase, FAQ, and CoinGecko attribution footer. |
| `/docs` | [DocsSection.tsx](apps/web/src/components/DocsSection.tsx) | Dedicated technical documentation with interactive architecture, engine, SIWS, depeg, Jupiter, and §6.9 benchmark diagrams. |
| `/app` | [ConnectView.tsx](apps/web/src/views/ConnectView.tsx) | Wallet-Standard connector with SIWS login, Watch-Only address entry, and §6.9 Interactive Sample launch. |
| `/overview` | [HomeView.tsx](apps/web/src/views/HomeView.tsx) | Policy telemetry bar, dual runway cards, 90-day cash-flow chart, SPL asset logos & holdings ledger, brief, and CSV export. |
| `/obligations` | [ObligationsView.tsx](apps/web/src/views/ObligationsView.tsx) | Auto-detected payroll/burn review queue, confirmation toggles, manual obligations, revenue streams, and Solscan links. |
| `/stress` | [StressView.tsx](apps/web/src/views/StressView.tsx) | Custom SOL drawdowns (`-30%`, `-50%`) and 7d/30d/90d CoinGecko historical crash replay. |
| `/guard` | [GuardView.tsx](apps/web/src/views/GuardView.tsx) | Depeg alerts, 21-day payroll lookahead breaches, swap sizing drawer, guarded payouts, Solana Pay URI, and Web Push setup. |

### REST API Endpoints (`apps/api/src/app.ts`)

| Endpoint | Methods | Purpose |
| :--- | :--- | :--- |
| `/health` | `GET` | Service health check |
| `/api/v1/sample` | `GET` | §6.9 deterministic reference treasury snapshot |
| `/api/v1/auth/{nonce,verify,watch}` | `POST` | SIWS nonce challenge, ed25519 verification, & watch-only JWT issuance |
| `/api/v1/wallet/overview` | `GET` | Proxied CoinGecko balances + price freshness & quality flags |
| `/api/v1/treasury/runway` | `GET` | Stable/Market/Net runway & 90-day daily projection |
| `/api/v1/treasury/{stress-test,stress/replay}` | `POST`, `GET` | Token shock simulation & historical CoinGecko replay |
| `/api/v1/detect/refresh` | `POST` | 120-day SPL transfer scan & recurring obligation detection |
| `/api/v1/{obligations,revenues}` | `GET`, `POST` | Manage confirmed payroll, recurring burn, & incoming revenue (`0.7x`) |
| `/api/v1/{alerts,policy}` | `GET`, `PUT` | Active Runway Guard alerts, hysteresis state, & threshold configuration |
| `/api/v1/subscriptions/{push,push/vapid-key,webhook}` | `GET`, `POST`, `PUT` | VAPID Web Push registration & webhook alert settings |
| `/api/v1/actions/swap/{quote,build}` | `POST` | Jupiter swap quote sizing & unsigned transaction generation |
| `/api/v1/payments` | `POST` | Guarded payroll disbursement validation & execution |
| `/api/v1/account` | `DELETE` | One-click deletion of all persisted workspace account data |

---

## 13. Workspace Structure

```text
Runway/
├ packages/engine/        # Pure deterministic TypeScript core (@runway/engine)
│   ├── src/              # valuation, detection, cashflow, stress, sizing, report, sample
│   └── test/             # 20 unit, property, & §6.9 golden tests
├ apps/api/               # Node.js API, CoinGecko proxy & Web Push scheduler (@runway/api)
│   ├── src/              # app, server, coingecko, solana, jupiter, webpush, scheduler, db
│   └── test/             # 11 integration, auth/SIWS, & VAPID push tests
├ apps/web/               # Next.js 14 App Router UI (@runway/web · output: 'export')
│   ├── public/           # manifest.webmanifest, sw.js, runway-logo.svg, robots.txt, fonts/, images/, screenshots/
│   ├── src/app/          # App Router routes (/, /docs, plus (dashboard) group: /app, /overview, /obligations, /stress, /guard)
│   ├── src/components/   # BrandLogo, AssetLogo, DocsSection, DocsDiagrams, LandingArtAssets, TreasuryCoinRing, Drawers, Charts
│   ├── src/views/        # Page views (LandingView, ConnectView, HomeView, ObligationsView, StressView, GuardView)
│   └── test/             # Offline sample & swap preview tests
├ scripts/
│   ├── e2e-live.mjs      # 11-stage live HTTP E2E verification + built PWA check
│   └── release-gate.mjs  # Secret scan, Pro-header leak guard, attribution check, .env check
└ .env.example            # Safe environment template
```

---

## 14. Local Setup & Verification

### Prerequisites

- **Node.js `>= 20`** and **npm**
- A **CoinGecko Analyst API key** (optional for Watch/Sample fallback; required for live CoinGecko Pro endpoints)

### 1. Install & Configure Environment

```bash
npm install
cp .env.example .env
```

Populate `COINGECKO_API_KEY`, `JWT_SECRET`, and (optionally) `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` in `.env` (gitignored). Frontend variables use the `NEXT_PUBLIC_*` prefix and never include secret keys.

### 2. Run Development Servers

Start both the API server (`:8080`) and the Next.js frontend (`:5173`) in separate terminals:

```bash
# Terminal 1 — Backend API & Proxy (:8080)
npm run dev:api

# Terminal 2 — Next.js App (:5173)
npm run dev:web
```

### 3. Run Full Build, Tests, E2E & Release Gate

```bash
npm run release-gate
```

`release-gate` runs cleanly end-to-end:

- `npm run build` (`tsc --noEmit && next build`, static export of 9 pages into `apps/web/dist`)
- `npm test` (`20` engine tests + `14` API tests + `1` web test — `35/35` passing)
- `npm run e2e` (`11`-stage live HTTP E2E + built PWA artifact verification)
- `node scripts/release-gate.mjs` (verifies zero leaked `CG-*` keys or `x-cg-pro-api-key` headers in client JS, verifies `"Data by CoinGecko"` and `"computed by Runway Treasury"` strings, and validates `.env.example` placeholders)

---

## 15. Security Fixes Applied (Audit Remediation)

This project underwent a comprehensive security audit, and the following fixes (F1–F13 + F2 + F8) have been applied. See `README-FIXES.md` for the complete audit spec with line-by-line patches and tests.

### F1 — Owner-Only Auth on Mutating Routes ✅

**What's wrong:** `POST /api/v1/auth/watch` minted tokens for any address without signature validation. Watch tokens were accepted by 14 mutating endpoints including `DELETE /account`, `PUT /policy`, alert dismiss, push subscribe, webhook set, obligation/revenue writes — confirmed live with a probe returning `200`/`201`, and one probe wiped the account.

**Fix:** Changed `requireAuth(req.headers)` → `requireAuth(req.headers, 'owner')` on all 14 mutating routes. Watch tokens now receive `403` on any write operation.

**Affected routes:**
- `POST /api/v1/detect/refresh`
- `POST /api/v1/obligations`
- `POST /api/v1/obligations/:id/confirm`
- `PUT/DELETE /api/v1/obligations/:id`
- `POST /api/v1/revenues`
- `POST /api/v1/revenues/:id/confirm`
- `PUT/DELETE /api/v1/revenues/:id`
- `POST /api/v1/alerts/:id/dismiss`
- `PUT /api/v1/policy`
- `POST /api/v1/subscriptions/push`
- `DELETE /api/v1/subscriptions/push/:id`
- `PUT /api/v1/subscriptions/webhook`
- `DELETE /api/v1/account`

### F2 — Watch-Mode Data Privacy ✅

**What's wrong:** Watch sessions could read stored obligations, revenues, policy, and webhook config keyed to any wallet address. This leaked another wallet's private payroll data to public viewers.

**Fix:** Watch sessions now receive **empty stored data + default policy**. Live on-chain snapshots still work in watch mode. Frontend (`TreasuryContext.tsx`) was updated to skip fetching stored data when `mode === 'watch'`.

**Result:** `GET /obligations`, `GET /alerts`, `GET /policy`, `GET /subscriptions/webhook` all return `403` for watch tokens, while owner tokens read/write normally.

### F3 — JWT Secret Fail-Fast ✅

**What's wrong:** Insecure default `JWT_SECRET = 'dev-only-insecure-secret-change-me-32chars'` was used if not set in `.env`. Any node_modules install could generate valid tokens with the known secret.

**Fix:** `loadConfigFromEnv()` now **throws** if `JWT_SECRET` is missing, weaker than 32 chars, or equal to the insecure default (unless `NODE_ENV=test`). Server will not start with insecure defaults.

### F7 — Balance Guard for All Assets ✅

**What's wrong:** Payment balance check only applied to `USDC`, allowing unrestricted spending of other assets (SOL, mSOL, etc.) without verifying held balance.

**Fix:** Every asset now checks `amount > availableUnits` before deduction. USDC also keeps the original `amountUsd > spendableNowUsd` check. Over-spend throws `422 INSUFFICIENT_BALANCE`.

### F8 — Webhook SSRF + HMAC Signing ✅

**What's wrong:** `PUT /api/v1/subscriptions/webhook` accepted any `https://` URL including `localhost`/`127.0.0.1`, creating an SSRF vector. Scheduler deliveries had no HMAC signature, so anyone could forge webhook alerts.

**Fix:**
- **HTTPS-only + private-IP blocking**: `localhost`/`127.0.0.1`/link-local addresses blocked via DNS resolution + `isPrivateIp()` check
- **Host allowlist**: Optional `WEBHOOK_ALLOWED_HOSTS` env var
- **Per-wallet HMAC secret**: `db.getOrCreateWebhookSecret()` generates 32-byte hex secret; every delivery includes `x-runway-signature: sha256=<hex>`
- **DNS rebinding protection**: Resolves hostname IPs and rejects any that are private

### F11 — 64 KB Body Cap ✅

**What's wrong:** No request body size limit, enabling DoS via oversized POST bodies.

**Fix:** Added 64 KB (`64 * 1024` bytes) body cap. Requests exceeding `413 PAYLOAD_TOO_LARGE`.

### F12 — 500 Error Masking ✅

**What's wrong:** 500 responses leaked raw `err.message` to clients, exposing internal stack traces and system details.

**Fix:** Server now `console.error('[runway-api] unhandled error', err)` and returns generic `"Internal server error."` to clients. Raw details never leave the server process.

### F13 — Base64url Signature Comparison ✅

**What's wrong:** `verifyJwt` compared JWT signature strings as UTF-8 text, which is vulnerable to encoding attacks and not constant-time.

**Fix:** Signatures now decoded via `base64UrlDecode()` → `Buffer.from(sig, 'base64url')` → byte-level comparison.

---

## 16. Attribution & Non-Custodial Guardrails

- **Data Attribution**: Market pricing, balances, transfer streams, and historical candles are **[Data by CoinGecko](https://www.coingecko.com)**, linked with CoinGecko attribution badges wherever CoinGecko data is displayed (`HomeView`, `ObligationsView`, `StressView`, `WhyDrawer`, `SettingsDrawer`, and `LandingView`).
- **Computed Metrics Disclosure**: All runway days, underfunded breach dates, stress outcomes, burn classifications, and alert severities are **Runway metrics computed by Runway Treasury** (our proprietary formulas, not CoinGecko API fields).
- **Security Guarantee**: API keys stay exclusively in `.env` on the server proxy; clients never handle `x-cg-pro-api-key`; no private keys or seed phrases are ever requested or stored; users can delete all stored session data at any time via `DELETE /api/v1/account`.
- **Release Gate**: `node scripts/release-gate.mjs` runs on CI/CD to verify:
  - Client bundle is clean of hardcoded `CG-*` keys or `x-cg-pro-api-key` headers
  - Repo source files are clean of accidental live keys
  - Built bundle includes `"Data by CoinGecko"` attribution string
  - Built bundle includes `"computed by Runway Treasury"` disclaimer
  - `.env.example` has `COINGECKO_API_KEY=replace-with-your-key` placeholder

---

## 17. Local Setup & Verification (Quick Start)

```bash
# 1. Install
npm install

# 2. Copy env (created with placeholders)
cp .env.example .env
# Edit .env: set COINGECKO_API_KEY, JWT_SECRET, VAPID keys if desired

# 3. Start servers
# Terminal 1:
npm run dev:api     # -> http://localhost:8080
# Terminal 2:
npm run dev:web     # -> http://localhost:5173
```

### Verify

```bash
# Health check
curl http://127.0.0.1:8080/health
# {"ok":true,"service":"runway-api",...}

# Frontend
curl http://127.0.0.1:5173/
# Serves Connect wallet page (SPA)

# Release gate (full verification)
node scripts/release-gate.mjs   # PASSED
npm test                        # 35/35 pass
npm run e2e                     # 11-stage E2E PASSED
```

---

## Development Workflow

```bash
# Run tests
npm test              # engine + API + web tests

# Build static export
npm run build         # tsc --noEmit && next build

# Run E2E verification
npm run e2e           # 11-stage live HTTP E2E + PWA artifacts

# Release gate (secrets + attribution check)
node scripts/release-gate.mjs

# Lint / type check
npm run build         # tsc --noEmit
```

---

## Project Conventions

- **Monorepo**: `packages/engine` (shared core) + `apps/api` + `apps/web`
- **API**: Node.js + Express-style handler via `app.ts`; `output: 'export'` (static)
- **Database**: SQLite (`runway.db`) via `DatabaseSync` from `node:sqlite`
- **Auth**: SIWS (ed25519) for owner mode; watch-only JWT for public reads
- **Payments**: Jupiter v6 SOL→USDC swaps; `50 bps` slippage cap; `0.05 SOL` fee reserve
- **Push**: VAPID Web Push via `webpush` package; per-wallet HMAC signed alerts
- **Env**: All secrets in `.env` (gitignored); `.env.example` committed with placeholders
- **Attribution**: `"Data by CoinGecko"` must appear in built bundle; `"computed by Runway Treasury"` disclaimer also required

---

## License

MIT. Non-custodial. Built for Solana-native treasury teams.

---

## Contact / Support

- Open issues on the repo
- `#runway` on Discord (if applicable)
- Email: team@runwaytreasury.example (VAPID subject placeholder)