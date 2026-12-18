import type { Metadata } from 'next';
import { Overview } from '../views/Overview';
import { buildPageMetadata } from '../lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'DATAtime | Omnichannel Marketing & Revenue Analytics',
  description:
    'Validated Meta Ads ROAS (2.41x), Instagram organic traffic (780k visits), and Hotmart BRL/USD settlements with product, affiliate, status, and coproducer slice filters.',
  path: '/',
});

export default function Page() {
  return <Overview />;
}
