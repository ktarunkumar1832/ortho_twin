import React from 'react';
import { BiomechanicalForecast } from '../types/clinical';

interface BiomechanicsChartsProps {
  biomechanics: BiomechanicalForecast;
  boneQualityHU: number;
}

export const BiomechanicsCharts: React.FC<BiomechanicsChartsProps> = ({
  biomechanics,
  boneQualityHU,
}) => {
  // Chart 1: 15-Year Survivorship & Wear Curve
  const width = 300;
  const height = 135;
  const padL = 34;
  const padR = 14;
  const padT = 14;
  const padB = 24;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const curve = biomechanics.survivorshipCurve;
  const survPoints = curve
    .map((pt) => {
      const x = padL + (pt.year / 15) * plotW;
      const y = padT + ((100 - pt.survivalPct) / 45) * plotH; // 100% top, 55% bottom
      return `${x.toFixed(1)},${Math.min(padT + plotH, Math.max(padT, y)).toFixed(1)}`;
    })
    .join(' ');

  const wearPoints = curve
    .map((pt) => {
      const x = padL + (pt.year / 15) * plotW;
      const maxWear = 1.5; // mm
      const y = padT + plotH - (Math.min(maxWear, pt.cumulativeWearMm) / maxWear) * plotH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  // Chart 2: 5-Axis Biomechanical Radar Chart
  const radarSize = 190;
  const rCx = radarSize / 2;
  const rCy = radarSize / 2 + 4;
  const rMax = 58;

  const axes = [
    { label: 'STABILITY', val: biomechanics.stabilityScore / 100 },
    { label: 'ROM ARC', val: Math.min(1, biomechanics.impingementFreeRomDeg / 160) },
    { label: 'FIXATION', val: Math.min(1, Math.max(0.3, boneQualityHU / 700)) },
    { label: 'LOW WEAR', val: Math.min(1, Math.max(0.25, 1 - biomechanics.linearWearMmYr / 0.12)) },
    { label: 'SAFETY', val: Math.min(1, Math.max(0.25, 1 - biomechanics.dislocationRiskPct / 18)) },
  ];

  const getRadarPoint = (idx: number, ratio: number) => {
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / axes.length;
    return {
      x: rCx + Math.cos(angle) * rMax * ratio,
      y: rCy + Math.sin(angle) * rMax * ratio,
      lx: rCx + Math.cos(angle) * (rMax + 20),
      ly: rCy + Math.sin(angle) * (rMax + 16),
    };
  };

  const radarPolygon = axes
    .map((ax, i) => {
      const p = getRadarPoint(i, ax.val);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="space-y-4">
      {/* 15-Year Survivorship & Wear Chart */}
      <div className="border border-slate-800/90 bg-[#090D14] rounded-md p-3">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-mono text-slate-300 uppercase tracking-wider">
            15-Year Survivorship &amp; Wear
          </span>
          <div className="flex items-center gap-3 text-[10px] font-mono">
            <span className="text-cyan-400">― Survival %</span>
            <span className="text-amber-400">-- Wear (mm)</span>
          </div>
        </div>

        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible">
          {/* Horizontal grid lines */}
          {[100, 85, 70, 55].map((pct) => {
            const y = padT + ((100 - pct) / 45) * plotH;
            return (
              <g key={pct}>
                <line
                  x1={padL}
                  y1={y}
                  x2={padL + plotW}
                  y2={y}
                  stroke="#1e293b"
                  strokeWidth="1"
                />
                <text
                  x={padL - 5}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-slate-500 text-[9px] font-mono tabular-nums"
                >
                  {pct}%
                </text>
              </g>
            );
          })}

          {/* Year ticks */}
          {[0, 5, 10, 15].map((yr) => {
            const x = padL + (yr / 15) * plotW;
            return (
              <text
                key={yr}
                x={x}
                y={height - 6}
                textAnchor="middle"
                className="fill-slate-500 text-[9px] font-mono tabular-nums"
              >
                Y{yr}
              </text>
            );
          })}

          {/* Wear dashed line */}
          <polyline
            fill="none"
            stroke="#f59e0b"
            strokeWidth="1.5"
            strokeDasharray="3 3"
            points={wearPoints}
          />

          {/* Survival solid line */}
          <polyline
            fill="none"
            stroke="#06b6d4"
            strokeWidth="2"
            points={survPoints}
          />

          {curve.map((pt) => {
            const x = padL + (pt.year / 15) * plotW;
            const y = padT + ((100 - pt.survivalPct) / 45) * plotH;
            return (
              <circle
                key={pt.year}
                cx={x}
                cy={Math.min(padT + plotH, Math.max(padT, y))}
                r="2.5"
                fill="#06b6d4"
              />
            );
          })}
        </svg>
      </div>

      {/* Multi-Axis Biomechanical Radar */}
      <div className="border border-slate-800/90 bg-[#090D14] rounded-md p-3">
        <div className="flex items-center justify-between mb-1">
          <span className="text-[11px] font-mono text-slate-300 uppercase tracking-wider">
            Biomechanical Balance Profile
          </span>
          <span className="text-[10px] font-mono text-slate-500">Normalized</span>
        </div>

        <div className="flex justify-center">
          <svg viewBox={`0 0 ${radarSize} ${radarSize}`} className="w-[190px] h-[175px]">
            {[0.33, 0.66, 1].map((ring) => {
              const pts = axes
                .map((_, i) => {
                  const p = getRadarPoint(i, ring);
                  return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
                })
                .join(' ');
              return (
                <polygon
                  key={ring}
                  points={pts}
                  fill="none"
                  stroke="#1e293b"
                  strokeWidth="1"
                />
              );
            })}

            {axes.map((ax, i) => {
              const p = getRadarPoint(i, 1);
              return (
                <g key={ax.label}>
                  <line
                    x1={rCx}
                    y1={rCy}
                    x2={p.x}
                    y2={p.y}
                    stroke="#1e293b"
                    strokeWidth="1"
                  />
                  <text
                    x={p.lx}
                    y={p.ly}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className="fill-slate-400 text-[8px] font-mono"
                  >
                    {ax.label}
                  </text>
                </g>
              );
            })}

            <polygon
              points={radarPolygon}
              fill="rgba(6, 182, 212, 0.22)"
              stroke="#06b6d4"
              strokeWidth="1.75"
            />
          </svg>
        </div>
      </div>
    </div>
  );
};
