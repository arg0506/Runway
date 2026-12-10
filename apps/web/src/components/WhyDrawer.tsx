'use client';

import { useEffect } from 'react';
import { X } from 'lucide-react';
import type { WhyExplanation } from '../lib/types.ts';
import { CoinGeckoAttribution } from './BrandLogo.tsx';

export function WhyDrawer({
  explanation,
  onClose,
}: {
  explanation: WhyExplanation | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!explanation) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [explanation, onClose]);

  if (!explanation) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="between">
          <div>
            <div className="muted" style={{ fontSize: '0.8rem' }}>
              Why? · Calculation transparency
            </div>
            <h2 style={{ margin: '4px 0 0' }}>{explanation.title}</h2>
          </div>
          <button className="btn sm" onClick={onClose} aria-label="Close Why drawer">
            <X size={16} />
          </button>
        </div>

        <div className="card-surface">
          <div className="muted" style={{ fontSize: '0.8rem' }}>
            Current value
          </div>
          <div className="kpi-value" style={{ fontSize: '1.6rem', marginTop: 4 }}>
            {explanation.valueDisplay}
          </div>
        </div>

        <div>
          <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 6 }}>
            Formula
          </div>
          <div className="card-surface mono" style={{ padding: 12 }}>
            {explanation.formula}
          </div>
        </div>

        <div>
          <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 6 }}>
            Inputs
          </div>
          <div className="card" style={{ padding: 0 }}>
            <table>
              <tbody>
                {explanation.inputs.map((inp) => (
                  <tr key={inp.label}>
                    <td className="muted">{inp.label}</td>
                    <td className="mono" style={{ textAlign: 'right' }}>
                      {inp.value}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 6 }}>
            Source & Assumptions
          </div>
          <div className="honesty-box">
            <div>
              <strong>Source:</strong> {explanation.source}
            </div>
            <div style={{ marginTop: 4 }}>
              <strong>Observed:</strong> {explanation.timestamp}
            </div>
            <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
              {explanation.assumptions.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
            <div style={{ marginTop: 8, fontSize: '0.8rem', color: '#4b5563' }}>
              Metrics and policy status are computed by Runway Treasury, not CoinGecko fields.
            </div>
            <div style={{ marginTop: 10, fontSize: '0.76rem' }}>
              <CoinGeckoAttribution label="Data by CoinGecko" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
