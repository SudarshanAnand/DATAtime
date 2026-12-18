import type { Metadata } from 'next';
import './globals.css';
import { DashboardShell } from './shell';

export const metadata: Metadata = {
  title: 'DATAtime | Omnichannel Marketing & Sales Analytics',
  description:
    'Validated Meta Ads, Instagram, and Hotmart analytics engine with data-hygiene auditing, checkout leakage intelligence, and deterministic diagnostics.',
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
