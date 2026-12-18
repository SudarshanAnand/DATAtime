'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Plus, Minus, LocateFixed, Layers, ShoppingCart, Coins, Percent } from 'lucide-react';
import { money } from '../../data/metrics';
import { cn } from '../../lib/utils';

export type GeoMetric = 'revenue' | 'orders' | 'refund_rate';
export type MapRenderMode = 'bubbles' | 'heatmap';

export type MapPointDatum = {
  key: string;
  label: string;
  sublabel?: string;
  stateCode?: string;
  country: string;
  lat: number;
  lon: number;
  orders: number;
  revenue: number;
  revenueCurrency: 'BRL' | 'USD';
  refunds: number;
  completed: number;
  rawRefundPct: number;
  ebRefundPct: number;
};

const POSITRON_STYLE = 'https://tiles.openfreemap.org/styles/positron';

const OFFLINE_STYLE = {
  version: 8 as const,
  name: 'DATAtime Offline South America',
  sources: {},
  layers: [
    {
      id: 'background',
      type: 'background' as const,
      paint: { 'background-color': '#EEF2F6' },
    },
  ],
};

const BUBBLE_COLORS: Record<string, string> = {
  completed: '#8B5CF6',
  ALL: '#8B5CF6',
  refunded: '#EF4444',
  canceled: '#F97316',
  overdue: '#F59E0B',
  expired: '#64748B',
  chargeback: '#7C3AED',
};

const STATE_CENTERS: Record<string, [number, number, number]> = {
  SP: [-48.6, -22.2, 5.7], RJ: [-42.9, -22.3, 6.7], MG: [-44.5, -18.5, 5.4],
  ES: [-40.5, -19.6, 6.8], RS: [-53.3, -30.0, 5.7], SC: [-50.5, -27.2, 6.2],
  PR: [-51.5, -24.7, 5.9], DF: [-47.88, -15.79, 8.2], GO: [-49.6, -16.0, 5.6],
  MT: [-55.9, -12.8, 4.9], MS: [-54.8, -20.4, 5.5], BA: [-41.7, -12.5, 5.4],
  SE: [-37.4, -10.6, 7.2], AL: [-36.6, -9.6, 7.2], PE: [-37.6, -8.3, 6.2],
  PB: [-36.6, -7.1, 6.9], RN: [-36.6, -5.8, 6.9], CE: [-39.4, -5.2, 6.0],
  PI: [-42.8, -7.3, 5.6], MA: [-45.2, -5.0, 5.4], TO: [-48.3, -10.2, 5.6],
  PA: [-52.6, -3.9, 4.6], AM: [-64.5, -3.8, 4.4], RO: [-63.1, -10.9, 5.8],
  AC: [-70.5, -9.2, 6.1], RR: [-61.4, 2.0, 5.9], AP: [-51.8, 1.4, 6.0],
};

function fmtCompactMoney(v: number, cur: 'BRL' | 'USD'): string {
  const sym = cur === 'BRL' ? 'R$ ' : '$';
  if (v >= 1_000_000) return `${sym}${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `${sym}${Math.round(v / 1_000).toLocaleString()}k`;
  return `${sym}${Math.round(v).toLocaleString()}`;
}

export function MapLibreSalesMap({
  scope,
  metric,
  status,
  selectedState,
  selectedCity,
  points,
  activeCurrency,
  onSelectPoint,
}: {
  scope: 'brazil' | 'world';
  metric: GeoMetric;
  status: string;
  selectedState: string;
  selectedCity: string;
  points: MapPointDatum[];
  activeCurrency: 'BRL' | 'USD';
  onSelectPoint: (pt: MapPointDatum) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapRef = useRef<any>(null);
  const [mapReady, setMapReady] = useState(false);
  const [offlineFallback, setOfflineFallback] = useState(false);
  const [renderMode, setRenderMode] = useState<MapRenderMode>('bubbles');
  const [tooltip, setTooltip] = useState<{ pt: MapPointDatum; x: number; y: number } | null>(null);
  const onSelectRef = useRef(onSelectPoint);
  onSelectRef.current = onSelectPoint;

  const bubbleColor = BUBBLE_COLORS[status] ?? '#8B5CF6';

  const maxVal = useMemo(() => {
    let m = 0;
    for (const p of points) {
      const v = metric === 'revenue' ? p.revenue : metric === 'orders' ? p.orders : p.ebRefundPct;
      if (v > m) m = v;
    }
    return m || 1;
  }, [points, metric]);

  const geojson = useMemo(() => {
    const sorted = [...points].sort((a, b) => b.revenue - a.revenue);
    return {
      type: 'FeatureCollection' as const,
      features: sorted.map((p, idx) => {
        const val = metric === 'revenue' ? p.revenue : metric === 'orders' ? p.orders : p.ebRefundPct;
        const norm = Math.max(0, Math.min(1, val / maxVal));
        const radius = Math.round(7 + Math.sqrt(norm) * 29);
        const valText =
          metric === 'revenue'
            ? fmtCompactMoney(p.revenue, p.revenueCurrency)
            : metric === 'orders'
              ? `${p.orders.toLocaleString()} sales`
              : `${p.ebRefundPct.toFixed(1)}% ref`;
        const showLabel = idx < 18 || p.label === selectedCity || p.revenue >= maxVal * 0.08;
        return {
          type: 'Feature' as const,
          geometry: { type: 'Point' as const, coordinates: [p.lon, p.lat] as [number, number] },
          properties: {
            key: p.key,
            label: p.label,
            sublabel: p.sublabel ?? '',
            stateCode: p.stateCode ?? '',
            country: p.country,
            orders: p.orders,
            revenue: p.revenue,
            revenueCurrency: p.revenueCurrency,
            refunds: p.refunds,
            completed: p.completed,
            rawRefundPct: p.rawRefundPct,
            ebRefundPct: p.ebRefundPct,
            radius,
            weight: Math.max(0.05, norm),
            labelText: showLabel ? `${p.label}\n${valText}` : '',
            isSelected: p.label === selectedCity ? 1 : 0,
            priority: idx,
          },
        };
      }),
    };
  }, [points, metric, maxVal, selectedCity]);

  const legendSteps = useMemo(() => {
    if (metric === 'orders') {
      const m = Math.max(10, Math.round(maxVal));
      return [
        { label: `${Math.round(m * 0.08).toLocaleString()}`, r: 6 },
        { label: `${Math.round(m * 0.35).toLocaleString()}`, r: 10 },
        { label: `${m.toLocaleString()}+`, r: 15 },
      ];
    }
    if (metric === 'refund_rate') {
      return [
        { label: '2%', r: 6 },
        { label: '5%', r: 10 },
        { label: '10%+', r: 15 },
      ];
    }
    if (activeCurrency === 'USD') {
      return [
        { label: '$200', r: 6 },
        { label: '$600', r: 10 },
        { label: '$1,300+', r: 15 },
      ];
    }
    const top = Math.max(10000, Math.round(maxVal / 10000) * 10000);
    return [
      { label: fmtCompactMoney(top * 0.1, 'BRL'), r: 6 },
      { label: fmtCompactMoney(top * 0.45, 'BRL'), r: 10 },
      { label: `${fmtCompactMoney(top, 'BRL')}+`, r: 15 },
    ];
  }, [metric, maxVal, activeCurrency]);

  // Mount MapLibre GL once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    let disposed = false;
    let fellBack = false;

    const addDataLayers = async (
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      map: any,
      includeOfflinePolygons: boolean,
    ) => {
      if (disposed || !map.getStyle()) return;

      if (includeOfflinePolygons && !map.getSource('offline-sa')) {
        try {
          const saRes = await fetch('/geo/south-america.geojson');
          if (saRes.ok && !disposed) {
            const saData = await saRes.json();
            map.addSource('offline-sa', { type: 'geojson', data: saData });
            map.addLayer({
              id: 'offline-sa-fill',
              type: 'fill',
              source: 'offline-sa',
              paint: { 'fill-color': '#E2E8F0', 'fill-opacity': 0.85 },
            });
            map.addLayer({
              id: 'offline-sa-line',
              type: 'line',
              source: 'offline-sa',
              paint: { 'line-color': '#CBD5E1', 'line-width': 0.8 },
            });
          }
        } catch {
          // ignore
        }
      }

      if (!map.getSource('br-states')) {
        try {
          const brRes = await fetch('/geo/brazil-states.geojson');
          if (brRes.ok && !disposed) {
            const brData = await brRes.json();
            map.addSource('br-states', { type: 'geojson', data: brData });
            map.addLayer({
              id: 'br-states-fill',
              type: 'fill',
              source: 'br-states',
              paint: {
                'fill-color': includeOfflinePolygons ? '#F8FAFC' : '#7C3AED',
                'fill-opacity': includeOfflinePolygons ? 0.96 : 0.0,
              },
            });
            map.addLayer({
              id: 'br-states-line',
              type: 'line',
              source: 'br-states',
              paint: {
                'line-color': '#CBD5E1',
                'line-width': includeOfflinePolygons ? 0.9 : 0.65,
                'line-opacity': 0.85,
              },
            });
          }
        } catch {
          // ignore
        }
      }

      if (!map.getSource('sales-points')) {
        map.addSource('sales-points', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });
      }

      if (!map.getLayer('sales-heat')) {
        map.addLayer({
          id: 'sales-heat',
          type: 'heatmap',
          source: 'sales-points',
          layout: { visibility: 'none' },
          paint: {
            'heatmap-weight': ['get', 'weight'],
            'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 2, 0.9, 8, 2.2],
            'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 2, 18, 6, 36, 9, 48],
            'heatmap-opacity': 0.78,
            'heatmap-color': [
              'interpolate', ['linear'], ['heatmap-density'],
              0, 'rgba(139, 92, 246, 0)',
              0.2, 'rgba(196, 181, 253, 0.55)',
              0.5, 'rgba(139, 92, 246, 0.75)',
              0.8, 'rgba(109, 40, 217, 0.88)',
              1, 'rgba(46, 16, 101, 0.95)',
            ],
          },
        });
      }

      if (!map.getLayer('sales-bubbles')) {
        map.addLayer({
          id: 'sales-bubbles',
          type: 'circle',
          source: 'sales-points',
          paint: {
            'circle-radius': ['get', 'radius'],
            'circle-color': bubbleColor,
            'circle-opacity': ['case', ['==', ['get', 'isSelected'], 1], 0.88, 0.56],
            'circle-stroke-width': ['case', ['==', ['get', 'isSelected'], 1], 2.5, 1.5],
            'circle-stroke-color': ['case', ['==', ['get', 'isSelected'], 1], '#4C1D95', '#FFFFFF'],
          },
        });
      }

      if (!map.getLayer('sales-labels')) {
        map.addLayer({
          id: 'sales-labels',
          type: 'symbol',
          source: 'sales-points',
          filter: ['!=', ['get', 'labelText'], ''],
          layout: {
            'text-field': ['get', 'labelText'],
            'text-font': ['Noto Sans Regular'],
            'text-size': 11,
            'text-offset': [0, 0],
            'text-variable-anchor': ['right', 'left', 'bottom', 'top'],
            'text-radial-offset': ['+', ['/', ['get', 'radius'], 11], 0.45],
            'text-justify': 'auto',
            'symbol-sort-key': ['get', 'priority'],
            'text-allow-overlap': false,
          },
          paint: {
            'text-color': '#1E1B4B',
            'text-halo-color': 'rgba(255,255,255,0.95)',
            'text-halo-width': 2.0,
          },
        });
      }

      map.on('mouseenter', 'sales-bubbles', () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', 'sales-bubbles', () => {
        map.getCanvas().style.cursor = '';
        setTooltip(null);
      });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      map.on('mousemove', 'sales-bubbles', (e: any) => {
        const feat = e.features?.[0];
        if (!feat) return;
        const p = feat.properties;
        const coords = feat.geometry.coordinates;
        const ptPx = map.project(coords);
        setTooltip({
          x: ptPx.x,
          y: ptPx.y,
          pt: {
            key: String(p.key),
            label: String(p.label),
            sublabel: String(p.sublabel || ''),
            stateCode: String(p.stateCode || ''),
            country: String(p.country || 'Brazil'),
            lat: coords[1],
            lon: coords[0],
            orders: Number(p.orders),
            revenue: Number(p.revenue),
            revenueCurrency: p.revenueCurrency === 'USD' ? 'USD' : 'BRL',
            refunds: Number(p.refunds),
            completed: Number(p.completed),
            rawRefundPct: Number(p.rawRefundPct),
            ebRefundPct: Number(p.ebRefundPct),
          },
        });
      });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      map.on('click', 'sales-bubbles', (e: any) => {
        const feat = e.features?.[0];
        if (!feat) return;
        const p = feat.properties;
        const coords = feat.geometry.coordinates;
        onSelectRef.current({
          key: String(p.key),
          label: String(p.label),
          sublabel: String(p.sublabel || ''),
          stateCode: String(p.stateCode || ''),
          country: String(p.country || 'Brazil'),
          lat: coords[1],
          lon: coords[0],
          orders: Number(p.orders),
          revenue: Number(p.revenue),
          revenueCurrency: p.revenueCurrency === 'USD' ? 'USD' : 'BRL',
          refunds: Number(p.refunds),
          completed: Number(p.completed),
          rawRefundPct: Number(p.rawRefundPct),
          ebRefundPct: Number(p.ebRefundPct),
        });
      });

      setMapReady(true);
    };

    import('maplibre-gl').then((maplibregl) => {
      if (disposed || !containerRef.current) return;
      maplibregl.setWorkerUrl('/geo/maplibre-gl-worker.mjs');
      const map = new maplibregl.Map({
        container: containerRef.current,
        style: POSITRON_STYLE,
        center: [-50.5, -15.5],
        zoom: 3.35,
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
      });
      mapRef.current = map;

      const triggerFallback = () => {
        if (fellBack || disposed) return;
        fellBack = true;
        setOfflineFallback(true);
        map.setStyle(OFFLINE_STYLE);
        map.once('styledata', () => {
          void addDataLayers(map, true);
        });
      };

      const styleTimer = window.setTimeout(() => {
        if (!map.isStyleLoaded()) triggerFallback();
      }, 7500);

      map.on('load', () => {
        window.clearTimeout(styleTimer);
        if (!fellBack) {
          void addDataLayers(map, false);
        }
      });

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      map.on('error', (ev: any) => {
        const msg = String(ev?.error?.message ?? ev?.message ?? '');
        if (msg.toLowerCase().includes('worker')) {
          return;
        }
        if (!map.isStyleLoaded() && !fellBack && (ev?.sourceId === undefined || msg.includes('Failed to fetch') || msg.includes('style'))) {
          window.clearTimeout(styleTimer);
          triggerFallback();
        }
      });
    });

    return () => {
      disposed = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push GeoJSON updates + style changes
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;
    const src = map.getSource('sales-points');
    if (src) src.setData(geojson);
    if (map.getLayer('sales-bubbles')) {
      map.setPaintProperty('sales-bubbles', 'circle-color', bubbleColor);
      map.setLayoutProperty('sales-bubbles', 'visibility', renderMode === 'bubbles' ? 'visible' : 'none');
    }
    if (map.getLayer('sales-labels')) {
      map.setLayoutProperty('sales-labels', 'visibility', renderMode === 'bubbles' ? 'visible' : 'none');
    }
    if (map.getLayer('sales-heat')) {
      map.setLayoutProperty('sales-heat', 'visibility', renderMode === 'heatmap' ? 'visible' : 'none');
    }
    if (map.getLayer('br-states-fill')) {
      if (offlineFallback) {
        map.setPaintProperty('br-states-fill', 'fill-color', [
          'case',
          ['==', ['get', 'code'], selectedState],
          '#EDE9FE',
          '#F8FAFC',
        ]);
        map.setPaintProperty('br-states-fill', 'fill-opacity', 0.96);
      } else {
        map.setPaintProperty('br-states-fill', 'fill-color', '#7C3AED');
        map.setPaintProperty('br-states-fill', 'fill-opacity', [
          'case',
          ['==', ['get', 'code'], selectedState],
          0.14,
          0.0,
        ]);
      }
    }
    if (map.getLayer('br-states-line')) {
      map.setPaintProperty('br-states-line', 'line-color', [
        'case',
        ['==', ['get', 'code'], selectedState],
        '#7C3AED',
        '#CBD5E1',
      ]);
      map.setPaintProperty('br-states-line', 'line-width', [
        'case',
        ['==', ['get', 'code'], selectedState],
        1.8,
        0.7,
      ]);
    }
  }, [mapReady, geojson, bubbleColor, renderMode, selectedState, offlineFallback]);

  // Smooth flyTo on scope / state / city change
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;
    setTooltip(null);
    if (scope === 'world') {
      map.flyTo({ center: [-15, 16], zoom: 1.35, duration: 700 });
      return;
    }
    if (selectedCity !== 'ALL') {
      const target = points.find((p) => p.label === selectedCity);
      if (target) {
        map.flyTo({ center: [target.lon, target.lat], zoom: 8.0, duration: 850 });
        return;
      }
    }
    if (selectedState !== 'ALL' && STATE_CENTERS[selectedState]) {
      const [lon, lat, zoom] = STATE_CENTERS[selectedState];
      map.flyTo({ center: [lon, lat], zoom, duration: 750 });
      return;
    }
    map.flyTo({ center: [-50.5, -15.5], zoom: 3.35, duration: 700 });
  }, [mapReady, scope, selectedState, selectedCity, points]);

  const handleZoom = (delta: number) => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ zoom: Math.max(1, Math.min(13, map.getZoom() + delta)), duration: 220 });
  };

  const handleReset = () => {
    const map = mapRef.current;
    if (!map) return;
    if (scope === 'world') map.flyTo({ center: [-15, 16], zoom: 1.35, duration: 550 });
    else map.flyTo({ center: [-50.5, -15.5], zoom: 3.35, duration: 550 });
  };

  // Clamp tooltip inside map frame
  const tipStyle = useMemo(() => {
    if (!tooltip || !containerRef.current) return undefined;
    const w = containerRef.current.clientWidth || 680;
    const h = containerRef.current.clientHeight || 480;
    const placeLeft = tooltip.x > w * 0.56;
    const left = placeLeft ? Math.max(12, tooltip.x - 236) : Math.min(w - 232, tooltip.x + 16);
    const top = Math.max(12, Math.min(h - 140, tooltip.y - 52));
    return { left, top };
  }, [tooltip]);

  return (
    <div className="relative rounded-[24px] border border-gray-200/80 bg-[#EEF2F6] shadow-sm overflow-hidden">
      <div
        ref={containerRef}
        className="w-full h-[460px] sm:h-[520px]"
        aria-label="Interactive MapLibre GL geographic sales map"
      />

      {/* Top-left Bubbles / Heatmap toggle */}
      <div className="absolute left-3.5 top-3.5 z-10 flex items-center gap-1 rounded-xl bg-white/95 backdrop-blur-sm border border-gray-200 p-1 shadow-sm">
        <button
          type="button"
          onClick={() => setRenderMode('bubbles')}
          aria-pressed={renderMode === 'bubbles'}
          className={cn(
            'px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors',
            renderMode === 'bubbles' ? 'bg-violet-600 text-white shadow-sm' : 'text-gray-700 hover:bg-gray-100',
          )}
        >
          Bubbles
        </button>
        <button
          type="button"
          onClick={() => setRenderMode('heatmap')}
          aria-pressed={renderMode === 'heatmap'}
          className={cn(
            'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors',
            renderMode === 'heatmap' ? 'bg-violet-600 text-white shadow-sm' : 'text-gray-700 hover:bg-gray-100',
          )}
        >
          <Layers className="w-3 h-3" aria-hidden="true" />
          Heatmap
        </button>
      </div>

      {/* Top-right Zoom Controls (matching Screenshot 2) */}
      <div className="absolute right-3.5 top-3.5 z-10 flex flex-col gap-1">
        <button
          type="button"
          onClick={() => handleZoom(0.9)}
          aria-label="Zoom in map"
          className="w-9 h-9 rounded-xl bg-white/95 border border-gray-200 shadow-sm flex items-center justify-center text-gray-800 hover:bg-gray-50 transition-colors"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => handleZoom(-0.9)}
          aria-label="Zoom out map"
          className="w-9 h-9 rounded-xl bg-white/95 border border-gray-200 shadow-sm flex items-center justify-center text-gray-800 hover:bg-gray-50 transition-colors"
        >
          <Minus className="w-4 h-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={handleReset}
          aria-label="Reset map view"
          title="Reset view"
          className="w-9 h-9 rounded-xl bg-white/95 border border-gray-200 shadow-sm flex items-center justify-center text-gray-700 hover:bg-gray-50 transition-colors"
        >
          <LocateFixed className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Floating Bubble-Anchored Tooltip Card (matching Screenshot 2) */}
      {tooltip && tipStyle && (
        <div
          style={tipStyle}
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute z-20 w-[220px] rounded-2xl bg-white border border-gray-200 shadow-xl p-3.5 text-xs space-y-2"
        >
          <div>
            <div className="font-bold text-gray-900 leading-tight">{tooltip.pt.label}</div>
            {tooltip.pt.sublabel && (
              <div className="text-[10px] text-gray-500">{tooltip.pt.sublabel}</div>
            )}
          </div>
          <div className="space-y-1.5 tnum text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-gray-600">
                <Coins className="w-3.5 h-3.5 text-violet-600" aria-hidden="true" />
                Revenue
              </span>
              <strong className="text-gray-900">{money(tooltip.pt.revenue, tooltip.pt.revenueCurrency)}</strong>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-gray-600">
                <ShoppingCart className="w-3.5 h-3.5 text-violet-600" aria-hidden="true" />
                {status === 'ALL' ? 'Attempts' : 'Sales'}
              </span>
              <strong className="text-gray-900">{tooltip.pt.orders.toLocaleString()}</strong>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-gray-600">
                <Percent className="w-3.5 h-3.5 text-violet-600" aria-hidden="true" />
                Refund Rate
              </span>
              <strong className="text-gray-900">
                {tooltip.pt.ebRefundPct.toFixed(1)}%
                <span className="font-normal text-gray-400"> ({tooltip.pt.rawRefundPct.toFixed(1)}%)</span>
              </strong>
            </div>
          </div>
          <div className="pt-1 border-t border-gray-100 text-[10px] text-violet-700 font-medium">
            Click bubble to zoom &amp; drill down
          </div>
        </div>
      )}

      {/* Floating Bottom-Left Bubble Size Legend Card (matching Screenshot 2) */}
      {renderMode === 'bubbles' && (
        <div className="absolute left-3.5 bottom-3.5 z-10 rounded-2xl bg-white/95 backdrop-blur-sm border border-gray-200 shadow-sm px-3.5 py-2.5 text-[11px] space-y-1.5">
          <div className="font-semibold text-gray-800">
            {metric === 'revenue'
              ? `Revenue (${activeCurrency}) - Bubble Size`
              : metric === 'orders'
                ? 'Transactions - Bubble Size'
                : 'EB Refund Rate - Bubble Size'}
          </div>
          <div className="space-y-1">
            {legendSteps.map((s) => (
              <div key={s.label} className="flex items-center gap-2.5 tnum text-gray-600">
                <span className="w-8 flex items-center justify-center">
                  <span
                    className="rounded-full inline-block border border-white/70"
                    style={{
                      width: s.r * 1.45,
                      height: s.r * 1.45,
                      backgroundColor: bubbleColor,
                      opacity: 0.65,
                    }}
                  />
                </span>
                <span>{s.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Minimal attribution pill */}
      <div className="absolute right-2.5 bottom-2 z-10 rounded-md bg-white/80 px-2 py-0.5 text-[9px] text-gray-500">
        {offlineFallback ? 'Offline IBGE + Natural Earth GeoJSON' : '© OpenFreeMap · © OpenStreetMap · IBGE'}
      </div>
    </div>
  );
}
