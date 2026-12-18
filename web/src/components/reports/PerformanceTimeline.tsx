'use client';

import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, AlignLeft } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useDashboardData } from '../../data/DashboardDataContext';
import { money } from '../../data/metrics';

export const PerformanceTimeline = () => {
  const { summary } = useDashboardData();
  const allDays = (summary?.trends ?? []).filter((row) => row.source === 'meta' && row.currency === 'BRL');
  const pageSize = 6;
  const maxPage = Math.max(0, Math.ceil(allDays.length / pageSize) - 1);
  const [page, setPage] = useState(maxPage);
  const [activeSegId, setActiveSegId] = useState(0);

  useEffect(() => {
    setPage(Math.max(0, Math.ceil(allDays.length / pageSize) - 1));
    setActiveSegId(0);
  }, [allDays.length]);

  const sliceStart = page * pageSize;
  const daily = allDays.slice(sliceStart, sliceStart + pageSize);
  const activeRow = daily[activeSegId] ?? daily[0];

  const totalRevenue = daily.reduce((sum, r) => sum + Number(r.revenue ?? 0), 0);
  const totalPurchases = daily.reduce((sum, r) => sum + Number(r.purchases ?? 0), 0);
  const totalSpend = daily.reduce((sum, r) => sum + Number(r.ad_spend ?? 0), 0);

  return (
    <section>
      <div className="flex flex-col xl:flex-row xl:justify-between xl:items-end gap-6 mb-8">
        <div className="flex flex-col sm:flex-row gap-6 sm:gap-12">
          <div className="flex items-start gap-3 max-w-[220px]">
            <AlignLeft className="w-4 h-4 text-gray-400 mt-1.5 shrink-0" strokeWidth={2.5} aria-hidden="true" />
            <div>
              <h2 className="text-xl font-semibold text-gray-900 leading-snug tracking-tight">
                Performance timeline
              </h2>
              <p className="text-xs text-gray-500 mt-0.5 tnum">
                {daily[0]?.day ?? '-'} to {daily.at(-1)?.day ?? '-'} ({allDays.length} days total)
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-8">
            <div>
              <div className="text-gray-500 text-xs mb-1 font-medium">Window Meta value (BRL)</div>
              <div className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 tnum">
                {money(totalRevenue, 'BRL')}
              </div>
            </div>
            <div>
              <div className="text-gray-500 text-xs mb-1 font-medium">Window Meta purchases</div>
              <div className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 tnum">
                {totalPurchases.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-gray-500 text-xs mb-1 font-medium">Window Meta spend</div>
              <div className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 tnum">
                {money(totalSpend, 'BRL')}
              </div>
            </div>
          </div>
        </div>

        <div className="text-xs font-medium text-gray-500 tnum">
          Page {Math.min(page + 1, maxPage + 1)} of {maxPage + 1}
        </div>
      </div>

      {/* Collision-Free Timeline Track */}
      <div className="min-h-16 h-auto sm:h-16 w-full rounded-2xl sm:rounded-full border border-gray-200 bg-white shadow-sm flex items-stretch sm:items-center overflow-hidden">
        <button
          type="button"
          disabled={page <= 0}
          onClick={() => {
            setPage((p) => Math.max(0, p - 1));
            setActiveSegId(0);
          }}
          aria-label="Previous 6 days"
          className="w-10 sm:w-14 min-h-[44px] sm:h-full flex items-center justify-center border-r border-gray-100 text-gray-600 hover:bg-gray-50 disabled:opacity-30 shrink-0"
        >
          <ChevronLeft className="w-5 h-5" aria-hidden="true" />
        </button>

        <div className="flex-1 grid grid-cols-3 sm:grid-cols-6 gap-1.5 sm:gap-2 p-2 sm:py-0 sm:px-5">
          {daily.map((row, index) => {
            const isActive = index === activeSegId;
            return (
              <button
                key={String(row.day)}
                type="button"
                onClick={() => setActiveSegId(index)}
                aria-pressed={isActive}
                className={cn(
                  'min-h-[44px] sm:h-10 px-1 rounded-xl flex flex-col items-center justify-center text-[11px] font-semibold transition-all tnum whitespace-nowrap',
                  index % 2 === 0
                    ? 'bg-[#89DBEC]/40 border border-[#65C8DE] text-gray-900'
                    : 'bg-[#F9CD85]/45 border border-[#F2B95A] text-gray-900',
                  isActive && 'ring-2 ring-gray-900 bg-white shadow-sm',
                )}
              >
                <span>{String(row.day).slice(5)}</span>
                <span className="text-[10px] text-gray-600 leading-tight">{Number(row.purchases ?? 0)} sales</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={page >= maxPage}
          onClick={() => {
            setPage((p) => Math.min(maxPage, p + 1));
            setActiveSegId(0);
          }}
          aria-label="Next 6 days"
          className="w-10 sm:w-14 min-h-[44px] sm:h-full flex items-center justify-center border-l border-gray-100 text-gray-600 hover:bg-gray-50 disabled:opacity-30 shrink-0"
        >
          <ChevronRight className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Dedicated Non-Overlapping Day Telemetry Card */}
      {activeRow && (
        <div className="mt-4 rounded-2xl bg-gray-50 border border-gray-200/80 p-4 sm:p-5 grid grid-cols-2 sm:grid-cols-5 gap-4 text-xs tnum">
          <div>
            <div className="text-gray-500 font-medium">Selected Date</div>
            <div className="text-base font-bold text-gray-900 mt-0.5">{String(activeRow.day)}</div>
          </div>
          <div>
            <div className="text-gray-500 font-medium">Ad Spend</div>
            <div className="text-base font-bold text-gray-900 mt-0.5">{money(Number(activeRow.ad_spend ?? 0), 'BRL')}</div>
          </div>
          <div>
            <div className="text-gray-500 font-medium">Attributed Value</div>
            <div className="text-base font-bold text-gray-900 mt-0.5">{money(Number(activeRow.revenue ?? 0), 'BRL')}</div>
          </div>
          <div>
            <div className="text-gray-500 font-medium">Purchases</div>
            <div className="text-base font-bold text-gray-900 mt-0.5">{Number(activeRow.purchases ?? 0).toLocaleString()}</div>
          </div>
          <div>
            <div className="text-gray-500 font-medium">Link Clicks</div>
            <div className="text-base font-bold text-gray-900 mt-0.5">{Number(activeRow.link_clicks ?? 0).toLocaleString()}</div>
          </div>
        </div>
      )}
    </section>
  );
};
