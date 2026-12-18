import type { Metadata } from 'next';
import { Advisors } from '../../views/Advisors';
import { buildPageMetadata } from '../../lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Local AI & Explainable ML Lab',
  description:
    'Pure-Python Holt 14-day forecast, K-Means PCA regimes, Adstock Ridge, MAD anomalies, Empirical Bayes recovery, and read-only MCP sandbox.',
  path: '/advisors',
});

export default function AdvisorsPage() {
  return <Advisors />;
}
