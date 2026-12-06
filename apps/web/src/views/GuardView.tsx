import { AlertTriangle, CheckCircle2, QrCode, Send, ShieldAlert, Wrench } from 'lucide-react';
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="between">
        <div>
          <h2 style={{ margin: 0 }}>Runway Guard & Actions</h2>
          <div className="muted" style={{ fontSize: '0.88rem', marginTop: 4 }}>
            Policy breaches, depeg checks, one-click corrective swaps, and spendable-guarded payouts.
          </div>
        </div>
        <div className="row">
          <button className="btn" onClick={onOpenSolanaPay}>
            <QrCode size={15} /> Solana Pay Request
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
      <div className="card">
        <h3 style={{ margin: '0 0 12px' }}>Open Alerts ({openAlerts.length})</h3>
        {openAlerts.length === 0 ? (
          <div className="row" style={{ color: '#86efac' }}>
            <CheckCircle2 size={18} />
            <span>No open policy alerts. All monitored thresholds are clear.</span>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {openAlerts.map((a) => (
              <div
                key={a.id}
                className="card between"
                style={{
                  background: '#0b1324',
                  borderColor:
                    a.severity === 'CRITICAL'
                      ? 'rgba(239,68,68,0.5)'
                      : a.severity === 'WARNING'
                        ? 'rgba(245,158,11,0.45)'
                        : 'var(--border)',
                }}
              >
                <div style={{ maxWidth: '68%' }}>
                  <div className="row">
                    {a.severity === 'CRITICAL' ? (
                      <ShieldAlert size={16} color="#fca5a5" />
                    ) : (
                      <AlertTriangle size={16} color="#fcd34d" />
                    )}
                    <strong>{a.type.replaceAll('_', ' ')}</strong>
                    <span className={`chip ${a.severity === 'CRITICAL' ? 'critical' : a.severity === 'WARNING' ? 'watch' : 'info'}`}>
                      {a.severity}
                    </span>
                  </div>
                  <div className="muted" style={{ fontSize: '0.88rem', marginTop: 6 }}>
                    {a.message}
                  </div>
                  <div className="muted mono" style={{ fontSize: '0.78rem', marginTop: 4 }}>
                    Current: {a.currentValue} · Threshold: {a.threshold}
                  </div>
                </div>
                <div className="row">
                  <button className="btn primary sm" onClick={() => onOpenFix(a.id)}>
                    Fix it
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

      {/* History */}
      {historyAlerts.length > 0 && (
        <div className="card">
          <h3 style={{ margin: '0 0 12px' }}>Resolved / Snoozed ({historyAlerts.length})</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {historyAlerts.map((a) => (
              <div key={a.id} className="between" style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                <div>
                  <span className="chip info" style={{ marginRight: 8 }}>{a.status}</span>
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
