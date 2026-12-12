'use client';

import { useMemo, useState } from 'react';
import type { CashflowDayPoint } from '@runway/engine';

interface ProjectionChartProps {
  series: CashflowDayPoint[];
  horizonDays: 7 | 30 | 90;
  stableUnderfundedDay: number | null;
  marketUnderfundedDay: number | null;
  compact?: boolean;
}

function buildSmoothPath(pts: Array<{ x: number; y: number }>): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0]!.x.toFixed(1)} ${pts[0]!.y.toFixed(1)}`;
  let d = `M ${pts[0]!.x.toFixed(1)} ${pts[0]!.y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]!;
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    const p3 = pts[Math.min(pts.length - 1, i + 2)]!;
    const cp1x = p1.x + (p2.x - p0.x) / 7;
    const cp1y = p1.y + (p2.y - p0.y) / 7;
    const cp2x = p2.x - (p3.x - p1.x) / 7;
    const cp2y = p2.y - (p3.y - p1.y) / 7;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export function ProjectionChart({
  series,
  horizonDays,
  stableUnderfundedDay,
  marketUnderfundedDay,
  compact = false,
}: ProjectionChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const width = compact ? 520 : 760;
  const height = compact ? 185 : 255;
  const padL = compact ? 12 : 64;
  const padR = 14;
  const padT = 40;
  const padB = compact ? 16 : 30;

  const geometry = useMemo(() => {
    const visible = series.slice(0, horizonDays + 1);
    if (visible.length === 0) return null;

    const values = visible.flatMap((p) => [p.stableBalanceUsd, p.marketBalanceUsd, 0]);
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values, 100);
    const range = Math.max(1, maxVal - minVal);

    const xFor = (dayOffset: number) =>
      padL + (dayOffset / Math.max(1, horizonDays)) * (width - padL - padR);
    const yFor = (val: number) =>
      padT + ((maxVal - val) / range) * (height - padT - padB);

    const stablePts = visible.map((p) => ({
      x: xFor(p.dayOffset),
      y: yFor(p.stableBalanceUsd),
    }));
    const marketPts = visible.map((p) => ({
      x: xFor(p.dayOffset),
      y: yFor(p.marketBalanceUsd),
    }));

    const stablePath = buildSmoothPath(stablePts);
    const marketPath = buildSmoothPath(marketPts);

    const bottomY = height - padB;
    const zeroY = yFor(0);
    const stableAreaPath = `${stablePath} L ${stablePts[stablePts.length - 1]!.x.toFixed(1)} ${bottomY.toFixed(1)} L ${stablePts[0]!.x.toFixed(1)} ${bottomY.toFixed(1)} Z`;

    return {
      visible,
      minVal,
      maxVal,
      xFor,
      yFor,
      stablePath,
      marketPath,
      bottomY,
      zeroY,
      stableAreaPath,
    };
  }, [series, horizonDays, width, height, padL, padR, padT, padB]);

  if (!geometry) return null;

  const {
    visible,
    minVal,
    maxVal,
    xFor,
    yFor,
    stablePath,
    marketPath,
    bottomY,
    zeroY,
    stableAreaPath,
  } = geometry;

  const handlePointerScrub = (clientX: number, rect: DOMRect) => {
    const svgX = ((clientX - rect.left) / Math.max(1, rect.width)) * width;
    const plotW = Math.max(1, width - padL - padR);
    const ratio = Math.min(1, Math.max(0, (svgX - padL) / plotW));
    const nextIdx = Math.min(visible.length - 1, Math.max(0, Math.round(ratio * (visible.length - 1))));
    setHoveredIdx((prev) => (prev === nextIdx ? prev : nextIdx));
  };

  const defaultIdx =
    stableUnderfundedDay !== null && stableUnderfundedDay <= horizonDays
      ? Math.min(visible.length - 1, stableUnderfundedDay)
      : Math.min(visible.length - 1, Math.round((visible.length - 1) * 0.65));

  const activePoint =
    hoveredIdx !== null && visible[hoveredIdx] ? visible[hoveredIdx]! : visible[defaultIdx]!;

  const activeX = xFor(activePoint.dayOffset);
  const activeY = yFor(activePoint.stableBalanceUsd);
  const pillW = 142;
  const pillX = Math.max(padL, Math.min(width - padR - pillW, activeX - pillW / 2));
  const pillY = Math.max(4, activeY - 36);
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
          overflow: 'visible',
          cursor: 'crosshair',
        }}
        onPointerMove={(e) => handlePointerScrub(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerDown={(e) => handlePointerScrub(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerLeave={() => setHoveredIdx(null)}
      >
        <defs>
          <linearGradient id="rwBlueFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#5a9cf8" stopOpacity="0.26" />
            <stop offset="85%" stopColor="#5a9cf8" stopOpacity="0.03" />
            <stop offset="100%" stopColor="#5a9cf8" stopOpacity="0" />
          </linearGradient>
          <filter id="rwPillShadow" x="-20%" y="-20%" width="140%" height="160%">
            <feDropShadow dx="0" dy="5" stdDeviation="5" floodColor="#111318" floodOpacity="0.22" />
          </filter>
        </defs>

        {/* Zero line */}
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

        {/* Shaded area + smooth curves */}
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
        <path d={stablePath} fill="none" stroke="#5a9cf8" strokeWidth="2.3" strokeLinecap="round" />

        {/* Vertical dashed guide & floating dark pill callout */}
        <line
          x1={activeX}
          x2={activeX}
          y1={pillY + 24}
          y2={bottomY}
          stroke="rgba(17, 19, 24, 0.16)"
          strokeDasharray="3 3"
          strokeWidth="1"
        />
        <circle cx={activeX} cy={activeY} r="8" fill="rgba(90, 156, 248, 0.22)" />
        <circle cx={activeX} cy={activeY} r="5" fill="#5a9cf8" stroke="#ffffff" strokeWidth="2.2" />

        <g filter="url(#rwPillShadow)">
          <rect x={pillX} y={pillY} width={pillW} height="25" rx="12.5" fill="#111318" />
          <polygon
            points={`${Math.max(pillX + 12, Math.min(pillX + pillW - 12, activeX)) - 4},${pillY + 25} ${Math.max(pillX + 12, Math.min(pillX + pillW - 12, activeX)) + 4},${pillY + 25} ${Math.max(pillX + 12, Math.min(pillX + pillW - 12, activeX))},${pillY + 30}`}
            fill="#111318"
          />
          <text
            x={pillX + pillW / 2}
            y={pillY + 16}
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
