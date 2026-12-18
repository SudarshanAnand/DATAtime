'use client';

import React from 'react';
import { ShieldAlert, Sparkles } from 'lucide-react';
import type { MlInsightsResponse } from '../../data/dashboardApi';
import { MlModelCard, formatBrl } from './MlModelCard';

export function AnomalyAndRecoveryPanel({
  anomaliesData,
  recoveryData,
}: {
  anomaliesData: MlInsightsResponse['mad_anomalies'];
  recoveryData: MlInsightsResponse['recovery_scoring'];
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* MAD Anomaly Detector */}
      <section className="studio-card bg-white rounded-3xl border border-gray-200 p-5 sm:p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-600" aria-hidden="true" />
              <h3 className="text-base font-bold text-gray-900 tracking-tight">
                Robust MAD Anomaly Feed
              </h3>
            </div>
            <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-800 border border-rose-200 font-semibold tnum">
              {anomaliesData.anomalies.length} Flagged
            </span>
          </div>
          <p className="text-xs text-gray-500 mb-4">
            Flags outliers using Modified Z-Score (0.6745 * (x - median) / MAD) so launch surges cannot mask other days.
          </p>

          {!anomaliesData.available || anomaliesData.anomalies.length === 0 ? (
            <div className="rounded-2xl bg-gray-50 border border-gray-200 p-4 text-xs text-gray-500">
              No days exceeded the robust |Z| &ge; 3.5 threshold in the selected window.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-gray-200">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-gray-50 text-[10px] font-bold uppercase tracking-wider text-gray-500 border-b border-gray-200">
                  <tr>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Signal</th>
                    <th className="py-2.5 px-3 text-right">Observed</th>
                    <th className="py-2.5 px-3 text-right">Mod Z</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 tnum">
                  {anomaliesData.anomalies.slice(0, 6).map((a, idx) => (
                    <tr key={`${a.day}-${a.signal}-${idx}`} className="hover:bg-gray-50/70">
                      <td className="py-2.5 px-3 font-mono font-semibold text-gray-900 whitespace-nowrap">
                        {a.day}
                      </td>
                      <td className="py-2.5 px-3 text-gray-700">{a.signal}</td>
                      <td className="py-2.5 px-3 text-right font-semibold text-gray-900 whitespace-nowrap">
                        {a.observed}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full font-mono text-[10px] font-bold ${
                            Math.abs(a.modified_z) >= 8
                              ? 'bg-rose-100 text-rose-900'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {a.modified_z.toFixed(1)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <MlModelCard card={anomaliesData.model_card} badge="|Z| >= 3.5" />
      </section>

      {/* Empirical Bayes Overdue Recovery */}
      <section className="studio-card bg-white rounded-3xl border border-gray-200 p-5 sm:p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              <h3 className="text-base font-bold text-gray-900 tracking-tight">
                Empirical Bayes Overdue Recovery Pool
              </h3>
            </div>
            <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-900 border border-emerald-200 font-semibold tnum">
              Pool: {formatBrl(recoveryData.overdue_pool_brl, true)}
            </span>
          </div>
          <p className="text-xs text-gray-500 mb-4">
            Beta-Binomial shrinkage across completed vs overdue/canceled cohorts estimates recoverable cash without leaking gross totals.
          </p>

          {!recoveryData.available || recoveryData.tiers.length === 0 ? (
            <div className="rounded-2xl bg-gray-50 border border-gray-200 p-4 text-xs text-gray-500">
              No ticket-tier breakdown available yet. Run CSV import to populate `hotmart_ticket_tiers`.
            </div>
          ) : (
            <div className="space-y-2.5">
              {recoveryData.tiers.map((tier) => (
                <div
                  key={tier.tier_label}
                  className="rounded-2xl border border-gray-200 bg-gray-50/70 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs tnum"
                >
                  <div>
                    <div className="font-bold text-gray-900">{tier.tier_label}</div>
                    <div className="text-[11px] text-gray-500 mt-0.5">
                      Share {tier.revenue_share_pct.toFixed(1)}% &bull; Completed{' '}
                      {formatBrl(tier.completed_revenue_brl, true)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-emerald-800">
                      Est. Recoverable {formatBrl(tier.expected_recovery_brl)}
                    </div>
                    <div className="text-[11px] text-gray-600">
                      Posterior P(recover) = {tier.recovery_probability_pct.toFixed(1)}%
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-4 rounded-2xl bg-[#121212] text-[#D4D4D8] px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2">
          <span>
            Excludes <strong className="text-white">Overdue / Canceled / Chargeback</strong> from settled BRL totals.
          </span>
          <span className="font-mono text-[11px] text-[#D4F84F] tnum">
            {formatBrl(
              recoveryData.tiers.reduce((acc, t) => acc + t.expected_recovery_brl, 0),
            )}{' '}
            total expected lift
          </span>
        </div>
      </section>
    </div>
  );
}
