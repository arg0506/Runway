'use client';

import { useEffect, useState } from 'react';
import { VersionedTransaction } from '@solana/web3.js';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { ArrowRightLeft, Check, CheckCircle2, Copy, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { runwayApi } from '../lib/api.ts';
import type { AuthSession, SwapQuoteResponse } from '../lib/types.ts';
import { AssetLogo } from './AssetLogo.tsx';

function base64ToUint8Array(b64: string): Uint8Array {
  const bin = window.atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export function FixDrawer({
  open,
  session,
  alertId,
  sampleQuote,
  onClose,
  onCompleted,
}: {
  open: boolean;
  session: AuthSession;
  alertId?: string;
  sampleQuote?: SwapQuoteResponse | null;
  onClose: () => void;
  onCompleted: () => void;
}) {
  const { connection } = useConnection();
  const { sendTransaction } = useWallet();
  const [quote, setQuote] = useState<SwapQuoteResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedProposal, setCopiedProposal] = useState(false);
  const [copiedTx, setCopiedTx] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadQuote = async () => {
    setError(null);
    setStatusMsg(null);
    if (session.mode === 'sample' || session.mode === 'watch') {
      setQuote(sampleQuote ?? null);
      return;
    }
    setLoading(true);
    try {
      const q = await runwayApi.getSwapQuote(session, alertId ? { alert_id: alertId } : {});
      setQuote(q);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch swap quote');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      void loadQuote();
    }
  }, [open, alertId, session.mode]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const expiresInSec = quote
    ? Math.max(0, Math.round((new Date(quote.expires_at).getTime() - nowMs) / 1000))
    : 0;
  const isExpired = quote ? expiresInSec <= 0 : false;

  const handleExecuteSwap = async () => {
    if (!quote || session.mode !== 'owner') return;
    setError(null);
    setExecuting(true);
    let actionId: string | null = null;
    try {
      setStatusMsg('Building & simulating transaction on Solana...');
      const built = await runwayApi.buildSwap(session, quote.quote_id);
      actionId = built.action_id;

      setStatusMsg('Simulation passed. Waiting for wallet approval...');
      const tx = VersionedTransaction.deserialize(base64ToUint8Array(built.unsigned_transaction));
      const signature = await sendTransaction(tx, connection);

      setStatusMsg(`Submitted (${signature.slice(0, 8)}…). Verifying on-chain confirmation...`);
      const reported = await runwayApi.reportAction(session, built.action_id, { signature });
      setStatusMsg(`Swap status: ${reported.status}`);
      onCompleted();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Swap failed or rejected';
      setError(msg);
      if (actionId && msg.toLowerCase().includes('reject')) {
        await runwayApi.reportAction(session, actionId, { rejected: true }).catch(() => undefined);
      }
    } finally {
      setExecuting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="between">
          <div>
            <div className="muted" style={{ fontSize: '0.8rem' }}>
              Corrective Action · Jupiter Swap
            </div>
            <h2 style={{ margin: '4px 0 0' }}>Convert Volatile → Stable</h2>
          </div>
          <button className="btn sm" onClick={onClose} aria-label="Close Fix drawer">
            <X size={16} />
          </button>
        </div>

        {session.mode === 'watch' && (
          <div className="banner watch">
            <span>Watch-only mode: Connect the owner wallet to act.</span>
          </div>
        )}

        {session.mode === 'sample' && (
          <div className="banner sample">
            <span>Sample preview: Connect a real owner wallet to sign & submit swaps.</span>
          </div>
        )}

        {loading && <div className="card muted">Fetching sized swap quote…</div>}
        {error && (
          <div className="card" style={{ borderColor: '#fecaca', background: '#fef2f2', color: '#b91c1c' }}>
            {error}
          </div>
        )}

        {quote && (
          <>
            <div className="card-surface">
              <div className="between">
                <div className="row" style={{ gap: 12 }}>
                  <AssetLogo symbol={quote.sell_asset} size={32} className="rw-asset-logo-ring" />
                  <div>
                    <div className="muted" style={{ fontSize: '0.8rem' }}>
                      Sell ({quote.sell_asset})
                    </div>
                    <div className="kpi-value" style={{ fontSize: '1.5rem' }}>
                      {quote.sell_amount} {quote.sell_asset}
                    </div>
                    <div className="muted">≈ ${Number(quote.sell_usd).toLocaleString()}</div>
                  </div>
                </div>
                <ArrowRightLeft size={22} color="#15803d" />
                <div className="row" style={{ gap: 12, flexDirection: 'row-reverse', textAlign: 'right' }}>
                  <AssetLogo symbol={quote.buy_asset} size={32} className="rw-asset-logo-ring" />
                  <div>
                    <div className="muted" style={{ fontSize: '0.8rem' }}>
                      Min received ({quote.buy_asset})
                    </div>
                    <div className="kpi-value" style={{ fontSize: '1.5rem', color: '#15803d' }}>
                      {Number(quote.min_out).toLocaleString()} {quote.buy_asset}
                    </div>
                    <div className="muted">Expected: {Number(quote.expected_out).toLocaleString()}</div>
                  </div>
                </div>
              </div>
              <div className="row muted" style={{ marginTop: 12, fontSize: '0.82rem' }}>
                <span>Price impact: {quote.price_impact_bps} bps</span>
                <span>·</span>
                <span>Slippage cap: {quote.slippage_bps} bps</span>
                <span>·</span>
                <span>{isExpired ? 'Quote expired' : `Expires in ${expiresInSec}s`}</span>
              </div>
            </div>

            <div className="card" style={{ padding: 0 }}>
              <table>
                <thead>
                  <tr>
                    <th>Metric</th>
                    <th>Before</th>
                    <th>After</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Stable runway</td>
                    <td className="mono">{quote.before.stableRunwayDays?.toFixed(1) ?? '—'} d</td>
                    <td className="mono" style={{ color: '#15803d', fontWeight: 700 }}>
                      {quote.after.stableRunwayDays?.toFixed(1) ?? '—'} d
                    </td>
                  </tr>
                  <tr>
                    <td>Underfunded day</td>
                    <td className="mono">
                      {quote.before.stableUnderfundedDay !== null ? `day ${quote.before.stableUnderfundedDay}` : 'None (90d)'}
                    </td>
                    <td className="mono" style={{ color: '#15803d', fontWeight: 700 }}>
                      {quote.after.stableUnderfundedDay !== null ? `day ${quote.after.stableUnderfundedDay}` : 'None (90d)'}
                    </td>
                  </tr>
                  <tr>
                    <td>Volatile exposure</td>
                    <td className="mono">{quote.before.volatileExposurePct.toFixed(1)}%</td>
                    <td className="mono" style={{ color: '#15803d', fontWeight: 700 }}>
                      {quote.after.volatileExposurePct.toFixed(1)}%
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {Number(quote.remaining_gap_usd) > 0 && (
              <div className="banner sample">
                <span>
                  Volatile holdings cannot cover the full gap. Remaining shortfall: $
                  {Number(quote.remaining_gap_usd).toLocaleString()} (or reduce burn by $
                  {Number(quote.burn_reduction_needed_monthly_usd).toLocaleString()}/mo).
                </span>
              </div>
            )}

            <div className="honesty-box">
              <ShieldCheck size={15} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
              {quote.note}
            </div>

            {statusMsg && (
              <div className="chip healthy" style={{ padding: '10px 14px', borderRadius: 10 }}>
                <CheckCircle2 size={16} />
                <span>{statusMsg}</span>
              </div>
            )}

            <div className="row" style={{ justifyContent: 'space-between' }}>
              <div className="row">
                <button className="btn" onClick={loadQuote} disabled={loading || executing}>
                  <RefreshCw size={15} /> Re-quote
                </button>
                <button
                  className="btn"
                  onClick={async () => {
                    const text = [
                      `Runway Treasury — Multisig Corrective Swap Proposal (${session.address})`,
                      `Action: Swap ${quote.sell_amount} ${quote.sell_asset} (~$${quote.sell_usd}) -> ${quote.buy_asset} via Jupiter`,
                      `Min received: ${quote.min_out} ${quote.buy_asset} (max slippage ${quote.slippage_bps} bps)`,
                      `Impact: Stable runway ${quote.before.stableRunwayDays?.toFixed(1) ?? '—'}d -> ${quote.after.stableRunwayDays?.toFixed(1) ?? '—'}d; Volatile exposure ${quote.before.volatileExposurePct.toFixed(1)}% -> ${quote.after.volatileExposurePct.toFixed(1)}%`,
                    ].join('\n');
                    await navigator.clipboard.writeText(text);
                    setCopiedProposal(true);
                    setTimeout(() => setCopiedProposal(false), 2000);
                  }}
                >
                  {copiedProposal ? <Check size={15} /> : <Copy size={15} />}
                  {copiedProposal ? 'Copied Proposal' : 'Copy Squads Summary'}
                </button>
                {session.mode === 'owner' && (
                  <button
                    className="btn"
                    disabled={executing || isExpired}
                    onClick={async () => {
                      setError(null);
                      try {
                        const built = await runwayApi.buildSwap(session, quote.quote_id);
                        await navigator.clipboard.writeText(built.unsigned_transaction);
                        setCopiedTx(true);
                        setStatusMsg('Simulated unsigned transaction (Base64) copied for Squads / multisig review.');
                        setTimeout(() => setCopiedTx(false), 2500);
                      } catch (err) {
                        setError(err instanceof Error ? err.message : 'Unable to build unsigned transaction');
                      }
                    }}
                  >
                    {copiedTx ? <Check size={15} /> : <Copy size={15} />}
                    {copiedTx ? 'Copied Base64 Tx' : 'Copy Unsigned Tx'}
                  </button>
                )}
              </div>
              <button
                className="btn primary"
                disabled={session.mode !== 'owner' || executing || isExpired}
                onClick={handleExecuteSwap}
              >
                {session.mode !== 'owner'
                  ? 'Connect the owner wallet to act'
                  : isExpired
                    ? 'Quote expired — re-quote'
                    : executing
                      ? 'Submitting…'
                      : 'Approve in wallet'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
