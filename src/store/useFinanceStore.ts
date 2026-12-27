import { useCallback, useEffect, useRef, useState } from 'react';
import { createBlankBudget, createInitialStoreState } from '@/data/seed';
import {
  apiChangePassword,
  apiGetMe,
  apiGetWorkspace,
  apiLogin,
  apiLogout,
  apiRegister,
  apiSaveWorkspace,
  apiVerifyEmail,
  type AuthUser,
} from '@/services/api';
import { fetchExchangeRate, type ExchangeRateResult } from '@/services/exchangeRates';
import type { BudgetPlan, CurrencyCode, FinanceStoreState, UserSettings } from '@/types/finance';
import {
  buildPaymentCycleFromBudget,
  calculateBudgetSummary,
  convertBudgetCurrency,
  generateId,
  MONTH_NAMES,
} from '@/utils/finance';

export type SyncStatus = 'syncing' | 'synced' | 'error';

function storageKeyForUser(userId: string): string {
  return `financeflowtracker_store_user_${userId}`;
}

function clearAllUserCaches() {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (
        k &&
        (k.startsWith('financeflowtracker_store_user_') ||
          k.startsWith('nairaflow_store_user_') ||
          k === 'nairaflow_finance_store_v1' ||
          k === 'nairaflow_auth_user_v1' ||
          k === 'nairaflow_auth_token_v1')
      ) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore storage errors
  }
}

function loadCachedStateForUser(userId: string): FinanceStoreState | null {
  try {
    const raw = localStorage.getItem(storageKeyForUser(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FinanceStoreState;
    if (!parsed || !Array.isArray(parsed.budgets) || parsed.budgets.length === 0) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function useFinanceStore() {
  const [authChecking, setAuthChecking] = useState(true);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [state, setState] = useState<FinanceStoreState | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('syncing');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const skipNextCloudPush = useRef(true);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  // Only persist to localStorage when strictly authenticated
  useEffect(() => {
    if (!authUser || !state) return;
    try {
      localStorage.setItem(storageKeyForUser(authUser.id), JSON.stringify(state));
    } catch (err) {
      console.error('Failed to persist user cache:', err);
    }
  }, [state, authUser]);

  // Verify HttpOnly session cookie on mount — never expose any data if unauthenticated
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { user } = await apiGetMe();
        if (cancelled) return;
        setAuthUser(user);
        setSyncStatus('syncing');

        const ws = await apiGetWorkspace();
        if (cancelled) return;

        if (ws.state && Array.isArray(ws.state.budgets) && ws.state.budgets.length > 0) {
          skipNextCloudPush.current = true;
          setState(ws.state);
        } else {
          const cached = loadCachedStateForUser(user.id);
          if (cached) {
            skipNextCloudPush.current = true;
            setState(cached);
          } else {
            const fresh = createInitialStoreState();
            fresh.settings.userName = user.name;
            skipNextCloudPush.current = false;
            setState(fresh);
          }
        }
        setLastSyncedAt(ws.updatedAt || new Date().toISOString());
        setSyncStatus('synced');
      } catch {
        if (cancelled) return;
        clearAllUserCaches();
        setAuthUser(null);
        setState(null);
      } finally {
        if (!cancelled) setAuthChecking(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Debounced auto-sync to MongoDB (AES-256-GCM encrypted at rest)
  useEffect(() => {
    if (!authUser || !state) return;
    if (skipNextCloudPush.current) {
      skipNextCloudPush.current = false;
      return;
    }

    setSyncStatus('syncing');
    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(async () => {
      try {
        const res = await apiSaveWorkspace(state);
        setLastSyncedAt(res.updatedAt);
        setSyncStatus('synced');
      } catch {
        setSyncStatus('error');
      }
    }, 800);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [state, authUser]);

  const syncNow = useCallback(async () => {
    if (!authUser || !state) return;
    setSyncStatus('syncing');
    try {
      const res = await apiSaveWorkspace(state);
      setLastSyncedAt(res.updatedAt);
      setSyncStatus('synced');
      notify('Synced to MongoDB Cloud');
    } catch (err) {
      setSyncStatus('error');
      notify(err instanceof Error ? err.message : 'Cloud sync failed');
    }
  }, [authUser, state, notify]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      clearAllUserCaches();
      const res = await apiLogin({ email, password });
      skipNextCloudPush.current = true;
      setAuthUser(res.user);

      if (res.state && Array.isArray(res.state.budgets) && res.state.budgets.length > 0) {
        setState(res.state);
      } else {
        const fresh = createInitialStoreState();
        fresh.settings.userName = res.user.name;
        setState(fresh);
        await apiSaveWorkspace(fresh).catch(() => {});
      }
      setLastSyncedAt(res.updatedAt || new Date().toISOString());
      setSyncStatus('synced');
      notify(`Welcome back, ${res.user.name}`);
    },
    [notify]
  );

  const signUp = useCallback(
    async (name: string, email: string, password: string) => {
      clearAllUserCaches();
      const fresh = createInitialStoreState();
      fresh.settings.userName = name;

      const res = await apiRegister({ name, email, password, initialState: fresh });
      return res;
    },
    []
  );

  const verifyEmailOtp = useCallback(
    async (email: string, code: string) => {
      clearAllUserCaches();
      const res = await apiVerifyEmail({ email, code });
      skipNextCloudPush.current = true;
      setAuthUser(res.user);

      if (res.state && Array.isArray(res.state.budgets) && res.state.budgets.length > 0) {
        setState(res.state);
      } else {
        const fresh = createInitialStoreState();
        fresh.settings.userName = res.user.name;
        setState(fresh);
        await apiSaveWorkspace(fresh).catch(() => {});
      }
      setLastSyncedAt(res.updatedAt || new Date().toISOString());
      setSyncStatus('synced');
      notify(`Email verified! Welcome, ${res.user.name}.`);
    },
    [notify]
  );

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      const res = await apiChangePassword({ currentPassword, newPassword });
      notify(res.message || 'Password updated successfully');
    },
    [notify]
  );

  const signOut = useCallback(async () => {
    await apiLogout().catch(() => {});
    clearAllUserCaches();
    setAuthUser(null);
    setState(null);
    setLastSyncedAt(null);
    skipNextCloudPush.current = true;
    notify('Signed out safely');
  }, [notify]);

  const activeBudget: BudgetPlan | null = state
    ? state.budgets.find((b) => b.id === state.activeBudgetId) || state.budgets[0] || null
    : null;

  const updateActiveBudget = useCallback(
    (updater: (budget: BudgetPlan) => BudgetPlan, toastMessage?: string) => {
      setState((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          budgets: prev.budgets.map((b) =>
            b.id === prev.activeBudgetId
              ? { ...updater(b), updatedAt: new Date().toISOString() }
              : b
          ),
        };
      });
      if (toastMessage) notify(toastMessage);
    },
    [notify]
  );

  const selectBudget = useCallback(
    (budgetId: string) => {
      setState((prev) => (prev ? { ...prev, activeBudgetId: budgetId } : prev));
      const found = state?.budgets.find((b) => b.id === budgetId);
      if (found) notify(`Switched to "${found.name}"`);
    },
    [notify, state?.budgets]
  );

  const createBudget = useCallback(
    (params: {
      name: string;
      year: number;
      month: number;
      currency: BudgetPlan['currency'];
      note: string;
      cloneFromId?: string;
    }) => {
      if (!state) return;
      let newBudget: BudgetPlan;
      if (params.cloneFromId) {
        const source = state.budgets.find((b) => b.id === params.cloneFromId);
        if (source) {
          const monthLabel = `${MONTH_NAMES[params.month - 1]} ${params.year}`;
          const cloned: BudgetPlan = {
            ...JSON.parse(JSON.stringify(source)),
            id: generateId('budget'),
            name: params.name,
            year: params.year,
            month: params.month,
            monthLabel,
            currency: params.currency,
            note: params.note,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            freeSpendingLogs: [],
          };
          const summary = calculateBudgetSummary(cloned, state.settings.emergencyFundMonths);
          const freshCycle = buildPaymentCycleFromBudget(cloned, summary, params.year, params.month);
          cloned.paymentCycles = [freshCycle];
          cloned.activeCycleId = freshCycle.id;
          newBudget = cloned;
        } else {
          newBudget = createBlankBudget(
            params.name,
            params.year,
            params.month,
            params.currency,
            params.note
          );
        }
      } else {
        newBudget = createBlankBudget(
          params.name,
          params.year,
          params.month,
          params.currency,
          params.note
        );
      }

      setState((prev) =>
        prev
          ? {
              ...prev,
              budgets: [newBudget, ...prev.budgets],
              activeBudgetId: newBudget.id,
            }
          : prev
      );
      notify(`Created budget "${newBudget.name}"`);
    },
    [notify, state]
  );

  const duplicateBudget = useCallback(
    (budgetId: string) => {
      const source = state?.budgets.find((b) => b.id === budgetId);
      if (!source) return;
      const nextMonth = source.month === 12 ? 1 : source.month + 1;
      const nextYear = source.month === 12 ? source.year + 1 : source.year;
      createBudget({
        name: `${source.name} (Copy)`,
        year: nextYear,
        month: nextMonth,
        currency: source.currency,
        note: source.note,
        cloneFromId: source.id,
      });
    },
    [createBudget, state?.budgets]
  );

  const deleteBudget = useCallback(
    (budgetId: string) => {
      if (!state || state.budgets.length <= 1) {
        notify('You must keep at least one budget.');
        return;
      }
      setState((prev) => {
        if (!prev) return prev;
        const remaining = prev.budgets.filter((b) => b.id !== budgetId);
        const nextActive =
          prev.activeBudgetId === budgetId ? remaining[0].id : prev.activeBudgetId;
        return { ...prev, budgets: remaining, activeBudgetId: nextActive };
      });
      notify('Budget deleted');
    },
    [notify, state]
  );

  const updateBudgetMeta = useCallback(
    (
      budgetId: string,
      updates: Partial<Pick<BudgetPlan, 'name' | 'year' | 'month' | 'currency' | 'note'>>
    ) => {
      setState((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          budgets: prev.budgets.map((b) => {
            if (b.id !== budgetId) return b;
            const nextYear = updates.year ?? b.year;
            const nextMonth = updates.month ?? b.month;
            return {
              ...b,
              ...updates,
              monthLabel: `${MONTH_NAMES[nextMonth - 1]} ${nextYear}`,
              updatedAt: new Date().toISOString(),
            };
          }),
        };
      });
      notify('Budget updated');
    },
    [notify]
  );

  const updateSettings = useCallback(
    (updates: Partial<UserSettings>) => {
      setState((prev) =>
        prev ? { ...prev, settings: { ...prev.settings, ...updates } } : prev
      );
      notify('Settings saved');
    },
    [notify]
  );

  const changeDefaultCurrency = useCallback(
    async (targetCurrency: CurrencyCode): Promise<ExchangeRateResult | null> => {
      if (!state) return null;
      const fromCurrency = state.settings.defaultCurrency;
      if (fromCurrency === targetCurrency) return null;

      // Fetch unique conversion rates needed across all budgets
      const uniqueSources = Array.from(
        new Set(state.budgets.map((b) => b.currency).filter((c) => c !== targetCurrency))
      );

      const rateMap = new Map<CurrencyCode, ExchangeRateResult>();
      for (const src of uniqueSources) {
        const res = await fetchExchangeRate(src, targetCurrency);
        rateMap.set(src, res);
      }

      const primaryResult =
        rateMap.get(fromCurrency) || Array.from(rateMap.values())[0] || null;

      setState((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          settings: { ...prev.settings, defaultCurrency: targetCurrency },
          budgets: prev.budgets.map((b) => {
            const info = rateMap.get(b.currency);
            return info ? convertBudgetCurrency(b, targetCurrency, info.rate) : { ...b, currency: targetCurrency };
          }),
        };
      });

      if (primaryResult) {
        notify(
          `Converted to ${targetCurrency} (1 ${primaryResult.base} = ${primaryResult.rate.toFixed(4)} ${targetCurrency})`
        );
      } else {
        notify(`Default currency changed to ${targetCurrency}`);
      }

      return primaryResult;
    },
    [notify, state]
  );

  const exportData = useCallback(() => {
    if (!state) return;
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `financeflowtracker-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Backup JSON exported');
  }, [notify, state]);

  const importData = useCallback(
    (jsonText: string) => {
      try {
        const parsed = JSON.parse(jsonText) as FinanceStoreState;
        if (!parsed || !Array.isArray(parsed.budgets) || parsed.budgets.length === 0) {
          notify('Invalid backup file format');
          return false;
        }
        setState(parsed);
        notify('Backup imported successfully');
        return true;
      } catch {
        notify('Could not parse JSON file');
        return false;
      }
    },
    [notify]
  );

  const resetToDemo = useCallback(() => {
    const fresh = createInitialStoreState();
    if (authUser?.name) fresh.settings.userName = authUser.name;
    setState(fresh);
    notify('Workspace reset to a fresh blank budget');
  }, [authUser?.name, notify]);

  return {
    authChecking,
    state,
    activeBudget,
    toast,
    notify,
    authUser,
    syncStatus,
    lastSyncedAt,
    signIn,
    signUp,
    verifyEmailOtp,
    changePassword,
    signOut,
    syncNow,
    selectBudget,
    createBudget,
    duplicateBudget,
    deleteBudget,
    updateBudgetMeta,
    updateActiveBudget,
    updateSettings,
    changeDefaultCurrency,
    exportData,
    importData,
    resetToDemo,
  };
}
