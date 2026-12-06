# Runway Treasury — Project Documentation (v2.1, Browser-Based Edition)

> **Status:** v2.1 updates v2 for a **browser-based web application** (desktop & mobile browsers, PWA-capable) instead of an Android-only app. All v2 audit fixes remain intact and are traced in §0.
> Items marked **[VERIFY]** depend on third-party facts (API plans/endpoints, provider rate limits, deployment constraints) that must be checked on day 1 — they are collected in §22.

## 0. Audit changelog (v1 → v2 → v2.1)

| # | Earlier problem | Current fix | Section |
|---|---|---|---|
| 1 | Headline demo (SOL −30%) changed nothing because runway excluded SOL | Two explicit numbers: **Stable runway** (stablecoins only) and **Market runway** (stablecoins + volatile at market). Stress tests move Market runway; demo wallet is built so the drop matters | §6, §8 |
| 2 | Runway formula contradicted the policy (reserve excluded from runway; 3-mo reserve vs 6-mo target; day-one breach) | Reserve is no longer a separate bucket; runway counts all liquid assets. Coherent defaults (floor 1 mo, target 3 mo). Revenue enters via **net burn** | §6, §7 |
| 3 | Revenue-shock/expense stress had no inputs; §9.10 volatility "runway" was meaningless | Revenue model added; stress engine rewritten; §9.10 replaced with **historical-replay** stress from CoinGecko OHLC + sqrt-time-scaled parametric range | §8 |
| 4 | "Allocation" between buckets in one wallet isn't a transaction; `MOVE_TO_OPERATING_FLOAT 0.00` | Buckets removed from MVP. The only fund movements are **real**: a Jupiter swap (volatile → stable) and a payment. Policy is a *monitor*, and the doc says so | §3, §9 |
| 5 | `/auth/connect` accepted a bare address (impersonation) | **Sign-In With Solana** (nonce + signed message, domain-bound, server-verified). Signed txs are submitted by the browser wallet/client, not via backend | §12, §13 |
| 6 | Manual data entry made it "a spreadsheet with a wallet" | **Auto-detected obligations & revenue** from on-chain history (P0) | §5 |
| 7 | No competitive analysis | Added §2 with positioning | §2 |
| 8 | Scope too large (11 screens, Redis, multi-state payments, inflow allocation, yield view) | Cut to 5 views + settings drawer, in-memory cache, 6 payment states, no allocation/yield; **P0/P1/P2 cut lines** | §3, §17 |
| 9 | Mainnet prices vs devnet balances conflict | Mainnet read-only + tiny mainnet demo wallet; devnet only for dev; **watch-only mode** needs no funds | §4, §11 |
| 10 | README/spec overclaimed CoinGecko/RWA/PnL/"onchain enforcement" | Claims table: only what ships. Unverified endpoints are fallback-gated | §10, §20 |
| 11 | Leftover placeholder citation markers and unverified market stats | Removed; any stat must be sourced before use | §2 |
| 12 | Stablecoin treated as $1.0000 | Stables valued at observed price; **depeg alert** | §9.4 |
| 13 | Vague corrective action | **Sized, one-click corrective swap** with formulas, slippage and impact limits | §9.3 |
| 14 | Missing endpoints (push subscriptions, scheduler) | Added | §12 |
| 15 | Month constants inconsistent (4.345 / 2.1725 / 30.44) | One constant: month = 365.25/12 = 30.4375 days; burn derived from it | §6.2 |
| 16 | **v2 → v2.1:** Native Android/MWA-only client restricted access | **Browser-based web app** (React + TypeScript, responsive desktop & mobile web, PWA-ready); **Solana Wallet Standard** replaces MWA; **Web Push (VAPID)** + in-app/webhook alerts replace FCM; TypeScript monorepo shares pure engine | §3, §11, §14, §16 |

---

## 1. Product overview

**Runway Treasury** is an **early-warning system for the payroll of Solana-native teams.** Point it at a wallet (yours, or any public address in watch-only mode) and it:

1. **Detects** your recurring payments and revenue from on-chain history — no data entry.
2. **Forecasts** how long you can keep paying people, in days.
3. **Stress-tests** that number against real historical drawdowns.
4. **Warns** you before payroll is at risk (Web Push, in-app, and optional webhook/email alerts, including stablecoin depegs).
5. **Fixes** it with one click: a sized swap or payment you approve in your wallet.

It does **not** custody funds, hold keys, predict markets, promise yield, or move anything without wallet approval.

### 1.1 One-line pitch
> The CFO in your browser for onchain teams: it reads your wallet, finds your payroll, tells you how many days you have, and fixes the gap in one click.

### 1.2 Core promise
> "Connect a wallet. In seconds you see how many days of payroll you can fund — and what happens if SOL falls."

### 1.3 Primary users
Small Solana-native teams, creators and DAOs with USDC revenue and recurring payouts who hold part of their funds in volatile assets (typically SOL). Key behavior the product relies on: **their obligations are visible on-chain as repeating transfers.**

### 1.4 Non-goals (MVP)
No custody, key handling, auto-execution, tax, fiat rails, accounting ledger, invoicing, yield management, multi-sig/multi-approver, multi-chain, or "safe/guaranteed/risk-free" claims.

### 1.5 Honest scope statement
Runway Treasury is a **monitoring and decision tool with wallet-approved actions.** It does not *enforce* policy (a single wallet cannot enforce spending buckets). Enforcement via sub-accounts or a multisig vault is a stretch goal (§17, P2) and is never claimed in the MVP.

---

## 2. Positioning and competition

**Existing tools (verify current features [VERIFY]):** multisig/treasury managers (e.g., Squads, Realms) focus on *custody and approvals*; payment tools (e.g., Streamflow, Request-style tools) focus on *streaming or invoicing*; payroll platforms focus on *execution*. Generic portfolio trackers show *balances*.

**Gap Runway Treasury targets:** none of these answer, from the wallet alone and straight in a browser (desktop or mobile), *"how many days of payroll can we fund, what breaks it, and what is the one action that fixes it?"*

| Capability | Treasury/multisig | Payments/streaming | Portfolio trackers | **Runway Treasury** |
|---|---|---|---|---|
| Needs manual setup | yes | yes | no | **no (auto-detect)** |
| Runway in days | no | no | no | **yes** |
| Historical-replay stress | no | no | rarely | **yes** |
| Depeg + exposure alerts | rare | no | rare | **yes (Web Push / in-app / webhook)** |
| Sized corrective action | no | no | no | **yes (swap/pay)** |
| Complements Squads-style custody | — | — | — | **yes — watch-only works on any address, including a multisig vault** |

**Positioning line:** *We don't replace your multisig; we tell you when it needs to act.* Watch-only mode makes this concrete.

Market statistics are intentionally omitted from this document. Add one only with a verified, cited source before submission.

---

## 3. Scope (MVP & cut lines)

### 3.1 MVP
1. Browser-based responsive web app (desktop & mobile browsers, PWA-ready).
2. Wallet connection via **Solana Wallet Standard** (Phantom, Solflare, Backpack, etc.) with Sign-In With Solana (SIWS); **Mock/Dev Wallet** for local/E2E testing; **watch-only** by pasting any address (or URL param).
3. Balances and USD valuation (CoinGecko), with data-quality states.
4. **Auto-detected obligations and revenue** with user confirm/edit (plus manual add).
5. Runway engine: Stable runway, Market runway, payroll coverage, **funded-through date**.
6. Stress tests: presets + historical replay.
7. Runway Guard: alerts incl. depeg and exposure, **Web Push (VAPID)** with route deep links + in-app notification center.
8. **Corrective action:** sized Jupiter swap and simple USDC/SOL payment, signed in the browser wallet.
9. Public repo, live web deployment, README, `.env.example`, screenshots, ≤3-minute video.

### 3.2 Removed from v1
Redis; inflow classification + allocation proposals; reserve/yield buckets; yield view; multi-approver; 11 screens; 8 payment states; obligations "approval required" flags; analytics; native-only mobile client dependency.

### 3.3 Stretch (only after P0+P1 are demo-stable)
Sub-account/multisig-vault enforcement; Solana Pay requests; monthly report export; AI plain-English brief **from precomputed numbers only**; multi-wallet; webhook/Slack/Discord alert channels; optional mobile wrapper (e.g., Capacitor/PWA enhancements).

---

## 4. Environments and data realism

| Environment | Use |
|---|---|
| Mainnet, read-only | Real balances/history/prices for watch-only and the demo wallet |
| Mainnet, tiny demo wallet | A few dollars of USDC + SOL so swap/payment demo is real |
| Devnet | Development only; never shown with prices (no market data on devnet) |
| Mock / Dev Wallet | Debug & automated E2E builds only, for testing SIWS signing and UI state transitions locally |

The demo must show **real balances and real CoinGecko prices**. Do not mix devnet balances with mainnet prices.

---

## 5. Auto-detection of obligations and revenue (P0 differentiator)

### 5.1 Source
Parsed transfer history for the wallet for the last **120 days** using CoinGecko Analyst `/onchain/networks/solana/wallets/{address}/transfers` for SPL token transfers, supplemented by Solana RPC parsed transactions for native SOL transfers if needed **[VERIFY native SOL coverage in CoinGecko transfers]**.

### 5.2 Outgoing recurring payments
1. Keep outgoing SOL/SPL transfers; drop transfers < $5 equivalent and transfers to own accounts.
2. Group by `(destination_owner, mint)`.
3. A group qualifies as **recurring** if it has **≥ 3 transfers** and:
   - Interval consistency: let `gaps` = day differences between consecutive transfers; `CV = stddev(gaps)/mean(gaps) ≤ 0.25`.
   - Amount consistency: every amount within **±15%** of the median.
4. Infer frequency from `median(gaps)`: weekly 7±1.5, biweekly 14±2.5, monthly 30.4±4, quarterly 91±8. Otherwise mark `IRREGULAR` (shown, excluded from burn until the user confirms).
5. Predict `next_due_date = last_date + median(gaps)`.
6. Confidence: HIGH (≥ 4 transfers, CV ≤ 0.10), MEDIUM (otherwise qualifying), LOW (borderline). LOW is hidden behind "Show more".
7. Suggest a category: groups of **≥ 3 distinct payees** paid the same day ±1 day on a repeating schedule are tagged *Payroll (suggested)*. All tags are suggestions the user confirms.

### 5.3 Incoming revenue
Same grouping by `(sender_owner, mint)` with the same recurrence test, plus **trailing-90-day inflow total**. Expected monthly revenue defaults to `0.7 × trailing-90-day monthly average of confirmed revenue` (a 30% conservatism haircut; user-editable). Transfers the user marks "not revenue" (e.g., own wallets, swaps, grants they don't expect to repeat) are excluded.

### 5.4 UX rules
- Every detected item shows **evidence** (the transaction signatures used) and a confidence label.
- Nothing affects the forecast until **Confirmed** (one tap "Looks right"); unconfirmed items show as "Suggested".
- Manual add/edit/pause/delete is always available.
- Empty history → clear message and manual entry; never invent numbers.

---

## 6. Calculation engine (deterministic backend code)

AI may *explain* results from precomputed numbers. It must never compute values, runway, sizing or alerts.

### 6.1 Valuation
`value_usd = amount × price_usd`. If a price is unavailable: `value_usd = null`, show "Price unavailable", exclude from USD totals, raise a data-quality flag. **Stablecoins are valued at their observed price, not assumed to be $1.** Staked or locked assets are listed but excluded from liquid balances.

### 6.2 Time constants (single source of truth)
- `DAYS_PER_MONTH = 365.25 / 12 = 30.4375`
- Monthly normalization: weekly × (30.4375/7 = 4.3482); biweekly × (30.4375/14 = 2.1741); monthly × 1; quarterly ÷ 3; one-time excluded from recurring burn (but included in the cash-flow projection).

### 6.3 Balances
- `STABLE` = Σ value of allow-listed stablecoins.
- `VOLATILE` = Σ value of other priced liquid assets (SOL, etc.).
- `TOTAL = STABLE + VOLATILE`; `volatile_exposure_pct = VOLATILE / TOTAL`.

### 6.4 Burn and revenue
- `gross_burn` = Σ confirmed, active obligations (normalized monthly).
- `expected_revenue` = confirmed monthly revenue (default 0.7 × trailing-90-day average; §5.3).
- `net_burn = max(0, gross_burn − expected_revenue)`.

### 6.5 Runway
- **Stable runway** = `STABLE / gross_burn` — "How long we can pay people with stablecoins alone, if no revenue arrives."
- **Market runway** = `TOTAL / gross_burn` — "Including volatile assets at current market price (conversion costs ignored; flagged in the UI)."
- **Net runway** = `TOTAL / net_burn`, or "Self-funding" if `net_burn = 0` (shown only when confirmed revenue exists).
- Days = months × 30.4375. If `gross_burn = 0`: "No recurring obligations configured" (never infinity or zero).
- The Home screen leads with **Stable runway** (conservative) and shows **Market runway** beside it.

### 6.6 Payroll coverage and funded-through date
- `payroll_coverage = STABLE / next_payroll_amount` (in paydays). No payroll → "No payroll scheduled".
- **Funded-through date** comes from the cash-flow projection below: the first day the stable balance goes negative.

### 6.7 Cash-flow projection
Daily simulation over the horizon (default 90 days; 7/30/90 views):
1. Start two series: `stable_series` from `STABLE`, `market_series` from `TOTAL`.
2. Apply each obligation on its due dates (recurrence expanded; one-time included).
3. Optional toggle **"Include expected revenue"** (default **off** for alerting; revenue is added on its expected dates at the haircut amount).
4. `underfunded_date` = first day a series is negative; report for both series.
5. Output both series with the exact events used (for "Why?").

### 6.8 Required action math
- `required_stable = payroll_lookahead_obligations × 1.10` (10% buffer).
- `stable_shortfall = max(0, required_stable − STABLE)`.
- `convertible = min(stable_shortfall, VOLATILE × (1 − fee_reserve_fraction))`.
- `remaining_gap = stable_shortfall − convertible` → surfaced as "needs +$X inflow, or −$Y/month burn".
- `burn_reduction_needed = max(0, gross_burn − TOTAL / min_runway_months)`.
- `spendable_now = max(0, STABLE − obligations due within the float window)` (default 30 days).

### 6.9 Worked example (golden test — use as the demo wallet and a unit test)

**Inputs:** 8,000 USDC; 100 SOL at $150 (= $15,000); obligations: payroll $5,000 biweekly (days 3, 17, 31, 45…), contractors $2,000 monthly (day 5), infrastructure $500 monthly (day 7). No confirmed revenue.

| Metric | Value |
|---|---:|
| TOTAL / STABLE / VOLATILE | $23,000 / $8,000 / $15,000 |
| Volatile exposure | 65.2% |
| Gross burn | 5,000 × 2.1741 + 2,000 + 500 = **$13,370.54 / month** |
| **Stable runway** | **0.60 months ≈ 18.2 days** |
| **Market runway** | **1.72 months ≈ 52.4 days** |
| Payroll coverage (stable) | 1.6 paydays |
| Stable series | 8,000 → 3,000 (d3) → 1,000 (d5) → 500 (d7) → **−4,500 (d17)** → *underfunded on day 17* |
| Alerts | **Payroll at risk (critical)**, Volatile exposure high (warning), Runway below target (warning) |

**Stress (Market runway):** SOL −30% → TOTAL $18,500 → 1.38 mo (42.1 d); SOL −50% → $15,500 → 1.16 mo (35.3 d). Stable runway is unchanged by price moves — and the UI says so.

**Corrective swap:** exposure cap 25% ⇒ `sell_usd = 15,000 − 0.25 × 23,000 = $9,250` (≈ 61.67 SOL). After: STABLE $17,250 → Stable runway 1.29 mo (39.3 d); underfunded date moves from day 17 to day 31 (stable series: 12,250 → 10,250 → 9,750 → 4,750 (d17) → −250 (d31)). Payroll-at-risk clears (day 31 is beyond the 21-day lookahead); Runway-below-target remains a warning. The UI states plainly: *a swap converts volatile runway into stable runway; it does not create runway.* (Swap fees/slippage excluded from this example; the app shows the quoted minimum received.)

---

## 7. Policy (monitoring thresholds, not enforcement)

Editable defaults, consistent with §6:

| Policy | Default |
|---|---|
| Minimum **Market** runway (warning below) | 3 months |
| Payroll lookahead window (critical if stable series is underfunded within it) | 21 days |
| Maximum volatile exposure | 25% of TOTAL |
| Preferred stablecoin | USDC |
| Depeg warning / critical | 50 bps / 200 bps |
| Max swap slippage / max price impact | 50 bps / 100 bps |
| Data freshness window | 15 minutes |
| Float window for `spendable_now` | 30 days |
| Large-payment confirmation threshold | $2,500 (extra confirmation screen; not an approval workflow) |
| Alert cooldown | 6 hours |

**Status labels:** *Action needed* (any critical), *Watch* (any warning), *Healthy* (none), *Insufficient data* (no confirmed obligations, or > 10% of value unpriced). The app never shows "safe" or "guaranteed".

---

## 8. Stress tests

### 8.1 Presets and custom
- Price: SOL −10 / −20 / −30 / −50% or custom; option "apply to all volatile assets".
- Revenue: −25 / −50 / −100% for N months (default 1) — applies to expected revenue; visible only when confirmed revenue exists.
- Expenses: +10 / +25 / +50%.
- Combined scenarios allowed.

### 8.2 Engine
- `stressed_VOLATILE = Σ amount_i × price_i × (1 − drawdown_i)`; `stressed_TOTAL = STABLE + stressed_VOLATILE`.
- `stressed_gross_burn = gross_burn × (1 + expense_increase)`.
- Re-run §6.5–6.7 with stressed inputs; report Stable runway, Market runway, exposure %, underfunded dates, and new breaches.
- **Honesty line shown with every result:** price shocks do not change Stable runway; they change how much extra runway your volatile assets actually provide and whether exposure limits are breached.

### 8.3 Historical replay (replaces v1 §9.10)
- Pull up to 365 days of daily prices (prefer daily low/OHLC if available **[VERIFY granularity and plan limits]**) per volatile asset via the backend proxy.
- For windows of 7, 30 and 90 days, compute the **worst peak-to-trough decline** observed within any window in the dataset. Offer each as a one-tap scenario: "Replay the worst 30-day move in the last year (−X%)". Label the observation period and "past moves do not predict future moves".
- Informational range: `σ_daily` = stdev of daily log returns (30-day window); horizon move at 95% (one-sided) ≈ `exp(−1.645 × σ_daily × √h) − 1`. Labeled "illustrative; assumes independent, normally distributed returns and understates tail risk." Never converted to a "runway in days".

---

## 9. Runway Guard and corrective actions

### 9.1 Alerts

| Alert | Trigger (default) | Severity |
|---|---|---|
| Payroll at risk | Stable series underfunded within payroll lookahead (21 d) | Critical |
| Runway below target | Market runway < 3 months | Warning |
| Volatile exposure high | Exposure > 25% | Warning |
| Stablecoin depeg | Deviation ≥ 50 bps (warning) / ≥ 200 bps (critical), 2 consecutive observations | Warning/Critical |
| Payment exceeds spendable | Draft payment > `spendable_now` | Critical |
| Stale or missing data | Older than freshness window / unpriced > 10% | Info |

Each alert stores: type, severity, metric, current value, threshold, observed-at, recommended action (sized, §9.3), deep link, status (`OPEN → RESOLVED`), cooldown-until.

### 9.2 Evaluation
- Scheduler on the backend evaluates every watched wallet on an interval chosen to fit the CoinGecko call budget **[VERIFY plan limits]** (start at 5 minutes; batch prices for all assets in one call; cache 30–60 s).
- Notify on **open**, on **severity escalation**, and as a reminder at most every 24 h while still open; never within the cooldown. Resolve with **hysteresis** (metric must clear its threshold by 5%).
- Each notification deep-links via app route (e.g., `/guard?alert=<id>&action=fix`) to the exact alert and the proposed fix.
- **Web Push subscription** (VAPID) registration is explicit and revocable; per-category toggles; in-app notification center always reflects open alerts even if browser push permission is declined (and optional webhook/email fallback in P1/P2).

### 9.3 Corrective swap (volatile → stable)
**Sizing:** `sell_usd = min(VOLATILE × (1 − fee_reserve), max(exposure_sell, payroll_sell))`
- `exposure_sell = max(0, VOLATILE − cap × TOTAL)`
- `payroll_sell = stable_shortfall` (§6.8)
- Keep a SOL fee reserve (default 0.05 SOL **[VERIFY]**).

**Execution:** quote through a swap aggregator (Jupiter) **[VERIFY API, terms, rate limits]**. The sheet shows: sell amount, expected and **minimum** received, price impact, slippage cap, quote expiry, and a **before/after** table computed by the engine. Guards:
- Reject if price impact > max or slippage > max; disable with a plain reason.
- `simulateTransaction` before prompting the browser wallet to sign; if it fails, show the error and do not proceed.
- Re-quote on expiry; idempotency key prevents duplicates; status shown only from on-chain confirmation.
- If a swap cannot close the gap: show `remaining_gap` and `burn_reduction_needed`; never fake a fix.
- Watch-only mode: action buttons disabled with "Connect the owner wallet to act".

### 9.4 Stablecoin depeg handling
`deviation_bps = |price − 1.00| × 10,000`. Valuation uses observed price, so Stable runway reflects the depeg. A price source outage is a **data-quality** alert, not a depeg alert. The aggregated price may differ from DEX execution prices **[VERIFY]**; the alert says so.

### 9.5 Payments (simple)
Pay a saved or pasted address in USDC or SOL. Validation: base58 32-byte address, allow-listed asset, amount > 0, `amount ≤ spendable_now`, recipient token-account creation cost shown if needed, duplicate-submission guard, large-payment confirmation. States: `DRAFT → AWAITING_WALLET → SUBMITTED → CONFIRMED`, plus `REJECTED` and `FAILED`. Never display "paid" before on-chain confirmation.

---

## 10. CoinGecko usage (only what ships)

Target tier: **CoinGecko Analyst Plan** (`https://pro-api.coingecko.com/api/v3`, header `x-cg-pro-api-key`, SDK `@coingecko/coingecko-typescript`).

| Product feature | CoinGecko endpoint | Priority |
|---|---|---|
| Wallet holdings + native SOL + USD valuation + null unvalued tokens | `/onchain/wallets/{address}/balances?networks=solana` | P0 |
| Parsed SPL token transfer history for auto-detection | `/onchain/networks/solana/wallets/{address}/transfers` | P0 |
| Token prices & stablecoin depeg checks | `/onchain/simple/networks/solana/token_price/{addresses}` | P0 / P1 |
| Historical-replay stress and volatility range | `/coins/{id}/market_chart/range` (or pool OHLCV) | P1 |
| Token logos and safety metadata (`mint_authority`, `freeze_authority`) | `/onchain/networks/solana/tokens/multi/{addresses}`, `/onchain/networks/solana/tokens/{address}/info` | P2 |

Everything else (RWA data, wallet PnL, trades, top holders) is **not claimed** unless implemented and demonstrable.

**Backend proxy & attribution (required):** key only in backend `.env` (never in client code or Git; leaked keys disqualify); response normalization; short TTL cache; rate limiting; structured errors; attribution metadata in every response. UI displays **"Data by CoinGecko"** with a timestamp (`https://brand.coingecko.com/resources/attribution-guide`) and states that computed runway/policy scores and swap decisions are ours, not CoinGecko fields.

---

## 11. Wallet connection, watch-only and sample modes

- **Connect (owner mode):** Browser wallet integration via **Solana Wallet Standard** (`@solana/wallet-adapter-react` — supports Phantom, Solflare, Backpack, and mobile wallet in-app browsers). App requests the public key and one **signed login message** (§13). Never requests keys or seed phrases.
- **Watch-only mode:** paste any public address (or choose a listed public treasury, or open via `?watch=<address>`). Read-only token; action buttons disabled. Works with no wallet extension and no funds — anyone can try it in seconds. Curated sample addresses must be verified as real, public and stable before inclusion **[VERIFY]**.
- **Sample data mode:** a clearly bannered "Sample data — not a real wallet" treasury using the §6.9 numbers, for offline/backup demos. Never mixed with real data and never presented as real.
- **Mock / Dev Wallet:** debug/test builds only (`VITE_MOCK_WALLET_ENABLED=true`), for automated SIWS and UI flow testing.
- Failure states: no wallet extension installed (show install links + offer watch-only/sample), user rejection, popup/request timeout, session expiry, RPC failure — each with a recovery action.

---

## 12. Backend API

All responses include `data_quality` and `attribution` where relevant. Amounts are decimal strings.

**Auth**
- `POST /api/v1/auth/nonce` → `{ nonce, message, expires_at }`
- `POST /api/v1/auth/verify` `{ address, message, signature }` → `{ session_token, expires_at, mode: "owner" }`
- `POST /api/v1/auth/watch` `{ address }` → `{ session_token, mode: "watch" }` (read-only scope, rate-limited)

**Read**
- `GET /wallet/overview` → holdings, prices, `STABLE/VOLATILE/TOTAL`, exposure, data quality
- `GET /treasury/runway?horizon_days=90` → runway metrics, both series, `underfunded_date`s, assumptions
- `POST /treasury/stress-test` `{ sol_drawdown_pct, apply_to_all_volatile, revenue_reduction_pct, revenue_months, expense_increase_pct }`
- `GET /treasury/stress/replay` → worst 7/30/90-day moves, observation window
- `GET /alerts`, `POST /alerts/{id}/dismiss`

**Obligations and revenue**
- `POST /detect/refresh`, `GET /obligations`, `POST /obligations`, `PUT|DELETE /obligations/{id}`, `POST /obligations/{id}/confirm`

**Policy and push subscriptions**
- `GET|PUT /policy`
- `POST /subscriptions/push` `{ endpoint, keys: { p256dh, auth }, user_agent? }`, `DELETE /subscriptions/push/{id}`
- `GET /subscriptions/push/vapid-key` → `{ public_key }`

**Actions (owner mode only)**
- `POST /actions/swap/quote` `{ alert_id? , sell_usd? }` → sized quote, before/after metrics, expiry
- `POST /actions/swap/build` `{ quote_id }` → unsigned transaction (base64), expiry, simulation result
- `POST /payments` (draft), `POST /payments/{id}/build`
- `POST /actions/{id}/report` `{ signature }` → backend verifies on-chain and updates status

**Account**
- `DELETE /account` → deletes obligations, policy, alerts, push subscriptions, history.

The browser wallet (via Wallet Standard) signs **and submits**; the backend never receives a signed transaction and never holds a key.

---

## 13. Security and privacy

- **Sign-In With Solana:** server issues a single-use nonce (5-minute expiry) in a structured message bound to the web origin (`domain`, `address`, `nonce`, `issued-at`, `expiration`, `statement`); server verifies the ed25519 signature against the claimed address; short-lived JWT (≤ 1 hour), re-sign on expiry. Nonce replay, wrong-domain, and expired-message tests are mandatory.
- Every user-scoped endpoint checks the token's address and mode (`watch` cannot call action endpoints).
- Never request, store or log seed phrases or private keys. Secrets only in backend env; no key in the client bundle (`VITE_*`), Git history or logs.
- Validate all inputs; parameterized queries; rate limits per IP and per address; strict CORS (`ALLOWED_ORIGINS`) and Content-Security-Policy (CSP) headers; dependency audit in CI.
- Transaction safety: build server-side from validated inputs, **simulate before signing**, show recipient/asset/amount/network clearly, duplicate guard, status only from on-chain confirmation.
- Privacy: store only wallet address, policy, obligations, revenue, alerts and push subscriptions; disclose it in-app; one-tap delete; no analytics, no data sales.

---

## 14. Architecture and stack

```text
Web App (React, TypeScript, Vite, Tailwind, Solana Wallet Standard, PWA Service Worker)
  ├─ Connect / Watch / Sample
  ├─ Home · Obligations · Stress · Guard & Actions · Settings drawer
  └─ Browser Wallet: sign SIWS login message; sign + send swap/payment transactions

Shared Package (TypeScript)
  └─ Pure Engine: valuation · detection · runway · cash-flow · stress/replay · sizing

Backend (Node.js, TypeScript, Fastify)
  ├─ Auth (SIWS), sessions
  ├─ Data: Solana data provider (balances, parsed history), CoinGecko proxy + in-memory TTL cache
  ├─ Engine: imports shared pure engine
  ├─ Scheduler: alert evaluator · Web Push (web-push / VAPID)
  └─ Actions: swap quote/build (Jupiter), payment build, on-chain status check
Database: Postgres (managed free tier) — SQLite acceptable for local/single-instance demo
```
No Redis; no custom indexer. TypeScript across frontend, shared engine, and backend keeps the calculation engine as a single source of truth of pure, dependency-free functions.

**Env (`.env.example`, placeholders only)**
```env
# Backend (apps/api)
PORT=8080
DATABASE_URL=postgresql://user:password@localhost:5432/runway_treasury
JWT_SECRET=replace-with-a-long-random-secret
SIWS_DOMAIN=app.runwaytreasury.example
ALLOWED_ORIGINS=https://app.runwaytreasury.example
COINGECKO_API_KEY=replace-with-your-key
COINGECKO_BASE_URL=replace-per-your-plan
SOLANA_RPC_URL=replace-with-your-rpc
SOLANA_DATA_PROVIDER_API_KEY=replace-if-required
SWAP_API_BASE_URL=replace-per-provider-docs
VAPID_PUBLIC_KEY=replace-with-vapid-public-key
VAPID_PRIVATE_KEY=replace-with-vapid-private-key
VAPID_SUBJECT=mailto:alerts@runwaytreasury.example
ALERT_INTERVAL_SECONDS=300

# Frontend (apps/web)
VITE_API_BASE_URL=http://localhost:8080/api/v1
VITE_SOLANA_CLUSTER=mainnet-beta
VITE_MOCK_WALLET_ENABLED=false
```

---

## 15. Data model (essentials)

**Obligation**
```json
{
  "obligation_id": "uuid", "name": "Team payroll", "category": "PAYROLL",
  "payee": "owner-address-or-label", "asset": "USDC", "amount": "5000.00",
  "frequency": "BIWEEKLY", "next_due_date": "2026-12-09",
  "essential": true, "active": true,
  "origin": "DETECTED", "status": "CONFIRMED", "confidence": "HIGH",
  "evidence_signatures": ["…", "…", "…"]
}
```
**Runway snapshot (golden example, §6.9)**
```json
{
  "calculated_at": "ISO-8601",
  "stable_usd": "8000.00", "volatile_usd": "15000.00", "total_usd": "23000.00",
  "volatile_exposure_pct": 65.22,
  "gross_burn_usd": "13370.54",
  "stable_runway_months": 0.60, "stable_runway_days": 18.2,
  "market_runway_months": 1.72, "market_runway_days": 52.4,
  "payroll_coverage": 1.6,
  "stable_underfunded_date": "day+17", "market_underfunded_date": null,
  "policy_status": "ACTION_NEEDED",
  "breaches": [
    {"type": "PAYROLL_AT_RISK", "severity": "CRITICAL"},
    {"type": "VOLATILE_EXPOSURE_HIGH", "current": 65.22, "threshold": 25, "severity": "WARNING"},
    {"type": "RUNWAY_BELOW_TARGET", "current": 1.72, "threshold": 3, "severity": "WARNING"}
  ],
  "assumptions": [
    {"name": "days_per_month", "value": "30.4375"},
    {"name": "revenue_included", "value": "false"},
    {"name": "conversion_costs", "value": "ignored in market runway"}
  ]
}
```
**Swap quote**
```json
{
  "quote_id": "uuid", "alert_id": "uuid",
  "sell_asset": "SOL", "sell_amount": "61.67", "sell_usd": "9250.00",
  "buy_asset": "USDC", "expected_out": "…", "min_out": "…",
  "price_impact_bps": 0, "slippage_bps": 50, "expires_at": "ISO-8601",
  "before": {"stable_runway_days": 18.2, "underfunded": "day 17", "exposure_pct": 65.2},
  "after":  {"stable_runway_days": 39.3, "underfunded": "day 31", "exposure_pct": 25.0},
  "note": "A swap converts volatile runway into stable runway; it does not create runway."
}
```
(Quote fields shown as placeholders are filled from the live quote.) Alert, Policy and Payment records follow §7, §9.1 and §9.5.

---

## 16. Views (5 + settings, responsive web)

Desktop uses a persistent top/side navigation shell; mobile browser viewports collapse cleanly to a bottom navigation bar (and support PWA install via manifest + Service Worker).

1. **Connect / Watch / Sample (`/`)** — value prop, "Connect wallet", "Watch an address" (with curated public treasuries), "Try sample data"; privacy line: "No custody. No seed phrases."
2. **Home — "Are we okay?" (`/overview`)** — status chip; large **Stable runway (days)** with **Market runway** beside it; funded-through date; payroll coverage; exposure; top alert with a **Fix it** button; data freshness + "Data by CoinGecko"; every number has **Why?** (popover/drawer showing formula, inputs, source, timestamp, assumptions).
3. **Obligations (`/obligations`)** — *Suggested* (detected, with confidence + evidence signatures/Solscan links and "Looks right / Edit / Not payroll"), *Confirmed*, add manual; revenue section.
4. **Stress (`/stress`)** — scenario chips, historical-replay buttons, before/after table, interactive stable-vs-market projection chart with underfunded markers, honesty line.
5. **Guard & Actions (`/guard`)** — open alerts, history, alert detail → **Fix modal/drawer** (swap quote, before/after, simulate, "Approve in wallet") and **Pay modal/drawer**.
6. **Settings drawer (`/settings` or modal)** — policy thresholds, Web Push & notification toggles, disconnect, delete my data, attribution, app version.

UX rules: plain language ("Days of payroll we can fund"); color never alone (text + icon); labels *Healthy / Watch / Action needed / Insufficient data*; never fabricate numbers for empty states; one primary action per view.

---

## 17. Build order and cut lines

See [ROADMAP.md](file:///home/Argha/Downloads/Runway/ROADMAP.md) for the full phase-by-phase implementation plan, deliverables, and acceptance gates.

No fixed deadline is assumed in the general template, while the **Long Tail Hackathon** build window runs **1–15 Dec 2026** (submissions close **15 Dec 2026, 23:59 UTC**; winners **22 Dec 2026**); use cut lines by percentage of remaining time elapsed.

**P0 — the loop (must ship, in this order)**
1. Monorepo bootstrap + pure shared engine + golden test (§6.9) — no network, no UI.
2. Backend core (Auth/SIWS + Watch mode, CoinGecko proxy, Solana parsed history, obligations/runway endpoints).
3. Responsive Web App + Wallet Standard + SIWS + watch-only + sample mode.
4. Home view with Why? panels.
5. Manual obligations (fallback) → **auto-detection** (§5) → confirm flow.
6. Stress presets + interactive projection chart.
7. Alert evaluator + in-app Guard + Web Push (VAPID) + route deep link.
8. Swap quote → simulate → browser wallet sign → confirmed → alert downgrades.
9. Live deployment, README, `.env.example`, screenshots, demo video.

**P1 (after P0 is demo-stable):** historical replay, depeg alert, revenue detection + net runway, pay flow, webhook/email fallback.
**P2 (stretch):** sub-account/multisig enforcement, Solana Pay requests, report export, AI brief from precomputed numbers, multi-wallet, optional mobile wrapper.

**Cut lines:** at 60% of time, anything unfinished in P1 except depeg is dropped. At 80%, feature freeze: only fixes, README, deployment verification, and video. The 3-minute video is recorded with at least a full day of slack; a screen-recorded backup of the complete loop is always kept.

---

## 18. Testing

**Unit (pure engine):** golden example (every number in §6.9); valuation with missing price (null, not zero); stablecoin at observed price; month constant and frequency normalization; Stable vs Market runway; funded-through date; stress combinations; swap sizing (sufficient and insufficient volatile holdings); `remaining_gap`; hysteresis and cooldown.
**Property tests:** runway is non-decreasing in STABLE and non-increasing in burn; a swap leaves TOTAL unchanged (before fees); stress never raises Stable runway.
**Detection fixtures:** clean monthly payroll; jittered weekly; two transfers only (rejected); one-off large transfer; distinct-payees-same-day payroll tag; empty history.
**Auth:** nonce reuse, expiry, wrong signer, wrong domain, tampered message, watch-token on an action endpoint (rejected).
**Integration & E2E:** CoinGecko normalization and fallback; scheduler → Web Push → route deep link; swap build → simulate → report → confirm; payment states; Playwright browser tests across desktop and mobile viewports using Sample, Watch-only, and Mock Wallet modes.
**Release gate:** secrets scan of built client bundle (`apps/web/dist`) and repo; CSP/CORS check; attribution present wherever CoinGecko data appears; manual run of the full demo loop in a live browser (desktop + mobile wallet browser).

---

## 19. Demo script (3:00)

Use real numbers from your demo wallet; the §6.9 example is the target shape.

- **0:00–0:20 — Problem:** "Teams get paid onchain and hold payroll in SOL — then track it in a spreadsheet."
- **0:20–0:45 — Zero setup:** open the web app, paste or connect the wallet → payroll and contractors appear as *Suggested* → click **Looks right**.
- **0:45–1:15 — The number:** Home shows Stable runway in days and the **funded-through date**; click **Why?** to show formula and sources.
- **1:15–1:45 — Stress:** replay the worst 30-day SOL move; Market runway falls; honesty line on screen.
- **1:45–2:15 — Guard:** Web Push notification arrives → click → opens exact alert route with a sized fix.
- **2:15–2:50 — Fix:** swap drawer with before/after → browser wallet approval → confirmed → status moves from *Action needed* to *Watch*.
- **2:50–3:00 — Close:** "Runway Treasury tells you how many days you have — and fixes it before payroll is at risk."

---

## 20. README and claims discipline

Sections: What it is · Why · **How CoinGecko API is used** (only the §10 rows that ship) · **How Solana is used** (Wallet Standard, SIWS, parsed history, swap and payment transactions) · Setup · Env · Screenshots/GIFs (2–4) · Live URL & Demo video · Security · Attribution · Known limitations.

**Claims table (keep in the repo, reviewed before submission):**

| Claim | Proof (file / endpoint / test) |
|---|---|
| Auto-detects recurring payments | detection module + fixtures |
| Runway in days with "Why?" | engine + golden test |
| Historical-replay stress | replay endpoint (P1) |
| Depeg alerts | evaluator + test (P1) |
| One-click sized swap | swap quote/build + on-chain tx |
| No custody / no keys | architecture + bundle/repo secrets scan |

If a row has no proof, delete the claim. State limitations honestly: monitoring (not enforcement), market runway ignores conversion costs, detection is heuristic.

---

## 21. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Browser wallet missing during judging | Watch-only (paste or URL param) and sample modes; Wallet Standard multi-wallet support |
| Web Push blocked or unsupported (e.g. iOS Safari non-PWA) | Always show alerts in-app with badge count; PWA install prompt; optional webhook/email channel (P1/P2) |
| Demo wallet shows a boring, healthy treasury | Build the demo wallet like §6.9 (large volatile share, near-term payroll) |
| Detection finds nothing on a judge's wallet | Manual add; sample mode; curated verified addresses |
| CoinGecko plan/endpoint differences | Verify day 1; P0 uses only batched prices; replay is P1 |
| Swap quote/API failure | Quote caching with expiry; clear error; payment flow as secondary action |
| Alert noise | Hysteresis, cooldown, 24 h reminder cap, per-category toggles |
| Users misread runway | Two labeled numbers, assumptions on every view, honesty lines |
| Scope creep | P0/P1/P2 and cut lines (§17) |
| Key leak | Backend proxy; bundle + repo release scan |
| Overclaiming | Claims table (§20) |

---

## 22. Verify on day 1

1. **Long Tail Hackathon (resolved):** 1–15 Dec 2026 (23:59 UTC); tracks Consumer Apps / Trading & Financial Markets; browser web app supported; CoinGecko data must be core; Solana usage required; attribution per `https://brand.coingecko.com/resources/attribution-guide`.
2. **CoinGecko Analyst API (resolved):** Base URL `https://pro-api.coingecko.com/api/v3`, header `x-cg-pro-api-key`, SDK `@coingecko/coingecko-typescript`; verify live rate limits and whether `/wallets/{address}/transfers` covers native SOL transfers.
3. Solana Wallet Standard adapter packages and mobile wallet in-app browser behavior.
4. Swap aggregator API (Jupiter), terms, and rate limits.
5. Web Push (VAPID) HTTPS hosting requirement and Service Worker scope.
6. Curated public treasury addresses for watch-only demos.
7. Any market statistic you plan to cite — with a source.

---

## 23. Submission / release checklist

- [ ] Public repo; browser-based web app deployed over HTTPS (desktop + mobile responsive)
- [ ] Working Solana Wallet Standard flow + SIWS; watch-only and sample modes
- [ ] Live web URL linked from README; local setup steps; `.env.example` (placeholders only)
- [ ] Real balances and real CoinGecko-derived prices with attribution and timestamps
- [ ] Auto-detection works on at least one real wallet
- [ ] Stable and Market runway match the golden test
- [ ] Stress test (and replay, if built) works end to end
- [ ] Web Push alert → route deep link works in a real browser
- [ ] Swap: quote → simulate → wallet approval → confirmed on-chain
- [ ] README "How CoinGecko API is used" and "How Solana is used" match the claims table
- [ ] 2–4 screenshots/GIFs; public demo video ≤ 3 minutes
- [ ] No live keys in client bundle or repo; no placeholder citations; every claimed feature is demonstrable

---

## 24. Build guidance

Build around one decision: **"How many days of payroll can we fund — and what is the one action that fixes it?"**

```text
Connect or watch  →  auto-detect payroll  →  see days of runway
   →  stress it  →  get the alert  →  approve the fix
```
The winning version is not the one with the most features. It is the one where a user or judge opens the link, pastes an address, sees their payroll found automatically, understands the number and why, and watches the fix land on-chain — in under three minutes.
