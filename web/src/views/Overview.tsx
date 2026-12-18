'use client';

import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Plus, Banknote, Globe2, Sparkles, Database } from 'lucide-react';
import { AdsPerformanceCards } from '../components/dashboard/AdsPerformanceCards';
import { AdSpendCard } from '../components/dashboard/AdSpendCard';
import { OverviewRightColumn } from '../components/dashboard/OverviewRightColumn';
import { CrossSourceMacroChart } from '../components/dashboard/CrossSourceMacroChart';
import { DateRangePicker } from '../components/ui/DateRangePicker';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { useDashboardData } from '../data/DashboardDataContext';
import { money, sourceRow } from '../data/metrics';
import type { AnalyticsData } from '../types';

export function Overview() {
  const { summary, loading, error, currencyFilter, openLineage } = useDashboardData();
  const [showImportHelp, setShowImportHelp] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    const closeHelp = () => setShowImportHelp(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowImportHelp(false);
    };
    window.addEventListener('datatime:assistant-open', closeHelp);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('datatime:assistant-open', closeHelp);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const meta = sourceRow(summary, 'meta', 'BRL');
  const hmBrl = sourceRow(summary, 'hotmart_sales', 'BRL');
  const hmUsd = sourceRow(summary, 'hotmart_sales', 'USD');
  const ig = sourceRow(summary, 'instagram');

  const metaComplete = Boolean(
    meta && [meta.ad_spend, meta.impressions, meta.link_clicks, meta.purchases, meta.revenue].every((v) => v != null),
  );
  const spend = meta?.ad_spend ?? 0;
  const revenue = meta?.revenue ?? 0;
  const data: AnalyticsData = {
    revenue,
    adSpend: spend,
    impressions: meta?.impressions ?? 0,
    clicks: meta?.link_clicks ?? 0,
    conversions: meta?.purchases ?? 0,
    roas: spend > 0 ? revenue / spend : 0,
    funnel: {
      impressions: meta?.impressions ?? 0,
      clicks: meta?.link_clicks ?? 0,
      leads: 0,
      opportunities: 0,
      purchases: meta?.purchases ?? 0,
    },
  };

  const showBrl = currencyFilter === 'ALL' || currencyFilter === 'BRL';
  const showUsd = currencyFilter === 'ALL' || currencyFilter === 'USD';

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="pb-10"
    >
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end mb-7 gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-gray-900 mb-1.5">Overview</h1>
            <p className="text-gray-600 font-medium text-sm sm:text-base">
              Validated Meta Ads acquisition, Instagram organic traffic, and Hotmart producer settlements.
            </p>
          </div>
          <DateRangePicker />
        </div>

        {loading && <p className="text-sm text-gray-500 mb-4">Loading validated aggregates…</p>}

        {(error || !summary?.available || !summary.has_data) && !loading && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-amber-900 mb-6 text-sm">
            {error ?? summary?.message ?? 'No rows match the selected date range.'}
          </div>
        )}

        {summary?.available && summary.has_data && !loading && !error && (
          <>
            {/* Hotmart Settlement Cards: Always separated by settlement currency */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              {showBrl && (
                <motion.div
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.04 }}
                  className="studio-card bg-white rounded-3xl p-5 border border-gray-100 shadow-sm flex items-start justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold uppercase tracking-wider text-gray-500">Hotmart Settled (BRL)</div>
                    <div className="text-2xl sm:text-3xl font-bold text-gray-900 mt-1 tnum">
                      <AnimatedNumber value={hmBrl?.revenue ?? 0} format={(v) => money(v, 'BRL')} />
                    </div>
                    <div className="text-xs text-gray-500 mt-1 tnum">
                      {(hmBrl?.purchases ?? 0).toLocaleString()} completed sales · kept separate from Meta
                    </div>
                    <button
                      type="button"
                      onClick={() => openLineage('hotmart_brl')}
                      className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 hover:text-emerald-950"
                    >
                      <Database className="w-3 h-3" aria-hidden="true" />
                      Inspect SQL lineage &rarr;
                    </button>
                  </div>
                  <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                    <Banknote className="w-5 h-5" aria-hidden="true" />
                  </div>
                </motion.div>
              )}

              {showUsd && (
                <motion.div
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.08 }}
                  className="studio-card bg-white rounded-3xl p-5 border border-gray-100 shadow-sm flex items-start justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold uppercase tracking-wider text-gray-500">Hotmart Settled (USD)</div>
                    <div className="text-2xl sm:text-3xl font-bold text-gray-900 mt-1 tnum">
                      <AnimatedNumber value={hmUsd?.revenue ?? 0} format={(v) => money(v, 'USD')} />
                    </div>
                    <div className="text-xs text-gray-500 mt-1 tnum">
                      {(hmUsd?.purchases ?? 0).toLocaleString()} international settlements
                    </div>
                    <button
                      type="button"
                      onClick={() => openLineage('hotmart_brl')}
                      className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-800 hover:text-blue-950"
                    >
                      <Database className="w-3 h-3" aria-hidden="true" />
                      Currency isolation rule &rarr;
                    </button>
                  </div>
                  <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                    <Globe2 className="w-5 h-5" aria-hidden="true" />
                  </div>
                </motion.div>
              )}

              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.12 }}
                className="studio-card bg-white rounded-3xl p-5 border border-gray-100 shadow-sm flex items-start justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold uppercase tracking-wider text-gray-500">Instagram Organic Traffic</div>
                  <div className="text-2xl sm:text-3xl font-bold text-gray-900 mt-1 tnum">
                    <AnimatedNumber value={ig?.profile_visits ?? 0} format={(v) => Math.round(v).toLocaleString()} />
                  </div>
                  <div className="text-xs text-gray-500 mt-1 tnum">
                    {(ig?.link_clicks ?? 0).toLocaleString()} bio link clicks · reach unaggregated
                  </div>
                  <button
                    type="button"
                    onClick={() => openLineage('instagram_organic')}
                    className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-violet-800 hover:text-violet-950"
                  >
                    <Database className="w-3 h-3" aria-hidden="true" />
                    Inspect quarantine SQL &rarr;
                  </button>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-violet-50 text-violet-700 flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" aria-hidden="true" />
                </div>
              </motion.div>
            </div>

            {currencyFilter === 'USD' ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-950 mb-6">
                <strong>Meta Ads unavailable in USD:</strong> The Meta export is recorded exclusively in BRL, and no automatic FX conversion is applied to audited totals. Switch currency filter to <strong>All</strong> or <strong>BRL</strong>, or explore FX rates in the Modelled Sandbox below.
              </div>
            ) : metaComplete ? (
              <>
                <AdsPerformanceCards data={data} summary={summary} />
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 mt-6">
                  <div className="xl:col-span-4 flex">
                    <AdSpendCard data={data} summary={summary} />
                  </div>
                  <OverviewRightColumn data={data} summary={summary} />
                </div>
              </>
            ) : (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900 mb-6">
                No complete Meta BRL rows match the selected date window.
              </div>
            )}

            <CrossSourceMacroChart summary={summary} />
          </>
        )}
      </div>

      <button
        type="button"
        onClick={() => setShowImportHelp((value) => !value)}
        className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] left-4 sm:left-auto sm:right-8 sm:bottom-24 w-12 h-12 bg-[#BDB2FA] hover:bg-[#a69af0] text-gray-900 rounded-full shadow-lg flex items-center justify-center transition-transform hover:scale-105 z-40"
        title="Data definitions & local CLI info"
        aria-label="Toggle data definitions help"
        aria-expanded={showImportHelp}
      >
        <Plus className="w-5 h-5" aria-hidden="true" />
      </button>
      {showImportHelp && (
        <div
          role="dialog"
          aria-label="Accounting and grain rules"
          className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] left-4 sm:left-auto sm:right-8 sm:bottom-40 z-40 w-[min(20rem,calc(100vw-2rem))] rounded-2xl bg-white p-4 text-xs text-gray-700 shadow-xl border border-gray-200 space-y-1.5"
        >
          <div className="font-bold text-gray-900">Accounting &amp; Grain Rules</div>
          <p>Meta attributed value and Hotmart settlements are never summed together.</p>
          <p>Use <strong>Import CSV</strong> in the top bar to validate &amp; replace a single source safely.</p>
        </div>
      )}
    </motion.div>
  );
}
