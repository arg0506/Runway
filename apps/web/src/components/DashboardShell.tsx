'use client';

import { useState } from 'react';
import {
  BarChart2,
  Bell,
  Box,
  ChevronDown,
  LayoutGrid,
  LogOut,
  Search,
  Settings,
  User,
  Wallet,
} from 'lucide-react';
import type {
  Frequency,
  Obligation,
  ObligationCategory,
  PolicyConfig,
  RevenueStream,
} from '@runway/engine';
import { type DashboardTab, useTreasury } from '../context/TreasuryContext.tsx';
import { runwayApi } from '../lib/api.ts';
import type { TreasuryAppState } from '../lib/types.ts';
import { ConnectView } from '../views/ConnectView.tsx';
import { GuardView } from '../views/GuardView.tsx';
import { HomeView } from '../views/HomeView.tsx';
import { ObligationsView } from '../views/ObligationsView.tsx';
import { StressView } from '../views/StressView.tsx';
import { RunwayLogo } from './BrandLogo.tsx';
import { FixDrawer } from './FixDrawer.tsx';
import { PayDrawer } from './PayDrawer.tsx';
import { SettingsDrawer } from './SettingsDrawer.tsx';
import { SolanaPayDrawer } from './SolanaPayDrawer.tsx';
import { WhyDrawer } from './WhyDrawer.tsx';

const TAB_TITLES: Record<DashboardTab, { title: string; subtitle: string }> = {
  overview: {
    title: 'Overview',
    subtitle: 'Liquid stablecoin runway, market reserves & upcoming obligations',
  },
  obligations: {
    title: 'Obligations',
    subtitle: '120-day auto-detected payroll, recurring burn & revenue streams',
  },
  stress: {
    title: 'Stress Lab',
    subtitle: 'Drawdown sensitivity, expense shocks & 365-day CoinGecko replay',
  },
  guard: {
    title: 'Runway Guard',
    subtitle: '2-observation depeg checks, Jupiter swaps & spendable-guarded payouts',
  },
};

export function DashboardShell({ activeTab }: { activeTab: DashboardTab }) {
  const {
    session,
    state,
    sampleInput,
    busy,
    error,
    setError,
    connectInitialTab,
    savedWallets,
    includeRevenue,
    webhookUrl,
    why,
    setWhy,
    fixState,
    setFixState,
    payOpen,
    setPayOpen,
    solanaPayOpen,
    setSolanaPayOpen,
    settingsOpen,
    setSettingsOpen,
    navigateTab,
    handleConnectOwner,
    handleConnectMock,
    handleStartWatch,
    handleStartSample,
    handleDisconnect,
    refreshLiveState,
    updateSample,
    setState,
    setIncludeRevenue,
    setWebhookUrl,
    sampleQuote,
  } = useTreasury();

  const [walletMenuOpen, setWalletMenuOpen] = useState(false);

  if (!session || !state) {
    return (
      <ConnectView
        initialTab={connectInitialTab}
        onBackLanding={() => {
          setError(null);
          navigateTab('landing');
        }}
        onConnectOwner={handleConnectOwner}
        onConnectMock={handleConnectMock}
        onStartWatch={handleStartWatch}
        onStartSample={handleStartSample}
        savedWallets={savedWallets}
        busy={busy}
        error={error}
      />
    );
  }

  const openAlertsCount = state.alerts.filter((a) => a.status === 'OPEN').length;
  const pageMeta = TAB_TITLES[activeTab];

  const navItems: Array<{ id: DashboardTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'overview', label: 'Overview', icon: <LayoutGrid size={19} /> },
    { id: 'obligations', label: 'Obligations', icon: <Wallet size={19} /> },
    { id: 'stress', label: 'Stress Lab', icon: <BarChart2 size={19} /> },
    {
      id: 'guard',
      label: 'Guard',
      icon: <Box size={19} />,
      ...(openAlertsCount > 0 ? { badge: openAlertsCount } : {}),
    },
  ];

  const shortAddress =
    session.mode === 'sample'
      ? 'Sample Treasury'
      : `${session.address.slice(0, 4)}…${session.address.slice(-4)}`;

  return (
    <div className="rw-app">
      {/* Left Slim Dark Rail */}
      <aside className="rw-rail" aria-label="Primary sidebar">
        <button
          type="button"
          className="rw-rail-brand"
          title="Back to Runway Landing"
          aria-label="Runway Treasury Home"
          onClick={() => navigateTab('landing')}
        >
          <RunwayLogo size={24} variant="dark" />
        </button>

        <nav className="rw-rail-nav" aria-label="Primary navigation">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              title={item.label}
              aria-label={item.label}
              className={`rw-rail-btn ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => {
                setWalletMenuOpen(false);
                navigateTab(item.id);
              }}
            >
              {item.icon}
              {item.badge !== undefined && <span className="rw-rail-dot">{item.badge}</span>}
            </button>
          ))}
          <button
            type="button"
            title="Policy & Settings"
            aria-label="Policy & Settings"
            className={`rw-rail-btn ${settingsOpen ? 'active' : ''}`}
            onClick={() => setSettingsOpen(true)}
          >
            <User size={19} />
          </button>
        </nav>

        <button
          type="button"
          className="rw-rail-btn"
          title="Switch wallet / disconnect"
          aria-label="Disconnect"
          onClick={handleDisconnect}
        >
          <LogOut size={19} />
        </button>
      </aside>

      {/* Main Pure-White Rounded Canvas */}
      <div className="rw-canvas">
        <header className="rw-topbar">
          <div>
            <h1 className="rw-title">{pageMeta.title}</h1>
            <div className="rw-subtitle">
              {pageMeta.subtitle} · <span>{state.attribution.label}</span>
            </div>
          </div>

          <div className="rw-topbar-actions">
            <button
              type="button"
              className="rw-icon-circle"
              title="Explore obligations & 120d history"
              aria-label="Inspect obligations"
              onClick={() => navigateTab('obligations')}
            >
              <Search size={17} />
            </button>

            <button
              type="button"
              className="rw-icon-circle"
              title={openAlertsCount > 0 ? `${openAlertsCount} open Guard alerts` : 'Runway Guard'}
              aria-label="Open Runway Guard alerts"
              onClick={() => navigateTab('guard')}
            >
              <Bell size={17} />
              {openAlertsCount > 0 && <span className="rw-bell-dot" />}
            </button>

            <button
              type="button"
              className="rw-icon-circle"
              title="Policy & Settings"
              aria-label="Policy & Settings"
              onClick={() => setSettingsOpen(true)}
            >
              <Settings size={17} />
            </button>

            <div className="wallet-pill">
              <button
                type="button"
                className="rw-account-pill"
                onClick={() => setWalletMenuOpen((o) => !o)}
                aria-expanded={walletMenuOpen}
              >
                <span className="rw-avatar-badge">
                  {session.mode === 'owner' ? 'OW' : session.mode === 'watch' ? 'WT' : 'SM'}
                </span>
                <span className={session.mode === 'sample' ? '' : 'mono'}>{shortAddress}</span>
                <ChevronDown size={14} color="#7b8394" />
              </button>

              {walletMenuOpen && (
                <div className="wallet-menu">
                  <div className="muted" style={{ fontSize: '0.75rem' }}>
                    Active session ({session.mode})
                  </div>
                  <div className="mono" style={{ fontSize: '0.76rem', wordBreak: 'break-all' }}>
                    {session.address}
                  </div>
                  {savedWallets.length > 0 && (
                    <>
                      <div
                        className="muted"
                        style={{
                          fontSize: '0.74rem',
                          borderTop: '1px solid var(--rw-border)',
                          paddingTop: 8,
                        }}
                      >
                        Saved Treasuries · $
                        {savedWallets
                          .reduce((s, w) => s + w.totalUsd, 0)
                          .toLocaleString(undefined, { maximumFractionDigits: 0 })}
                      </div>
                      {savedWallets.map((w) => (
                        <button
                          key={w.address}
                          className={`btn sm ${w.address === session.address ? 'primary' : 'ghost'}`}
                          style={{ justifyContent: 'space-between' }}
                          onClick={() => {
                            setWalletMenuOpen(false);
                            void handleStartWatch(w.address);
                          }}
                        >
                          <span className="mono">
                            {w.address.slice(0, 4)}…{w.address.slice(-4)}
                          </span>
                          <span>${Math.round(w.totalUsd).toLocaleString()}</span>
                        </button>
                      ))}
                    </>
                  )}
                  <button
                    className="btn sm ghost"
                    style={{
                      justifyContent: 'flex-start',
                      borderTop: '1px solid var(--rw-border)',
                      marginTop: 4,
                    }}
                    onClick={() => {
                      setWalletMenuOpen(false);
                      handleDisconnect();
                    }}
                  >
                    <LogOut size={14} /> Switch wallet / disconnect
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {session.mode === 'sample' && (
          <div className="banner sample">
            <span>
              <strong>Sample data — not a real wallet.</strong> Interactive §6.9 golden treasury
              preview.
            </span>
            <button className="btn sm" onClick={handleDisconnect}>
              Connect real wallet
            </button>
          </div>
        )}

        {session.mode === 'watch' && (
          <div className="banner watch">
            <span>
              <strong>Watch-only mode.</strong> Live valuation and detection enabled; swaps &amp;
              payments require connecting the owner wallet.
            </span>
            <button className="btn sm" onClick={handleDisconnect}>
              Connect owner
            </button>
          </div>
        )}

        {error && (
          <div className="card-surface" style={{ borderColor: '#fecaca', background: '#fef2f2', color: '#b91c1c' }}>
            {error}
          </div>
        )}

        <main style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          {activeTab === 'overview' && (
            <HomeView
              state={state}
              onOpenWhy={setWhy}
              onFixAlert={(alertId) => setFixState({ open: true, ...(alertId ? { alertId } : {}) })}
              onGoObligations={() => navigateTab('obligations')}
              onGoStress={() => navigateTab('stress')}
            />
          )}

          {activeTab === 'obligations' && (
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
              onEdit={async (id, patch) => {
                if (session.mode === 'sample') {
                  const nextObls: Obligation[] = sampleInput.obligations.map((o) =>
                    o.id === id ? { ...o, ...patch } : o,
                  );
                  updateSample({ ...sampleInput, obligations: nextObls }, state.stressResult?.scenario);
                  return;
                }
                await runwayApi.updateObligation(session, id, {
                  name: patch.name,
                  category: patch.category,
                  amount_usd: patch.amountUsd,
                  frequency: patch.frequency,
                  next_due_date: patch.nextDueDate,
                });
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

          {activeTab === 'stress' && (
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

          {activeTab === 'guard' && (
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

      <nav className="mobile-nav" aria-label="Mobile navigation">
        {navItems.map((item) => (
          <button
            key={item.id}
            className={`mobile-nav-btn ${activeTab === item.id ? 'active' : ''}`}
            onClick={() => navigateTab(item.id)}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.badge !== undefined && <span className="nav-badge-dot">{item.badge}</span>}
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
