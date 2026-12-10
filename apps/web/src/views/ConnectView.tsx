'use client';

import { useEffect, useState } from 'react';
import { WalletReadyState, type Adapter } from '@solana/wallet-adapter-base';
import { useWallet } from '@solana/wallet-adapter-react';
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  Flame,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { RunwayLogo } from '../components/BrandLogo.tsx';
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
  const { wallets, select, wallet: selectedWallet } = useWallet();
  const [entryTab, setEntryTab] = useState<EntryTab>(initialTab);
  const [watchAddr, setWatchAddr] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    setEntryTab(initialTab);
  }, [initialTab]);

  const installedWallets = wallets.filter((w) => w.readyState === WalletReadyState.Installed);
  const loadableWallets = wallets.filter(
    (w) =>
      w.readyState === WalletReadyState.Loadable &&
      w.adapter.name !== 'Mobile Wallet Adapter',
  );
  const availableWallets = installedWallets.length > 0 ? installedWallets : loadableWallets;

  const handleWalletClick = async (adapter: Adapter) => {
    setLocalError(null);
    select(adapter.name);
    await onConnectOwner(adapter);
  };

  const handlePrimaryConnect = async () => {
    setLocalError(null);
    const chosen = selectedWallet ?? availableWallets[0];
    if (!chosen) {
      setLocalError('No browser wallet extension found. Switch to Watch or Sample mode.');
      return;
    }
    select(chosen.adapter.name);
    await onConnectOwner(chosen.adapter);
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

  return (
    <div className="rw-app">
      {/* Slim Dark Rail */}
      <aside className="rw-rail" aria-label="Workspace rail">
        <button
          type="button"
          className="rw-rail-brand"
          onClick={onBackLanding}
          title="Back to Landing"
          aria-label="Back to Landing"
        >
          <RunwayLogo size={24} variant="dark" />
        </button>

        <nav className="rw-rail-nav" aria-label="Entry modes">
          <button
            type="button"
            className={`rw-rail-btn ${entryTab === 'wallet' ? 'active' : ''}`}
            onClick={() => setEntryTab('wallet')}
            title="Connect Wallet"
          >
            <Wallet size={19} />
          </button>
          <button
            type="button"
            className={`rw-rail-btn ${entryTab === 'watch' ? 'active' : ''}`}
            onClick={() => setEntryTab('watch')}
            title="Watch-Only Address"
          >
            <Eye size={19} />
          </button>
          <button
            type="button"
            className={`rw-rail-btn ${entryTab === 'sample' ? 'active' : ''}`}
            onClick={() => setEntryTab('sample')}
            title="Interactive Sample"
          >
            <Sparkles size={19} />
          </button>
        </nav>

        <button
          type="button"
          className="rw-rail-btn"
          onClick={onBackLanding}
          title="Back to Landing"
          aria-label="Back to Landing"
        >
          <ArrowLeft size={19} />
        </button>
      </aside>

      {/* White Rounded Canvas */}
      <div className="rw-canvas">
        <header className="rw-topbar">
          <div>
            <h1 className="rw-title">Open Treasury Workspace</h1>
            <div className="rw-subtitle">
              Connect a Solana wallet via SIWS, watch any public vault, or explore §6.9 offline
            </div>
          </div>
          <button type="button" className="btn sm" onClick={onBackLanding}>
            <ArrowLeft size={14} /> Back to Landing
          </button>
        </header>

        <div className="rw-connect-grid">
          {/* Left: Pastel Preview Bento */}
          <div className="stack" style={{ gap: 16 }}>
            <div className="rw-portfolio-card">
              <div className="between">
                <div>
                  <div className="rw-hero-figure">$23,000.00</div>
                  <div className="muted" style={{ fontSize: '0.82rem', marginTop: 2 }}>
                    §6.9 Reference Treasury · $8,000 USDC + 100 SOL @ $150
                  </div>
                </div>
                <span className="chip critical">Action needed</span>
              </div>

              <div className="rw-pastel-grid" style={{ height: 'auto', marginTop: 8 }}>
                <div className="rw-pastel-card lavender" style={{ minHeight: 140, padding: 14 }}>
                  <div>
                    <div className="rw-pastel-val">18.2d</div>
                    <div className="rw-pastel-sub">Stable Runway</div>
                  </div>
                  <div className="rw-pastel-foot" style={{ marginTop: 10 }}>
                    <span className="rw-tile-badge"><ShieldCheck size={15} /></span>
                    <span className="mono" style={{ fontSize: '0.74rem', fontWeight: 700, color: '#b91c1c' }}>
                      Day +17 gap
                    </span>
                  </div>
                </div>

                <div className="rw-pastel-card mint" style={{ minHeight: 140, padding: 14 }}>
                  <div>
                    <div className="rw-pastel-val">52.4d</div>
                    <div className="rw-pastel-sub">Market Runway</div>
                  </div>
                  <div className="rw-pastel-foot" style={{ marginTop: 10 }}>
                    <span className="rw-tile-badge"><TrendingUp size={15} /></span>
                    <span className="mono" style={{ fontSize: '0.74rem', fontWeight: 700, color: '#15803d' }}>
                      1.72 mo
                    </span>
                  </div>
                </div>

                <div className="rw-pastel-card cream" style={{ minHeight: 140, padding: 14 }}>
                  <div>
                    <div className="rw-pastel-val">65.2%</div>
                    <div className="rw-pastel-sub">Volatile Share</div>
                  </div>
                  <div className="rw-pastel-foot" style={{ marginTop: 10 }}>
                    <span className="rw-tile-badge"><Flame size={15} /></span>
                    <span className="mono" style={{ fontSize: '0.74rem', fontWeight: 700, color: '#b45309' }}>
                      25% cap
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="rw-dark-cta-stack">
              <div className="rw-dark-cta" style={{ minHeight: 150, padding: 22 }}>
                <div style={{ position: 'relative', zIndex: 2 }}>
                  <div style={{ fontSize: '1.1rem', fontWeight: 700 }}>
                    Non-custodial <span className="rw-dark-cta-tag">SIWS</span> architecture
                  </div>
                  <p style={{ margin: '8px 0 0', fontSize: '0.84rem', color: '#a1a7b5', lineHeight: 1.5 }}>
                    No seed phrases ever requested. Jupiter swaps are simulated on Solana RPC before
                    wallet signing, and market feeds are proxied server-side by CoinGecko.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Entry Console */}
          <div className="card stack" style={{ gap: 18, padding: 24 }}>
            <div className="nav-pills" style={{ width: '100%', justifyContent: 'space-between' }}>
              <button
                type="button"
                className={`nav-pill ${entryTab === 'wallet' ? 'active' : ''}`}
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => setEntryTab('wallet')}
              >
                <Wallet size={15} /> Connect
              </button>
              <button
                type="button"
                className={`nav-pill ${entryTab === 'watch' ? 'active' : ''}`}
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => setEntryTab('watch')}
              >
                <Eye size={15} /> Watch
              </button>
              <button
                type="button"
                className={`nav-pill ${entryTab === 'sample' ? 'active' : ''}`}
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => setEntryTab('sample')}
              >
                <Sparkles size={15} /> Sample
              </button>
            </div>

            {(error || localError) && (
              <div
                className="card-surface"
                style={{ borderColor: '#fecaca', background: '#fef2f2', color: '#b91c1c', fontSize: '0.86rem' }}
              >
                {localError ?? error}
              </div>
            )}

            {entryTab === 'wallet' && (
              <div className="stack" style={{ gap: 14 }}>
                <p className="muted" style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.55 }}>
                  Sign in with Solana (SIWS) via Wallet Standard to unlock corrective Jupiter swaps,
                  guarded USDC/SOL payouts, and alert management.
                </p>
                {availableWallets.length > 0 ? (
                  <div className="stack" style={{ gap: 8 }}>
                    {availableWallets.map((w) => (
                      <button
                        key={w.adapter.name}
                        type="button"
                        disabled={busy}
                        className={`btn ${selectedWallet?.adapter.name === w.adapter.name ? 'primary' : ''}`}
                        onClick={() => void handleWalletClick(w.adapter)}
                        style={{ justifyContent: 'space-between' }}
                      >
                        <span className="row" style={{ gap: 8 }}>
                          {w.adapter.icon && (
                            <img src={w.adapter.icon} alt="" width={18} height={18} style={{ borderRadius: 4 }} />
                          )}
                          {w.adapter.name}
                        </span>
                        <span style={{ fontSize: '0.78rem', opacity: 0.85 }}>
                          {w.adapter.connected ? 'Connected' : 'Connect & Sign'}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="honesty-box">
                    No browser wallet extension detected (e.g.{' '}
                    <a href="https://phantom.app/" target="_blank" rel="noreferrer">
                      Phantom
                    </a>{' '}
                    or{' '}
                    <a href="https://solflare.com/" target="_blank" rel="noreferrer">
                      Solflare
                    </a>
                    ). Use <strong>Watch</strong> for any public address or <strong>Sample</strong>{' '}
                    offline.
                  </div>
                )}

                <div className="stack" style={{ gap: 8 }}>
                  <button
                    className="btn primary"
                    disabled={busy || availableWallets.length === 0}
                    onClick={() => void handlePrimaryConnect()}
                  >
                    {busy ? 'Connecting & Signing…' : 'Connect & Sign In'}
                    <ArrowRight size={15} />
                  </button>
                  {mockEnabled && onConnectMock && (
                    <button
                      type="button"
                      className="btn sm"
                      disabled={busy}
                      onClick={() => void onConnectMock()}
                    >
                      Mock Dev Wallet (SIWS)
                    </button>
                  )}
                </div>
              </div>
            )}

            {entryTab === 'watch' && (
              <form onSubmit={handleWatchSubmit} className="stack" style={{ gap: 14 }}>
                <p className="muted" style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.55 }}>
                  Paste any Solana wallet or Squads multisig vault public address. Live CoinGecko
                  prices and 120-day history; no wallet extension required.
                </p>
                <input
                  className="input mono"
                  value={watchAddr}
                  onChange={(e) => setWatchAddr(e.target.value)}
                  placeholder="Paste 32-byte Solana base58 address"
                />
                {savedWallets && savedWallets.length > 0 && (
                  <div className="stack" style={{ gap: 6 }}>
                    <div className="muted" style={{ fontSize: '0.76rem' }}>
                      Recently inspected
                    </div>
                    <div className="row">
                      {savedWallets.slice(0, 3).map((w) => (
                        <button
                          key={w.address}
                          type="button"
                          className="btn sm mono"
                          disabled={busy}
                          onClick={() => void onStartWatch(w.address)}
                        >
                          {w.address.slice(0, 4)}…{w.address.slice(-4)} ($
                          {Math.round(w.totalUsd).toLocaleString()})
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <button className="btn primary" type="submit" disabled={busy || !watchAddr.trim()}>
                  {busy ? 'Loading live treasury…' : 'Open Watch-Only Dashboard'}
                  <ArrowRight size={15} />
                </button>
              </form>
            )}

            {entryTab === 'sample' && (
              <div className="stack" style={{ gap: 14 }}>
                <p className="muted" style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.55 }}>
                  Launch the deterministic §6.9 golden treasury ($8,000 USDC + 100 SOL at $150,
                  $13,370.54/mo burn, Day +17 payroll alert, and $9,250 swap simulation) completely
                  offline.
                </p>
                <button className="btn primary" onClick={onStartSample} disabled={busy}>
                  <PlayCircle size={16} /> Launch Sample Treasury
                </button>
              </div>
            )}

            <div
              className="between muted"
              style={{
                borderTop: '1px solid var(--rw-border)',
                paddingTop: 14,
                fontSize: '0.76rem',
              }}
            >
              <span>URL Watch param: ?watch=&lt;address&gt;</span>
              <span>Computed by Runway Treasury</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
