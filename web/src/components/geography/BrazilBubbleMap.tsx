'use client';

import React, { useMemo, useState } from 'react';
import { Globe2, MapPin, ZoomOut } from 'lucide-react';
import { BRAZIL_STATES, BRAZIL_VIEWBOX, WORLD_COUNTRY_COORDS } from './brazilPaths';
import { money } from '../../data/metrics';
import { cn } from '../../lib/utils';

export type GeoMetric = 'revenue' | 'orders' | 'refund_rate';

export type LocationDatum = {
  key: string;
  label: string;
  sublabel?: string;
  orders: number;
  revenue: number;
  revenueCurrency: 'BRL' | 'USD';
  refunds: number;
  completed: number;
  rawRefundPct: number;
  ebRefundPct: number;
  topProduct?: string;
};

const STATUS_DOT_COLOR: Record<string, string> = {
  completed: '#10B981',
  refunded: '#EF4444',
  canceled: '#F97316',
  overdue: '#F59E0B',
  expired: '#64748B',
  chargeback: '#7C3AED',
  ALL: '#6366F1',
};

export function BrazilBubbleMap({
  scope,
  onScopeChange,
  metric,
  status,
  selectedState,
  onSelectState,
  stateItems,
  countryItems,
}: {
  scope: 'brazil' | 'world';
  onScopeChange: (s: 'brazil' | 'world') => void;
  metric: GeoMetric;
  status: string;
  selectedState: string;
  onSelectState: (st: string) => void;
  stateItems: LocationDatum[];
  countryItems: LocationDatum[];
}) {
  const [hovered, setHovered] = useState<LocationDatum | null>(null);

  const stateMap = useMemo(() => {
    const m = new Map<string, LocationDatum>();
    for (const item of stateItems) m.set(item.key, item);
    return m;
  }, [stateItems]);

  const maxBrMetric = useMemo(() => {
    let mx = 0;
    for (const item of stateItems) {
      const val = metric === 'revenue' ? item.revenue : metric === 'orders' ? item.orders : item.ebRefundPct;
      if (val > mx) mx = val;
    }
    return mx || 1;
  }, [stateItems, metric]);

  const maxWorldMetric = useMemo(() => {
    let mx = 0;
    for (const item of countryItems) {
      const val = metric === 'revenue' ? item.revenue : metric === 'orders' ? item.orders : item.ebRefundPct;
      if (val > mx) mx = val;
    }
    return mx || 1;
  }, [countryItems, metric]);

  const bubbleColor = STATUS_DOT_COLOR[status] ?? '#10B981';

  const getMetricValue = (d: LocationDatum) =>
    metric === 'revenue' ? d.revenue : metric === 'orders' ? d.orders : d.ebRefundPct;

  const getBubbleRadius = (d: LocationDatum, maxVal: number, minR: number, maxR: number) => {
    const val = Math.max(0, getMetricValue(d));
    if (val <= 0) return 0;
    return minR + Math.sqrt(val / maxVal) * (maxR - minR);
  };

  return (
    <div className="bg-white rounded-[28px] border border-gray-100 shadow-sm p-5 sm:p-6 flex flex-col gap-4 relative">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-gray-900 tracking-tight">
            {scope === 'brazil' ? 'Brazil State Bubble Map' : 'Global Country Overview'}
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            {scope === 'brazil'
              ? 'Offline IBGE-derived state outlines. Click any state to drill down to cities and k>=5 neighborhoods.'
              : 'All 15 countries in Hotmart 2025. Non-Brazil orders settle in USD unless switched to FX BRL est.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {scope === 'brazil' && selectedState !== 'ALL' && (
            <button
              type="button"
              onClick={() => onSelectState('ALL')}
              className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-3 py-1.5 text-xs font-semibold text-gray-800 hover:bg-gray-200 transition-colors"
            >
              <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
              All BR
            </button>
          )}
          <div role="group" aria-label="Map scope" className="flex items-center bg-gray-100 p-0.5 rounded-full border border-gray-200/70">
            <button
              type="button"
              aria-pressed={scope === 'brazil'}
              onClick={() => onScopeChange('brazil')}
              className={cn(
                'inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold transition-colors',
                scope === 'brazil' ? 'bg-gray-900 text-white shadow-sm' : 'text-gray-600 hover:text-gray-900',
              )}
            >
              <MapPin className="w-3 h-3" aria-hidden="true" />
              Brazil
            </button>
            <button
              type="button"
              aria-pressed={scope === 'world'}
              onClick={() => onScopeChange('world')}
              className={cn(
                'inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold transition-colors',
                scope === 'world' ? 'bg-gray-900 text-white shadow-sm' : 'text-gray-600 hover:text-gray-900',
              )}
            >
              <Globe2 className="w-3 h-3" aria-hidden="true" />
              World
            </button>
          </div>
        </div>
      </div>

      {/* Map Canvas */}
      <div className="relative w-full rounded-2xl bg-[#F8FAFC] border border-gray-200/70 overflow-hidden">
        {scope === 'brazil' ? (
          <svg
            viewBox={BRAZIL_VIEWBOX}
            className="w-full h-auto max-h-[460px] mx-auto block select-none"
            role="img"
            aria-label="Interactive Brazil bubble map of Hotmart sales by state"
          >
            {/* Base state polygons */}
            {BRAZIL_STATES.map((st) => {
              const d = stateMap.get(st.code);
              const isSelected = selectedState === st.code;
              const isHovered = hovered?.key === st.code;
              const hasData = Boolean(d && getMetricValue(d) > 0);
              const shade = hasData
                ? Math.min(0.32, 0.06 + (getMetricValue(d!) / maxBrMetric) * 0.26)
                : 0;
              return (
                <path
                  key={st.code}
                  d={st.d}
                  fill={isSelected ? '#1D1F38' : hasData ? bubbleColor : '#E2E8F0'}
                  fillOpacity={isSelected ? 0.14 : hasData ? shade : 0.7}
                  stroke={isSelected || isHovered ? '#1D1F38' : '#FFFFFF'}
                  strokeWidth={isSelected ? 2 : isHovered ? 1.5 : 1}
                  className="cursor-pointer transition-opacity duration-150 focus:outline-none"
                  tabIndex={0}
                  role="button"
                  aria-label={`${st.name} (${st.code}): ${d ? `${d.orders} orders, ${money(d.revenue, d.revenueCurrency)}, ${d.ebRefundPct.toFixed(1)}% smoothed refund rate` : 'no matching data'}`}
                  onClick={() => onSelectState(isSelected ? 'ALL' : st.code)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectState(isSelected ? 'ALL' : st.code);
                    }
                  }}
                  onMouseEnter={() => d && setHovered(d)}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => d && setHovered(d)}
                  onBlur={() => setHovered(null)}
                />
              );
            })}

            {/* Proportional bubbles */}
            {BRAZIL_STATES.map((st) => {
              const d = stateMap.get(st.code);
              if (!d) return null;
              const r = getBubbleRadius(d, maxBrMetric, 4, 28);
              if (r <= 0) return null;
              const isSelected = selectedState === st.code;
              return (
                <g
                  key={`b-${st.code}`}
                  className="pointer-events-none"
                >
                  <circle
                    cx={st.cx}
                    cy={st.cy}
                    r={r}
                    fill={bubbleColor}
                    fillOpacity={isSelected ? 0.92 : 0.72}
                    stroke={isSelected ? '#111827' : '#FFFFFF'}
                    strokeWidth={isSelected ? 2.5 : 1.5}
                  />
                  {(r >= 11 || isSelected || ['SP', 'RJ', 'DF', 'BA', 'RS', 'MG', 'PR'].includes(st.code)) && (
                    <text
                      x={st.cx}
                      y={st.cy + 3.5}
                      textAnchor="middle"
                      fontSize={r >= 18 ? 10 : 8.5}
                      fontWeight={800}
                      fill={isSelected ? '#FFFFFF' : '#0F172A'}
                      stroke={isSelected ? '#0F172A' : '#FFFFFF'}
                      strokeWidth={2.4}
                      style={{ paintOrder: 'stroke fill' }}
                      className="font-sans"
                    >
                      {st.code}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        ) : (
          <svg
            viewBox="0 0 640 310"
            className="w-full h-auto max-h-[420px] mx-auto block select-none"
            role="img"
            aria-label="Global bubble overview of Hotmart sales across 15 countries"
          >
            {/* Subtle equirectangular graticule lines */}
            {[60, 120, 180, 240].map((y) => (
              <line key={`h-${y}`} x1={0} y1={y} x2={640} y2={y} stroke="#E2E8F0" strokeDasharray="3 4" />
            ))}
            {[128, 256, 384, 512].map((x) => (
              <line key={`v-${x}`} x1={x} y1={0} x2={x} y2={310} stroke="#E2E8F0" strokeDasharray="3 4" />
            ))}
            {/* Faint stylized continental guide ellipses for instant spatial orientation */}
            <ellipse cx={145} cy={92} rx={68} ry={48} fill="#E2E8F0" fillOpacity={0.65} />
            <ellipse cx={210} cy={205} rx={36} ry={58} fill="#E2E8F0" fillOpacity={0.65} />
            <ellipse cx={335} cy={78} rx={44} ry={28} fill="#E2E8F0" fillOpacity={0.65} />
            <ellipse cx={345} cy={176} rx={46} ry={58} fill="#E2E8F0" fillOpacity={0.65} />
            <ellipse cx={475} cy={98} rx={96} ry={48} fill="#E2E8F0" fillOpacity={0.65} />
            <ellipse cx={555} cy={238} rx={42} ry={26} fill="#E2E8F0" fillOpacity={0.65} />

            {countryItems.map((item) => {
              const coord = WORLD_COUNTRY_COORDS[item.key];
              if (!coord) return null;
              const r = getBubbleRadius(item, maxWorldMetric, 5, 28);
              const isBr = item.key === 'Brazil';
              return (
                <g
                  key={item.key}
                  className="cursor-pointer"
                  onMouseEnter={() => setHovered(item)}
                  onMouseLeave={() => setHovered(null)}
                  onClick={() => isBr && onScopeChange('brazil')}
                >
                  <circle
                    cx={coord.x}
                    cy={coord.y}
                    r={r}
                    fill={isBr ? bubbleColor : '#3B82F6'}
                    fillOpacity={0.78}
                    stroke="#FFFFFF"
                    strokeWidth={1.6}
                  />
                  {r >= 9 && (
                    <text
                      x={coord.x}
                      y={coord.y + 3.5}
                      textAnchor="middle"
                      fontSize={9}
                      fontWeight={700}
                      fill="#FFFFFF"
                    >
                      {coord.code}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        )}

        {/* Accessible Tooltip Strip (pinned cleanly on mobile & desktop, never clipped offscreen) */}
        <div
          aria-live="polite"
          className="border-t border-gray-200/80 bg-white/95 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          {hovered ? (
            <>
              <div className="font-semibold text-gray-900">
                {hovered.label}
                {hovered.sublabel ? <span className="text-gray-500 font-normal"> ({hovered.sublabel})</span> : null}
              </div>
              <div className="flex flex-wrap items-center gap-3 tnum text-gray-700">
                <span>
                  <strong>{money(hovered.revenue, hovered.revenueCurrency)}</strong>
                </span>
                <span>{hovered.orders.toLocaleString()} orders</span>
                <span>
                  Refund: <strong>{hovered.ebRefundPct.toFixed(1)}%</strong> EB
                  <span className="text-gray-400"> (raw {hovered.rawRefundPct.toFixed(1)}%)</span>
                </span>
              </div>
            </>
          ) : (
            <span className="text-gray-500">
              Hover, focus, or tap a bubble to inspect exact revenue, order volume, and Empirical Bayes refund risk.
            </span>
          )}
        </div>
      </div>

      {/* Color + Shape Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-600">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: bubbleColor }} aria-hidden="true" />
            Active color: <strong className="capitalize">{status === 'ALL' ? 'All statuses' : status}</strong>
          </span>
          <span className="text-gray-400">|</span>
          <span>Size = {metric === 'revenue' ? 'Revenue' : metric === 'orders' ? 'Order count' : 'Smoothed refund rate (m=25)'}</span>
        </div>
        <span className="text-gray-500">
          {scope === 'brazil' ? 'Click state to filter cities' : 'Click BR bubble to zoom Brazil'}
        </span>
      </div>
    </div>
  );
}
