'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, QrCode, X } from 'lucide-react';
import { USDC_MINT } from '@runway/engine';
import type { AuthSession } from '../lib/types.ts';

export function SolanaPayDrawer({
  open,
  session,
  suggestedShortfallUsd,
  onClose,
}: {
  open: boolean;
  session: AuthSession;
  suggestedShortfallUsd: number;
  onClose: () => void;
}) {
  const [asset, setAsset] = useState<'USDC' | 'SOL'>('USDC');
  const [amount, setAmount] = useState<string>(
    suggestedShortfallUsd > 0 ? String(Math.ceil(suggestedShortfallUsd)) : '1000',
  );
  const [memo, setMemo] = useState('Treasury payroll top-up');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      setAmount(suggestedShortfallUsd > 0 ? String(Math.ceil(suggestedShortfallUsd)) : '1000');
    }
  }, [open, suggestedShortfallUsd]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const numericAmount = Number(amount || 0);
  const params = new URLSearchParams();
  if (Number.isFinite(numericAmount) && numericAmount > 0) {
    params.set('amount', String(numericAmount));
  }
  if (asset === 'USDC') {
    params.set('spl-token', USDC_MINT);
  }
  params.set('label', 'Runway Treasury');
  if (memo.trim()) {
    params.set('message', memo.trim());
  }

  const solanaPayUri = `solana:${session.address}?${params.toString()}`;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(solanaPayUri);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="between">
          <div>
            <div className="muted" style={{ fontSize: '0.8rem' }}>
              Solana Pay Request · Top-Up Treasury
            </div>
            <h2 style={{ margin: '4px 0 0', display: 'flex', alignItems: 'center', gap: 8 }}>
              <QrCode size={20} color="#14b8a6" /> Request Treasury Inflow
            </h2>
          </div>
          <button className="btn sm" onClick={onClose} aria-label="Close Solana Pay drawer">
            <X size={16} />
          </button>
        </div>

        <div className="honesty-box">
          Generate a standard <span className="mono">solana:</span> payment request URI to fund this
          treasury wallet ({session.address.slice(0, 6)}…{session.address.slice(-6)}).
        </div>

        <div className="grid-2">
          <label>
            <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 4 }}>Asset</div>
            <select className="select" value={asset} onChange={(e) => setAsset(e.target.value as 'USDC' | 'SOL')}>
              <option value="USDC">USDC</option>
              <option value="SOL">SOL</option>
            </select>
          </label>
          <label>
            <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 4 }}>Amount</div>
            <input
              className="input mono"
              type="number"
              min="0"
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </label>
        </div>

        <label>
          <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 4 }}>Message / Memo</div>
          <input className="input" value={memo} onChange={(e) => setMemo(e.target.value)} />
        </label>

        <div className="card-surface">
          <div className="muted" style={{ fontSize: '0.78rem', marginBottom: 6 }}>
            Solana Pay URI
          </div>
          <div className="mono" style={{ wordBreak: 'break-all', fontSize: '0.82rem', color: '#22d3ee' }}>
            {solanaPayUri}
          </div>
        </div>

        <div className="row" style={{ justifyContent: 'space-between' }}>
          <button className="btn" onClick={() => void handleCopy()}>
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? 'Copied URI' : 'Copy Solana Pay URI'}
          </button>
          <a className="btn primary" href={solanaPayUri}>
            <ExternalLink size={15} /> Open in Wallet
          </a>
        </div>
      </div>
    </div>
  );
}
