'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'motion/react';
import { Plus, Banknote, Globe2, Sparkles, Database, SlidersHorizontal, RotateCcw, MapPin } from 'lucide-react';
import { AdsPerformanceCards } from '../components/dashboard/AdsPerformanceCards';
import { AdSpendCard } from '../components/dashboard/AdSpendCard';
import { OverviewRightColumn } from '../components/dashboard/OverviewRightColumn';
import { CrossSourceMacroChart } from '../components/dashboard/CrossSourceMacroChart';
import { DateRangePicker } from '../components/ui/DateRangePicker';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { useDashboardData } from '../data/DashboardDataContext';
import { fetchHotmartFilter, type HotmartFilterResponse, type RecipientMode } from '../data/dashboardApi';
import { money, sourceRow } from '../data/metrics';
import type { AnalyticsData } from '../types';

const RECIPIENT_OPTIONS: Array<{ value: RecipientMode; label: string }> = [
  { value: 'producer', label: 'Producer' },
  { value: 'combined', label: 'Producer + Coprod (Est.)' },
  { value: 'coproducer', label: 'Coproducer (Est.)' },
];

export function Overview() {
  const { summary, loading, error, currencyFilter, start, end, openLineage } = useDashboardData();
  const [showImportHelp, setShowImportHelp] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  const [recipient, setRecipient] = useState<RecipientMode>('producer');
  const [product, setProduct] = useState('ALL');
  const [affiliate, setAffiliate] = useState('ALL');
  const [status, setStatus] = useState('completed');
  const [hmFilter, setHmFilter] = useState<HotmartFilterResponse | null>(null);
  const [hmBusy, setHmBusy] = useState(false);

  const isDefaultHmFilter = recipient === 'producer' && product === 'ALL' && affiliate === 'ALL' && status === 'completed';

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

  useEffect(() => {
    let cancelled = false;
    setHmBusy(true);
    fetchHotmartFilter({ start, end, recipient, product, affiliate, status })
      .then((res) => {
        if (!cancelled) setHmFilter(res);
      })
      .catch(() => {
        if (!cancelled) setHmFilter(null);
      })
      .finally(() => {
        if (!cancelled) setHmBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [start, end, recipient, product, affiliate, status]);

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

  const brlFiltered = hmFilter?.available ? hmFilter.by_currency?.BRL : undefined;
  const usdFiltered = hmFilter?.available ? hmFilter.by_currency?.USD : undefined;

  const brlValue = hmFilter?.available ? (brlFiltered?.display_value ?? 0) : (hmBrl?.revenue ?? 0);
  const brlCount = hmFilter?.available ? (brlFiltered?.count ?? 0) : (hmBrl?.purchases ?? 0);
  const usdValue = hmFilter?.available ? (usdFiltered?.display_value ?? 0) : (hmUsd?.revenue ?? 0);
  const usdDisplayCur: 'BRL' | 'USD' = hmFilter?.available && usdFiltered ? usdFiltered.display_currency : 'USD';
  const usdCount = hmFilter?.available ? (usdFiltered?.count ?? 0) : (hmUsd?.purchases ?? 0);
  const negCoprodCount = (brlFiltered?.negative_coprod_rows ?? 0) + (usdFiltered?.negative_coprod_rows ?? 0);

  const products = hmFilter?.options?.products ?? [];
  const affiliates = hmFilter?.options?.affiliates ?? [];
  const statuses = hmFilter?.options?.statuses ?? [];

  const statusLabel = status === 'ALL' ? 'all statuses' : status;
  const brlCardTitle =
    recipient === 'producer'
      ? 'Hotmart Settled (BRL)'
      : recipient === 'coproducer'
        ? 'Hotmart Coprod Est. (BRL)'
        : 'Hotmart Combined Est. (BRL)';
  const usdCardTitle =
    recipient === 'producer'
      ? 'Hotmart Settled (USD)'
      : recipient === 'coproducer'
        ? 'FX Sales Coprod Est. (BRL)'
        : 'FX Sales Combined Est. (BRL)';

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="pb-10"
    >
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end mb-5 gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-gray-900 mb-1.5">Overview</h1>
            <p className="text-gray-600 font-medium text-sm sm:text-base">
              Validated Meta Ads acquisition, Instagram organic traffic, and Hotmart settlements by recipient, product, and status.
            </p>
          </div>
          <DateRangePicker />
        </div>

        {/* Hotmart Multi-Dimension Filter Bar */}
        {hmFilter?.available && (
          <section
            aria-label="Hotmart settlement filters"
            className="mb-5 rounded-2xl bg-white border border-gray-200/80 shadow-sm px-4 py-3 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-700">
                <SlidersHorizontal className="w-3.5 h-3.5 text-violet-700" aria-hidden="true" />
                <span>Hotmart Slice Filters</span>
                {hmBusy && <span className="text-[11px] font-normal text-gray-400">updating...</span>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/geography"
                  className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-100 transition-colors"
                >
                  <MapPin className="w-3 h-3" aria-hidden="true" />
                  Explore Geography Map &rarr;
                </Link>
                {!isDefaultHmFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setRecipient('producer');
                      setProduct('ALL');
                      setAffiliate('ALL');
                      setStatus('completed');
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-1 text-[11px] font-semibold text-gray-700 hover:bg-gray-200 transition-colors"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    Reset
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Revenue Recipient</span>
                <select
                  id="hm-filter-recipient"
                  name="recipient"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value as RecipientMode)}
                  className="rounded-xl border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-xs font-medium text-gray-800 focus:outline-2 focus:outline-violet-600"
                >
                  {RECIPIENT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Product Code (Col B)</span>
                <select
                  id="hm-filter-product"
                  name="product"
                  value={product}
                  onChange={(e) => setProduct(e.target.value)}
                  className="rounded-xl border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-xs font-medium text-gray-800 focus:outline-2 focus:outline-violet-600"
                >
                  <option value="ALL">All 7 products</option>
                  {products.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.label} ({p.count.toLocaleString()})
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Affiliate (Col E)</span>
                <select
                  id="hm-filter-affiliate"
                  name="affiliate"
                  value={affiliate}
                  onChange={(e) => setAffiliate(e.target.value)}
                  className="rounded-xl border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-xs font-medium text-gray-800 focus:outline-2 focus:outline-violet-600"
                >
                  <option value="ALL">All affiliates</option>
                  {affiliates.map((a) => (
                    <option key={a.name} value={a.name}>
                      {a.name} ({a.count.toLocaleString()})
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Status (Col Y)</span>
                <select
                  id="hm-filter-status"
                  name="status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="rounded-xl border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-xs font-medium text-gray-800 focus:outline-2 focus:outline-violet-600"
                >
                  <option value="completed">Completed (settled)</option>
                  <option value="ALL">All statuses</option>
                  {statuses
                    .filter((s) => s.status !== 'completed')
                    .map((s) => (
                      <option key={s.status} value={s.status}>
                        {s.status.charAt(0).toUpperCase() + s.status.slice(1)} ({s.count.toLocaleString()})
                      </option>
                    ))}
                </select>
              </label>
            </div>

            {recipient !== 'producer' && (
              <p className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-1.5 text-[11px] text-amber-950">
                <strong>Estimated Residual Notice:</strong> Coproducer amounts derive from column L formula
                {' '}<code>(H*0.918)-2-K</code> (or <code>(R*0.918)-2-P</code> for FX rows).
                {negCoprodCount > 0 ? ` Includes ${negCoprodCount} negative R$1.00 bump ${negCoprodCount === 1 ? 'row' : 'rows'}.` : ''}
                {' '}For international sales, BRL-converted Producer (P) is used so USD and BRL are never added together.
              </p>
            )}
          </section>
        )}

        {loading && <p className="text-sm text-gray-500 mb-4">Loading validated aggregates...</p>}

        {(error || !summary?.available || !summary.has_data) && !loading && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-amber-900 mb-6 text-sm">
            {error ?? summary?.message ?? 'No rows match the selected date range.'}
          </div>
        )}

        {summary?.available && summary.has_data && !loading && !error && (
          <>
            {/* Hotmart Settlement Cards: Always separated by settlement currency */}
            <div className={`grid grid-cols-1 ${showBrl && showUsd ? 'md:grid-cols-3' : 'md:grid-cols-2'} gap-4 mb-6`}>
              {showBrl && (
                <motion.div
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.04 }}
                  className="studio-card bg-white rounded-3xl p-5 border border-gray-100 shadow-sm flex items-start justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold uppercase tracking-wider text-gray-500">{brlCardTitle}</div>
                    <div className="text-2xl sm:text-3xl font-bold text-gray-900 mt-1 tnum">
                      <AnimatedNumber value={brlValue} format={(v) => money(v, 'BRL')} />
                    </div>
                    <div className="text-xs text-gray-500 mt-1 tnum">
                      {brlCount.toLocaleString()} {statusLabel} · kept separate from Meta
                    </div>
                    <button
                      type="button"
                      onClick={() => openLineage(recipient === 'producer' ? 'hotmart_brl' : 'hotmart_geo_and_coprod')}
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
                    <div className="text-xs font-semibold uppercase tracking-wider text-gray-500">{usdCardTitle}</div>
                    <div className="text-2xl sm:text-3xl font-bold text-gray-900 mt-1 tnum">
                      <AnimatedNumber value={usdValue} format={(v) => money(v, usdDisplayCur)} />
                    </div>
                    <div className="text-xs text-gray-500 mt-1 tnum">
                      {usdCount.toLocaleString()} {statusLabel} international orders
                      {usdDisplayCur === 'BRL' ? ' (FX BRL est.)' : ''}
                    </div>
                    <button
                      type="button"
                      onClick={() => openLineage('hotmart_geo_and_coprod')}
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
          <p>Use <strong>Hotmart Slice Filters</strong> above to switch Producer vs Estimated Coproducer, Product, Affiliate, or Status.</p>
          <p>Use <strong>Import CSV</strong> in the top bar to validate &amp; replace a single source safely.</p>
        </div>
      )}
    </motion.div>
  );
}
