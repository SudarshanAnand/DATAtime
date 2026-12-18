'use client';

import React from 'react';
import { Sparkles, CreditCard, PackagePlus, Globe2, AlertTriangle } from 'lucide-react';
import type { GeographyResponse } from '../../data/dashboardApi';
import { money } from '../../data/metrics';
import { cn } from '../../lib/utils';

function fmtLatency(minutes: number): string {
  if (minutes < 1) return `${(minutes * 60).toFixed(0)}s`;
  if (minutes < 90) return `${minutes.toFixed(1)} min`;
  if (minutes < 2880) return `${(minutes / 60).toFixed(1)} hr`;
  return `${(minutes / 1440).toFixed(1)} days`;
}

export function GeographyInsightsCards({ data }: { data: GeographyResponse }) {
  const aff = data.affinity;
  const friction = (data.payment_friction ?? []).filter((p) => p.total >= 10);
  const bundles = data.bundles ?? [];
  const fx = data.fx_international ?? [];
  const maxBundle = Math.max(1, ...bundles.map((b) => b.co_purchase_days));

  return (
    <div className="space-y-6">
      {/* 1. Product x State Affinity Matrix + Chi-Square Lift */}
      {aff && aff.states.length > 0 && (
        <section className="studio-card bg-white rounded-[28px] border border-gray-100 shadow-sm p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-violet-700">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Local AI Regional Targeting Hypotheses
              </div>
              <h2 className="text-xl font-semibold text-gray-900 tracking-tight mt-0.5">
                Product x State Affinity Matrix (Lift vs. National Share)
              </h2>
            </div>
            <span className="rounded-full bg-violet-50 border border-violet-200 px-3 py-1 font-mono text-xs font-bold text-violet-950 tnum">
              chi2 = {aff.chi_square.toFixed(1)} (df={aff.df}, {aff.p_value < 0.001 ? 'p < 0.001' : `p = ${aff.p_value.toFixed(4)}`})
            </span>
          </div>

          <div className="rounded-2xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-950 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{aff.caveat}</span>
          </div>

          {/* Top hypotheses chips */}
          <div className="flex flex-wrap gap-2">
            {aff.top_hypotheses.map((h) => (
              <div
                key={`${h.state}-${h.product}`}
                className="rounded-2xl bg-[#121212] text-[#E4E4E7] px-3.5 py-2 text-xs flex items-center gap-2"
              >
                <span className="rounded-md bg-[#D4F84F] text-gray-900 font-bold px-1.5 py-0.5 text-[10px] tnum">
                  {h.state}
                </span>
                <span>
                  {h.product_label}: <strong className="text-[#D4F84F] tnum">{h.lift.toFixed(2)}x</strong> lift
                  <span className="text-gray-400"> ({h.share_pct}% vs {h.baseline_pct}%, n={h.count})</span>
                </span>
              </div>
            ))}
          </div>

          {/* Heatmap Table */}
          <div className="overflow-x-auto rounded-2xl border border-gray-200">
            <table className="w-full text-left border-collapse text-xs tnum">
              <thead className="bg-gray-50 border-b border-gray-200 text-[10px] font-bold uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-3 py-2.5">State</th>
                  {aff.products.map((p) => (
                    <th key={p.code} className="px-3 py-2.5 text-center whitespace-nowrap">
                      {p.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {aff.states.map((st) => (
                  <tr key={st} className="hover:bg-gray-50/70">
                    <th scope="row" className="px-3 py-2.5 font-bold text-gray-900 bg-white">
                      {st}
                    </th>
                    {aff.products.map((p) => {
                      const cell = aff.cells.find((c) => c.state === st && c.product === p.code);
                      if (!cell) return <td key={p.code} className="px-3 py-2.5 text-center text-gray-400">-</td>;
                      const strongUp = cell.lift >= 1.2;
                      const mildUp = cell.lift >= 1.08 && cell.lift < 1.2;
                      const down = cell.lift <= 0.85;
                      return (
                        <td
                          key={p.code}
                          className={cn(
                            'px-3 py-2.5 text-center border-l border-gray-100',
                            strongUp
                              ? 'bg-emerald-100 text-emerald-950 font-bold'
                              : mildUp
                                ? 'bg-emerald-50 text-emerald-900'
                                : down
                                  ? 'bg-rose-50 text-rose-900'
                                  : 'bg-white text-gray-700',
                          )}
                        >
                          <div>{cell.lift.toFixed(2)}x</div>
                          <div className="text-[10px] font-normal opacity-80">
                            {cell.share_pct}% (n={cell.count})
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 2. Payment Friction + Confirmation Latency & Same-Day Bundles */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 studio-card bg-white rounded-[28px] border border-gray-100 shadow-sm p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-700">
                <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                Payment Friction &amp; Confirmation Latency
              </div>
              <h2 className="text-lg font-semibold text-gray-900 mt-0.5">
                Where do BRL checkouts stall or get canceled?
              </h2>
            </div>
          </div>

          <div className="space-y-3.5">
            {friction.map((p) => {
              const compW = (p.completed / Math.max(1, p.total)) * 100;
              const ovW = (p.overdue / Math.max(1, p.total)) * 100;
              const canW = (p.canceled / Math.max(1, p.total)) * 100;
              const expW = (p.expired / Math.max(1, p.total)) * 100;
              const refW = (p.refunded / Math.max(1, p.total)) * 100;
              return (
                <div key={p.payment_type} className="space-y-1.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-gray-900">
                      {p.payment_type}{' '}
                      <span className="font-normal text-gray-500 tnum">({p.total.toLocaleString()} attempts)</span>
                    </span>
                    <span className="font-mono text-[11px] text-gray-600 tnum">
                      Median confirm: <strong>{fmtLatency(p.median_confirm_min)}</strong>
                    </span>
                  </div>
                  <div className="h-3.5 w-full rounded-full overflow-hidden bg-gray-100 flex">
                    <div style={{ width: `${compW}%` }} className="bg-emerald-500" title={`Completed: ${p.completed}`} />
                    <div style={{ width: `${ovW}%` }} className="bg-amber-400" title={`Overdue: ${p.overdue}`} />
                    <div style={{ width: `${canW}%` }} className="bg-orange-500" title={`Canceled: ${p.canceled}`} />
                    <div style={{ width: `${expW}%` }} className="bg-slate-400" title={`Expired: ${p.expired}`} />
                    <div style={{ width: `${refW}%` }} className="bg-rose-500" title={`Refunded: ${p.refunded}`} />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-gray-600 tnum">
                    <span className="text-emerald-800 font-medium">{p.completion_pct}% settled</span>
                    {p.overdue > 0 && (
                      <span className="text-amber-800 font-medium">
                        {p.overdue_pct}% overdue ({money(p.overdue_brl, 'BRL')})
                      </span>
                    )}
                    {p.canceled > 0 && <span className="text-orange-800">{p.canceled_pct}% canceled</span>}
                    {p.expired > 0 && <span className="text-slate-700">{p.expired_pct}% expired</span>}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-3 pt-1 text-[10px] text-gray-500">
            <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" />Completed</span>
            <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400" />Overdue</span>
            <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-orange-500" />Canceled</span>
            <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-slate-400" />Expired</span>
            <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-500" />Refunded</span>
          </div>
        </section>

        <section className="lg:col-span-5 studio-card bg-white rounded-[28px] border border-gray-100 shadow-sm p-5 sm:p-6 space-y-4">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-700">
              <PackagePlus className="w-3.5 h-3.5" aria-hidden="true" />
              Same-Day Order-Bump Pairs
            </div>
            <h2 className="text-lg font-semibold text-gray-900 mt-0.5">
              Top Co-Purchased Products
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Computed in memory from anonymized buyer-days before dropping buyer tokens ({data.geo_audit?.same_day_multi_product_events ?? 0} multi-product days).
            </p>
          </div>

          <div className="space-y-2.5">
            {bundles.slice(0, 7).map((b) => (
              <div key={`${b.product_a}-${b.product_b}`} className="space-y-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-gray-800 truncate">
                    {b.label_a} + {b.label_b}
                  </span>
                  <span className="font-mono font-bold text-indigo-900 shrink-0 tnum">
                    {b.co_purchase_days.toLocaleString()}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-indigo-50 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-indigo-600"
                    style={{ width: `${(b.co_purchase_days / maxBundle) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* 3. International FX Sandbox Table (Strictly separated from BRL) */}
      {fx.length > 0 && (
        <section className="studio-card bg-white rounded-[28px] border border-gray-100 shadow-sm p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-700">
                <Globe2 className="w-3.5 h-3.5" aria-hidden="true" />
                International Purchase Currencies (Isolated from BRL Totals)
              </div>
              <h2 className="text-lg font-semibold text-gray-900 mt-0.5">
                Multi-Currency Checkout to USD Settlement Breakdown
              </h2>
            </div>
            <span className="text-[11px] text-gray-500">
              Never summed directly with BRL settlements
            </span>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-gray-200">
            <table className="w-full text-left border-collapse text-xs tnum">
              <thead className="bg-gray-50 border-b border-gray-200 text-[10px] font-bold uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-3 py-2.5">Purchase Currency</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Rows</th>
                  <th className="px-3 py-2.5 text-right">Producer (USD)</th>
                  <th className="px-3 py-2.5 text-right">Conv. Producer (BRL)</th>
                  <th className="px-3 py-2.5 text-right">Coprod Est. (BRL)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {fx.slice(0, 12).map((row, idx) => (
                  <tr key={`${row.purchase_currency}-${row.status}-${idx}`} className="hover:bg-gray-50/70">
                    <td className="px-3 py-2 font-semibold text-gray-900">{row.purchase_currency}</td>
                    <td className="px-3 py-2 capitalize text-gray-600">{row.status}</td>
                    <td className="px-3 py-2 text-right text-gray-700">{row.count}</td>
                    <td className="px-3 py-2 text-right font-medium text-blue-900">{money(row.producer_settlement_sum, 'USD')}</td>
                    <td className="px-3 py-2 text-right text-gray-700">{money(row.converted_producer_brl_sum, 'BRL')}</td>
                    <td className="px-3 py-2 text-right text-amber-800">{money(row.coproducer_est_brl_sum, 'BRL')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
