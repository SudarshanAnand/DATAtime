'use client';

import React, { useId, useState } from 'react';
import { BookOpen, ChevronDown, AlertCircle } from 'lucide-react';
import type { ModelCard } from '../../data/dashboardApi';

export function formatBrl(value: number, compact = false): string {
  if (!Number.isFinite(value)) return 'R$ 0.00';
  if (compact && Math.abs(value) >= 1_000_000) {
    return `R$ ${(value / 1_000_000).toFixed(2)}M`;
  }
  if (compact && Math.abs(value) >= 1000) {
    return `R$ ${(value / 1000).toFixed(1)}k`;
  }
  return `R$ ${value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatCount(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return Math.round(value).toLocaleString('en-US');
}

/**
 * Collapsible Academic Model Card rendered with a CSS Grid 0fr -> 1fr transition.
 * Discloses equation, empirical validation score, and explicit limitations for viva inspection.
 */
export function MlModelCard({
  card,
  badge,
  defaultOpen = false,
}: {
  card: ModelCard;
  badge?: string;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();

  return (
    <div className="mt-4 rounded-2xl border border-gray-200 bg-gray-50/80 overflow-hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-gray-100/70 transition-colors"
      >
        <span className="flex items-center gap-2 min-w-0">
          <BookOpen className="w-4 h-4 text-[#1D1F38] shrink-0" aria-hidden="true" />
          <span className="text-xs font-semibold text-gray-900 truncate">
            Model Card: {card.name}
          </span>
          {badge && (
            <span className="hidden sm:inline-block font-mono text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#1D1F38] text-[#D4F84F] tnum shrink-0">
              {badge}
            </span>
          )}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-gray-500 shrink-0 transition-transform duration-300 ${
            open ? 'rotate-180' : 'rotate-0'
          }`}
          aria-hidden="true"
        />
      </button>

      <div id={panelId} data-open={open ? 'true' : 'false'} className="fluid-panel">
        <div className="fluid-panel-inner min-h-0">
          <div className="px-4 pb-4 pt-1 border-t border-gray-200/70 space-y-2.5 text-xs">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                Mathematical Specification
              </div>
              <div className="rounded-xl bg-[#121212] text-[#E4E4E7] px-3 py-2 font-mono text-[11px] overflow-x-auto">
                {card.equation}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-white border border-gray-200 p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 mb-1">
                  Empirical Validation
                </div>
                <p className="text-gray-700 leading-relaxed">{card.validation}</p>
              </div>
              <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 p-3">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-800 mb-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Assumption &amp; Limitation
                </div>
                <p className="text-amber-950/85 leading-relaxed">{card.limitation}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
