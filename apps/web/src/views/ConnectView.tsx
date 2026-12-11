'use client';

import { useEffect, useMemo, useState } from 'react';
import { WalletReadyState, type Adapter } from '@solana/wallet-adapter-base';
import { useWallet } from '@solana/wallet-adapter-react';
import { ArrowLeft, ArrowRight, Check, Eye, Loader2, PlayCircle, Wallet } from 'lucide-react';
import { RunwayLogo } from '../components/BrandLogo.tsx';
import { TreasuryCoinRing } from '../components/TreasuryCoinRing.tsx';
import { isValidSolanaAddress } from '../lib/base58.ts';

export type EntryTab = 'wallet' | 'watch' | 'sample';

export function ConnectView({
  initialTab = 'wallet',
  onBackLanding,
  onConnectOwner,
  onConnectMock,
  onStartWatch,
  onStartSample,
  savedWallets,
  busy,
  error,
}: {
  initialTab?: EntryTab;
  onBackLanding: () => void;
  onConnectOwner: (adapterOverride?: Adapter) => Promise<void>;
  onConnectMock?: () => Promise<void>;
  onStartWatch: (address: string) => Promise<void>;
  onStartSample: () => void;
  savedWallets?: Array<{ address: string; totalUsd: number }>;
  busy: boolean;
  error: string | null;
}) {
  const mockEnabled = process.env.NEXT_PUBLIC_MOCK_WALLET_ENABLED === 'true';
  const { wallets, wallet: selectedWallet } = useWallet();
  const [entryTab, setEntryTab] = useState<EntryTab>(initialTab);
  const [chosenName, setChosenName] = useState<string | null>(null);
  const [watchAddr, setWatchAddr] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    setEntryTab(initialTab);
  }, [initialTab]);

  // Detect all installed browser wallets first, followed by any loadable adapters.
  const { detectedWallets, installedCount } = useMemo(() => {
    const seen = new Set<string>();
    const installed = wallets.filter((w) => {
      if (w.readyState !== WalletReadyState.Installed || seen.has(w.adapter.name)) return false;
      seen.add(w.adapter.name);
      return true;
    });
    const loadable = wallets.filter((w) => {
      if (
        w.readyState !== WalletReadyState.Loadable ||
        w.adapter.name === 'Mobile Wallet Adapter' ||
        seen.has(w.adapter.name)
      ) {
        return false;
      }
      seen.add(w.adapter.name);
      return true;
    });
    return {
      detectedWallets: [...installed, ...loadable],
      installedCount: installed.length,
    };
  }, [wallets]);

  // Keep a valid wallet pre-selected when detected wallets register.
  useEffect(() => {
    if (detectedWallets.length === 0) {
      setChosenName(null);
      return;
    }
    if (chosenName && detectedWallets.some((w) => w.adapter.name === chosenName)) {
      return;
    }
    const preferred =
      (selectedWallet &&
        detectedWallets.find((w) => w.adapter.name === selectedWallet.adapter.name)) ??
      detectedWallets[0];
    if (preferred) {
      setChosenName(preferred.adapter.name);
    }
  }, [detectedWallets, chosenName, selectedWallet]);

  const chosenWallet = useMemo(
    () => detectedWallets.find((w) => w.adapter.name === chosenName) ?? detectedWallets[0] ?? null,
    [detectedWallets, chosenName],
  );

  const handleSelectWallet = (adapter: Adapter) => {
    setLocalError(null);
    setChosenName(adapter.name);
  };

  const handlePrimaryConnect = async () => {
    setLocalError(null);
    if (!chosenWallet) {
      setLocalError('No wallet detected. Install a Solana wallet extension or use Watch mode.');
      return;
    }
    await onConnectOwner(chosenWallet.adapter);
  };

  const handleWatchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const trimmed = watchAddr.trim();
    if (!isValidSolanaAddress(trimmed)) {
      setLocalError('Please enter a valid 32-byte Solana base58 public address.');
      return;
    }
    await onStartWatch(trimmed);
  };

  const activeError = localError ?? error;

  return (
    <div className="rw-app rw-connect-shell">
      <div className="rw-canvas rw-connect-canvas">
        {/* Minimal Top Header */}
        <header className="rw-connect-topbar">
          <button
            type="button"
            className="rw-connect-brand"
            onClick={onBackLanding}
            aria-label="Back to Landing"
          >
            <span className="rw-connect-brand-mark">
              <RunwayLogo size={30} variant="dark" />
            </span>
            <span>Runway</span>
          </button>

          <button type="button" className="btn sm ghost" onClick={onBackLanding}>
            <ArrowLeft size={14} /> Back
          </button>
        </header>

        {/* Centered Minimal Two-Column Window */}
        <main className="rw-connect-stage">
          {/* Left: Brushed Metallic Coin-Ring Illustration */}
          <div className="rw-connect-visual">
            <TreasuryCoinRing className="rw-connect-illustration" />
          </div>

          {/* Right: Clean Minimal Wallet Detection Card */}
          <section className="rw-connect-card" aria-label="Connect wallet">
            <div className="rw-connect-card-head">
              <div>
                <h1 className="rw-connect-title">
                  {entryTab === 'wallet'
                    ? 'Connect wallet'
                    : entryTab === 'watch'
                      ? 'Watch address'
                      : 'Sample treasury'}
                </h1>
                <p className="rw-connect-sub">
                  {entryTab === 'wallet'
                    ? 'Select a detected wallet on this device.'
                    : entryTab === 'watch'
                      ? 'Inspect any public Solana treasury read-only.'
                      : 'Explore the offline reference treasury.'}
                </p>
              </div>

              {entryTab === 'wallet' && (
                <span
                  className={`rw-detect-pill ${installedCount > 0 ? 'is-ready' : ''}`}
                  title="Wallet Standard auto-detection"
                >
                  <span className="rw-detect-dot" aria-hidden="true" />
                  {installedCount > 0
                    ? `${installedCount} detected`
                    : detectedWallets.length > 0
                      ? `${detectedWallets.length} available`
                      : 'None found'}
                </span>
              )}
            </div>

            {activeError && (
              <div className="rw-connect-error" role="alert">
                {activeError}
              </div>
            )}

            {entryTab === 'wallet' && (
              <div className="stack" style={{ gap: 16 }}>
                {detectedWallets.length > 0 ? (
                  <div className="rw-wallet-list" role="radiogroup" aria-label="Detected wallets">
                    {detectedWallets.map((w) => {
                      const isSelected = chosenWallet?.adapter.name === w.adapter.name;
                      const isInstalled = w.readyState === WalletReadyState.Installed;
                      return (
                        <button
                          key={w.adapter.name}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          disabled={busy}
                          className={`rw-wallet-row ${isSelected ? 'selected' : ''}`}
                          onClick={() => handleSelectWallet(w.adapter)}
                        >
                          <span className="rw-wallet-meta">
                            <span className="rw-wallet-icon">
                              {w.adapter.icon ? (
                                <img
                                  src={w.adapter.icon}
                                  alt=""
                                  width={22}
                                  height={22}
                                  style={{ borderRadius: 6, display: 'block' }}
                                />
                              ) : (
                                <Wallet size={17} />
                              )}
                            </span>
                            <span className="rw-wallet-text">
                              <span className="rw-wallet-name">{w.adapter.name}</span>
                              <span className="rw-wallet-state">
                                {w.adapter.connected
                                  ? 'Connected'
                                  : isInstalled
                                    ? 'Detected'
                                    : 'Available'}
                              </span>
                            </span>
                          </span>

                          <span className={`rw-wallet-check ${isSelected ? 'checked' : ''}`}>
                            {isSelected && <Check size={12} strokeWidth={2.8} />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rw-wallet-empty">
                    <div className="rw-wallet-empty-icon">
                      <Wallet size={20} />
                    </div>
                    <div className="rw-wallet-empty-title">No wallet extension detected</div>
                    <div className="rw-wallet-empty-copy">
                      Install{' '}
                      <a href="https://phantom.app/" target="_blank" rel="noreferrer">
                        Phantom
                      </a>
                      ,{' '}
                      <a href="https://solflare.com/" target="_blank" rel="noreferrer">
                        Solflare
                      </a>
                      , or{' '}
                      <a href="https://backpack.app/" target="_blank" rel="noreferrer">
                        Backpack
                      </a>{' '}
                      in this browser, then refresh.
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  className="rw-connect-cta"
                  disabled={busy || !chosenWallet}
                  onClick={() => void handlePrimaryConnect()}
                >
                  {busy ? (
                    <>
                      <Loader2 size={16} className="rw-spin" />
                      Connecting…
                    </>
                  ) : (
                    <>
                      Connect Wallet
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>

                {mockEnabled && onConnectMock && (
                  <button
                    type="button"
                    className="btn sm"
                    disabled={busy}
                    onClick={() => void onConnectMock()}
                  >
                    Use Dev Mock Wallet
                  </button>
                )}
              </div>
            )}

            {entryTab === 'watch' && (
              <form onSubmit={handleWatchSubmit} className="stack" style={{ gap: 14 }}>
                <input
                  className="input mono"
                  value={watchAddr}
                  onChange={(e) => setWatchAddr(e.target.value)}
                  placeholder="Solana base58 address"
                  aria-label="Solana address"
                />
                <div className="stack" style={{ gap: 6 }}>
                  <div className="muted" style={{ fontSize: '0.75rem', fontWeight: 600 }}>
                    1-Click Live Mainnet Presets
                  </div>
                  <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
                    {[
                      { label: 'Mainnet Active Vault', address: '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM' },
                      { label: 'Ecosystem Reserve', address: '5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvuAi9' },
                    ].map((preset) => (
                      <button
                        key={preset.address}
                        type="button"
                        className="btn sm"
                        disabled={busy}
                        onClick={() => {
                          setWatchAddr(preset.address);
                          void onStartWatch(preset.address);
                        }}
                      >
                        <Eye size={12} /> {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
                {savedWallets && savedWallets.length > 0 && (
                  <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
                    {savedWallets.slice(0, 3).map((w) => (
                      <button
                        key={w.address}
                        type="button"
                        className="btn sm mono"
                        disabled={busy}
                        onClick={() => void onStartWatch(w.address)}
                      >
                        {w.address.slice(0, 4)}…{w.address.slice(-4)}
                      </button>
                    ))}
                  </div>
                )}
                <button
                  className="rw-connect-cta"
                  type="submit"
                  disabled={busy || !watchAddr.trim()}
                >
                  {busy ? 'Loading…' : 'Open Watch View'}
                  <ArrowRight size={16} />
                </button>
              </form>
            )}

            {entryTab === 'sample' && (
              <div className="stack" style={{ gap: 14 }}>
                <div className="rw-wallet-empty" style={{ textAlign: 'left', padding: '16px' }}>
                  <div className="rw-wallet-empty-copy" style={{ marginTop: 0 }}>
                    Launch the offline reference treasury ($8,000 USDC + 100 SOL) with simulated
                    runway and rebalance previews.
                  </div>
                </div>
                <button
                  type="button"
                  className="rw-connect-cta"
                  onClick={onStartSample}
                  disabled={busy}
                >
                  <PlayCircle size={16} />
                  Launch Sample
                </button>
              </div>
            )}

            {/* Quiet Secondary Mode Links */}
            <div className="rw-connect-card-foot">
              {entryTab !== 'wallet' ? (
                <button
                  type="button"
                  className="rw-text-link"
                  onClick={() => {
                    setLocalError(null);
                    setEntryTab('wallet');
                  }}
                >
                  <ArrowLeft size={13} /> Back to wallets
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="rw-text-link"
                    onClick={() => {
                      setLocalError(null);
                      setEntryTab('watch');
                    }}
                  >
                    <Eye size={13} /> Watch address
                  </button>
                  <button
                    type="button"
                    className="rw-text-link"
                    onClick={() => {
                      setLocalError(null);
                      setEntryTab('sample');
                    }}
                  >
                    Try sample
                  </button>
                </>
              )}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
