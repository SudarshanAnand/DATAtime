'use client';

import React, { useMemo, useState } from 'react';
import { GitCompare, SlidersHorizontal, AlertCircle } from 'lucide-react';
import type { DashboardSummary } from '../../data/dashboardApi';
import { compact, dailyRows, monthlyCrossSource, money, sourceRow } from '../../data/metrics';
import { cn } from '../../lib/utils';

function pearsonCorrelation(xs: number[], ys: number[]): number | null {
  if (xs.length < 5 || xs.length !== ys.length) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < xs.length; i += 1) {
    const vx = xs[i] - mx;
    const vy = ys[i] - my;
    num += vx * vy;
    dx += vx * vx;
    dy += vy * vy;
  }
  const denom = Math.sqrt(dx * dy);
  return denom > 0 ? num / denom : null;
}

export function CrossSourceMacroChart({ summary }: { summary: DashboardSummary | null }) {
  const [fxRate, setFxRate] = useState(5.6);
  const [platformFeePct, setPlatformFeePct] = useState(0);
  const [lagDays, setLagDays] = useState<0 | 7 | 14>(0);

  const months = monthlyCrossSource(summary, 12);
  const maxBrl = Math.max(1, ...months.map((m) => Math.max(m.hmBrlRevenue, m.revenue, m.spend)));
  const maxClicks = Math.max(1, ...months.map((m) => m.clicks + m.igClicks));

  const meta = sourceRow(summary, 'meta', 'BRL');
  const hmBrl = sourceRow(summary, 'hotmart_sales', 'BRL');
  const hmUsd = sourceRow(summary, 'hotmart_sales', 'USD');

  // Compute daily lag correlation between Meta daily spend and Hotmart daily BRL receipts
  const lagStats = useMemo(() => {
    const metaMap = new Map(dailyRows(summary, 'meta', 'BRL').map((r) => [r.day, r.ad_spend ?? 0]));
    const hmMap = new Map(dailyRows(summary, 'hotmart_sales', 'BRL').map((r) => [r.day, r.revenue ?? 0]));
    const allDays = [...new Set([...metaMap.keys(), ...hmMap.keys()])].sort();
    if (allDays.length <= lagDays + 5) return { r: null, pairs: 0 };
    const xs: number[] = [];
    const ys: number[] = [];
    for (let i = 0; i < allDays.length - lagDays; i += 1) {
      xs.push(metaMap.get(allDays[i]) ?? 0);
      ys.push(hmMap.get(allDays[i + lagDays]) ?? 0);
    }
    return { r: pearsonCorrelation(xs, ys), pairs: xs.length };
  }, [summary, lagDays]);

  const modelledBlendedBrl =
    ((hmBrl?.revenue ?? 0) + (hmUsd?.revenue ?? 0) * fxRate) * (1 - platformFeePct / 100);
  const spend = meta?.ad_spend ?? 0;
  const modelledMer = spend > 0 ? modelledBlendedBrl / spend : null;

  return (
    <section className="mt-8 grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Left 8 cols: 12-Month Paid + Organic + Settlement Comparison */}
      <div className="xl:col-span-8 studio-card bg-white rounded-[32px] p-6 sm:p-8 shadow-sm border border-gray-100">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-violet-700 mb-1">
              <GitCompare className="w-4 h-4" aria-hidden="true" />
              Cross-Source Macro Alignment
            </div>
            <h2 className="text-xl font-semibold text-gray-900 tracking-tight">
              12-Month Spend, Attributed Value, Settled Revenue &amp; Clicks
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              Compares platform metrics side-by-side at monthly grain without fabricating person-level attribution.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 text-[11px] font-semibold text-gray-600">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#1D1F38]" /> Hotmart BRL
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#F36A35]" /> Meta Attributed
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#BDB2FA]" /> Meta Spend
            </span>
          </div>
        </div>

        <div className="table-wrapper rounded-2xl border border-gray-100">
          <table className="text-left text-xs">
            <caption className="visually-hidden">Monthly Meta Ads, Hotmart, and Instagram cross-source summary</caption>
            <thead className="bg-gray-50 text-[11px] uppercase tracking-wider text-gray-500">
              <tr>
                <th scope="col" className="px-3.5 py-2.5 font-semibold">Month</th>
                <th scope="col" className="px-3.5 py-2.5 font-semibold">Meta Spend</th>
                <th scope="col" className="px-3.5 py-2.5 font-semibold">Meta Attrib.</th>
                <th scope="col" className="px-3.5 py-2.5 font-semibold">Hotmart BRL</th>
                <th scope="col" className="px-3.5 py-2.5 font-semibold">Meta / HM Sales</th>
                <th scope="col" className="px-3.5 py-2.5 font-semibold">Paid + Organic Clicks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {months.map((m) => {
                const share = m.hmBrlSales > 0 ? (m.purchases / m.hmBrlSales) * 100 : null;
                return (
                  <tr key={m.key} className="hover:bg-gray-50/80 transition-colors">
                    <th scope="row" className="px-3.5 py-2.5 font-semibold text-gray-900 bg-white tnum whitespace-nowrap">
                      {m.key}
                    </th>
                    <td className="px-3.5 py-2.5 tnum text-gray-700">{money(m.spend, 'BRL')}</td>
                    <td className="px-3.5 py-2.5 tnum text-gray-700">
                      {money(m.revenue, 'BRL')}
                      {m.spend > 0 && m.purchases === 0 && (
                        <span className="ml-1.5 inline-block px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-semibold">
                          0 conv
                        </span>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 tnum font-semibold text-gray-900">
                      <div>{money(m.hmBrlRevenue, 'BRL')}</div>
                      <div className="w-24 h-1.5 bg-gray-100 rounded-full overflow-hidden mt-1">
                        <div
                          className="h-full bg-[#1D1F38] rounded-full"
                          style={{ width: `${(m.hmBrlRevenue / maxBrl) * 100}%` }}
                        />
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 tnum text-gray-700">
                      {m.purchases.toLocaleString()} / {m.hmBrlSales.toLocaleString()}
                      {share !== null && <span className="text-gray-400 ml-1">({share.toFixed(0)}%)</span>}
                    </td>
                    <td className="px-3.5 py-2.5 tnum">
                      <div className="flex items-center gap-2">
                        <span className="text-gray-800 font-medium">{compact(m.clicks + m.igClicks, 1)}</span>
                        <div className="w-20 h-1.5 bg-gray-100 rounded-full overflow-hidden flex">
                          <div
                            className="h-full bg-[#D4F84F]"
                            style={{ width: `${(m.clicks / maxClicks) * 100}%` }}
                            title={`Meta Paid: ${m.clicks.toLocaleString()}`}
                          />
                          <div
                            className="h-full bg-[#7C3AED]"
                            style={{ width: `${(m.igClicks / maxClicks) * 100}%` }}
                            title={`Instagram Organic: ${m.igClicks.toLocaleString()}`}
                          />
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Right 4 cols: Interactive Attribution Reality & FX Sandbox */}
      <div className="xl:col-span-4 studio-card bg-[#121212] text-[#E4E4E7] rounded-[32px] p-6 sm:p-7 shadow-sm border border-[#242428] flex flex-col">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#D4F84F]">
            <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
            Modelled Sandbox
          </div>
          <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 text-[10px] font-semibold">
            Not Audited Totals
          </span>
        </div>

        <h2 className="text-lg font-semibold text-white mb-1">Attribution &amp; FX Reality Explorer</h2>
        <p className="text-xs text-gray-400 mb-5 leading-relaxed">
          Simulate USD→BRL normalization, platform fee deductions, and spend-to-settlement lag correlation without mutating audited SQLite metrics.
        </p>

        <div className="space-y-4 mb-6">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="sandbox-fx" className="text-gray-300 font-medium">Assumed USD → BRL rate</label>
              <span className="text-[#D4F84F] font-bold tnum">R$ {fxRate.toFixed(2)}</span>
            </div>
            <input
              id="sandbox-fx"
              type="range"
              min="4.5"
              max="6.5"
              step="0.05"
              value={fxRate}
              onChange={(e) => setFxRate(Number(e.target.value))}
              className="w-full accent-[#D4F84F]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="sandbox-fee" className="text-gray-300 font-medium">Extra deduction / tax simulation</label>
              <span className="text-[#BDB2FA] font-bold tnum">{platformFeePct}%</span>
            </div>
            <input
              id="sandbox-fee"
              type="range"
              min="0"
              max="20"
              step="1"
              value={platformFeePct}
              onChange={(e) => setPlatformFeePct(Number(e.target.value))}
              className="w-full accent-[#BDB2FA]"
            />
          </div>

          <div>
            <span className="block text-xs text-gray-300 font-medium mb-1.5">Spend → Settlement Lag Window</span>
            <div role="group" aria-label="Attribution lag days" className="grid grid-cols-3 gap-1.5">
              {([0, 7, 14] as const).map((lag) => (
                <button
                  key={lag}
                  type="button"
                  aria-pressed={lagDays === lag}
                  onClick={() => setLagDays(lag)}
                  className={cn(
                    'py-1.5 rounded-xl text-xs font-semibold transition-colors tnum',
                    lagDays === lag ? 'bg-white text-gray-900' : 'bg-white/10 text-gray-300 hover:bg-white/20',
                  )}
                >
                  +{lag} days
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-auto rounded-2xl bg-white/5 border border-white/10 p-4 space-y-2.5 text-xs">
          <div className="flex justify-between items-baseline gap-3">
            <span className="text-gray-400">Simulated Net Blended BRL</span>
            <span className="text-lg font-bold text-white tnum whitespace-nowrap">{money(modelledBlendedBrl, 'BRL')}</span>
          </div>
          <div className="flex justify-between items-baseline">
            <span className="text-gray-400">Simulated Macro MER</span>
            <span className="text-sm font-bold text-[#D4F84F] tnum">
              {modelledMer != null ? `${modelledMer.toFixed(2)}x` : '-'}
            </span>
          </div>
          <div className="flex justify-between items-baseline">
            <span className="text-gray-400">Daily Lag Correlation (r, +{lagDays}d)</span>
            <span className="text-sm font-bold text-[#BDB2FA] tnum">
              {lagStats.r != null ? `${lagStats.r.toFixed(3)} (${lagStats.pairs}d)` : 'Insufficient days'}
            </span>
          </div>
          <div className="pt-2 border-t border-white/10 flex items-start gap-2 text-[11px] text-gray-400">
            <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>Modelled values are exploratory only; audited totals keep BRL and USD separated.</span>
          </div>
        </div>
      </div>
    </section>
  );
}
