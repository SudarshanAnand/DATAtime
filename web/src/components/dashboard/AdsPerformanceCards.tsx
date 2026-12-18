'use client';

import React from 'react';
import { Layers, ShoppingBag, MousePointerClick, Database } from 'lucide-react';
import { AnalyticsData } from '../../types';
import type { DashboardSummary } from '../../data/dashboardApi';
import { useDashboardData } from '../../data/DashboardDataContext';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { compact, money, ratio, sourceRow } from '../../data/metrics';

export function AdsPerformanceCards({
  data,
  summary,
}: {
  data: AnalyticsData;
  summary: DashboardSummary | null;
}) {
  const { openLineage } = useDashboardData();
  const meta = sourceRow(summary, 'meta', 'BRL');
  const hmBrl = sourceRow(summary, 'hotmart_sales', 'BRL');
  const ig = sourceRow(summary, 'instagram');
  const linkCtr = data.impressions > 0 ? (data.clicks / data.impressions) * 100 : null;
  const cpc = ratio(data.adSpend, data.clicks);
  const cpm = data.impressions > 0 ? (data.adSpend / data.impressions) * 1000 : null;
  const mer = ratio(hmBrl?.revenue ?? null, data.adSpend || null);
  const zeroSpendPurchases = meta?.zero_spend_purchases ?? 0;
  const totalOrganicClicks = ig?.link_clicks ?? 0;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
      {/* Card 1: Platform & Macro Efficiency */}
      <div className="studio-card bg-[#121212] rounded-[28px] p-6 border border-[#242428] shadow-sm flex flex-col justify-between min-h-[230px]">
        <div className="flex justify-between items-start mb-4">
          <h2 className="text-[#E4E4E7] text-sm font-semibold tracking-wide">Attribution &amp; Efficiency</h2>
          <button
            type="button"
            onClick={() => openLineage('meta_roas')}
            title="Inspect Meta ROAS SQL lineage"
            aria-label="Inspect Meta ROAS SQL lineage"
            className="text-gray-400 hover:text-[#D4F84F] transition-colors flex items-center gap-1 text-[11px] font-medium"
          >
            <Database className="w-3.5 h-3.5" aria-hidden="true" />
            <span>X-Ray</span>
          </button>
        </div>
        <div>
          <div className="flex items-baseline gap-3 mb-2">
            <span className="text-4xl font-semibold text-[#E4E4E7] tracking-tight tnum">
              {data.adSpend > 0 ? <AnimatedNumber value={data.roas} format={(v) => `${v.toFixed(2)}x`} /> : '-'}
            </span>
            <span className="text-gray-400 text-xs font-medium">Meta attributed ROAS</span>
          </div>
          <div className="text-xs text-gray-300 mb-5 tnum">
            Macro MER (Hotmart BRL / Meta Spend):{' '}
            <strong className="text-[#D4F84F]">{mer != null ? `${mer.toFixed(2)}x` : '-'}</strong>
          </div>
          <div className="grid grid-cols-1 gap-2 text-xs text-gray-300 border-t border-white/10 pt-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#3b82f6]" /> Meta Ads (BRL)
              </span>
              <span className="text-gray-400 tnum">{(meta?.ad_rows ?? 0).toLocaleString()} ad rows</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#D4F84F]" /> Hotmart Sales
              </span>
              <span className="text-gray-400 tnum">{(hmBrl?.purchases ?? 0).toLocaleString()} BRL settled</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#BDB2FA]" /> Instagram Organic
              </span>
              <span className="text-gray-400 tnum">{compact(ig?.profile_visits, 0)} visits</span>
            </div>
          </div>
        </div>
      </div>

      {/* Card 2: Meta Conversion Funnel */}
      <div className="studio-card bg-[#121212] rounded-[28px] p-6 border border-[#242428] shadow-sm flex flex-col justify-between min-h-[230px]">
        <div className="flex justify-between items-start mb-4">
          <h2 className="text-[#E4E4E7] text-sm font-semibold tracking-wide">Campaign Purchases</h2>
          <ShoppingBag className="w-4 h-4 text-[#D4F84F]" aria-hidden="true" />
        </div>
        <div>
          <div className="flex items-baseline gap-3 mb-5">
            <span className="text-4xl font-semibold text-[#E4E4E7] tracking-tight tnum">
              {data.conversions.toLocaleString()}
            </span>
            <span className="text-gray-400 text-xs leading-tight max-w-[140px]">Meta attributed purchases</span>
          </div>
          <div className="flex flex-col gap-2.5 text-xs border-t border-white/10 pt-3">
            <div className="flex items-center justify-between text-gray-300">
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#10b981]" /> Meta Link Clicks
              </span>
              <span className="tnum font-medium">{data.clicks.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between text-gray-300">
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#BDB2FA]" /> Meta Impressions
              </span>
              <span className="tnum font-medium">{data.impressions.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between text-gray-400">
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-400" /> Zero-spend lagged purchases
              </span>
              <span className="tnum font-medium text-amber-300">{zeroSpendPurchases.toLocaleString()}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Card 3: Paid + Organic Traffic Engine */}
      <div className="studio-card bg-[#121212] rounded-[28px] p-6 border border-[#242428] shadow-sm flex flex-col justify-between min-h-[230px]">
        <div className="flex justify-between items-start mb-4">
          <h2 className="text-[#E4E4E7] text-sm font-semibold tracking-wide">Traffic &amp; Unit Cost</h2>
          <MousePointerClick className="w-4 h-4 text-[#10b981]" aria-hidden="true" />
        </div>
        <div>
          <div className="flex items-baseline gap-3 mb-2">
            <span className="text-4xl font-semibold text-[#E4E4E7] tracking-tight tnum">
              {(data.clicks + totalOrganicClicks).toLocaleString()}
            </span>
            <span className="text-gray-400 text-xs">Combined clicks</span>
          </div>
          <div className="text-xs text-gray-400 mb-5 tnum">
            {data.clicks.toLocaleString()} Meta paid · {totalOrganicClicks.toLocaleString()} Instagram organic
          </div>
          <div className="w-full space-y-2.5 border-t border-white/10 pt-3">
            <div>
              <div className="flex justify-between items-center mb-1.5 text-xs">
                <span className="text-gray-200 font-medium">Meta Link CTR</span>
                <span className="text-gray-300 tnum">{linkCtr === null ? '-' : `${linkCtr.toFixed(2)}%`}</span>
              </div>
              <div className="w-full h-1.5 bg-[#2A2A2E] rounded-full overflow-hidden">
                <div className="h-full bg-[#10b981] rounded-full" style={{ width: `${Math.min(100, (linkCtr ?? 0) * 20)}%` }} />
              </div>
            </div>
            <div className="flex justify-between text-xs text-gray-400 tnum">
              <span>CPC: <strong className="text-gray-200">{money(cpc, 'BRL')}</strong></span>
              <span>CPM: <strong className="text-gray-200">{money(cpm, 'BRL')}</strong></span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
