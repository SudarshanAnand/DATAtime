'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldCheck, Sparkles, ArrowRight } from 'lucide-react';
import { fetchGeography, type GeoAudit } from '../../data/dashboardApi';
import { cn } from '../../lib/utils';

export function GeoCleaningShowcase() {
  const [audit, setAudit] = useState<GeoAudit | null>(null);
  const [mode, setMode] = useState<'diff' | 'raw' | 'cleaned'>('diff');

  useEffect(() => {
    let cancelled = false;
    fetchGeography()
      .then((res) => {
        if (!cancelled && res.available && res.geo_audit) {
          setAudit(res.geo_audit);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (!audit || !audit.examples || audit.examples.length === 0) return null;

  const fc = audit.flag_counts ?? {};

  return (
    <section
      aria-label="Raw versus cleaned geography audit"
      className="mt-8 bg-white rounded-[24px] border border-gray-100 shadow-sm p-6 sm:p-8 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            Data Cleaning Showcase (Raw vs. Normalized)
          </div>
          <h2 className="text-xl font-semibold text-gray-900 tracking-tight mt-0.5">
            Geography Hygiene &amp; k-Anonymity Suppression Audit
          </h2>
          <p className="text-xs text-gray-500 mt-1 max-w-2xl">
            Every city string was trimmed, case-normalized, checked against Brazilian state codes, and audited for corruption.
            No customer names, emails, phones, documents, ZIPs, or street addresses enter SQLite or D1.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div role="group" aria-label="View mode" className="flex items-center bg-gray-100 p-0.5 rounded-full border border-gray-200/70">
            {(['diff', 'raw', 'cleaned'] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => setMode(m)}
                className={cn(
                  'px-3 py-1 rounded-full text-xs font-semibold capitalize transition-colors',
                  mode === m ? 'bg-gray-900 text-white shadow-sm' : 'text-gray-600 hover:text-gray-900',
                )}
              >
                {m === 'diff' ? 'Side-by-Side' : m}
              </button>
            ))}
          </div>
          <Link
            href="/geography"
            className="hidden sm:inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
          >
            Open Map <ArrowRight className="w-3 h-3" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Numeric summary strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tnum">
        <div className="rounded-2xl bg-gray-50 border border-gray-200/70 p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">City Variants</div>
          <div className="text-lg font-bold text-gray-900 mt-0.5">
            {audit.raw_city_variants} &rarr; {audit.cleaned_city_variants}
          </div>
          <div className="text-[11px] text-gray-500">{fc.case_or_space_trimmed ?? 0} case/space fixes</div>
        </div>
        <div className="rounded-2xl bg-amber-50 border border-amber-200/70 p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-800">Dirty Locations Fixed</div>
          <div className="text-lg font-bold text-amber-950 mt-0.5">
            {(fc.neighborhood_in_city ?? 0) + (fc.city_typo_normalized ?? 0) + (fc.intl_corrupt_city ?? 0)}
          </div>
          <div className="text-[11px] text-amber-900/80">
            {fc.neighborhood_in_city ?? 0} neighborhoods, {fc.intl_corrupt_city ?? 0} intl corrupt
          </div>
        </div>
        <div className="rounded-2xl bg-violet-50 border border-violet-200/70 p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-violet-800">IBGE Match &amp; k&gt;=5 Shield</div>
          <div className="text-lg font-bold text-violet-950 mt-0.5">
            {audit.ibge_direct_match_pct ? `${audit.ibge_direct_match_pct}%` : (audit.neighborhood_buckets_suppressed_lt5?.toLocaleString() ?? 0)}
          </div>
          <div className="text-[11px] text-violet-900/80">
            {audit.ibge_matched_cities ? `${audit.ibge_matched_cities} cities · ` : ''}
            {audit.neighborhood_buckets_suppressed_lt5?.toLocaleString() ?? 0} nb masked
          </div>
        </div>
        <div className="rounded-2xl bg-rose-50 border border-rose-200/70 p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-rose-800">Negative Col L Flagged</div>
          <div className="text-lg font-bold text-rose-950 mt-0.5">
            {audit.negative_coproducer_formula_rows ?? 0}
          </div>
          <div className="text-[11px] text-rose-900/80">R$1 bumps under -R$2 flat fee</div>
        </div>
      </div>

      {/* Examples Table */}
      <div className="overflow-x-auto rounded-2xl border border-gray-200">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="bg-gray-50 border-b border-gray-200 text-[10px] font-bold uppercase tracking-wider text-gray-500">
            <tr>
              <th className="px-3 py-2.5">Rule</th>
              {mode !== 'cleaned' && <th className="px-3 py-2.5">Raw Input String</th>}
              {mode !== 'raw' && <th className="px-3 py-2.5">Normalized Output</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {audit.examples.map((ex, idx) => (
              <tr key={`${ex.rule}-${idx}`} className="hover:bg-gray-50/70">
                <td className="px-3 py-2 whitespace-nowrap">
                  <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 border border-gray-200 px-2 py-0.5 font-mono text-[10px] font-semibold text-gray-800">
                    <Sparkles className="w-2.5 h-2.5 text-violet-700" aria-hidden="true" />
                    {ex.rule}
                  </span>
                </td>
                {mode !== 'cleaned' && (
                  <td className="px-3 py-2 font-mono text-[11px] text-rose-800">{ex.raw}</td>
                )}
                {mode !== 'raw' && (
                  <td className="px-3 py-2 font-medium text-emerald-900">{ex.cleaned}</td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
