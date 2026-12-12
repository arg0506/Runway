'use client';

import {
  AlertTriangle,
  CheckCircle2,
  QrCode,
  Send,
  ShieldAlert,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import type { ApiAlertRecord, AuthSession } from '../lib/types.ts';
import { CoinGeckoAttribution, RunwayWatermark } from '../components/BrandLogo.tsx';

export function GuardView({
  session,
  alerts,
  onOpenFix,
  onOpenPay,
  onOpenSolanaPay,
  onDismiss,
}: {
  session: AuthSession;
  alerts: ApiAlertRecord[];
  onOpenFix: (alertId?: string) => void;
  onOpenPay: () => void;
  onOpenSolanaPay: () => void;
  onDismiss: (alertId: string) => Promise<void>;
}) {
  const openAlerts = alerts.filter((a) => a.status === 'OPEN');
  const historyAlerts = alerts.filter((a) => a.status !== 'OPEN');

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="between">
        <div className="muted" style={{ fontSize: '0.86rem' }}>
          2-observation depeg checks, payroll lookahead monitoring, sized Jupiter swaps, and{' '}
          <span className="mono">spendable_now</span>-guarded payouts.
        </div>
        <div className="row">
          <button className="btn sm" onClick={onOpenSolanaPay}>
            <QrCode size={14} /> Solana Pay URI
          </button>
          <button className="btn sm" onClick={onOpenPay} disabled={session.mode === 'sample'}>
            <Send size={14} /> New Payment
          </button>
          <button className="btn primary sm" onClick={() => onOpenFix(openAlerts[0]?.id)}>
            <Wrench size={14} /> Sized Corrective Swap
          </button>
        </div>
      </div>

      {/* Top Bento Row: Open Alerts + Dark Jupiter Rebalance Hero */}
      <div className="rw-bento-bottom">
        {/* Open Alerts */}
        <div className="card stack" style={{ gap: 14 }}>
          <div className="between">
            <h3 className="rw-section-title">Open Alerts ({openAlerts.length})</h3>
            {session.mode === 'watch' && (
              <span className="chip info">Watch-only: Connect owner wallet to act</span>
            )}
          </div>

          {openAlerts.length === 0 ? (
            <div className="row" style={{ color: '#15803d', padding: '12px 0' }}>
              <CheckCircle2 size={18} />
              <span>No open policy alerts. All monitored thresholds are clear.</span>
            </div>
          ) : (
            <div className="stack" style={{ gap: 10 }}>
              {openAlerts.map((a) => (
                <div
                  key={a.id}
                  className={`between alert-rail ${a.severity === 'CRITICAL' ? '' : 'warning'}`}
                  style={{ padding: '16px 18px', borderRadius: 16 }}
                >
                  <div className="rw-alert-body">
                    <div className="row" style={{ gap: 8 }}>
                      <span
                        className="rw-tile-badge"
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 10,
                          background: a.severity === 'CRITICAL' ? '#fee2e2' : '#fef3c7',
                          color: a.severity === 'CRITICAL' ? '#dc2626' : '#d97706',
                        }}
                      >
                        {a.severity === 'CRITICAL' ? (
                          <ShieldAlert size={16} />
                        ) : (
                          <AlertTriangle size={16} />
                        )}
                      </span>
                      <strong>{a.type.replaceAll('_', ' ')}</strong>
                      <span
                        className={`chip ${
                          a.severity === 'CRITICAL'
                            ? 'critical'
                            : a.severity === 'WARNING'
                              ? 'watch'
                              : 'info'
                        }`}
                      >
                        {a.severity}
                      </span>
                    </div>
                    <div className="muted" style={{ fontSize: '0.84rem', marginTop: 8, lineHeight: 1.45 }}>
                      {a.message}
                    </div>
                    <div className="muted mono" style={{ fontSize: '0.74rem', marginTop: 6 }}>
                      Observed: {a.currentValue} · Policy threshold: {a.threshold}
                    </div>
                  </div>
                  <div className="row">
                    <button className="btn primary sm" onClick={() => onOpenFix(a.id)}>
                      <Wrench size={13} /> Fix it
                    </button>
                    {session.mode !== 'sample' && (
                      <button className="btn sm" onClick={() => void onDismiss(a.id)}>
                        Snooze 6h
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Dark Rebalance Action Card */}
        <div className="rw-dark-cta-stack">
          <div className="rw-dark-cta">
            <span className="rw-dark-watermark" aria-hidden="true">
              <RunwayWatermark size={148} />
            </span>
            <div style={{ position: 'relative', zIndex: 2 }}>
              <div style={{ fontSize: '1.3rem', fontWeight: 700, lineHeight: 1.3 }}>
                Auto-sized <span className="rw-dark-cta-tag">Jupiter</span> rebalance &amp; payouts
              </div>
              <p style={{ margin: '10px 0 0', fontSize: '0.84rem', lineHeight: 1.55, color: '#a1a7b5' }}>
                Swaps reserve <span className="mono">0.05 SOL</span> for gas, cap slippage at{' '}
                <span className="mono">50 bps</span>, and simulate on Solana RPC before your wallet
                ever signs.
              </p>
            </div>
            <div className="row" style={{ position: 'relative', zIndex: 2 }}>
              <button
                type="button"
                className="rw-blue-cta-btn"
                onClick={() => onOpenFix(openAlerts[0]?.id)}
              >
                <ShieldCheck size={15} /> Preview Corrective Swap
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* History */}
      {historyAlerts.length > 0 && (
        <div className="stack" style={{ gap: 10 }}>
          <h3 className="rw-section-title">Resolved / Snoozed ({historyAlerts.length})</h3>
          <div className="table-wrap">
            <table className="rw-clean-table">
              <thead>
                <tr>
                  <th>Status</th>
                  <th>Alert</th>
                  <th>Message</th>
                  <th style={{ textAlign: 'right' }}>Observed</th>
                </tr>
              </thead>
              <tbody>
                {historyAlerts.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <span className="chip info">{a.status}</span>
                    </td>
                    <td><strong>{a.type.replaceAll('_', ' ')}</strong></td>
                    <td className="muted">{a.message}</td>
                    <td className="mono muted" style={{ textAlign: 'right' }}>
                      {a.observedAt.slice(0, 16).replace('T', ' ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {/* Attribution */}
      <div style={{ fontSize: '0.82rem' }}>
        <CoinGeckoAttribution
          label="Data by CoinGecko"
          suffix="· On-chain balances & 2-sample depeg feed"
        />
      </div>
    </div>
  );
}
