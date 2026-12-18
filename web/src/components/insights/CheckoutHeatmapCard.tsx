'use client';

import React, { useState } from 'react';
import { Clock } from 'lucide-react';
import type { DashboardSummary } from '../../data/dashboardApi';
import { money } from '../../data/metrics';
import { cn } from '../../lib/utils';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const HOURS = Array.from({ length: 24 }, (_, h) => h);

export function CheckoutHeatmapCard({ summary }: { summary: DashboardSummary }) {
  const [hovered, setHovered] = useState<{ weekday: number; hour: number; count: number; amount: number } | null>(null);
  const cells = (summary.hotmart_hourly_heatmap ?? []).filter((c) => c.currency === 'BRL');
  const map = new Map(cells.map((c) => [`${c.weekday}-${c.hour}`, c]));
  const maxCount = Math.max(1, ...cells.map((c) => c.count));

  const cellColor = (count: number) => {
    if (count === 0) return 'bg-gray-100 text-gray-400';
    const ratio = count / maxCount;
    if (ratio >= 0.75) return 'bg-[#1D1F38] text-white';
    if (ratio >= 0.5) return 'bg-[#7C3AED] text-white';
    if (ratio >= 0.25) return 'bg-[#BDB2FA] text-gray-900';
    return 'bg-[#EDE9FE] text-gray-800';
  };

  return (
    <div className="studio-card bg-white rounded-[28px] p-6 sm:p-8 shadow-sm border border-gray-100">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-violet-700 mb-1">
            <Clock className="w-4 h-4" aria-hidden="true" />
            Temporal Purchase Cadence (7 × 24 Matrix)
          </div>
          <h2 className="text-xl font-semibold text-gray-900 tracking-tight">
            Completed BRL Sales by Weekday &amp; Hour
          </h2>
          <p className="text-xs text-gray-500 mt-1">
            Extracted from Hotmart minute/second timestamps without storing customer identities.
          </p>
        </div>

        <div className="rounded-xl bg-gray-50 border border-gray-200 px-3.5 py-2 text-xs text-gray-700 tnum min-w-[210px]">
          {hovered ? (
            <>
              <span className="font-bold text-gray-900">
                {WEEKDAYS[hovered.weekday]} {String(hovered.hour).padStart(2, '0')}:00
              </span>{' '}
             : {hovered.count} sales ({money(hovered.amount, 'BRL')})
            </>
          ) : (
            <span className="text-gray-500">Hover any slot to inspect hourly volume</span>
          )}
        </div>
      </div>

      <div className="overflow-x-auto pb-2">
        <div className="min-w-[640px]">
          <div className="grid grid-cols-[44px_repeat(24,minmax(0,1fr))] gap-1 text-[10px] font-semibold text-gray-400 mb-1.5 tnum">
            <span />
            {HOURS.map((h) => (
              <span key={h} className="text-center">
                {h % 3 === 0 ? `${String(h).padStart(2, '0')}` : ''}
              </span>
            ))}
          </div>

          <div className="space-y-1">
            {WEEKDAYS.map((dayName, wd) => (
              <div key={dayName} className="grid grid-cols-[44px_repeat(24,minmax(0,1fr))] gap-1 items-center">
                <span className="text-xs font-semibold text-gray-700">{dayName}</span>
                {HOURS.map((hr) => {
                  const cell = map.get(`${wd}-${hr}`);
                  const count = cell?.count ?? 0;
                  const amount = cell?.amount ?? 0;
                  return (
                    <button
                      key={hr}
                      type="button"
                      onMouseEnter={() => setHovered({ weekday: wd, hour: hr, count, amount })}
                      onFocus={() => setHovered({ weekday: wd, hour: hr, count, amount })}
                      title={`${dayName} ${String(hr).padStart(2, '0')}:00: ${count} completed BRL sales (${money(amount, 'BRL')})`}
                      aria-label={`${dayName} ${hr}:00, ${count} sales`}
                      className={cn(
                        'h-6 rounded-[5px] text-[9px] font-semibold flex items-center justify-center transition-transform hover:scale-110 tnum',
                        cellColor(count),
                      )}
                    >
                      {count > 0 ? count : ''}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
