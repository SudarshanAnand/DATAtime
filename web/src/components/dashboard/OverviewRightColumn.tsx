'use client';

import React, { useState } from 'react';
import { Activity, BarChart2, Eye, Percent, ArrowUpRight } from 'lucide-react';
import { AnalyticsData } from '../../types';
import { cn } from '../../lib/utils';
import type { DashboardSummary } from '../../data/dashboardApi';
import { compact, compactMoney, dailyRows, monthlyCrossSource, money } from '../../data/metrics';

export function OverviewRightColumn({ data, summary }: { data: AnalyticsData; summary: DashboardSummary | null }) {
  const [chartMode, setChartMode] = useState<'traffic' | 'revenue'>('traffic');
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);

  // Full imported month window (up to 12 months) so headline totals match the visible bars 1:1
  const months = monthlyCrossSource(summary, 12);
  const totalShownClicks = months.reduce((s, m) => s + m.clicks, 0);
  const totalShownPurchases = months.reduce((s, m) => s + m.purchases, 0);
  const totalShownSpend = months.reduce((s, m) => s + m.spend, 0);
  const totalShownHmBrl = months.reduce((s, m) => s + m.hmBrlRevenue, 0);

  const maxClicks = Math.max(1, ...months.map((month) => month.clicks));
  const maxPurchases = Math.max(1, ...months.map((month) => month.purchases));
  const maxSpend = Math.max(1, ...months.map((month) => month.spend));
  const maxHmBrl = Math.max(1, ...months.map((month) => month.hmBrlRevenue));

  const recentDays = dailyRows(summary, 'meta', 'BRL').slice(-14);
  const maxDailyPurchases = Math.max(1, ...recentDays.map((day) => day.purchases ?? 0));
  const activeHover = months.find((m) => m.key === hoveredMonth) ?? months.at(-1);

  return (
    <div className="xl:col-span-8 flex flex-col gap-6">
      {/* Top Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="flex flex-col gap-6">
          <div className="studio-card bg-[#BDB2FA] rounded-[32px] p-6 shadow-sm flex-1 flex flex-col justify-between">
            <div className="flex justify-between items-center mb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-white/30 flex items-center justify-center">
                  <Eye className="w-5 h-5 text-gray-900" strokeWidth={2.5} aria-hidden="true" />
                </div>
                <h2 className="font-semibold text-gray-900 text-[16px]">Impressions</h2>
              </div>
              <span className="text-xs font-semibold text-gray-800 bg-white/40 px-2.5 py-0.5 rounded-full">Meta BRL</span>
            </div>
            <div className="flex justify-between items-end mt-3">
              <div className="text-[3.1rem] font-semibold leading-none tracking-tight text-gray-900 tnum">
                {compact(data.impressions)}
              </div>
              <div className="text-right text-xs text-gray-800 leading-tight">
                <div className="font-semibold">Views</div>
                <div>Selected range</div>
              </div>
            </div>
          </div>

          <div className="studio-card bg-[#D4F84F] rounded-[32px] p-6 shadow-sm flex-1 flex flex-col justify-between">
            <div className="flex justify-between items-center mb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-white/45 flex items-center justify-center">
                  <Activity className="w-5 h-5 text-gray-900" strokeWidth={2.5} aria-hidden="true" />
                </div>
                <h2 className="font-semibold text-gray-900 text-[16px]">Total Clicks</h2>
              </div>
              <span className="text-xs font-semibold text-gray-800 bg-white/50 px-2.5 py-0.5 rounded-full">Meta Link</span>
            </div>
            <div className="flex justify-between items-end mt-3">
              <div className="text-[3.1rem] font-semibold leading-none tracking-tight text-gray-900 tnum">
                {compact(data.clicks)}
              </div>
              <div className="text-right text-xs text-gray-800 leading-tight">
                <div className="font-semibold">Paid traffic</div>
                <div>Selected range</div>
              </div>
            </div>
          </div>
        </div>

        {/* Conversion Rate + Daily Dot Matrix */}
        <div className="studio-card bg-white rounded-[32px] p-6 shadow-sm border border-gray-100 flex flex-col">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center">
                <Percent className="w-5 h-5 text-gray-800" strokeWidth={2.5} aria-hidden="true" />
              </div>
              <h2 className="font-semibold text-gray-900 text-[16px]">Conversion Rate</h2>
            </div>
            <span className="bg-[#D4F84F] text-[#1A1A1A] text-[11px] font-bold px-2.5 py-0.5 rounded-full">
              Meta
            </span>
          </div>

          <div className="mb-4">
            <div className="text-[3.5rem] font-semibold leading-none tracking-tight text-gray-900 tnum">
              {data.clicks > 0 ? ((data.conversions / data.clicks) * 100).toFixed(2) : '-'}
              <span className="text-[1.75rem] font-medium">{data.clicks > 0 ? '%' : ''}</span>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Last {recentDays.length} active days of Meta attributed purchases
            </p>
          </div>

          <div className="mt-auto h-36 flex items-end justify-between gap-1 px-1">
            {recentDays.map((day) => {
              const count = day.purchases
                ? Math.max(1, Math.min(6, Math.round((day.purchases / maxDailyPurchases) * 6)))
                : 0;
              return (
                <div
                  key={day.day}
                  title={`${day.day}: ${day.purchases ?? 0} purchases / ${day.link_clicks ?? 0} clicks`}
                  className="flex flex-col gap-1.5 justify-end h-full items-center flex-1"
                >
                  {Array.from({ length: 6 }, (_, j) => (
                    <div
                      key={j}
                      className={cn(
                        'w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full transition-colors',
                        5 - j < count ? 'bg-[#7C3AED]' : 'bg-gray-100',
                      )}
                    />
                  ))}
                </div>
              );
            })}
          </div>
          <div className="flex justify-between text-[10px] font-medium text-gray-400 mt-2 tnum">
            <span>{recentDays[0]?.day.slice(5) ?? '-'}</span>
            <span>{recentDays.at(-1)?.day.slice(5) ?? '-'}</span>
          </div>
        </div>
      </div>

      {/* Bottom Row - Full-Period Synchronized Monthly Bars */}
      <div className="studio-card bg-[#242426] rounded-[32px] p-6 sm:p-8 shadow-sm flex flex-col w-full">
        <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#353538] flex items-center justify-center">
              <BarChart2 className="w-5 h-5 text-white" strokeWidth={2.5} aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-semibold text-white text-[16px]">
                {chartMode === 'traffic' ? 'Monthly Clicks vs. Meta Purchases' : 'Monthly Meta Spend vs. Hotmart BRL'}
              </h2>
              <p className="text-xs text-gray-400">
                All {months.length} imported months in range; bars reconcile 1:1 with headline totals.
              </p>
            </div>
          </div>

          <div role="group" aria-label="Chart metric mode" className="flex items-center bg-[#353538] p-1 rounded-full">
            <button
              type="button"
              aria-pressed={chartMode === 'traffic'}
              onClick={() => setChartMode('traffic')}
              className={cn(
                'px-3 py-1 rounded-full text-xs font-semibold transition-colors',
                chartMode === 'traffic' ? 'bg-[#D4F84F] text-gray-900' : 'text-gray-300 hover:text-white',
              )}
            >
              Clicks / Purchases
            </button>
            <button
              type="button"
              aria-pressed={chartMode === 'revenue'}
              onClick={() => setChartMode('revenue')}
              className={cn(
                'px-3 py-1 rounded-full text-xs font-semibold transition-colors',
                chartMode === 'revenue' ? 'bg-[#BDB2FA] text-gray-900' : 'text-gray-300 hover:text-white',
              )}
            >
              Spend / Hotmart BRL
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-6 mb-6">
          <div className="flex flex-wrap items-center gap-8">
            <div className="flex gap-3">
              <div className="w-2 h-10 rounded-full bg-[#D4F84F] mt-1" />
              <div>
                <div className="text-[2.25rem] font-semibold leading-none tracking-tight text-white mb-1 tnum">
                  {chartMode === 'traffic' ? compact(totalShownClicks) : compactMoney(totalShownSpend, 'BRL')}
                </div>
                <div className="text-xs font-medium text-gray-400">
                  {chartMode === 'traffic' ? 'Meta Link Clicks' : 'Meta Ad Spend (BRL)'}
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              <div className="w-2 h-10 rounded-full bg-[#BDB2FA] mt-1" />
              <div>
                <div className="text-[2.25rem] font-semibold leading-none tracking-tight text-white mb-1 tnum">
                  {chartMode === 'traffic'
                    ? totalShownPurchases.toLocaleString()
                    : compactMoney(totalShownHmBrl, 'BRL')}
                </div>
                <div className="text-xs font-medium text-gray-400">
                  {chartMode === 'traffic' ? 'Meta Attributed Purchases' : 'Hotmart Settled BRL'}
                </div>
              </div>
            </div>
          </div>

          {activeHover && (
            <div className="rounded-2xl bg-[#18181B] border border-white/10 px-4 py-2.5 text-xs text-gray-200 tnum">
              <div className="font-semibold text-white mb-0.5">{activeHover.key}</div>
              {chartMode === 'traffic' ? (
                <div>
                  Clicks: <strong>{activeHover.clicks.toLocaleString()}</strong> · Purchases:{' '}
                  <strong className="text-[#BDB2FA]">{activeHover.purchases.toLocaleString()}</strong>
                </div>
              ) : (
                <div>
                  Meta Spend: <strong>{money(activeHover.spend, 'BRL')}</strong> · Hotmart:{' '}
                  <strong className="text-[#BDB2FA]">{money(activeHover.hmBrlRevenue, 'BRL')}</strong>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="mt-auto pt-2 flex justify-between items-end w-full gap-1.5 sm:gap-2 overflow-x-auto pb-1">
          {months.map((month, index) => {
            const isSelected = activeHover?.key === month.key;
            const leftVal = chartMode === 'traffic' ? (month.clicks / maxClicks) * 100 : (month.spend / maxSpend) * 100;
            const rightVal =
              chartMode === 'traffic'
                ? (month.purchases / maxPurchases) * 100
                : (month.hmBrlRevenue / maxHmBrl) * 100;

            return (
              <button
                key={month.key}
                type="button"
                onMouseEnter={() => setHoveredMonth(month.key)}
                onFocus={() => setHoveredMonth(month.key)}
                title={`${month.key}: ${month.clicks.toLocaleString()} clicks · ${month.purchases.toLocaleString()} Meta purchases · ${money(month.hmBrlRevenue, 'BRL')} Hotmart`}
                className="flex flex-col items-center gap-2.5 flex-1 min-w-[34px] group focus:outline-none"
              >
                <div className="flex items-end gap-1 h-[136px]">
                  <div
                    className="w-2.5 sm:w-3.5 rounded-full transition-opacity"
                    style={{
                      height: `${Math.max(3, leftVal)}%`,
                      backgroundColor: isSelected || index === months.length - 1 ? '#D4F84F' : '#84CC16',
                      opacity: isSelected ? 1 : 0.72,
                    }}
                  />
                  <div
                    className="w-2.5 sm:w-3.5 rounded-full transition-opacity"
                    style={{
                      height: `${Math.max(3, rightVal)}%`,
                      backgroundColor: isSelected || index === months.length - 1 ? '#BDB2FA' : '#7C3AED',
                      opacity: isSelected ? 1 : 0.72,
                    }}
                  />
                </div>
                <span
                  className={cn(
                    'text-[11px] font-medium flex items-center gap-0.5 tnum',
                    isSelected ? 'text-white font-semibold' : 'text-gray-400',
                  )}
                >
                  {month.label}
                  {month.purchases === 0 && month.spend > 0 && chartMode === 'traffic' && (
                    <span className="text-amber-400" title="Zero Meta purchases recorded">*</span>
                  )}
                  {index === months.length - 1 && <ArrowUpRight className="w-3 h-3" aria-hidden="true" />}
                </span>
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-[11px] text-gray-400">
          Left/right series scale independently to reveal seasonal cadence (* marks zero-conversion spend months like May). Hover or focus a month for exact totals.
        </p>
      </div>
    </div>
  );
}
