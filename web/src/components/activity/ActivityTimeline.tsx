'use client';

import React from 'react';
import { AlertCircle, CheckCircle2, Download } from 'lucide-react';
import { cn } from '../../lib/utils';
import { rejectionReportUrl, type ImportAudit, type IssueItem } from '../../data/dashboardApi';

export const ActivityTimeline = ({
  imports,
  issues,
}: {
  imports: ImportAudit[];
  issues: IssueItem[];
}) => {
  return (
    <div className="bg-white rounded-[24px] border border-gray-100 shadow-sm p-6 sm:p-8 flex-1 w-full space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-gray-900 tracking-tight">Import Audit &amp; Hygiene Log</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            SHA-256 provenance, date coverage, and sanitized field-quarantine / status records.
          </p>
        </div>
        <a
          href={rejectionReportUrl()}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gray-900 text-white text-xs font-semibold hover:bg-gray-800 transition-colors"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Download Hygiene CSV
        </a>
      </div>

      {/* Audit cards */}
      <div className="space-y-3">
        {imports.map((item) => {
          const hasNotes = item.quarantined_fields > 0 || item.excluded_rows > 0 || item.rejected_rows > 0;
          return (
            <div
              key={item.source}
              className="p-4 rounded-2xl bg-gray-50/70 border border-gray-200/70 flex items-start gap-3.5"
            >
              <div
                className={cn(
                  'w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-0.5',
                  hasNotes ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700',
                )}
              >
                {hasNotes ? (
                  <AlertCircle className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold text-gray-900 text-sm">
                    <span className="capitalize">{item.source.replace('_', ' ')}</span> ({item.filename})
                  </h3>
                  <span className="text-[11px] font-medium text-gray-500 tnum">
                    {item.imported_at.replace('T', ' ').replace('+00:00', ' UTC')}
                  </span>
                </div>
                <p className="text-xs text-gray-700 mt-1 tnum">
                  <strong>{item.accepted_rows.toLocaleString()}</strong> accepted ·{' '}
                  <strong>{item.quarantined_fields.toLocaleString()}</strong> field-quarantined ·{' '}
                  <strong>{item.excluded_rows.toLocaleString()}</strong> status exclusions ·{' '}
                  <strong>{item.rejected_rows.toLocaleString()}</strong> rejected
                </p>
                <div className="text-[11px] text-gray-500 mt-1 font-mono truncate">
                  Coverage: {item.min_date ?? '-'} → {item.max_date ?? '-'} · By: {item.actor_name ?? 'Local CLI'} ({item.actor_roll ?? 'CLI'}) · SHA-256: {item.sha256.slice(0, 16)}…
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Sanitized Issue Sample Table */}
      {issues.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-gray-900 mb-2">
            Sample Audit Events (First {issues.length} Sanitized Records)
          </h3>
          <div className="table-wrapper rounded-2xl border border-gray-200">
            <table className="text-left text-xs">
              <caption className="visually-hidden">Sanitized validation and quarantine log entries</caption>
              <thead className="bg-gray-50 text-[11px] uppercase tracking-wider text-gray-500">
                <tr>
                  <th scope="col" className="px-3 py-2 font-semibold">Source</th>
                  <th scope="col" className="px-3 py-2 font-semibold">Row</th>
                  <th scope="col" className="px-3 py-2 font-semibold">Date</th>
                  <th scope="col" className="px-3 py-2 font-semibold">Rule</th>
                  <th scope="col" className="px-3 py-2 font-semibold">Disposition</th>
                  <th scope="col" className="px-3 py-2 font-semibold">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {issues.slice(0, 20).map((issue, idx) => (
                  <tr key={`${issue.source}-${issue.row_number}-${idx}`} className="hover:bg-gray-50">
                    <th scope="row" className="px-3 py-2 font-semibold text-gray-800 bg-white capitalize">
                      {issue.source.replace('_', ' ')}
                    </th>
                    <td className="px-3 py-2 tnum text-gray-600">{issue.row_number}</td>
                    <td className="px-3 py-2 tnum text-gray-600 whitespace-nowrap">{issue.day ?? '-'}</td>
                    <td className="px-3 py-2 font-mono text-[11px] text-gray-800">{issue.rule_code}</td>
                    <td className="px-3 py-2">
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-full text-[10px] font-semibold',
                          issue.disposition === 'field_quarantined'
                            ? 'bg-amber-100 text-amber-900'
                            : issue.disposition === 'excluded'
                              ? 'bg-slate-100 text-slate-800'
                              : 'bg-rose-100 text-rose-900',
                        )}
                      >
                        {issue.disposition}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-gray-600">{issue.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
