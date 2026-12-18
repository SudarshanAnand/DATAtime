'use client';

import React, { useEffect, useId, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CalendarDays,
  Clock,
  Sliders,
  TrendingUp,
} from 'lucide-react';
import { fetchEnrichment, type EnrichmentResponse } from '../../data/dashboardApi';
import { money } from '../../data/metrics';
import { cn } from '../../lib/utils';

export function EnrichmentLabSection({ start, end }: { start?: string; end?: string }) {
  const [data, setData] = useState<EnrichmentResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedLaunchIdx, setSelectedLaunchIdx] = useState(0);
  const [recoveryRate, setRecoveryRate] = useState(18);
  const [shiftPct, setShiftPct] = useState(15);
  const [timingLiftPct, setTimingLiftPct] = useState(8);

  const recId = useId();
  const shiftId = useId();
  const liftId = useId();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchEnrichment(start, end)
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setSelectedLaunchIdx(0);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load enriched analytics.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [start, end]);

  const paretoPath = useMemo(() => {
    const pts = data?.pareto_gini.curve ?? [];
    if (pts.length < 2) return '';
    return pts
      .map((p, i) => {
        const x = 44 + (p.day_pct / 100) * 320;
        const y = 190 - (p.rev_pct / 100) * 165;
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  }, [data?.pareto_gini.curve]);

  if (loading) {
    return (
      <div className="rounded-3xl bg-white border border-gray-200 p-6 text-sm text-gray-500">
        Loading enriched revenue concentration, launch pulse, and calendar overlays...
      </div>
    );
  }

  if (error || !data?.available) {
    return (
      <div className="rounded-3xl bg-amber-50 border border-amber-200 p-5 text-xs text-amber-900">
        {error ?? 'Enriched analytics are not available yet. Run npm run data:import to populate enrichment tables.'}
      </div>
    );
  }

  const pg = data.pareto_gini;
  const activeLaunch = data.launch_pulse[Math.min(selectedLaunchIdx, Math.max(0, data.launch_pulse.length - 1))];
  const maxHourCount = activeLaunch ? Math.max(1, ...activeLaunch.hourly.map((h) => h.count)) : 1;

  const sim = data.simulator_inputs;
  const recoveredBrl = sim.overdue_pool_brl * (recoveryRate / 100);
  const shiftedSpendBrl = sim.meta_spend_brl * (shiftPct / 100);
  const timingGainBrl =
    sim.meta_spend_brl > 0
      ? (shiftedSpendBrl / sim.meta_spend_brl) * sim.meta_attributed_brl * (timingLiftPct / 100)
      : 0;
  const projectedTotalBrl = sim.settled_brl + recoveredBrl + timingGainBrl;
  const currentMer = sim.meta_spend_brl > 0 ? sim.settled_brl / sim.meta_spend_brl : 0;
  const projectedMer = sim.meta_spend_brl > 0 ? projectedTotalBrl / sim.meta_spend_brl : 0;

  const maxRiskPct = Math.max(
    1,
    ...data.monthly_risk.map((m) => m.overdue_pct + m.refund_cancel_pct + m.expired_pct),
  );
  const maxZsVal = Math.max(1, ...data.meta_zero_spend.months.map((m) => m.zero_spend_value));
  const igBp = data.ig_views_breakpoint;
  const bc = data.brazil_calendar;
  const x80 = 44 + (pg.days_for_80_pct_share / 100) * 320;
  const y80 = 190 - 0.8 * 165;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 pt-2">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-violet-700">
            Data Enrichment Suite
          </div>
          <h2 className="text-2xl font-semibold tracking-tight text-gray-900">
            Concentration, Launch Bursts, Risk &amp; Local Calendar Context
          </h2>
        </div>
        <span className="text-xs text-gray-500">
          Computed straight from imported SQLite tables (zero external paid APIs)
        </span>
      </div>

      {/* Row 1: Pareto / Gini Concentration + What-If Recovery Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 studio-card bg-white rounded-[28px] p-6 border border-gray-100 shadow-sm space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-700">
                <TrendingUp className="w-4 h-4" aria-hidden="true" />
                Pareto / Gini Concentration
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mt-0.5">
                How uneven are daily Hotmart BRL sales?
              </h3>
            </div>
            <span className="rounded-full bg-indigo-50 border border-indigo-200 px-3 py-1 font-mono text-xs font-bold text-indigo-900 tnum">
              Gini {pg.gini_index.toFixed(3)}
            </span>
          </div>

          <p className="text-xs text-gray-600 leading-relaxed">
            <strong>{pg.days_for_80_pct}</strong> of <strong>{pg.active_days}</strong> active sales days (<strong>{pg.days_for_80_pct_share}%</strong>) generate <strong>80%</strong> of settled Hotmart BRL revenue ({money(pg.total_brl, 'BRL')}).
          </p>

          <svg
            viewBox="0 0 390 220"
            className="w-full h-auto select-none"
            role="img"
            aria-label="Pareto cumulative revenue curve showing concentration across active Hotmart BRL sales days"
          >
            {[0, 0.4, 0.8, 1].map((t) => {
              const y = 190 - t * 165;
              return (
                <g key={t}>
                  <line x1={44} x2={364} y1={y} y2={y} stroke="#E5E7EB" strokeDasharray={t === 0 ? undefined : '3 3'} />
                  <text x={38} y={y + 3} textAnchor="end" className="fill-gray-500 text-[9px] font-mono tnum">
                    {Math.round(t * 100)}%
                  </text>
                </g>
              );
            })}
            {/* Uniform diagonal reference */}
            <line x1={44} y1={190} x2={364} y2={25} stroke="#CBD5E1" strokeDasharray="4 4" strokeWidth={1.5} />
            {paretoPath && (
              <>
                <path
                  d={`${paretoPath} L 364 190 L 44 190 Z`}
                  fill="#7C3AED"
                  fillOpacity={0.12}
                />
                <path d={paretoPath} fill="none" stroke="#1D1F38" strokeWidth={2.6} strokeLinecap="round" />
              </>
            )}
            {/* 80% marker */}
            <line x1={x80} x2={x80} y1={y80} y2={190} stroke="#F36A35" strokeDasharray="3 3" strokeWidth={1.5} />
            <circle cx={x80} cy={y80} r={4.5} fill="#F36A35" stroke="#FFFFFF" strokeWidth={1.8} />
            <text x={Math.min(350, x80 + 8)} y={y80 + 12} className="fill-[#C2410C] text-[9.5px] font-bold tnum">
              {pg.days_for_80_pct_share}% of days = 80% rev
            </text>
            <text x={204} y={211} textAnchor="middle" className="fill-gray-500 text-[9.5px]">
              Share of active days (sorted highest to lowest revenue)
            </text>
          </svg>
        </section>

        <section className="lg:col-span-6 studio-card bg-[#121212] text-[#E4E4E7] rounded-[28px] p-6 border border-[#242428] space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#D4F84F]">
                <Sliders className="w-4 h-4" aria-hidden="true" />
                Modelled What-If Simulator
              </div>
              <h3 className="text-lg font-semibold text-white mt-0.5">
                Overdue Recovery &amp; Timing Shift Explorer
              </h3>
            </div>
            <span className="rounded-full bg-amber-500/20 border border-amber-400/30 px-2.5 py-0.5 text-[10px] font-semibold text-amber-200">
              Not Audited Totals
            </span>
          </div>

          <div className="space-y-3.5 text-xs">
            <div>
              <div className="flex justify-between mb-1">
                <label htmlFor={recId} className="text-gray-300 font-medium">
                  Recover share of Overdue pool ({money(sim.overdue_pool_brl, 'BRL')})
                </label>
                <span className="font-mono font-bold text-[#D4F84F] tnum">{recoveryRate}%</span>
              </div>
              <input
                id={recId}
                type="range"
                min={0}
                max={45}
                step={1}
                value={recoveryRate}
                onChange={(e) => setRecoveryRate(Number(e.target.value))}
                className="w-full accent-[#D4F84F]"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <label htmlFor={shiftId} className="text-gray-300 font-medium">
                  Meta spend shifted to peak buyer windows (Mon 10:00 / Tue 19:00)
                </label>
                <span className="font-mono font-bold text-[#BDB2FA] tnum">{shiftPct}%</span>
              </div>
              <input
                id={shiftId}
                type="range"
                min={0}
                max={50}
                step={5}
                value={shiftPct}
                onChange={(e) => setShiftPct(Number(e.target.value))}
                className="w-full accent-[#BDB2FA]"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <label htmlFor={liftId} className="text-gray-300 font-medium">
                  Assumed efficiency gain on shifted spend
                </label>
                <span className="font-mono font-bold text-sky-300 tnum">+{timingLiftPct}%</span>
              </div>
              <input
                id={liftId}
                type="range"
                min={0}
                max={20}
                step={1}
                value={timingLiftPct}
                onChange={(e) => setTimingLiftPct(Number(e.target.value))}
                className="w-full accent-sky-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-white/10 text-xs tnum">
            <div className="rounded-2xl bg-white/5 border border-white/10 p-3">
              <div className="text-[10px] text-gray-400 uppercase font-semibold">Overdue Lift</div>
              <div className="text-base font-bold text-[#D4F84F] mt-0.5">{money(recoveredBrl, 'BRL')}</div>
            </div>
            <div className="rounded-2xl bg-white/5 border border-white/10 p-3">
              <div className="text-[10px] text-gray-400 uppercase font-semibold">Timing Gain</div>
              <div className="text-base font-bold text-[#BDB2FA] mt-0.5">{money(timingGainBrl, 'BRL')}</div>
            </div>
            <div className="rounded-2xl bg-emerald-500/15 border border-emerald-400/30 p-3">
              <div className="text-[10px] text-emerald-200 uppercase font-semibold">Macro MER</div>
              <div className="text-base font-bold text-white mt-0.5">
                {currentMer.toFixed(2)}x &rarr; {projectedMer.toFixed(2)}x
              </div>
            </div>
          </div>
          <p className="text-[11px] text-gray-400">
            Exploratory planning estimates only; SQLite settled totals remain untouched ({money(sim.settled_brl, 'BRL')}).
          </p>
        </section>
      </div>

      {/* Row 2: Top Launch Pulse (Intraday Minute-Precision) */}
      {activeLaunch && (
        <section className="studio-card bg-white rounded-[28px] p-6 border border-gray-100 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-orange-600">
                <Clock className="w-4 h-4" aria-hidden="true" />
                Intraday Launch Pulse (Minute Precision)
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mt-0.5">
                Hourly checkout bursts on the top 5 revenue days
              </h3>
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Select peak launch day">
              {data.launch_pulse.map((lp, idx) => (
                <button
                  key={lp.day}
                  type="button"
                  aria-pressed={selectedLaunchIdx === idx}
                  onClick={() => setSelectedLaunchIdx(idx)}
                  className={cn(
                    'px-3 py-1 rounded-full text-xs font-semibold font-mono transition-colors tnum',
                    selectedLaunchIdx === idx
                      ? 'bg-[#1D1F38] text-[#D4F84F]'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200',
                  )}
                >
                  {lp.day.slice(5)}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-orange-50/70 border border-orange-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs tnum">
            <span className="font-bold text-orange-950">
              {activeLaunch.day}: {activeLaunch.total_orders.toLocaleString()} completed orders ({money(activeLaunch.total_brl, 'BRL')})
            </span>
            <span className="text-orange-900">
              Busiest 15-min window: <strong>{activeLaunch.peak_15m_label}</strong> ({activeLaunch.peak_15m_orders} sales, {money(activeLaunch.peak_15m_brl, 'BRL')})
            </span>
          </div>

          <div className="grid grid-cols-12 sm:grid-cols-24 gap-1 items-end h-28 pt-2">
            {activeLaunch.hourly.map((h) => {
              const pct = Math.max(3, (h.count / maxHourCount) * 100);
              return (
                <div
                  key={h.hour}
                  className="flex flex-col items-center gap-1 h-full justify-end"
                  title={`${String(h.hour).padStart(2, '0')}:00: ${h.count} orders (${money(h.amount, 'BRL')})`}
                >
                  <div
                    className={cn(
                      'w-full rounded-t-md transition-all',
                      h.count === maxHourCount ? 'bg-[#F36A35]' : h.count > 0 ? 'bg-[#1D1F38]' : 'bg-gray-100',
                    )}
                    style={{ height: `${h.count === 0 ? 4 : pct}%` }}
                  />
                  <span className="text-[9px] font-mono text-gray-500 tnum">
                    {h.hour % 3 === 0 ? String(h.hour).padStart(2, '0') : ''}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Row 3: Monthly Checkout Risk Trend + Zero-Spend Meta Lagged Purchases */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 studio-card bg-white rounded-[28px] p-6 border border-gray-100 shadow-sm space-y-4">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-700">
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
              Monthly Checkout Risk Trend (BRL)
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mt-0.5">
              Overdue vs. canceled/refunded rate across all 12 months
            </h3>
          </div>
          <div className="flex flex-wrap gap-3 text-[11px] text-gray-600">
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#F36A35]" /> Overdue (recoverable)</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#EF4444]" /> Canceled / Refunded / CB</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#F59E0B]" /> Expired</span>
          </div>
          <div className="space-y-2 text-xs tnum max-h-72 overflow-y-auto pr-1">
            {data.monthly_risk.map((m) => (
              <div key={m.month} className="grid grid-cols-12 items-center gap-2">
                <span className="col-span-2 font-mono font-semibold text-gray-800">{m.month.slice(2)}</span>
                <div className="col-span-7 flex h-3 rounded-full bg-gray-100 overflow-hidden">
                  <div className="bg-[#F36A35]" style={{ width: `${(m.overdue_pct / maxRiskPct) * 100}%` }} title={`Overdue ${m.overdue_pct}%`} />
                  <div className="bg-[#EF4444]" style={{ width: `${(m.refund_cancel_pct / maxRiskPct) * 100}%` }} title={`Canceled/Refunded ${m.refund_cancel_pct}%`} />
                  <div className="bg-[#F59E0B]" style={{ width: `${(m.expired_pct / maxRiskPct) * 100}%` }} title={`Expired ${m.expired_pct}%`} />
                </div>
                <span className="col-span-3 text-right text-[11px] text-gray-600">
                  {m.overdue_pct}% | {m.refund_cancel_pct}%
                </span>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-gray-500">
            Right column shows Overdue % | Canceled+Refunded+Chargeback % out of all monthly BRL checkout attempts.
          </p>
        </section>

        <section className="lg:col-span-6 studio-card bg-white rounded-[28px] p-6 border border-gray-100 shadow-sm space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-violet-700">
                <Activity className="w-4 h-4" aria-hidden="true" />
                Zero-Spend Meta Lag Evidence
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mt-0.5">
                {data.meta_zero_spend.total_purchases.toLocaleString()} purchases on R$0 same-day spend rows
              </h3>
            </div>
            <span className="rounded-full bg-violet-50 border border-violet-200 px-3 py-1 font-mono text-xs font-bold text-violet-900 tnum">
              {money(data.meta_zero_spend.total_value, 'BRL')}
            </span>
          </div>

          <p className="text-xs text-gray-600">
            Across <strong>{data.meta_zero_spend.total_rows.toLocaleString()}</strong> Meta export rows with R$0 spend, delayed conversions still landed inside Meta attribution.
          </p>

          <div className="space-y-1.5 text-xs tnum max-h-56 overflow-y-auto pr-1">
            {data.meta_zero_spend.months
              .filter((m) => m.zero_spend_purchases > 0 || m.zero_spend_rows > 100)
              .map((m) => (
                <div key={m.month} className="grid grid-cols-12 items-center gap-2">
                  <span className="col-span-2 font-mono font-semibold text-gray-800">{m.month.slice(2)}</span>
                  <div className="col-span-5 h-2.5 rounded-full bg-gray-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#7C3AED]"
                      style={{ width: `${Math.max(m.zero_spend_value > 0 ? 4 : 0, (m.zero_spend_value / maxZsVal) * 100)}%` }}
                    />
                  </div>
                  <span className="col-span-5 text-right text-[11px] text-gray-700">
                    <strong>{m.zero_spend_purchases}</strong> sales ({money(m.zero_spend_value, 'BRL')})
                  </span>
                </div>
              ))}
          </div>

          <div className="rounded-2xl bg-sky-50 border border-sky-200 px-4 py-3 text-xs text-sky-950">
            <strong>Instagram Views Breakpoint:</strong> <strong>{igBp.zero_views_days}</strong> days report Views = 0 before <strong>{igBp.first_active_date}</strong>; <strong>{igBp.active_views_days}</strong> active days follow (peaking at {igBp.peak_views_count.toLocaleString()} on {igBp.peak_views_date}). This is a reporting start date, not organic growth from zero.
          </div>
        </section>
      </div>

      {/* Row 4: Brazil 2025 Holidays & 5th-Business-Day Payday Overlay */}
      <section className="studio-card bg-white rounded-[28px] p-6 border border-gray-100 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700">
              <CalendarDays className="w-4 h-4" aria-hidden="true" />
              Brazil 2025 Calendar Overlay
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mt-0.5">
              5th-business-day paydays vs. national holidays vs. regular days
            </h3>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center text-xs tnum">
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5">
              <div className="text-[10px] font-bold uppercase text-emerald-800">Payday avg</div>
              <div className="font-bold text-emerald-950">{money(bc.payday_avg_brl, 'BRL')}</div>
            </div>
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-1.5">
              <div className="text-[10px] font-bold uppercase text-amber-800">Holiday avg</div>
              <div className="font-bold text-amber-950">{money(bc.holiday_avg_brl, 'BRL')}</div>
            </div>
            <div className="rounded-xl bg-gray-50 border border-gray-200 px-3 py-1.5">
              <div className="text-[10px] font-bold uppercase text-gray-500">Regular avg</div>
              <div className="font-bold text-gray-900">{money(bc.normal_avg_brl, 'BRL')}</div>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-gray-200">
          <table className="w-full text-left border-collapse text-xs tnum">
            <thead className="bg-gray-50 text-[10px] font-bold uppercase tracking-wider text-gray-500 border-b border-gray-200">
              <tr>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Brazil Event</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3 text-right">Completed Orders</th>
                <th className="py-2.5 px-3 text-right">Hotmart BRL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {bc.events.map((ev) => (
                <tr key={ev.day} className="hover:bg-gray-50/70">
                  <td className="py-2 px-3 font-mono font-semibold text-gray-900 whitespace-nowrap">{ev.day}</td>
                  <td className="py-2 px-3 text-gray-800">{ev.name}</td>
                  <td className="py-2 px-3">
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase',
                        ev.kind === 'retail' ? 'bg-violet-100 text-violet-900' : 'bg-gray-100 text-gray-700',
                      )}
                    >
                      {ev.kind}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-right text-gray-700">{ev.orders.toLocaleString()}</td>
                  <td className="py-2 px-3 text-right font-semibold text-gray-900">{money(ev.hotmart_brl, 'BRL')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
