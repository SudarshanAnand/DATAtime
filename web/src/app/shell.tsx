'use client';

import { useEffect, useState } from 'react';
import { Navbar } from '../components/layout/Navbar';
import { FloatingActionBar } from '../components/layout/FloatingActionBar';
import { UploadCsvDialog } from '../components/upload/UploadCsvDialog';
import { CommandPalette } from '../components/ui/CommandPalette';
import { LineageDialog } from '../components/ui/LineageDialog';
import { TeamAuthGate } from '../components/auth/TeamAuthGate';
import { DashboardDataProvider, useDashboardData } from '../data/DashboardDataContext';

function ShellInner({ children }: { children: React.ReactNode }) {
  const { session, authLoading, lineageOpen, lineageFocus, openLineage, closeLineage } = useDashboardData();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F7F7F9] flex items-center justify-center text-sm font-medium text-gray-600">
        Verifying team session…
      </div>
    );
  }

  if (!session?.authenticated) {
    return <TeamAuthGate />;
  }

  return (
    <div className="min-h-screen bg-[#F7F7F9] font-sans pb-32 print:pb-0 print:bg-white text-gray-900 selection:bg-emerald-100">
      <a
        href="#main-content"
        className="visually-hidden fixed top-3 left-3 z-[60] rounded-lg bg-gray-900 px-4 py-2 text-sm font-semibold text-white shadow-lg print:hidden"
      >
        Skip to main content
      </a>
      <Navbar
        onOpenUpload={() => setUploadOpen(true)}
        onOpenPalette={() => setPaletteOpen(true)}
        onOpenLineage={() => openLineage()}
      />
      <main id="main-content" tabIndex={-1} className="max-w-[1240px] mx-auto px-4 sm:px-6 pt-8 sm:pt-10 focus:outline-none print:max-w-none print:px-0 print:pt-0">
        {children}
      </main>
      <div className="print:hidden">
        <FloatingActionBar />
      </div>
      <UploadCsvDialog open={uploadOpen} onClose={() => setUploadOpen(false)} />
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onOpenUpload={() => setUploadOpen(true)}
        onOpenLineage={() => openLineage()}
      />
      <LineageDialog open={lineageOpen} focusId={lineageFocus} onClose={closeLineage} />
    </div>
  );
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <DashboardDataProvider>
      <ShellInner>{children}</ShellInner>
    </DashboardDataProvider>
  );
}
