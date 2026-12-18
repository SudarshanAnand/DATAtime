'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { Upload, CheckCircle2, AlertTriangle, X, RotateCcw, FileSpreadsheet } from 'lucide-react';
import {
  cancelCsvUpload,
  confirmCsvUpload,
  previewCsvUpload,
  resetDemoData,
  type UploadPreview,
} from '../../data/dashboardApi';
import { useDashboardData } from '../../data/DashboardDataContext';

const SOURCE_OPTIONS = [
  {
    id: 'meta',
    label: 'Meta Ads CSV',
    columns: 'Day, Currency, Amount Spent (BRL), Impressions, Reach, Link Clicks, Purchases, Purchase Conversion Value',
    dateFmt: 'MM/DD/YYYY (BRL only)',
  },
  {
    id: 'instagram',
    label: 'Instagram Organic CSV',
    columns: 'Date, Profile Visits, Views, Reach, Content Interactions, Instagram Link Clicks',
    dateFmt: 'YYYY-MM-DD (field quarantine for negative interactions)',
  },
  {
    id: 'hotmart_sales',
    label: 'Hotmart Sales CSV',
    columns: 'Sale Date, Settlement Currency, Amount Received by Producer, Status',
    dateFmt: 'DD/MM/YYYY HH:MM[:SS] (Completed + non-completed statuses)',
  },
];

export function UploadCsvDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { refresh, session } = useDashboardData();
  const canImport = Boolean(session?.user?.can_import);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const sourceId = useId();
  const fileId = useId();
  const ackId = useId();

  const [source, setSource] = useState<'meta' | 'instagram' | 'hotmart_sales'>('instagram');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<UploadPreview | null>(null);
  const [ackReplace, setAckReplace] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      dlg.showModal();
    } else if (!open && dlg.open) {
      dlg.close();
    }
  }, [open]);

  // Light-dismiss fallback for browsers without HTMLDialogElement closedby support
  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg || 'closedBy' in HTMLDialogElement.prototype) return;
    const isOutside = (e: PointerEvent) => {
      const r = dlg.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dlg.close();
    };
    dlg.addEventListener('pointerdown', onDown);
    dlg.addEventListener('pointerup', onUp);
    return () => {
      dlg.removeEventListener('pointerdown', onDown);
      dlg.removeEventListener('pointerup', onUp);
    };
  }, []);

  const handleClose = async () => {
    if (preview) {
      await cancelCsvUpload(preview.upload_id).catch(() => undefined);
      setPreview(null);
    }
    setAckReplace(false);
    setError(null);
    setStatusMessage(null);
    setFile(null);
    onClose();
  };

  const handleValidate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Select a UTF-8 CSV file up to 64 MiB.');
      return;
    }
    setBusy(true);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await previewCsvUpload(source, file);
      setPreview(res);
      setAckReplace(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Validation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async () => {
    if (!preview || !ackReplace) return;
    setBusy(true);
    setError(null);
    try {
      await confirmCsvUpload(preview.upload_id, preview.sha256);
      setStatusMessage(`Committed ${preview.accepted_rows.toLocaleString()} accepted rows for ${preview.source.replace('_', ' ')}.`);
      setPreview(null);
      setFile(null);
      setAckReplace(false);
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not commit staged upload.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetDemo = async () => {
    setBusy(true);
    setError(null);
    try {
      await resetDemoData();
      setPreview(null);
      setStatusMessage('Restored all three packaged demo CSV datasets.');
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not restore demo data.');
    } finally {
      setBusy(false);
    }
  };

  const activeMeta = SOURCE_OPTIONS.find((item) => item.id === source)!;

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      onClose={() => {
        if (open) void handleClose();
      }}
      className="m-auto w-[calc(100dvw-2rem)] max-w-xl rounded-3xl bg-white p-0 text-gray-900 shadow-2xl border border-gray-200 overflow-hidden backdrop:bg-black/45 backdrop:backdrop-blur-[2px]"
    >
      <div className="p-5 sm:p-7 max-h-[85dvh] overflow-y-auto overscroll-contain">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-violet-100 text-violet-800 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h1 id={titleId} className="text-xl font-semibold tracking-tight text-gray-900">
                Validated CSV Import
              </h1>
              <p className="text-xs text-gray-500 mt-0.5">
                Stage, SHA-256 verify, inspect coverage, and atomically replace one source.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleClose()}
            aria-label="Close import dialog"
            className="w-10 h-10 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-100 shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div aria-live="polite" className="space-y-3 mb-4">
          {!canImport && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <strong>Read-Only Examiner Mode:</strong> Schema validation and SQLite CSV imports are restricted to authenticated team members (Sudarshan, Victor, or Sruti). Switch to a team member in the top-right avatar menu to test live imports.
              </div>
            </div>
          )}
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
              {error}
            </div>
          )}
          {statusMessage && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
              <span>{statusMessage}</span>
            </div>
          )}
        </div>

        {!preview ? (
          <form onSubmit={handleValidate} className="space-y-4">
            <div>
              <label htmlFor={sourceId} className="block text-xs font-semibold text-gray-700 mb-1.5">
                Target Source Schema
              </label>
              <select
                id={sourceId}
                value={source}
                onChange={(e) => setSource(e.target.value as 'meta' | 'instagram' | 'hotmart_sales')}
                className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900"
              >
                {SOURCE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <div className="mt-2 rounded-xl bg-gray-50 border border-gray-200/70 p-3 text-xs text-gray-600">
                <div className="font-semibold text-gray-800 mb-1">Required Columns ({activeMeta.dateFmt}):</div>
                <code className="text-[11px] text-gray-700 break-words">{activeMeta.columns}</code>
              </div>
            </div>

            <div>
              <label htmlFor={fileId} className="block text-xs font-semibold text-gray-700 mb-1.5">
                UTF-8 CSV File (max 64 MiB)
              </label>
              <input
                id={fileId}
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="block w-full rounded-xl border border-dashed border-gray-300 bg-gray-50 px-3 py-3 text-sm text-gray-700 file:mr-3 file:rounded-lg file:border-0 file:bg-gray-900 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-gray-800"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-gray-100">
              <button
                type="button"
                disabled={busy || !canImport}
                onClick={() => void handleResetDemo()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Restore Packaged Demo Data
              </button>
              <button
                type="submit"
                disabled={busy || !file || !canImport}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gray-900 text-white text-sm font-semibold hover:bg-gray-800 disabled:opacity-50"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                {busy ? 'Validating…' : 'Validate CSV'}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl bg-gray-50 border border-gray-200 p-4">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div>
                  <div className="text-sm font-semibold text-gray-900">{preview.filename}</div>
                  <div className="text-[11px] text-gray-500 font-mono">SHA-256: {preview.sha256.slice(0, 18)}…</div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-semibold">
                  Staged · 15m TTL
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                <div className="rounded-xl bg-white p-2.5 border border-gray-100">
                  <div className="text-[10px] uppercase font-semibold text-gray-500">Accepted</div>
                  <div className="text-lg font-bold text-emerald-700 tnum">{preview.accepted_rows.toLocaleString()}</div>
                </div>
                <div className="rounded-xl bg-white p-2.5 border border-gray-100">
                  <div className="text-[10px] uppercase font-semibold text-gray-500">Quarantined</div>
                  <div className="text-lg font-bold text-amber-700 tnum">{preview.quarantined_fields.toLocaleString()}</div>
                </div>
                <div className="rounded-xl bg-white p-2.5 border border-gray-100">
                  <div className="text-[10px] uppercase font-semibold text-gray-500">Excluded</div>
                  <div className="text-lg font-bold text-slate-700 tnum">{preview.excluded_rows.toLocaleString()}</div>
                </div>
                <div className="rounded-xl bg-white p-2.5 border border-gray-100">
                  <div className="text-[10px] uppercase font-semibold text-gray-500">Rejected</div>
                  <div className="text-lg font-bold text-rose-700 tnum">{preview.rejected_rows.toLocaleString()}</div>
                </div>
              </div>

              <div className="mt-3 text-xs text-gray-600 tnum">
                Date coverage: <strong>{preview.min_date}</strong> to <strong>{preview.max_date}</strong> ({preview.unique_days} days)
              </div>
            </div>

            {preview.shrink_warning && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="font-bold">Date-Coverage Shrink Warning</div>
                  <p className="mt-0.5">{preview.shrink_warning}</p>
                </div>
              </div>
            )}

            <label htmlFor={ackId} className="flex items-start gap-2.5 p-3 rounded-xl border border-gray-200 cursor-pointer text-xs text-gray-800">
              <input
                id={ackId}
                type="checkbox"
                checked={ackReplace}
                onChange={(e) => setAckReplace(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-gray-900"
              />
              <span>
                Replace active <strong>{preview.source.replace('_', ' ')}</strong> metrics with these{' '}
                <strong className="tnum">{preview.accepted_rows.toLocaleString()}</strong> accepted rows.
              </span>
            </label>

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-gray-100">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleClose()}
                className="px-4 py-2 rounded-xl border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy || !ackReplace}
                onClick={() => void handleConfirm()}
                className="px-5 py-2.5 rounded-xl bg-gray-900 text-white text-sm font-semibold hover:bg-gray-800 disabled:opacity-50"
              >
                {busy ? 'Committing…' : 'Confirm Import'}
              </button>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
