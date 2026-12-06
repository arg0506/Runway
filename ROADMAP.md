# Runway Treasury — Engineering Roadmap (Browser-Based Web App)

> Reference specification: [runway-treasury-project-documentation-v2.md](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md) (v2.1, Browser-Based Edition).

---

## 1. Chosen Stack & Repository Layout

A single **TypeScript monorepo (`pnpm` workspaces)** allows the pure calculation engine, types, and validation schemas to be shared identically between the Fastify backend and the React browser client—eliminating calculation drift between backend alerts and frontend "Why?" / Stress simulations.

```text
runway/
├── packages/
│   └── engine/              # Pure, dependency-free TS engine (valuation, detection, runway, cash-flow, stress, swap sizing, policy)
├── apps/
│   ├── api/                 # Node.js + Fastify + Postgres/SQLite + SIWS auth + CoinGecko/Solana proxies + Web Push scheduler
│   └── web/                 # React + TypeScript + Vite + Tailwind + Solana Wallet Standard + PWA Service Worker
├── .env.example             # Placeholder environment variables only
├── README.md                # Setup, claims table, attribution, security notes
└── ROADMAP.md               # This build plan
```

---

## 2. Phase Breakdown

### Phase 0 — Day-1 Verification & Monorepo Bootstrap
**Goal:** Resolve all external `[VERIFY]` dependencies before writing feature code and scaffold the monorepo.

- **Tasks:**
  1. Verify CoinGecko API plan tier, Solana token-price batch endpoint, historical daily/OHLC endpoint availability, rate limits, and attribution text ([§10](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L291-L303), [§22](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L548-L559)).
  2. Verify Solana RPC & parsed transfer history provider (e.g., Helius Enhanced Transactions vs. raw RPC) for 120-day transfer history lookback ([§5.1](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L113-L115)).
  3. Verify Jupiter Swap API quote/swap-instructions endpoints, rate limits, and fee reserve (`0.05 SOL`).
  4. Verify curated public treasury addresses for watch-only demos and confirm demo wallet balances/activity.
  5. Initialize `pnpm` workspaces (`packages/engine`, `apps/api`, `apps/web`), TypeScript configs, Vitest, ESLint/Prettier, and `.env.example` (placeholders only).
- **Exit Gate:** `pnpm test` and `pnpm build` succeed on the empty workspace; all Day-1 API keys tested locally in `.env` (gitignored).

---

### Phase 1 — Pure Calculation & Detection Engine (`packages/engine`) · **P0**
**Goal:** Build and lock down every deterministic formula in pure, network-free, UI-free TypeScript.

- **Modules to build:**
  - `constants.ts` — `DAYS_PER_MONTH = 30.4375`, frequency multipliers (`4.3482`, `2.1741`, `1`, `1/3`), default policy thresholds ([§6.2](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L145-L148), [§7](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L207-L225)).
  - `valuation.ts` — `amount × price_usd`; missing prices yield `null` + data-quality flag; stablecoins valued at observed price; separate `STABLE`, `VOLATILE`, `TOTAL`, and `volatile_exposure_pct` ([§6.1](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L142-L144), [§6.3](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L149-L153)).
  - `runway.ts` — `gross_burn`, `expected_revenue` (`0.7 ×` trailing-90-day average), `net_burn`, **Stable runway**, **Market runway**, **Net runway**, `payroll_coverage` ([§6.4–§6.6](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L154-L169)).
  - `cashflow.ts` — 90-day daily simulation producing `stable_series`, `market_series`, `underfunded_date`s, and per-day event logs for "Why?" panels ([§6.7](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L170-L177)).
  - `stress.ts` — price/revenue/expense shock re-simulation + historical peak-to-trough 7/30/90-day replay + parametric `σ_daily` range ([§8](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L228-L246)).
  - `sizing.ts` — corrective swap sizing (`sell_usd`, `remaining_gap`, `burn_reduction_needed`, `spendable_now`) and before/after metric computation ([§6.8](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L178-L185), [§9.3](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L270-L282)).
  - `detection.ts` — outgoing payment & incoming revenue recurrence detector (`≥ 3` transfers, `CV ≤ 0.25`, `±15%` median amount, confidence labels, ≥ 3 same-day payees → `Payroll (suggested)`) ([§5](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L111-L135)).
  - `policy.ts` — alert evaluation, severity classification (`Healthy / Watch / Action needed / Insufficient data`), hysteresis (5%), cooldown (6 h), depeg deviation (`bps`) ([§7](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L207-L225), [§9.1](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L251-L263), [§9.4](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L283-L285)).
  - `sample.ts` — golden sample treasury fixture matching §6.9.
- **Exit Gate:**
  - Golden test (§6.9) passes every exact figure (`$13,370.54` burn, `18.2d` Stable / `52.4d` Market runway, `day+17` underfunded, `$9,250` swap → `39.3d` / `day+31`).
  - Property tests and detection fixtures ([§18](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L487-L495)) pass in CI.

---

### Phase 2 — Backend API, SIWS Auth & Data Proxies (`apps/api`) · **P0**
**Goal:** Ship the single backend service with secure SIWS + watch-only auth, CoinGecko caching proxy, Solana history ingestion, and persistence.

- **Tasks:**
  1. **Database schema & migrations** (Postgres / SQLite for local dev): `nonces`, `wallets`, `obligations`, `revenues`, `policies`, `alerts`, `push_subscriptions`, `actions` (swaps & payments).
  2. **Auth (`SIWS` + `Watch`)** ([§12](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L320-L324), [§13](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L352-L360)):
     - `POST /api/v1/auth/nonce`, `POST /api/v1/auth/verify` (ed25519 signature check, single-use 5-min nonce, web `SIWS_DOMAIN` binding, ≤ 1 h JWT), `POST /api/v1/auth/watch`.
     - Enforce `owner` vs `watch` route guards and rate limiting.
  3. **Data Proxies:**
     - Solana balance + parsed 120-day history adapter.
     - CoinGecko batched price proxy with in-memory TTL cache (30–60 s), `data_quality` states, and `"Data by CoinGecko"` attribution metadata ([§10](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L291-L303)).
  4. **Core Read & Obligation Endpoints:**
     - `GET /wallet/overview`, `GET /treasury/runway?horizon_days=90`
     - `POST /detect/refresh`, `GET/POST/PUT/DELETE /obligations`, `POST /obligations/:id/confirm`
     - `GET/PUT /policy`, `DELETE /account`
  5. Security middleware: strict CORS (`ALLOWED_ORIGINS`), Helmet/CSP headers, parameterized queries.
- **Exit Gate:** Integration tests pass for SIWS (replay, expiry, wrong domain, wrong signer, watch-token rejected on owner endpoints) and CoinGecko fallback/data-quality flags.

---

### Phase 3 — Browser Web App Core (`apps/web`) · **P0**
**Goal:** Deliver a responsive browser experience where a user can connect, watch, or try sample data, inspect runway with "Why?" transparency, and confirm auto-detected obligations.

- **Tasks:**
  1. **App Shell & Routing:** Responsive layout (desktop sidebar/top-nav + mobile bottom-nav), PWA `manifest.webmanifest`, clean URL routes (`/`, `/overview`, `/obligations`, `/stress`, `/guard`).
  2. **Wallet & Entry Modes (`/`):**
     - **Solana Wallet Standard** (`@solana/wallet-adapter-react`) + SIWS login flow.
     - **Watch-only** input + curated public treasury presets + `?watch=<address>` query param support.
     - **Sample data mode** powered by `packages/engine` §6.9 fixture with clear "Sample data — not a real wallet" banner.
     - **Mock/Dev Wallet** behind `VITE_MOCK_WALLET_ENABLED=true` for automated testing.
     - Explicit handling of missing extension, rejected signature, expired session, and RPC errors ([§11](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L306-L313)).
  3. **Home View (`/overview`):**
     - Policy status chip (`Healthy / Watch / Action needed / Insufficient data`, text + icon).
     - Prominent **Stable runway (days)** beside **Market runway (days)**, funded-through date, payroll coverage, volatile exposure %, top alert with **Fix it** CTA.
     - **Why?** popover/drawer on every metric showing formula, inputs, source, timestamp, and assumptions.
     - Data freshness badge + `"Data by CoinGecko"` attribution.
  4. **Obligations View (`/obligations`):**
     - *Suggested* items with confidence badge + evidence transaction signatures (linked to explorer) + one-click **Looks right / Edit / Not payroll**.
     - *Confirmed* list + manual Add/Edit/Pause/Delete modal + empty-history guidance.
  5. **Settings Drawer:** Editable policy thresholds, disconnect, one-click `DELETE /account`, attribution, privacy disclosure.
- **Exit Gate:** User can paste any Solana address in watch-only mode, confirm suggested obligations, and inspect Stable/Market runway and "Why?" panels in desktop and mobile browser viewports.

---

### Phase 4 — Stress Testing & Cash-Flow Projection Chart · **P0**
**Goal:** Enable instant interactive stress testing on both desktop and mobile browsers.

- **Tasks:**
  1. Backend `POST /api/v1/treasury/stress-test` returning stressed metrics, new policy breaches, and both stressed cash-flow series.
  2. **Stress View (`/stress`):**
     - Quick scenario chips (SOL −10 / −20 / −30 / −50%, "Apply to all volatile assets", expense +10 / +25 / +50%, revenue shock when confirmed revenue exists).
     - Before/after comparison table.
     - Interactive **90-day Stable vs Market projection chart** (7/30/90-day toggles) marking `underfunded_date` clearly.
     - Honesty line displayed alongside every result ([§8.2](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L236-L240)).
- **Exit Gate:** Replicating the §6.9 stress scenario (`SOL −30%`) displays Stable runway unchanged (`18.2d`) and Market runway dropping (`52.4d → 42.1d`) with chart markers updated.

---

### Phase 5 — Runway Guard, Web Push & Corrective Swap · **P0**
**Goal:** Close the full early-warning-to-on-chain-fix loop in the browser.

- **Tasks:**
  1. **Alert Scheduler (`apps/api`):** Periodic evaluator (`ALERT_INTERVAL_SECONDS=300`) with hysteresis (5%), cooldown (6 h), escalation notifications, and 24 h reminder cap ([§9.2](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L264-L269)).
  2. **Web Push (VAPID) + Service Worker (`apps/web`):**
     - `GET /subscriptions/push/vapid-key`, `POST|DELETE /subscriptions/push`.
     - Service Worker listens for push events and opens deep-link route `/guard?alert=<id>&action=fix` on click.
     - In-app Guard badge & alert list ensure full visibility even when browser notifications are blocked.
  3. **Swap Quote, Simulation & Wallet Execution:**
     - `POST /actions/swap/quote` (Jupiter quote + sized `sell_usd` + before/after engine projection + `remaining_gap`).
     - `POST /actions/swap/build` (builds unsigned tx, runs `simulateTransaction`, enforces slippage ≤ 50 bps & price impact ≤ 100 bps, idempotency key, quote expiry).
     - `POST /actions/:id/report` (verifies signature on-chain before marking confirmed and resolving/downgrading alert).
     - **Fix Modal/Drawer:** Clear review screen + "Approve in wallet" via Wallet Standard; watch-only mode disables action buttons with `"Connect the owner wallet to act"`.
- **Exit Gate:** Full end-to-end demo loop runs cleanly: alert fires → deep link opens Fix drawer → quote & simulation succeed → browser wallet signs & submits on mainnet (tiny demo wallet) → status updates from *Action needed* to *Watch*.

---

### Phase 6 — P1 Capabilities (After P0 Is Demo-Stable) · **P1**
**Goal:** Ship high-value differentiators within the 60% time cut line ([§17](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L465-L484)).

- **Tasks:**
  1. **Stablecoin Depeg Alert (highest-priority P1):** Two consecutive observations with `|price − 1.00| × 10,000 ≥ 50 bps` (warning) / `≥ 200 bps` (critical), distinguishing price-source outage (`Stale/missing data`) from real depeg ([§9.4](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L283-L285)).
  2. **Historical Replay (`GET /treasury/stress/replay`):** Pull up to 365 days of CoinGecko daily/OHLC prices, compute worst 7/30/90-day peak-to-trough declines + illustrative 30-day `σ_daily` range, and render one-click replay buttons on `/stress` ([§8.3](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L242-L246)).
  3. **Revenue Auto-Detection & Net Runway:** Surface recurring inflows, trailing-90-day average with 30% haircut (`0.7 ×`), `"Include expected revenue"` toggle on cash-flow chart, and Net runway metric ([§5.3](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L127-L129), [§6.5](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L159-L165)).
  4. **Simple Payments Flow (`/guard` → Pay Drawer):** `POST /payments`, `POST /payments/:id/build` for USDC/SOL transfers; `spendable_now` guard; large-payment confirmation (`>$2,500`); 6 explicit states (`DRAFT → AWAITING_WALLET → SUBMITTED → CONFIRMED`, `REJECTED`, `FAILED`) ([§9.5](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L286-L288)).
  5. **Optional Webhook Fallback:** Simple webhook URL option in Settings for users on browsers where Web Push is restricted (e.g., non-PWA iOS Safari).

---

### Phase 7 — Release Gate, Security Audit & Launch · **P0**
**Goal:** Verify claims, harden deployment, and record demo assets (at ≥ 80% elapsed time, feature-freeze everything except fixes & docs).

- **Tasks:**
  1. **Automated Testing:**
     - Run full unit, property, detection fixture, and API auth/integration suites.
     - Run Playwright E2E suite on desktop & mobile browser viewports (Sample mode, Watch-only `?watch=...`, Stress scenarios, Mock Wallet SIWS).
  2. **Security & Bundle Hygiene:**
     - Scan `apps/web/dist` and full Git history for accidentally embedded API keys or secrets.
     - Verify `ALLOWED_ORIGINS` CORS, CSP headers, rate limits, and `watch` token action blocking.
  3. **Deployment:** Deploy `apps/web` and `apps/api` over HTTPS (required for Web Push & secure Wallet Standard origins) with managed Postgres.
  4. **Documentation & Demo:**
     - Complete `README.md` with Live URL, setup steps, CoinGecko/Solana usage sections, and proof-checked Claims Table ([§20](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L512-L528)).
     - Capture 2–4 screenshots/GIFs and record the ≤ 3-minute demo video ([§19](file:///home/Argha/Downloads/Runway/runway-treasury-project-documentation-v2.md#L498-L509)) + screen-recorded backup.

---

## 3. P2 Stretch Backlog (Only After P0 + P1 Are Stable)

- Sub-account / multisig-vault enforcement proposals (e.g., Squads transaction builder).
- Solana Pay QR / payment requests.
- Monthly treasury report export (CSV/PDF).
- AI plain-English executive brief generated strictly from precomputed engine outputs.
- Multi-wallet portfolio aggregation.
- Optional native wrapper (e.g., Capacitor) if app-store distribution is later desired.

---

## 4. Cut Lines & Guardrails

| Checkpoint | Rule |
|---|---|
| **At 60% of timeline** | Drop any unfinished P1 item except **stablecoin depeg alert** |
| **At 80% of timeline** | **Feature freeze** — bug fixes, HTTPS deployment verification, README/claims check, and demo video only |
| **Always** | Never show `"safe"` or `"guaranteed"`; never invent numbers for empty states; delete any claim in README lacking a file/endpoint/test proof |
