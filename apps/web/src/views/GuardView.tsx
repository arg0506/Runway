'use client';

import { AlertTriangle, CheckCircle2, QrCode, Send, ShieldAlert, Wrench } from 'lucide-react';
import { DotMatrixText } from '../components/DotMatrixText.tsx';
import type { ApiAlertRecord, AuthSession } from '../lib/types.ts';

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
    <div className="stack" style={{ gap: 18 }}>
      <div className="between">
        <div>
          <div className="eyebrow" style={{ marginBottom: 8 }}>Runway Guard</div>
          <DotMatrixText lines={['Policy Alerts & Fixes']} as="h2" size="page" align="left" />
          <div className="muted" style={{ fontSize: '0.86rem', marginTop: 8 }}>
            2-observation depeg checks, payroll lookahead monitoring, sized Jupiter swaps, and{' '}
            <span className="mono">spendable_now</span>-guarded payouts.
          </div>
        </div>
        <div className="row">
          <button className="btn" onClick={onOpenSolanaPay}>
            <QrCode size={15} /> Solana Pay URI
          </button>
          <button className="btn" onClick={onOpenPay} disabled={session.mode === 'sample'}>
            <Send size={15} /> New Payment
          </button>
          <button className="btn primary" onClick={() => onOpenFix(openAlerts[0]?.id)}>
            <Wrench size={15} /> Sized Corrective Swap
          </button>
        </div>
      </div>

      {/* Open alerts */}
      <div className="card stack" style={{ gap: 12 }}>
        <div className="between">
          <h3 style={{ margin: 0 }}>Open Alerts ({openAlerts.length})</h3>
          {session.mode === 'watch' && (
            <span className="chip info">Watch-only: Connect owner wallet to execute fixes</span>
          )}
        </div>

        {openAlerts.length === 0 ? (
          <div className="row" style={{ color: '#86efac', padding: '8px 0' }}>
            <CheckCircle2 size={18} />
            <span>No open policy alerts. All monitored thresholds are clear.</span>
          </div>
        ) : (
          <div className="stack" style={{ gap: 10 }}>
            {openAlerts.map((a) => (
              <div
                key={a.id}
                className={`card-surface between alert-rail ${a.severity === 'CRITICAL' ? '' : 'warning'}`}
              >
                <div style={{ maxWidth: '68%' }}>
                  <div className="row">
                    {a.severity === 'CRITICAL' ? (
                      <ShieldAlert size={16} color="#fca5a5" />
                    ) : (
                      <AlertTriangle size={16} color="#fcd34d" />
                    )}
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
                  <div className="muted" style={{ fontSize: '0.88rem', marginTop: 6 }}>
                    {a.message}
                  </div>
                  <div className="muted mono" style={{ fontSize: '0.78rem', marginTop: 6 }}>
                    Observed: {a.currentValue} · Policy threshold: {a.threshold}
                  </div>
                </div>
                <div className="row">
                  <button className="btn primary sm" onClick={() => onOpenFix(a.id)}>
                    <Wrench size={13} /> Fix it
                  </button>
                  {session.mode !== 'sample' && (
                    <button className="btn sm ghost" onClick={() => void onDismiss(a.id)}>
                      Snooze 6h
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* History */}
      {historyAlerts.length > 0 && (
        <div className="card">
          <h3 style={{ margin: '0 0 12px' }}>Resolved / Snoozed ({historyAlerts.length})</h3>
          <div className="stack" style={{ gap: 6 }}>
            {historyAlerts.map((a) => (
              <div
                key={a.id}
                className="between"
                style={{ padding: '10px 0', borderBottom: '1px solid var(--border)' }}
              >
                <div>
                  <span className="chip info" style={{ marginRight: 8 }}>
                    {a.status}
                  </span>
                  <strong>{a.type.replaceAll('_', ' ')}</strong>
                  <span className="muted"> — {a.message}</span>
                </div>
                <span className="muted mono" style={{ fontSize: '0.78rem' }}>
                  {a.observedAt.slice(0, 16).replace('T', ' ')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
