'use client';

import React, { useState } from 'react';
import { Activity } from 'lucide-react';
import type { CalendarDay } from '../../data/dashboardApi';
import { cn } from '../../lib/utils';

export function DataCompletenessEkg({
  days,
  minDate,
  maxDate,
}: {
  days: CalendarDay[];
  minDate?: string | null;
  maxDate?: string | null;
}) {
  const [hovered, setHovered] = useState<CalendarDay | null>(null);
  if (!days.length) return null;

  const colorMap: Record<string, string> = {
    ok: 'bg-emerald-500',
    quarantined: 'bg-amber-400',
    zero_conv: 'bg-orange-500',
    missing: 'bg-gray-200',
  };

  const countState = (key: 'meta' | 'instagram' | 'hotmart', val: string) =>
    days.filter((d) => d[key] === val).length;

  return (
    <section className="studio-card bg-white rounded-[24px] border border-gray-100 shadow-sm p-6 sm:p-8 mb-8">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-violet-700 mb-1">
            <Activity className="w-4 h-4" aria-hidden="true" />
            Data Completeness &amp; Anomaly EKG
          </div>
          <h2 className="text-xl font-semibold text-gray-900 tracking-tight">
            {days.length}-Day Coverage Strip ({minDate} → {maxDate})
          </h2>
          <p className="text-xs text-gray-500 mt-1">
            Inspect daily source coverage, field-quarantined Instagram rows, and zero-conversion Meta spend days at a glance.
          </p>
        </div>

        <div className="rounded-xl bg-gray-50 border border-gray-200 px-3.5 py-2 text-xs text-gray-700 w-full sm:w-auto sm:min-w-[260px] tnum">
          {hovered ? (
            <div className="flex flex-wrap gap-2.5">
              <strong className="text-gray-900">{hovered.day}</strong>
              <span>Meta: {hovered.meta}</span>
              <span>IG: {hovered.instagram}</span>
              <span>Hotmart: {hovered.hotmart}</span>
            </div>
          ) : (
            <span className="text-gray-500">Hover or tap a vertical slice to inspect a calendar date</span>
          )}
        </div>
      </div>

      <div className="space-y-3">
        {(
          [
            {
              key: 'meta' as const,
              label: 'Meta Ads',
              summary: `${countState('meta', 'ok')} ok · ${countState('meta', 'zero_conv')} zero-conv · ${countState('meta', 'missing')} unimported`,
            },
            {
              key: 'instagram' as const,
              label: 'Instagram',
              summary: `${countState('instagram', 'ok')} clean · ${countState('instagram', 'quarantined')} field-quarantined`,
            },
            {
              key: 'hotmart' as const,
              label: 'Hotmart',
              summary: `${countState('hotmart', 'ok')} active · ${countState('hotmart', 'missing')} zero-order days`,
            },
          ]
        ).map((track) => (
          <div key={track.key} className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="font-semibold text-gray-800">{track.label}</span>
              <span className="text-gray-500 tnum">{track.summary}</span>
            </div>
            <div className="flex h-5 sm:h-4 w-full rounded-md overflow-hidden gap-0 sm:gap-px bg-gray-100">
              {days.map((day) => (
                <div
                  key={`${track.key}-${day.day}`}
                  onMouseEnter={() => setHovered(day)}
                  onClick={() => setHovered(day)}
                  title={`${day.day} (${track.label}): ${day[track.key]}`}
                  className={cn('flex-1 min-w-0 h-full transition-opacity hover:opacity-75', colorMap[day[track.key]])}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-4 mt-4 pt-3 border-t border-gray-100 text-[11px] font-medium text-gray-600">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Validated Clean Day
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" /> Field-Quarantined (IG Neg. Interactions)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-orange-500" /> Spend &gt; 0 with 0 Attributed Purchases
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-gray-200" /> No Imported Records
        </span>
      </div>
    </section>
  );
}
