import type { Metadata } from 'next';
import { Reports } from '../../views/Reports';
import { buildPageMetadata } from '../../lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Audited Reports & CSV Exports',
  description:
    'Paginated timeline browser, monthly sales trajectory ledger, formula-safe CSV downloads, and structured JSON briefings from audited data.',
  path: '/reports',
});

export default function ReportsPage() {
  return <Reports />;
}
