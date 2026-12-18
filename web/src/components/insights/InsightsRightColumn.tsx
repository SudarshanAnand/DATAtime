'use client';

import { ArrowUpRight, BarChart3, Percent, Target, TrendingUp } from 'lucide-react';
import type { DashboardSummary } from '../../data/dashboardApi';
import { compact, dailyRows, monthlyCrossSource, money, ratio, sourceRow, sum } from '../../data/metrics';
import { cn } from '../../lib/utils';

const percent = (value: number | null) => (value == null ? '-' : `${(value * 100).toFixed(2)}%`);

export function InsightsRightColumn({ summary }: { summary: DashboardSummary }) {
  const meta = sourceRow(summary, 'meta', 'BRL');
  const spend = meta?.ad_spend ?? null;
  const revenue = meta?.revenue ?? null;
  const purchases = meta?.purchases ?? null;
  const clicks = meta?.link_clicks ?? null;
  const cpa = ratio(spend, purchases);
  const roas = ratio(revenue, spend);
  const conversionRate = ratio(purchases, clicks);
  const months = monthlyCrossSource(summary, 12);
  const recentDays = dailyRows(summary, 'meta', 'BRL').slice(-12);
  const maxDailyPurchases = Math.max(1, ...recentDays.map((day) => day.purchases ?? 0));
  const maxMonthClicks = Math.max(...months.map((month) => month.clicks), 1);
  const maxMonthPurchases = Math.max(...months.map((month) => month.purchases), 1);

  return (
    <div className="xl:col-span-8 flex flex-col gap-6 w-full">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="flex flex-col gap-6">
          {/* Fixed Avg. CPA card: clean stack so currency never collides with badge */}
          <div className="studio-card bg-white rounded-[32px] p-6 shadow-sm border border-gray-100 flex-1 flex flex-col justify-between">
            <div className="flex justify-between items-center mb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center">
                  <Target className="w-5 h-5 text-gray-800" strokeWidth={2.5} aria-hidden="true" />
                </div>
                <h2 className="font-semibold text-gray-900 text-[16px]">Avg. CPA</h2>
              </div>
              <span className="text-xs font-medium text-gray-500">Meta BRL only</span>
            </div>
            <div className="flex items-baseline gap-1.5 mt-2">
              <div className="text-[2.75rem] font-semibold leading-none tracking-tight text-gray-900 tnum">
                {money(cpa, 'BRL')}
              </div>
              <span className="text-base font-medium text-gray-500">/ purchase</span>
            </div>
          </div>

          <div className="studio-card bg-white rounded-[32px] p-6 shadow-sm border border-gray-100 flex-1 flex flex-col justify-between">
            <div className="flex justify-between items-center mb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 text-gray-800" strokeWidth={2.5} aria-hidden="true" />
                </div>
                <h2 className="font-semibold text-gray-900 text-[16px]">Overall ROAS</h2>
              </div>
              <span className="text-xs font-medium text-gray-500 tnum">{money(revenue, 'BRL')}</span>
            </div>
            <div className="flex items-baseline gap-1 mt-2">
              <div className="text-[2.75rem] font-semibold leading-none tracking-tight text-gray-900 tnum">
                {roas == null ? '-' : roas.toFixed(2)}
                <span className="text-xl font-medium ml-0.5">x</span>
              </div>
              <span className="text-xs text-gray-500 ml-2">Meta attributed value / spend</span>
            </div>
          </div>
        </div>

        <div className="studio-card bg-white rounded-[32px] p-6 shadow-sm border border-gray-100 flex flex-col">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center">
                <Percent className="w-5 h-5 text-gray-800" strokeWidth={2.5} aria-hidden="true" />
              </div>
              <h2 className="font-semibold text-gray-900 text-[16px]">Conversion Rate</h2>
            </div>
            <span className="bg-[#D4F84F] text-[#1A1A1A] text-[11px] font-bold px-2.5 py-0.5 rounded-full">Meta</span>
          </div>
          <div className="mb-4">
            <div className="text-[3.5rem] font-semibold leading-none tracking-tight text-gray-900 tnum">
              {percent(conversionRate)}
            </div>
            <p className="text-xs text-gray-500 mt-1">Purchases / Meta link clicks across active range</p>
          </div>
          <div className="mt-auto h-36 flex items-end justify-between gap-1 px-1">
            {recentDays.map((day) => {
              const count = day.purchases ? Math.max(1, Math.round((day.purchases / maxDailyPurchases) * 6)) : 0;
              return (
                <div
                  key={day.day}
                  className="flex flex-col gap-1.5 justify-end h-full items-center flex-1"
                  title={`${day.day}: ${day.purchases ?? 0} Meta attributed purchases`}
                >
                  {Array.from({ length: 6 }, (_, index) => (
                    <div
                      key={index}
                      className={cn(
                        'w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full',
                        5 - index < count ? 'bg-[#7C3AED]' : 'bg-gray-100',
                      )}
                    />
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Synchronized 12-Month Traffic vs Conversions */}
      <div className="studio-card bg-[#242426] rounded-[32px] p-6 sm:p-8 shadow-sm flex flex-col w-full">
        <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#353538] flex items-center justify-center">
              <BarChart3 className="w-5 h-5 text-white" strokeWidth={2.5} aria-hidden="true" />
            </div>
            <h2 className="font-semibold text-white text-[16px]">Traffic vs. Attributed Purchases</h2>
          </div>
          <span className="px-3.5 py-1.5 bg-[#353538] rounded-full text-xs font-medium text-gray-200 tnum">
            {months.length} imported months
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-10 mb-6">
          <div className="flex gap-3">
            <div className="w-2 h-10 rounded-full bg-[#D4F84F] mt-1" />
            <div>
              <div className="text-[2.25rem] font-semibold leading-none tracking-tight text-white mb-1 tnum">
                {compact(sum(months.map((month) => month.clicks)), 1)}
              </div>
              <div className="text-xs font-medium text-gray-400">Shown months&apos; clicks</div>
            </div>
          </div>
          <div className="flex gap-3">
            <div className="w-2 h-10 rounded-full bg-[#BDB2FA] mt-1" />
            <div>
              <div className="text-[2.25rem] font-semibold leading-none tracking-tight text-white mb-1 tnum">
                {sum(months.map((month) => month.purchases)).toLocaleString()}
              </div>
              <div className="text-xs font-medium text-gray-400">Shown months&apos; purchases</div>
            </div>
          </div>
        </div>

        <div className="mt-auto pt-2 flex justify-between items-end w-full gap-1.5 sm:gap-2 overflow-x-auto pb-1">
          {months.map((month, index) => {
            const active = index === months.length - 1;
            const barStyle = (height: number, color: string) => ({
              height: `${Math.max(3, height)}%`,
              backgroundColor: color,
              opacity: active ? 1 : 0.72,
            });
            return (
              <div
                key={month.key}
                className="flex flex-col items-center gap-2.5 flex-1 min-w-[32px]"
                title={`${month.key}: ${month.clicks.toLocaleString()} clicks; ${month.purchases.toLocaleString()} purchases`}
              >
                <div className="flex items-end gap-1 h-[132px]">
                  <div className="w-2.5 sm:w-3.5 rounded-full" style={barStyle((month.clicks / maxMonthClicks) * 100, '#D4F84F')} />
                  <div className="w-2.5 sm:w-3.5 rounded-full" style={barStyle((month.purchases / maxMonthPurchases) * 100, '#BDB2FA')} />
                </div>
                <span className={cn('text-[11px] font-medium flex items-center gap-0.5', active ? 'text-white font-semibold' : 'text-gray-400')}>
                  {month.label}
                  {active && <ArrowUpRight className="w-3 h-3" aria-hidden="true" />}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
