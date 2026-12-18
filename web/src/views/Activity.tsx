'use client';

import React from 'react';
import { motion } from 'motion/react';
import { Activity as ActivityIcon, Target } from 'lucide-react';
import { ActivityGoalsCard } from '../components/activity/ActivityGoalsCard';
import { ActivityTimeline } from '../components/activity/ActivityTimeline';
import { DataCompletenessEkg } from '../components/activity/DataCompletenessEkg';
import { GeoCleaningShowcase } from '../components/activity/GeoCleaningShowcase';
import { EmptyState } from '../components/ui/EmptyState';
import { useDashboardData } from '../data/DashboardDataContext';

export function Activity() {
  const { summary, loading, error } = useDashboardData();
  const meta = summary?.by_source.find((row) => row.source === 'meta');
  const hasData = Boolean(summary?.available && summary.has_data && meta);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="max-w-6xl mx-auto w-full pb-10"
    >
      <div className="flex justify-between items-end mb-8">
        <div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-gray-900 mb-1.5">Activity &amp; Data Hygiene</h1>
          <p className="text-gray-600 font-medium text-sm sm:text-base">
            Validation yield gauges, 365-day coverage observability, and SHA-256 import audit logs.
          </p>
        </div>
      </div>

      {!hasData ? (
        <div className="flex flex-col md:flex-row gap-8 items-start w-full">
          <EmptyState
            className="flex-1 min-h-[360px] w-full bg-white rounded-3xl"
            icon={Target}
            title={loading ? 'Loading local data' : 'No Meta data'}
            description={loading ? 'Loading validated aggregates.' : error ?? 'No Meta rows match the selected date range.'}
          />
          <EmptyState
            className="flex-1 min-h-[360px] w-full bg-white rounded-3xl"
            icon={ActivityIcon}
            title="No import activity"
            description="Run the local importer or click Import CSV to display source audit facts."
          />
        </div>
      ) : (
        <>
          <DataCompletenessEkg
            days={summary?.calendar_coverage?.days ?? []}
            minDate={summary?.calendar_coverage?.min_date}
            maxDate={summary?.calendar_coverage?.max_date}
          />
          <div className="flex flex-col lg:flex-row gap-8 items-start">
            <ActivityGoalsCard
              metrics={{
                spend: meta?.ad_spend ?? 0,
                clicks: meta?.link_clicks ?? 0,
                purchases: meta?.purchases ?? 0,
                impressions: meta?.impressions ?? 0,
              }}
              imports={summary?.imports ?? []}
            />
            <ActivityTimeline imports={summary?.imports ?? []} issues={summary?.recent_issues ?? []} />
          </div>
          <GeoCleaningShowcase />
        </>
      )}
    </motion.div>
  );
}
