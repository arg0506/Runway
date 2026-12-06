import { useState } from 'react';
import { WalletReadyState, type Adapter } from '@solana/wallet-adapter-base';
import { useWallet } from '@solana/wallet-adapter-react';
import { Eye, PlayCircle, ShieldCheck, Wallet } from 'lucide-react';
import { isValidSolanaAddress } from '../lib/base58.ts';

export function ConnectView({
  onConnectOwner,
  onStartWatch,
  onStartSample,
  busy,
  error,
}: {
  onConnectOwner: (adapterOverride?: Adapter) => Promise<void>;
  onStartWatch: (address: string) => Promise<void>;
  onStartSample: () => void;
  busy: boolean;
  error: string | null;
}) {
  const { wallets, select, wallet: selectedWallet } = useWallet();
  const [watchAddr, setWatchAddr] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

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
      setLocalError('No browser wallet found. Install Phantom or Solflare, or use Watch-only / Sample mode.');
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
    <div style={{ maxWidth: 880, margin: '28px auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="card" style={{ padding: 28 }}>
        <div className="chip info" style={{ marginBottom: 14 }}>
          <ShieldCheck size={14} /> No custody. No seed phrases.
        </div>
        <h1 style={{ margin: '0 0 10px', fontSize: '2rem', letterSpacing: '-0.03em' }}>
          How many days of payroll can your Solana treasury fund?
        </h1>
        <p className="muted" style={{ margin: 0, fontSize: '1.02rem', lineHeight: 1.55 }}>
          Runway Treasury auto-detects recurring obligations from on-chain history, separates
          conservative <strong>Stable runway</strong> from <strong>Market runway</strong>, stress-tests
          against historical drawdowns, and builds one-click corrective swaps you sign in your browser wallet.
        </p>
      </div>

      {(error || localError) && (
        <div className="card" style={{ borderColor: 'rgba(239,68,68,0.55)', color: '#fecaca' }}>
          {localError ?? error}
        </div>
      )}

      <div className="grid-3">
        {/* Owner Connect */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
          <div>
            <div className="row" style={{ marginBottom: 8 }}>
              <Wallet size={20} color="#14b8a6" />
              <h3 style={{ margin: 0 }}>Connect Wallet</h3>
            </div>
            <p className="muted" style={{ fontSize: '0.88rem', lineHeight: 1.45 }}>
              Sign in with Solana (SIWS) via Wallet Standard to unlock corrective swaps and guarded payouts.
            </p>
            {availableWallets.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
                {availableWallets.map((w) => (
                  <button
                    key={w.adapter.name}
                    type="button"
                    disabled={busy}
                    className={`btn sm ${selectedWallet?.adapter.name === w.adapter.name ? 'primary' : ''}`}
                    onClick={() => void handleWalletClick(w.adapter)}
                    style={{ justifyContent: 'space-between' }}
                  >
                    <span className="row" style={{ gap: 8 }}>
                      {w.adapter.icon && (
                        <img src={w.adapter.icon} alt="" width={18} height={18} style={{ borderRadius: 4 }} />
                      )}
                      {w.adapter.name}
                    </span>
                    <span style={{ fontSize: '0.75rem', opacity: 0.8 }}>
                      {w.adapter.connected ? 'Connected' : 'Connect'}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="honesty-box" style={{ marginTop: 10, fontSize: '0.8rem' }}>
                No browser wallet extension detected (e.g.{' '}
                <a href="https://phantom.app/" target="_blank" rel="noreferrer">
                  Phantom
                </a>{' '}
                or{' '}
                <a href="https://solflare.com/" target="_blank" rel="noreferrer">
                  Solflare
                </a>
                ). You can still use Watch-only or Sample mode right now.
              </div>
            )}
          </div>
          <button
            className="btn primary"
            disabled={busy || availableWallets.length === 0}
            onClick={() => void handlePrimaryConnect()}
          >
            {busy ? 'Connecting & Signing…' : 'Connect & Sign In'}
          </button>
        </div>

        {/* Watch-only */}
        <form
          onSubmit={handleWatchSubmit}
          className="card"
          style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}
        >
          <div>
            <div className="row" style={{ marginBottom: 8 }}>
              <Eye size={20} color="#38bdf8" />
              <h3 style={{ margin: 0 }}>Watch an Address</h3>
            </div>
            <p className="muted" style={{ fontSize: '0.88rem', lineHeight: 1.45 }}>
              Paste any Solana public wallet or Squads multisig vault address. Read-only; no wallet extension needed.
            </p>
            <input
              className="input mono"
              value={watchAddr}
              onChange={(e) => setWatchAddr(e.target.value)}
              placeholder="Paste Solana public address"
              style={{ marginTop: 8 }}
            />
          </div>
          <button className="btn" type="submit" disabled={busy || !watchAddr.trim()}>
            {busy ? 'Loading…' : 'Open Watch-Only'}
          </button>
        </form>

        {/* Sample Data */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
          <div>
            <div className="row" style={{ marginBottom: 8 }}>
              <PlayCircle size={20} color="#f59e0b" />
              <h3 style={{ margin: 0 }}>Try Sample Data</h3>
            </div>
            <p className="muted" style={{ fontSize: '0.88rem', lineHeight: 1.45 }}>
              Explore the complete §6.9 golden treasury ($8k USDC + 100 SOL, $13.37k/mo burn, day-17 payroll alert) offline.
            </p>
          </div>
          <button className="btn" onClick={onStartSample} disabled={busy}>
            Launch Sample Treasury
          </button>
        </div>
      </div>
    </div>
  );
}
