'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  MapPin,
  Download,
  SlidersHorizontal,
  X,
  RotateCcw,
  Coins,
  ShoppingCart,
  Percent,
  Package,
  Users,
  CheckCircle2,
  Globe2,
  Map as MapIcon,
  Layers,
  Wallet,
  BarChart3,
  ArrowLeftRight,
  Sparkles,
  CreditCard,
  PackagePlus,
} from 'lucide-react';
import {
  fetchGeography,
  fetchGeographyMonthly,
  fetchGeographyNeighborhoods,
  geographyCsvUrl,
  type GeoRow,
  type GeographyResponse,
  type NeighborhoodRow,
  type RecipientMode,
} from '../data/dashboardApi';
import { useDashboardData } from '../data/DashboardDataContext';
import { DateRangePicker } from '../components/ui/DateRangePicker';
import { money } from '../data/metrics';
import { cn } from '../lib/utils';
import { MapLibreSalesMap, type GeoMetric, type MapPointDatum } from '../components/geography/MapLibreSalesMap';
import {
  AffinityCard,
  BundlesAndFxCards,
  PaymentLatencyCard,
  PerCapitaStatesCard,
} from '../components/geography/GeographyInsightsCards';

type SubTab = 'percapita' | 'affinity' | 'payments' | 'bundles';

const STATE_FALLBACK_COORDS: Record<string, [number, number]> = {
  SP: [-23.55, -46.63], RJ: [-22.91, -43.17], MG: [-19.92, -43.94], ES: [-20.32, -40.34],
  RS: [-30.03, -51.23], SC: [-27.59, -48.55], PR: [-25.43, -49.27], DF: [-15.79, -47.88],
  GO: [-16.69, -49.26], MT: [-15.6, -56.1], MS: [-20.47, -54.62], BA: [-12.97, -38.5],
  SE: [-10.95, -37.07], AL: [-9.67, -35.74], PE: [-8.05, -34.88], PB: [-7.12, -34.86],
  RN: [-5.79, -35.21], CE: [-3.72, -38.54], PI: [-5.09, -42.8], MA: [-2.53, -44.3],
  TO: [-10.18, -48.33], PA: [-1.46, -48.5], AM: [-3.12, -60.02], RO: [-8.76, -63.9],
  AC: [-9.97, -67.81], RR: [2.82, -60.67], AP: [0.03, -51.07],
};

function computeVal(r: { currency: string; producer: number; coprod_brl: number; conv_prod_brl: number }, recipient: RecipientMode): { val: number; cur: 'BRL' | 'USD' } {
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
  const { start, end } = useDashboardData();
  const [data, setData] = useState<GeographyResponse | null>(null);
  const [monthlyRows, setMonthlyRows] = useState<Array<[string, string, string, string, string, string, number, number, number, number]> | null>(null);
  const [cityCoords, setCityCoords] = useState<Record<string, [number, number, number]>>({});
  const [worldCoords, setWorldCoords] = useState<Record<string, [number, number]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [metric, setMetric] = useState<GeoMetric>('revenue');
  const [recipient, setRecipient] = useState<RecipientMode>('producer');
  const [product, setProduct] = useState('ALL');
  const [affiliate, setAffiliate] = useState('ALL');
  const [status, setStatus] = useState('completed');
  const [country, setCountry] = useState('Brazil');
  const [selectedState, setSelectedState] = useState('ALL');
  const [selectedCity, setSelectedCity] = useState('ALL');
  const [selectedNeighborhood, setSelectedNeighborhood] = useState('ALL');
  const [showTopN, setShowTopN] = useState(5);
  const [subTab, setSubTab] = useState<SubTab>('percapita');

  const [nbRows, setNbRows] = useState<NeighborhoodRow[]>([]);
  const [nbLoading, setNbLoading] = useState(false);

  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const filterTitleId = useId();
  const initializedFromUrl = useRef(false);

  // Restore URL query state once on mount (shareable filtered links)
  useEffect(() => {
    if (initializedFromUrl.current || typeof window === 'undefined') return;
    initializedFromUrl.current = true;
    const sp = new URLSearchParams(window.location.search);
    if (sp.get('state')) setSelectedState(sp.get('state')!);
    if (sp.get('city')) setSelectedCity(sp.get('city')!);
    if (sp.get('metric') === 'orders' || sp.get('metric') === 'refund_rate') setMetric(sp.get('metric') as GeoMetric);
    if (sp.get('country')) setCountry(sp.get('country')!);
  }, []);

  useEffect(() => {
    if (!initializedFromUrl.current || typeof window === 'undefined') return;
    const sp = new URLSearchParams();
    if (country !== 'Brazil') sp.set('country', country);
    if (selectedState !== 'ALL') sp.set('state', selectedState);
    if (selectedCity !== 'ALL') sp.set('city', selectedCity);
    if (metric !== 'revenue') sp.set('metric', metric);
    const qs = sp.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}`;
    window.history.replaceState(null, '', nextUrl);
  }, [country, selectedState, selectedCity, metric]);

  // Fetch core geography + real IBGE city coordinates + world country centroids
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      fetchGeography(),
      fetch('/geo/brazil-cities.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
      fetch('/geo/world-countries.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
    ])
      .then(([geoRes, cc, wc]) => {
        if (cancelled) return;
        setData(geoRes);
        setCityCoords(cc as Record<string, [number, number, number]>);
        setWorldCoords(wc as Record<string, [number, number]>);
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

  // Fetch live monthly geo slice whenever Date Range changes
  useEffect(() => {
    if (!start && !end) {
      setMonthlyRows(null);
      return;
    }
    let cancelled = false;
    fetchGeographyMonthly(start, end)
      .then((res) => {
        if (!cancelled && res.available) setMonthlyRows(res.rows);
      })
      .catch(() => {
        if (!cancelled) setMonthlyRows(null);
      });
    return () => {
      cancelled = true;
    };
  }, [start, end]);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (mobileFilterOpen && !dlg.open) dlg.showModal();
    else if (!mobileFilterOpen && dlg.open) dlg.close();
  }, [mobileFilterOpen]);

  useEffect(() => {
    if (selectedState === 'ALL' || selectedCity === 'ALL') {
      setNbRows([]);
      setSelectedNeighborhood('ALL');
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
  const isBrazilScope = country === 'Brazil';
  const isWorldScope = country === 'ALL';
  const activeCurrency: 'BRL' | 'USD' = isBrazilScope ? 'BRL' : 'USD';
  const displayCurrency: 'BRL' | 'USD' = recipient === 'producer' ? activeCurrency : 'BRL';
  const usingDateSlice = Boolean(monthlyRows && (start || end));

  // Normalize active dataset rows (product/affiliate work on full-year geo_rows; Date Range slices monthlyRows)
  const sourceRows = useMemo<GeoRow[]>(() => {
    if (usingDateSlice && monthlyRows) {
      return monthlyRows.map(([, ctry, st, ct, stt, cur, cnt, prod, coprod, conv]) => ({
        country: ctry,
        state: st,
        city: ct,
        product: 'ALL',
        affiliate: 'ALL',
        status: stt,
        currency: cur,
        count: cnt,
        producer: prod,
        coprod_brl: coprod,
        conv_prod_brl: conv,
      }));
    }
    return data?.geo_rows ?? [];
  }, [usingDateSlice, monthlyRows, data?.geo_rows]);

  const filteredRows = useMemo(() => {
    return sourceRows.filter((r) => {
      if (!usingDateSlice && product !== 'ALL' && r.product !== product) return false;
      if (!usingDateSlice && affiliate !== 'ALL' && r.affiliate !== affiliate) return false;
      if (country !== 'ALL' && r.country !== country) return false;
      if (selectedState !== 'ALL' && r.state !== selectedState) return false;
      return true;
    });
  }, [sourceRows, usingDateSlice, product, affiliate, country, selectedState]);

  // Distinct dropdown lists
  const countryOptions = useMemo(() => {
    const s = new Map<string, number>();
    for (const r of data?.geo_rows ?? []) {
      s.set(r.country, (s.get(r.country) ?? 0) + r.count);
    }
    return Array.from(s.entries()).sort((a, b) => b[1] - a[1]);
  }, [data?.geo_rows]);

  const stateOptions = useMemo(() => {
    const s = new Set<string>();
    for (const r of data?.geo_rows ?? []) {
      if (r.country === (country === 'ALL' ? 'Brazil' : country) && r.state && r.state !== 'Unknown') {
        s.add(r.state);
      }
    }
    return Array.from(s).sort();
  }, [data?.geo_rows, country]);

  const cityOptions = useMemo(() => {
    const s = new Map<string, number>();
    for (const r of data?.geo_rows ?? []) {
      if (r.country !== (country === 'ALL' ? 'Brazil' : country)) continue;
      if (selectedState !== 'ALL' && r.state !== selectedState) continue;
      if (r.city && r.city !== 'Unknown') {
        s.set(r.city, (s.get(r.city) ?? 0) + r.count);
      }
    }
    return Array.from(s.entries()).sort((a, b) => b[1] - a[1]).slice(0, 80);
  }, [data?.geo_rows, country, selectedState]);

  const nbOptions = useMemo(() => {
    const s = new Map<string, number>();
    for (const r of nbRows) {
      if (r.currency !== 'BRL') continue;
      if (status !== 'ALL' && r.status !== status) continue;
      s.set(r.neighborhood, (s.get(r.neighborhood) ?? 0) + r.count);
    }
    const folded = new Map<string, number>();
    for (const [nb, cnt] of s.entries()) {
      if (cnt < 5 && nb !== 'Other (<5 orders)') {
        folded.set('Other (<5 orders)', (folded.get('Other (<5 orders)') ?? 0) + cnt);
      } else {
        folded.set(nb, (folded.get(nb) ?? 0) + cnt);
      }
    }
    return Array.from(folded.entries()).sort((a, b) => b[1] - a[1]);
  }, [nbRows, status]);

  // Build MapLibre real-coordinate bubbles (City-level inside Brazil; Country-level for World)
  const mapPoints = useMemo<MapPointDatum[]>(() => {
    const map = new Map<string, MapPointDatum>();
    if (isWorldScope) {
      for (const r of sourceRows) {
        if (!usingDateSlice && product !== 'ALL' && r.product !== product) continue;
        if (!usingDateSlice && affiliate !== 'ALL' && r.affiliate !== affiliate) continue;
        const coord = worldCoords[r.country];
        if (!coord) continue;
        const curInfo = computeVal(r, recipient);
        const existing = map.get(r.country) ?? {
          key: r.country,
          label: r.country,
          sublabel: r.country === 'Brazil' ? 'BRL market' : 'USD / FX market',
          country: r.country,
          lat: coord[0],
          lon: coord[1],
          orders: 0,
          revenue: 0,
          revenueCurrency: curInfo.cur,
          refunds: 0,
          completed: 0,
          rawRefundPct: 0,
          ebRefundPct: 0,
        };
        if (r.status === 'completed') existing.completed += r.count;
        if (r.status === 'refunded') existing.refunds += r.count;
        if (status === 'ALL' || r.status === status) {
          existing.orders += r.count;
          existing.revenue += curInfo.val;
        }
        map.set(r.country, existing);
      }
    } else {
      for (const r of filteredRows) {
        if (isBrazilScope && r.currency !== 'BRL') continue;
        const key = `${r.city}|${r.state}`;
        const coord = isBrazilScope
          ? (cityCoords[key] ? [cityCoords[key][0], cityCoords[key][1]] : STATE_FALLBACK_COORDS[r.state])
          : worldCoords[r.country];
        if (!coord) continue;
        const curInfo = computeVal(r, recipient);
        const existing = map.get(key) ?? {
          key,
          label: r.city,
          sublabel: isBrazilScope ? `${r.state}, Brazil` : r.country,
          stateCode: r.state,
          country: r.country,
          lat: coord[0],
          lon: coord[1],
          orders: 0,
          revenue: 0,
          revenueCurrency: curInfo.cur,
          refunds: 0,
          completed: 0,
          rawRefundPct: 0,
          ebRefundPct: 0,
        };
        if (r.status === 'completed') existing.completed += r.count;
        if (r.status === 'refunded') existing.refunds += r.count;
        if (status === 'ALL' || r.status === status) {
          existing.orders += r.count;
          existing.revenue += curInfo.val;
        }
        map.set(key, existing);
      }
    }
    const out: MapPointDatum[] = [];
    for (const item of map.values()) {
      const denom = item.completed + item.refunds;
      item.rawRefundPct = denom > 0 ? Math.round((item.refunds / denom) * 1000) / 10 : 0;
      item.ebRefundPct = Math.round(((item.refunds + priorM * priorRate) / (denom + priorM)) * 1000) / 10;
      item.revenue = Math.round(item.revenue * 100) / 100;
      if (metric === 'refund_rate' ? denom >= 5 : item.orders > 0) out.push(item);
    }
    return out.sort((a, b) =>
      metric === 'revenue'
        ? b.revenue - a.revenue
        : metric === 'orders'
          ? b.orders - a.orders
          : b.ebRefundPct - a.ebRefundPct,
    );
  }, [isWorldScope, isBrazilScope, sourceRows, filteredRows, usingDateSlice, product, affiliate, worldCoords, cityCoords, recipient, status, metric, priorM, priorRate]);

  // KPI strip totals (matches Screenshot 2: Revenue, Sales, Refund Rate)
  const totals = useMemo(() => {
    let orders = 0;
    let rev = 0;
    let comp = 0;
    let ref = 0;
    const targetRows = selectedCity !== 'ALL'
      ? filteredRows.filter((r) => r.city === selectedCity)
      : filteredRows;
    for (const r of targetRows) {
      if (isBrazilScope && r.currency !== 'BRL') continue;
      if (!isBrazilScope && !isWorldScope && r.currency !== activeCurrency) continue;
      if (isWorldScope && r.currency !== 'BRL' && recipient === 'producer') continue;
      if (r.status === 'completed') comp += r.count;
      if (r.status === 'refunded') ref += r.count;
      if (status === 'ALL' || r.status === status) {
        orders += r.count;
        rev += computeVal(r, recipient).val;
      }
    }
    if (selectedNeighborhood !== 'ALL' && nbRows.length > 0) {
      const nbMatch = nbRows.filter((n) => n.neighborhood === selectedNeighborhood && (status === 'ALL' || n.status === status));
      orders = nbMatch.reduce((s, n) => s + n.count, 0);
      rev = nbMatch.reduce((s, n) => s + (recipient === 'coproducer' ? n.coprod_brl : recipient === 'combined' ? n.producer + n.coprod_brl : n.producer), 0);
    }
    const denom = comp + ref;
    return {
      orders,
      rev: Math.round(rev * 100) / 100,
      refunds: ref,
      refundPct: denom > 0 ? (ref / denom) * 100 : 0,
    };
  }, [filteredRows, selectedCity, selectedNeighborhood, nbRows, isBrazilScope, isWorldScope, activeCurrency, recipient, status]);

  const resetAll = () => {
    setRecipient('producer');
    setProduct('ALL');
    setAffiliate('ALL');
    setStatus('completed');
    setCountry('Brazil');
    setSelectedState('ALL');
    setSelectedCity('ALL');
    setSelectedNeighborhood('ALL');
  };

  const handleSelectPoint = (pt: MapPointDatum) => {
    if (isWorldScope) {
      setCountry(pt.key);
      setSelectedState('ALL');
      setSelectedCity('ALL');
      return;
    }
    if (pt.stateCode) setSelectedState(pt.stateCode);
    setSelectedCity(pt.label === selectedCity ? 'ALL' : pt.label);
    setSelectedNeighborhood('ALL');
  };

  const FilterBarContent = ({ prefix }: { prefix: string }) => (
    <div className="space-y-2.5">
      {/* Row 1: Date Range, Product, Affiliate, Revenue Recipient, Status */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        <div className="rounded-xl border border-gray-200 bg-white px-3 py-1.5 flex flex-col justify-center">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">Date Range</span>
          <div className="mt-0.5 -ml-1 scale-[0.94] origin-left">
            <DateRangePicker />
          </div>
        </div>

        <label className="rounded-xl border border-gray-200 bg-white px-3 py-2 flex items-center gap-2.5 hover:border-violet-300 transition-colors cursor-pointer">
          <Package className="w-4 h-4 text-gray-400 shrink-0" aria-hidden="true" />
          <div className="flex-1 min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">Product</div>
            <select
              id={`geo-${prefix}-product`}
              name="product"
              disabled={usingDateSlice}
              value={product}
              onChange={(e) => setProduct(e.target.value)}
              className="w-full bg-transparent text-xs font-semibold text-gray-900 focus:outline-none disabled:text-gray-400"
            >
              <option value="ALL">{usingDateSlice ? 'All (date slice active)' : 'All Products'}</option>
              {(data?.options?.products ?? []).map((p) => (
                <option key={p.code} value={p.code}>{p.label}</option>
              ))}
            </select>
          </div>
        </label>

        <label className="rounded-xl border border-gray-200 bg-white px-3 py-2 flex items-center gap-2.5 hover:border-violet-300 transition-colors cursor-pointer">
          <Users className="w-4 h-4 text-gray-400 shrink-0" aria-hidden="true" />
          <div className="flex-1 min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">Affiliate</div>
            <select
              id={`geo-${prefix}-affiliate`}
              name="affiliate"
              disabled={usingDateSlice}
              value={affiliate}
              onChange={(e) => setAffiliate(e.target.value)}
              className="w-full bg-transparent text-xs font-semibold text-gray-900 focus:outline-none disabled:text-gray-400"
            >
              <option value="ALL">All Affiliates</option>
              {(data?.options?.affiliates ?? []).map((a) => (
                <option key={a.name} value={a.name}>{a.name}</option>
              ))}
            </select>
          </div>
        </label>

        <label className="rounded-xl border border-gray-200 bg-white px-3 py-2 flex items-center gap-2.5 hover:border-violet-300 transition-colors cursor-pointer">
          <Layers className="w-4 h-4 text-gray-400 shrink-0" aria-hidden="true" />
          <div className="flex-1 min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">Revenue Recipient</div>
            <select
              id={`geo-${prefix}-recipient`}
              name="recipient"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value as RecipientMode)}
              className="w-full bg-transparent text-xs font-semibold text-gray-900 focus:outline-none"
            >
              <option value="producer">Producer (Col K)</option>
              <option value="combined">Producer + Coproducer (Est.)</option>
              <option value="coproducer">Coproducer (Est.)</option>
            </select>
          </div>
        </label>

        <label className="rounded-xl border border-gray-200 bg-white px-3 py-2 flex items-center gap-2.5 hover:border-violet-300 transition-colors cursor-pointer">
          <CheckCircle2 className="w-4 h-4 text-gray-400 shrink-0" aria-hidden="true" />
          <div className="flex-1 min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">Status</div>
            <select
              id={`geo-${prefix}-status`}
              name="status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full bg-transparent text-xs font-semibold text-gray-900 focus:outline-none"
            >
              <option value="completed">Completed</option>
              <option value="ALL">All Statuses</option>
              <option value="overdue">Overdue</option>
              <option value="canceled">Canceled</option>
              <option value="expired">Expired</option>
              <option value="refunded">Refunded</option>
              <option value="chargeback">Chargeback</option>
            </select>
          </div>
        </label>
      </div>

      {/* Row 2: Country, State, City, Neighborhood */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <label className="rounded-xl border border-gray-200 bg-white px-3 py-2 flex items-center gap-2.5 hover:border-violet-300 transition-colors cursor-pointer">
          <Globe2 className="w-4 h-4 text-gray-400 shrink-0" aria-hidden="true" />
          <div className="flex-1 min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">Country</div>
            <select
              id={`geo-${prefix}-country`}
              name="country"
              value={country}
              onChange={(e) => {
                setCountry(e.target.value);
                setSelectedState('ALL');
                setSelectedCity('ALL');
                setSelectedNeighborhood('ALL');
              }}
              className="w-full bg-transparent text-xs font-semibold text-gray-900 focus:outline-none"
            >
              <option value="Brazil">Brazil</option>
              <option value="ALL">All Countries (World View)</option>
              {countryOptions
                .filter(([c]) => c !== 'Brazil')
                .map(([c, cnt]) => (
                  <option key={c} value={c}>{c} ({cnt})</option>
                ))}
            </select>
          </div>
        </label>

        <label className="rounded-xl border border-gray-200 bg-white px-3 py-2 flex items-center gap-2.5 hover:border-violet-300 transition-colors cursor-pointer">
          <MapIcon className="w-4 h-4 text-gray-400 shrink-0" aria-hidden="true" />
          <div className="flex-1 min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">State</div>
            <select
              id={`geo-${prefix}-state`}
              name="state"
              disabled={isWorldScope}
              value={selectedState}
              onChange={(e) => {
                setSelectedState(e.target.value);
                setSelectedCity('ALL');
                setSelectedNeighborhood('ALL');
              }}
              className="w-full bg-transparent text-xs font-semibold text-gray-900 focus:outline-none disabled:text-gray-400"
            >
              <option value="ALL">All</option>
              {stateOptions.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>
        </label>

        <label className="rounded-xl border border-gray-200 bg-white px-3 py-2 flex items-center gap-2.5 hover:border-violet-300 transition-colors cursor-pointer">
          <MapPin className="w-4 h-4 text-gray-400 shrink-0" aria-hidden="true" />
          <div className="flex-1 min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">City</div>
            <select
              id={`geo-${prefix}-city`}
              name="city"
              disabled={isWorldScope}
              value={selectedCity}
              onChange={(e) => {
                setSelectedCity(e.target.value);
                setSelectedNeighborhood('ALL');
              }}
              className="w-full bg-transparent text-xs font-semibold text-gray-900 focus:outline-none disabled:text-gray-400"
            >
              <option value="ALL">All</option>
              {cityOptions.map(([ct, cnt]) => (
                <option key={ct} value={ct}>{ct} ({cnt})</option>
              ))}
            </select>
          </div>
        </label>

        <label className="rounded-xl border border-gray-200 bg-white px-3 py-2 flex items-center gap-2.5 hover:border-violet-300 transition-colors cursor-pointer">
          <Layers className="w-4 h-4 text-gray-400 shrink-0" aria-hidden="true" />
          <div className="flex-1 min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">Neighborhood (k&gt;=5)</div>
            <select
              id={`geo-${prefix}-neighborhood`}
              name="neighborhood"
              disabled={selectedCity === 'ALL' || nbLoading}
              value={selectedNeighborhood}
              onChange={(e) => setSelectedNeighborhood(e.target.value)}
              className="w-full bg-transparent text-xs font-semibold text-gray-900 focus:outline-none disabled:text-gray-400"
            >
              <option value="ALL">{selectedCity === 'ALL' ? 'Select city first' : nbLoading ? 'Loading...' : 'All'}</option>
              {nbOptions.map(([nb, cnt]) => (
                <option key={nb} value={nb}>{nb} ({cnt})</option>
              ))}
            </select>
          </div>
        </label>
      </div>
    </div>
  );

  const subTabs: Array<{ id: SubTab; label: string; icon: typeof Users }> = [
    { id: 'percapita', label: 'Per-Capita & States', icon: Users },
    { id: 'affinity', label: 'Product Lift & AI', icon: Sparkles },
    { id: 'payments', label: 'Payment & Latency', icon: CreditCard },
    { id: 'bundles', label: 'Bundles & FX', icon: PackagePlus },
  ];

  const rankHeading = isWorldScope
    ? 'Top countries by'
    : selectedState === 'ALL'
      ? 'Top cities by'
      : `Top cities in ${selectedState} by`;
  const rankMetricWord = metric === 'revenue' ? 'revenue' : metric === 'orders' ? 'sales' : 'refund rate';

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className="pb-12"
    >
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Header with Right-Aligned Segmented Metric Control (matching Screenshot 2) */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-violet-100 text-violet-700 flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900">
                Geographic Sales Analysis
              </h1>
              <p className="text-xs text-gray-500 font-medium">
                {data?.geo_audit?.ibge_direct_match_pct
                  ? `IBGE-verified ${data.geo_audit.ibge_matched_cities} Brazilian cities (${data.geo_audit.ibge_direct_match_pct}% direct match) · real 2025 Hotmart data`
                  : 'Real 2025 Hotmart geographic sales · zero paid map APIs'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto justify-between lg:justify-end">
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline text-xs font-semibold text-gray-500">Metric:</span>
              <div
                role="group"
                aria-label="Map metric selector"
                className="flex items-center bg-white rounded-xl border border-gray-200 p-1 shadow-sm"
              >
                <button
                  type="button"
                  aria-pressed={metric === 'revenue'}
                  onClick={() => setMetric('revenue')}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors',
                    metric === 'revenue' ? 'bg-violet-100 text-violet-800' : 'text-gray-600 hover:bg-gray-50',
                  )}
                >
                  <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                  Revenue
                </button>
                <button
                  type="button"
                  aria-pressed={metric === 'orders'}
                  onClick={() => setMetric('orders')}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors',
                    metric === 'orders' ? 'bg-violet-100 text-violet-800' : 'text-gray-600 hover:bg-gray-50',
                  )}
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                  Transactions
                </button>
                <button
                  type="button"
                  aria-pressed={metric === 'refund_rate'}
                  onClick={() => setMetric('refund_rate')}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors',
                    metric === 'refund_rate' ? 'bg-violet-100 text-violet-800' : 'text-gray-600 hover:bg-gray-50',
                  )}
                >
                  <Percent className="w-3.5 h-3.5" aria-hidden="true" />
                  Refund Rate
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileFilterOpen(true)}
                className="sm:hidden inline-flex items-center gap-1.5 rounded-xl bg-white border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-800 shadow-sm"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                Filters
              </button>
              <a
                href={geographyCsvUrl({ recipient, product, affiliate, status, currency: activeCurrency })}
                aria-label="Export filtered geography CSV"
                title="Export CSV"
                className="inline-flex items-center gap-1.5 rounded-xl bg-gray-900 text-white px-3 py-2 text-xs font-semibold hover:bg-gray-800 transition-colors shadow-sm"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">CSV</span>
              </a>
            </div>
          </div>
        </div>

        {/* Desktop 2-Row Filter Bar */}
        <section aria-label="Geography filters" className="hidden sm:block space-y-2">
          <FilterBarContent prefix="desk" />
          <div className="flex items-center justify-between text-[11px] text-gray-500 px-1">
            <span>
              {usingDateSlice
                ? 'Active Date Range slices monthly city aggregates; clear Date Range to filter by Product or Affiliate.'
                : `Privacy shield active: ${data?.geo_audit?.neighborhood_buckets_suppressed_lt5?.toLocaleString() ?? 2352} rare neighborhoods (<5 orders) masked.`}
            </span>
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center gap-1 font-semibold text-violet-700 hover:underline"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              Reset filters
            </button>
          </div>
        </section>

        {loading && (
          <div className="rounded-3xl bg-white border border-gray-200 p-10 text-center text-sm text-gray-500">
            Loading MapLibre vector map, IBGE coordinates, and 2025 Hotmart analytics...
          </div>
        )}

        {!loading && (error || !data?.available) && (
          <div className="rounded-3xl bg-amber-50 border border-amber-200 p-6 text-sm text-amber-950">
            {error ?? 'Enriched Hotmart geographic columns are not available yet.'}
          </div>
        )}

        {!loading && data?.available && (
          <>
            {/* 3 KPI Cards (matching Screenshot 2 with crisp circular lavender badges) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="studio-card bg-white rounded-2xl border border-gray-200/80 shadow-sm p-4 sm:p-5 flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
                  <Wallet className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-gray-500">
                    Revenue ({displayCurrency}){recipient !== 'producer' ? ' · Est.' : ''}
                  </div>
                  <div className="text-2xl font-bold text-gray-900 tnum tracking-tight">
                    {money(totals.rev, displayCurrency)}
                  </div>
                  <div className="text-[11px] text-gray-400 capitalize">
                    {status === 'ALL' ? 'All statuses' : `${status} sales only`}
                    {selectedCity !== 'ALL' ? ` · ${selectedCity}` : selectedState !== 'ALL' ? ` · ${selectedState}` : ''}
                  </div>
                </div>
              </div>

              <div className="studio-card bg-white rounded-2xl border border-gray-200/80 shadow-sm p-4 sm:p-5 flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
                  <ShoppingCart className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-gray-500">
                    {status === 'ALL' ? 'Total Attempts' : `${status.charAt(0).toUpperCase() + status.slice(1)} Sales`}
                  </div>
                  <div className="text-2xl font-bold text-gray-900 tnum tracking-tight">
                    {totals.orders.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-gray-400">
                    {activeCurrency} records · Hotmart
                  </div>
                </div>
              </div>

              <div className="studio-card bg-white rounded-2xl border border-gray-200/80 shadow-sm p-4 sm:p-5 flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
                  <Percent className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-gray-500">Refund Rate</div>
                  <div className="text-2xl font-bold text-gray-900 tnum tracking-tight">
                    {totals.refundPct.toFixed(2)}%
                  </div>
                  <div className="text-[11px] text-gray-400 tnum">
                    {totals.refunds.toLocaleString()} refunds · EB prior {data.global_refund_prior?.rate_pct ?? 3.2}%
                  </div>
                </div>
              </div>
            </div>

            {/* Map + Numbered Top Ranking Card (matching Screenshot 2) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              <div className="lg:col-span-8">
                <MapLibreSalesMap
                  scope={isWorldScope ? 'world' : 'brazil'}
                  metric={metric}
                  status={status}
                  selectedState={selectedState}
                  selectedCity={selectedCity}
                  points={mapPoints}
                  activeCurrency={displayCurrency}
                  onSelectPoint={handleSelectPoint}
                />
              </div>

              <aside className="lg:col-span-4 bg-white rounded-[24px] border border-gray-200/80 shadow-sm p-5 flex flex-col justify-between gap-4">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-violet-600 shrink-0" aria-hidden="true" />
                      <h2 className="text-base font-bold text-gray-900">
                        {rankHeading} {rankMetricWord}
                      </h2>
                    </div>
                    {selectedState !== 'ALL' && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedState('ALL');
                          setSelectedCity('ALL');
                        }}
                        className="text-[11px] font-semibold text-violet-700 hover:underline shrink-0"
                      >
                        All BR
                      </button>
                    )}
                  </div>

                  <div className="divide-y divide-gray-100">
                    {mapPoints.slice(0, showTopN).map((item, idx) => {
                      const isSel = item.label === selectedCity;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => handleSelectPoint(item)}
                          className={cn(
                            'w-full py-3 px-2 -mx-2 rounded-xl flex items-center justify-between gap-3 text-left transition-colors',
                            isSel ? 'bg-violet-50' : 'hover:bg-gray-50',
                          )}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={cn(
                                'w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center shrink-0 tnum',
                                isSel ? 'bg-violet-600 text-white' : 'bg-violet-100 text-violet-700',
                              )}
                            >
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-gray-900 truncate">{item.label}</div>
                              <div className="text-[11px] text-gray-400 truncate">{item.sublabel}</div>
                            </div>
                          </div>
                          <div className="text-right shrink-0 tnum">
                            <div className="text-sm font-bold text-gray-900">
                              {metric === 'revenue'
                                ? money(item.revenue, item.revenueCurrency)
                                : metric === 'orders'
                                  ? item.orders.toLocaleString()
                                  : `${item.ebRefundPct.toFixed(1)}%`}
                            </div>
                            <div className="text-[11px] text-gray-400">
                              {metric === 'refund_rate'
                                ? `raw ${item.rawRefundPct.toFixed(1)}% (${item.refunds}/${item.completed + item.refunds})`
                                : `${item.orders.toLocaleString()} ${status === 'ALL' ? 'attempts' : 'completed sales'}`}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {mapPoints.length > 5 && (
                  <button
                    type="button"
                    onClick={() => setShowTopN((n) => (n === 5 ? 15 : 5))}
                    className="w-full py-2 rounded-xl bg-gray-50 hover:bg-violet-50 border border-gray-200 text-xs font-semibold text-gray-700 hover:text-violet-800 transition-colors"
                  >
                    {showTopN === 5 ? `Show Top 15 (${mapPoints.length} total)` : 'Show Top 5'}
                  </button>
                )}
              </aside>
            </div>

            {/* Clean Sub-Tabs for Deep Analytics Below Map */}
            <div className="space-y-4 pt-2">
              <div className="flex overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <div role="tablist" aria-label="Geographic deep-dive tabs" className="inline-flex items-center gap-1 rounded-2xl bg-white border border-gray-200 p-1 shadow-sm">
                  {subTabs.map((t) => {
                    const Icon = t.icon;
                    const active = subTab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSubTab(t.id)}
                        className={cn(
                          'inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors',
                          active ? 'bg-violet-600 text-white shadow-sm' : 'text-gray-600 hover:bg-gray-50',
                        )}
                      >
                        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {subTab === 'percapita' && (
                <PerCapitaStatesCard
                  data={data}
                  onSelectState={(st) => {
                    setCountry('Brazil');
                    setSelectedState(st);
                    setSelectedCity('ALL');
                    window.scrollTo({ top: 180, behavior: 'smooth' });
                  }}
                />
              )}
              {subTab === 'affinity' && <AffinityCard data={data} />}
              {subTab === 'payments' && <PaymentLatencyCard data={data} />}
              {subTab === 'bundles' && <BundlesAndFxCards data={data} />}
            </div>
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
            Geographic Filters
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
        <FilterBarContent prefix="mob" />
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
            className="px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-semibold"
          >
            Apply Filters
          </button>
        </div>
      </dialog>
    </motion.div>
  );
}
