export type SourceSummary = {
  source: string;
  currency: string | null;
  ad_spend?: number | null;
  impressions?: number | null;
  reach?: number | null;
  link_clicks?: number | null;
  purchases?: number | null;
  revenue?: number | null;
  profile_visits?: number | null;
  views?: number | null;
  interactions?: number | null;
  ad_rows?: number;
  zero_spend_purchases?: number;
};

export type ImportAudit = {
  source: string;
  filename: string;
  sha256: string;
  imported_at: string;
  accepted_rows: number;
  rejected_rows: number;
  excluded_rows: number;
  quarantined_fields: number;
  status_counts: string;
  min_date: string | null;
  max_date: string | null;
  notes: string;
  actor_name?: string;
  actor_roll?: string;
};

export type StatusRow = {
  currency: string;
  status: string;
  count: number;
  amount: number;
};

export type MonthlyStatusRow = StatusRow & {
  month: string;
};

export type TicketTierRow = {
  currency: string;
  tier_code: string;
  tier_label: string;
  sort_order: number;
  count: number;
  amount: number;
};

export type HeatmapCell = {
  currency: string;
  weekday: number;
  hour: number;
  count: number;
  amount: number;
};

export type IssueCount = {
  source: string;
  rule_code: string;
  disposition: string;
  count: number;
};

export type IssueItem = {
  source: string;
  row_number: number;
  day: string | null;
  rule_code: string;
  disposition: string;
  message: string;
};

export type CalendarDay = {
  day: string;
  meta: 'ok' | 'zero_conv' | 'missing';
  instagram: 'ok' | 'quarantined' | 'missing';
  hotmart: 'ok' | 'missing';
};

export type DashboardSummary = {
  available: boolean;
  has_data: boolean;
  message?: string;
  range?: { start: string | null; end: string | null };
  preferences?: { currency?: 'ALL' | 'BRL' | 'USD' };
  by_source: SourceSummary[];
  imports: ImportAudit[];
  trends: Array<Record<string, string | number | null>>;
  hotmart_statuses: StatusRow[];
  hotmart_status_monthly: MonthlyStatusRow[];
  hotmart_ticket_tiers: TicketTierRow[];
  hotmart_hourly_heatmap: HeatmapCell[];
  issue_summary: IssueCount[];
  recent_issues: IssueItem[];
  calendar_coverage?: {
    min_date: string | null;
    max_date: string | null;
    days: CalendarDay[];
  };
  latest_instagram_reach?: { day: string; reach: number } | null;
  definitions: Record<string, string>;
};

export type TeamMember = {
  username: string;
  full_name: string;
  bits_id: string;
  role: string;
  initials: string;
  can_import: boolean;
  has_password?: boolean;
  expires_at?: string;
};

export type AuthSessionState = {
  authenticated: boolean;
  user: TeamMember | null;
  needs_setup: boolean;
  team_roster: TeamMember[];
};

export type AdvisorEvidence = {
  metric: string;
  value: number | string;
  period: string;
  source: string;
};

export type AdvisorFinding = {
  id: string;
  title: string;
  category: string;
  severity: 'critical' | 'warning' | 'positive' | 'info';
  observation: string;
  evidence: AdvisorEvidence[];
  recommendation: string;
  confidence: 'high' | 'medium' | 'low';
  limitations: string[];
};

export type AskAction = {
  label: string;
  kind: 'navigate' | 'range' | 'lineage';
  target: string;
};

export type AskAnswer = {
  observation: string;
  evidence: AdvisorEvidence[];
  recommendation: string;
  confidence: string;
  limitations: string[];
  retrieval_method?: string;
  local_llm_model?: string;
  suggested_questions?: string[];
  actions?: AskAction[];
};

export type EnrichmentResponse = {
  available: boolean;
  pareto_gini: {
    gini_index: number;
    active_days: number;
    days_for_80_pct: number;
    days_for_80_pct_share: number;
    total_brl: number;
    curve: Array<{ day_pct: number; rev_pct: number }>;
  };
  monthly_risk: Array<{
    month: string;
    completed: number;
    completed_brl: number;
    overdue: number;
    overdue_brl: number;
    canceled: number;
    expired: number;
    refunded: number;
    chargeback: number;
    loss_brl: number;
    attempts: number;
    overdue_pct: number;
    refund_cancel_pct: number;
    expired_pct: number;
    aov_brl: number;
  }>;
  launch_pulse: Array<{
    day: string;
    total_orders: number;
    total_brl: number;
    peak_15m_label: string;
    peak_15m_orders: number;
    peak_15m_brl: number;
    hourly: Array<{ hour: number; count: number; amount: number }>;
  }>;
  meta_zero_spend: {
    total_rows: number;
    total_purchases: number;
    total_value: number;
    months: Array<{
      month: string;
      zero_spend_rows: number;
      zero_spend_purchases: number;
      zero_spend_value: number;
    }>;
  };
  ig_views_breakpoint: {
    total_days: number;
    zero_views_days: number;
    active_views_days: number;
    first_active_date: string | null;
    peak_views_date: string | null;
    peak_views_count: number;
  };
  brazil_calendar: {
    payday_count: number;
    payday_avg_brl: number;
    holiday_avg_brl: number;
    normal_avg_brl: number;
    overall_avg_brl: number;
    payday_dates: string[];
    events: Array<{
      day: string;
      name: string;
      kind: 'holiday' | 'retail';
      orders: number;
      hotmart_brl: number;
    }>;
  };
  simulator_inputs: {
    overdue_orders: number;
    overdue_pool_brl: number;
    settled_brl: number;
    meta_spend_brl: number;
    meta_attributed_brl: number;
  };
};

export type UploadPreview = {
  upload_id: string;
  source: string;
  filename: string;
  sha256: string;
  bytes: number;
  expires_at: string;
  accepted_rows: number;
  rejected_rows: number;
  excluded_rows: number;
  quarantined_fields: number;
  status_counts: Record<string, number>;
  min_date: string;
  max_date: string;
  unique_days: number;
  shrink_warning: string | null;
  sample_issues: Array<{
    row_number: number;
    day: string | null;
    rule_code: string;
    disposition: string;
    message: string;
  }>;
};

export type McpToolSpec = {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  readOnly: boolean;
};

export type ModelCard = {
  name: string;
  equation: string;
  validation: string;
  limitation: string;
};

export type MlInsightsResponse = {
  available: boolean;
  observations: number;
  range: { start: string | null; end: string | null };
  adstock_ridge: {
    available: boolean;
    best_lambda: number;
    best_alpha: number;
    half_life_days: number;
    cv_rmse_brl: number;
    baseline_rmse_brl: number;
    rmse_improvement_pct: number;
    in_sample_r2: number;
    coefficients: Record<string, number>;
    saturation_curve: Array<{
      daily_spend_brl: number;
      expected_attributed_brl: number;
      expected_roas: number;
    }>;
    model_card: ModelCard;
  };
  mad_anomalies: {
    available: boolean;
    anomalies: Array<{
      day: string;
      signal: string;
      observed: string;
      baseline: string;
      modified_z: number;
      severity_score: number;
    }>;
    model_card: ModelCard;
  };
  kmeans_pca: {
    available: boolean;
    silhouette_score: number;
    pca_variance_pct: [number, number];
    clusters: Array<{
      id: number;
      name: string;
      color: string;
      days: number;
      avg_meta_spend: number;
      avg_hotmart_brl: number;
      avg_ig_visits: number;
    }>;
    points: Array<{
      day: string;
      pc1: number;
      pc2: number;
      cluster_id: number;
      cluster_name: string;
      color: string;
      meta_spend: number;
      hotmart_brl: number;
      ig_visits: number;
    }>;
    model_card: ModelCard;
  };
  holt_forecast: {
    available: boolean;
    backtest_days: number;
    model_mae_brl: number;
    baseline_mae_brl: number;
    mae_improvement_pct: number;
    history: Array<{ day: string; actual: number }>;
    forecast: Array<{
      day: string;
      predicted: number;
      low_80: number;
      high_80: number;
      low_95: number;
      high_95: number;
    }>;
    model_card: ModelCard;
  };
  recovery_scoring: {
    available: boolean;
    overdue_pool_brl: number;
    tiers: Array<{
      tier_label: string;
      completed_revenue_brl: number;
      revenue_share_pct: number;
      recovery_probability_pct: number;
      expected_recovery_brl: number;
    }>;
  };
};

export type LineageResponse = {
  database_path: string;
  imports: ImportAudit[];
  kpi_specs: Array<{
    id: string;
    label: string;
    csv_file: string;
    csv_columns: string[];
    validation_rule: string;
    sql_query: string;
    guardrail: string;
  }>;
};

const base = process.env.NEXT_PUBLIC_DATA_API_URL ?? '';

async function parseError(response: Response, fallback: string): Promise<string> {
  const err = await response.json().catch(() => null);
  return (err && typeof err.detail === 'string' ? err.detail : null) ?? fallback;
}

export async function fetchSession(): Promise<AuthSessionState> {
  const response = await fetch(`${base}/api/auth/session`, { credentials: 'include' });
  if (!response.ok) throw new Error('Unable to verify session status.');
  return response.json() as Promise<AuthSessionState>;
}

export async function setupTeamPassphrase(username: string, password: string): Promise<AuthSessionState> {
  const response = await fetch(`${base}/api/auth/setup`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  if (!response.ok) throw new Error(await parseError(response, 'Could not initialize team passphrase.'));
  return response.json() as Promise<AuthSessionState>;
}

export async function loginTeamMember(username: string, password: string): Promise<AuthSessionState> {
  const response = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  if (!response.ok) throw new Error(await parseError(response, 'Sign-in failed.'));
  return response.json() as Promise<AuthSessionState>;
}

export async function loginExaminerPreview(): Promise<AuthSessionState> {
  const response = await fetch(`${base}/api/auth/examiner`, {
    method: 'POST',
    credentials: 'include',
  });
  if (!response.ok) throw new Error('Unable to start Examiner preview.');
  return response.json() as Promise<AuthSessionState>;
}

export async function switchTeamMember(username: string): Promise<AuthSessionState> {
  const response = await fetch(`${base}/api/auth/switch`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username }),
  });
  if (!response.ok) throw new Error(await parseError(response, 'Could not switch teammate.'));
  return response.json() as Promise<AuthSessionState>;
}

export async function changeTeamPassword(current_password: string, new_password: string): Promise<void> {
  const response = await fetch(`${base}/api/auth/change-password`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ current_password, new_password }),
  });
  if (!response.ok) throw new Error(await parseError(response, 'Could not update shared passphrase.'));
}

export async function logoutTeam(): Promise<void> {
  await fetch(`${base}/api/auth/logout`, { method: 'POST', credentials: 'include' });
}

export async function loadSummary(start?: string, end?: string): Promise<DashboardSummary> {
  const params = new URLSearchParams();
  if (start) params.set('start', start);
  if (end) params.set('end', end);
  const response = await fetch(`${base}/api/summary?${params}`, { credentials: 'include' });
  if (!response.ok) throw new Error('The local data service is unavailable. Start it with npm run data:serve.');
  return response.json() as Promise<DashboardSummary>;
}

export async function fetchMlInsights(start?: string, end?: string): Promise<MlInsightsResponse> {
  const params = new URLSearchParams();
  if (start) params.set('start', start);
  if (end) params.set('end', end);
  const response = await fetch(`${base}/api/ml/insights?${params}`, { credentials: 'include' });
  if (!response.ok) throw new Error('Unable to compute local ML insights.');
  return response.json() as Promise<MlInsightsResponse>;
}

export async function fetchLineage(): Promise<LineageResponse> {
  const response = await fetch(`${base}/api/lineage`, { credentials: 'include' });
  if (!response.ok) throw new Error('Unable to load data lineage.');
  return response.json() as Promise<LineageResponse>;
}

export async function fetchEnrichment(start?: string, end?: string): Promise<EnrichmentResponse> {
  const params = new URLSearchParams();
  if (start) params.set('start', start);
  if (end) params.set('end', end);
  const response = await fetch(`${base}/api/enrichment?${params}`, { credentials: 'include' });
  if (!response.ok) throw new Error('Unable to load enriched analytics.');
  return response.json() as Promise<EnrichmentResponse>;
}

export async function saveCurrencyPreference(currency: 'ALL' | 'BRL' | 'USD'): Promise<{ currency: 'ALL' | 'BRL' | 'USD' }> {
  const response = await fetch(`${base}/api/preferences`, {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ currency }),
  });
  if (!response.ok) throw new Error(await parseError(response, 'Could not persist currency preference.'));
  return response.json() as Promise<{ currency: 'ALL' | 'BRL' | 'USD' }>;
}

export async function fetchAdvisors(params: {
  start?: string;
  end?: string;
  roas_target: number;
  ctr_floor_pct: number;
  overdue_alert_pct: number;
}): Promise<{ findings: AdvisorFinding[] }> {
  const qs = new URLSearchParams({
    roas_target: String(params.roas_target),
    ctr_floor_pct: String(params.ctr_floor_pct),
    overdue_alert_pct: String(params.overdue_alert_pct),
  });
  if (params.start) qs.set('start', params.start);
  if (params.end) qs.set('end', params.end);
  const response = await fetch(`${base}/api/advisors?${qs}`, { credentials: 'include' });
  if (!response.ok) throw new Error('Could not evaluate advisor rules.');
  return response.json() as Promise<{ findings: AdvisorFinding[] }>;
}

export async function askAssistant(
  question: string,
  start?: string,
  end?: string,
  user_name?: string,
): Promise<AskAnswer> {
  const response = await fetch(`${base}/api/ask`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, start: start ?? null, end: end ?? null, user_name: user_name ?? null }),
  });
  if (!response.ok) throw new Error('Assistant query failed.');
  return response.json() as Promise<AskAnswer>;
}

export async function listMcpTools(): Promise<McpToolSpec[]> {
  const response = await fetch(`${base}/api/mcp/tools`, { credentials: 'include' });
  if (!response.ok) return [];
  const data = (await response.json()) as { tools: McpToolSpec[] };
  return data.tools;
}

export async function callMcpTool(tool: string, args: Record<string, unknown> = {}): Promise<unknown> {
  const response = await fetch(`${base}/api/mcp/call`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tool, arguments: args }),
  });
  if (!response.ok) throw new Error('MCP tool execution failed.');
  return response.json();
}

export async function previewCsvUpload(source: string, file: File): Promise<UploadPreview> {
  const form = new FormData();
  form.append('source', source);
  form.append('file', file);
  const response = await fetch(`${base}/api/imports/preview`, {
    method: 'POST',
    credentials: 'include',
    body: form,
  });
  if (!response.ok) throw new Error(await parseError(response, 'Validation failed.'));
  return response.json() as Promise<UploadPreview>;
}

export async function confirmCsvUpload(upload_id: string, sha256: string): Promise<Record<string, unknown>> {
  const response = await fetch(`${base}/api/imports/confirm`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ upload_id, sha256 }),
  });
  if (!response.ok) throw new Error(await parseError(response, 'Confirmation failed.'));
  return response.json() as Promise<Record<string, unknown>>;
}

export async function cancelCsvUpload(upload_id: string): Promise<void> {
  await fetch(`${base}/api/imports/${encodeURIComponent(upload_id)}`, {
    method: 'DELETE',
    credentials: 'include',
  });
}

export async function resetDemoData(): Promise<void> {
  const response = await fetch(`${base}/api/imports/reset`, {
    method: 'POST',
    credentials: 'include',
  });
  if (!response.ok) throw new Error(await parseError(response, 'Could not restore demo CSV datasets.'));
}

export function exportUrl(start?: string, end?: string, granularity: 'summary' | 'daily' = 'summary') {
  const p = new URLSearchParams();
  if (start) p.set('start', start);
  if (end) p.set('end', end);
  p.set('granularity', granularity);
  return `${base}/api/export.csv?${p}`;
}

export function rejectionReportUrl() {
  return `${base}/api/rejection-report.csv`;
}

export function briefingUrl(start?: string, end?: string) {
  const p = new URLSearchParams();
  if (start) p.set('start', start);
  if (end) p.set('end', end);
  return `${base}/api/briefing.json?${p}`;
}

export function mlReproUrl(kind: 'forecast' | 'clusters', start?: string, end?: string) {
  const p = new URLSearchParams({ kind });
  if (start) p.set('start', start);
  if (end) p.set('end', end);
  return `${base}/api/ml/reproducibility.csv?${p}`;
}

export type RecipientMode = 'producer' | 'combined' | 'coproducer';

export type HotmartFilterOption = {
  products: Array<{ code: string; label: string; count: number }>;
  affiliates: Array<{ name: string; count: number }>;
  statuses: Array<{ status: string; count: number }>;
};

export type HotmartFilterCurrency = {
  currency: string;
  count: number;
  producer_native: number;
  coproducer_est_brl: number;
  converted_producer_brl: number;
  display_value: number;
  display_currency: 'BRL' | 'USD';
  negative_coprod_rows: number;
};

export type HotmartFilterResponse = {
  available: boolean;
  filters?: {
    start: string | null;
    end: string | null;
    recipient: RecipientMode;
    product: string;
    affiliate: string;
    status: string;
  };
  by_currency?: Record<string, HotmartFilterCurrency>;
  options: HotmartFilterOption;
  coproducer_disclaimer?: string;
};

export type GeoRow = {
  country: string;
  state: string;
  city: string;
  product: string;
  affiliate: string;
  status: string;
  currency: string;
  count: number;
  producer: number;
  coprod_brl: number;
  conv_prod_brl: number;
};

export type NeighborhoodRow = {
  state: string;
  city: string;
  neighborhood: string;
  status: string;
  currency: string;
  count: number;
  producer: number;
  coprod_brl: number;
};

export type AffinityCell = {
  state: string;
  product: string;
  product_label: string;
  count: number;
  share_pct: number;
  baseline_pct: number;
  lift: number;
};

export type PaymentFrictionRow = {
  payment_type: string;
  total: number;
  completed: number;
  completed_brl: number;
  overdue: number;
  overdue_brl: number;
  canceled: number;
  canceled_brl: number;
  expired: number;
  expired_brl: number;
  refunded: number;
  refunded_brl: number;
  chargeback: number;
  overdue_pct: number;
  canceled_pct: number;
  expired_pct: number;
  completion_pct: number;
  median_confirm_min: number;
  p90_confirm_min: number;
};

export type BundleRow = {
  product_a: string;
  label_a: string;
  product_b: string;
  label_b: string;
  co_purchase_days: number;
};

export type FxRow = {
  purchase_currency: string;
  settlement_currency: string;
  status: string;
  count: number;
  sold_price_sum: number;
  producer_settlement_sum: number;
  converted_producer_brl_sum: number;
  coproducer_est_brl_sum: number;
};

export type GeoAudit = {
  total_rows?: number;
  raw_city_variants?: number;
  cleaned_city_variants?: number;
  flag_counts?: Record<string, number>;
  neighborhood_buckets_total?: number;
  neighborhood_buckets_suppressed_lt5?: number;
  neighborhood_rows_suppressed_lt5?: number;
  negative_coproducer_formula_rows?: number;
  same_day_multi_product_events?: number;
  ibge_direct_match_rows?: number;
  ibge_total_br_rows?: number;
  ibge_direct_match_pct?: number;
  ibge_matched_cities?: number;
  ibge_fuzzy_recovered?: number;
  ibge_unmatched_cities?: number;
  coproducer_formula_note?: string;
  examples?: Array<{ raw: string; cleaned: string; rule: string }>;
};

export type PerCapitaState = {
  state: string;
  population: number;
  completed_orders: number;
  producer_brl: number;
  orders_per_1m: number;
  brl_per_100k: number;
  index_vs_br: number;
};

export type GeographyResponse = {
  available: boolean;
  global_refund_prior?: {
    completed: number;
    refunded: number;
    rate_pct: number;
    prior_strength_m: number;
  };
  options?: HotmartFilterOption;
  per_capita_states?: PerCapitaState[];
  national_orders_per_1m?: number;
  affinity?: {
    states: string[];
    products: Array<{ code: string; label: string }>;
    chi_square: number;
    df: number;
    p_value: number;
    sample_size: number;
    cells: AffinityCell[];
    top_hypotheses: AffinityCell[];
    caveat: string;
  };
  payment_friction?: PaymentFrictionRow[];
  bundles?: BundleRow[];
  fx_international?: FxRow[];
  geo_audit?: GeoAudit;
  coupons_completed?: Record<string, number>;
  installments_completed?: Record<string, number>;
  negative_coprod_rows?: number;
  geo_rows?: GeoRow[];
};

export async function fetchHotmartFilter(params: {
  start?: string;
  end?: string;
  recipient: RecipientMode;
  product: string;
  affiliate: string;
  status: string;
}): Promise<HotmartFilterResponse> {
  const p = new URLSearchParams({
    recipient: params.recipient,
    product: params.product,
    affiliate: params.affiliate,
    status: params.status,
  });
  if (params.start) p.set('start', params.start);
  if (params.end) p.set('end', params.end);
  const response = await fetch(`${base}/api/hotmart/filter?${p}`, {
    credentials: 'include',
    cache: 'no-store',
  });
  if (!response.ok) throw new Error('Could not filter Hotmart aggregates.');
  return response.json() as Promise<HotmartFilterResponse>;
}

export async function fetchGeography(): Promise<GeographyResponse> {
  const response = await fetch(`${base}/api/geography`, {
    credentials: 'include',
    cache: 'no-store',
  });
  if (!response.ok) throw new Error('Could not load geographic analytics.');
  return response.json() as Promise<GeographyResponse>;
}

export async function fetchGeographyNeighborhoods(
  state: string,
  city: string,
): Promise<{ available: boolean; rows: NeighborhoodRow[] }> {
  const p = new URLSearchParams({ state, city });
  const response = await fetch(`${base}/api/geography/neighborhoods?${p}`, {
    credentials: 'include',
    cache: 'no-store',
  });
  if (!response.ok) throw new Error('Could not load neighborhood drilldown.');
  return response.json() as Promise<{ available: boolean; rows: NeighborhoodRow[] }>;
}

export async function fetchGeographyMonthly(
  start?: string,
  end?: string,
): Promise<{
  available: boolean;
  columns?: string[];
  rows: Array<[string, string, string, string, string, string, number, number, number, number]>;
}> {
  const p = new URLSearchParams();
  if (start) p.set('start', start);
  if (end) p.set('end', end);
  const response = await fetch(`${base}/api/geography/monthly?${p}`, {
    credentials: 'include',
    cache: 'no-store',
  });
  if (!response.ok) throw new Error('Could not load monthly geography slice.');
  return response.json();
}

export function geographyCsvUrl(params: {
  recipient: RecipientMode;
  product: string;
  affiliate: string;
  status: string;
  currency: string;
}) {
  const p = new URLSearchParams(params);
  return `${base}/api/geography.csv?${p}`;
}
