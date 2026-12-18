'use client';

import type { DashboardSummary } from '../../data/dashboardApi';
import { compact, dailyRows, latestInstagram, sourceRow } from '../../data/metrics';

export const UsersActiveCard = ({ summary }: { summary: DashboardSummary }) => {
  const latest = latestInstagram(summary);
  const igTotals = sourceRow(summary, 'instagram');
  const rows = dailyRows(summary, 'instagram').slice(-30);
  const values = rows.map((row) => row.reach ?? 0);
  const maxValue = Math.max(...values, 1);

  const summaryRows = [
    { name: 'Total Profile Visits', value: igTotals?.profile_visits ?? null },
    { name: 'Total Link Clicks', value: igTotals?.link_clicks ?? null },
    { name: 'Total Views (Jun 14+)', value: igTotals?.views ?? null },
    { name: `Latest Day Reach (${latest?.day ?? '-'})`, value: latest?.reach ?? null },
  ];
  const detailMax = Math.max(...summaryRows.map((d) => d.value ?? 0), 1);

  return (
    <div className="lg:col-span-4 studio-card bg-white rounded-[28px] p-6 sm:p-8 shadow-sm border border-gray-100 flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-[11px] font-bold text-gray-500 tracking-widest uppercase">Instagram Organic</span>
        <span className="px-2 py-0.5 rounded-full bg-violet-100 text-violet-900 text-[10px] font-semibold">
          {dailyRows(summary, 'instagram').length} days active
        </span>
      </div>
      <div className="text-[2.75rem] font-bold text-[#1D1F38] leading-none tracking-tight mb-2 tnum">
        {compact(latest?.reach, 0)}
      </div>
      <p className="text-xs text-gray-500 mb-5">
        Latest day reach ({latest?.day ?? '-'}). Daily reach is never summed across days.
      </p>

      <span className="text-[10px] font-bold text-gray-500 tracking-widest uppercase mb-2">
        Last 30 Days Daily Reach
      </span>
      <div className="h-[46px] flex items-end gap-[2px] mb-6">
        {values.map((value, index) => (
          <div
            key={rows[index].day}
            title={`${rows[index].day}: ${value.toLocaleString()} reach`}
            className="flex-1 bg-[#1D1F38] hover:bg-[#7C3AED] transition-colors rounded-t-[2px]"
            style={{ height: `${Math.max(4, (value / maxValue) * 100)}%` }}
          />
        ))}
      </div>

      <div className="flex flex-col mt-auto">
        <div className="flex justify-between items-center text-[10px] font-bold text-gray-500 tracking-widest uppercase border-b border-gray-200 pb-2 mb-3">
          <span>Period Totals (Quarantine-Safe)</span>
          <span>Value</span>
        </div>
        <div className="flex flex-col gap-3">
          {summaryRows.map((detail) => (
            <div className="flex flex-col gap-1" key={detail.name}>
              <div className="flex justify-between items-center text-xs font-semibold text-[#1D1F38]">
                <span className="text-gray-600">{detail.name}</span>
                <span className="tnum font-bold">{compact(detail.value, 1)}</span>
              </div>
              <div className="w-full h-1 bg-gray-100 rounded-full overflow-hidden">
                <div className="h-full bg-[#1D1F38]" style={{ width: `${((detail.value ?? 0) / detailMax) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
