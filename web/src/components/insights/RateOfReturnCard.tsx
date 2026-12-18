'use client';

import type { DashboardSummary } from '../../data/dashboardApi';
import { compact, money, ratio, sourceRow } from '../../data/metrics';

export const RateOfReturnCard = ({ summary }: { summary: DashboardSummary }) => {
  const meta = sourceRow(summary, 'meta', 'BRL');
  const roas = ratio(meta?.revenue, meta?.ad_spend);
  const offset = 251.2 - (Math.min(roas ?? 0, 4) / 4) * 251.2;

  return (
    <div className="studio-card bg-[#1D1F38] rounded-[24px] p-6 sm:p-8 shadow-sm flex flex-col text-white">
      <div className="flex justify-between items-center mb-4">
        <span className="text-[11px] font-bold text-white/60 tracking-widest uppercase">Return on Ad Spend</span>
        <span className="text-[11px] text-white/60">4.0x Scale</span>
      </div>
      <div className="mb-6">
        <span className="text-[2.5rem] font-bold leading-none tracking-tight tnum">
          {roas == null ? '-' : `${roas.toFixed(2)}x`}
        </span>
      </div>
      <div className="relative w-[176px] h-[176px] mx-auto mt-auto flex items-center justify-center">
        <div className="absolute inset-0 z-0">
          <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90" role="img" aria-label={`ROAS gauge ${roas?.toFixed(2) ?? 0}x`}>
            <circle cx="50" cy="50" r="40" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="12" />
            <circle
              cx="50"
              cy="50"
              r="40"
              fill="none"
              stroke="#F36A35"
              strokeWidth="12"
              strokeDasharray="251.2"
              strokeDashoffset={offset}
              strokeLinecap="round"
            />
          </svg>
        </div>
        <div className="absolute top-1/2 -right-5 -translate-y-1/2 bg-white rounded-2xl p-3.5 shadow-lg flex flex-col gap-2.5 min-w-[146px] z-10 border border-gray-100">
          {[
            { l: 'Spend', v: money(meta?.ad_spend, 'BRL'), c: '#F36A35' },
            { l: 'Revenue', v: money(meta?.revenue, 'BRL'), c: '#1D1F38' },
            { l: 'Purchases', v: compact(meta?.purchases, 0), c: '#7C3AED' },
          ].map((item) => (
            <div key={item.l} className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: item.c }} />
                <span className="text-[11px] text-gray-500 font-semibold">{item.l}</span>
              </div>
              <span className="text-[11px] text-[#1D1F38] font-bold tracking-tight tnum">{item.v}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
