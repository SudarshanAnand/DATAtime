'use client';

import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { DashboardSummary } from '../../data/dashboardApi';
import { dailyRows, money } from '../../data/metrics';
import { cn } from '../../lib/utils';

const pathFor = (values: number[], max: number) =>
  values
    .map(
      (value, index) =>
        `${index ? 'L' : 'M'} ${(index / Math.max(values.length - 1, 1)) * 1000} ${360 - (value / max) * 330}`,
    )
    .join(' ');

export const RevenueLineChartCard = ({ summary }: { summary: DashboardSummary }) => {
  const prefersReducedMotion = useReducedMotion();
  const [windowDays, setWindowDays] = useState<7 | 14 | 30>(14);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const rows = dailyRows(summary, 'meta', 'BRL').slice(-windowDays);
  const revenue = rows.map((row) => row.revenue ?? 0);
  const spend = rows.map((row) => row.ad_spend ?? 0);
  const maxValue = Math.max(...revenue, ...spend, 1);
  const activeIdx = hoverIdx !== null && hoverIdx < rows.length ? hoverIdx : rows.length - 1;
  const activeRow = rows[activeIdx];

  return (
    <div className="lg:col-span-8 studio-card bg-white rounded-[28px] p-6 sm:p-8 shadow-sm border border-gray-100 flex flex-col">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div className="flex items-center gap-3">
          <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">Daily Meta Performance</h2>
          <div role="group" aria-label="Daily chart window" className="flex items-center bg-gray-100 p-0.5 rounded-full text-xs">
            {([7, 14, 30] as const).map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={windowDays === n}
                onClick={() => {
                  setWindowDays(n);
                  setHoverIdx(null);
                }}
                className={cn(
                  'px-2.5 py-1 rounded-full font-semibold transition-colors tnum',
                  windowDays === n ? 'bg-[#1D1F38] text-white' : 'text-gray-600 hover:text-gray-900',
                )}
              >
                {n}d
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-5 text-xs font-semibold text-gray-600">
          <span className="flex items-center gap-2">
            <span className="w-4 h-0.5 bg-[#F36A35] inline-block" /> Attributed revenue
          </span>
          <span className="flex items-center gap-2">
            <span className="w-4 h-0.5 bg-[#1D1F38] inline-block" /> Ad spend
          </span>
        </div>
      </div>

      {activeRow && (
        <div className="mt-4 rounded-2xl bg-gray-50 border border-gray-100 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs tnum">
          <span className="font-bold text-gray-900">{activeRow.day}</span>
          <div className="flex flex-wrap gap-4">
            <span>
              Spend: <strong className="text-[#1D1F38]">{money(activeRow.ad_spend, 'BRL')}</strong>
            </span>
            <span>
              Attributed: <strong className="text-[#F36A35]">{money(activeRow.revenue, 'BRL')}</strong>
            </span>
            <span>
              Purchases: <strong className="text-gray-900">{(activeRow.purchases ?? 0).toLocaleString()}</strong>
            </span>
          </div>
        </div>
      )}

      {/* Left gutter reserved cleanly (pl-20) so currency labels never overlap SVG */}
      <div className="relative w-full h-[290px] mt-6">
        <div className="absolute left-0 top-2 bottom-8 w-[74px] flex flex-col justify-between text-right pr-2 text-[11px] font-bold text-gray-600 tnum">
          <span>{money(maxValue, 'BRL')}</span>
          <span>{money(maxValue / 2, 'BRL')}</span>
          <span>R$0.00</span>
        </div>
        <div className="absolute left-[82px] right-2 top-2 bottom-8">
          <div className="absolute inset-0 flex justify-between pointer-events-none">
            {rows.map((row) => (
              <div key={row.day} className="w-px h-full border-r border-dashed border-gray-200" />
            ))}
          </div>
          <motion.svg
            key={`svg-${windowDays}`}
            viewBox="0 0 1000 380"
            className="absolute inset-0 w-full h-full overflow-visible"
            preserveAspectRatio="none"
            role="img"
            aria-label="Daily Meta attributed revenue versus ad spend line chart"
            initial={prefersReducedMotion ? false : { clipPath: 'inset(0 100% 0 0)', opacity: 0.5 }}
            animate={{ clipPath: 'inset(0 0% 0 0)', opacity: 1 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            {activeRow && rows.length > 1 && (
              <line
                x1={(activeIdx / Math.max(rows.length - 1, 1)) * 1000}
                x2={(activeIdx / Math.max(rows.length - 1, 1)) * 1000}
                y1={0}
                y2={360}
                stroke="#6366F1"
                strokeOpacity={0.35}
                strokeDasharray="4 4"
                vectorEffect="non-scaling-stroke"
              />
            )}
            <path
              d={pathFor(revenue, maxValue)}
              fill="none"
              stroke="#F36A35"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            <path
              d={pathFor(spend, maxValue)}
              fill="none"
              stroke="#1D1F38"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </motion.svg>
          {/* Interactive hit targets per day */}
          <div className="absolute inset-0 flex">
            {rows.map((row, i) => (
              <button
                key={row.day}
                type="button"
                onMouseEnter={() => setHoverIdx(i)}
                onFocus={() => setHoverIdx(i)}
                aria-label={`${row.day}: Spend ${money(row.ad_spend, 'BRL')}, Revenue ${money(row.revenue, 'BRL')}`}
                className="flex-1 h-full bg-transparent hover:bg-violet-500/5 focus:bg-violet-500/10 transition-colors"
              />
            ))}
          </div>
        </div>
        <div className="absolute left-[82px] right-2 bottom-0 flex justify-between text-[10px] font-semibold text-gray-500 tnum">
          {rows
            .filter((_, idx) => rows.length <= 10 || idx === 0 || idx === Math.floor(rows.length / 2) || idx === rows.length - 1)
            .map((row) => (
              <span key={row.day}>{row.day.slice(5)}</span>
            ))}
        </div>
      </div>
    </div>
  );
};
