'use client';

import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Sliders } from 'lucide-react';
import type { MlInsightsResponse } from '../../data/dashboardApi';
import { MlModelCard, formatBrl } from './MlModelCard';

type AdstockData = MlInsightsResponse['adstock_ridge'];

/**
 * Interactive Adstock Carryover + Hill Saturation Curve from 3-fold Walk-Forward Ridge Regression.
 * Demonstrates diminishing returns across daily Meta spend levels without confounding platforms.
 */
export function AdstockSaturationChart({ data }: { data: AdstockData }) {
  const prefersReducedMotion = useReducedMotion();
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const curve = data.saturation_curve ?? [];
  const width = 560;
  const height = 240;
  const padL = 62;
  const padR = 32;
  const padT = 20;
  const padB = 34;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const { maxX, maxY, pts, curvePath, areaPath } = useMemo(() => {
    if (curve.length < 2) {
      return { maxX: 1, maxY: 1, pts: [], curvePath: '', areaPath: '' };
    }
    const mx = Math.max(...curve.map((c) => c.daily_spend_brl), 1);
    const my = Math.max(...curve.map((c) => c.expected_attributed_brl), 1) * 1.1;
    const xAt = (v: number) => padL + (v / mx) * innerW;
    const yAt = (v: number) => padT + innerH - (v / my) * innerH;
    const mapped = curve.map((c, idx) => ({
      ...c,
      idx,
      x: xAt(c.daily_spend_brl),
      y: yAt(c.expected_attributed_brl),
    }));
    const line = mapped
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const area = `${line} L ${mapped[mapped.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${mapped[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`;
    return { maxX: mx, maxY: my, pts: mapped, curvePath: line, areaPath: area };
  }, [curve, innerW, innerH]);

  if (!data.available || curve.length < 2) {
    return (
      <section className="studio-card bg-white rounded-3xl border border-gray-200 p-6">
        <h3 className="text-base font-bold text-gray-900">Adstock Carryover &amp; Hill Saturation</h3>
        <p className="text-xs text-gray-500 mt-1">
          Requires at least 30 daily Meta Ads observations in the selected window for 3-fold walk-forward ridge cross-validation.
        </p>
      </section>
    );
  }

  const active =
    selectedIdx !== null && pts[selectedIdx]
      ? pts[selectedIdx]
      : pts[Math.floor(pts.length * 0.4)];

  return (
    <section className="studio-card bg-white rounded-3xl border border-gray-200 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-sky-700" aria-hidden="true" />
            <h3 className="text-base font-bold text-gray-900 tracking-tight">
              Meta Adstock Carryover &amp; Hill Saturation
            </h3>
          </div>
          <p className="text-xs text-gray-500 mt-0.5">
            Walk-forward 3-fold CV estimates spend decay (lambda={data.best_lambda.toFixed(1)}, half-life={data.half_life_days.toFixed(1)}d) on Meta attributed value.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 text-right">
          <div className="rounded-xl bg-sky-50 border border-sky-200 px-3 py-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-sky-800">
              CV RMSE ({data.rmse_improvement_pct >= 0 ? `-${data.rmse_improvement_pct.toFixed(1)}%` : `+${Math.abs(data.rmse_improvement_pct).toFixed(1)}%`})
            </div>
            <div className="text-sm font-bold text-sky-950 tnum">
              {formatBrl(data.cv_rmse_brl)}
            </div>
          </div>
          <div className="rounded-xl bg-gray-50 border border-gray-200 px-3 py-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
              In-Sample R²
            </div>
            <div className="text-sm font-bold text-gray-900 tnum">
              {data.in_sample_r2.toFixed(3)}
            </div>
          </div>
        </div>
      </div>

      {active && (
        <div className="mb-3 rounded-2xl bg-sky-950 text-[#E4E4E7] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs tnum">
          <span>
            Simulated Daily Meta Spend:{' '}
            <strong className="text-[#D4F84F]">{formatBrl(active.daily_spend_brl)}/day</strong>
          </span>
          <div className="flex items-center gap-4">
            <span>
              Expected Meta Attributed Value: <strong className="text-white">{formatBrl(active.expected_attributed_brl)}</strong>
            </span>
            <span className="px-2 py-0.5 rounded-full bg-white/10 font-semibold text-sky-200">
              Est. ROAS {active.expected_roas.toFixed(2)}x
            </span>
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto min-w-[400px] select-none"
          role="img"
          aria-label="Hill saturation response curve of daily Meta spend versus expected Meta attributed conversion value"
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = ((e.clientX - rect.left) / rect.width) * width;
            const clamped = Math.max(padL, Math.min(width - padR, relX));
            const idx = Math.round(((clamped - padL) / innerW) * (pts.length - 1));
            setSelectedIdx(Math.max(0, Math.min(pts.length - 1, idx)));
          }}
        >
          {[0, 0.33, 0.66, 1].map((t) => {
            const y = padT + innerH * (1 - t);
            const v = maxY * t;
            return (
              <g key={t}>
                <line x1={padL} x2={width - padR} y1={y} y2={y} stroke="#E5E7EB" strokeDasharray={t === 0 ? undefined : '3 3'} />
                <text x={padL - 8} y={y + 4} textAnchor="end" className="fill-gray-500 text-[10px] font-mono tnum">
                  {v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v.toFixed(0)}
                </text>
              </g>
            );
          })}

          {areaPath && <path d={areaPath} fill="#0284C7" fillOpacity={0.12} />}
          {curvePath && (
            <motion.path
              d={curvePath}
              fill="none"
              stroke="#0284C7"
              strokeWidth={2.8}
              strokeLinecap="round"
              initial={prefersReducedMotion ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            />
          )}

          {active && (
            <g>
              <line x1={active.x} x2={active.x} y1={padT} y2={padT + innerH} stroke="#0369A1" strokeDasharray="3 3" />
              <circle cx={active.x} cy={active.y} r={5.5} fill="#0284C7" stroke="#FFFFFF" strokeWidth={2} />
            </g>
          )}

          {[0, 0.5, 1].map((t) => (
            <text
              key={t}
              x={padL + innerW * t}
              y={height - 10}
              textAnchor={t === 0 ? 'start' : t === 1 ? 'end' : 'middle'}
              className="fill-gray-500 text-[10px] font-mono tnum"
            >
              Spend R${((maxX * t) / 1000).toFixed(1)}k
            </text>
          ))}
        </svg>
      </div>

      <MlModelCard
        card={data.model_card}
        badge={`Half-life ${data.half_life_days.toFixed(1)}d`}
      />
    </section>
  );
}
