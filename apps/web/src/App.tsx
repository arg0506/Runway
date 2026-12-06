import { useEffect, useState } from 'react';
import type { Adapter, MessageSignerWalletAdapter } from '@solana/wallet-adapter-base';
import { useWallet } from '@solana/wallet-adapter-react';
import {
  Activity,
  Home,
  ListChecks,
  Settings,
  ShieldAlert,
  TrendingDown,
} from 'lucide-react';
import {
  computeSwapSizing,
  DEFAULT_POLICY,
  type Frequency,
  type Obligation,
  type ObligationCategory,
  type PolicyConfig,
  type RevenueStream,
  type StressScenario,
  type TreasuryInput,
} from '@runway/engine';
import { FixDrawer } from './components/FixDrawer.tsx';
import { PayDrawer } from './components/PayDrawer.tsx';
import { SettingsDrawer } from './components/SettingsDrawer.tsx';
import { SolanaPayDrawer } from './components/SolanaPayDrawer.tsx';
import { WhyDrawer } from './components/WhyDrawer.tsx';
import { runwayApi } from './lib/api.ts';
import { encodeBase58 } from './lib/base58.ts';
import { registerServiceWorker } from './lib/push.ts';
import {
  computeSampleState,
  computeSampleSwapQuote,
  createInitialSampleInput,
} from './lib/sampleRuntime.ts';
import type {
  AuthSession,
  TreasuryAppState,
  ViewTab,
  WhyExplanation,
} from './lib/types.ts';
import { ConnectView } from './views/ConnectView.tsx';
import { GuardView } from './views/GuardView.tsx';
import { HomeView } from './views/HomeView.tsx';
import { ObligationsView } from './views/ObligationsView.tsx';
import { StressView } from './views/StressView.tsx';

export function App() {
  const { publicKey, signMessage, connected, disconnect, wallet } = useWallet();

  const [session, setSession] = useState<AuthSession | null>(null);
  const [tab, setTab] = useState<ViewTab>('connect');
  const [state, setState] = useState<TreasuryAppState | null>(null);
  const [sampleInput, setSampleInput] = useState<TreasuryInput>(() => createInitialSampleInput());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [why, setWhy] = useState<WhyExplanation | null>(null);
  const [fixState, setFixState] = useState<{ open: boolean; alertId?: string }>({ open: false });
  const [payOpen, setPayOpen] = useState(false);
  const [solanaPayOpen, setSolanaPayOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [includeRevenue, setIncludeRevenue] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState<string | null>(null);
  const [savedWallets, setSavedWallets] = useState<
    Array<{ address: string; totalUsd: number; stableDays: number | null }>
  >(() => {
    try {
      const raw = localStorage.getItem('runway_saved_wallets');
      return raw ? (JSON.parse(raw) as Array<{ address: string; totalUsd: number; stableDays: number | null }>) : [];
    } catch {
      return [];
    }
  });

  const rememberWallet = (address: string, snap: TreasuryAppState['snapshot']) => {
    setSavedWallets((prev) => {
      const next = [
        {
          address,
          totalUsd: snap.valuation.totalUsd,
          stableDays: snap.runway.stableDays,
        },
        ...prev.filter((w) => w.address !== address),
      ].slice(0, 5);
      try {
        localStorage.setItem('runway_saved_wallets', JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const refreshLiveState = async (activeSession: AuthSession, includeRevFlag = includeRevenue) => {
    const [runwayRes, oblRes, alertsRes, policyRes, webhookRes] = await Promise.all([
      runwayApi.getRunway(activeSession, 90, includeRevFlag),
      runwayApi.getObligations(activeSession),
      runwayApi.getAlerts(activeSession),
      runwayApi.getPolicy(activeSession),
      runwayApi.getWebhook(activeSession).catch(() => ({ webhook_url: null })),
    ]);

    const snapshot = runwayRes as unknown as TreasuryAppState['snapshot'];
    rememberWallet(activeSession.address, snapshot);
    setWebhookUrl(webhookRes.webhook_url);
    setState({
      snapshot,
      obligations: oblRes.obligations,
      revenues: oblRes.revenues ?? [],
      policy: policyRes.policy ?? DEFAULT_POLICY,
      alerts: alertsRes.alerts,
      stressResult: null,
      replayResult: null,
      dataQuality: runwayRes['data_quality'] as TreasuryAppState['dataQuality'],
      attribution: runwayRes['attribution'] as TreasuryAppState['attribution'],
    });
  };

  useEffect(() => {
    void registerServiceWorker();
    const params = new URLSearchParams(window.location.search);
    const watchParam = params.get('watch');
    if (watchParam) {
      void handleStartWatch(watchParam);
    }
    if (window.location.pathname === '/guard') {
      const alertId = params.get('alert') ?? undefined;
      if (params.get('action') === 'fix') {
        setFixState({ open: true, ...(alertId ? { alertId } : {}) });
      }
    }
  }, []);

  const handleConnectOwner = async (adapterOverride?: Adapter) => {
    setError(null);
    setBusy(true);
    try {
      const adapter = adapterOverride ?? wallet?.adapter;
      if (!adapter) {
        throw new Error('Select an installed Solana wallet first.');
      }

      if (!adapter.connected) {
        await adapter.connect();
      }

      const activePubkey = adapter.publicKey ?? publicKey;
      if (!activePubkey) {
        throw new Error('Wallet connected, but did not provide a public key. Try reconnecting.');
      }

      const signerAdapter = adapter as Partial<MessageSignerWalletAdapter>;
      const signFn =
        typeof signerAdapter.signMessage === 'function'
          ? signerAdapter.signMessage.bind(signerAdapter)
          : signMessage;

      if (!signFn) {
        throw new Error(
          `${adapter.name} does not support off-chain message signing (SIWS). Use Watch-only mode or a Wallet Standard wallet like Phantom/Solflare.`,
        );
      }

      const address = activePubkey.toBase58();
      const { message } = await runwayApi.requestNonce(address);
      const sigBytes = await signFn(new TextEncoder().encode(message));
      const signature = encodeBase58(sigBytes);
      const verified = await runwayApi.verifySiws(address, message, signature);

      const nextSession: AuthSession = {
        mode: 'owner',
        address: verified.address,
        token: verified.session_token,
        expiresAt: verified.expires_at,
      };
      setSession(nextSession);
      await refreshLiveState(nextSession);
      setTab('overview');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Wallet sign-in failed';
      if (msg.toLowerCase().includes('reject') || msg.toLowerCase().includes('declined')) {
        setError('Wallet request was rejected. Approve the connection and signature in your wallet, or try Watch-only mode.');
      } else {
        setError(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleStartWatch = async (address: string) => {
    setError(null);
    setBusy(true);
    try {
      const res = await runwayApi.startWatch(address);
      const nextSession: AuthSession = {
        mode: 'watch',
        address: res.address,
        token: res.session_token,
        expiresAt: res.expires_at,
      };
      setSession(nextSession);
      await refreshLiveState(nextSession);
      setTab('overview');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start watch-only session');
    } finally {
      setBusy(false);
    }
  };

  const handleStartSample = () => {
    setError(null);
    const initial = createInitialSampleInput();
    setSampleInput(initial);
    setSession({
      mode: 'sample',
      address: 'SampleTreasury111111111111111111111111111111',
      token: null,
      expiresAt: null,
    });
    setState(computeSampleState(initial, 90, false));
    setTab('overview');
  };

  const handleDisconnect = () => {
    setSession(null);
    setState(null);
    setTab('connect');
    setSettingsOpen(false);
    if (connected) {
      void disconnect();
    }
  };

  const updateSample = (
    nextInput: TreasuryInput,
    stressScenario?: StressScenario | null,
    includeRevFlag = includeRevenue,
  ) => {
    setSampleInput(nextInput);
    setState(computeSampleState(nextInput, 90, includeRevFlag, stressScenario));
  };

  const openAlertsCount = state?.alerts.filter((a) => a.status === 'OPEN').length ?? 0;

  if (!session || !state || tab === 'connect') {
    return (
      <div style={{ padding: 20 }}>
        <ConnectView
          onConnectOwner={handleConnectOwner}
          onStartWatch={handleStartWatch}
          onStartSample={handleStartSample}
          busy={busy}
          error={error}
        />
      </div>
    );
  }

  const navItems: Array<{ id: ViewTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'overview', label: 'Home', icon: <Home size={17} /> },
    { id: 'obligations', label: 'Obligations', icon: <ListChecks size={17} /> },
    { id: 'stress', label: 'Stress', icon: <TrendingDown size={17} /> },
    {
      id: 'guard',
      label: 'Guard',
      icon: <ShieldAlert size={17} />,
      ...(openAlertsCount > 0 ? { badge: openAlertsCount } : {}),
    },
  ];

  const watchSizing =
    session.mode === 'watch'
      ? computeSwapSizing({
          snapshot: state.snapshot,
          obligations: state.obligations,
          revenues: state.revenues,
          asOfDate: state.snapshot.asOfDate,
          policy: state.policy,
        })
      : null;

  const watchSolPrice =
    state.snapshot.valuation.items.find(
      (i) => !i.isStablecoin && (i.symbol.toUpperCase() === 'SOL' || i.symbol.toUpperCase() === 'WSOL'),
    )?.priceUsd ?? 0;

  const sampleQuote =
    session.mode === 'sample'
      ? computeSampleSwapQuote(sampleInput, state.obligations, state.policy)
      : session.mode === 'watch' && watchSizing && watchSizing.sellUsd > 0
        ? {
            quote_id: 'watch-preview',
            alert_id: state.alerts.find((a) => a.status === 'OPEN')?.id ?? null,
            sell_asset: 'SOL',
            sell_amount: watchSolPrice > 0 ? (watchSizing.sellUsd / watchSolPrice).toFixed(4) : '—',
            sell_usd: watchSizing.sellUsd.toFixed(2),
            buy_asset: 'USDC',
            expected_out: watchSizing.sellUsd.toFixed(2),
            min_out: (watchSizing.sellUsd * (1 - state.policy.maxSwapSlippageBps / 10_000)).toFixed(2),
            price_impact_bps: 0,
            slippage_bps: state.policy.maxSwapSlippageBps,
            expires_at: new Date(Date.now() + 60_000).toISOString(),
            remaining_gap_usd: watchSizing.remainingGapUsd.toFixed(2),
            burn_reduction_needed_monthly_usd: watchSizing.burnReductionNeededMonthlyUsd.toFixed(2),
            before: watchSizing.before,
            after: watchSizing.after,
            note: watchSizing.note,
          }
        : null;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">R</div>
          <div>
            <div>Runway Treasury</div>
            <div className="muted" style={{ fontSize: '0.72rem', fontWeight: 400 }}>
              {session.mode.toUpperCase()} · {session.address.slice(0, 4)}…{session.address.slice(-4)}
            </div>
          </div>
        </div>

        <nav className="nav-list">
          {navItems.map((item) => (
            <button
              key={item.id}
              className={`nav-btn ${tab === item.id ? 'active' : ''}`}
              onClick={() => setTab(item.id)}
            >
              <span className="nav-btn-left">
                {item.icon}
                {item.label}
              </span>
              {item.badge !== undefined && (
                <span className="chip critical" style={{ padding: '1px 7px' }}>
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {savedWallets.length > 0 && (
            <div className="card" style={{ padding: 10, background: '#0b1324' }}>
              <div className="muted" style={{ fontSize: '0.72rem', marginBottom: 6 }}>
                Saved Treasuries ({savedWallets.length}) · $
                {savedWallets.reduce((s, w) => s + w.totalUsd, 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {savedWallets.map((w) => (
                  <button
                    key={w.address}
                    className={`btn sm ${w.address === session.address ? 'primary' : ''}`}
                    style={{ justifyContent: 'space-between', fontSize: '0.74rem' }}
                    onClick={() => void handleStartWatch(w.address)}
                  >
                    <span className="mono">{w.address.slice(0, 4)}…{w.address.slice(-4)}</span>
                    <span>${Math.round(w.totalUsd).toLocaleString()}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <button className="nav-btn" onClick={() => setSettingsOpen(true)}>
            <span className="nav-btn-left">
              <Settings size={17} />
              Policy & Settings
            </span>
          </button>
          <div className="muted" style={{ fontSize: '0.75rem', padding: '0 8px' }}>
            <Activity size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            Data by CoinGecko
          </div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="row">
            <strong className="mono" style={{ fontSize: '0.9rem' }}>
              {session.address.slice(0, 6)}…{session.address.slice(-6)}
            </strong>
            <span className="chip info">{session.mode}</span>
          </div>
          <div className="row">
            <button className="btn sm" onClick={() => setSettingsOpen(true)}>
              <Settings size={14} /> Settings
            </button>
          </div>
        </header>

        <main className="content">
          {session.mode === 'sample' && (
            <div className="banner sample">
              <span>
                <strong>Sample data — not a real wallet.</strong> Built from the §6.9 golden treasury.
              </span>
              <button className="btn sm" onClick={handleDisconnect}>
                Switch wallet
              </button>
            </div>
          )}

          {session.mode === 'watch' && (
            <div className="banner watch">
              <span>
                <strong>Watch-only mode.</strong> All analytics are live; corrective swaps and payments require connecting the owner wallet.
              </span>
              <button className="btn sm" onClick={handleDisconnect}>
                Connect owner
              </button>
            </div>
          )}

          {error && (
            <div className="card" style={{ borderColor: 'rgba(239,68,68,0.55)', color: '#fecaca' }}>
              {error}
            </div>
          )}

          {tab === 'overview' && (
            <HomeView
              state={state}
              onOpenWhy={setWhy}
              onFixAlert={(alertId) => setFixState({ open: true, ...(alertId ? { alertId } : {}) })}
              onGoObligations={() => setTab('obligations')}
            />
          )}

          {tab === 'obligations' && (
            <ObligationsView
              session={session}
              obligations={state.obligations}
              revenues={state.revenues}
              onDetectRefresh={async () => {
                await runwayApi.refreshDetection(session);
                await refreshLiveState(session);
              }}
              onConfirm={async (id) => {
                if (session.mode === 'sample') {
                  const nextObls: Obligation[] = sampleInput.obligations.map((o) =>
                    o.id === id ? { ...o, status: 'CONFIRMED', active: true } : o,
                  );
                  updateSample({ ...sampleInput, obligations: nextObls }, state.stressResult?.scenario);
                  return;
                }
                await runwayApi.confirmObligation(session, id);
                await refreshLiveState(session);
              }}
              onIgnore={async (id) => {
                if (session.mode === 'sample') {
                  const nextObls: Obligation[] = sampleInput.obligations.map((o) =>
                    o.id === id ? { ...o, status: 'IGNORED', active: false } : o,
                  );
                  updateSample({ ...sampleInput, obligations: nextObls }, state.stressResult?.scenario);
                  return;
                }
                await runwayApi.updateObligation(session, id, { status: 'IGNORED', active: false });
                await refreshLiveState(session);
              }}
              onToggleActive={async (id, active) => {
                if (session.mode === 'sample') {
                  const nextObls = sampleInput.obligations.map((o) =>
                    o.id === id ? { ...o, active } : o,
                  );
                  updateSample({ ...sampleInput, obligations: nextObls }, state.stressResult?.scenario);
                  return;
                }
                await runwayApi.updateObligation(session, id, { active });
                await refreshLiveState(session);
              }}
              onDelete={async (id) => {
                if (session.mode === 'sample') {
                  const nextObls = sampleInput.obligations.filter((o) => o.id !== id);
                  updateSample({ ...sampleInput, obligations: nextObls }, state.stressResult?.scenario);
                  return;
                }
                await runwayApi.deleteObligation(session, id);
                await refreshLiveState(session);
              }}
              onAddManual={async (payload) => {
                if (session.mode === 'sample') {
                  const added: Obligation = {
                    id: `sample-${Date.now()}`,
                    name: payload.name,
                    category: payload.category as ObligationCategory,
                    payee: payload.payee,
                    asset: payload.asset,
                    amountUsd: payload.amountUsd,
                    frequency: payload.frequency as Frequency,
                    nextDueDate: payload.nextDueDate,
                    essential: true,
                    active: true,
                    origin: 'MANUAL',
                    status: 'CONFIRMED',
                  };
                  updateSample(
                    { ...sampleInput, obligations: [...sampleInput.obligations, added] },
                    state.stressResult?.scenario,
                  );
                  return;
                }
                await runwayApi.addObligation(session, {
                  name: payload.name,
                  category: payload.category,
                  payee: payload.payee,
                  asset: payload.asset,
                  amount_usd: payload.amountUsd,
                  frequency: payload.frequency,
                  next_due_date: payload.nextDueDate,
                });
                await refreshLiveState(session);
              }}
              onConfirmRevenue={async (id) => {
                if (session.mode === 'sample') {
                  const nextRevs: RevenueStream[] = sampleInput.revenues.map((r) =>
                    r.id === id ? { ...r, status: 'CONFIRMED', active: true } : r,
                  );
                  updateSample({ ...sampleInput, revenues: nextRevs }, state.stressResult?.scenario);
                  return;
                }
                await runwayApi.confirmRevenue(session, id);
                await refreshLiveState(session);
              }}
              onIgnoreRevenue={async (id) => {
                if (session.mode === 'sample') {
                  const nextRevs: RevenueStream[] = sampleInput.revenues.map((r) =>
                    r.id === id ? { ...r, status: 'IGNORED', active: false } : r,
                  );
                  updateSample({ ...sampleInput, revenues: nextRevs }, state.stressResult?.scenario);
                  return;
                }
                await runwayApi.updateRevenue(session, id, { status: 'IGNORED', active: false });
                await refreshLiveState(session);
              }}
              onToggleRevenueActive={async (id, active) => {
                if (session.mode === 'sample') {
                  const nextRevs = sampleInput.revenues.map((r) =>
                    r.id === id ? { ...r, active } : r,
                  );
                  updateSample({ ...sampleInput, revenues: nextRevs }, state.stressResult?.scenario);
                  return;
                }
                await runwayApi.updateRevenue(session, id, { active });
                await refreshLiveState(session);
              }}
              onDeleteRevenue={async (id) => {
                if (session.mode === 'sample') {
                  const nextRevs = sampleInput.revenues.filter((r) => r.id !== id);
                  updateSample({ ...sampleInput, revenues: nextRevs }, state.stressResult?.scenario);
                  return;
                }
                await runwayApi.deleteRevenue(session, id);
                await refreshLiveState(session);
              }}
              onAddManualRevenue={async (payload) => {
                if (session.mode === 'sample') {
                  const added: RevenueStream = {
                    id: `sample-rev-${Date.now()}`,
                    name: payload.name,
                    payer: payload.payer,
                    asset: payload.asset,
                    monthlyAmountUsd: payload.monthlyAmountUsd,
                    frequency: payload.frequency,
                    nextExpectedDate: payload.nextExpectedDate,
                    active: true,
                    origin: 'MANUAL',
                    status: 'CONFIRMED',
                  };
                  updateSample(
                    { ...sampleInput, revenues: [...sampleInput.revenues, added] },
                    state.stressResult?.scenario,
                  );
                  return;
                }
                await runwayApi.addRevenue(session, {
                  name: payload.name,
                  payer: payload.payer,
                  asset: payload.asset,
                  monthly_amount_usd: payload.monthlyAmountUsd,
                  frequency: payload.frequency,
                  next_expected_date: payload.nextExpectedDate,
                });
                await refreshLiveState(session);
              }}
            />
          )}

          {tab === 'stress' && (
            <StressView
              state={state}
              includeRevenue={includeRevenue}
              onToggleIncludeRevenue={async (next) => {
                setIncludeRevenue(next);
                if (session.mode === 'sample') {
                  updateSample(sampleInput, state.stressResult?.scenario, next);
                  return;
                }
                await refreshLiveState(session, next);
              }}
              onRunStress={async (scenario) => {
                if (session.mode === 'sample') {
                  updateSample(sampleInput, scenario);
                  return;
                }
                const stressed = await runwayApi.runStress(session, scenario);
                setState((prev) =>
                  prev
                    ? { ...prev, stressResult: stressed as unknown as TreasuryAppState['stressResult'] }
                    : prev,
                );
              }}
              onLoadReplay={async () => {
                if (session.mode === 'sample') return;
                const replay = await runwayApi.getReplay(session);
                setState((prev) =>
                  prev
                    ? { ...prev, replayResult: replay as unknown as TreasuryAppState['replayResult'] }
                    : prev,
                );
              }}
            />
          )}

          {tab === 'guard' && (
            <GuardView
              session={session}
              alerts={state.alerts}
              onOpenFix={(alertId) => setFixState({ open: true, ...(alertId ? { alertId } : {}) })}
              onOpenPay={() => setPayOpen(true)}
              onOpenSolanaPay={() => setSolanaPayOpen(true)}
              onDismiss={async (alertId) => {
                await runwayApi.dismissAlert(session, alertId);
                await refreshLiveState(session);
              }}
            />
          )}
        </main>
      </div>

      {/* Mobile bottom nav */}
      <nav className="mobile-nav">
        {navItems.map((item) => (
          <button
            key={item.id}
            className={`nav-btn ${tab === item.id ? 'active' : ''}`}
            onClick={() => setTab(item.id)}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      <WhyDrawer explanation={why} onClose={() => setWhy(null)} />

      <FixDrawer
        open={fixState.open}
        session={session}
        {...(fixState.alertId ? { alertId: fixState.alertId } : {})}
        sampleQuote={sampleQuote}
        onClose={() => setFixState({ open: false })}
        onCompleted={() => {
          if (session.mode !== 'sample') {
            void refreshLiveState(session);
          }
        }}
      />

      <PayDrawer
        open={payOpen}
        session={session}
        spendableNowUsd={state.snapshot.cashflow.spendableNowUsd}
        largePaymentThresholdUsd={state.policy.largePaymentThresholdUsd}
        onClose={() => setPayOpen(false)}
        onCompleted={() => {
          if (session.mode !== 'sample') {
            void refreshLiveState(session);
          }
        }}
      />

      <SolanaPayDrawer
        open={solanaPayOpen}
        session={session}
        suggestedShortfallUsd={
          sampleQuote ? Number(sampleQuote.remaining_gap_usd) || Number(sampleQuote.sell_usd) : 1000
        }
        onClose={() => setSolanaPayOpen(false)}
      />

      <SettingsDrawer
        open={settingsOpen}
        session={session}
        policy={state.policy}
        webhookUrl={webhookUrl}
        onSavePolicy={async (next: PolicyConfig) => {
          if (session.mode === 'sample') {
            updateSample({ ...sampleInput, policy: next }, state.stressResult?.scenario);
            return;
          }
          await runwayApi.updatePolicy(session, next);
          await refreshLiveState(session);
        }}
        onSaveWebhook={async (url) => {
          const res = await runwayApi.saveWebhook(session, url);
          setWebhookUrl(res.webhook_url);
        }}
        onDisconnect={handleDisconnect}
        onDeletedAccount={handleDisconnect}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
