'use client';

import type { DashboardSummary } from '../../data/dashboardApi';
import { dailyRows, money, sourceRow } from '../../data/metrics';

export const AllInvestmentCard = ({ summary }: { summary: DashboardSummary }) => {
  const rows = dailyRows(summary, 'meta', 'BRL').slice(-10);
  const totalRevenue = sourceRow(summary, 'meta', 'BRL')?.revenue;
  const maxRevenue = Math.max(...rows.map((row) => row.revenue ?? 0), 1);

  return (
    <div className="studio-card bg-white rounded-[24px] p-6 sm:p-8 shadow-sm border border-gray-100 flex flex-col">
      <div className="flex justify-between items-center mb-5">
        <span className="text-[11px] font-bold text-gray-400 tracking-widest uppercase">Attributed Revenue</span>
        <span className="bg-gray-100 text-[#1D1F38] text-[11px] font-semibold px-3 py-1 rounded-full">Meta BRL</span>
      </div>
      <div className="mb-6">
        <span className="text-[2.25rem] font-bold text-[#1D1F38] leading-none tracking-tight tnum">
          {money(totalRevenue, 'BRL')}
        </span>
      </div>
      <div className="h-full flex flex-col justify-end mt-auto">
        <div className="h-[80px] flex items-end gap-1.5">
          {rows.map((row) => (
            <div
              key={row.day}
              title={`${row.day}: ${money(row.revenue, 'BRL')}`}
              className="flex-1 bg-[#1D1F38]/10 rounded-t-[2px] relative overflow-hidden h-full"
            >
              <div
                className="absolute bottom-0 left-0 right-0 bg-[#F36A35] transition-all duration-300"
                style={{ height: `${Math.max(4, ((row.revenue ?? 0) / maxRevenue) * 100)}%` }}
              />
            </div>
          ))}
        </div>
        <div className="flex justify-between items-center text-[10px] font-bold text-gray-400 uppercase tracking-wider mt-3 tnum">
          <span>{rows[0]?.day ?? '-'}</span>
          <span>{rows.at(-1)?.day ?? '-'}</span>
        </div>
      </div>
    </div>
  );
};
