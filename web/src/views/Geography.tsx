'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Download, SlidersHorizontal, X, ShieldCheck, RotateCcw, MapPin } from 'lucide-react';
import {
  fetchGeography,
  fetchGeographyNeighborhoods,
  geographyCsvUrl,
  type GeoRow,
  type GeographyResponse,
  type NeighborhoodRow,
  type RecipientMode,
} from '../data/dashboardApi';
import { money } from '../data/metrics';
import { cn } from '../lib/utils';
import { BrazilBubbleMap, type GeoMetric, type LocationDatum } from '../components/geography/BrazilBubbleMap';
import { GeographyInsightsCards } from '../components/geography/GeographyInsightsCards';

function computeVal(r: GeoRow, recipient: RecipientMode): { val: number; cur: 'BRL' | 'USD' } {
  if (r.currency === 'BRL') {
    if (recipient === 'coproducer') return { val: r.coprod_brl, cur: 'BRL' };
    if (recipient === 'combined') return { val: r.producer + r.coprod_brl, cur: 'BRL' };
    return { val: r.producer, cur: 'BRL' };
  }
  if (recipient === 'coproducer') return { val: r.coprod_brl, cur: 'BRL' };
  if (recipient === 'combined') return { val: r.conv_prod_brl + r.coprod_brl, cur: 'BRL' };
  return { val: r.producer, cur: 'USD' };
}

export function Geography() {
  const [data, setData] = useState<GeographyResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [scope, setScope] = useState<'brazil' | 'world'>('brazil');
  const [metric, setMetric] = useState<GeoMetric>('revenue');
  const [recipient, setRecipient] = useState<RecipientMode>('producer');
  const [product, setProduct] = useState('ALL');
  const [affiliate, setAffiliate] = useState('ALL');
  const [status, setStatus] = useState('completed');
  const [selectedState, setSelectedState] = useState('ALL');
  const [selectedCity, setSelectedCity] = useState('ALL');
  const [currency, setCurrency] = useState<'BRL' | 'USD'>('BRL');

  const [nbRows, setNbRows] = useState<NeighborhoodRow[]>([]);
  const [nbLoading, setNbLoading] = useState(false);

  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const filterTitleId = useId();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchGeography()
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load geographic sales data.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (mobileFilterOpen && !dlg.open) dlg.showModal();
    else if (!mobileFilterOpen && dlg.open) dlg.close();
  }, [mobileFilterOpen]);

  useEffect(() => {
    if (selectedState === 'ALL' || selectedCity === 'ALL') {
      setNbRows([]);
      return;
    }
    let cancelled = false;
    setNbLoading(true);
    fetchGeographyNeighborhoods(selectedState, selectedCity)
      .then((res) => {
        if (!cancelled) setNbRows(res.rows);
      })
      .catch(() => {
        if (!cancelled) setNbRows([]);
      })
      .finally(() => {
        if (!cancelled) setNbLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedState, selectedCity]);

  const priorRate = (data?.global_refund_prior?.rate_pct ?? 3.2) / 100;
  const priorM = data?.global_refund_prior?.prior_strength_m ?? 25;

  const activeCurrency: 'BRL' | 'USD' = scope === 'world' ? currency : 'BRL';
  const effectiveDisplayCurrency: 'BRL' | 'USD' =
    recipient === 'producer' ? activeCurrency : 'BRL';

  const baseFiltered = useMemo(() => {
    return (data?.geo_rows ?? []).filter((r) => {
      if (product !== 'ALL' && r.product !== product) return false;
      if (affiliate !== 'ALL' && r.affiliate !== affiliate) return false;
      return true;
    });
  }, [data?.geo_rows, product, affiliate]);

  const buildRankings = (
    rows: GeoRow[],
    keyFn: (r: GeoRow) => string,
    labelFn: (r: GeoRow) => string,
    subFn: (r: GeoRow) => string | undefined,
    filterCurrency?: 'BRL' | 'USD',
  ): LocationDatum[] => {
    const map = new Map<
      string,
      {
        label: string;
        sublabel?: string;
        orders: number;
        revenue: number;
        completed: number;
        refunds: number;
        cur: 'BRL' | 'USD';
      }
    >();
    for (const r of rows) {
      if (filterCurrency && r.currency !== filterCurrency) continue;
      const k = keyFn(r);
      if (!k || k === 'Unknown') continue;
      const curInfo = computeVal(r, recipient);
      const entry =
        map.get(k) ?? {
          label: labelFn(r),
          sublabel: subFn(r),
          orders: 0,
          revenue: 0,
          completed: 0,
          refunds: 0,
          cur: curInfo.cur,
        };
      if (r.status === 'completed') entry.completed += r.count;
      if (r.status === 'refunded') entry.refunds += r.count;
      if (status === 'ALL' || r.status === status) {
        entry.orders += r.count;
        entry.revenue += curInfo.val;
      }
      map.set(k, entry);
    }
    const items: LocationDatum[] = [];
    for (const [k, v] of map.entries()) {
      const denom = v.completed + v.refunds;
      const rawRef = denom > 0 ? (v.refunds / denom) * 100 : 0;
      const ebRef = ((v.refunds + priorM * priorRate) / (denom + priorM)) * 100;
      items.push({
        key: k,
        label: v.label,
        sublabel: v.sublabel,
        orders: v.orders,
        revenue: Math.round(v.revenue * 100) / 100,
        revenueCurrency: v.cur,
        refunds: v.refunds,
        completed: v.completed,
        rawRefundPct: Math.round(rawRef * 10) / 10,
        ebRefundPct: Math.round(ebRef * 10) / 10,
      });
    }
    return items
      .filter((it) => (metric === 'refund_rate' ? it.completed + it.refunds >= 5 : it.orders > 0))
      .sort((a, b) =>
        metric === 'revenue'
          ? b.revenue - a.revenue
          : metric === 'orders'
            ? b.orders - a.orders
            : b.ebRefundPct - a.ebRefundPct,
      );
  };

  const stateItems = useMemo(
    () =>
      buildRankings(
        baseFiltered.filter((r) => r.country === 'Brazil'),
        (r) => r.state,
        (r) => r.state,
        () => 'Brazil',
        'BRL',
      ),
    [baseFiltered, status, recipient, metric, priorRate, priorM],
  );

  const countryItems = useMemo(
    () =>
      buildRankings(
        baseFiltered,
        (r) => r.country,
        (r) => r.country,
        (r) => (r.country === 'Brazil' ? 'BRL' : 'USD / FX'),
        scope === 'world' && recipient === 'producer' ? undefined : undefined,
      ),
    [baseFiltered, status, recipient, metric, priorRate, priorM, scope],
  );

  const cityItems = useMemo(() => {
    const subset = baseFiltered.filter(
      (r) => r.country === 'Brazil' && (selectedState === 'ALL' || r.state === selectedState),
    );
    return buildRankings(
      subset,
      (r) => `${r.city}|${r.state}`,
      (r) => r.city,
      (r) => r.state,
      'BRL',
    );
  }, [baseFiltered, selectedState, status, recipient, metric, priorRate, priorM]);

  const rankingList =
    scope === 'world'
      ? countryItems
      : selectedState === 'ALL'
        ? stateItems
        : cityItems;

  const rankingTitle =
    scope === 'world'
      ? 'Top Countries'
      : selectedState === 'ALL'
        ? 'Top Brazilian States'
        : `Top Cities in ${selectedState}`;

  const totals = useMemo(() => {
    let orders = 0;
    let rev = 0;
    let comp = 0;
    let ref = 0;
    for (const r of baseFiltered) {
      if (scope === 'brazil' && r.country !== 'Brazil') continue;
      if (r.currency !== activeCurrency) continue;
      if (r.status === 'completed') comp += r.count;
      if (r.status === 'refunded') ref += r.count;
      if (status === 'ALL' || r.status === status) {
        orders += r.count;
        rev += computeVal(r, recipient).val;
      }
    }
    return {
      orders,
      rev: Math.round(rev * 100) / 100,
      refRate: comp + ref > 0 ? (ref / (comp + ref)) * 100 : 0,
    };
  }, [baseFiltered, scope, activeCurrency, status, recipient]);

  const nbGrouped = useMemo(() => {
    const m = new Map<string, { name: string; orders: number; rev: number }>();
    for (const r of nbRows) {
      if (r.currency !== 'BRL') continue;
      if (status !== 'ALL' && r.status !== status) continue;
      const val =
        recipient === 'coproducer'
          ? r.coprod_brl
          : recipient === 'combined'
            ? r.producer + r.coprod_brl
            : r.producer;
      const cur = m.get(r.neighborhood) ?? { name: r.neighborhood, orders: 0, rev: 0 };
      cur.orders += r.count;
      cur.rev += val;
      m.set(r.neighborhood, cur);
    }
    return Array.from(m.values()).sort((a, b) => b.orders - a.orders);
  }, [nbRows, status, recipient]);

  const resetAll = () => {
    setRecipient('producer');
    setProduct('ALL');
    setAffiliate('ALL');
    setStatus('completed');
    setSelectedState('ALL');
    setSelectedCity('ALL');
    setCurrency('BRL');
  };

  const FilterControls = ({ prefix = 'desk' }: { prefix?: string }) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
      <label className="flex flex-col gap-1">
        <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Metric</span>
        <select
          id={`geo-${prefix}-metric`}
          name="metric"
          value={metric}
          onChange={(e) => setMetric(e.target.value as GeoMetric)}
          className="rounded-xl border border-gray-200 bg-gray-50 px-2.5 py-2 text-xs font-medium text-gray-800"
        >
          <option value="revenue">Revenue</option>
          <option value="orders">Transactions</option>
          <option value="refund_rate">Refund Rate (EB Smoothed)</option>
        </select>
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Revenue Recipient</span>
        <select
          id={`geo-${prefix}-recipient`}
          name="recipient"
          value={recipient}
          onChange={(e) => setRecipient(e.target.value as RecipientMode)}
          className="rounded-xl border border-gray-200 bg-gray-50 px-2.5 py-2 text-xs font-medium text-gray-800"
        >
          <option value="producer">Producer (Col K)</option>
          <option value="combined">Producer + Coprod (Est.)</option>
          <option value="coproducer">Coproducer (Est. Col L)</option>
        </select>
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Product</span>
        <select
          id={`geo-${prefix}-product`}
          name="product"
          value={product}
          onChange={(e) => setProduct(e.target.value)}
          className="rounded-xl border border-gray-200 bg-gray-50 px-2.5 py-2 text-xs font-medium text-gray-800"
        >
          <option value="ALL">All 7 products</option>
          {(data?.options?.products ?? []).map((p) => (
            <option key={p.code} value={p.code}>
              {p.label} ({p.count.toLocaleString()})
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Affiliate</span>
        <select
          id={`geo-${prefix}-affiliate`}
          name="affiliate"
          value={affiliate}
          onChange={(e) => setAffiliate(e.target.value)}
          className="rounded-xl border border-gray-200 bg-gray-50 px-2.5 py-2 text-xs font-medium text-gray-800"
        >
          <option value="ALL">All affiliates</option>
          {(data?.options?.affiliates ?? []).map((a) => (
            <option key={a.name} value={a.name}>
              {a.name} ({a.count.toLocaleString()})
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Status</span>
        <select
          id={`geo-${prefix}-status`}
          name="status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-xl border border-gray-200 bg-gray-50 px-2.5 py-2 text-xs font-medium text-gray-800"
        >
          <option value="completed">Completed</option>
          <option value="ALL">All statuses</option>
          <option value="overdue">Overdue</option>
          <option value="canceled">Canceled</option>
          <option value="expired">Expired</option>
          <option value="refunded">Refunded</option>
          <option value="chargeback">Chargeback</option>
        </select>
      </label>
    </div>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="pb-12"
    >
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-gray-900 mb-1.5">
              Geographic Sales Analysis
            </h1>
            <p className="text-gray-600 font-medium text-sm sm:text-base">
              Region-wise Hotmart sales, k-anonymized neighborhoods, product affinity lifts, payment friction, and bundles.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileFilterOpen(true)}
              className="sm:hidden inline-flex items-center gap-1.5 rounded-full bg-white border border-gray-200 px-3.5 py-2 text-xs font-semibold text-gray-800 shadow-sm min-h-[40px]"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              Filters
            </button>
            <a
              href={geographyCsvUrl({ recipient, product, affiliate, status, currency: activeCurrency })}
              className="inline-flex items-center gap-1.5 rounded-full bg-gray-900 text-white px-4 py-2 text-xs font-semibold hover:bg-gray-800 transition-colors shadow-sm min-h-[40px]"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export Geo CSV
            </a>
          </div>
        </div>

        {loading && (
          <div className="rounded-3xl bg-white border border-gray-100 p-8 text-sm text-gray-500">
            Loading geographic sales, Chi-square affinity, and payment friction analytics...
          </div>
        )}

        {!loading && (error || !data?.available) && (
          <div className="rounded-3xl bg-amber-50 border border-amber-200 p-6 text-sm text-amber-950">
            {error ?? 'Enriched Hotmart geographic columns are not imported yet. Run extract_hotmart_safe.py and npm run data:import.'}
          </div>
        )}

        {!loading && data?.available && (
          <>
            {/* Desktop filter panel */}
            <section
              aria-label="Geography filters"
              className="hidden sm:block rounded-2xl bg-white border border-gray-200/80 shadow-sm p-4 space-y-3"
            >
              <FilterControls prefix="desk" />
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-600 pt-1 border-t border-gray-100">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  <span>
                    Privacy shield: {data.geo_audit?.neighborhood_buckets_suppressed_lt5?.toLocaleString() ?? 0} sparse neighborhoods (&lt;5 orders) rolled into <em>Other</em>.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={resetAll}
                  className="inline-flex items-center gap-1 text-gray-700 hover:text-gray-900 font-semibold"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  Reset filters
                </button>
              </div>
            </section>

            {/* Summary KPI Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="studio-card bg-white rounded-3xl border border-gray-100 shadow-sm p-4">
                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                  {scope === 'brazil' ? 'Brazil Filtered Value' : 'Filtered Value'} ({effectiveDisplayCurrency})
                </div>
                <div className="text-2xl font-bold text-gray-900 mt-1 tnum">
                  {money(totals.rev, effectiveDisplayCurrency)}
                </div>
                <div className="text-xs text-gray-500 mt-0.5 capitalize">
                  {recipient === 'producer' ? 'Producer (Col K)' : recipient === 'coproducer' ? 'Est. Coproducer (Col L)' : 'Combined Est. (BRL)'}
                </div>
              </div>
              <div className="studio-card bg-white rounded-3xl border border-gray-100 shadow-sm p-4">
                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Filtered Transactions</div>
                <div className="text-2xl font-bold text-gray-900 mt-1 tnum">{totals.orders.toLocaleString()}</div>
                <div className="text-xs text-gray-500 mt-0.5 capitalize">Status: {status === 'ALL' ? 'All' : status}</div>
              </div>
              <div className="studio-card bg-white rounded-3xl border border-gray-100 shadow-sm p-4">
                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Baseline Refund Rate</div>
                <div className="text-2xl font-bold text-gray-900 mt-1 tnum">{totals.refRate.toFixed(2)}%</div>
                <div className="text-xs text-gray-500 mt-0.5">EB prior: {data.global_refund_prior?.rate_pct ?? 3.2}% (m=25)</div>
              </div>
            </div>

            {/* Map + Ranking Panel */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7">
                <BrazilBubbleMap
                  scope={scope}
                  onScopeChange={(next) => {
                    setScope(next);
                    if (next === 'world') {
                      setSelectedState('ALL');
                      setSelectedCity('ALL');
                    }
                  }}
                  metric={metric}
                  status={status}
                  selectedState={selectedState}
                  onSelectState={(st) => {
                    setSelectedState(st);
                    setSelectedCity('ALL');
                  }}
                  stateItems={stateItems}
                  countryItems={countryItems}
                />
              </div>

              <div className="lg:col-span-5 bg-white rounded-[28px] border border-gray-100 shadow-sm p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-semibold text-gray-900">{rankingTitle}</h2>
                    <p className="text-xs text-gray-500">
                      {scope === 'brazil' && selectedState !== 'ALL'
                        ? 'Tap a city to inspect k>=5 neighborhoods.'
                        : scope === 'brazil'
                          ? 'Tap a state to view its top cities.'
                          : 'Brazil BRL kept separate from USD/FX orders.'}
                    </p>
                  </div>
                  {selectedState !== 'ALL' && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedState('ALL');
                        setSelectedCity('ALL');
                      }}
                      className="text-xs font-semibold text-violet-700 hover:underline shrink-0"
                    >
                      All States
                    </button>
                  )}
                </div>

                <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                  {rankingList.slice(0, 15).map((item, idx) => {
                    const topVal = Math.max(
                      1,
                      metric === 'revenue'
                        ? rankingList[0]?.revenue ?? 1
                        : metric === 'orders'
                          ? rankingList[0]?.orders ?? 1
                          : rankingList[0]?.ebRefundPct ?? 1,
                    );
                    const curVal =
                      metric === 'revenue' ? item.revenue : metric === 'orders' ? item.orders : item.ebRefundPct;
                    const isActive =
                      selectedState === 'ALL'
                        ? false
                        : item.label === selectedCity;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          if (scope !== 'brazil') return;
                          if (selectedState === 'ALL') {
                            setSelectedState(item.key);
                          } else {
                            setSelectedCity(isActive ? 'ALL' : item.label);
                          }
                        }}
                        className={cn(
                          'w-full text-left rounded-2xl border p-3 transition-colors',
                          isActive
                            ? 'bg-gray-900 text-white border-gray-900'
                            : 'bg-gray-50/70 hover:bg-gray-100 border-gray-200/70 text-gray-900',
                        )}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold truncate">
                            <span className={cn('font-mono mr-1.5', isActive ? 'text-[#D4F84F]' : 'text-gray-400')}>
                              {idx + 1}.
                            </span>
                            {item.label}
                          </span>
                          <span className="font-mono font-bold shrink-0 tnum">
                            {metric === 'revenue'
                              ? money(item.revenue, item.revenueCurrency)
                              : metric === 'orders'
                                ? `${item.orders.toLocaleString()} orders`
                                : `${item.ebRefundPct.toFixed(1)}% EB`}
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full rounded-full bg-gray-200/70 overflow-hidden">
                          <div
                            className={cn('h-full rounded-full', isActive ? 'bg-[#D4F84F]' : metric === 'refund_rate' ? 'bg-rose-500' : 'bg-emerald-500')}
                            style={{ width: `${Math.min(100, (curVal / topVal) * 100)}%` }}
                          />
                        </div>
                        <div className={cn('mt-1 flex items-center justify-between text-[10px] tnum', isActive ? 'text-gray-300' : 'text-gray-500')}>
                          <span>{item.orders.toLocaleString()} orders</span>
                          <span>Raw ref: {item.rawRefundPct.toFixed(1)}%</span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Neighborhood k>=5 Drilldown */}
                {selectedCity !== 'ALL' && selectedState !== 'ALL' && (
                  <div className="rounded-2xl border border-violet-200 bg-violet-50/60 p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-violet-950">
                        <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                        {selectedCity}, {selectedState} Neighborhoods (k&gt;=5)
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedCity('ALL')}
                        aria-label="Close neighborhood drilldown"
                        className="text-violet-900 hover:bg-violet-200/60 rounded-full p-1"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    {nbLoading ? (
                      <p className="text-[11px] text-violet-800">Loading neighborhoods...</p>
                    ) : nbGrouped.length === 0 ? (
                      <p className="text-[11px] text-violet-800">No neighborhood records for this filter.</p>
                    ) : (
                      <div className="space-y-1 max-h-40 overflow-y-auto text-[11px] tnum">
                        {nbGrouped.slice(0, 12).map((n) => (
                          <div key={n.name} className="flex items-center justify-between gap-2 rounded-lg bg-white/80 px-2.5 py-1.5">
                            <span className="font-medium text-gray-800 truncate">{n.name}</span>
                            <span className="text-gray-600 shrink-0">
                              {n.orders} · <strong>{money(n.rev, 'BRL')}</strong>
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            <GeographyInsightsCards data={data} />
          </>
        )}
      </div>

      {/* Mobile Centered Filter Dialog */}
      <dialog
        ref={dialogRef}
        aria-labelledby={filterTitleId}
        onClose={() => setMobileFilterOpen(false)}
        className="w-[calc(100dvw-2rem)] max-w-md rounded-3xl bg-white p-5 text-gray-900 shadow-2xl border border-gray-200 m-auto"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 id={filterTitleId} className="text-base font-bold text-gray-900">
            Geography Filters
          </h2>
          <button
            type="button"
            onClick={() => setMobileFilterOpen(false)}
            aria-label="Close geography filters"
            className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center text-gray-700"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <FilterControls prefix="mob" />
        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={resetAll}
            className="px-3 py-2 rounded-xl bg-gray-100 text-xs font-semibold text-gray-700"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={() => setMobileFilterOpen(false)}
            className="px-4 py-2 rounded-xl bg-gray-900 text-white text-xs font-semibold"
          >
            Apply Filters
          </button>
        </div>
      </dialog>
    </motion.div>
  );
}
