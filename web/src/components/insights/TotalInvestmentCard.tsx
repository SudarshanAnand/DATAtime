'use client';

import type { DashboardSummary } from '../../data/dashboardApi';
import { dailyRows, money, sourceRow } from '../../data/metrics';

export const TotalInvestmentCard = ({ summary }: { summary: DashboardSummary }) => {
  const rows = dailyRows(summary, 'meta', 'BRL').slice(-4).reverse();
  const totalSpend = sourceRow(summary, 'meta', 'BRL')?.ad_spend;

  return (
    <div className="studio-card bg-white rounded-[24px] p-6 sm:p-8 shadow-sm border border-gray-100 flex flex-col">
      <div className="flex justify-between items-center mb-5">
        <span className="bg-[#1D1F38] text-white text-[11px] font-semibold px-3 py-1 rounded-full">Meta BRL</span>
        <span className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">Total Investment</span>
      </div>
      <div className="mb-6">
        <span className="text-[2.25rem] font-bold text-[#1D1F38] leading-none tracking-tight tnum">
          {money(totalSpend, 'BRL')}
        </span>
      </div>
      <div className="flex flex-col gap-3 mt-auto border-t border-gray-100 pt-4">
        {rows.map((row) => (
          <div key={row.day} className="flex justify-between items-center text-xs font-semibold text-[#1D1F38] tnum">
            <span className="text-gray-500">{row.day}</span>
            <span>{money(row.ad_spend, 'BRL')}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
