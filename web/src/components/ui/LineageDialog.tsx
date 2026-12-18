'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { Database, ShieldCheck, X } from 'lucide-react';
import { fetchLineage, type LineageResponse } from '../../data/dashboardApi';

export function LineageDialog({
  open,
  focusId,
  onClose,
}: {
  open: boolean;
  focusId?: string | null;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [data, setData] = useState<LineageResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      dlg.showModal();
      setLoading(true);
      fetchLineage()
        .then(setData)
        .catch(() => undefined)
        .finally(() => setLoading(false));
    } else if (!open && dlg.open) {
      dlg.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      onClose={() => {
        if (open) onClose();
      }}
      className="w-[calc(100dvw-2rem)] max-w-3xl rounded-3xl bg-white p-0 text-gray-900 shadow-2xl border border-gray-200 overflow-hidden"
    >
      <div className="p-6 sm:p-7 max-h-[82dvh] overflow-y-auto space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#1D1F38] text-[#D4F84F] flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id={titleId} className="text-xl font-semibold text-gray-900 tracking-tight">
                Data Lineage &amp; SQL Provenance X-Ray
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Trace every headline KPI from raw CSV columns through Python validation and SQLite queries.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close lineage dialog"
            className="w-9 h-9 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-100"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {loading ? (
          <p className="text-sm text-gray-500">Loading lineage specifications…</p>
        ) : (
          <>
            <div className="space-y-3">
              {(data?.kpi_specs ?? []).map((spec) => {
                const isFocused = Boolean(focusId && spec.id === focusId);
                return (
                <div
                  key={spec.id}
                  className={`rounded-2xl border p-4 space-y-2 text-xs transition-all ${
                    isFocused
                      ? 'border-emerald-500 bg-emerald-50/40 ring-2 ring-emerald-200/80 shadow-sm'
                      : 'border-gray-200 bg-gray-50/70'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-gray-900 text-sm flex items-center gap-2">
                      {spec.label}
                      {isFocused && (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-700 text-white">
                          Selected Metric
                        </span>
                      )}
                    </span>
                    <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-white border border-gray-200 text-gray-700">
                      {spec.csv_file}
                    </span>
                  </div>
                  <div className="text-gray-600">
                    <strong className="text-gray-800">Columns:</strong> {spec.csv_columns.join(', ')}
                  </div>
                  <div className="text-gray-700">
                    <strong className="text-gray-800">Validation Rule:</strong> {spec.validation_rule}
                  </div>
                  <pre className="rounded-xl bg-[#121212] text-[#D4F84F] p-2.5 font-mono text-[11px] overflow-x-auto">
                    {spec.sql_query}
                  </pre>
                  <div className="flex items-center gap-1.5 text-[11px] text-emerald-800 font-medium">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    {spec.guardrail}
                  </div>
                </div>
                );
              })}
            </div>

            {data?.imports && data.imports.length > 0 && (
              <div className="border-t border-gray-100 pt-4">
                <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2.5">
                  Active SQLite Import Fingerprints &amp; Actor Attribution
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  {data.imports.map((imp) => (
                    <div key={imp.source} className="rounded-xl bg-gray-50 border border-gray-200 p-3 space-y-1">
                      <div className="font-bold text-gray-900 capitalize">{imp.source.replace('_', ' ')}</div>
                      <div className="text-[11px] text-gray-600">
                        By: <strong>{imp.actor_name ?? 'Local CLI'}</strong> ({imp.actor_roll ?? 'CLI'})
                      </div>
                      <div className="text-[10px] font-mono text-gray-500 truncate">
                        SHA: {imp.sha256.slice(0, 18)}…
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </dialog>
  );
}
