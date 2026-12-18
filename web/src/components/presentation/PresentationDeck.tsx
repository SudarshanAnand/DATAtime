'use client';

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Maximize2,
  Minimize2,
  Grid3x3,
  MessageSquareText,
  Printer,
  ZoomIn,
  ExternalLink,
  X,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Sparkles,
  Database,
  Play,
  Users,
  Lock,
  LogOut,
} from 'lucide-react';
import { useDashboardData } from '../../data/DashboardDataContext';
import { fetchMlInsights, type MlInsightsResponse } from '../../data/dashboardApi';
import { cn } from '../../lib/utils';
import {
  BEFORE_AFTER_ROWS,
  DEMO_SCRIPT,
  SLIDES,
  TEAM_MEMBERS,
  VERIFICATION_CHECKS,
  VIVA_QA,
} from './presentationData';
import {
  ArchitectureDiagramSvg,
  BeforeAfterBarsSvg,
  CheckoutWaterfallSvg,
  HeroCoverArt,
  MonthlyStoryChartSvg,
  SpreadsheetVsDatatimeSvg,
  ValidationYieldSvg,
  type MonthlyDatum,
} from './PresentationVisuals';
import { BrazilSlidePreview } from './BrazilSlidePreview';

type LightboxShot = {
  src: string;
  alt: string;
  title: string;
  caption: string;
  route?: string;
};

function ShotCard({
  shot,
  onZoom,
  compact = false,
  objectPosition = 'object-top',
}: {
  shot: LightboxShot;
  onZoom: (s: LightboxShot) => void;
  compact?: boolean;
  objectPosition?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onZoom(shot)}
      className="group relative block w-full overflow-hidden rounded-2xl border border-gray-200 bg-white text-left shadow-sm transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
      aria-label={`Zoom full screenshot: ${shot.title}`}
    >
      <div className={cn('relative w-full overflow-hidden bg-gray-100', compact ? 'h-36 sm:h-40' : 'h-64 sm:h-[340px]')}>
        <img
          src={shot.src}
          alt={shot.alt}
          width={1440}
          height={900}
          loading="lazy"
          decoding="async"
          className={cn('h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]', objectPosition)}
        />
        <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-[#121212]/85 px-2.5 py-1 text-[10px] font-semibold text-[#D4F84F] backdrop-blur-sm">
          <ZoomIn className="h-3 w-3" aria-hidden="true" />
          Zoom
        </span>
      </div>
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-t border-gray-100 bg-white">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-gray-900 truncate">{shot.title}</div>
          <div className="text-[10px] text-gray-500 truncate">{shot.caption}</div>
        </div>
      </div>
    </button>
  );
}

export function PresentationDeck() {
  const { summary, session, signOut } = useDashboardData();
  const isTeamMember = Boolean(session?.user?.can_import);
  const prefersReducedMotion = useReducedMotion();
  const [idx, setIdx] = useState(0);
  const [direction, setDirection] = useState(1);
  const [showNotes, setShowNotes] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [theater, setTheater] = useState(false);
  const [lightbox, setLightbox] = useState<LightboxShot | null>(null);
  const [openQa, setOpenQa] = useState<number | null>(0);
  const [ml, setMl] = useState<MlInsightsResponse | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const dialogTitleId = useId();

  useEffect(() => {
    if (!isTeamMember) return;
    let cancelled = false;
    fetchMlInsights()
      .then((res) => {
        if (!cancelled) setMl(res);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [isTeamMember]);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (lightbox && !dlg.open) {
      dlg.showModal();
    } else if (!lightbox && dlg.open) {
      dlg.close();
    }
  }, [lightbox]);

  const monthlyRows = useMemo<MonthlyDatum[] | undefined>(() => {
    const trends = summary?.trends;
    if (!trends || trends.length === 0) return undefined;
    const map = new Map<string, MonthlyDatum>();
    for (const row of trends) {
      if (typeof row.day !== 'string' || row.day.length < 7) continue;
      const m = row.day.slice(0, 7);
      const entry =
        map.get(m) ?? { month: m, metaSpend: 0, metaRev: 0, metaPurchases: 0, hmBrl: 0, hmOrders: 0 };
      if (row.source === 'meta' && row.currency === 'BRL') {
        entry.metaSpend += Number(row.ad_spend ?? 0);
        entry.metaRev += Number(row.revenue ?? 0);
        entry.metaPurchases += Number(row.purchases ?? 0);
      } else if (row.source === 'hotmart_sales' && row.currency === 'BRL') {
        entry.hmBrl += Number(row.revenue ?? 0);
        entry.hmOrders += Number(row.purchases ?? 0);
      }
      map.set(m, entry);
    }
    return Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month));
  }, [summary?.trends]);

  const goTo = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(SLIDES.length - 1, next));
      setDirection(clamped >= idx ? 1 : -1);
      setIdx(clamped);
    },
    [idx],
  );

  const toggleFullscreen = useCallback(async () => {
    const nextTheater = !theater;
    setTheater(nextTheater);
    try {
      if (nextTheater && stageRef.current?.requestFullscreen && !document.fullscreenElement) {
        await stageRef.current.requestFullscreen();
      } else if (!nextTheater && document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Theater layout fallback stays active cleanly even if Fullscreen API is blocked
    }
  }, [theater]);

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement && theater) {
        setTheater(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [theater]);

  useEffect(() => {
    if (!isTeamMember) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (lightbox) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        goTo(idx + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goTo(idx - 1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        goTo(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        goTo(SLIDES.length - 1);
      } else if (e.key.toLowerCase() === 'n') {
        setShowNotes((v) => !v);
      } else if (e.key.toLowerCase() === 'g') {
        setShowGrid((v) => !v);
      } else if (e.key.toLowerCase() === 'f') {
        void toggleFullscreen();
      } else if (e.key === 'Escape') {
        setShowGrid(false);
        setShowNotes(false);
        if (theater) setTheater(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isTeamMember, idx, goTo, lightbox, theater, toggleFullscreen]);

  const activeSlide = SLIDES[idx];

  const holtMae = ml?.holt_forecast.available ? ml.holt_forecast.model_mae_brl : 11021.94;
  const holtImp = ml?.holt_forecast.available ? ml.holt_forecast.mae_improvement_pct : 9.8;
  const kmSil = ml?.kmeans_pca.available ? ml.kmeans_pca.silhouette_score : 0.486;
  const kmVar = ml?.kmeans_pca.available ? ml.kmeans_pca.pca_variance_pct[0] + ml.kmeans_pca.pca_variance_pct[1] : 86.3;
  const adRmse = ml?.adstock_ridge.available ? ml.adstock_ridge.cv_rmse_brl : 8330.83;
  const adR2 = ml?.adstock_ridge.available ? ml.adstock_ridge.in_sample_r2 : 0.187;
  const madCount = ml?.mad_anomalies.available ? ml.mad_anomalies.anomalies.length : 10;

  const renderSlideBody = (slideIndex: number) => {
    switch (slideIndex) {
      case 0:
        return (
          <div className="h-full rounded-[28px] bg-[#121212] text-[#E4E4E7] p-6 sm:p-10 border border-[#242428] flex flex-col justify-between gap-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-5">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#D4F84F]/30 bg-[#D4F84F]/10 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#D4F84F]">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  BITS Pilani BSc CS &amp; AI Capstone (2026-2027)
                </div>
                <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-[#E4E4E7] leading-[1.1] text-balance">
                  DATAtime: Validated Marketing and Revenue Analytics
                </h1>
                <p className="text-sm sm:text-base text-gray-300 leading-relaxed max-w-xl pretty-text">
                  Turning messy Meta Ads, Instagram, and Hotmart CSV exports into audited daily metrics, team-attributed imports, and explainable local Python models with zero paid APIs.
                </p>
                <div className="flex flex-wrap gap-2 text-xs">
                  {['90,757 accepted rows', '31 FastAPI endpoints', '19 zero-PII Hotmart cols', 'Cloudflare D1 live'].map((chip) => (
                    <span key={chip} className="rounded-full bg-white/10 border border-white/10 px-3 py-1 font-medium text-gray-200 tnum">
                      {chip}
                    </span>
                  ))}
                </div>
              </div>
              <div className="lg:col-span-5 flex justify-center lg:justify-end">
                <HeroCoverArt />
              </div>
            </div>

            <div className="pt-5 border-t border-white/10 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
              {TEAM_MEMBERS.map((m) => (
                <div key={m.id} className="rounded-2xl bg-white/5 border border-white/10 p-3 flex items-center gap-3">
                  <span className="w-9 h-9 rounded-full bg-[#D4F84F] text-gray-900 font-bold text-xs flex items-center justify-center shrink-0">
                    {m.initials}
                  </span>
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">{m.name}</div>
                    <div className="text-[10px] font-mono text-gray-400">{m.id}</div>
                  </div>
                </div>
              ))}
              <div className="rounded-2xl bg-[#BDB2FA]/15 border border-[#BDB2FA]/30 p-3 flex flex-col justify-center">
                <div className="text-[10px] uppercase tracking-wider font-bold text-[#BDB2FA]">Supervisor</div>
                <div className="text-sm font-semibold text-white mt-0.5">Prof. Vamsi Bandi</div>
              </div>
            </div>
          </div>
        );

      case 1:
        return (
          <div className="space-y-6">
            <p className="text-sm sm:text-base text-gray-600 max-w-3xl leading-relaxed pretty-text">
              The business exports three separate files every year: Meta Ads in BRL, Instagram organic activity, and Hotmart sales in BRL and USD. Loading those straight into a spreadsheet quietly produces inflated totals that look convincing until someone audits them.
            </p>
            <SpreadsheetVsDatatimeSvg />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="rounded-2xl bg-white border border-gray-200 p-4 space-y-1">
                <div className="font-bold text-gray-900">1. No shared customer ID</div>
                <p className="text-gray-600 leading-relaxed">
                  Exports contain daily aggregates or anonymized orders, so we never pretend one ad click maps 1:1 to a bank receipt.
                </p>
              </div>
              <div className="rounded-2xl bg-white border border-gray-200 p-4 space-y-1">
                <div className="font-bold text-gray-900">2. Mixed currencies break sums</div>
                <p className="text-gray-600 leading-relaxed">
                  Hotmart BRL and USD stay in separate columns. FX conversion lives only inside a clearly labeled sandbox slider.
                </p>
              </div>
              <div className="rounded-2xl bg-white border border-gray-200 p-4 space-y-1">
                <div className="font-bold text-gray-900">3. Reach is not additive</div>
                <p className="text-gray-600 leading-relaxed">
                  People see posts on multiple days, so we display Instagram reach for a single day instead of adding 365 numbers.
                </p>
              </div>
            </div>
          </div>
        );

      case 2:
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 rounded-2xl border border-gray-200 bg-white overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-gray-50 border-b border-gray-200 text-[10px] font-bold uppercase tracking-wider text-gray-500">
                    <tr>
                      <th className="px-4 py-3">Area</th>
                      <th className="px-4 py-3">Sep Prototype</th>
                      <th className="px-4 py-3">Final Build</th>
                      <th className="px-4 py-3 text-right">Impact</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 tnum">
                    {BEFORE_AFTER_ROWS.map((row) => (
                      <tr key={row.metric}>
                        <td className="px-4 py-3 font-semibold text-gray-900">{row.metric}</td>
                        <td className="px-4 py-3 text-gray-500">{row.before}</td>
                        <td className="px-4 py-3 font-semibold text-emerald-800">{row.after}</td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold text-emerald-900">
                            {row.delta}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="lg:col-span-5 space-y-4">
              <BeforeAfterBarsSvg />
              <div className="rounded-2xl bg-violet-50 border border-violet-200 p-4 text-xs text-violet-950 leading-relaxed">
                <strong>Biggest root-cause win:</strong> Adding minute-precision timestamp parsing recovered <strong>2,878</strong> real Hotmart sales (2,845 BRL and 33 USD) that the first importer threw away silently.
              </div>
            </div>
          </div>
        );

      case 3:
        return (
          <div className="space-y-5">
            <ArchitectureDiagramSvg />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div className="rounded-2xl bg-white border border-gray-200 p-4 space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold text-gray-900">
                  <ShieldCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                  Privacy by schema
                </div>
                <p className="text-gray-600 leading-relaxed">
                  Only daily counts and totals enter SQLite. Buyer names, emails, and transaction IDs are never stored.
                </p>
              </div>
              <div className="rounded-2xl bg-white border border-gray-200 p-4 space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold text-gray-900">
                  <Database className="w-4 h-4 text-violet-700" aria-hidden="true" />
                  Two SQLite files
                </div>
                <p className="text-gray-600 leading-relaxed">
                  Analytics live in dashboard.sqlite while salted scrypt credentials live in account.sqlite, so resets never erase logins.
                </p>
              </div>
              <div className="rounded-2xl bg-white border border-gray-200 p-4 space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold text-gray-900">
                  <CheckCircle2 className="w-4 h-4 text-sky-700" aria-hidden="true" />
                  Staged CSV uploads
                </div>
                <p className="text-gray-600 leading-relaxed">
                  Files stage with SHA-256 hashes, coverage checks, and shrink warnings before replacing one source atomically.
                </p>
              </div>
              <div className="rounded-2xl bg-white border border-gray-200 p-4 space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold text-gray-900">
                  <Users className="w-4 h-4 text-amber-700" aria-hidden="true" />
                  Single-origin proxy
                </div>
                <p className="text-gray-600 leading-relaxed">
                  FastAPI stays bound to 127.0.0.1:8787. Next.js 16 proxies /api routes on port 3000 with same-site cookies.
                </p>
              </div>
            </div>
          </div>
        );

      case 4:
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7">
              <ShotCard
                shot={{
                  src: '/presentation/01-overview.webp',
                  alt: 'Full-page screenshot of the DATAtime Overview dashboard',
                  title: 'Overview Dashboard (Full Capture)',
                  caption: 'Hotmart BRL/USD, Instagram traffic, Meta ROAS, and FX Sandbox',
                  route: '/',
                }}
                onZoom={setLightbox}
              />
            </div>
            <div className="lg:col-span-5 space-y-3 text-xs">
              <div className="rounded-2xl bg-white border border-gray-200 p-4">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Separate Settlement Cards</div>
                <div className="text-lg font-bold text-gray-900 mt-1 tnum">R$1,479,525.56 | $2,959.07</div>
                <p className="text-gray-600 mt-1 leading-relaxed">
                  6,373 completed BRL sales and 60 USD sales stay separated across every view and export.
                </p>
              </div>
              <div className="rounded-2xl bg-[#121212] text-[#E4E4E7] p-4 border border-[#242428]">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#D4F84F]">Meta Efficiency vs Macro MER</div>
                <div className="text-lg font-bold text-white mt-1 tnum">2.41x Meta ROAS | 3.97x MER</div>
                <p className="text-gray-300 mt-1 leading-relaxed">
                  Meta spend is R$372,942.93 with R$899,829.07 attributed value. Macro MER compares total Hotmart BRL against ad spend at period grain.
                </p>
              </div>
              <div className="rounded-2xl bg-gray-50 border border-gray-200 p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-gray-900">Built-in SQL Lineage X-Ray</div>
                  <p className="text-gray-600 mt-0.5">Every headline card opens its raw CSV columns and SQL query.</p>
                </div>
                <Link
                  href="/"
                  className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-gray-900 px-3 py-2 text-[11px] font-semibold text-white hover:bg-gray-800"
                >
                  Live View <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        );

      case 5:
        return (
          <div className="space-y-4">
            <MonthlyStoryChartSvg rows={monthlyRows} />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4">
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-800">May 2025 (Warm-Up)</div>
                <div className="text-base font-bold text-amber-950 mt-1 tnum">R$80,430.60 spent | 0 Meta conv</div>
                <p className="text-amber-900/85 mt-1 leading-relaxed">
                  78,187 paid clicks and 145,344 IG visits, yet only R$5,663.73 settled in May.
                </p>
              </div>
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">June 2025 (Launch Surge)</div>
                <div className="text-base font-bold text-emerald-950 mt-1 tnum">R$244,860.72 | 1,211 orders</div>
                <p className="text-emerald-900/85 mt-1 leading-relaxed">
                  Peaked on June 9 with R$107,450.48 across 616 sales in a single day.
                </p>
              </div>
              <div className="rounded-2xl bg-violet-50 border border-violet-200 p-4">
                <div className="text-[10px] font-bold uppercase tracking-wider text-violet-800">November 2025 (Peak Month)</div>
                <div className="text-base font-bold text-violet-950 mt-1 tnum">R$261,842.07 | 1,058 orders</div>
                <p className="text-violet-900/85 mt-1 leading-relaxed">
                  Paired with R$70,509.65 Meta spend (2.51x Meta ROAS) and 567 attributed purchases.
                </p>
              </div>
            </div>
          </div>
        );

      case 6:
        return (
          <div className="space-y-4">
            <CheckoutWaterfallSvg />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
              <div className="lg:col-span-5">
                <ShotCard
                  compact
                  objectPosition="object-[center_80%]"
                  shot={{
                    src: '/presentation/02-insights.webp',
                    alt: 'Screenshot of Insights page with Hotmart status breakdown, ticket tiers, and 7x24 heatmap',
                    title: 'Insights: Waterfall & 7x24 Heatmap',
                    caption: 'Click to zoom full vertical page capture',
                    route: '/insights',
                  }}
                  onZoom={setLightbox}
                />
              </div>
              <div className="lg:col-span-7 rounded-2xl bg-gray-50 border border-gray-200 p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Top Recovery Pool</div>
                  <div className="text-lg font-bold text-gray-900 mt-0.5 tnum">R$91,919.39 overdue</div>
                  <p className="text-gray-600 mt-1 leading-relaxed">
                    1,718 unpaid BRL Boleto, Pix, or installment attempts kept strictly out of settled revenue totals.
                  </p>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Peak Buyer Slots (BRL)</div>
                  <div className="text-lg font-bold text-gray-900 mt-0.5 tnum">Mon 10:00 | Tue 19:00</div>
                  <p className="text-gray-600 mt-1 leading-relaxed">
                    Monday 10:00 leads volume (111 sales). Tuesday 19:00 leads revenue (R$24,372.50 from 99 sales).
                  </p>
                </div>
              </div>
            </div>
          </div>
        );

      case 7:
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7">
              <BrazilSlidePreview />
            </div>
            <div className="lg:col-span-5 space-y-3 text-xs">
              <div className="rounded-2xl bg-violet-50 border border-violet-200 p-4">
                <div className="text-[10px] font-bold uppercase tracking-wider text-violet-800">IBGE Per-Capita Demand</div>
                <div className="text-lg font-bold text-violet-950 mt-1 tnum">DF: 104.4 / 1M (3.33x BR avg)</div>
                <p className="text-violet-900/90 mt-1 leading-relaxed">
                  96.9% direct IBGE match across 789 Brazilian cities (Brazil avg 31.4 / 1M). RS (50.1), SP (44.2), and RJ (43.4) follow.
                </p>
              </div>
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">Chi-Square Product x State Lift</div>
                <div className="text-lg font-bold text-emerald-950 mt-1 tnum">chi2 = 80.4 (df=21, p &lt; 0.001)</div>
                <p className="text-emerald-900/90 mt-1 leading-relaxed">
                  BA -&gt; Course B (<strong>1.75x</strong>), RJ -&gt; Upgrade (<strong>1.53x</strong>), DF -&gt; Course B (<strong>1.51x</strong>), RS -&gt; Reading Club 02 (<strong>1.24x</strong>).
                </p>
              </div>
              <div className="rounded-2xl bg-[#121212] text-[#E4E4E7] p-4 border border-[#242428]">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#D4F84F]">Payment Friction &amp; Bundles</div>
                <div className="text-base font-bold text-white mt-1 tnum">50.6% Installments Overdue | 591 pairs</div>
                <p className="text-gray-300 mt-1 leading-relaxed">
                  Bank Slip confirms in 5,299 min (~3.7 days) vs Card 0.02 min. Top co-purchase: Course A + Reading Club 02 (591 buyer-days).
                </p>
              </div>
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-amber-950 leading-relaxed">
                <strong>Guardrail:</strong> Meta Ads lacks state/product columns, so lifts are Hotmart-grounded ad hypotheses. 2,352 of 2,892 rare neighborhoods (&lt;5 orders) are masked.
              </div>
            </div>
          </div>
        );

      case 8:
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6">
              <ShotCard
                shot={{
                  src: '/presentation/03-activity.webp',
                  alt: 'Activity and Data Hygiene screen with 365-day coverage strip and raw vs cleaned geography showcase',
                  title: 'Activity & Data Hygiene Screen',
                  caption: '365-day EKG, validation rings, geo cleaning toggle, and SHA-256 log',
                  route: '/activity',
                }}
                onZoom={setLightbox}
              />
            </div>
            <div className="lg:col-span-6 space-y-4">
              <ValidationYieldSvg />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4">
                  <div className="font-bold text-amber-950">Instagram field quarantine</div>
                  <p className="text-amber-900/90 mt-1 leading-relaxed">
                    190 rows had negative Content Interactions. Only that cell is nulled, preserving 780,003 visits, 29.4M views, and 182,752 link clicks.
                  </p>
                </div>
                <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4">
                  <div className="font-bold text-emerald-950">City hygiene (931 &rarr; 888)</div>
                  <p className="text-emerald-900/90 mt-1 leading-relaxed">
                    205 case/space trims, 66 neighborhoods moved out of City, 11 typos fixed, 2 corrupt intl rows flagged, and 20 negative Col L bumps surfaced.
                  </p>
                </div>
              </div>
            </div>
          </div>
        );

      case 9:
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-5">
              <ShotCard
                shot={{
                  src: '/presentation/04-advisors.webp',
                  alt: 'Local ML Lab screenshot showing Holt Forecast Fan, K-Means 2D PCA scatter, Adstock saturation curve, and MAD anomaly table',
                  title: 'Local AI & ML Lab (/advisors)',
                  caption: 'Click to zoom full vertical ML showcase',
                  route: '/advisors',
                }}
                onZoom={setLightbox}
              />
            </div>
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">1. Seasonal Holt Forecast</div>
                <div className="text-xl font-bold text-emerald-950 tnum">R${Math.round(holtMae).toLocaleString()} MAE</div>
                <p className="text-emerald-900/90 leading-relaxed">
                  28-day walk-forward backtest beats the 7-day naive baseline by <strong>{holtImp.toFixed(1)}%</strong>. Projects 14 days ahead with 80% and 95% empirical error bands.
                </p>
              </div>
              <div className="rounded-2xl bg-violet-50 border border-violet-200 p-4 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-violet-800">2. K-Means (k=4) + 2D PCA</div>
                <div className="text-xl font-bold text-violet-950 tnum">Silhouette {kmSil.toFixed(3)}</div>
                <p className="text-violet-900/90 leading-relaxed">
                  2D projection keeps <strong>{kmVar.toFixed(1)}%</strong> variance across 365 days, separating Launch Surge (145d), Evergreen (157d), Warm-Up (38d), and Off-Cycle (25d).
                </p>
              </div>
              <div className="rounded-2xl bg-sky-50 border border-sky-200 p-4 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-sky-800">3. Adstock Ridge (3-fold CV)</div>
                <div className="text-xl font-bold text-sky-950 tnum">R² {adR2.toFixed(3)} | RMSE R${Math.round(adRmse).toLocaleString()}</div>
                <p className="text-sky-900/90 leading-relaxed">
                  Beats naive mean baseline by 0.6%. Low R² honestly reflects missing launch-calendar data outside daily spend.
                </p>
              </div>
              <div className="rounded-2xl bg-[#121212] text-[#E4E4E7] border border-[#242428] p-4 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#D4F84F]">4. MAD &amp; Bayes Recovery</div>
                <div className="text-xl font-bold text-white tnum">{madCount} outliers | R$16.7k lift</div>
                <p className="text-gray-300 leading-relaxed">
                  Modified Z-score flags June 9 (64.8) without being skewed by extreme spikes; Beta-Binomial smoothing estimates R$16,709.55 expected recovery.
                </p>
              </div>
              <div className="sm:col-span-2 rounded-2xl bg-white border border-gray-200 p-3.5 text-gray-700 leading-relaxed">
                Every model exposes a collapsible <strong>Model Card</strong> showing its exact math equation, backtest metric, and real-world limitation. Repeat requests hit an in-memory cache keyed on SQLite modification time.
              </div>
            </div>
          </div>
        );

      case 10:
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <ShotCard
              compact
              shot={{
                src: '/presentation/00-team-auth-gate.webp',
                alt: 'Team authentication gate with Victor, Sruti, Sudarshan, and Examiner Preview',
                title: 'Team Login Gate',
                caption: 'Shared scrypt passphrase + read-only Examiner mode',
              }}
              onZoom={setLightbox}
            />
            <ShotCard
              compact
              shot={{
                src: '/presentation/00b-avatar-menu.webp',
                alt: 'Interactive avatar menu dropdown showing teammate switcher and passphrase rotation',
                title: 'Avatar Session Menu',
                caption: 'Switch active teammate, rotate key, or sign out',
              }}
              onZoom={setLightbox}
            />
            <ShotCard
              compact
              objectPosition="object-center"
              shot={{
                src: '/presentation/07-lineage-dialog.webp',
                alt: 'Data Lineage and SQL Provenance X-Ray modal dialog',
                title: 'SQL Lineage X-Ray',
                caption: 'Exact CSV columns, rules, SQL, and SHA-256 hash',
              }}
              onZoom={setLightbox}
            />
            <ShotCard
              compact
              objectPosition="object-center"
              shot={{
                src: '/presentation/08-command-palette.webp',
                alt: 'Command Palette and 5-stop Viva Tour dialog',
                title: 'Ctrl+K Viva Tour',
                caption: 'Quick jump stops across Overview, Geography, Activity, Insights & ML',
              }}
              onZoom={setLightbox}
            />
            <div className="sm:col-span-2 lg:col-span-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
              <div className="rounded-2xl bg-white border border-gray-200 p-3.5">
                <strong className="text-gray-900">Okapi BM25 Grounded Analyst:</strong> Searches live SQLite metrics and ML findings locally, refusing to invent data outside imported ranges.
              </div>
              <div className="rounded-2xl bg-white border border-gray-200 p-3.5">
                <strong className="text-gray-900">5 Read-Only MCP Tools:</strong> Bounded inspection tools exposed over FastAPI (no arbitrary SQL strings or write mutations allowed).
              </div>
              <div className="rounded-2xl bg-white border border-gray-200 p-3.5">
                <strong className="text-gray-900">Brute-force &amp; CSRF Protection:</strong> Sliding-window HTTP 429 login throttling, HttpOnly SameSite=Lax cookies, and origin checks.
              </div>
            </div>
          </div>
        );

      case 11:
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className="lg:col-span-7 rounded-2xl border border-gray-200 bg-white p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-gray-900">Completed Verification Checks</h3>
                <div className="space-y-2.5">
                  {VERIFICATION_CHECKS.map((item) => (
                    <div key={item.label} className="rounded-xl bg-gray-50 border border-gray-100 p-3 flex items-start justify-between gap-3 text-xs">
                      <div className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                        <div>
                          <div className="font-semibold text-gray-900">{item.label}</div>
                          <div className="text-gray-500 mt-0.5">{item.detail}</div>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-900">
                        {item.result}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="lg:col-span-5 flex flex-col gap-4 justify-between">
              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 space-y-3 text-xs">
                <div className="flex items-center gap-2 font-bold text-sm text-amber-950">
                  <AlertCircle className="w-4 h-4 text-amber-700" aria-hidden="true" />
                  Honest Data Limits
                </div>
                <ul className="space-y-2.5 text-amber-950/90 leading-relaxed list-disc pl-4">
                  <li><strong>No Meta geo/product breakdown:</strong> Regional lifts come strictly from Hotmart and are framed as ad hypotheses.</li>
                  <li><strong>Column L is estimated residual:</strong> Formula (H*0.918)-2-K creates 20 negative R$1 rows; USD K is isolated from BRL L.</li>
                  <li><strong>Affiliate skew:</strong> Affiliate_0001 holds 99.84% of orders (9,876 / 9,892); Affiliate_0002 has 16 rows.</li>
                  <li><strong>No person-level linkage or email calendar:</strong> Planned launches like June 9 still need ActiveCampaign exports.</li>
                </ul>
              </div>
              <div className="flex-1 rounded-2xl border border-violet-200 bg-violet-50/60 p-5 space-y-3 text-xs">
                <div className="flex items-center gap-2 font-bold text-sm text-violet-950">
                  <ShieldCheck className="w-4 h-4 text-violet-700" aria-hidden="true" />
                  Next-Phase Roadmap
                </div>
                <ul className="space-y-2 text-violet-950/90 leading-relaxed list-disc pl-4">
                  <li><strong>Official Hotmart Split API:</strong> Replace formula-estimated column L with audited coproducer payout ledgers.</li>
                  <li><strong>ActiveCampaign Calendar Sync:</strong> Tag scheduled launch emails to boost Adstock Ridge explanatory power.</li>
                  <li><strong>Meta Region Breakdown:</strong> Add state-level ad spend exports to validate regional ROAS hypotheses directly.</li>
                  <li><strong>Multi-Tenant Postgres + OIDC:</strong> Upgrade single-team SQLite/D1 auth when onboarding external clients.</li>
                </ul>
              </div>
            </div>
          </div>
        );

      case 12:
      default:
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-6 space-y-3">
              <h3 className="text-sm font-bold text-gray-900">Three-Minute Live Demo Route</h3>
              <div className="space-y-2">
                {DEMO_SCRIPT.map((step) => (
                  <div key={step.time} className="rounded-2xl bg-white border border-gray-200 p-3.5 flex items-start justify-between gap-3 text-xs">
                    <div className="flex items-start gap-3">
                      <span className="font-mono font-bold text-[11px] rounded-lg bg-[#1D1F38] text-[#D4F84F] px-2 py-1 shrink-0 tnum">
                        {step.time}
                      </span>
                      <div>
                        <div className="font-bold text-gray-900">{step.label}</div>
                        <p className="text-gray-600 mt-0.5 leading-relaxed">{step.action}</p>
                      </div>
                    </div>
                    <Link
                      href={step.route}
                      className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-gray-100 hover:bg-gray-900 hover:text-white px-2.5 py-1.5 text-[11px] font-semibold text-gray-800 transition-colors"
                    >
                      <Play className="w-3 h-3" aria-hidden="true" /> Open
                    </Link>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 space-y-3">
              <h3 className="text-sm font-bold text-gray-900">Likely Questions &amp; Direct Answers</h3>
              <div className="space-y-2">
                {VIVA_QA.map((item, qIdx) => {
                  const isOpen = openQa === qIdx;
                  return (
                    <div key={item.q} className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenQa(isOpen ? null : qIdx)}
                        className="w-full px-4 py-3 text-left text-xs font-bold text-gray-900 flex items-center justify-between gap-3 hover:bg-gray-50"
                      >
                        <span>{item.q}</span>
                        <ChevronDown
                          className={cn('w-4 h-4 text-gray-500 shrink-0 transition-transform duration-300', isOpen && 'rotate-180')}
                          aria-hidden="true"
                        />
                      </button>
                      <div data-open={isOpen ? 'true' : 'false'} className="fluid-panel">
                        <div className="fluid-panel-inner min-h-0">
                          <p className="px-4 pb-3.5 pt-1 text-xs text-gray-600 leading-relaxed border-t border-gray-100">
                            {item.a}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="rounded-2xl bg-[#121212] text-[#E4E4E7] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-semibold text-[#D4F84F]">Thank you, Prof. Vamsi Bandi</div>
                  <div className="text-gray-300 mt-0.5">Victor, Sruti, and Sudarshan (BITS Pilani BSc CS &amp; AI)</div>
                </div>
                <span className="font-mono text-[11px] text-gray-400">Ready for Q&amp;A</span>
              </div>
            </div>
          </div>
        );
    }
  };

  if (!isTeamMember) {
    return (
      <section
        aria-label="Team-only presentation access notice"
        className="max-w-xl mx-auto my-12 rounded-3xl bg-white border border-gray-200 p-8 sm:p-10 text-center shadow-sm space-y-5"
      >
        <div className="mx-auto w-12 h-12 rounded-2xl bg-[#1D1F38] text-[#D4F84F] flex items-center justify-center">
          <Lock className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-violet-700">
            Team Access Only
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-gray-900 text-balance">
            Presentation slides are restricted to the project team
          </h1>
          <p className="text-sm text-gray-600 leading-relaxed pretty-text">
            This deck holds internal speaking notes and viva Q&amp;A preparation for Sruti, Sudarshan, and Victor. Examiner Preview stays limited to the live analytical dashboard and reports.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/"
            className="btn-press inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs font-semibold text-gray-800 hover:bg-gray-50"
          >
            Back to Overview
          </Link>
          <button
            type="button"
            onClick={() => void signOut()}
            className="btn-press inline-flex items-center gap-2 rounded-xl bg-gray-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-gray-800"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Sign Out for Team Login
          </button>
        </div>
      </section>
    );
  }

  return (
    <>
      <div
        ref={stageRef}
        className={cn(
          'print:hidden',
          theater
            ? 'fixed inset-0 z-[70] bg-[#F7F7F9] overflow-y-auto p-4 sm:p-6 flex flex-col justify-between'
            : 'max-w-[1200px] mx-auto pb-10',
        )}
      >
        {/* Top Deck Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5 text-xs">
            <span className="rounded-full bg-[#1D1F38] px-3 py-1 font-mono font-semibold text-[#D4F84F] tnum">
              Slide {activeSlide.number} / {SLIDES.length}
            </span>
            <span className="font-semibold text-gray-800">{activeSlide.kicker}</span>
            <span className="hidden sm:inline text-gray-500 tnum">
              Speaker: {activeSlide.speaker} ({activeSlide.duration})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowNotes((v) => !v)}
              aria-pressed={showNotes}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors',
                showNotes ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50',
              )}
            >
              <MessageSquareText className="w-3.5 h-3.5" aria-hidden="true" />
              Notes <span className="hidden md:inline font-mono text-[10px] opacity-70">(N)</span>
            </button>
            <button
              type="button"
              onClick={() => setShowGrid((v) => !v)}
              aria-pressed={showGrid}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors',
                showGrid ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50',
              )}
            >
              <Grid3x3 className="w-3.5 h-3.5" aria-hidden="true" />
              Grid <span className="hidden md:inline font-mono text-[10px] opacity-70">(G)</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              Print PDF
            </button>
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D1F38] px-3 py-1.5 text-xs font-semibold text-[#D4F84F] hover:opacity-95"
            >
              {theater ? <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" /> : <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />}
              {theater ? 'Exit Focus' : 'Present'}
            </button>
          </div>
        </div>

        {/* All-Slides Grid Picker */}
        {showGrid ? (
          <section className="rounded-3xl border border-gray-200 bg-white p-5 shadow-sm mb-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-gray-900">Jump to Any Slide ({SLIDES.length})</h2>
              <button
                type="button"
                onClick={() => setShowGrid(false)}
                className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100"
                aria-label="Close slide grid"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {SLIDES.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    goTo(i);
                    setShowGrid(false);
                  }}
                  className={cn(
                    'rounded-2xl border p-3.5 text-left transition-colors',
                    i === idx ? 'bg-[#1D1F38] text-white border-[#1D1F38]' : 'bg-gray-50 text-gray-900 border-gray-200 hover:bg-gray-100',
                  )}
                >
                  <div className={cn('text-[10px] font-mono font-semibold', i === idx ? 'text-[#D4F84F]' : 'text-gray-500')}>
                    {String(s.number).padStart(2, '0')} | {s.kicker}
                  </div>
                  <div className="text-xs font-semibold mt-1 leading-snug">{s.title}</div>
                  <div className={cn('text-[10px] mt-1.5', i === idx ? 'text-gray-300' : 'text-gray-500')}>
                    {s.speaker} ({s.duration})
                  </div>
                </button>
              ))}
            </div>
          </section>
        ) : null}

        {/* Active Slide Stage */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className={cn(showNotes ? 'xl:col-span-8' : 'xl:col-span-12')}>
            <article
              aria-roledescription="slide"
              aria-label={`Slide ${activeSlide.number} of ${SLIDES.length}: ${activeSlide.title}`}
              className={cn(
                'rounded-[32px] border border-gray-200 shadow-sm overflow-hidden',
                idx === 0 ? 'bg-[#121212]' : 'bg-white p-5 sm:p-8',
                'min-h-[500px] sm:min-h-[540px] flex flex-col justify-between',
              )}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={activeSlide.id}
                  initial={prefersReducedMotion ? false : { opacity: 0, x: direction * 26 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, x: direction * -26 }}
                  transition={{ duration: 0.24, ease: [0.25, 1, 0.5, 1] }}
                  className="flex-1 flex flex-col"
                >
                  {idx !== 0 && (
                    <header className="mb-5 pb-3 border-b border-gray-100 flex flex-wrap items-end justify-between gap-3">
                      <div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-violet-700">
                          {String(activeSlide.number).padStart(2, '0')} | {activeSlide.kicker}
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 mt-1 text-balance">
                          {activeSlide.title}
                        </h1>
                      </div>
                      <span className="text-[11px] font-mono text-gray-500">
                        DATAtime Capstone
                      </span>
                    </header>
                  )}
                  <div className="flex-1">{renderSlideBody(idx)}</div>
                </motion.div>
              </AnimatePresence>
            </article>
          </div>

          {showNotes && (
            <aside
              aria-label="Presenter speaking notes"
              className="xl:col-span-4 rounded-3xl bg-[#121212] text-[#E4E4E7] p-5 border border-[#242428] space-y-4"
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#D4F84F]">Speaker Notes</div>
                  <div className="text-sm font-semibold text-white mt-0.5">
                    {activeSlide.speaker} ({activeSlide.duration})
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNotes(false)}
                  aria-label="Close speaker notes"
                  className="rounded-lg p-1.5 text-gray-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <div className="space-y-2.5 text-xs text-gray-200 leading-relaxed pretty-text">
                {activeSlide.notes.map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              </div>
              <div className="rounded-2xl bg-[#D4F84F]/10 border border-[#D4F84F]/30 p-3.5 text-xs text-[#D4F84F]">
                <strong className="block text-[10px] uppercase tracking-wider mb-1">Viva Tip</strong>
                {activeSlide.vivaTip}
              </div>
            </aside>
          )}
        </div>

        {/* Bottom Navigation Bar */}
        <div className="mt-5 rounded-2xl bg-white border border-gray-200 px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={idx === 0}
            onClick={() => goTo(idx - 1)}
            className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-gray-200 px-3.5 py-2 text-xs font-semibold text-gray-800 hover:bg-gray-50 disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" /> Previous
          </button>

          <div className="flex-1 min-w-[160px] flex items-center gap-1.5 justify-center" role="group" aria-label="Slide selector">
            {SLIDES.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Go to slide ${s.number}: ${s.title}`}
                aria-current={i === idx ? 'step' : undefined}
                className={cn(
                  'h-2 rounded-full transition-all',
                  i === idx ? 'w-7 bg-[#1D1F38]' : 'w-2 bg-gray-300 hover:bg-gray-500',
                )}
              />
            ))}
          </div>

          <button
            type="button"
            disabled={idx === SLIDES.length - 1}
            onClick={() => goTo(idx + 1)}
            className="btn-press inline-flex items-center gap-1.5 rounded-xl bg-gray-900 px-4 py-2 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-40"
          >
            Next <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-2 text-center text-[11px] text-gray-500">
          Keyboard shortcuts: Arrow Left / Right or Space to step slides, N for speaker notes, G for grid, F for fullscreen.
        </p>
      </div>

      {/* Print-Only Full Deck (All 13 Slides Landscape PDF) */}
      <div className="hidden print:block print-deck space-y-0">
        {SLIDES.map((s, i) => (
          <section
            key={`print-${s.id}`}
            className={cn(
              'print-slide rounded-none p-6',
              i === 0 ? 'bg-[#121212] text-[#E4E4E7]' : 'bg-white text-gray-900',
            )}
          >
            {i !== 0 && (
              <header className="mb-4 pb-2 border-b border-gray-200 flex items-end justify-between">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-violet-700">
                    {String(s.number).padStart(2, '0')} | {s.kicker}
                  </div>
                  <h2 className="text-2xl font-semibold tracking-tight text-gray-900">{s.title}</h2>
                </div>
                <span className="text-[10px] font-mono text-gray-500">Slide {s.number} / {SLIDES.length}</span>
              </header>
            )}
            {renderSlideBody(i)}
          </section>
        ))}
      </div>

      {/* Screenshot Full-Size Lightbox Modal */}
      <dialog
        ref={dialogRef}
        {...({ closedby: 'any' } as Record<string, string>)}
        aria-labelledby={dialogTitleId}
        onClose={() => {
          if (lightbox) setLightbox(null);
        }}
        className="w-[calc(100dvw-2rem)] max-w-6xl rounded-3xl bg-white p-0 text-gray-900 shadow-2xl border border-gray-200 overflow-hidden print:hidden"
      >
        {lightbox && (
          <div className="flex flex-col max-h-[88dvh]">
            <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-gray-200 bg-white">
              <div>
                <h2 id={dialogTitleId} className="text-sm font-bold text-gray-900">{lightbox.title}</h2>
                <p className="text-xs text-gray-500">{lightbox.caption}</p>
              </div>
              <div className="flex items-center gap-2">
                {lightbox.route && (
                  <Link
                    href={lightbox.route}
                    onClick={() => setLightbox(null)}
                    className="inline-flex items-center gap-1 rounded-xl bg-gray-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-gray-800"
                  >
                    Open Live <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => setLightbox(null)}
                  aria-label="Close screenshot preview"
                  className="w-9 h-9 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-100"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="overflow-y-auto bg-gray-100 p-4">
              <img
                src={lightbox.src}
                alt={lightbox.alt}
                className="w-full h-auto rounded-2xl shadow-md border border-gray-200"
              />
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
