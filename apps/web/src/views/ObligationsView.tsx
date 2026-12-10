'use client';

import { useState } from 'react';
import {
  Check,
  ExternalLink,
  Flame,
  ListChecks,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import type { Frequency, Obligation, ObligationCategory, RevenueStream } from '@runway/engine';
import { AssetLogo } from '../components/AssetLogo.tsx';
import { CoinGeckoAttribution } from '../components/BrandLogo.tsx';
import type { AuthSession } from '../lib/types.ts';

function EvidenceLinks({ signatures }: { signatures?: string[] | undefined }) {
  if (!signatures || signatures.length === 0) return <span>0 txs</span>;
  const preview = signatures.slice(0, 3);
  return (
    <span className="row" style={{ gap: 6, display: 'inline-flex', flexWrap: 'wrap' }}>
      <span>{signatures.length} txs:</span>
      {preview.map((sig) =>
        sig.startsWith('sample-') ? (
          <span key={sig} className="chip info" style={{ padding: '1px 6px', fontSize: '0.72rem' }}>
            {sig}
          </span>
        ) : (
          <a
            key={sig}
            href={`https://solscan.io/tx/${encodeURIComponent(sig)}`}
            target="_blank"
            rel="noreferrer"
            className="chip info"
            style={{ padding: '1px 6px', fontSize: '0.72rem', textDecoration: 'none' }}
          >
            {sig.slice(0, 6)}… <ExternalLink size={10} />
          </a>
        ),
      )}
    </span>
  );
}

export function ObligationsView({
  session,
  obligations,
  revenues,
  onDetectRefresh,
  onConfirm,
  onIgnore,
  onEdit,
  onToggleActive,
  onDelete,
  onAddManual,
  onConfirmRevenue,
  onIgnoreRevenue,
  onToggleRevenueActive,
  onDeleteRevenue,
  onAddManualRevenue,
}: {
  session: AuthSession;
  obligations: Obligation[];
  revenues: RevenueStream[];
  onDetectRefresh: () => Promise<void>;
  onConfirm: (id: string) => Promise<void>;
  onIgnore: (id: string) => Promise<void>;
  onEdit: (
    id: string,
    patch: {
      name: string;
      category: ObligationCategory;
      amountUsd: number;
      frequency: Frequency;
      nextDueDate: string;
    },
  ) => Promise<void>;
  onToggleActive: (id: string, active: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onAddManual: (payload: {
    name: string;
    category: ObligationCategory;
    payee: string;
    asset: string;
    amountUsd: number;
    frequency: Frequency;
    nextDueDate: string;
  }) => Promise<void>;
  onConfirmRevenue: (id: string) => Promise<void>;
  onIgnoreRevenue: (id: string) => Promise<void>;
  onToggleRevenueActive: (id: string, active: boolean) => Promise<void>;
  onDeleteRevenue: (id: string) => Promise<void>;
  onAddManualRevenue: (payload: {
    name: string;
    payer: string;
    asset: string;
    monthlyAmountUsd: number;
    frequency: Frequency;
    nextExpectedDate: string;
  }) => Promise<void>;
}) {
  const [refreshing, setRefreshing] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [showAddRev, setShowAddRev] = useState(false);
  const [showLowConfidence, setShowLowConfidence] = useState(false);
  const [editingObl, setEditingObl] = useState<Obligation | null>(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState<ObligationCategory>('PAYROLL');
  const [editAmount, setEditAmount] = useState('');
  const [editFrequency, setEditFrequency] = useState<Frequency>('MONTHLY');
  const [editNextDueDate, setEditNextDueDate] = useState('');

  const [name, setName] = useState('');
  const [category, setCategory] = useState<ObligationCategory>('PAYROLL');
  const [payee, setPayee] = useState('');
  const [amount, setAmount] = useState('');
  const [frequency, setFrequency] = useState<Frequency>('MONTHLY');
  const [nextDueDate, setNextDueDate] = useState(new Date().toISOString().slice(0, 10));

  const [revName, setRevName] = useState('');
  const [revPayer, setRevPayer] = useState('');
  const [revMonthlyUsd, setRevMonthlyUsd] = useState('');
  const [revFreq, setRevFreq] = useState<Frequency>('MONTHLY');
  const [revNextDate, setRevNextDate] = useState(new Date().toISOString().slice(0, 10));

  const suggested = obligations.filter((o) => o.status === 'SUGGESTED');
  const primarySuggested = suggested.filter((o) => o.confidence !== 'LOW');
  const lowConfidenceSuggested = suggested.filter((o) => o.confidence === 'LOW');
  const visibleSuggested = showLowConfidence ? suggested : primarySuggested;
  const confirmed = obligations.filter((o) => o.status === 'CONFIRMED');
  const suggestedRevs = revenues.filter((r) => r.status === 'SUGGESTED');
  const confirmedRevs = revenues.filter((r) => r.status === 'CONFIRMED');

  const startEditing = (o: Obligation) => {
    setEditingObl(o);
    setEditName(o.name);
    setEditCategory(o.category);
    setEditAmount(String(o.amountUsd));
    setEditFrequency(o.frequency);
    setEditNextDueDate(o.nextDueDate);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingObl) return;
    const amountUsd = Number(editAmount);
    if (!editName.trim() || !Number.isFinite(amountUsd) || amountUsd <= 0) return;
    await onEdit(editingObl.id, {
      name: editName.trim(),
      category: editCategory,
      amountUsd,
      frequency: editFrequency,
      nextDueDate: editNextDueDate,
    });
    setEditingObl(null);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onDetectRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountUsd = Number(amount);
    if (!name.trim() || !Number.isFinite(amountUsd) || amountUsd <= 0) return;
    await onAddManual({
      name: name.trim(),
      category,
      payee: payee.trim() || 'manual-payee',
      asset: 'USDC',
      amountUsd,
      frequency,
      nextDueDate,
    });
    setName('');
    setPayee('');
    setAmount('');
    setShowAdd(false);
  };

  const handleCreateRevenue = async (e: React.FormEvent) => {
    e.preventDefault();
    const monthlyAmountUsd = Number(revMonthlyUsd);
    if (!revName.trim() || !Number.isFinite(monthlyAmountUsd) || monthlyAmountUsd <= 0) return;
    await onAddManualRevenue({
      name: revName.trim(),
      payer: revPayer.trim() || 'manual-payer',
      asset: 'USDC',
      monthlyAmountUsd,
      frequency: revFreq,
      nextExpectedDate: revNextDate,
    });
    setRevName('');
    setRevPayer('');
    setRevMonthlyUsd('');
    setShowAddRev(false);
  };

  const confirmedOutflowTotal = confirmed
    .filter((o) => o.active)
    .reduce((sum, o) => sum + o.amountUsd, 0);

  return (
    <div className="stack" style={{ gap: 20 }}>
      {/* Top Action & Pastel Summary Strip */}
      <div className="between">
        <div className="muted" style={{ fontSize: '0.86rem' }}>
          Only <strong>Confirmed</strong> items affect burn and runway. Suggested items include on-chain evidence links.
        </div>
        <div className="row">
          {session.mode !== 'sample' && (
            <button className="btn sm" onClick={handleRefresh} disabled={refreshing}>
              <RefreshCw size={14} /> {refreshing ? 'Scanning 120d…' : 'Scan 120d History'}
            </button>
          )}
          <button className="btn primary sm" onClick={() => setShowAdd((s) => !s)}>
            <Plus size={14} /> Add obligation
          </button>
        </div>
      </div>

      <div className="rw-pastel-grid" style={{ height: 'auto' }}>
        <div className="rw-pastel-card lavender" style={{ minHeight: 132 }}>
          <div>
            <div className="rw-pastel-val">{confirmed.length}</div>
            <div className="rw-pastel-sub">Confirmed Obligations</div>
          </div>
          <div className="rw-pastel-foot" style={{ marginTop: 12 }}>
            <span className="rw-tile-badge"><ListChecks size={16} /></span>
            <span className="mono" style={{ fontSize: '0.78rem', fontWeight: 700 }}>
              ${confirmedOutflowTotal.toLocaleString()} scheduled
            </span>
          </div>
        </div>

        <div className="rw-pastel-card cream" style={{ minHeight: 132 }}>
          <div>
            <div className="rw-pastel-val">{suggested.length}</div>
            <div className="rw-pastel-sub">Pending Review Queue</div>
          </div>
          <div className="rw-pastel-foot" style={{ marginTop: 12 }}>
            <span className="rw-tile-badge"><Flame size={16} /></span>
            <span className="mono" style={{ fontSize: '0.78rem', fontWeight: 700, color: '#b45309' }}>
              {suggested.length > 0 ? 'Needs review' : 'All reviewed'}
            </span>
          </div>
        </div>

        <div className="rw-pastel-card mint" style={{ minHeight: 132 }}>
          <div>
            <div className="rw-pastel-val">{confirmedRevs.length}</div>
            <div className="rw-pastel-sub">Confirmed Revenue (0.7×)</div>
          </div>
          <div className="rw-pastel-foot" style={{ marginTop: 12 }}>
            <span className="rw-tile-badge"><TrendingUp size={16} /></span>
            <span className="mono" style={{ fontSize: '0.78rem', fontWeight: 700, color: '#15803d' }}>
              {suggestedRevs.length} suggested
            </span>
          </div>
        </div>
      </div>

      {showAdd && (
        <form onSubmit={handleCreate} className="card-surface stack" style={{ gap: 12 }}>
          <h3 style={{ margin: 0 }}>New recurring or one-time obligation</h3>
          <div className="grid-3">
            <label>
              <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 4 }}>Name</div>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Core team payroll" required />
            </label>
            <label>
              <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 4 }}>Category</div>
              <select className="select" value={category} onChange={(e) => setCategory(e.target.value as ObligationCategory)}>
                <option value="PAYROLL">Payroll</option>
                <option value="CONTRACTOR">Contractor</option>
                <option value="INFRA">Infrastructure</option>
                <option value="OPERATIONS">Operations</option>
                <option value="OTHER">Other</option>
              </select>
            </label>
            <label>
              <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 4 }}>Amount (USD)</div>
              <input className="input mono" type="number" step="any" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="5000" required />
            </label>
            <label>
              <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 4 }}>Frequency</div>
              <select className="select" value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)}>
                <option value="WEEKLY">Weekly</option>
                <option value="BIWEEKLY">Biweekly</option>
                <option value="MONTHLY">Monthly</option>
                <option value="QUARTERLY">Quarterly</option>
                <option value="ONE_TIME">One-time</option>
              </select>
            </label>
            <label>
              <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 4 }}>Next due date</div>
              <input className="input" type="date" value={nextDueDate} onChange={(e) => setNextDueDate(e.target.value)} required />
            </label>
            <label>
              <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 4 }}>Payee (optional)</div>
              <input className="input mono" value={payee} onChange={(e) => setPayee(e.target.value)} placeholder="Address or label" />
            </label>
          </div>
          <div className="row">
            <button className="btn primary sm" type="submit">Save obligation</button>
            <button className="btn sm" type="button" onClick={() => setShowAdd(false)}>Cancel</button>
          </div>
        </form>
      )}

      {editingObl && (
        <form onSubmit={handleSaveEdit} className="card-surface stack" style={{ gap: 12, borderColor: '#5a9cf8' }}>
          <h3 style={{ margin: 0 }}>Edit obligation: {editingObl.name}</h3>
          <div className="grid-3">
            <label>
              <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 4 }}>Name</div>
              <input className="input" value={editName} onChange={(e) => setEditName(e.target.value)} required />
            </label>
            <label>
              <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 4 }}>Category</div>
              <select className="select" value={editCategory} onChange={(e) => setEditCategory(e.target.value as ObligationCategory)}>
                <option value="PAYROLL">Payroll</option>
                <option value="CONTRACTOR">Contractor</option>
                <option value="INFRA">Infrastructure</option>
                <option value="OPERATIONS">Operations</option>
                <option value="OTHER">Other</option>
              </select>
            </label>
            <label>
              <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 4 }}>Amount (USD)</div>
              <input className="input mono" type="number" step="any" min="1" value={editAmount} onChange={(e) => setEditAmount(e.target.value)} required />
            </label>
            <label>
              <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 4 }}>Frequency</div>
              <select className="select" value={editFrequency} onChange={(e) => setEditFrequency(e.target.value as Frequency)}>
                <option value="WEEKLY">Weekly</option>
                <option value="BIWEEKLY">Biweekly</option>
                <option value="MONTHLY">Monthly</option>
                <option value="QUARTERLY">Quarterly</option>
                <option value="ONE_TIME">One-time</option>
              </select>
            </label>
            <label>
              <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 4 }}>Next due date</div>
              <input className="input" type="date" value={editNextDueDate} onChange={(e) => setEditNextDueDate(e.target.value)} required />
            </label>
          </div>
          <div className="row">
            <button className="btn primary sm" type="submit">Save changes</button>
            <button className="btn sm" type="button" onClick={() => setEditingObl(null)}>Cancel</button>
          </div>
        </form>
      )}

      {/* Suggested Obligations */}
      <div className="card stack" style={{ gap: 12 }}>
        <div className="between">
          <h3 className="rw-section-title">Suggested Obligations ({suggested.length})</h3>
          {lowConfidenceSuggested.length > 0 && (
            <button className="btn sm" onClick={() => setShowLowConfidence((v) => !v)}>
              {showLowConfidence
                ? 'Hide low-confidence'
                : `Show more (${lowConfidenceSuggested.length} low-confidence)`}
            </button>
          )}
        </div>
        {visibleSuggested.length === 0 ? (
          <div className="muted" style={{ fontSize: '0.88rem' }}>
            No pending suggestions. {session.mode !== 'sample' && 'Click "Scan 120d History" or add items manually.'}
          </div>
        ) : (
          <div className="stack" style={{ gap: 10 }}>
            {visibleSuggested.map((o) => (
              <div
                key={o.id}
                className="between"
                style={{
                  padding: '14px 16px',
                  borderRadius: 16,
                  background: '#f8fafc',
                  border: '1px solid rgba(17, 19, 24, 0.07)',
                }}
              >
                <div className="row" style={{ gap: 12 }}>
                  <span
                    className="rw-tile-badge"
                    style={{
                      width: 38,
                      height: 38,
                      background: '#ece6fa',
                      color: '#5b21b6',
                      fontWeight: 800,
                      fontSize: '0.72rem',
                    }}
                  >
                    {o.category.slice(0, 3)}
                  </span>
                  <div>
                    <div className="row" style={{ gap: 8 }}>
                      <strong>{o.name}</strong>
                      <span className="chip info">{o.confidence ?? 'MEDIUM'}</span>
                      <span className="chip watch">{o.frequency}</span>
                    </div>
                    <div className="muted mono row" style={{ fontSize: '0.8rem', marginTop: 4, gap: 6, flexWrap: 'wrap' }}>
                      <span>${o.amountUsd.toLocaleString()}</span>
                      <span className="row" style={{ gap: 4 }}>
                        <AssetLogo symbol={o.asset} size={16} />
                        <span>{o.asset}</span>
                      </span>
                      <span>· Next due: {o.nextDueDate} ·</span>
                      <EvidenceLinks signatures={o.evidenceSignatures} />
                    </div>
                  </div>
                </div>
                <div className="row">
                  <button className="btn primary sm" onClick={() => void onConfirm(o.id)}>
                    <Check size={14} /> Looks right
                  </button>
                  <button className="btn sm" onClick={() => startEditing(o)}>
                    <Pencil size={14} /> Edit
                  </button>
                  <button className="btn sm" onClick={() => void onIgnore(o.id)}>
                    <X size={14} /> Not payroll
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Confirmed Obligations */}
      <div className="card stack" style={{ gap: 12 }}>
        <h3 className="rw-section-title">Confirmed Obligations ({confirmed.length})</h3>
        {confirmed.length === 0 ? (
          <div className="muted" style={{ fontSize: '0.88rem' }}>
            No confirmed obligations yet. Empty history never invents numbers — confirm a suggestion or add an item manually.
          </div>
        ) : (
          <div className="table-wrap">
            <table className="rw-clean-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Category</th>
                  <th>Amount</th>
                  <th>Frequency</th>
                  <th>Next due</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {confirmed.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <strong>{o.name}</strong>
                      <div className="muted mono" style={{ fontSize: '0.76rem', marginTop: 2 }}>
                        {o.origin}{' '}
                        {o.evidenceSignatures?.length ? (
                          <>
                            · <EvidenceLinks signatures={o.evidenceSignatures} />
                          </>
                        ) : null}
                      </div>
                    </td>
                    <td>{o.category}</td>
                    <td className="mono">
                      <span className="row" style={{ gap: 7 }}>
                        <AssetLogo symbol={o.asset} size={18} />
                        <span>
                          ${o.amountUsd.toLocaleString()} {o.asset}
                        </span>
                      </span>
                    </td>
                    <td>{o.frequency}</td>
                    <td className="mono">{o.nextDueDate}</td>
                    <td>
                      <button
                        className={`chip ${o.active ? 'healthy' : 'info'}`}
                        onClick={() => void onToggleActive(o.id, !o.active)}
                        style={{ cursor: 'pointer' }}
                      >
                        {o.active ? 'Active' : 'Paused'}
                      </button>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div className="row" style={{ justifyContent: 'flex-end' }}>
                        <button className="btn sm" onClick={() => startEditing(o)} aria-label={`Edit ${o.name}`}>
                          <Pencil size={14} />
                        </button>
                        <button className="btn danger sm" onClick={() => void onDelete(o.id)} aria-label={`Delete ${o.name}`}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Expected Revenue */}
      <div className="card stack" style={{ gap: 14 }}>
        <div className="between">
          <div>
            <h3 className="rw-section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <TrendingUp size={17} color="#15803d" /> Expected Revenue (Net Runway)
            </h3>
            <div className="muted" style={{ fontSize: '0.82rem', marginTop: 4 }}>
              Auto-detected inflows default to 0.7× trailing-90-day monthly average (30% conservatism haircut).
            </div>
          </div>
          <button className="btn sm" onClick={() => setShowAddRev((s) => !s)}>
            <Plus size={14} /> Add revenue
          </button>
        </div>

        {showAddRev && (
          <form onSubmit={handleCreateRevenue} className="card-surface stack" style={{ gap: 10 }}>
            <div className="grid-3">
              <label>
                <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 4 }}>Stream name</div>
                <input className="input" value={revName} onChange={(e) => setRevName(e.target.value)} placeholder="Protocol fees / retainers" required />
              </label>
              <label>
                <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 4 }}>Expected monthly (USD)</div>
                <input className="input mono" type="number" step="any" min="1" value={revMonthlyUsd} onChange={(e) => setRevMonthlyUsd(e.target.value)} placeholder="4200" required />
              </label>
              <label>
                <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 4 }}>Frequency</div>
                <select className="select" value={revFreq} onChange={(e) => setRevFreq(e.target.value as Frequency)}>
                  <option value="WEEKLY">Weekly</option>
                  <option value="BIWEEKLY">Biweekly</option>
                  <option value="MONTHLY">Monthly</option>
                  <option value="QUARTERLY">Quarterly</option>
                </select>
              </label>
              <label>
                <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 4 }}>Next expected date</div>
                <input className="input" type="date" value={revNextDate} onChange={(e) => setRevNextDate(e.target.value)} required />
              </label>
              <label>
                <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 4 }}>Payer (optional)</div>
                <input className="input mono" value={revPayer} onChange={(e) => setRevPayer(e.target.value)} placeholder="Address or label" />
              </label>
            </div>
            <div className="row">
              <button className="btn primary sm" type="submit">Save revenue</button>
              <button className="btn sm" type="button" onClick={() => setShowAddRev(false)}>Cancel</button>
            </div>
          </form>
        )}

        {suggestedRevs.length > 0 && (
          <div className="stack" style={{ gap: 8 }}>
            <div className="muted" style={{ fontSize: '0.82rem' }}>Suggested inflows</div>
            {suggestedRevs.map((r) => (
              <div key={r.id} className="card-surface between" style={{ padding: 12 }}>
                <div>
                  <strong>{r.name}</strong>{' '}
                  <span className="chip info">{r.frequency}</span>
                  <div className="muted mono" style={{ fontSize: '0.82rem', marginTop: 4 }}>
                    Suggested: ${r.monthlyAmountUsd.toLocaleString()}/mo (0.7× of ${r.trailing90dMonthlyAvgUsd?.toLocaleString() ?? '—'}/mo)
                  </div>
                </div>
                <div className="row">
                  <button className="btn primary sm" onClick={() => void onConfirmRevenue(r.id)}>
                    <Check size={14} /> Looks right
                  </button>
                  <button className="btn sm" onClick={() => void onIgnoreRevenue(r.id)}>
                    <X size={14} /> Not revenue
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {confirmedRevs.length === 0 ? (
          <div className="muted" style={{ fontSize: '0.86rem' }}>
            No confirmed revenue streams. Stable and Market runway assume zero incoming revenue until confirmed.
          </div>
        ) : (
          <div className="table-wrap">
            <table className="rw-clean-table">
              <thead>
                <tr>
                  <th>Stream</th>
                  <th>Monthly (USD)</th>
                  <th>Frequency</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {confirmedRevs.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.name}</strong></td>
                    <td className="mono">
                      <span className="row" style={{ gap: 7 }}>
                        <AssetLogo symbol={r.asset} size={18} />
                        <span>
                          ${r.monthlyAmountUsd.toLocaleString()} {r.asset}
                        </span>
                      </span>
                    </td>
                    <td>{r.frequency}</td>
                    <td>
                      <button
                        className={`chip ${r.active ? 'healthy' : 'info'}`}
                        onClick={() => void onToggleRevenueActive(r.id, !r.active)}
                        style={{ cursor: 'pointer' }}
                      >
                        {r.active ? 'Active' : 'Paused'}
                      </button>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button className="btn danger sm" onClick={() => void onDeleteRevenue(r.id)}>
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="between muted" style={{ fontSize: '0.74rem', paddingTop: 2 }}>
        <CoinGeckoAttribution label="Data by CoinGecko" suffix="· 120d transfer history & spot valuation" />
        <span>Recurring burn and cadence detection computed by Runway Treasury.</span>
      </div>
    </div>
  );
}
