'use client';

import React from 'react';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { BRAZIL_STATES, BRAZIL_VIEWBOX } from '../geography/brazilPaths';

const TOP_STATE_DATA: Record<string, { orders: number; label: string; r: number }> = {
  SP: { orders: 1963, label: 'R$457k', r: 27 },
  RJ: { orders: 697, label: 'R$171k', r: 17 },
  MG: { orders: 581, label: 'R$134k', r: 15 },
  RS: { orders: 545, label: 'R$122k', r: 14 },
  PR: { orders: 378, label: 'R$91k', r: 12 },
  DF: { orders: 294, label: 'R$69k', r: 11 },
  SC: { orders: 268, label: 'R$63k', r: 10 },
  BA: { orders: 222, label: 'R$51k', r: 9.5 },
  GO: { orders: 192, label: 'R$44k', r: 8.5 },
  CE: { orders: 187, label: 'R$37k', r: 8 },
};

export function BrazilSlidePreview() {
  return (
    <div className="rounded-2xl border border-gray-200 bg-[#F8FAFC] p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 text-xs">
        <div>
          <div className="font-bold text-gray-900">Brazil Completed BRL Distribution (27 States)</div>
          <div className="text-[11px] text-gray-500">Offline IBGE-derived polygons (11.1 KB, zero paid map tiles)</div>
        </div>
        <Link
          href="/geography"
          className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-gray-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-gray-800"
        >
          Live Map <ExternalLink className="w-3 h-3" aria-hidden="true" />
        </Link>
      </div>
      <svg
        viewBox={BRAZIL_VIEWBOX}
        className="w-full h-auto max-h-[300px] mx-auto block"
        role="img"
        aria-label="Vector preview of Brazil sales by state"
      >
        {BRAZIL_STATES.map((st) => {
          const d = TOP_STATE_DATA[st.code];
          return (
            <path
              key={st.code}
              d={st.d}
              fill={d ? '#10B981' : '#E2E8F0'}
              fillOpacity={d ? Math.min(0.32, 0.1 + (d.r / 27) * 0.22) : 0.7}
              stroke="#FFFFFF"
              strokeWidth={1}
            />
          );
        })}
        {BRAZIL_STATES.map((st) => {
          const d = TOP_STATE_DATA[st.code];
          if (!d) return null;
          return (
            <g key={`sb-${st.code}`}>
              <circle cx={st.cx} cy={st.cy} r={d.r} fill="#10B981" fillOpacity={0.78} stroke="#FFFFFF" strokeWidth={1.5} />
              <text
                x={st.cx}
                y={st.cy + 3.5}
                textAnchor="middle"
                fontSize={d.r >= 14 ? 9.5 : 8}
                fontWeight={800}
                fill="#0F172A"
                stroke="#FFFFFF"
                strokeWidth={2.4}
                style={{ paintOrder: 'stroke fill' }}
              >
                {st.code}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="grid grid-cols-5 gap-1.5 text-[10px] tnum">
        {Object.entries(TOP_STATE_DATA).slice(0, 5).map(([code, d]) => (
          <div key={code} className="rounded-lg bg-white border border-gray-200 px-2 py-1 text-center">
            <div className="font-bold text-gray-900">{code}</div>
            <div className="text-emerald-800 font-semibold">{d.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
