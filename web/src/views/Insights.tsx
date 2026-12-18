'use client';

import { motion } from 'motion/react';
import { Database, Cpu } from 'lucide-react';
import Link from 'next/link';
import { InsightsAdSpend } from '../components/insights/InsightsAdSpend';
import { InsightsRightColumn } from '../components/insights/InsightsRightColumn';
import { InvestmentDashboard } from '../components/insights/InvestmentDashboard';
import { HotmartCheckoutWaterfall } from '../components/insights/HotmartCheckoutWaterfall';
import { CheckoutHeatmapCard } from '../components/insights/CheckoutHeatmapCard';
import { TicketTierCard } from '../components/insights/TicketTierCard';
import { EnrichmentLabSection } from '../components/insights/EnrichmentLabSection';
import { DateRangePicker } from '../components/ui/DateRangePicker';
import { useDashboardData } from '../data/DashboardDataContext';

export function Insights() {
  const { summary, loading, error, start, end } = useDashboardData();

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="pb-12"
    >
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end mb-8 gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-gray-900 mb-1.5">Insights</h1>
            <p className="text-gray-600 font-medium text-sm sm:text-base">
              Unit economics, checkout leakage, 7×24 buyer cadence, and price-tier Pareto analysis.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <DateRangePicker />
            <Link
              href="/activity"
              className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-xl shadow-sm text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              <Database className="w-4 h-4 text-gray-500" aria-hidden="true" />
              Data status
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="rounded-3xl bg-white p-8 text-gray-600 border border-gray-100">Loading imported data…</div>
        ) : error || !summary?.available || !summary.has_data ? (
          <div className="rounded-3xl bg-white p-8 text-gray-600 border border-gray-100">
            {error ?? summary?.message ?? 'No rows match the selected date range.'}
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              <div className="xl:col-span-4 flex">
                <InsightsAdSpend summary={summary} />
              </div>
              <InsightsRightColumn summary={summary} />
            </div>

            <InvestmentDashboard summary={summary} />

            {/* Deep Hotmart & Cadence Enrichment */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7">
                <HotmartCheckoutWaterfall summary={summary} />
              </div>
              <div className="lg:col-span-5">
                <TicketTierCard summary={summary} />
              </div>
            </div>

            <CheckoutHeatmapCard summary={summary} />

            <EnrichmentLabSection start={start} end={end} />

            <div className="studio-card rounded-3xl bg-[#121212] text-[#E4E4E7] p-6 border border-[#242428] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#D4F84F]">
                  <Cpu className="w-4 h-4" aria-hidden="true" /> Local Pure-Python ML Suite
                </div>
                <p className="text-sm text-gray-300 mt-1">
                  Explore the 14-day Multiplicative Holt Forecast, K-Means + 2D PCA campaign clusters, and Adstock Hill Saturation Curve in Advisors.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Link
                  href="/geography"
                  className="btn-press px-4 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white text-xs font-bold hover:bg-white/20"
                >
                  Geography &amp; Lift &rarr;
                </Link>
                <Link
                  href="/advisors"
                  className="btn-press px-4 py-2.5 rounded-xl bg-[#D4F84F] border border-transparent text-gray-900 text-xs font-bold hover:brightness-95"
                >
                  Open ML Lab &rarr;
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
