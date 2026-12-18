export interface AnalyticsData {
  revenue: number;
  adSpend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  roas: number;
  funnel: {
    impressions: number;
    clicks: number;
    leads: number;
    opportunities: number;
    purchases: number;
  };
}

export type CurrencyView = 'ALL' | 'BRL' | 'USD';
