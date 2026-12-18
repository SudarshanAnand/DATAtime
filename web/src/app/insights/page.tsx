import type { Metadata } from 'next';
import { Insights } from '../../views/Insights';
import { buildPageMetadata } from '../../lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Insights & Revenue Concentration',
  description:
    'Unit economics, R$608k Hotmart checkout waterfall, 7x24 cadence heatmap, Pareto Gini curve, launch bursts, and Brazil 2025 calendar overlay.',
  path: '/insights',
});

export default function InsightsPage() {
  return <Insights />;
}
