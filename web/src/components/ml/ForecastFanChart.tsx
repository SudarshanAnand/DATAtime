'use client';

import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { TrendingUp, Activity } from 'lucide-react';
import type { MlInsightsResponse } from '../../data/dashboardApi';
import { MlModelCard, formatBrl } from './MlModelCard';

type HoltData = MlInsightsResponse['holt_forecast'];

/**
 * Interactive 14-day Multiplicative Weekday-Seasonal Holt forecast chart
 * with shaded 80% / 95% empirical quantile bands and magnetic pointer crosshair.
 */
export function ForecastFanChart({ data }: { data: HoltData }) {
  const prefersReducedMotion = useReducedMotion();
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const combined = useMemo(() => {
    const hist = (data.history ?? []).slice(-21).map((h) => ({
      kind: 'history' as const,
      day: h.day,
      value: h.actual,
      low80: h.actual,
      high80: h.actual,
      low95: h.actual,
      high95: h.actual,
    }));
    const fc = (data.forecast ?? []).map((f) => ({
      kind: 'forecast' as const,
      day: f.day,
      value: f.predicted,
      low80: f.low_80,
      high80: f.high_80,
      low95: f.low_95,
      high95: f.high_95,
    }));
    return [...hist, ...fc];
  }, [data]);

  const width = 680;
  const height = 270;
  const padL = 64;
  const padR = 20;
  const padT = 22;
  const padB = 34;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const { maxY, points, histPath, fcPath, band95Path, band80Path, splitX } = useMemo(() => {
    if (combined.length < 2) {
      return {
        maxY: 1,
        points: [],
        histPath: '',
        fcPath: '',
        band95Path: '',
        band80Path: '',
        splitX: padL,
      };
    }
    const peak = Math.max(
      1,
      ...combined.map((p) => Math.max(p.value, p.high95)),
    );
    const ceilY = peak * 1.12;
    const xAt = (i: number) => padL + (i / (combined.length - 1)) * innerW;
    const yAt = (v: number) => padT + innerH - (Math.max(0, v) / ceilY) * innerH;

    const pts = combined.map((p, i) => ({
      ...p,
      idx: i,
      x: xAt(i),
      y: yAt(p.value),
      yLow80: yAt(p.low80),
      yHigh80: yAt(p.high80),
      yLow95: yAt(p.low95),
      yHigh95: yAt(p.high95),
    }));

    const histPts = pts.filter((p) => p.kind === 'history');
    const fcPts = pts.filter((p) => p.kind === 'forecast');
    const bridge = histPts.length > 0 && fcPts.length > 0 ? [histPts[histPts.length - 1], ...fcPts] : fcPts;

    const lineD = (arr: typeof pts) =>
      arr.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

    const areaD = (arr: typeof pts, upper: (p: (typeof pts)[0]) => number, lower: (p: (typeof pts)[0]) => number) => {
      if (arr.length < 2) return '';
      const top = arr.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${upper(p).toFixed(1)}`).join(' ');
      const bot = [...arr]
        .reverse()
        .map((p) => `L ${p.x.toFixed(1)} ${lower(p).toFixed(1)}`)
        .join(' ');
      return `${top} ${bot} Z`;
    };

    return {
      maxY: ceilY,
      points: pts,
      histPath: lineD(histPts),
      fcPath: lineD(bridge),
      band95Path: areaD(bridge, (p) => p.yHigh95, (p) => p.yLow95),
      band80Path: areaD(bridge, (p) => p.yHigh80, (p) => p.yLow80),
      splitX: histPts.length > 0 ? histPts[histPts.length - 1].x : padL,
    };
  }, [combined, innerW, innerH]);

  if (!data.available || combined.length < 4) {
    return (
      <section className="studio-card bg-white rounded-3xl border border-gray-200 p-6">
        <h3 className="text-base font-bold text-gray-900">14-Day Holt Revenue Forecast</h3>
        <p className="text-xs text-gray-500 mt-1">
          Requires at least 21 daily Hotmart BRL observations in range to calibrate weekday seasonality and backtest MAE.
        </p>
      </section>
    );
  }

  const activePoint =
    hoverIdx !== null && points[hoverIdx]
      ? points[hoverIdx]
      : points[points.length - 1];

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const clamped = Math.max(padL, Math.min(width - padR, relX));
    const idx = Math.round(((clamped - padL) / innerW) * (points.length - 1));
    setHoverIdx(Math.max(0, Math.min(points.length - 1, idx)));
  };

  return (
    <section className="studio-card bg-white rounded-3xl border border-gray-200 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-700" aria-hidden="true" />
            <h3 className="text-base font-bold text-gray-900 tracking-tight">
              14-Day Seasonal Holt Forecast &amp; Prediction Fan
            </h3>
          </div>
          <p className="text-xs text-gray-500 mt-0.5">
            Double exponential trend smoothing multiplied by weekday seasonal factors, with empirical error quantiles.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-right">
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
              {data.backtest_days}d Walk-Forward MAE
            </div>
            <div className="text-sm font-bold text-emerald-950 tnum">
              {formatBrl(data.model_mae_brl)}{' '}
              <span className="text-[11px] font-semibold text-emerald-700">
                ({data.mae_improvement_pct >= 0 ? `-${data.mae_improvement_pct.toFixed(1)}%` : `+${Math.abs(data.mae_improvement_pct).toFixed(1)}%`} vs naive)
              </span>
            </div>
          </div>
          <div className="rounded-xl bg-gray-50 border border-gray-200 px-3 py-1.5 text-right">
            <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
              Naive Baseline MAE
            </div>
            <div className="text-sm font-semibold text-gray-700 tnum">
              {formatBrl(data.baseline_mae_brl)}
            </div>
          </div>
        </div>
      </div>

      {/* Live readout strip */}
      <div className="mb-3 rounded-2xl bg-[#121212] text-[#E4E4E7] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <Activity className="w-3.5 h-3.5 text-[#D4F84F]" aria-hidden="true" />
          <span className="font-mono font-semibold text-[#D4F84F]">{activePoint.day}</span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-white/10 text-[#D4D4D8]">
            {activePoint.kind === 'history' ? 'Observed' : 'Forecast'}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-4 tnum">
          <span>
            Point: <strong className="text-white">{formatBrl(activePoint.value)}</strong>
          </span>
          {activePoint.kind === 'forecast' && (
            <>
              <span className="text-emerald-300">
                80% PI: {formatBrl(activePoint.low80, true)} to {formatBrl(activePoint.high80, true)}
              </span>
              <span className="text-gray-400">
                95% PI: {formatBrl(activePoint.low95, true)} to {formatBrl(activePoint.high95, true)}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="relative overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto min-w-[460px] select-none touch-pan-y"
          role="img"
          aria-label="14-day revenue forecast fan chart showing 21 days of observed revenue and 14 days of projected intervals"
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setHoverIdx(null)}
        >
          {/* Horizontal gridlines */}
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = padT + innerH * (1 - t);
            const val = maxY * t;
            return (
              <g key={t}>
                <line x1={padL} x2={width - padR} y1={y} y2={y} stroke="#E5E7EB" strokeDasharray={t === 0 ? undefined : '3 3'} />
                <text x={padL - 8} y={y + 4} textAnchor="end" className="fill-gray-500 text-[10px] font-mono tnum">
                  {val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val.toFixed(0)}
                </text>
              </g>
            );
          })}

          {/* Forecast horizon split */}
          <line x1={splitX} x2={splitX} y1={padT} y2={padT + innerH} stroke="#9CA3AF" strokeDasharray="4 4" />
          <text x={splitX + 6} y={padT + 11} className="fill-emerald-800 text-[10px] font-semibold">
            14d Horizon →
          </text>

          {/* 95% and 80% Fan Ribbons */}
          {band95Path && <path d={band95Path} fill="#10B981" fillOpacity={0.14} />}
          {band80Path && <path d={band80Path} fill="#10B981" fillOpacity={0.26} />}

          {/* History Line */}
          {histPath && (
            <motion.path
              d={histPath}
              fill="none"
              stroke="#1D1F38"
              strokeWidth={2.4}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={prefersReducedMotion ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            />
          )}

          {/* Forecast Line */}
          {fcPath && (
            <motion.path
              d={fcPath}
              fill="none"
              stroke="#059669"
              strokeWidth={2.6}
              strokeDasharray="6 3"
              strokeLinecap="round"
              initial={prefersReducedMotion ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.55, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
            />
          )}

          {/* Crosshair marker */}
          {activePoint && (
            <g>
              <line
                x1={activePoint.x}
                x2={activePoint.x}
                y1={padT}
                y2={padT + innerH}
                stroke="#1D1F38"
                strokeOpacity={0.3}
                strokeDasharray="2 2"
              />
              <circle
                cx={activePoint.x}
                cy={activePoint.y}
                r={5}
                fill={activePoint.kind === 'history' ? '#1D1F38' : '#059669'}
                stroke="#FFFFFF"
                strokeWidth={2}
              />
            </g>
          )}

          {/* X-axis tick labels */}
          {points
            .filter((_, i) => i === 0 || i === 10 || i === 20 || i === points.length - 1)
            .map((p) => (
              <text
                key={p.day}
                x={p.x}
                y={height - 10}
                textAnchor="middle"
                className="fill-gray-500 text-[10px] font-mono"
              >
                {p.day.slice(5)}
              </text>
            ))}
        </svg>
      </div>

      {/* Legend */}
      <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] text-gray-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-[#1D1F38] inline-block" /> Observed Daily BRL
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 border-t-2 border-dashed border-emerald-600 inline-block" /> Forecast Median
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-2.5 rounded-sm bg-emerald-500/30 inline-block" /> 80% Empirical Band
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-2.5 rounded-sm bg-emerald-500/15 inline-block" /> 95% Empirical Band
        </span>
      </div>

      <MlModelCard
        card={data.model_card}
        badge={`MAE ${formatBrl(data.model_mae_brl, true)}`}
      />
    </section>
  );
}
