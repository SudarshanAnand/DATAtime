import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  type AuthSessionState,
  DashboardSummary,
  fetchSession,
  loadSummary,
  logoutTeam,
  saveCurrencyPreference,
} from './dashboardApi';
import type { CurrencyView } from '../types';

type State = {
  summary: DashboardSummary | null;
  loading: boolean;
  error: string | null;
  start?: string;
  end?: string;
  currencyFilter: CurrencyView;
  setCurrencyFilter: (currency: CurrencyView) => Promise<void>;
  dateBounds: { minDate: string | null; maxDate: string | null };
  setRange: (start?: string, end?: string) => void;
  refresh: () => void;
  session: AuthSessionState | null;
  authLoading: boolean;
  refreshSession: () => Promise<void>;
  signOut: () => Promise<void>;
  lineageOpen: boolean;
  lineageFocus: string | null;
  openLineage: (focusId?: string) => void;
  closeLineage: () => void;
};

const Context = createContext<State | null>(null);

export function DashboardDataProvider({ children }: { children: React.ReactNode }) {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [range, setRangeState] = useState<{ start?: string; end?: string }>({});
  const [currencyFilter, setCurrencyState] = useState<CurrencyView>('ALL');
  const [reload, setReload] = useState(0);
  const [session, setSession] = useState<AuthSessionState | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [lineageOpen, setLineageOpen] = useState(false);
  const [lineageFocus, setLineageFocus] = useState<string | null>(null);

  const openLineage = useCallback((focusId?: string) => {
    setLineageFocus(focusId ?? null);
    setLineageOpen(true);
  }, []);

  const closeLineage = useCallback(() => {
    setLineageOpen(false);
  }, []);

  const refreshSession = useCallback(async () => {
    setAuthLoading(true);
    try {
      const s = await fetchSession();
      setSession(s);
    } catch {
      setSession({ authenticated: false, user: null, needs_setup: false, team_roster: [] });
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    loadSummary(range.start, range.end)
      .then((data) => {
        if (cancelled) return;
        setSummary(data);
        const pref = data.preferences?.currency;
        if (pref === 'ALL' || pref === 'BRL' || pref === 'USD') {
          setCurrencyState(pref);
        }
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Could not load local data.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [range.start, range.end, reload]);

  const setCurrencyFilter = useCallback(async (currency: CurrencyView) => {
    setCurrencyState(currency);
    if (!session?.user?.can_import) return;
    try {
      await saveCurrencyPreference(currency);
    } catch {
      // Read-only / unauthenticated sessions keep client-side filter state cleanly
    }
  }, [session?.user?.can_import]);

  const signOut = useCallback(async () => {
    await logoutTeam();
    await refreshSession();
  }, [refreshSession]);

  const dateBounds = useMemo(() => {
    const minDates = (summary?.imports ?? [])
      .map((item) => item.min_date)
      .filter((d): d is string => Boolean(d))
      .sort();
    const maxDates = (summary?.imports ?? [])
      .map((item) => item.max_date)
      .filter((d): d is string => Boolean(d))
      .sort();
    return {
      minDate: minDates[0] ?? null,
      maxDate: maxDates.at(-1) ?? null,
    };
  }, [summary?.imports]);

  const value = useMemo(
    () => ({
      summary,
      error,
      loading,
      start: range.start,
      end: range.end,
      currencyFilter,
      setCurrencyFilter,
      dateBounds,
      setRange: (start?: string, end?: string) => setRangeState({ start, end }),
      refresh: () => setReload((x) => x + 1),
      session,
      authLoading,
      refreshSession,
      signOut,
      lineageOpen,
      lineageFocus,
      openLineage,
      closeLineage,
    }),
    [
      summary,
      error,
      loading,
      range,
      currencyFilter,
      setCurrencyFilter,
      dateBounds,
      session,
      authLoading,
      refreshSession,
      signOut,
      lineageOpen,
      lineageFocus,
      openLineage,
      closeLineage,
    ],
  );

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useDashboardData() {
  const value = useContext(Context);
  if (!value) throw new Error('DashboardDataProvider is required');
  return value;
}
