'use client';

import React, { useId, useState } from 'react';
import { motion } from 'motion/react';
import { Eye, EyeOff, Lock, ShieldCheck, Target, Users, ArrowRight } from 'lucide-react';
import {
  loginExaminerPreview,
  loginTeamMember,
  setupTeamPassphrase,
  type TeamMember,
} from '../../data/dashboardApi';
import { useDashboardData } from '../../data/DashboardDataContext';
import { cn } from '../../lib/utils';
import { GITHUB_REPO_URL, GitHubMark } from '../ui/GitHubMark';

const FALLBACK_TEAM: TeamMember[] = [
  {
    username: 'victor',
    full_name: 'Victor Goncalves De Antoni',
    bits_id: '2023EB03277',
    role: 'Data & Pipeline Lead',
    initials: 'VD',
    can_import: true,
  },
  {
    username: 'sruti',
    full_name: 'Sruti Ranjan Samanta Roy',
    bits_id: '2023EB03024',
    role: 'Backend & QA Lead',
    initials: 'SR',
    can_import: true,
  },
  {
    username: 'sudarshan',
    full_name: 'Sudarshan',
    bits_id: '2023EBCS094',
    role: 'Frontend, AI & Architecture Lead',
    initials: 'SU',
    can_import: true,
  },
];

export function TeamAuthGate() {
  const { session, refreshSession } = useDashboardData();
  const [selectedUser, setSelectedUser] = useState('sudarshan');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pwId = useId();
  const confirmId = useId();
  const teamMembers = (session?.team_roster ?? []).filter((m) => m.can_import);
  const roster = teamMembers.length > 0 ? teamMembers : FALLBACK_TEAM;
  const needsSetup = Boolean(session?.needs_setup);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (needsSetup && password !== confirmPw) {
      setError('Passphrases do not match.');
      return;
    }
    setBusy(true);
    try {
      if (needsSetup) {
        await setupTeamPassphrase(selectedUser, password);
      } else {
        await loginTeamMember(selectedUser, password);
      }
      setPassword('');
      setConfirmPw('');
      await refreshSession();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleExaminer = async () => {
    setBusy(true);
    setError(null);
    try {
      await loginExaminerPreview();
      await refreshSession();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not enter Examiner mode.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F7F9] flex items-center justify-center p-3 sm:p-8">
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: [0.25, 1, 0.5, 1] }}
        className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 rounded-[24px] sm:rounded-[32px] bg-white shadow-xl border border-gray-200/80 overflow-hidden"
      >
        {/* Compact Mobile Brand Bar (hidden on lg+ desktop) */}
        <div className="lg:hidden bg-[#121212] text-[#E4E4E7] px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="relative w-8 h-8 rounded-lg bg-gray-900 border border-white/10 flex items-center justify-center overflow-hidden shrink-0">
              <div className="absolute top-0 right-0 w-4 h-4 bg-[#D4F84F] rounded-bl-full opacity-90" />
              <div className="absolute bottom-0 left-0 w-4 h-4 bg-[#BDB2FA] rounded-tr-full opacity-90" />
              <Target className="w-4 h-4 text-white z-10" strokeWidth={2.5} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-base tracking-tight text-white leading-none">
                DATAtime<span className="text-[#BDB2FA]">.</span>
              </div>
              <div className="text-[9px] font-semibold tracking-[0.16em] text-gray-400 uppercase mt-0.5 truncate">
                BITS Pilani Capstone
              </div>
            </div>
          </div>
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="View DATAtime source code on GitHub"
            className="w-10 h-10 rounded-full border border-white/15 bg-white/5 flex items-center justify-center text-gray-200 hover:bg-white/15 shrink-0"
          >
            <GitHubMark className="w-4 h-4" />
          </a>
        </div>

        {/* Left Dark Studio Info Panel (desktop lg+ only; mobile shows compact footer below form) */}
        <div className="hidden lg:flex lg:col-span-5 bg-[#121212] text-[#E4E4E7] p-7 sm:p-9 flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-7">
              <div className="relative w-10 h-10 rounded-xl bg-gray-900 border border-white/10 flex items-center justify-center overflow-hidden">
                <div className="absolute top-0 right-0 w-5 h-5 bg-[#D4F84F] rounded-bl-full opacity-90" />
                <div className="absolute bottom-0 left-0 w-5 h-5 bg-[#BDB2FA] rounded-tr-full opacity-90" />
                <Target className="w-5 h-5 text-white z-10" strokeWidth={2.5} aria-hidden="true" />
              </div>
              <div>
                <div className="font-bold text-xl tracking-tight text-white">
                  DATAtime<span className="text-[#BDB2FA]">.</span>
                </div>
                <div className="text-[10px] font-semibold tracking-[0.2em] text-gray-400 uppercase">
                  BITS Pilani Capstone
                </div>
              </div>
            </div>

            <h1 className="text-2xl font-semibold text-white tracking-tight mb-3">
              BSc Computer Science &amp; AI Workspace
            </h1>
            <p className="text-xs text-gray-300 leading-relaxed mb-6">
              Omnichannel marketing and settlement analytics with salted password hashing, role separation, local explainable ML, and SQLite/D1 audit provenance.
            </p>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center gap-2 text-[#D4F84F] font-semibold">
                <Users className="w-4 h-4" aria-hidden="true" />
                Project Team (Academic Year 2026-2027)
              </div>
              <ul className="space-y-2 text-gray-300">
                {roster.map((m) => (
                  <li key={m.username} className="flex items-center justify-between bg-white/5 rounded-xl px-3 py-2">
                    <span className="font-medium text-white">{m.full_name}</span>
                    <span className="font-mono text-[11px] text-gray-400">{m.bits_id}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-8 pt-5 border-t border-white/10 text-[11px] text-gray-400 space-y-3">
            <div>
              Supervisor: <strong className="text-gray-200">Vamsi Bandi</strong> · All credentials remain salted and hashed on the backend.
            </div>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-gray-200 hover:bg-white/15 hover:text-white transition-colors"
            >
              <GitHubMark className="w-3.5 h-3.5" />
              <span>View Source on GitHub</span>
            </a>
          </div>
        </div>

        {/* Right Sign-In / First-Time Team Setup Form */}
        <div className="lg:col-span-7 p-5 sm:p-8 lg:p-10 flex flex-col justify-center">
          <div className="flex items-center gap-2 text-[11px] sm:text-xs font-bold uppercase tracking-wider text-violet-700 mb-1.5 sm:mb-2">
            <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
            {needsSetup ? 'First-Time Team Setup' : 'Team Member Sign-In'}
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold text-gray-900 tracking-tight mb-1">
            {needsSetup ? 'Set Shared Team Passphrase' : 'Select Teammate & Sign In'}
          </h2>
          <p className="text-xs text-gray-500 mb-4 sm:mb-6 leading-relaxed">
            {needsSetup
              ? 'Create one shared passphrase for Victor, Sruti, and Sudarshan. You only set this once; it remains saved after signing out.'
              : 'Select which teammate is operating this session so CSV imports and changes are attributed in Activity.'}
          </p>

          <form onSubmit={handleSubmit} className="space-y-3.5 sm:space-y-4">
            <input
              id="team-auth-username"
              type="text"
              name="username"
              autoComplete="username"
              value={selectedUser}
              readOnly
              tabIndex={-1}
              aria-hidden="true"
              className="sr-only"
            />
            <fieldset>
              <legend className="text-xs font-semibold text-gray-700 mb-2">Active Team Member</legend>
              <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                {roster.map((m) => {
                  const active = selectedUser === m.username;
                  const shortName = m.full_name.split(' ')[0];
                  return (
                    <button
                      key={m.username}
                      type="button"
                      onClick={() => setSelectedUser(m.username)}
                      aria-pressed={active}
                      className={cn(
                        'text-center sm:text-left p-2.5 sm:p-3 rounded-2xl border transition-all flex flex-col items-center sm:items-stretch justify-between min-h-[68px] sm:min-h-0',
                        active
                          ? 'bg-gray-900 text-white border-gray-900 shadow-sm'
                          : 'bg-gray-50 text-gray-800 border-gray-200 hover:bg-gray-100',
                      )}
                    >
                      <div className="flex items-center justify-center sm:justify-between gap-2 mb-1 sm:mb-1.5 w-full">
                        <span
                          className={cn(
                            'w-7 h-7 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0',
                            active ? 'bg-[#D4F84F] text-gray-900' : 'bg-[#1D1F38] text-white',
                          )}
                        >
                          {m.initials}
                        </span>
                        <span className={cn('hidden sm:inline text-[10px] font-mono whitespace-nowrap', active ? 'text-gray-300' : 'text-gray-500')}>
                          {m.bits_id}
                        </span>
                      </div>
                      <div className="text-xs font-semibold leading-snug sm:hidden">{shortName}</div>
                      <div className="hidden sm:block text-xs font-semibold leading-snug">{m.full_name}</div>
                      <div className={cn('hidden sm:block text-[10px] mt-0.5 leading-snug', active ? 'text-gray-300' : 'text-gray-500')}>
                        {m.role}
                      </div>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div>
              <label htmlFor={pwId} className="block text-xs font-semibold text-gray-700 mb-1.5">
                {needsSetup ? 'Create Shared Team Passphrase' : 'Shared Team Passphrase'}
              </label>
              <div className="relative">
                <input
                  id={pwId}
                  name="password"
                  type={showPw ? 'text' : 'password'}
                  autoComplete={needsSetup ? 'new-password' : 'current-password'}
                  required
                  minLength={4}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 4 characters"
                  className="w-full min-h-[44px] rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 pr-12 text-base sm:text-sm text-gray-900"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? 'Hide passphrase' : 'Show passphrase'}
                  aria-pressed={showPw}
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-11 h-11 rounded-lg flex items-center justify-center text-gray-500 hover:bg-gray-100"
                >
                  {showPw ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                </button>
              </div>
            </div>

            {needsSetup && (
              <div>
                <label htmlFor={confirmId} className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Confirm Team Passphrase
                </label>
                <input
                  id={confirmId}
                  name="confirm_password"
                  type={showPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={4}
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                  placeholder="Re-enter shared passphrase"
                  className="w-full min-h-[44px] rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-gray-900"
                />
              </div>
            )}

            <div aria-live="polite">
              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                  {error}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={busy || !password}
              className="btn-press w-full min-h-[46px] py-3 rounded-xl bg-gray-900 text-white text-sm font-semibold hover:bg-gray-800 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <span>{busy ? 'Authenticating…' : needsSetup ? 'Initialize Team & Enter Workspace' : 'Sign In as Selected Member'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>

          <div className="mt-5 pt-5 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-gray-500">
              Reviewing for evaluation? Enter read-only mode without write privileges:
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleExaminer()}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl border border-gray-300 bg-white text-xs font-semibold text-gray-800 hover:bg-gray-50 shrink-0"
            >
              <ShieldCheck className="w-4 h-4 text-violet-700" aria-hidden="true" />
              Examiner Preview (Read-Only)
            </button>
          </div>

          <div className="lg:hidden mt-4 pt-3.5 border-t border-gray-100 text-[11px] text-gray-500 flex flex-wrap items-center justify-between gap-2">
            <span>Supervisor: <strong className="text-gray-700">Vamsi Bandi</strong></span>
            <span>AY 2026-2027 &bull; Salted hash auth</span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
