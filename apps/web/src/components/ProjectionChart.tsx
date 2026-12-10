'use client';

import { useState } from 'react';
import type { CashflowDayPoint } from '@runway/engine';

interface ProjectionChartProps {
  series: CashflowDayPoint[];
  horizonDays: 7 | 30 | 90;
  stableUnderfundedDay: number | null;
  marketUnderfundedDay: number | null;
  compact?: boolean;
}

export function ProjectionChart({
  series,
  horizonDays,
  stableUnderfundedDay,
  marketUnderfundedDay,
  compact = false,
}: ProjectionChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const visible = series.slice(0, horizonDays + 1);
  if (visible.length === 0) return null;

  const width = compact ? 520 : 760;
  const height = compact ? 185 : 255;
  const padL = compact ? 14 : 64;
  const padR = 16;
  const padT = 38;
  const padB = compact ? 18 : 30;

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

  const defaultIdx =
    stableUnderfundedDay !== null && stableUnderfundedDay <= horizonDays
      ? Math.min(visible.length - 1, stableUnderfundedDay)
      : Math.min(visible.length - 1, Math.round((visible.length - 1) * 0.65));

  const activePoint =
    hoveredIdx !== null && visible[hoveredIdx] ? visible[hoveredIdx]! : visible[defaultIdx]!;

  const activeX = xFor(activePoint.dayOffset);
  const activeY = yFor(activePoint.stableBalanceUsd);
  const pillW = 136;
  const pillX = Math.max(padL, Math.min(width - padR - pillW, activeX - pillW / 2));
  const pillY = Math.max(4, activeY - 34);
  const pillLabel = `D+${activePoint.dayOffset} · ${activePoint.stableBalanceUsd < 0 ? '-' : ''}$${Math.abs(Math.round(activePoint.stableBalanceUsd)).toLocaleString()}`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {!compact && (
        <div className="between" style={{ fontSize: '0.82rem' }}>
          <div className="row" style={{ gap: 14 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#111318', fontWeight: 600 }}>
              <span style={{ width: 12, height: 3, borderRadius: 2, background: '#5a9cf8', display: 'inline-block' }} />
              Stable balance
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#6b7280', fontWeight: 600 }}>
              <span style={{ width: 12, height: 3, borderRadius: 2, background: '#8b5cf6', display: 'inline-block' }} />
              Market balance
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#ef4444', fontWeight: 600 }}>
              <span style={{ width: 8, height: 8, borderRadius: 99, background: '#ef4444', display: 'inline-block' }} />
              Shortfall
            </span>
          </div>
          <div className="mono muted">
            Day +{activePoint.dayOffset} ({activePoint.date})
          </div>
        </div>
      )}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{
          width: '100%',
          height: 'auto',
          touchAction: 'pan-y',
        }}
        onMouseLeave={() => setHoveredIdx(null)}
      >
        <defs>
          <linearGradient id="rwBlueFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#5a9cf8" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#5a9cf8" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Zero line (subtle in compact view) */}
        <line
          x1={padL}
          x2={width - padR}
          y1={zeroY}
          y2={zeroY}
          stroke={compact ? 'rgba(90, 156, 248, 0.22)' : 'rgba(239, 68, 68, 0.35)'}
          strokeDasharray="4 4"
        />

        {!compact && (
          <>
            <text x={4} y={padT + 8} fill="#7b8394" fontSize="11" fontFamily="Space Mono, monospace">
              ${Math.round(maxVal).toLocaleString()}
            </text>
            <text x={4} y={zeroY + 4} fill="#dc2626" fontSize="11" fontFamily="Space Mono, monospace">
              $0
            </text>
            {minVal < 0 && (
              <text x={4} y={height - padB} fill="#dc2626" fontSize="11" fontFamily="Space Mono, monospace">
                -${Math.abs(Math.round(minVal)).toLocaleString()}
              </text>
            )}
          </>
        )}

        {/* Shaded area + lines */}
        <path d={stableAreaPath} fill="url(#rwBlueFill)" />
        {!compact && (
          <path
            d={marketPath}
            fill="none"
            stroke="#8b5cf6"
            strokeWidth="1.75"
            strokeDasharray="4 4"
            strokeOpacity="0.65"
          />
        )}
        <path d={stablePath} fill="none" stroke="#5a9cf8" strokeWidth="2.2" strokeLinecap="round" />

        {/* Vertical dashed guide & dark pill callout (matches reference card) */}
        <line
          x1={activeX}
          x2={activeX}
          y1={pillY + 24}
          y2={height - padB}
          stroke="rgba(17, 19, 24, 0.16)"
          strokeDasharray="3 3"
          strokeWidth="1"
        />
        <circle cx={activeX} cy={activeY} r="5.5" fill="#5a9cf8" stroke="#ffffff" strokeWidth="2" />

        <g>
          <rect x={pillX} y={pillY} width={pillW} height="24" rx="12" fill="#111318" />
          <polygon
            points={`${Math.max(pillX + 12, Math.min(pillX + pillW - 12, activeX)) - 4},${pillY + 24} ${Math.max(pillX + 12, Math.min(pillX + pillW - 12, activeX)) + 4},${pillY + 24} ${Math.max(pillX + 12, Math.min(pillX + pillW - 12, activeX))},${pillY + 29}`}
            fill="#111318"
          />
          <text
            x={pillX + pillW / 2}
            y={pillY + 15.5}
            textAnchor="middle"
            fill="#ffffff"
            fontSize="11"
            fontWeight="700"
            fontFamily="Space Mono, monospace"
          >
            {pillLabel}
          </text>
        </g>

        {/* Market underfunded marker */}
        {marketUnderfundedDay !== null && marketUnderfundedDay <= horizonDays && (
          <circle
            cx={xFor(marketUnderfundedDay)}
            cy={yFor(visible[marketUnderfundedDay]?.marketBalanceUsd ?? 0)}
            r="4"
            fill="#f59e0b"
          />
        )}

        {/* X labels for non-compact mode */}
        {!compact &&
          [0, Math.round(horizonDays / 2), horizonDays].map((d) => (
            <text key={d} x={xFor(d) - 8} y={height - 6} fill="#7b8394" fontSize="11">
              d{d}
            </text>
          ))}

        {/* Interactive hover/tap columns */}
        {visible.map((p, idx) => (
          <rect
            key={p.dayOffset}
            x={xFor(p.dayOffset) - (width - padL - padR) / (2 * Math.max(1, horizonDays))}
            y={padT - 10}
            width={(width - padL - padR) / Math.max(1, horizonDays)}
            height={height - padT - padB + 10}
            fill="transparent"
            onMouseEnter={() => setHoveredIdx(idx)}
            onClick={() => setHoveredIdx(idx)}
          />
        ))}
      </svg>

      {!compact && activePoint.events.length > 0 && (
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
