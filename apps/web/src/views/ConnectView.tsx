'use client';

import { useEffect, useState } from 'react';
import { WalletReadyState, type Adapter } from '@solana/wallet-adapter-base';
import { useWallet } from '@solana/wallet-adapter-react';
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { AtmosphereCardArt } from '../components/AtmosphereCardArt.tsx';
import { RunwayLogo, SolanaLogo } from '../components/BrandLogo.tsx';
import { DotMatrixText } from '../components/DotMatrixText.tsx';
import { SculpturalHorizon } from '../components/SculpturalHorizon.tsx';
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
    <div className="shell ms-shell-stage">
      <div className="ms-banner-backdrop" aria-hidden="true">
        <SculpturalHorizon variant="banner" />
      </div>
      <header className="cmd-header">
        <div className="cmd-header-inner">
          <div className="brand">
            <div className="brand-mark">
              <RunwayLogo size={28} />
            </div>
            <div>
              <div className="row" style={{ gap: 8 }}>
                <span>Runway Treasury</span>
                <SolanaLogo size={16} />
              </div>
              <div className="brand-sub">Workspace Access Console</div>
            </div>
          </div>
          <div />
          <div className="header-actions">
            <button type="button" className="ms-dark-pill-btn" onClick={onBackLanding}>
              <ArrowLeft size={14} /> Back to Landing
            </button>
          </div>
        </div>
      </header>

      <main className="connect-layout" style={{ marginTop: 32, position: 'relative', zIndex: 5 }}>
        {/* Left: Dashboard Preview & Guarantees */}
        <div className="stack" style={{ gap: 20 }}>
          <div>
            <div className="eyebrow" style={{ marginBottom: 12 }}>Runway Dashboard</div>
            <DotMatrixText
              lines={['Connect Or Watch', 'A Solana Treasury']}
              as="h1"
              size="section"
              align="left"
            />
            <p className="muted" style={{ margin: '14px 0 0', fontSize: '0.94rem', lineHeight: 1.6 }}>
              Inspect conservative <strong>Stable runway</strong>, <strong>Market runway</strong>,
              120-day auto-detected payroll obligations, stress scenarios, and one-click Jupiter
              corrective swaps.
            </p>
          </div>

          <div className="card-hero stack" style={{ gap: 14, position: 'relative', overflow: 'hidden' }}>
            <AtmosphereCardArt scene="horizon" subtle />
            <div className="between" style={{ position: 'relative', zIndex: 2 }}>
              <span className="eyebrow">§6.9 Reference Treasury Preview</span>
              <span className="chip critical">Action needed</span>
            </div>
            <div className="grid-2" style={{ position: 'relative', zIndex: 2 }}>
              <div className="card-surface">
                <div className="muted" style={{ fontSize: '0.78rem' }}>
                  Stable runway (USDC alone)
                </div>
                <div className="hero-num" style={{ fontSize: '2rem', color: '#34d399', marginTop: 4 }}>
                  18.2d
                </div>
                <div className="muted" style={{ fontSize: '0.78rem', marginTop: 4 }}>
                  Underfunded Day +17
                </div>
              </div>
              <div className="card-surface">
                <div className="muted" style={{ fontSize: '0.78rem' }}>
                  Market runway (incl. SOL)
                </div>
                <div className="hero-num" style={{ fontSize: '2rem', color: 'var(--lavender)', marginTop: 4 }}>
                  52.4d
                </div>
                <div className="muted" style={{ fontSize: '0.78rem', marginTop: 4 }}>
                  65.2% volatile → $9,250 swap fix
                </div>
              </div>
            </div>
            <div className="between" style={{ fontSize: '0.8rem', position: 'relative', zIndex: 2 }}>
              <span className="row" style={{ gap: 6, color: '#86efac' }}>
                <ShieldCheck size={14} /> Non-custodial · No seed phrases
              </span>
              <span className="muted">Data by CoinGecko</span>
            </div>
          </div>
        </div>

        {/* Right: Entry Console */}
        <div className="card stack" style={{ gap: 18, padding: 24 }}>
          <div>
            <div className="eyebrow">Select Mode</div>
            <h2 style={{ margin: '4px 0 0', fontSize: '1.28rem' }}>Open Treasury Workspace</h2>
          </div>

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
              style={{ borderColor: 'rgba(239, 68, 68, 0.5)', color: '#fecaca', fontSize: '0.88rem' }}
            >
              {localError ?? error}
            </div>
          )}

          {entryTab === 'wallet' && (
            <div className="stack" style={{ gap: 14 }}>
              <p className="muted" style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.5 }}>
                Sign in with Solana (SIWS) via Wallet Standard to unlock corrective swaps, guarded
                USDC/SOL payouts, and alert management.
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
              <p className="muted" style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.5 }}>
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
              <p className="muted" style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.5 }}>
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
              borderTop: '1px solid var(--border)',
              paddingTop: 14,
              fontSize: '0.76rem',
            }}
          >
            <span>URL Watch param: ?watch=&lt;address&gt;</span>
            <span>Computed by Runway Treasury</span>
          </div>
        </div>
      </main>
    </div>
  );
}
