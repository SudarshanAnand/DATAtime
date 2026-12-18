'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bell,
  Target,
  Upload,
  AlertTriangle,
  CheckCircle2,
  Search,
  LogOut,
  Users,
  KeyRound,
  ShieldCheck,
  Database,
} from 'lucide-react';
import { LayoutGroup, motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import { GITHUB_REPO_URL, GitHubMark } from '../ui/GitHubMark';
import { useDashboardData } from '../../data/DashboardDataContext';
import { changeTeamPassword, switchTeamMember } from '../../data/dashboardApi';
import type { CurrencyView } from '../../types';

export function Navbar({
  onOpenUpload,
  onOpenPalette,
  onOpenLineage,
}: {
  onOpenUpload: () => void;
  onOpenPalette: () => void;
  onOpenLineage: () => void;
}) {
  const pathname = usePathname();
  const { summary, currencyFilter, setCurrencyFilter, session, refreshSession, signOut } = useDashboardData();

  const [alertsOpen, setAlertsOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [showPwRotate, setShowPwRotate] = useState(false);
  const [currPw, setCurrPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [busyAuth, setBusyAuth] = useState(false);

  const alertsRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  const user = session?.user;
  const teammates = (session?.team_roster ?? []).filter((m) => m.can_import);
  const canImport = Boolean(user?.can_import);

  const navItems = [
    { name: 'Overview', path: '/' },
    { name: 'Geography', path: '/geography' },
    { name: 'Insights', path: '/insights' },
    { name: 'Activity', path: '/activity' },
    { name: 'Advisors', path: '/advisors' },
    { name: 'Reports', path: '/reports' },
    ...(canImport ? [{ name: 'Slides', path: '/presentation' }] : []),
  ];

  const currencies: CurrencyView[] = ['ALL', 'BRL', 'USD'];
  const totalQuarantined = (summary?.imports ?? []).reduce((s, i) => s + (i.quarantined_fields ?? 0), 0);
  const totalExcluded = (summary?.imports ?? []).reduce((s, i) => s + (i.excluded_rows ?? 0), 0);
  const hasAnomalies = totalQuarantined > 0 || totalExcluded > 0;

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (alertsRef.current && !alertsRef.current.contains(e.target as Node)) setAlertsOpen(false);
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) setAccountOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAlertsOpen(false);
        setAccountOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, []);

  const handleSwitchMember = async (username: string) => {
    setBusyAuth(true);
    setPwMsg(null);
    try {
      await switchTeamMember(username);
      await refreshSession();
    } catch (err) {
      setPwMsg(err instanceof Error ? err.message : 'Unable to switch teammate.');
    } finally {
      setBusyAuth(false);
    }
  };

  const handleRotatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAuth(true);
    setPwMsg(null);
    try {
      await changeTeamPassword(currPw, newPw);
      setCurrPw('');
      setNewPw('');
      setShowPwRotate(false);
      setPwMsg('Shared team passphrase updated.');
    } catch (err) {
      setPwMsg(err instanceof Error ? err.message : 'Failed to update passphrase.');
    } finally {
      setBusyAuth(false);
    }
  };

  return (
    <>
      <header className="print:hidden bg-white/90 backdrop-blur-md border-b border-gray-100 px-4 sm:px-6 py-3 flex items-center justify-between gap-2 sm:gap-3 sticky top-0 z-40">
        <Link href="/" className="flex items-center gap-3 shrink-0 rounded-xl">
          <motion.div
            className="relative w-8 h-8 rounded-xl bg-gray-900 flex items-center justify-center shrink-0 shadow-sm overflow-hidden"
            whileHover={{ scale: 1.06, rotate: 6 }}
            whileTap={{ scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 420, damping: 24 }}
          >
            <div className="absolute top-0 right-0 w-5 h-5 bg-[#D4F84F] rounded-bl-full opacity-90" />
            <div className="absolute bottom-0 left-0 w-5 h-5 bg-[#BDB2FA] rounded-tr-full opacity-90" />
            <Target className="w-4 h-4 text-white z-10 relative" strokeWidth={2.5} aria-hidden="true" />
          </motion.div>
          <div className="flex flex-col justify-center">
            <span className="font-bold text-[1.15rem] tracking-tight text-gray-900 leading-none mb-0.5">
              DATAtime<span className="text-[#7C3AED]">.</span>
            </span>
            <span className="text-[9px] font-semibold tracking-[0.2em] text-gray-500 uppercase leading-none">
              BS CS &amp; AI Capstone
            </span>
          </div>
        </Link>

        {/* Liquid Pill Desktop Nav */}
        <LayoutGroup id="primary-nav">
          <nav aria-label="Primary" className="hidden lg:flex items-center gap-1 bg-gray-100/80 p-1 rounded-full border border-gray-200/70 shadow-sm">
            {navItems.map((item) => {
              const current = (pathname || '/').replace(/\/+$/, '') || '/';
              const target = item.path.replace(/\/+$/, '') || '/';
              const active = current === target;
              return (
                <Link
                  key={item.name}
                  href={item.path}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'relative px-2.5 xl:px-3 2xl:px-4 py-1.5 rounded-full text-sm font-medium transition-colors whitespace-nowrap',
                    active ? 'text-white' : 'text-gray-600 hover:text-gray-900',
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      className="absolute inset-0 bg-gray-900 rounded-full shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{item.name}</span>
                </Link>
              );
            })}
          </nav>
        </LayoutGroup>

        <div className="flex items-center gap-2 shrink-0">
          {/* Command Palette / Viva Tour Trigger */}
          <button
            type="button"
            onClick={onOpenPalette}
            aria-label="Open command palette and Viva Tour"
            title="Command Palette & Viva Tour (Ctrl+K)"
            className="hidden md:flex items-center gap-2 px-2.5 xl:px-3 py-1.5 rounded-full border border-gray-200 bg-gray-50 hover:bg-gray-100 text-xs font-medium text-gray-600 transition-colors"
          >
            <Search className="w-3.5 h-3.5 text-gray-500" aria-hidden="true" />
            <span className="hidden 2xl:inline">Viva Tour</span>
            <kbd className="hidden 2xl:inline px-1.5 py-0.5 text-[10px] bg-white border border-gray-200 rounded font-mono text-gray-500">
              Ctrl K
            </kbd>
          </button>

          {/* Liquid Currency Switcher */}
          <LayoutGroup id="currency-nav">
            <div
              role="group"
              aria-label="Settlement currency filter"
              className="hidden sm:flex items-center bg-gray-100 p-0.5 rounded-full border border-gray-200/70"
            >
              {currencies.map((cur) => {
                const active = currencyFilter === cur;
                return (
                  <button
                    key={cur}
                    type="button"
                    aria-pressed={active}
                    onClick={() => void setCurrencyFilter(cur)}
                    className={cn(
                      'relative px-2.5 py-1 rounded-full text-xs font-semibold transition-colors tnum',
                      active ? 'text-gray-900' : 'text-gray-600 hover:text-gray-900',
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="currency-active-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 bg-white rounded-full shadow-sm"
                      />
                    )}
                    <span className="relative z-10">{cur === 'ALL' ? 'All' : cur}</span>
                  </button>
                );
              })}
            </div>
          </LayoutGroup>

          <button
            type="button"
            onClick={onOpenUpload}
            aria-label={canImport ? 'Import CSV' : 'Inspect CSV import (read-only)'}
            title={canImport ? 'Validate and replace a CSV source' : 'Read-only Examiner session (Team login required to import)'}
            className="btn-press flex items-center justify-center gap-1.5 min-w-[36px] min-h-[36px] px-2.5 sm:px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium shadow-sm bg-gray-900 text-white hover:bg-gray-800 shrink-0"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{canImport ? 'Import CSV' : 'Inspect Import'}</span>
          </button>

          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="View DATAtime source code on GitHub"
            title="GitHub Repository (SudarshanAnand/DATAtime)"
            className="btn-press w-9 h-9 rounded-full border border-gray-200 bg-white flex items-center justify-center text-gray-800 hover:bg-gray-900 hover:text-white hover:border-gray-900 transition-colors shrink-0"
          >
            <GitHubMark className="w-4 h-4" />
          </a>

          {/* Data Hygiene Notifications Popover */}
          <div className="relative" ref={alertsRef}>
            <button
              type="button"
              onClick={() => {
                setAlertsOpen((v) => !v);
                setAccountOpen(false);
              }}
              aria-expanded={alertsOpen}
              aria-label="Data audit alerts"
              className="w-9 h-9 rounded-full border border-gray-200 bg-white flex items-center justify-center text-gray-700 hover:bg-gray-50 transition-colors relative"
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              {hasAnomalies && <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-amber-500 rounded-full ring-2 ring-white" />}
            </button>

            <AnimatePresence>
              {alertsOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.97 }}
                  transition={{ duration: 0.16, ease: [0.25, 1, 0.5, 1] }}
                  role="region"
                  aria-label="Audit summary alerts"
                  className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-gray-200 p-4 z-50"
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-gray-500">Pipeline Audit Alerts</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAlertsOpen(false);
                        onOpenLineage();
                      }}
                      className="text-xs font-semibold text-violet-700 hover:underline flex items-center gap-1"
                    >
                      <Database className="w-3 h-3" aria-hidden="true" />
                      Lineage X-Ray
                    </button>
                  </div>
                  <div className="space-y-2.5 text-xs">
                    {(summary?.imports ?? []).map((imp) => (
                      <div key={imp.source} className="p-2.5 rounded-xl bg-gray-50 border border-gray-100 flex items-start gap-2.5">
                        {imp.quarantined_fields > 0 || imp.excluded_rows > 0 || imp.rejected_rows > 0 ? (
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                        )}
                        <div>
                          <div className="font-semibold text-gray-900 capitalize">{imp.source.replace('_', ' ')}</div>
                          <div className="text-gray-600 mt-0.5 tnum">
                            {imp.accepted_rows.toLocaleString()} accepted · {imp.quarantined_fields.toLocaleString()} quarantined ·{' '}
                            {imp.excluded_rows.toLocaleString()} excluded
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Interactive Team Account Avatar & Menu */}
          <div className="relative" ref={accountRef}>
            <button
              type="button"
              onClick={() => {
                setAccountOpen((v) => !v);
                setAlertsOpen(false);
              }}
              aria-expanded={accountOpen}
              aria-label={`Account menu for ${user?.full_name ?? 'Team Member'}`}
              title={`${user?.full_name ?? 'Team Account'} (${user?.bits_id ?? ''})`}
              className="btn-press flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full border border-gray-200 bg-white hover:bg-gray-50 transition-colors"
            >
              <span className="w-7 h-7 rounded-full bg-[#1D1F38] text-[#D4F84F] text-[11px] font-bold flex items-center justify-center shrink-0">
                {user?.initials ?? 'DA'}
              </span>
              <span className="hidden xl:inline text-xs font-semibold text-gray-800 max-w-[110px] truncate">
                {user?.full_name?.split(' ')[0] ?? 'Account'}
              </span>
            </button>

            <AnimatePresence>
              {accountOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.97 }}
                  transition={{ duration: 0.16, ease: [0.25, 1, 0.5, 1] }}
                  role="region"
                  aria-label="Team account and session controls"
                  className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-2xl border border-gray-200 p-4 z-50 space-y-3"
                >
                  <div className="pb-3 border-b border-gray-100">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-gray-900">{user?.full_name ?? 'Local Session'}</span>
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-full text-[10px] font-semibold',
                          canImport ? 'bg-emerald-100 text-emerald-900' : 'bg-violet-100 text-violet-900',
                        )}
                      >
                        {canImport ? 'Team Admin' : 'Read-Only'}
                      </span>
                    </div>
                    <div className="text-xs text-gray-500 mt-0.5 font-mono">{user?.bits_id}</div>
                    <div className="text-[11px] text-gray-600 mt-0.5">{user?.role}</div>
                  </div>

                  {canImport ? (
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-500">
                        <Users className="w-3.5 h-3.5" aria-hidden="true" />
                        Switch Active Teammate
                      </div>
                      <div className="space-y-1">
                        {teammates.map((m) => {
                          const isMe = m.username === user?.username;
                          return (
                            <button
                              key={m.username}
                              type="button"
                              disabled={busyAuth || isMe}
                              onClick={() => void handleSwitchMember(m.username)}
                              className={cn(
                                'w-full text-left px-2.5 py-2 rounded-xl text-xs flex items-center justify-between transition-colors',
                                isMe
                                  ? 'bg-gray-900 text-white font-semibold'
                                  : 'bg-gray-50 text-gray-800 hover:bg-gray-100',
                              )}
                            >
                              <span className="truncate">{m.full_name}</span>
                              <span className={cn('text-[10px] font-mono shrink-0 ml-2', isMe ? 'text-[#D4F84F]' : 'text-gray-500')}>
                                {m.bits_id}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => setShowPwRotate((v) => !v)}
                        className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-semibold text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                      >
                        <KeyRound className="w-3.5 h-3.5 text-gray-500" aria-hidden="true" />
                        Update Shared Team Passphrase
                      </button>

                      {showPwRotate && (
                        <form onSubmit={handleRotatePassword} className="space-y-2 p-2.5 rounded-xl bg-gray-50 border border-gray-200">
                          <input
                            id="rotate-current-password"
                            name="current_password"
                            aria-label="Current team passphrase"
                            type="password"
                            required
                            autoComplete="current-password"
                            placeholder="Current passphrase"
                            value={currPw}
                            onChange={(e) => setCurrPw(e.target.value)}
                            className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                          <input
                            id="rotate-new-password"
                            name="new_password"
                            aria-label="New shared team passphrase"
                            type="password"
                            required
                            minLength={4}
                            autoComplete="new-password"
                            placeholder="New shared passphrase (4+ chars)"
                            value={newPw}
                            onChange={(e) => setNewPw(e.target.value)}
                            className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                          <button
                            type="submit"
                            disabled={busyAuth}
                            className="w-full py-1.5 rounded-lg bg-gray-900 text-white text-xs font-semibold hover:bg-gray-800"
                          >
                            Save Passphrase
                          </button>
                        </form>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-xl bg-violet-50 border border-violet-200 p-2.5 text-xs text-violet-900 flex items-start gap-2">
                      <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>Examiner mode is read-only. Sign out to log in as Victor, Sruti, or Sudarshan.</span>
                    </div>
                  )}

                  {pwMsg && <p className="text-xs font-medium text-emerald-700">{pwMsg}</p>}

                  <div className="pt-2 border-t border-gray-100">
                    <button
                      type="button"
                      onClick={() => {
                        setAccountOpen(false);
                        void signOut();
                      }}
                      className="w-full py-2 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                      Sign Out (Revoke Session)
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      <nav aria-label="Mobile primary" className="print:hidden lg:hidden bg-white border-b border-gray-100 px-3 py-2 space-y-2">
        <div className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="flex w-max min-w-full items-center justify-between gap-0.5 bg-gray-100/80 p-1 rounded-full border border-gray-200/70">
            {navItems.map((item) => {
              const current = (pathname || '/').replace(/\/+$/, '') || '/';
              const target = item.path.replace(/\/+$/, '') || '/';
              const active = current === target;
              return (
                <Link
                  key={item.name}
                  href={item.path}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'px-3 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap',
                    active ? 'bg-gray-900 text-white shadow-sm' : 'text-gray-600 hover:text-gray-900',
                  )}
                >
                  {item.name}
                </Link>
              );
            })}
          </div>
        </div>
        <div className="flex sm:hidden items-center justify-between gap-2">
          <button
            type="button"
            onClick={onOpenPalette}
            className="min-h-[34px] px-3 py-1.5 rounded-full bg-gray-100 text-xs font-semibold text-gray-700 inline-flex items-center gap-1.5"
          >
            <Search className="w-3.5 h-3.5 text-gray-500" aria-hidden="true" />
            <span>Viva Tour</span>
          </button>
          <div role="group" aria-label="Mobile currency filter" className="flex items-center bg-gray-100 p-0.5 rounded-full">
            {currencies.map((cur) => (
              <button
                key={cur}
                type="button"
                aria-pressed={currencyFilter === cur}
                onClick={() => void setCurrencyFilter(cur)}
                className={cn(
                  'min-h-[30px] px-3 py-1 rounded-full text-xs font-semibold',
                  currencyFilter === cur ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600',
                )}
              >
                {cur === 'ALL' ? 'All' : cur}
              </button>
            ))}
          </div>
        </div>
      </nav>
    </>
  );
}
