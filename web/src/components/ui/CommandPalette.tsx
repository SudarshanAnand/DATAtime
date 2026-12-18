'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, Compass, Database, BrainCircuit, FileSpreadsheet, Activity, X, Sparkles } from 'lucide-react';
import { useDashboardData } from '../../data/DashboardDataContext';
import { cn } from '../../lib/utils';

type CommandAction = {
  id: string;
  label: string;
  subtitle: string;
  group: 'Viva Tour' | 'Navigation' | 'Tools';
  icon: typeof Compass;
  run: () => void;
};

export function CommandPalette({
  open,
  onClose,
  onOpenUpload,
  onOpenLineage,
}: {
  open: boolean;
  onClose: () => void;
  onOpenUpload: () => void;
  onOpenLineage: () => void;
}) {
  const router = useRouter();
  const { session } = useDashboardData();
  const canViewSlides = Boolean(session?.user?.can_import);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const [query, setQuery] = useState('');

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      dlg.showModal();
      setTimeout(() => inputRef.current?.focus(), 30);
    } else if (!open && dlg.open) {
      dlg.close();
    }
  }, [open]);

  const actions: CommandAction[] = [
    ...(canViewSlides
      ? [
          {
            id: 'tour-slides',
            label: 'Open Capstone Presentation Deck (13 Slides)',
            subtitle: 'Interactive projector slides, speaker notes, full-size screenshots, and PDF print',
            group: 'Viva Tour' as const,
            icon: Sparkles,
            run: () => router.push('/presentation'),
          },
        ]
      : []),
    {
      id: 'tour-lineage',
      label: 'Viva Stop 1: Hotmart +2,878 Minute-Timestamp Recovery',
      subtitle: 'Inspect CSV columns, SHA-256 hash, and SQL proof in Lineage X-Ray',
      group: 'Viva Tour',
      icon: Sparkles,
      run: () => {
        router.push('/');
        onOpenLineage();
      },
    },
    {
      id: 'tour-ig',
      label: 'Viva Stop 2: Instagram 190-Day Field Quarantine',
      subtitle: 'View 365-day Coverage EKG & 780k preserved Profile Visits on Activity',
      group: 'Viva Tour',
      icon: Activity,
      run: () => router.push('/activity'),
    },
    {
      id: 'tour-ml',
      label: 'Viva Stop 3: Local ML Suite (Adstock Ridge, K-Means PCA, 14d Forecast)',
      subtitle: 'Explore Walk-Forward CV Model Cards, Anomaly MAD Z-Scores & MCP Sandbox',
      group: 'Viva Tour',
      icon: BrainCircuit,
      run: () => router.push('/advisors'),
    },
    {
      id: 'tour-heatmap',
      label: 'Viva Stop 4: Checkout Leakage (R$608k) & 7×24 Buyer Heatmap',
      subtitle: 'Inspect Overdue recovery targets & ticket-tier Pareto on Insights',
      group: 'Viva Tour',
      icon: FileSpreadsheet,
      run: () => router.push('/insights'),
    },
    {
      id: 'tour-geography',
      label: 'Viva Stop 5: Geography Map & Product-Region Lift (Chi-square 80.4)',
      subtitle: 'Brazil bubble map, state product lifts, payment friction, and bundles',
      group: 'Viva Tour',
      icon: Compass,
      run: () => router.push('/geography'),
    },
    { id: 'nav-overview', label: 'Go to Overview', subtitle: 'Headline KPIs, Recipient/Product Filters & Attribution Sandbox', group: 'Navigation', icon: Compass, run: () => router.push('/') },
    { id: 'nav-geography', label: 'Go to Geography', subtitle: 'Brazil Bubble Map, Top Cities, Affinity Lift & FX Split', group: 'Navigation', icon: Compass, run: () => router.push('/geography') },
    { id: 'nav-insights', label: 'Go to Insights', subtitle: 'Checkout Funnel, 7×24 Heatmap & Ticket Tiers', group: 'Navigation', icon: Compass, run: () => router.push('/insights') },
    { id: 'nav-activity', label: 'Go to Activity & Hygiene', subtitle: '365-Day EKG & SHA-256 Audit Logs', group: 'Navigation', icon: Compass, run: () => router.push('/activity') },
    { id: 'nav-advisors', label: 'Go to Local AI & Advisors', subtitle: 'ML Model Cards, PCA Regimes, Forecast & MCP Sandbox', group: 'Navigation', icon: Compass, run: () => router.push('/advisors') },
    { id: 'nav-reports', label: 'Go to Audited Reports', subtitle: 'Timeline Browser & CSV/JSON Exports', group: 'Navigation', icon: Compass, run: () => router.push('/reports') },
    { id: 'tool-lineage', label: 'Open Data Lineage & SQL Provenance X-Ray', subtitle: 'Verify exact CSV -> SQLite -> UI equations', group: 'Tools', icon: Database, run: onOpenLineage },
    { id: 'tool-upload', label: 'Import & Validate CSV Source', subtitle: 'Stage, SHA-256 verify, and check coverage shrink', group: 'Tools', icon: FileSpreadsheet, run: onOpenUpload },
  ];

  const q = query.trim().toLowerCase();
  const filtered = q
    ? actions.filter((a) => a.label.toLowerCase().includes(q) || a.subtitle.toLowerCase().includes(q) || a.group.toLowerCase().includes(q))
    : actions;

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      onClose={() => {
        if (open) {
          setQuery('');
          onClose();
        }
      }}
      className="w-[calc(100dvw-2rem)] max-w-xl rounded-3xl bg-white p-0 text-gray-900 shadow-2xl border border-gray-200 overflow-hidden"
    >
      <div className="p-4 border-b border-gray-100 flex items-center gap-3">
        <Search className="w-4 h-4 text-gray-400 shrink-0" aria-hidden="true" />
        <h2 id={titleId} className="visually-hidden">Command Palette &amp; Viva Tour</h2>
        <input
          id="command-palette-search"
          name="command_search"
          aria-label="Search views, Viva Tour stops, ML models, or Lineage X-Ray"
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search views, Viva Tour stops, ML models, or Lineage X-Ray…"
          className="flex-1 bg-transparent text-sm text-gray-900 outline-none placeholder:text-gray-400"
        />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close command palette"
          className="w-8 h-8 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-100"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="p-3 max-h-[60vh] overflow-y-auto space-y-1.5">
        {filtered.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onClose();
                setQuery('');
                item.run();
              }}
              className="w-full text-left px-3.5 py-2.5 rounded-2xl hover:bg-gray-50 flex items-start gap-3 transition-colors group"
            >
              <div
                className={cn(
                  'w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5',
                  item.group === 'Viva Tour'
                    ? 'bg-violet-100 text-violet-800'
                    : item.group === 'Tools'
                      ? 'bg-[#D4F84F]/60 text-gray-900'
                      : 'bg-gray-100 text-gray-700',
                )}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-gray-900 group-hover:text-violet-800">{item.label}</span>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 shrink-0">
                    {item.group}
                  </span>
                </div>
                <p className="text-[11px] text-gray-500 mt-0.5 truncate">{item.subtitle}</p>
              </div>
            </button>
          );
        })}
        {filtered.length === 0 && (
          <p className="text-xs text-gray-500 text-center py-6">No matching actions found.</p>
        )}
      </div>
    </dialog>
  );
}
