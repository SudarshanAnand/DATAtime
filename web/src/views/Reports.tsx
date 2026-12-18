'use client';

import React from 'react';
import { ArrowDown, FileJson, FileSpreadsheet, AlignLeft } from 'lucide-react';
import { PerformanceTimeline } from '../components/reports/PerformanceTimeline';
import { OpportunitiesChart } from '../components/reports/OpportunitiesChart';
import { GoalsPerformanceList } from '../components/reports/GoalsPerformanceList';
import { DateRangePicker } from '../components/ui/DateRangePicker';
import { useDashboardData } from '../data/DashboardDataContext';
import { briefingUrl, exportUrl, rejectionReportUrl } from '../data/dashboardApi';

export function Reports() {
  const { summary, loading, error, start, end } = useDashboardData();
  const hasMeta = Boolean(summary?.by_source.some((row) => row.source === 'meta' && row.currency === 'BRL'));

  return (
    <div className="bg-white rounded-[32px] border border-gray-100 shadow-sm text-gray-800 pb-12 overflow-hidden">
      <div className="flex flex-wrap justify-between items-center gap-4 px-6 md:px-10 py-6 border-b border-gray-100">
        <div className="flex items-center gap-3">
          <AlignLeft className="w-5 h-5 text-gray-800" strokeWidth={2.5} aria-hidden="true" />
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold text-gray-900">Audited Reports &amp; Exports</h1>
            <p className="text-xs text-gray-500">Download summary CSVs, daily trends, hygiene audits, or full JSON briefings.</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <DateRangePicker />
          <a
            href={exportUrl(start, end, 'summary')}
            className="h-10 px-3.5 rounded-xl border border-gray-200 bg-gray-50 flex items-center text-gray-800 text-xs font-semibold gap-1.5 hover:bg-gray-100"
          >
            <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
            Summary CSV
          </a>
          <a
            href={exportUrl(start, end, 'daily')}
            className="h-10 px-3.5 rounded-xl border border-gray-200 bg-gray-50 flex items-center text-gray-800 text-xs font-semibold gap-1.5 hover:bg-gray-100"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            Daily CSV
          </a>
          <a
            href={rejectionReportUrl()}
            className="h-10 px-3.5 rounded-xl border border-gray-200 bg-gray-50 flex items-center text-gray-800 text-xs font-semibold gap-1.5 hover:bg-gray-100"
          >
            Hygiene CSV
          </a>
          <a
            href={briefingUrl(start, end)}
            className="h-10 px-3.5 rounded-xl bg-gray-900 text-white flex items-center text-xs font-semibold gap-1.5 hover:bg-gray-800"
          >
            <FileJson className="w-3.5 h-3.5" aria-hidden="true" />
            Briefing JSON
          </a>
        </div>
      </div>

      <div className="mt-8 px-6 md:px-10 space-y-12">
        {loading || error || !summary?.has_data ? (
          <p className="text-sm text-gray-500">
            {loading ? 'Loading validated aggregates…' : error ?? 'No rows match the selected date range.'}
          </p>
        ) : !hasMeta ? (
          <section className="space-y-8">
            <p className="text-sm text-gray-500">No Meta BRL rows match the selected date range.</p>
            <GoalsPerformanceList />
          </section>
        ) : (
          <>
            <PerformanceTimeline />
            <hr className="border-gray-100" />
            <section className="flex flex-col xl:flex-row gap-8 pb-4">
              <OpportunitiesChart />
              <GoalsPerformanceList />
            </section>
          </>
        )}
      </div>
    </div>
  );
}
