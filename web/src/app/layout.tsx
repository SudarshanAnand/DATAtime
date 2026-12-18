import type { Metadata, Viewport } from 'next';
import './globals.css';
import { DashboardShell } from './shell';
import { JsonLd } from '../components/seo/JsonLd';
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL, buildRootJsonLd } from '../lib/seo';

export const viewport: Viewport = {
  themeColor: '#121212',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'DATAtime | Omnichannel Marketing & Revenue Analytics',
    template: '%s | DATAtime',
  },
  description:
    'Meta Ads, Instagram, and Hotmart analytics with MapLibre GL Brazil geography, pure-Python explainable ML, and zero-PII audit provenance.',
  applicationName: SITE_NAME,
  keywords: [
    'DATAtime',
    'BITS Pilani capstone',
    'marketing analytics',
    'Hotmart analytics',
    'Meta Ads ROAS',
    'MapLibre Brazil map',
    'explainable machine learning',
    'privacy-first analytics',
  ],
  authors: [
    { name: 'Sudarshan' },
    { name: 'Victor Goncalves De Antoni' },
    { name: 'Sruti Ranjan Samanta Roy' },
  ],
  creator: 'DATAtime Capstone Team (BITS Pilani)',
  publisher: SITE_NAME,
  category: 'Analytics',
  manifest: '/manifest.webmanifest',
  alternates: {
    canonical: `${SITE_URL}/`,
    types: {
      'text/markdown': `${SITE_URL}/llms.txt`,
    },
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true },
  },
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    locale: 'en_US',
    url: `${SITE_URL}/`,
    title: 'DATAtime | Omnichannel Marketing & Revenue Analytics',
    description:
      'BITS Pilani BSc CS & AI Capstone: audited Meta Ads, Instagram & Hotmart analytics, MapLibre GL Brazil geography, pure-Python ML lab, and grounded Okapi BM25 analyst.',
    images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: 'DATAtime Overview Dashboard' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'DATAtime | Omnichannel Marketing & Revenue Analytics',
    description:
      'Validated Meta Ads, Instagram & Hotmart analytics with MapLibre geography, pure-Python ML, data hygiene audit, and grounded BM25 analyst.',
    images: [DEFAULT_OG_IMAGE],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <JsonLd data={buildRootJsonLd()} />
      </head>
      <body>
        <DashboardShell>{children}</DashboardShell>
        <noscript>
          <div style={{ padding: '2rem', fontFamily: 'system-ui, sans-serif', maxWidth: '720px', margin: '0 auto' }}>
            <h1>DATAtime: Omnichannel Marketing &amp; Revenue Analytics</h1>
            <p>
              BITS Pilani BSc Computer Science &amp; AI Capstone project analyzing 83,959 Meta Ads rows,
              365 Instagram organic days, and 9,892 Hotmart sales transactions with strict currency isolation,
              MapLibre GL Brazil geography, pure-Python explainable ML, and zero-PII audit provenance.
              Enable JavaScript to use the interactive dashboard, or read the structured overview at{' '}
              <a href="/llms.txt">/llms.txt</a>.
            </p>
          </div>
        </noscript>
      </body>
    </html>
  );
}
