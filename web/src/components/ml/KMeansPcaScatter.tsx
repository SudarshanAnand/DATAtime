'use client';

import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Layers } from 'lucide-react';
import type { MlInsightsResponse } from '../../data/dashboardApi';
import { MlModelCard, formatBrl, formatCount } from './MlModelCard';

type KMeansData = MlInsightsResponse['kmeans_pca'];

/** Distinct geometric glyphs per cluster for color-vision deficiency (CVD) accessibility. */
function ClusterShape({
  clusterId,
  cx,
  cy,
  color,
  selected,
}: {
  clusterId: number;
  cx: number;
  cy: number;
  color: string;
  selected: boolean;
}) {
  const r = selected ? 6.5 : 4.2;
  const stroke = selected ? '#111827' : '#FFFFFF';
  const sw = selected ? 2 : 0.9;
  const mod = clusterId % 4;
  if (mod === 1) {
    // Diamond
    const d = `M ${cx} ${cy - r} L ${cx + r} ${cy} L ${cx} ${cy + r} L ${cx - r} ${cy} Z`;
    return <path d={d} fill={color} fillOpacity={selected ? 1 : 0.82} stroke={stroke} strokeWidth={sw} />;
  }
  if (mod === 2) {
    // Square
    return (
      <rect
        x={cx - r * 0.82}
        y={cy - r * 0.82}
        width={r * 1.64}
        height={r * 1.64}
        rx={1}
        fill={color}
        fillOpacity={selected ? 1 : 0.82}
        stroke={stroke}
        strokeWidth={sw}
      />
    );
  }
  if (mod === 3) {
    // Triangle
    const d = `M ${cx} ${cy - r} L ${cx + r} ${cy + r * 0.85} L ${cx - r} ${cy + r * 0.85} Z`;
    return <path d={d} fill={color} fillOpacity={selected ? 1 : 0.82} stroke={stroke} strokeWidth={sw} />;
  }
  // Circle
  return <circle cx={cx} cy={cy} r={r} fill={color} fillOpacity={selected ? 1 : 0.82} stroke={stroke} strokeWidth={sw} />;
}

/**
 * Interactive K-Means (k=4) + 2D PCA Campaign Regime Scatter Plot.
 * Uses log1p z-standardized Spend, Revenue, ROAS, Visits, Link Clicks.
 */
export function KMeansPcaScatter({ data }: { data: KMeansData }) {
  const prefersReducedMotion = useReducedMotion();
  const [activeCluster, setActiveCluster] = useState<number | null>(null);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const width = 580;
  const height = 290;
  const padL = 48;
  const padR = 20;
  const padT = 20;
  const padB = 34;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const { coords, xZero, yZero } = useMemo(() => {
    const pts = data.points ?? [];
    if (pts.length === 0) return { coords: [], xZero: padL + innerW / 2, yZero: padT + innerH / 2 };
    const xs = pts.map((p) => p.pc1);
    const ys = pts.map((p) => p.pc2);
    const minX = Math.min(...xs, -0.5);
    const maxX = Math.max(...xs, 0.5);
    const minY = Math.min(...ys, -0.5);
    const maxY = Math.max(...ys, 0.5);
    const spanX = Math.max(0.1, maxX - minX) * 1.1;
    const spanY = Math.max(0.1, maxY - minY) * 1.1;
    const padMinX = minX - (spanX - (maxX - minX)) / 2;
    const padMinY = minY - (spanY - (maxY - minY)) / 2;

    const toX = (v: number) => padL + ((v - padMinX) / spanX) * innerW;
    const toY = (v: number) => padT + innerH - ((v - padMinY) / spanY) * innerH;

    return {
      coords: pts.map((p) => ({
        ...p,
        cx: toX(p.pc1),
        cy: toY(p.pc2),
      })),
      xZero: toX(0),
      yZero: toY(0),
    };
  }, [data.points, innerW, innerH]);

  if (!data.available || data.points.length === 0) {
    return (
      <section className="studio-card bg-white rounded-3xl border border-gray-200 p-6">
        <h3 className="text-base font-bold text-gray-900">K-Means + 2D PCA Campaign Regimes</h3>
        <p className="text-xs text-gray-500 mt-1">
          Requires at least 12 days in the selected window to project 5-dimensional marketing signals into 2 principal components.
        </p>
      </section>
    );
  }

  const inspectedPoint =
    coords.find((p) => p.day === selectedDay) ??
    coords.reduce((best, p) => (p.hotmart_brl > best.hotmart_brl ? p : best), coords[0]);

  const totalVar = (data.pca_variance_pct[0] + data.pca_variance_pct[1]).toFixed(1);

  return (
    <section className="studio-card bg-white rounded-3xl border border-gray-200 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-700" aria-hidden="true" />
            <h3 className="text-base font-bold text-gray-900 tracking-tight">
              K-Means (k=4) + 2D PCA Operational Regimes
            </h3>
          </div>
          <p className="text-xs text-gray-500 mt-0.5">
            Each glyph is 1 day projected from log1p z-scaled Meta spend, Hotmart BRL, ROAS, Visits &amp; Clicks. Hover or click any day to inspect.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="rounded-xl bg-indigo-50 border border-indigo-200 px-3 py-1.5 text-right">
            <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-800">
              Silhouette Score
            </div>
            <div className="text-sm font-bold text-indigo-950 tnum">
              {data.silhouette_score.toFixed(3)}
            </div>
          </div>
          <div className="rounded-xl bg-gray-50 border border-gray-200 px-3 py-1.5 text-right">
            <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
              2D PCA Variance
            </div>
            <div className="text-sm font-semibold text-gray-800 tnum">{totalVar}%</div>
          </div>
        </div>
      </div>

      {/* Cluster filter chips + shape key */}
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <button
          type="button"
          onClick={() => setActiveCluster(null)}
          className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
            activeCluster === null
              ? 'bg-[#1D1F38] text-[#D4F84F] border-[#1D1F38]'
              : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
          }`}
        >
          All Regimes ({data.points.length}d)
        </button>
        {data.clusters.map((c) => {
          const isActive = activeCluster === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setActiveCluster(isActive ? null : c.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition-colors tnum ${
                isActive
                  ? 'bg-gray-900 text-white border-gray-900'
                  : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: c.color }} />
              {c.name} ({c.days}d)
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Scatter SVG */}
        <div className="lg:col-span-7 rounded-2xl border border-gray-200 bg-gray-50/50 p-2 overflow-x-auto">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto min-w-[380px] select-none"
            role="img"
            aria-label="2D PCA scatter plot of daily marketing and sales operational regimes"
          >
            {/* Origin Axes */}
            {xZero >= padL && xZero <= width - padR && (
              <line x1={xZero} x2={xZero} y1={padT} y2={padT + innerH} stroke="#D1D5DB" strokeDasharray="3 3" />
            )}
            {yZero >= padT && yZero <= padT + innerH && (
              <line x1={padL} x2={width - padR} y1={yZero} y2={yZero} stroke="#D1D5DB" strokeDasharray="3 3" />
            )}

            <motion.g
              initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35 }}
            >
              {coords.map((pt) => {
                const dimmed = activeCluster !== null && pt.cluster_id !== activeCluster;
                const isSelected = inspectedPoint?.day === pt.day;
                return (
                  <g
                    key={pt.day}
                    className="cursor-pointer focus:outline-none"
                    style={{ opacity: dimmed ? 0.16 : 1 }}
                    tabIndex={0}
                    role="button"
                    aria-label={`${pt.day}, ${pt.cluster_name}, Hotmart ${formatBrl(pt.hotmart_brl)}, Meta spend ${formatBrl(pt.meta_spend)}`}
                    onMouseEnter={() => setSelectedDay(pt.day)}
                    onFocus={() => setSelectedDay(pt.day)}
                    onClick={() => setSelectedDay(pt.day)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedDay(pt.day);
                      }
                    }}
                  >
                    <ClusterShape
                      clusterId={pt.cluster_id}
                      cx={pt.cx}
                      cy={pt.cy}
                      color={pt.color}
                      selected={isSelected}
                    />
                  </g>
                );
              })}
            </motion.g>

            {/* Axis captions */}
            <text x={padL + innerW / 2} y={height - 8} textAnchor="middle" className="fill-gray-600 text-[10px] font-semibold">
              PC1 ({data.pca_variance_pct[0].toFixed(1)}% variance: Revenue &amp; Paid Scale Axis)
            </text>
            <text
              x={14}
              y={padT + innerH / 2}
              textAnchor="middle"
              transform={`rotate(-90 14 ${padT + innerH / 2})`}
              className="fill-gray-600 text-[10px] font-semibold"
            >
              PC2 ({data.pca_variance_pct[1].toFixed(1)}% var)
            </text>
          </svg>
        </div>

        {/* Right: Selected Day Inspector & Cluster Centroids */}
        <div className="lg:col-span-5 space-y-3">
          {inspectedPoint && (
            <div className="rounded-2xl bg-[#121212] text-[#E4E4E7] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-[#D4F84F]">
                  {inspectedPoint.day}
                </span>
                <span
                  className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-gray-900"
                  style={{ backgroundColor: '#F3F4F6' }}
                >
                  <span
                    className="inline-block w-2 h-2 rounded-full mr-1.5"
                    style={{ backgroundColor: inspectedPoint.color }}
                  />
                  {inspectedPoint.cluster_name}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1 text-xs tnum">
                <div className="rounded-xl bg-white/5 p-2">
                  <div className="text-[10px] text-gray-400">Hotmart BRL</div>
                  <div className="font-bold text-white mt-0.5">
                    {formatBrl(inspectedPoint.hotmart_brl, true)}
                  </div>
                </div>
                <div className="rounded-xl bg-white/5 p-2">
                  <div className="text-[10px] text-gray-400">Meta Spend</div>
                  <div className="font-bold text-white mt-0.5">
                    {formatBrl(inspectedPoint.meta_spend, true)}
                  </div>
                </div>
                <div className="rounded-xl bg-white/5 p-2">
                  <div className="text-[10px] text-gray-400">IG Visits</div>
                  <div className="font-bold text-white mt-0.5">
                    {formatCount(inspectedPoint.ig_visits)}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-gray-200 divide-y divide-gray-100 text-xs overflow-hidden">
            {data.clusters.map((c) => (
              <div key={c.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white">
                <div className="min-w-0">
                  <div className="font-semibold text-gray-900 flex items-center gap-1.5 truncate">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                    {c.name}
                  </div>
                  <div className="text-[11px] text-gray-500 tnum">
                    {c.days} days &bull; Avg IG: {formatCount(c.avg_ig_visits)}/d
                  </div>
                </div>
                <div className="text-right tnum shrink-0">
                  <div className="font-bold text-gray-900">{formatBrl(c.avg_hotmart_brl, true)}/d</div>
                  <div className="text-[11px] text-gray-500">Meta {formatBrl(c.avg_meta_spend, true)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <MlModelCard
        card={data.model_card}
        badge={`Silhouette ${data.silhouette_score.toFixed(3)}`}
      />
    </section>
  );
}
