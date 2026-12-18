'use client';

import React, { useState } from 'react';
import { ShieldAlert, ArrowDownRight } from 'lucide-react';
import type { DashboardSummary } from '../../data/dashboardApi';
import { money } from '../../data/metrics';
import { cn } from '../../lib/utils';

const STATUS_STYLE: Record<string, { label: string; bar: string; badge: string }> = {
  completed: { label: 'Completed (Settled)', bar: 'bg-emerald-500', badge: 'bg-emerald-50 text-emerald-900 border-emerald-200' },
  overdue: { label: 'Overdue (Recoverable)', bar: 'bg-amber-500', badge: 'bg-amber-50 text-amber-900 border-amber-200' },
  canceled: { label: 'Canceled', bar: 'bg-rose-500', badge: 'bg-rose-50 text-rose-900 border-rose-200' },
  expired: { label: 'Expired (Pix/Boleto)', bar: 'bg-orange-400', badge: 'bg-orange-50 text-orange-900 border-orange-200' },
  refunded: { label: 'Refunded', bar: 'bg-violet-500', badge: 'bg-violet-50 text-violet-900 border-violet-200' },
  chargeback: { label: 'Chargeback', bar: 'bg-gray-900', badge: 'bg-gray-100 text-gray-900 border-gray-300' },
};

export function HotmartCheckoutWaterfall({ summary }: { summary: DashboardSummary }) {
  const [currency, setCurrency] = useState<'BRL' | 'USD'>('BRL');
  const rows = (summary.hotmart_statuses ?? []).filter((r) => r.currency === currency);
  const totalCount = Math.max(1, rows.reduce((s, r) => s + r.count, 0));
  const completed = rows.find((r) => r.status === 'completed');
  const nonCompleted = rows.filter((r) => r.status !== 'completed');
  const nonCompletedAmt = nonCompleted.reduce((s, r) => s + r.amount, 0);
  const overdueAmt = rows.find((r) => r.status === 'overdue')?.amount ?? 0;

  return (
    <div className="studio-card bg-white rounded-[28px] p-6 sm:p-8 shadow-sm border border-gray-100">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-700 mb-1">
            <ShieldAlert className="w-4 h-4" aria-hidden="true" />
            Checkout Funnel &amp; Leakage Intelligence
          </div>
          <h2 className="text-xl font-semibold text-gray-900 tracking-tight">
            Hotmart Status Breakdown ({currency})
          </h2>
          <p className="text-xs text-gray-500 mt-1">
            Surfaces the previously hidden non-completed checkout attempts alongside settled revenue.
          </p>
        </div>

        <div role="group" aria-label="Hotmart status currency" className="flex items-center bg-gray-100 p-0.5 rounded-full text-xs">
          {(['BRL', 'USD'] as const).map((cur) => (
            <button
              key={cur}
              type="button"
              aria-pressed={currency === cur}
              onClick={() => setCurrency(cur)}
              className={cn(
                'px-3 py-1 rounded-full font-semibold transition-colors',
                currency === cur ? 'bg-gray-900 text-white' : 'text-gray-600 hover:text-gray-900',
              )}
            >
              {cur}
            </button>
          ))}
        </div>
      </div>

      {/* Headline callouts */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
        <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/70 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">Completed Conversion</div>
          <div className="text-2xl font-bold text-emerald-950 mt-1 tnum">
            {((completed?.count ?? 0) / totalCount * 100).toFixed(1)}%
          </div>
          <div className="text-xs text-emerald-800 mt-0.5 tnum">
            {(completed?.count ?? 0).toLocaleString()} of {totalCount.toLocaleString()} orders
          </div>
        </div>
        <div className="rounded-2xl bg-amber-50/80 border border-amber-200/80 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">Overdue Recovery Target</div>
          <div className="text-2xl font-bold text-amber-950 mt-1 tnum">{money(overdueAmt, currency)}</div>
          <div className="text-xs text-amber-800 mt-0.5 tnum">
            {(rows.find((r) => r.status === 'overdue')?.count ?? 0).toLocaleString()} unpaid Boleto/Pix/installments
          </div>
        </div>
        <div className="rounded-2xl bg-gray-50 border border-gray-200 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-600">Total Non-Completed Pool</div>
          <div className="text-2xl font-bold text-gray-900 mt-1 tnum flex items-center gap-1.5">
            {money(nonCompletedAmt, currency)}
            <ArrowDownRight className="w-4 h-4 text-rose-600" aria-hidden="true" />
          </div>
          <div className="text-xs text-gray-600 mt-0.5 tnum">
            {nonCompleted.reduce((s, r) => s + r.count, 0).toLocaleString()} excluded/reversed attempts
          </div>
        </div>
      </div>

      {/* Stacked proportion bar */}
      <div className="w-full h-3.5 rounded-full overflow-hidden flex bg-gray-100 mb-5">
        {rows.map((r) => {
          const style = STATUS_STYLE[r.status] ?? { label: r.status, bar: 'bg-gray-400', badge: '' };
          return (
            <div
              key={r.status}
              title={`${style.label}: ${r.count.toLocaleString()} (${((r.count / totalCount) * 100).toFixed(2)}%)`}
              className={cn('h-full', style.bar)}
              style={{ width: `${(r.count / totalCount) * 100}%` }}
            />
          );
        })}
      </div>

      {/* Detailed status bars */}
      <div className="space-y-3">
        {rows.map((r) => {
          const style = STATUS_STYLE[r.status] ?? { label: r.status, bar: 'bg-gray-400', badge: 'bg-gray-50 text-gray-800 border-gray-200' };
          const pct = (r.count / totalCount) * 100;
          return (
            <div key={r.status} className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 text-xs">
              <div className="sm:w-44 shrink-0 flex items-center justify-between sm:justify-start gap-2">
                <span className={cn('px-2.5 py-0.5 rounded-full border font-semibold', style.badge)}>
                  {style.label}
                </span>
              </div>
              <div className="flex-1 h-2.5 bg-gray-100 rounded-full overflow-hidden">
                <div className={cn('h-full rounded-full', style.bar)} style={{ width: `${Math.max(1.5, pct)}%` }} />
              </div>
              <div className="sm:w-48 shrink-0 flex justify-between sm:justify-end gap-3 tnum">
                <span className="font-semibold text-gray-900">{r.count.toLocaleString()} ({pct.toFixed(1)}%)</span>
                <span className="text-gray-600">{money(r.amount, currency)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
