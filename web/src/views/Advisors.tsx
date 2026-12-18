'use client';

import React, { useEffect, useId, useState } from 'react';
import {
  Brain,
  TrendingUp,
  ShieldAlert,
  Zap,
  Terminal,
  Play,
  Cpu,
  SlidersHorizontal,
  Copy,
  Check,
  Download,
} from 'lucide-react';
import { LayoutGroup, motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { CuteBot } from '../components/advisors/CuteBot';
import { AdviceBubble } from '../components/advisors/AdviceBubble';
import { AdvisorCard } from '../components/advisors/AdvisorCard';
import { ForecastFanChart } from '../components/ml/ForecastFanChart';
import { KMeansPcaScatter } from '../components/ml/KMeansPcaScatter';
import { AdstockSaturationChart } from '../components/ml/AdstockSaturationChart';
import { AnomalyAndRecoveryPanel } from '../components/ml/AnomalyAndRecoveryPanel';
import { DateRangePicker } from '../components/ui/DateRangePicker';
import { useDashboardData } from '../data/DashboardDataContext';
import {
  callMcpTool,
  fetchAdvisors,
  fetchMlInsights,
  listMcpTools,
  mlReproUrl,
  type AdvisorFinding,
  type McpToolSpec,
  type MlInsightsResponse,
} from '../data/dashboardApi';

type AdvisorTab = 'ml' | 'rules' | 'mcp';

export function Advisors() {
  const { start, end } = useDashboardData();
  const prefersReducedMotion = useReducedMotion();

  const [activeTab, setActiveTab] = useState<AdvisorTab>('ml');

  const [roasTarget, setRoasTarget] = useState(2.5);
  const [ctrFloor, setCtrFloor] = useState(0.75);
  const [overdueAlert, setOverdueAlert] = useState(15.0);

  const [findings, setFindings] = useState<AdvisorFinding[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [mlData, setMlData] = useState<MlInsightsResponse | null>(null);
  const [mlLoading, setMlLoading] = useState(true);
  const [mlError, setMlError] = useState<string | null>(null);

  const [mcpTools, setMcpTools] = useState<McpToolSpec[]>([]);
  const [selectedTool, setSelectedTool] = useState('get_funnel_dropoffs');
  const [mcpOutput, setMcpOutput] = useState<string | null>(null);
  const [mcpBusy, setMcpBusy] = useState(false);
  const [copiedMcp, setCopiedMcp] = useState(false);

  const roasId = useId();
  const ctrId = useId();
  const overdueId = useId();
  const toolSelectId = useId();
  const baseTabId = useId();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchAdvisors({
      start,
      end,
      roas_target: roasTarget,
      ctr_floor_pct: ctrFloor,
      overdue_alert_pct: overdueAlert,
    })
      .then((res) => {
        if (!cancelled) setFindings(res.findings);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to evaluate diagnostic rules.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [start, end, roasTarget, ctrFloor, overdueAlert]);

  useEffect(() => {
    let cancelled = false;
    setMlLoading(true);
    setMlError(null);
    fetchMlInsights(start, end)
      .then((res) => {
        if (!cancelled) setMlData(res);
      })
      .catch((err) => {
        if (!cancelled) setMlError(err instanceof Error ? err.message : 'Unable to load Local ML insights.');
      })
      .finally(() => {
        if (!cancelled) setMlLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [start, end]);

  useEffect(() => {
    listMcpTools().then(setMcpTools).catch(() => undefined);
  }, []);

  const handleRunTool = async () => {
    setMcpBusy(true);
    try {
      const args =
        selectedTool === 'compare_periods'
          ? {
              period_a_start: '2025-06-01',
              period_a_end: '2025-06-30',
              period_b_start: '2025-11-01',
              period_b_end: '2025-11-30',
            }
          : { start: start ?? undefined, end: end ?? undefined };
      const res = await callMcpTool(selectedTool, args);
      setMcpOutput(JSON.stringify(res, null, 2));
    } catch (err) {
      setMcpOutput(err instanceof Error ? err.message : 'MCP execution failed.');
    } finally {
      setMcpBusy(false);
    }
  };

  const handleCopyMcp = async () => {
    if (!mcpOutput) return;
    await navigator.clipboard.writeText(mcpOutput);
    setCopiedMcp(true);
    setTimeout(() => setCopiedMcp(false), 1800);
  };

  const tabs: Array<{ id: AdvisorTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'ml', label: 'Local AI & ML Lab', icon: Cpu },
    { id: 'rules', label: `Diagnostic Rules (${findings.length})`, icon: SlidersHorizontal },
    { id: 'mcp', label: 'Read-Only MCP Sandbox', icon: Terminal },
  ];

  const onTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setActiveTab(tabs[(idx + 1) % tabs.length].id);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setActiveTab(tabs[(idx - 1 + tabs.length) % tabs.length].id);
    }
  };

  return (
    <div className="max-w-6xl mx-auto w-full pb-20">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end mb-6 gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-gray-900 mb-1.5">
            Local ML Lab, Advisors &amp; Read-Only MCP
          </h1>
          <p className="text-gray-600 font-medium text-sm sm:text-base">
            Zero-API pure-Python forecasting, clustering, adstock modeling, and SQLite-grounded diagnostic verification.
          </p>
        </div>
        <DateRangePicker />
      </div>

      {/* Hero Section with Bot and Active Engines */}
      <div className="relative w-full h-[320px] mb-8 rounded-3xl bg-gradient-to-b from-orange-50/70 to-white border border-orange-100 flex items-center justify-center overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[260px] h-[260px] bg-orange-200/40 rounded-full blur-[80px] pointer-events-none" />
        <CuteBot />

        <AdviceBubble className="hidden md:flex top-8 left-[5%] xl:left-[12%]" delay={0.1}>
          <div className="w-9 h-9 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-600 shrink-0">
            <TrendingUp className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xs font-bold text-gray-900">14d Holt Forecast</div>
            <div className="text-[11px] text-gray-600 tnum">
              {mlData?.holt_forecast.available
                ? `${mlData.holt_forecast.mae_improvement_pct.toFixed(1)}% lower MAE vs naive`
                : 'Weekday-seasonal projection'}
            </div>
          </div>
        </AdviceBubble>

        <AdviceBubble className="hidden md:flex bottom-10 left-[4%] xl:left-[10%]" delay={0.2}>
          <div className="w-9 h-9 rounded-full bg-rose-50 flex items-center justify-center text-rose-600 shrink-0">
            <ShieldAlert className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xs font-bold text-gray-900">MAD Anomaly Guard</div>
            <div className="text-[11px] text-gray-600 tnum">
              {mlData?.mad_anomalies.available
                ? `${mlData.mad_anomalies.anomalies.length} outlier days flagged (|Z| ≥ 3.5)`
                : 'Robust |Z| ≥ 3.5 detector'}
            </div>
          </div>
        </AdviceBubble>

        <AdviceBubble className="hidden md:flex top-10 right-[5%] xl:right-[12%]" delay={0.3}>
          <div className="w-9 h-9 rounded-full bg-violet-50 flex items-center justify-center text-violet-600 shrink-0">
            <Brain className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xs font-bold text-gray-900">K-Means + 2D PCA</div>
            <div className="text-[11px] text-gray-600 tnum">
              {mlData?.kmeans_pca.available
                ? `Silhouette ${mlData.kmeans_pca.silhouette_score.toFixed(3)} across 4 regimes`
                : 'Unsupervised 4-regime clusters'}
            </div>
          </div>
        </AdviceBubble>

        <AdviceBubble className="hidden md:flex bottom-12 right-[4%] xl:right-[10%]" delay={0.4}>
          <div className="w-9 h-9 rounded-full bg-amber-50 flex items-center justify-center text-amber-600 shrink-0">
            <Zap className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xs font-bold text-gray-900">Adstock Saturation</div>
            <div className="text-[11px] text-gray-600 tnum">
              {mlData?.adstock_ridge.available
                ? `Half-life ${mlData.adstock_ridge.half_life_days.toFixed(1)}d • R² ${mlData.adstock_ridge.in_sample_r2.toFixed(2)}`
                : '3-fold CV spend decay'}
            </div>
          </div>
        </AdviceBubble>
      </div>

      {/* Accessible Tab Switcher with Fluid Spring Indicator */}
      <LayoutGroup id="advisors-tabs">
        <div
          role="tablist"
          aria-label="Advisors and Local ML workspaces"
          className="inline-flex flex-wrap items-center gap-1.5 rounded-2xl bg-white border border-gray-200 p-1.5 mb-7 shadow-sm"
        >
          {tabs.map((tab, idx) => {
            const selected = activeTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                id={`${baseTabId}-tab-${tab.id}`}
                role="tab"
                type="button"
                aria-selected={selected}
                aria-controls={`${baseTabId}-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => onTabKeyDown(e, idx)}
                className={`relative px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors ${
                  selected ? 'text-[#D4F84F]' : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {selected && (
                  <motion.span
                    layoutId="advisor-active-tab-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-[#1D1F38] z-0"
                  />
                )}
                <Icon className="relative z-10 w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </LayoutGroup>

      {/* Panel 1: Local AI & ML Lab */}
      <div
        id={`${baseTabId}-panel-ml`}
        role="tabpanel"
        aria-labelledby={`${baseTabId}-tab-ml`}
        hidden={activeTab !== 'ml'}
        className="space-y-6"
      >
        {mlLoading ? (
          <div className="rounded-3xl bg-white border border-gray-200 p-8 text-sm text-gray-600">
            Computing pure-Python cross-validated ML suite from SQLite daily signals…
          </div>
        ) : mlError ? (
          <div className="rounded-3xl bg-rose-50 border border-rose-200 p-6 text-sm text-rose-800">
            {mlError}
          </div>
        ) : mlData ? (
          <AnimatePresence mode="wait">
            <motion.div
              key={`${start ?? 'all'}-${end ?? 'all'}`}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28 }}
              className="space-y-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white border border-gray-200 px-4 py-3 text-xs">
                <span className="text-gray-600">
                  Export raw model outputs as CSV to verify forecast intervals, PCA coordinates, and cluster labels independently.
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={mlReproUrl('forecast', start, end)}
                    className="btn-press inline-flex items-center gap-1.5 rounded-xl bg-gray-900 px-3 py-1.5 font-semibold text-white hover:bg-gray-800"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    Forecast CSV
                  </a>
                  <a
                    href={mlReproUrl('clusters', start, end)}
                    className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3 py-1.5 font-semibold text-gray-800 hover:bg-gray-50"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    Clusters CSV
                  </a>
                </div>
              </div>
              <ForecastFanChart data={mlData.holt_forecast} />
              <KMeansPcaScatter data={mlData.kmeans_pca} />
              <AdstockSaturationChart data={mlData.adstock_ridge} />
              <AnomalyAndRecoveryPanel
                anomaliesData={mlData.mad_anomalies}
                recoveryData={mlData.recovery_scoring}
              />
            </motion.div>
          </AnimatePresence>
        ) : null}
      </div>

      {/* Panel 2: Deterministic Diagnostic Rules */}
      <div
        id={`${baseTabId}-panel-rules`}
        role="tabpanel"
        aria-labelledby={`${baseTabId}-tab-rules`}
        hidden={activeTab !== 'rules'}
      >
        <section className="bg-white rounded-3xl border border-gray-200 p-6 mb-8 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-semibold text-gray-900">Interactive Diagnostic Thresholds</h2>
            <span className="text-xs text-gray-500">Adjust thresholds to re-evaluate imported SQLite periods live</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
            <div>
              <div className="flex justify-between font-semibold text-gray-700 mb-1.5">
                <label htmlFor={roasId}>Minimum Meta ROAS Target</label>
                <span className="text-violet-700 tnum">{roasTarget.toFixed(2)}x</span>
              </div>
              <input
                id={roasId}
                type="range"
                min="1.0"
                max="5.0"
                step="0.25"
                value={roasTarget}
                onChange={(e) => setRoasTarget(Number(e.target.value))}
                className="w-full accent-gray-900"
              />
            </div>
            <div>
              <div className="flex justify-between font-semibold text-gray-700 mb-1.5">
                <label htmlFor={ctrId}>Link CTR Floor (%)</label>
                <span className="text-violet-700 tnum">{ctrFloor.toFixed(2)}%</span>
              </div>
              <input
                id={ctrId}
                type="range"
                min="0.30"
                max="1.80"
                step="0.05"
                value={ctrFloor}
                onChange={(e) => setCtrFloor(Number(e.target.value))}
                className="w-full accent-gray-900"
              />
            </div>
            <div>
              <div className="flex justify-between font-semibold text-gray-700 mb-1.5">
                <label htmlFor={overdueId}>Hotmart Overdue Alert (%)</label>
                <span className="text-violet-700 tnum">{overdueAlert.toFixed(0)}%</span>
              </div>
              <input
                id={overdueId}
                type="range"
                min="5"
                max="30"
                step="1"
                value={overdueAlert}
                onChange={(e) => setOverdueAlert(Number(e.target.value))}
                className="w-full accent-gray-900"
              />
            </div>
          </div>
        </section>

        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900 tracking-tight">
            Audited Observations ({findings.length})
          </h2>
        </div>

        {loading ? (
          <div className="rounded-3xl bg-white p-8 border border-gray-100 text-sm text-gray-600">
            Evaluating deterministic rules against SQLite…
          </div>
        ) : error ? (
          <div className="rounded-3xl bg-rose-50 p-6 border border-rose-200 text-sm text-rose-800">{error}</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-10">
            {findings.map((finding, i) => (
              <AdvisorCard key={finding.id} finding={finding} index={i} />
            ))}
          </div>
        )}
      </div>

      {/* Panel 3: Read-Only MCP Tool Sandbox */}
      <div
        id={`${baseTabId}-panel-mcp`}
        role="tabpanel"
        aria-labelledby={`${baseTabId}-tab-mcp`}
        hidden={activeTab !== 'mcp'}
      >
        <section className="bg-white rounded-3xl border border-gray-200 p-6 sm:p-8 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gray-900 text-[#D4F84F] flex items-center justify-center">
                <Terminal className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Read-Only MCP Tool Sandbox</h2>
                <p className="text-xs text-gray-500">
                  Inspect the 5 bounded analytical tools exposed by FastAPI (arbitrary SQL and mutations excluded).
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor={toolSelectId} className="visually-hidden">
                Select read-only MCP tool
              </label>
              <select
                id={toolSelectId}
                value={selectedTool}
                onChange={(e) => setSelectedTool(e.target.value)}
                className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-900"
              >
                {(mcpTools.length > 0
                  ? mcpTools
                  : [
                      { name: 'get_kpi_summary', description: '' },
                      { name: 'compare_periods', description: '' },
                      { name: 'get_funnel_dropoffs', description: '' },
                      { name: 'list_data_quality_issues', description: '' },
                      { name: 'get_reconciliation_status', description: '' },
                    ]
                ).map((tool) => (
                  <option key={tool.name} value={tool.name}>
                    {tool.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={mcpBusy}
                onClick={() => void handleRunTool()}
                className="btn-press inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gray-900 text-white text-xs font-semibold hover:bg-gray-800 disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                {mcpBusy ? 'Running…' : 'Execute Tool'}
              </button>
            </div>
          </div>

          <div aria-live="polite" className="relative">
            {mcpOutput ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => void handleCopyMcp()}
                  className="btn-press absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#E4E4E7] px-2.5 py-1.5 text-[11px] font-medium"
                >
                  {copiedMcp ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#D4F84F]" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      Copy JSON
                    </>
                  )}
                </button>
                <pre className="rounded-2xl bg-[#121212] text-[#E4E4E7] p-4 pt-12 text-[11px] font-mono overflow-x-auto max-h-80">
                  {mcpOutput}
                </pre>
              </div>
            ) : (
              <div className="rounded-2xl bg-gray-50 border border-dashed border-gray-200 p-4 text-xs text-gray-500">
                Select any allowlisted MCP tool above and click <strong>Execute Tool</strong> to inspect its live JSON output.
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
