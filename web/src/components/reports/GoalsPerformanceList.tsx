'use client';

import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useDashboardData } from '../../data/DashboardDataContext';
import { compact, money } from '../../data/metrics';

export const GoalsPerformanceList = () => {
  const { summary } = useDashboardData();
  const sources = summary?.by_source ?? [];

  return (
    <div className="xl:w-[340px] shrink-0 xl:pl-6 mt-6 xl:mt-0">
      <div className="text-gray-500 text-xs mb-1 font-medium uppercase tracking-wider">Audited Source Ledger</div>
      <h3 className="text-lg font-semibold tracking-tight text-gray-900 mb-5">Source Performance</h3>

      <div className="space-y-3">
        {sources.map((row) => {
          const isIg = row.source === 'instagram';
          return (
            <div
              key={`${row.source}-${row.currency ?? 'organic'}`}
              className="p-4 rounded-2xl border border-gray-200 flex items-center justify-between gap-3 bg-white shadow-sm"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-gray-900 capitalize">
                    {row.source.replace('_', ' ')}
                  </div>
                  <div className="text-[11px] text-gray-500">
                    {row.currency ?? 'Organic metrics (no currency)'}
                  </div>
                </div>
              </div>
              <div className="text-right tnum">
                {isIg ? (
                  <>
                    <div className="text-sm font-bold text-gray-900">{compact(row.profile_visits, 0)} visits</div>
                    <div className="text-[11px] text-gray-500">{compact(row.link_clicks, 0)} clicks</div>
                  </>
                ) : (
                  <>
                    <div className="text-sm font-bold text-gray-900">
                      {money(row.revenue, row.currency ?? 'BRL')}
                    </div>
                    <div className="text-[11px] text-gray-500">
                      {(row.purchases ?? 0).toLocaleString()} {row.source === 'meta' ? 'attrib.' : 'completed'}
                    </div>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
