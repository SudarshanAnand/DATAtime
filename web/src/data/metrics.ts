import type { DashboardSummary, SourceSummary } from './dashboardApi';

export type DailyMetric = {
  day: string;
  source: string;
  currency: string | null;
  ad_spend: number | null;
  impressions: number | null;
  link_clicks: number | null;
  purchases: number | null;
  revenue: number | null;
  profile_visits: number | null;
  views: number | null;
  reach: number | null;
  interactions: number | null;
  ad_rows?: number;
  zero_spend_purchases?: number;
};

export function sourceRow(summary: DashboardSummary | null, source: string, currency?: string): SourceSummary | undefined {
  return summary?.by_source.find((row) => row.source === source && (currency === undefined || row.currency === currency));
}

export function dailyRows(summary: DashboardSummary | null, source: string, currency?: string): DailyMetric[] {
  return (summary?.trends ?? [])
    .filter((row) => row.source === source && (currency === undefined || row.currency === currency))
    .map((row) => row as DailyMetric);
}

export function sum(values: Array<number | null | undefined>): number {
  return values.reduce<number>((total, value) => total + (value ?? 0), 0);
}

export function ratio(numerator: number | null | undefined, denominator: number | null | undefined): number | null {
  return denominator && numerator != null ? numerator / denominator : null;
}

export function compact(value: number | null | undefined, digits = 1): string {
  if (value == null || !Number.isFinite(value)) return '-';
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(digits)}M`;
  if (Math.abs(value) >= 10_000) return `${(value / 1_000).toFixed(digits)}k`;
  return value.toLocaleString('en-US', { maximumFractionDigits: digits });
}

export function money(value: number | null | undefined, currency: string): string {
  if (value == null || !Number.isFinite(value)) return '-';
  const symbol = currency === 'BRL' ? 'R$' : currency === 'USD' ? '$' : currency;
  return `${symbol}${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function compactMoney(value: number | null | undefined, currency: string): string {
  if (value == null || !Number.isFinite(value)) return '-';
  const symbol = currency === 'BRL' ? 'R$' : currency === 'USD' ? '$' : currency;
  if (Math.abs(value) >= 1_000_000) return `${symbol}${(value / 1_000_000).toFixed(2)}M`;
  if (Math.abs(value) >= 10_000) return `${symbol}${(value / 1_000).toFixed(1)}k`;
  return money(value, currency);
}

export type MonthPoint = {
  key: string;
  label: string;
  clicks: number;
  purchases: number;
  spend: number;
  revenue: number;
  impressions: number;
  hmBrlRevenue: number;
  hmBrlSales: number;
  hmUsdRevenue: number;
  hmUsdSales: number;
  igVisits: number;
  igClicks: number;
  igViews: number;
};

export function monthlyCrossSource(summary: DashboardSummary | null, maxMonths = 12): MonthPoint[] {
  const months = new Map<string, MonthPoint>();
  const ensure = (key: string) => {
    let point = months.get(key);
    if (!point) {
      point = {
        key,
        label: new Date(`${key}-01T12:00:00`).toLocaleString('en-US', { month: 'short' }),
        clicks: 0,
        purchases: 0,
        spend: 0,
        revenue: 0,
        impressions: 0,
        hmBrlRevenue: 0,
        hmBrlSales: 0,
        hmUsdRevenue: 0,
        hmUsdSales: 0,
        igVisits: 0,
        igClicks: 0,
        igViews: 0,
      };
      months.set(key, point);
    }
    return point;
  };

  for (const row of dailyRows(summary, 'meta', 'BRL')) {
    const point = ensure(row.day.slice(0, 7));
    point.clicks += row.link_clicks ?? 0;
    point.purchases += row.purchases ?? 0;
    point.spend += row.ad_spend ?? 0;
    point.revenue += row.revenue ?? 0;
    point.impressions += row.impressions ?? 0;
  }
  for (const row of dailyRows(summary, 'hotmart_sales', 'BRL')) {
    const point = ensure(row.day.slice(0, 7));
    point.hmBrlRevenue += row.revenue ?? 0;
    point.hmBrlSales += row.purchases ?? 0;
  }
  for (const row of dailyRows(summary, 'hotmart_sales', 'USD')) {
    const point = ensure(row.day.slice(0, 7));
    point.hmUsdRevenue += row.revenue ?? 0;
    point.hmUsdSales += row.purchases ?? 0;
  }
  for (const row of dailyRows(summary, 'instagram')) {
    const point = ensure(row.day.slice(0, 7));
    point.igVisits += row.profile_visits ?? 0;
    point.igClicks += row.link_clicks ?? 0;
    point.igViews += row.views ?? 0;
  }

  return [...months.values()].sort((a, b) => a.key.localeCompare(b.key)).slice(-maxMonths);
}

export function monthlyMeta(summary: DashboardSummary | null, maxMonths = 12): MonthPoint[] {
  return monthlyCrossSource(summary, maxMonths).filter(
    (m) => m.spend > 0 || m.clicks > 0 || m.purchases > 0 || m.revenue > 0,
  );
}

export function latestInstagram(summary: DashboardSummary | null): DailyMetric | undefined {
  return dailyRows(summary, 'instagram').at(-1);
}
