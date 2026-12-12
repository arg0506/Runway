'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import type { Adapter, MessageSignerWalletAdapter } from '@solana/wallet-adapter-base';
import { useWallet } from '@solana/wallet-adapter-react';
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
import { runwayApi } from '../lib/api.ts';
import { encodeBase58 } from '../lib/base58.ts';
import { registerServiceWorker } from '../lib/push.ts';
import {
  computeSampleState,
  computeSampleSwapQuote,
  createInitialSampleInput,
} from '../lib/sampleRuntime.ts';
import type {
  AuthSession,
  SwapQuoteResponse,
  TreasuryAppState,
  ViewTab,
  WhyExplanation,
} from '../lib/types.ts';
import type { EntryTab } from '../views/ConnectView.tsx';

export type DashboardTab = 'overview' | 'obligations' | 'stress' | 'guard';

const TAB_TO_PATH: Record<ViewTab, string> = {
  landing: '/',
  connect: '/app',
  overview: '/overview',
  obligations: '/obligations',
  stress: '/stress',
  guard: '/guard',
};

interface TreasuryContextValue {
  session: AuthSession | null;
  state: TreasuryAppState | null;
  sampleInput: TreasuryInput;
  busy: boolean;
  error: string | null;
  setError: (err: string | null) => void;
  connectInitialTab: EntryTab;
  setConnectInitialTab: (t: EntryTab) => void;
  savedWallets: Array<{ address: string; totalUsd: number; stableDays: number | null }>;
  includeRevenue: boolean;
  webhookUrl: string | null;
  why: WhyExplanation | null;
  setWhy: (w: WhyExplanation | null) => void;
  fixState: { open: boolean; alertId?: string };
  setFixState: (s: { open: boolean; alertId?: string }) => void;
  payOpen: boolean;
  setPayOpen: (open: boolean) => void;
  solanaPayOpen: boolean;
  setSolanaPayOpen: (open: boolean) => void;
  settingsOpen: boolean;
  setSettingsOpen: (open: boolean) => void;
  navigateTab: (next: ViewTab) => void;
  handleConnectOwner: (adapterOverride?: Adapter) => Promise<void>;
  handleConnectMock: () => Promise<void>;
  handleStartWatch: (address: string) => Promise<void>;
  handleStartSample: () => void;
  handleDisconnect: () => void;
  refreshLiveState: (activeSession: AuthSession, includeRevFlag?: boolean) => Promise<void>;
  updateSample: (
    nextInput: TreasuryInput,
    stressScenario?: StressScenario | null,
    includeRevFlag?: boolean,
  ) => void;
  setState: React.Dispatch<React.SetStateAction<TreasuryAppState | null>>;
  setIncludeRevenue: React.Dispatch<React.SetStateAction<boolean>>;
  setWebhookUrl: React.Dispatch<React.SetStateAction<string | null>>;
  sampleQuote: SwapQuoteResponse | null;
}

const SESSION_STORAGE_KEY = 'runway_auth_session';

function readStoredSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed || typeof parsed.mode !== 'string' || typeof parsed.address !== 'string') {
      return null;
    }
    if (parsed.mode !== 'sample') {
      if (!parsed.token) return null;
      if (parsed.expiresAt && Number.isFinite(Date.parse(parsed.expiresAt)) && Date.parse(parsed.expiresAt) <= Date.now()) {
        window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
        return null;
      }
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeStoredSession(next: AuthSession | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!next) {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore storage quota errors
  }
}

const TreasuryContext = createContext<TreasuryContextValue | null>(null);

export function TreasuryProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { publicKey, signMessage, connected, disconnect, select, wallet } = useWallet();

  const [session, setSession] = useState<AuthSession | null>(null);
  const [connectInitialTab, setConnectInitialTab] = useState<EntryTab>('wallet');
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
  >([]);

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

  const navigateTab = (next: ViewTab) => {
    const targetPath = TAB_TO_PATH[next];
    if (pathname !== targetPath) {
      router.push(targetPath);
    }
  };

  const refreshLiveState = async (activeSession: AuthSession, includeRevFlag = includeRevenue) => {
    // Watch mode is a public preview: stored payroll data, alerts, policy, and
    // webhook config are owner-only. Use the live on-chain snapshot + defaults.
    const isWatch = activeSession.mode === 'watch';
    const [runwayRes, oblRes, alertsRes, policyRes, webhookRes] = await Promise.all([
      runwayApi.getRunway(activeSession, 90, includeRevFlag),
      isWatch
        ? Promise.resolve({ obligations: [], revenues: [] })
        : runwayApi.getObligations(activeSession),
      isWatch ? Promise.resolve({ alerts: [] }) : runwayApi.getAlerts(activeSession),
      isWatch ? Promise.resolve({ policy: DEFAULT_POLICY }) : runwayApi.getPolicy(activeSession),
      isWatch
        ? Promise.resolve({ webhook_url: null })
        : runwayApi.getWebhook(activeSession).catch(() => ({ webhook_url: null })),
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
      writeStoredSession(nextSession);
      await refreshLiveState(nextSession);
      navigateTab(pathname === '/guard' ? 'guard' : 'overview');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start watch-only session');
      if (pathname === '/') {
        setConnectInitialTab('watch');
        navigateTab('connect');
      }
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    try {
      const raw = localStorage.getItem('runway_saved_wallets');
      if (raw) {
        const parsed = JSON.parse(raw) as Array<{
          address: string;
          totalUsd: number;
          stableDays: number | null;
        }>;
        if (Array.isArray(parsed)) setSavedWallets(parsed);
      }
    } catch {
      // ignore storage read errors
    }
    void registerServiceWorker();
    router.prefetch('/overview');
    router.prefetch('/obligations');
    router.prefetch('/stress');
    router.prefetch('/guard');
    router.prefetch('/docs');
    const params = new URLSearchParams(window.location.search);
    const watchParam = params.get('watch');
    if (watchParam) {
      void handleStartWatch(watchParam);
    } else if (params.get('sample') === '1') {
      handleStartSample();
    } else {
      const restored = readStoredSession();
      if (restored) {
        if (restored.mode === 'sample') {
          const initial = createInitialSampleInput();
          setSampleInput(initial);
          setSession(restored);
          setState(computeSampleState(initial, 90, false));
        } else {
          setSession(restored);
          void refreshLiveState(restored).catch(() => {
            writeStoredSession(null);
            setSession(null);
            setState(null);
          });
        }
      } else if (params.get('tab') === 'watch') {
        setConnectInitialTab('watch');
      }
    }
    if (window.location.pathname === '/guard') {
      const alertId = params.get('alert') ?? undefined;
      if (params.get('action') === 'fix') {
        setFixState({ open: true, ...(alertId ? { alertId } : {}) });
      }
    }
  }, []);

  const formatWalletError = (err: unknown): string => {
    const rawMsg =
      err instanceof Error
        ? err.message || err.name
        : typeof err === 'string'
          ? err
          : err && typeof err === 'object' && 'message' in err && typeof (err as { message?: unknown }).message === 'string'
            ? (err as { message: string }).message
            : 'Wallet sign-in failed';
    const lower = rawMsg.toLowerCase();
    if (
      lower.includes('reject') ||
      lower.includes('declined') ||
      lower.includes('cancel') ||
      lower.includes('closed') ||
      lower.includes('4001')
    ) {
      return 'Wallet request was rejected or closed. Approve the connection and signature in your wallet, or try Watch-only mode.';
    }
    if (lower.includes('notready') || lower.includes('not ready')) {
      return 'Wallet extension is not ready. Unlock or refresh your wallet extension and try again.';
    }
    if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('load failed')) {
      return 'Unable to reach the Runway API server. Ensure the API server is running and allows this origin.';
    }
    return rawMsg || 'Wallet sign-in failed';
  };

  const handleConnectOwner = async (adapterOverride?: Adapter) => {
    setError(null);
    setBusy(true);
    try {
      const adapter = adapterOverride ?? wallet?.adapter;
      if (!adapter) {
        throw new Error('Select an installed Solana wallet first.');
      }

      if (wallet?.adapter && wallet.adapter !== adapter && wallet.adapter.connected) {
        try {
          await wallet.adapter.disconnect();
        } catch {
          // ignore disconnect errors from a previously selected wallet
        }
      }

      if (wallet?.adapter !== adapter) {
        select(adapter.name);
      }

      if (!adapter.connected || !adapter.publicKey) {
        await adapter.connect();
      }

      const activePubkey = adapter.publicKey ?? (wallet?.adapter === adapter ? publicKey : null);
      if (!activePubkey) {
        throw new Error('Wallet connected, but did not provide a public key. Try reconnecting.');
      }

      const signerAdapter = adapter as Partial<MessageSignerWalletAdapter>;
      const signFn =
        typeof signerAdapter.signMessage === 'function'
          ? signerAdapter.signMessage.bind(signerAdapter)
          : wallet?.adapter === adapter
            ? signMessage
            : undefined;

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
      writeStoredSession(nextSession);
      await refreshLiveState(nextSession);
      navigateTab(pathname === '/guard' ? 'guard' : 'overview');
    } catch (err) {
      setError(formatWalletError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleConnectMock = async () => {
    setError(null);
    setBusy(true);
    try {
      const subtle = window.crypto?.subtle;
      if (!subtle) {
        throw new Error('WebCrypto is unavailable in this browser.');
      }
      const kp = (await subtle.generateKey('Ed25519', true, ['sign', 'verify'])) as CryptoKeyPair;
      const spki = new Uint8Array(await subtle.exportKey('spki', kp.publicKey));
      const address = encodeBase58(spki.slice(-32));
      const { message } = await runwayApi.requestNonce(address);
      const sigBuf = await subtle.sign('Ed25519', kp.privateKey, new TextEncoder().encode(message));
      const signature = encodeBase58(new Uint8Array(sigBuf));
      const verified = await runwayApi.verifySiws(address, message, signature);
      const nextSession: AuthSession = {
        mode: 'owner',
        address: verified.address,
        token: verified.session_token,
        expiresAt: verified.expires_at,
      };
      setSession(nextSession);
      writeStoredSession(nextSession);
      await refreshLiveState(nextSession);
      navigateTab(pathname === '/guard' ? 'guard' : 'overview');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Mock dev wallet SIWS failed');
    } finally {
      setBusy(false);
    }
  };

  const handleStartSample = () => {
    setError(null);
    const initial = createInitialSampleInput();
    setSampleInput(initial);
    const nextSession: AuthSession = {
      mode: 'sample',
      address: 'SampleTreasury111111111111111111111111111111',
      token: null,
      expiresAt: null,
    };
    setSession(nextSession);
    writeStoredSession(nextSession);
    setState(computeSampleState(initial, 90, false));
    if (
      pathname === '/guard' ||
      pathname === '/stress' ||
      pathname === '/obligations' ||
      pathname === '/overview'
    ) {
      navigateTab(pathname.slice(1) as ViewTab);
    } else {
      navigateTab('overview');
    }
  };

  const handleDisconnect = () => {
    writeStoredSession(null);
    setSession(null);
    setState(null);
    setSettingsOpen(false);
    navigateTab('connect');
    if (connected) {
      void disconnect().catch(() => {
        // ignore adapter disconnect errors during sign-out
      });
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

  const watchSizing = useMemo(
    () =>
      session?.mode === 'watch' && state
        ? computeSwapSizing({
            snapshot: state.snapshot,
            obligations: state.obligations,
            revenues: state.revenues,
            asOfDate: state.snapshot.asOfDate,
            policy: state.policy,
          })
        : null,
    [session?.mode, state],
  );

  const watchSolPrice =
    state?.snapshot.valuation.items.find(
      (i) => !i.isStablecoin && (i.symbol.toUpperCase() === 'SOL' || i.symbol.toUpperCase() === 'WSOL'),
    )?.priceUsd ?? 0;

  const sampleQuote: SwapQuoteResponse | null = useMemo(() => {
    if (session?.mode === 'sample' && state) {
      return computeSampleSwapQuote(sampleInput, state.obligations, state.policy);
    }
    if (session?.mode === 'watch' && state && watchSizing && watchSizing.sellUsd > 0) {
      return {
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
      };
    }
    return null;
  }, [session?.mode, state, sampleInput, watchSizing, watchSolPrice]);

  const contextValue = useMemo<TreasuryContextValue>(
    () => ({
      session,
      state,
      sampleInput,
      busy,
      error,
      setError,
      connectInitialTab,
      setConnectInitialTab,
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
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      session,
      state,
      sampleInput,
      busy,
      error,
      connectInitialTab,
      savedWallets,
      includeRevenue,
      webhookUrl,
      why,
      fixState,
      payOpen,
      solanaPayOpen,
      settingsOpen,
      sampleQuote,
      pathname,
    ],
  );

  return (
    <TreasuryContext.Provider value={contextValue}>
      {children}
    </TreasuryContext.Provider>
  );
}

export function useTreasury(): TreasuryContextValue {
  const ctx = useContext(TreasuryContext);
  if (!ctx) {
    throw new Error('useTreasury must be used inside TreasuryProvider');
  }
  return ctx;
}
