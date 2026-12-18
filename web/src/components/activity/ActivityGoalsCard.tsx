'use client';

import React from 'react';
import { motion } from 'motion/react';
import type { ImportAudit } from '../../data/dashboardApi';
import { compact } from '../../data/metrics';

export function ActivityGoalsCard({
  metrics,
  imports,
}: {
  metrics: { spend: number; clicks: number; purchases: number; impressions: number };
  imports: ImportAudit[];
}) {
  const bySource = new Map(imports.map((item) => [item.source, item]));
  const metaImp = bySource.get('meta');
  const hmImp = bySource.get('hotmart_sales');
  const igImp = bySource.get('instagram');

  const acceptanceRatio = (imp?: ImportAudit) => {
    if (!imp) return 0;
    const total = imp.accepted_rows + imp.excluded_rows + imp.rejected_rows;
    if (total === 0) return 0;
    // For Instagram, clean rows = accepted_rows - quarantined_fields
    const clean = imp.source === 'instagram' ? Math.max(0, imp.accepted_rows - imp.quarantined_fields) : imp.accepted_rows;
    return clean / total;
  };

  const rings = [
    {
      label: 'Meta Ads Acceptance',
      pct: acceptanceRatio(metaImp),
      color: '#FA6E46',
      bg: '#FCE9E2',
      r: 80,
      circ: 2 * Math.PI * 80,
      detail: `${(metaImp?.accepted_rows ?? 0).toLocaleString()} clean`,
    },
    {
      label: 'Hotmart Completion',
      pct: acceptanceRatio(hmImp),
      color: '#32D796',
      bg: '#D7F7EB',
      r: 60,
      circ: 2 * Math.PI * 60,
      detail: `${(hmImp?.accepted_rows ?? 0).toLocaleString()} / ${((hmImp?.accepted_rows ?? 0) + (hmImp?.excluded_rows ?? 0)).toLocaleString()}`,
    },
    {
      label: 'IG Full-Field Clean',
      pct: acceptanceRatio(igImp),
      color: '#7C3AED',
      bg: '#EAE4FE',
      r: 40,
      circ: 2 * Math.PI * 40,
      detail: `${Math.max(0, (igImp?.accepted_rows ?? 0) - (igImp?.quarantined_fields ?? 0))} clean · ${igImp?.quarantined_fields ?? 0} field-quarantined`,
    },
  ];

  return (
    <div className="studio-card bg-white rounded-[24px] border border-gray-100 shadow-sm p-6 sm:p-8 flex flex-col w-full lg:max-w-[420px]">
      <div className="flex justify-between items-center mb-3">
        <h2 className="text-xl font-semibold text-gray-900 tracking-tight">Validation Health</h2>
        <span className="bg-emerald-50 text-emerald-800 text-xs font-semibold px-3 py-1 rounded-full">
          Live SQLite Audit
        </span>
      </div>

      <p className="text-gray-600 text-xs leading-relaxed mb-6">
        Concentric rings accurately encode verified ingestion yield per platform (no decorative values).
      </p>

      <div className="flex flex-col sm:flex-row items-center gap-6 mb-6">
        <div className="w-[180px] h-[180px] shrink-0">
          <svg viewBox="0 0 200 200" className="w-full h-full" role="img" aria-label="Source validation health rings">
            <g transform="translate(100, 100) rotate(-90)">
              {rings.map((ring) => (
                <g key={ring.label}>
                  <circle cx="0" cy="0" r={ring.r} fill="none" stroke={ring.bg} strokeWidth="15" />
                  <motion.circle
                    cx="0"
                    cy="0"
                    r={ring.r}
                    fill="none"
                    stroke={ring.color}
                    strokeWidth="15"
                    strokeLinecap="round"
                    strokeDasharray={ring.circ}
                    initial={{ strokeDashoffset: ring.circ }}
                    animate={{ strokeDashoffset: ring.circ * (1 - ring.pct) }}
                    transition={{ duration: 0.9, ease: 'easeOut' }}
                  />
                </g>
              ))}
            </g>
          </svg>
        </div>

        <div className="space-y-3 w-full text-xs">
          {rings.map((ring) => (
            <div key={ring.label} className="space-y-0.5">
              <div className="flex items-center justify-between font-semibold text-gray-900">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: ring.color }} />
                  {ring.label}
                </span>
                <span className="tnum">{(ring.pct * 100).toFixed(1)}%</span>
              </div>
              <div className="text-[11px] text-gray-500 pl-4 tnum">{ring.detail}</div>
            </div>
          ))}
        </div>
      </div>

      <hr className="border-gray-100 my-4" />

      <div className="grid grid-cols-2 gap-4 text-xs">
        <div>
          <div className="text-gray-500 font-semibold">Meta Spend</div>
          <div className="text-xl font-bold text-gray-900 tnum mt-0.5">R${compact(metrics.spend)}</div>
        </div>
        <div>
          <div className="text-gray-500 font-semibold">Meta Link Clicks</div>
          <div className="text-xl font-bold text-gray-900 tnum mt-0.5">{compact(metrics.clicks)}</div>
        </div>
        <div>
          <div className="text-gray-500 font-semibold">Meta Impressions</div>
          <div className="text-xl font-bold text-gray-900 tnum mt-0.5">{compact(metrics.impressions)}</div>
        </div>
        <div>
          <div className="text-gray-500 font-semibold">Meta Purchases</div>
          <div className="text-xl font-bold text-gray-900 tnum mt-0.5">{metrics.purchases.toLocaleString()}</div>
        </div>
      </div>
    </div>
  );
}
