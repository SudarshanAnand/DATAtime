'use client';

import React from 'react';
import { motion } from 'motion/react';
import { ShieldAlert, TrendingUp, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { cn } from '../../lib/utils';
import type { AdvisorFinding } from '../../data/dashboardApi';

const SEVERITY_META: Record<
  AdvisorFinding['severity'],
  { label: string; badge: string; icon: typeof ShieldAlert; accent: string }
> = {
  critical: {
    label: 'Critical Signal',
    badge: 'bg-rose-500/20 text-rose-300 border-rose-400/30',
    icon: ShieldAlert,
    accent: 'text-rose-400',
  },
  warning: {
    label: 'Threshold Warning',
    badge: 'bg-amber-500/20 text-amber-300 border-amber-400/30',
    icon: AlertTriangle,
    accent: 'text-amber-400',
  },
  positive: {
    label: 'Positive Benchmark',
    badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30',
    icon: CheckCircle2,
    accent: 'text-emerald-400',
  },
  info: {
    label: 'Audit Notice',
    badge: 'bg-sky-500/20 text-sky-300 border-sky-400/30',
    icon: Info,
    accent: 'text-sky-400',
  },
};

export const AdvisorCard = ({ finding, index }: { finding: AdvisorFinding; index: number }) => {
  const meta = SEVERITY_META[finding.severity] ?? SEVERITY_META.info;
  const Icon = finding.category === 'efficiency' ? TrendingUp : meta.icon;

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: Math.min(index * 0.05, 0.3) }}
      className="bg-[#121212] rounded-[24px] p-6 border border-[#242428] shadow-sm flex flex-col justify-between"
    >
      <div>
        <div className="flex justify-between items-start gap-3 mb-4">
          <div className="w-10 h-10 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
            <Icon className={cn('w-5 h-5', meta.accent)} aria-hidden="true" />
          </div>
          <div className="flex items-center gap-2">
            <span className={cn('px-2.5 py-0.5 rounded-full text-[11px] font-semibold border', meta.badge)}>
              {meta.label}
            </span>
          </div>
        </div>

        <h3 className="text-base font-semibold text-white mb-2 tracking-tight leading-snug">{finding.title}</h3>
        <p className="text-xs text-gray-300 leading-relaxed mb-4">{finding.observation}</p>

        {finding.evidence.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-4">
            {finding.evidence.map((ev, idx) => (
              <span
                key={`${ev.metric}-${idx}`}
                className="px-2 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px] text-[#D4F84F] tnum"
              >
                {ev.metric}: {typeof ev.value === 'number' ? ev.value.toLocaleString() : ev.value} ({ev.period})
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="pt-3.5 border-t border-white/10 space-y-2 text-xs">
        <p className="text-gray-200 leading-relaxed">
          <strong className="text-white">Recommended Action:</strong> {finding.recommendation}
        </p>
        <div className="flex items-center justify-between text-[11px] text-gray-400">
          <span>Confidence: {finding.confidence}</span>
          <span>Deterministic SQLite Rule</span>
        </div>
        {finding.limitations.length > 0 && (
          <p className="text-[11px] text-gray-400 leading-snug">Boundary: {finding.limitations[0]}</p>
        )}
      </div>
    </motion.article>
  );
};
