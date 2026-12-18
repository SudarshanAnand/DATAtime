'use client';

import React from 'react';
import { DollarSign } from 'lucide-react';
import { AnalyticsData } from '../../types';
import type { DashboardSummary } from '../../data/dashboardApi';
import { compact, monthlyCrossSource, money, ratio } from '../../data/metrics';

export function AdSpendCard({ data, summary }: { data: AnalyticsData; summary: DashboardSummary | null }) {
  const months = monthlyCrossSource(summary, 12);
  const quarters = [
    { label: 'Q1', spend: months.filter((m) => ['01', '02', '03'].includes(m.key.slice(5))).reduce((s, m) => s + m.spend, 0), color: '#BDB2FA' },
    { label: 'Q2', spend: months.filter((m) => ['04', '05', '06'].includes(m.key.slice(5))).reduce((s, m) => s + m.spend, 0), color: '#1D1F38' },
    { label: 'Q3', spend: months.filter((m) => ['07', '08', '09'].includes(m.key.slice(5))).reduce((s, m) => s + m.spend, 0), color: '#F36A35' },
    { label: 'Q4', spend: months.filter((m) => ['10', '11', '12'].includes(m.key.slice(5))).reduce((s, m) => s + m.spend, 0), color: '#D4F84F' },
  ];
  const totalQSpend = Math.max(1, quarters.reduce((s, q) => s + q.spend, 0));
  const cpm = data.impressions > 0 ? (data.adSpend / data.impressions) * 1000 : null;
  const cpc = ratio(data.adSpend, data.clicks);
  const cpa = ratio(data.adSpend, data.conversions);

  // Proportional ring ratio: Spend / (Spend + Attributed Revenue)
  const ratioAngle = data.adSpend + data.revenue > 0 ? data.revenue / (data.adSpend + data.revenue) : 0;
  const circumference = 2 * Math.PI * 42;
  const dashOffset = circumference * (1 - Math.min(1, ratioAngle));

  return (
    <div className="studio-card bg-white rounded-[32px] p-7 w-full shadow-sm border border-gray-100 flex flex-col">
      <div className="flex justify-between items-center mb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center">
            <DollarSign className="w-5 h-5 text-gray-800" strokeWidth={2.5} aria-hidden="true" />
          </div>
          <h2 className="font-semibold text-gray-900 text-[16px]">Total Ad Spend</h2>
        </div>
        <span className="bg-[#D4F84F] text-[#1A1A1A] text-[11px] font-bold px-2.5 py-1 rounded-full">
          Meta BRL
        </span>
      </div>

      <div className="mb-1">
        <div className="text-[3rem] font-semibold leading-none tracking-tight text-gray-900 tnum">
          R${compact(data.adSpend)}
        </div>
        <div className="text-xs font-medium text-gray-500 mt-1.5 tnum">
          Exact: {money(data.adSpend, 'BRL')} · Attributed: {money(data.revenue, 'BRL')}
        </div>
      </div>

      {/* Real SVG Efficiency Ring: Attributed Share vs Spend */}
      <div className="my-5 flex items-center justify-center gap-5">
        <div className="relative w-28 h-28 shrink-0">
          <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90" role="img" aria-label={`Meta attributed return ratio ${(ratioAngle * 100).toFixed(0)}%`}>
            <circle cx="50" cy="50" r="42" fill="none" stroke="#F3F4F6" strokeWidth="10" />
            <circle
              cx="50"
              cy="50"
              r="42"
              fill="none"
              stroke="#7C3AED"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-lg font-bold text-gray-900 tnum">{data.adSpend > 0 ? `${data.roas.toFixed(2)}x` : '-'}</span>
            <span className="text-[10px] font-medium text-gray-500">ROAS</span>
          </div>
        </div>
        <div className="space-y-2 text-xs flex-1">
          <div className="flex justify-between items-center border-b border-gray-100 pb-1.5">
            <span className="text-gray-500">CPM (1k impr)</span>
            <span className="font-bold text-gray-900 tnum">{money(cpm, 'BRL')}</span>
          </div>
          <div className="flex justify-between items-center border-b border-gray-100 pb-1.5">
            <span className="text-gray-500">CPC (per click)</span>
            <span className="font-bold text-gray-900 tnum">{money(cpc, 'BRL')}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-gray-500">CPA (purchase)</span>
            <span className="font-bold text-gray-900 tnum">{money(cpa, 'BRL')}</span>
          </div>
        </div>
      </div>

      {/* Top Spend Months to balance card density with real data */}
      <div className="my-3 rounded-2xl bg-gray-50 border border-gray-100 p-4 space-y-2.5 text-xs">
        <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
          Highest Spend Months
        </div>
        {[...months]
          .filter((m) => m.spend > 0)
          .sort((a, b) => b.spend - a.spend)
          .slice(0, 3)
          .map((m) => (
            <div key={m.key} className="flex items-center justify-between tnum">
              <span className="font-semibold text-gray-800">{m.key}</span>
              <span className="text-gray-600">
                {money(m.spend, 'BRL')} ·{' '}
                <strong className="text-gray-900">
                  {m.spend > 0 ? `${(m.revenue / m.spend).toFixed(2)}x` : '-'}
                </strong>
              </span>
            </div>
          ))}
      </div>

      {/* Real Quarterly Spend Allocation */}
      <div className="mt-auto pt-4 border-t border-gray-100">
        <div className="flex justify-between items-center text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-2">
          <span>Quarterly Spend Allocation</span>
          <span>100%</span>
        </div>
        <div className="w-full h-3 rounded-full overflow-hidden flex bg-gray-100 mb-3">
          {quarters.map((q) => (
            <div
              key={q.label}
              title={`${q.label}: ${money(q.spend, 'BRL')} (${((q.spend / totalQSpend) * 100).toFixed(1)}%)`}
              style={{ width: `${(q.spend / totalQSpend) * 100}%`, backgroundColor: q.color }}
              className="h-full"
            />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          {quarters.map((q) => (
            <div key={q.label} className="flex items-center justify-between bg-gray-50 rounded-lg px-2.5 py-1.5">
              <span className="flex items-center gap-1.5 font-semibold text-gray-700">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: q.color }} />
                {q.label}
              </span>
              <span className="text-gray-600 tnum">{((q.spend / totalQSpend) * 100).toFixed(1)}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
