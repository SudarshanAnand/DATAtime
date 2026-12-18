import type { Metadata } from 'next';
import { PresentationDeck } from '../../components/presentation/PresentationDeck';
import { buildPageMetadata } from '../../lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Team Presentation Deck (Private)',
  description: 'Internal team-only BITS Pilani capstone presentation deck and viva speaking notes.',
  path: '/presentation',
  noindex: true,
});

export default function PresentationPage() {
  return <PresentationDeck />;
}
