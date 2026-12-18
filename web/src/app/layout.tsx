import type { Metadata } from 'next';
import './globals.css';
import { DashboardShell } from './shell';

export const metadata: Metadata = {
  metadataBase: new URL('https://app.datatime.workers.dev'),
  title: 'DATAtime | Omnichannel Marketing & Sales Analytics',
  description:
    'Validated Meta Ads, Instagram, and Hotmart analytics engine with data-hygiene auditing, pure-Python explainable ML, checkout leakage intelligence, and role-separated team access.',
  openGraph: {
    type: 'website',
    url: 'https://app.datatime.workers.dev',
    title: 'DATAtime | Omnichannel Marketing & Sales Analytics',
    description:
      'BITS Pilani BSc CS & AI Capstone: audited Meta Ads, Instagram & Hotmart analytics, pure-Python ML lab, and grounded Okapi BM25 analyst.',
    images: [{ url: '/og-image.webp', alt: 'DATAtime Overview Dashboard' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'DATAtime | Omnichannel Marketing & Sales Analytics',
    description:
      'Validated Meta Ads, Instagram & Hotmart analytics with pure-Python ML, data hygiene audit, and grounded BM25 analyst.',
    images: ['/og-image.webp'],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <DashboardShell>{children}</DashboardShell>
      </body>
    </html>
  );
}
