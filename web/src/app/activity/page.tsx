import type { Metadata } from 'next';
import { Activity } from '../../views/Activity';
import { buildPageMetadata } from '../../lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Activity & Data Hygiene Audit',
  description:
    '365-day data EKG, SHA-256 import logs, 190 quarantined Instagram rows, raw vs cleaned city normalization, and 96.9% IBGE match audit.',
  path: '/activity',
});

export default function ActivityPage() {
  return <Activity />;
}
