'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';

type GeoFeature = {
  properties: Record<string, string>;
  geometry: { type: string; coordinates: unknown };
};

const CITY_HIGHLIGHTS = [
  { city: 'São Paulo', label: 'R$ 212k', lat: -23.55, lon: -46.63, r: 22, dx: 26, dy: 4, align: 'start' as const },
  { city: 'Rio de Janeiro', label: 'R$ 118k', lat: -22.91, lon: -43.17, r: 16, dx: 20, dy: 14, align: 'start' as const },
  { city: 'Brasília', label: 'R$ 69k', lat: -15.79, lon: -47.88, r: 12.5, dx: 16, dy: -6, align: 'start' as const },
  { city: 'Porto Alegre', label: 'R$ 52k', lat: -30.03, lon: -51.23, r: 11, dx: -14, dy: 16, align: 'end' as const },
  { city: 'Belo Horizonte', label: 'R$ 45k', lat: -19.92, lon: -43.94, r: 10.5, dx: 14, dy: -12, align: 'start' as const },
  { city: 'Salvador', label: 'R$ 24k', lat: -12.97, lon: -38.5, r: 8.5, dx: 12, dy: 4, align: 'start' as const },
  { city: 'Recife', label: 'R$ 24k', lat: -8.05, lon: -34.88, r: 8, dx: 12, dy: 0, align: 'start' as const },
  { city: 'Fortaleza', label: 'R$ 23k', lat: -3.72, lon: -38.54, r: 7.5, dx: 11, dy: -4, align: 'start' as const },
  { city: 'Manaus', label: 'North hub', lat: -3.12, lon: -60.02, r: 6.5, dx: 10, dy: -4, align: 'start' as const },
];

function proj(lon: number, lat: number): [number, number] {
  const minLon = -79;
  const maxLon = -29;
  const minLat = -36;
  const maxLat = 9;
  const x = ((lon - minLon) / (maxLon - minLon)) * 560;
  const y = ((maxLat - lat) / (maxLat - minLat)) * 420;
  return [x, y];
}

function geomToPath(geom: { type: string; coordinates: unknown }): string {
  const ringToD = (ring: number[][]) =>
    ring
      .map((pt, i) => {
        const [x, y] = proj(pt[0], pt[1]);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join('') + 'Z';
  if (geom.type === 'Polygon') {
    const coords = geom.coordinates as number[][][];
    return coords.map(ringToD).join('');
  }
  if (geom.type === 'MultiPolygon') {
    const coords = geom.coordinates as number[][][][];
    return coords.map((poly) => poly.map(ringToD).join('')).join('');
  }
  return '';
}

export function BrazilSlidePreview() {
  const [saFeats, setSaFeats] = useState<GeoFeature[]>([]);
  const [brFeats, setBrFeats] = useState<GeoFeature[]>([]);

  useEffect(() => {
    Promise.all([
      fetch('/geo/south-america.geojson').then((r) => (r.ok ? r.json() : { features: [] })),
      fetch('/geo/brazil-states.geojson').then((r) => (r.ok ? r.json() : { features: [] })),
    ])
      .then(([sa, br]) => {
        setSaFeats(sa.features ?? []);
        setBrFeats(br.features ?? []);
      })
      .catch(() => undefined);
  }, []);

  return (
    <div className="rounded-2xl border border-gray-200 bg-[#EEF2F6] overflow-hidden flex flex-col">
      <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-white border-b border-gray-200 text-xs">
        <div>
          <div className="font-bold text-gray-900">Real High-Res MapLibre + IBGE City Bubbles</div>
          <div className="text-[11px] text-gray-500">789 verified cities (96.9% direct match) · offline GeoJSON fallback</div>
        </div>
        <Link
          href="/geography"
          className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-violet-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-violet-700"
        >
          Live Map <ExternalLink className="w-3 h-3" aria-hidden="true" />
        </Link>
      </div>

      <div className="relative">
        <svg
          viewBox="0 0 560 420"
          className="w-full h-auto max-h-[340px] block bg-[#EEF2F6]"
          role="img"
          aria-label="High-resolution South America and Brazil sales map preview with purple city bubbles"
        >
          {saFeats.map((f, idx) => (
            <path
              key={`sa-${idx}`}
              d={geomToPath(f.geometry)}
              fill="#E2E8F0"
              stroke="#CBD5E1"
              strokeWidth={0.7}
            />
          ))}
          {brFeats.map((f, idx) => (
            <path
              key={`br-${f.properties.code ?? idx}`}
              d={geomToPath(f.geometry)}
              fill="#F8FAFC"
              stroke="#CBD5E1"
              strokeWidth={0.75}
            />
          ))}
          <text
            x={proj(-54.5, -11.5)[0]}
            y={proj(-54.5, -11.5)[1]}
            fontSize={12}
            fontWeight={700}
            fill="#94A3B8"
            letterSpacing="0.28em"
            textAnchor="middle"
          >
            BRAZIL
          </text>
          {CITY_HIGHLIGHTS.map((c) => {
            const [cx, cy] = proj(c.lon, c.lat);
            return (
              <g key={c.city}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={c.r}
                  fill="#8B5CF6"
                  fillOpacity={0.56}
                  stroke="#FFFFFF"
                  strokeWidth={1.6}
                />
                <text
                  x={cx + c.dx}
                  y={cy + c.dy}
                  textAnchor={c.align}
                  fontSize={9.5}
                  fontWeight={700}
                  fill="#1E1B4B"
                  stroke="#FFFFFF"
                  strokeWidth={2.5}
                  style={{ paintOrder: 'stroke fill' }}
                >
                  {c.city}
                </text>
                <text
                  x={cx + c.dx}
                  y={cy + c.dy + 10.5}
                  textAnchor={c.align}
                  fontSize={8.5}
                  fontWeight={600}
                  fill="#6D28D9"
                  stroke="#FFFFFF"
                  strokeWidth={2.2}
                  style={{ paintOrder: 'stroke fill' }}
                >
                  {c.label}
                </text>
              </g>
            );
          })}
        </svg>

        <div className="absolute left-3 bottom-3 rounded-xl bg-white/95 border border-gray-200 px-3 py-2 text-[10px] shadow-sm space-y-1">
          <div className="font-bold text-gray-800">Revenue (BRL)</div>
          <div className="flex items-center gap-2 text-gray-600 tnum">
            <span className="w-2.5 h-2.5 rounded-full bg-violet-500/60" /> R$ 25k
            <span className="w-3.5 h-3.5 rounded-full bg-violet-500/60" /> R$ 100k
            <span className="w-4.5 h-4.5 rounded-full bg-violet-500/60" /> R$ 200k+
          </div>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-1.5 px-3 py-2 bg-white border-t border-gray-200 text-[10px] tnum text-center">
        <div className="rounded-lg bg-violet-50 py-1"><strong className="text-violet-900">DF</strong> <span className="text-violet-700">104.4 / 1M (3.33x)</span></div>
        <div className="rounded-lg bg-violet-50 py-1"><strong className="text-violet-900">RS</strong> <span className="text-violet-700">50.1 / 1M (1.60x)</span></div>
        <div className="rounded-lg bg-gray-50 py-1"><strong className="text-gray-900">SP</strong> <span className="text-gray-600">R$211.6k (871)</span></div>
        <div className="rounded-lg bg-gray-50 py-1"><strong className="text-gray-900">RJ</strong> <span className="text-gray-600">R$118.4k (440)</span></div>
      </div>
    </div>
  );
}
