import type { Metadata } from 'next';
import { Geography } from '../../views/Geography';
import { buildPageMetadata } from '../../lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Geographic Sales Analysis',
  description:
    'MapLibre GL Brazil sales map over 789 IBGE cities, WebGL heatmap, per-capita index, chi-square product lifts, payment friction, and bundles.',
  path: '/geography',
});

export default function GeographyPage() {
  return <Geography />;
}
