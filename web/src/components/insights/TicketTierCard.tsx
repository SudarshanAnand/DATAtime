'use client';

import React from 'react';
import { Tag } from 'lucide-react';
import type { DashboardSummary } from '../../data/dashboardApi';
import { money } from '../../data/metrics';

export function TicketTierCard({ summary }: { summary: DashboardSummary }) {
  const tiers = (summary.hotmart_ticket_tiers ?? []).filter((t) => t.currency === 'BRL');
  const totalTx = Math.max(1, tiers.reduce((s, t) => s + t.count, 0));
  const totalRev = Math.max(1, tiers.reduce((s, t) => s + t.amount, 0));

  return (
    <div className="studio-card bg-[#121212] text-[#E4E4E7] rounded-[28px] p-6 sm:p-8 shadow-sm border border-[#242428] flex flex-col">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#D4F84F] mb-1">
        <Tag className="w-4 h-4" aria-hidden="true" />
        Price-Band Pareto Distribution
      </div>
      <h2 className="text-xl font-semibold text-white tracking-tight">BRL Ticket Tiers: Volume vs. Revenue</h2>
      <p className="text-xs text-gray-400 mt-1 mb-6">
        Grouped from producer net receipts without exposing product titles or buyer details.
      </p>

      <div className="space-y-4 my-auto">
        {tiers.map((tier) => {
          const volPct = (tier.count / totalTx) * 100;
          const revPct = (tier.amount / totalRev) * 100;
          return (
            <div key={tier.tier_code} className="rounded-2xl bg-white/5 border border-white/10 p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-white">{tier.tier_label}</span>
                <span className="text-[#D4F84F] font-bold tnum">{money(tier.amount, 'BRL')}</span>
              </div>
              <div className="space-y-1.5 text-[11px] tnum">
                <div className="flex items-center gap-2">
                  <span className="w-16 text-gray-400">Volume</span>
                  <div className="flex-1 h-2 bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-[#BDB2FA] rounded-full" style={{ width: `${Math.max(2, volPct)}%` }} />
                  </div>
                  <span className="w-24 text-right text-gray-300">
                    {tier.count.toLocaleString()} ({volPct.toFixed(1)}%)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-16 text-gray-400">Revenue</span>
                  <div className="flex-1 h-2 bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-[#D4F84F] rounded-full" style={{ width: `${Math.max(2, revPct)}%` }} />
                  </div>
                  <span className="w-24 text-right text-gray-200 font-semibold">{revPct.toFixed(1)}% share</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
