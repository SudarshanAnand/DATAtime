'use client';

import React, { useMemo, useState } from 'react';
import {
  HOTMART_BRL_STATUSES,
  HOTMART_BRL_TIERS,
  MONTHLY_FALLBACK,
} from './presentationData';

const fmtBrl = (v: number, compact = false) => {
  if (compact && Math.abs(v) >= 1000) {
    return `R$${(v / 1000).toFixed(1)}k`;
  }
  return `R$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export function HeroCoverArt() {
  return (
    <svg
      viewBox="0 0 420 260"
      className="w-full h-auto max-w-[420px] select-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="presGlowLime" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#D4F84F" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#D4F84F" stopOpacity="0.02" />
        </linearGradient>
        <linearGradient id="presGlowLav" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#BDB2FA" stopOpacity="0.30" />
          <stop offset="100%" stopColor="#BDB2FA" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <rect x="8" y="8" width="404" height="244" rx="28" fill="#181924" stroke="rgba(255,255,255,0.09)" />
      {/* Subtle grid */}
      {[56, 104, 152, 200].map((y) => (
        <line key={y} x1="32" x2="388" y1={y} y2={y} stroke="rgba(255,255,255,0.06)" strokeDasharray="3 5" />
      ))}
      {/* Monthly silhouette bars (real 2025 Hotmart BRL proportions) */}
      {[184, 36, 5, 163, 6, 245, 43, 82, 211, 120, 262, 122].map((val, idx) => {
        const h = Math.max(6, (val / 262) * 145);
        const x = 38 + idx * 29;
        const isPeak = idx === 5 || idx === 10;
        const isMay = idx === 4;
        return (
          <g key={idx}>
            <rect
              x={x}
              y={212 - h}
              width="17"
              height={h}
              rx="5"
              fill={isPeak ? '#D4F84F' : isMay ? '#F36A35' : 'rgba(189,178,250,0.45)'}
            />
          </g>
        );
      })}
      {/* Trend wave overlay */}
      <path
        d="M 46 155 C 95 190, 120 120, 163 145 S 225 65, 275 110 S 335 45, 368 95"
        fill="none"
        stroke="url(#presGlowLime)"
        strokeWidth="12"
        strokeLinecap="round"
      />
      <path
        d="M 46 155 C 95 190, 120 120, 163 145 S 225 65, 275 110 S 335 45, 368 95"
        fill="none"
        stroke="#D4F84F"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="192" cy="75" r="5" fill="#F36A35" stroke="#181924" strokeWidth="2" />
      <circle cx="337" cy="68" r="5" fill="#D4F84F" stroke="#181924" strokeWidth="2" />
      <rect x="28" y="26" width="142" height="24" rx="12" fill="url(#presGlowLav)" stroke="rgba(189,178,250,0.3)" />
      <text x="42" y="42" className="fill-[#E4E4E7] text-[10px] font-mono font-semibold">
        2025: 90,757 rows
      </text>
      <text x="38" y="233" className="fill-gray-400 text-[9px] font-mono">
        Jan
      </text>
      <text x="155" y="233" className="fill-[#F36A35] text-[9px] font-mono font-bold">
        May
      </text>
      <text x="184" y="233" className="fill-[#D4F84F] text-[9px] font-mono font-bold">
        Jun
      </text>
      <text x="329" y="233" className="fill-[#D4F84F] text-[9px] font-mono font-bold">
        Nov
      </text>
      <text x="358" y="233" className="fill-gray-400 text-[9px] font-mono">
        Dec
      </text>
    </svg>
  );
}

export function SpreadsheetVsDatatimeSvg() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-rose-800">
            Common Spreadsheet Mistakes
          </span>
          <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-rose-100 text-rose-900">
            Wrong math
          </span>
        </div>
        <div className="space-y-2.5 text-xs text-rose-950">
          <div className="rounded-xl bg-white border border-rose-200 p-3 flex items-center justify-between gap-2">
            <span>Meta Value + Hotmart BRL</span>
            <span className="font-mono font-bold text-rose-700 tnum line-through">R$2.38M</span>
          </div>
          <div className="rounded-xl bg-white border border-rose-200 p-3 flex items-center justify-between gap-2">
            <span>Hotmart BRL + USD in one column</span>
            <span className="font-mono font-bold text-rose-700 tnum">Mixed units</span>
          </div>
          <div className="rounded-xl bg-white border border-rose-200 p-3 flex items-center justify-between gap-2">
            <span>Sum of 365 daily IG Reach rows</span>
            <span className="font-mono font-bold text-rose-700 tnum">Double-counted</span>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-900">
            DATAtime Enforced Boundaries
          </span>
          <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-[#1D1F38] text-[#D4F84F]">
            Audited rules
          </span>
        </div>
        <div className="space-y-2.5 text-xs text-emerald-950">
          <div className="rounded-xl bg-white border border-emerald-200 p-3 flex items-center justify-between gap-2">
            <span>Meta Value (attributed only)</span>
            <span className="font-mono font-bold text-emerald-800 tnum">R$899,829.07</span>
          </div>
          <div className="rounded-xl bg-white border border-emerald-200 p-3 flex items-center justify-between gap-2">
            <span>Hotmart BRL / USD kept separate</span>
            <span className="font-mono font-bold text-emerald-800 tnum">R$1.48M | $2,959</span>
          </div>
          <div className="rounded-xl bg-white border border-emerald-200 p-3 flex items-center justify-between gap-2">
            <span>IG Reach shown for latest day only</span>
            <span className="font-mono font-bold text-emerald-800 tnum">92,613 (Dec 31)</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function BeforeAfterBarsSvg() {
  const items = [
    { label: 'Hotmart Accepted Sales', before: 3555, after: 6433, max: 6600, note: '+2,878 recovered' },
    { label: 'Instagram Accepted Days', before: 175, after: 365, max: 365, note: '100% coverage' },
    { label: 'Automated Python Tests', before: 7, after: 14, max: 14, note: '2x test checks' },
    { label: 'FastAPI Endpoints', before: 3, after: 24, max: 24, note: 'Auth + ML + Lineage' },
  ];

  return (
    <div className="space-y-3.5 rounded-2xl bg-[#121212] p-5 border border-[#242428] text-[#E4E4E7]">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-white">Recovery &amp; Engineering Growth</span>
        <div className="flex items-center gap-4 text-[11px] text-gray-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-gray-500 inline-block" /> Sep baseline
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#D4F84F] inline-block" /> Final build
          </span>
        </div>
      </div>
      <div className="space-y-3">
        {items.map((item) => (
          <div key={item.label} className="space-y-1 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-gray-200 font-medium">{item.label}</span>
              <span className="font-mono text-[11px] text-[#D4F84F] tnum">{item.note}</span>
            </div>
            <div className="space-y-1">
              <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gray-500"
                  style={{ width: `${Math.max(4, (item.before / item.max) * 100)}%` }}
                />
              </div>
              <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#D4F84F]"
                  style={{ width: `${Math.max(6, (item.after / item.max) * 100)}%` }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ArchitectureDiagramSvg() {
  const nodes = [
    { x: 16, y: 28, w: 158, h: 120, title: '1. Raw CSVs', sub: 'Meta Ads (83,959)\nInstagram (365)\nHotmart (9,892)', bg: '#FFFFFF', border: '#E5E7EB', badge: 'No PII kept' },
    { x: 204, y: 28, w: 164, h: 120, title: '2. Python Pipeline', sub: 'Schema check\nMinute timestamps\nCell quarantine\nSHA-256 staging', bg: '#F5F3FF', border: '#C4B5FD', badge: 'dashboard_data.py' },
    { x: 398, y: 28, w: 168, h: 120, title: '3. Local SQLite', sub: 'dashboard.sqlite\n(Daily aggregates)\naccount.sqlite\n(scrypt auth)', bg: '#121212', border: '#2D2D36', badge: '2 separate DBs', dark: true },
    { x: 596, y: 28, w: 164, h: 120, title: '4. FastAPI Layer', sub: '24 typed routes\n4 ML models + cache\nBM25 + 5 MCP tools\n127.0.0.1:8787', bg: '#ECFDF5', border: '#6EE7B7', badge: 'Loopback only' },
    { x: 790, y: 28, w: 154, h: 120, title: '5. Next.js 16 UI', sub: 'App Router proxy\nTeam login gate\n6 interactive views\nPort 3000', bg: '#1D1F38', border: '#31355C', badge: 'Single origin', dark: true },
  ];

  return (
    <div className="rounded-2xl border border-gray-200 bg-gray-50/70 p-4 overflow-x-auto">
      <svg
        viewBox="0 0 960 176"
        className="w-full h-auto min-w-[700px] select-none"
        role="img"
        aria-label="DATAtime architecture pipeline from raw CSV files through Python validation, SQLite storage, FastAPI, to Next.js dashboard"
      >
        <defs>
          <marker id="presArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#4B5563" />
          </marker>
        </defs>
        {[174, 368, 566, 760].map((x) => (
          <line key={x} x1={x} y1={88} x2={x + 28} y2={88} stroke="#4B5563" strokeWidth="2.2" markerEnd="url(#presArrow)" />
        ))}
        {nodes.map((n) => (
          <g key={n.title}>
            <rect x={n.x} y={n.y} width={n.w} height={n.h} rx="16" fill={n.bg} stroke={n.border} strokeWidth="1.5" />
            <text x={n.x + 14} y={n.y + 26} className={`text-[12px] font-bold ${n.dark ? 'fill-[#D4F84F]' : 'fill-gray-900'}`}>
              {n.title}
            </text>
            {n.sub.split('\n').map((line, i) => (
              <text
                key={line}
                x={n.x + 14}
                y={n.y + 49 + i * 16}
                className={`text-[10.5px] ${n.dark ? 'fill-gray-300' : 'fill-gray-600'}`}
              >
                {line}
              </text>
            ))}
            <text x={n.x + 14} y={n.y + 109} className={`text-[9.5px] font-mono font-semibold ${n.dark ? 'fill-[#BDB2FA]' : 'fill-gray-500'}`}>
              {n.badge}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export type MonthlyDatum = {
  month: string;
  metaSpend: number;
  metaRev: number;
  metaPurchases: number;
  hmBrl: number;
  hmOrders: number;
};

export function MonthlyStoryChartSvg({ rows }: { rows?: MonthlyDatum[] }) {
  const data = rows && rows.length >= 6 ? rows : MONTHLY_FALLBACK;
  const [hoverIdx, setHoverIdx] = useState(5); // default to June peak

  const maxVal = useMemo(
    () => Math.max(1, ...data.map((d) => Math.max(d.metaSpend, d.hmBrl))),
    [data],
  );

  const width = 760;
  const height = 270;
  const padL = 62;
  const padR = 20;
  const padT = 22;
  const padB = 34;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;
  const step = innerW / data.length;
  const active = data[Math.min(hoverIdx, data.length - 1)];

  return (
    <div className="space-y-3">
      {active && (
        <div className="rounded-2xl bg-[#121212] text-[#E4E4E7] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs tnum">
          <div className="flex items-center gap-2">
            <span className="font-mono font-bold text-[#D4F84F]">{active.month}</span>
            {active.month === '2025-05' && (
              <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 text-[10px] font-semibold">
                Warm-up spend, 0 Meta conv
              </span>
            )}
            {active.month === '2025-06' && (
              <span className="px-2 py-0.5 rounded-full bg-[#D4F84F]/20 text-[#D4F84F] text-[10px] font-semibold">
                June launch peak (Jun 9: R$107.5k)
              </span>
            )}
            {active.month === '2025-11' && (
              <span className="px-2 py-0.5 rounded-full bg-violet-500/25 text-violet-200 text-[10px] font-semibold">
                Top Hotmart month
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <span>
              Meta Spend: <strong className="text-[#F36A35]">{fmtBrl(active.metaSpend)}</strong>
            </span>
            <span>
              Hotmart BRL: <strong className="text-[#D4F84F]">{fmtBrl(active.hmBrl)}</strong> ({active.hmOrders.toLocaleString()} orders)
            </span>
            <span>
              Meta Purchases: <strong className="text-white">{active.metaPurchases.toLocaleString()}</strong>
            </span>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-gray-200 bg-white p-3 overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto min-w-[560px] select-none"
          role="img"
          aria-label="12-month bar chart comparing Meta Ads spend and Hotmart BRL settled revenue across 2025"
        >
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = padT + innerH * (1 - t);
            return (
              <g key={t}>
                <line x1={padL} x2={width - padR} y1={y} y2={y} stroke="#E5E7EB" strokeDasharray={t === 0 ? undefined : '3 3'} />
                <text x={padL - 8} y={y + 4} textAnchor="end" className="fill-gray-500 text-[10px] font-mono tnum">
                  {Math.round((maxVal * t) / 1000)}k
                </text>
              </g>
            );
          })}
          {data.map((d, i) => {
            const cx = padL + i * step;
            const bw = Math.min(20, step * 0.34);
            const hmH = (d.hmBrl / maxVal) * innerH;
            const msH = (d.metaSpend / maxVal) * innerH;
            const isActive = i === hoverIdx;
            return (
              <g
                key={d.month}
                className="cursor-pointer"
                onMouseEnter={() => setHoverIdx(i)}
                onClick={() => setHoverIdx(i)}
              >
                <rect
                  x={cx + 2}
                  y={padT}
                  width={step - 4}
                  height={innerH}
                  rx="8"
                  fill={isActive ? '#F5F3FF' : 'transparent'}
                />
                <rect
                  x={cx + step * 0.5 - bw - 1}
                  y={padT + innerH - msH}
                  width={bw}
                  height={Math.max(2, msH)}
                  rx="4"
                  fill="#F36A35"
                  fillOpacity={isActive ? 1 : 0.78}
                />
                <rect
                  x={cx + step * 0.5 + 1}
                  y={padT + innerH - hmH}
                  width={bw}
                  height={Math.max(2, hmH)}
                  rx="4"
                  fill="#1D1F38"
                  fillOpacity={isActive ? 1 : 0.85}
                />
                <text
                  x={cx + step * 0.5}
                  y={height - 10}
                  textAnchor="middle"
                  className={`text-[10px] font-mono ${isActive ? 'fill-gray-900 font-bold' : 'fill-gray-500'}`}
                >
                  {d.month.slice(5)}
                </text>
              </g>
            );
          })}
        </svg>
        <div className="mt-1 flex flex-wrap items-center gap-4 text-[11px] text-gray-600 px-2">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2.5 rounded-sm bg-[#F36A35] inline-block" /> Meta Ads Spend (BRL)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2.5 rounded-sm bg-[#1D1F38] inline-block" /> Hotmart Settled Revenue (BRL)
          </span>
          <span className="text-gray-400">Hover or click any month to read exact figures</span>
        </div>
      </div>
    </div>
  );
}

export function CheckoutWaterfallSvg() {
  const maxAmount = Math.max(...HOTMART_BRL_STATUSES.map((s) => s.amount));
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div className="lg:col-span-7 rounded-2xl border border-gray-200 bg-white p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-gray-900">9,815 BRL Checkout Attempts by Status</h3>
          <span className="text-[11px] font-mono text-gray-500 tnum">R$608.1k non-completed</span>
        </div>
        <div className="space-y-2.5">
          {HOTMART_BRL_STATUSES.map((st) => (
            <div key={st.label} className="space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2 tnum">
                <span className="font-semibold text-gray-800">{st.label}</span>
                <span className="text-gray-600">
                  {st.count.toLocaleString()} ({st.share.toFixed(1)}%) | <strong className="text-gray-900">{fmtBrl(st.amount, true)}</strong>
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-gray-100 overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${Math.max(1.5, (st.amount / maxAmount) * 100)}%`, backgroundColor: st.color }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="lg:col-span-5 rounded-2xl bg-[#121212] text-[#E4E4E7] p-4 space-y-3 border border-[#242428]">
        <h3 className="text-sm font-bold text-white">Price Band Share (BRL Completed)</h3>
        <div className="space-y-3">
          {HOTMART_BRL_TIERS.map((tier) => (
            <div key={tier.label} className="space-y-1 text-xs tnum">
              <div className="flex items-center justify-between gap-2">
                <span className="text-gray-200 font-medium truncate">{tier.label}</span>
                <span className="text-[#D4F84F] font-mono font-semibold shrink-0">{tier.revPct.toFixed(1)}% rev</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 items-center">
                <div className="h-2 rounded-full bg-white/10 overflow-hidden" title="Order volume share">
                  <div className="h-full bg-[#BDB2FA] rounded-full" style={{ width: `${tier.volumePct}%` }} />
                </div>
                <div className="h-2 rounded-full bg-white/10 overflow-hidden" title="Revenue share">
                  <div className="h-full bg-[#D4F84F] rounded-full" style={{ width: `${tier.revPct}%` }} />
                </div>
              </div>
              <div className="flex justify-between text-[10px] text-gray-400">
                <span>{tier.count.toLocaleString()} orders ({tier.volumePct}%)</span>
                <span>{fmtBrl(tier.amount)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ValidationYieldSvg() {
  const rings = [
    { label: 'Meta Ads Acceptance', pct: 100.0, detail: '83,959 / 83,959 rows', color: '#F36A35', r: 62 },
    { label: 'Hotmart Completion Rate', pct: 65.0, detail: '6,433 / 9,892 rows', color: '#10B981', r: 46 },
    { label: 'Instagram Full-Field Clean', pct: 47.9, detail: '175 clean, 190 quarantined', color: '#BDB2FA', r: 30 },
  ];

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 flex flex-col sm:flex-row items-center gap-5">
      <svg viewBox="0 0 160 160" className="w-36 h-36 shrink-0" role="img" aria-label="Validation yield rings for Meta Ads, Hotmart, and Instagram">
        <g transform="rotate(-90 80 80)">
          {rings.map((ring) => {
            const circ = 2 * Math.PI * ring.r;
            const dash = (ring.pct / 100) * circ;
            return (
              <g key={ring.label}>
                <circle cx="80" cy="80" r={ring.r} fill="none" stroke="#F3F4F6" strokeWidth="11" />
                <circle
                  cx="80"
                  cy="80"
                  r={ring.r}
                  fill="none"
                  stroke={ring.color}
                  strokeWidth="11"
                  strokeLinecap="round"
                  strokeDasharray={`${dash} ${circ}`}
                />
              </g>
            );
          })}
        </g>
      </svg>
      <div className="space-y-2.5 text-xs flex-1 w-full">
        {rings.map((ring) => (
          <div key={ring.label} className="flex items-center justify-between gap-3">
            <div>
              <div className="font-semibold text-gray-900 flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: ring.color }} />
                {ring.label}
              </div>
              <div className="text-[11px] text-gray-500 pl-4">{ring.detail}</div>
            </div>
            <span className="font-mono font-bold text-gray-900 tnum">{ring.pct.toFixed(1)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}
