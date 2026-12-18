'use client';

import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { AlignLeft } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useDashboardData } from '../../data/DashboardDataContext';
import { monthlyCrossSource, money } from '../../data/metrics';

export const OpportunitiesChart = () => {
  const prefersReducedMotion = useReducedMotion();
  const { summary } = useDashboardData();
  const [series, setSeries] = useState<'meta' | 'hotmart'>('meta');
  const months = monthlyCrossSource(summary, 12);
  const [selectedIdx, setSelectedIdx] = useState(Math.max(0, months.length - 1));

  const values = months.map((m) => (series === 'meta' ? m.purchases : m.hmBrlSales));
  const maxVal = Math.max(1, ...values);
  const safeIdx = Math.min(selectedIdx, Math.max(0, months.length - 1));
  const activeMonth = months[safeIdx];

  const points = months.map((m, idx) => {
    const val = series === 'meta' ? m.purchases : m.hmBrlSales;
    const x = months.length <= 1 ? 50 : (idx / (months.length - 1)) * 100;
    const y = 85 - (val / maxVal) * 65;
    return { x, y, val, month: m };
  });

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-8">
      <div className="lg:w-64 shrink-0 flex gap-3">
        <AlignLeft className="w-4 h-4 text-gray-400 mt-1.5 shrink-0" strokeWidth={2.5} aria-hidden="true" />
        <div className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold text-gray-900 leading-snug tracking-tight">
              Monthly Sales Trajectory
            </h2>
            <p className="text-xs text-gray-500 mt-1.5 leading-relaxed">
              Switch between Meta-attributed purchases and Hotmart settled BRL orders across all imported months.
            </p>
          </div>

          <div role="group" aria-label="Trajectory series selector" className="inline-flex rounded-xl bg-gray-100 p-1">
            <button
              type="button"
              aria-pressed={series === 'meta'}
              onClick={() => setSeries('meta')}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors',
                series === 'meta' ? 'bg-gray-900 text-white' : 'text-gray-600 hover:text-gray-900',
              )}
            >
              Meta Ads
            </button>
            <button
              type="button"
              aria-pressed={series === 'hotmart'}
              onClick={() => setSeries('hotmart')}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors',
                series === 'hotmart' ? 'bg-gray-900 text-white' : 'text-gray-600 hover:text-gray-900',
              )}
            >
              Hotmart BRL
            </button>
          </div>

          {activeMonth && (
            <div className="rounded-2xl bg-[#FDEED5]/60 border border-[#FADBA3] p-4 space-y-1 text-xs tnum">
              <div className="font-bold text-gray-900">{activeMonth.key}</div>
              <div className="text-lg font-bold text-gray-900">
                {(series === 'meta' ? activeMonth.purchases : activeMonth.hmBrlSales).toLocaleString()} orders
              </div>
              <div className="text-gray-700">
                {series === 'meta'
                  ? `Meta Value: ${money(activeMonth.revenue, 'BRL')}`
                  : `Hotmart Settled: ${money(activeMonth.hmBrlRevenue, 'BRL')}`}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Collision-Free Interactive Chart */}
      <div className="flex-1 min-w-0 min-h-[260px] rounded-2xl border border-gray-100 bg-gray-50/40 p-4 sm:p-5 overflow-x-auto">
        <div className="min-w-[420px] sm:min-w-0 flex flex-col justify-between">
        <div className="relative h-[200px] w-full">
          <motion.svg
            key={series}
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="w-full h-full overflow-visible"
            role="img"
            aria-label="Monthly conversion trajectory chart"
            initial={prefersReducedMotion ? false : { clipPath: 'inset(0 100% 0 0)', opacity: 0.4 }}
            animate={{ clipPath: 'inset(0 0% 0 0)', opacity: 1 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            <line x1="0" y1="20" x2="100" y2="20" stroke="#E5E7EB" strokeDasharray="2 2" strokeWidth="0.6" />
            <line x1="0" y1="52" x2="100" y2="52" stroke="#E5E7EB" strokeDasharray="2 2" strokeWidth="0.6" />
            <line x1="0" y1="85" x2="100" y2="85" stroke="#E5E7EB" strokeWidth="0.6" />
            <path
              d={linePath || 'M 0 85'}
              fill="none"
              stroke={series === 'meta' ? '#1D1F38' : '#F36A35'}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </motion.svg>
          {points.map((pt, idx) => (
            <button
              key={pt.month.key}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              onMouseEnter={() => setSelectedIdx(idx)}
              aria-label={`${pt.month.key}: ${pt.val.toLocaleString()} orders`}
              style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
              className={cn(
                'absolute -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full border-2 transition-transform hover:scale-125',
                idx === safeIdx
                  ? 'bg-orange-500 border-white ring-2 ring-gray-900 scale-110'
                  : 'bg-white border-gray-700',
              )}
            />
          ))}
        </div>
        <div className="flex justify-between text-[11px] font-medium text-gray-500 pt-2 tnum">
          {months.map((m, idx) => (
            <button
              key={m.key}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              className={cn('px-1 rounded shrink-0', idx === safeIdx ? 'font-bold text-gray-900' : 'text-gray-500')}
            >
              {m.label}
            </button>
          ))}
        </div>
        </div>
      </div>
    </div>
  );
};
