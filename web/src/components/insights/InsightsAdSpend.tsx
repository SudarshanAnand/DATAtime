'use client';

import { DollarSign } from 'lucide-react';
import type { DashboardSummary } from '../../data/dashboardApi';
import { compact, dailyRows, money, ratio, sourceRow } from '../../data/metrics';

export function InsightsAdSpend({ summary }: { summary: DashboardSummary }) {
  const meta = sourceRow(summary, 'meta', 'BRL');
  const spend = meta?.ad_spend ?? null;
  const revenue = meta?.revenue ?? null;
  const purchases = meta?.purchases ?? null;
  const clicks = meta?.link_clicks ?? null;
  const impressions = meta?.impressions ?? null;
  const roas = ratio(revenue, spend);
  const ctr = ratio(clicks, impressions);
  const conversionRate = ratio(purchases, clicks);
  const days = dailyRows(summary, 'meta', 'BRL');
  const dailyMaximum = (value: (day: (typeof days)[number]) => number | null) =>
    Math.max(0.01, ...days.map((day) => value(day) ?? 0));
  const rateWidth = (value: number | null, maximum: number) => `${Math.min(100, ((value ?? 0) / maximum) * 100)}%`;

  return (
    <div className="studio-card bg-white rounded-[32px] p-7 w-full shadow-sm border border-gray-100 flex flex-col">
      <div className="flex justify-between items-center mb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center">
            <DollarSign className="w-5 h-5 text-gray-800" strokeWidth={2.5} aria-hidden="true" />
          </div>
          <h2 className="font-semibold text-gray-900 text-[16px]">Ad Spend</h2>
        </div>
        <span className="bg-[#D4F84F] text-[#1A1A1A] text-[11px] font-bold px-2.5 py-0.5 rounded-full">BRL</span>
      </div>

      <div className="mb-2">
        <div className="text-[3.1rem] font-semibold leading-none tracking-tight text-gray-900 tnum">
          R${compact(spend)}
        </div>
        <div className="text-gray-500 text-xs mt-1.5 font-medium tnum">Meta Ads · {money(spend, 'BRL')}</div>
      </div>

      <div className="relative h-[260px] w-full flex items-center justify-center my-4">
        <div className="absolute w-[176px] h-[176px] rounded-full bg-[#BDB2FA] flex flex-col items-center justify-center left-1 top-2 z-10 shadow-sm">
          <span className="text-[2rem] font-bold text-gray-900 leading-none tnum">R${compact(revenue)}</span>
          <span className="text-xs text-gray-800 font-medium mt-1">Attributed value</span>
        </div>
        <div className="absolute w-[132px] h-[132px] rounded-full bg-[#18181B] flex flex-col items-center justify-center right-2 top-14 z-20 border-[6px] border-white shadow-sm">
          <span className="text-2xl font-bold text-white leading-none tnum">
            {roas == null ? '-' : `${roas.toFixed(2)}x`}
          </span>
          <span className="text-[11px] text-gray-300 font-medium mt-1">ROAS</span>
        </div>
        <div className="absolute w-[98px] h-[98px] rounded-full bg-[#D4F84F] flex flex-col items-center justify-center left-24 bottom-4 z-30 border-[6px] border-white shadow-sm">
          <span className="text-xl font-bold text-gray-900 leading-none tnum">{compact(purchases, 0)}</span>
          <span className="text-[10px] text-gray-800 font-semibold mt-0.5">Purchases</span>
        </div>
      </div>

      <div className="mt-auto flex flex-col gap-4">
        {[
          { label: 'Click-through rate', value: ctr, maximum: dailyMaximum((day) => ratio(day.link_clicks, day.impressions)), color: 'bg-[#7C3AED]' },
          { label: 'Conversion rate', value: conversionRate, maximum: dailyMaximum((day) => ratio(day.purchases, day.link_clicks)), color: 'bg-[#18181B]' },
          { label: 'Return on ad spend', value: roas, maximum: dailyMaximum((day) => ratio(day.revenue, day.ad_spend)), color: 'bg-[#65A30D]', display: roas == null ? '-' : `${roas.toFixed(2)}x` },
        ].map((metric) => (
          <div key={metric.label}>
            <div className="flex justify-between items-end mb-2">
              <span className="text-2xl font-semibold leading-none text-gray-900 tnum">
                {metric.display ?? (metric.value == null ? '-' : `${(metric.value * 100).toFixed(2)}%`)}
              </span>
              <span className="text-xs font-medium text-gray-600 flex items-center gap-1.5">
                {metric.label}
                <span className={`w-2 h-2 rounded-full ${metric.color}`} />
              </span>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-2.5" title="Selected-range ratio relative to the highest single imported day">
              <div className={`${metric.color} h-full rounded-full`} style={{ width: rateWidth(metric.value, metric.maximum) }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
