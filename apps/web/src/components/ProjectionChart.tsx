'use client';

import { useState } from 'react';
import type { CashflowDayPoint } from '@runway/engine';

interface ProjectionChartProps {
  series: CashflowDayPoint[];
  horizonDays: 7 | 30 | 90;
  stableUnderfundedDay: number | null;
  marketUnderfundedDay: number | null;
}

export function ProjectionChart({
  series,
  horizonDays,
  stableUnderfundedDay,
  marketUnderfundedDay,
}: ProjectionChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const visible = series.slice(0, horizonDays + 1);
  if (visible.length === 0) return null;

  const width = 760;
  const height = 270;
  const padL = 72;
  const padR = 20;
  const padT = 20;
  const padB = 34;

  const values = visible.flatMap((p) => [p.stableBalanceUsd, p.marketBalanceUsd, 0]);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values, 100);
  const range = Math.max(1, maxVal - minVal);

  const xFor = (dayOffset: number) =>
    padL + (dayOffset / Math.max(1, horizonDays)) * (width - padL - padR);
  const yFor = (val: number) =>
    padT + ((maxVal - val) / range) * (height - padT - padB);

  const stablePath = visible
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${xFor(p.dayOffset).toFixed(1)} ${yFor(p.stableBalanceUsd).toFixed(1)}`)
    .join(' ');
  const marketPath = visible
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${xFor(p.dayOffset).toFixed(1)} ${yFor(p.marketBalanceUsd).toFixed(1)}`)
    .join(' ');

  const zeroY = yFor(0);
  const stableAreaPath = `${stablePath} L ${xFor(visible[visible.length - 1]!.dayOffset).toFixed(1)} ${zeroY.toFixed(1)} L ${xFor(visible[0]!.dayOffset).toFixed(1)} ${zeroY.toFixed(1)} Z`;

  const activePoint =
    hoveredIdx !== null && visible[hoveredIdx]
      ? visible[hoveredIdx]!
      : visible[visible.length - 1]!;

  const midVal = (maxVal + minVal) / 2;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="between" style={{ fontSize: '0.84rem' }}>
        <div className="row">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 12, height: 3, background: '#34d399', display: 'inline-block' }} />
            Stable balance
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 12, height: 3, background: '#c2b8de', display: 'inline-block' }} />
            Market balance (incl. volatile)
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 8, height: 8, borderRadius: 99, background: '#ef4444', display: 'inline-block' }} />
            Underfunded marker
          </span>
        </div>
        <div className="mono muted">
          Day +{activePoint.dayOffset} ({activePoint.date}): Stable $
          {activePoint.stableBalanceUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })} · Market $
          {activePoint.marketBalanceUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{
          width: '100%',
          height: 'auto',
          background: '#07080c',
          borderRadius: 14,
          border: '1px solid rgba(255,255,255,0.085)',
          touchAction: 'pan-y',
        }}
        onMouseLeave={() => setHoveredIdx(null)}
      >
        <defs>
          <linearGradient id="stableFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#34d399" stopOpacity="0.26" />
            <stop offset="100%" stopColor="#34d399" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Subtle horizontal reference grid */}
        <line x1={padL} x2={width - padR} y1={padT} y2={padT} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
        <line x1={padL} x2={width - padR} y1={yFor(midVal)} y2={yFor(midVal)} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
        <text x={8} y={yFor(midVal) + 4} fill="#64748b" fontSize="11">
          ${Math.round(midVal).toLocaleString()}
        </text>

        {/* Zero line */}
        <line
          x1={padL}
          x2={width - padR}
          y1={zeroY}
          y2={zeroY}
          stroke="#ef4444"
          strokeDasharray="4 4"
          strokeOpacity="0.65"
        />
        <text x={8} y={zeroY + 4} fill="#fca5a5" fontSize="11">
          $0
        </text>
        <text x={8} y={padT + 10} fill="#94a3b8" fontSize="11">
          ${Math.round(maxVal).toLocaleString()}
        </text>
        {minVal < 0 && (
          <text x={8} y={height - padB} fill="#fca5a5" fontSize="11">
            -${Math.abs(Math.round(minVal)).toLocaleString()}
          </text>
        )}

        {/* Shaded area + paths */}
        <path d={stableAreaPath} fill="url(#stableFill)" />
        <path d={marketPath} fill="none" stroke="#c2b8de" strokeWidth="2.5" />
        <path d={stablePath} fill="none" stroke="#34d399" strokeWidth="2.5" />

        {/* Active hover/tap crosshair */}
        {hoveredIdx !== null && (
          <g>
            <line
              x1={xFor(activePoint.dayOffset)}
              x2={xFor(activePoint.dayOffset)}
              y1={padT}
              y2={height - padB}
              stroke="#64748b"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
            <circle
              cx={xFor(activePoint.dayOffset)}
              cy={yFor(activePoint.marketBalanceUsd)}
              r="4"
              fill="#c2b8de"
              stroke="#07080c"
              strokeWidth="1.5"
            />
            <circle
              cx={xFor(activePoint.dayOffset)}
              cy={yFor(activePoint.stableBalanceUsd)}
              r="4.5"
              fill="#34d399"
              stroke="#07080c"
              strokeWidth="1.5"
            />
          </g>
        )}

        {/* Underfunded markers */}
        {stableUnderfundedDay !== null && stableUnderfundedDay <= horizonDays && (
          <g>
            <circle
              cx={xFor(stableUnderfundedDay)}
              cy={yFor(visible[stableUnderfundedDay]?.stableBalanceUsd ?? 0)}
              r="5"
              fill="#ef4444"
            />
            <text
              x={Math.min(width - 115, xFor(stableUnderfundedDay) + 8)}
              y={Math.max(24, yFor(visible[stableUnderfundedDay]?.stableBalanceUsd ?? 0) - 8)}
              fill="#fca5a5"
              fontSize="11"
            >
              Stable &lt; $0 (d{stableUnderfundedDay})
            </text>
          </g>
        )}

        {marketUnderfundedDay !== null && marketUnderfundedDay <= horizonDays && (
          <circle
            cx={xFor(marketUnderfundedDay)}
            cy={yFor(visible[marketUnderfundedDay]?.marketBalanceUsd ?? 0)}
            r="5"
            fill="#f59e0b"
          />
        )}

        {/* X labels */}
        {[0, Math.round(horizonDays / 2), horizonDays].map((d) => (
          <text key={d} x={xFor(d) - 10} y={height - 10} fill="#94a3b8" fontSize="11">
            d{d}
          </text>
        ))}

        {/* Interactive hover/tap columns */}
        {visible.map((p, idx) => (
          <rect
            key={p.dayOffset}
            x={xFor(p.dayOffset) - (width - padL - padR) / (2 * Math.max(1, horizonDays))}
            y={padT}
            width={(width - padL - padR) / Math.max(1, horizonDays)}
            height={height - padT - padB}
            fill="transparent"
            onMouseEnter={() => setHoveredIdx(idx)}
            onClick={() => setHoveredIdx(idx)}
          />
        ))}
      </svg>

      {activePoint.events.length > 0 && (
        <div className="row" style={{ fontSize: '0.8rem' }}>
          <span className="muted">Day +{activePoint.dayOffset} events:</span>
          {activePoint.events.map((ev, i) => (
            <span
              key={`${ev.id}-${i}`}
              className={`chip ${ev.kind === 'OBLIGATION' ? 'watch' : 'healthy'}`}
            >
              {ev.kind === 'OBLIGATION' ? '−' : '+'}${ev.amountUsd.toLocaleString()} {ev.name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
