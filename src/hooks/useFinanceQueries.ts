import { useCallback, useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createBlankBudget, createInitialStoreState } from '@/data/seed';
import {
  apiChangePassword,
  apiGetMe,
  apiGetNotifications,
  apiGetPageData,
  apiGetWorkspace,
  apiGetWorkspaceMeta,
  apiLogin,
  apiLogout,
  apiMarkAllNotificationsRead,
  apiMarkNotificationRead,
  apiPatchPageData,
  apiRegister,
  apiSendDueEmailNow,
  apiVerifyEmail,
  type AuthUser,
  type NotificationsResponse,
  type PageDataResponse,
} from '@/services/api';
import { fetchExchangeRate, type ExchangeRateResult } from '@/services/exchangeRates';
import type {
  BudgetPlan,
  CurrencyCode,
  FinanceStoreState,
  NavSection,
  UserSettings,
} from '@/types/finance';
import {
  buildPaymentCycleFromBudget,
  calculateBudgetSummary,
  convertBudgetCurrency,
  generateId,
  MONTH_NAMES,
} from '@/utils/finance';

function clearLegacyLocalCaches() {
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (
        k &&
        (k.startsWith('financeflowtracker_') ||
          k.startsWith('nairaflow_'))
      ) {
        keys.push(k);
      }
    }
    keys.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore storage errors
  }
}

function diffBudgetPatch(
  prev: BudgetPlan,
  next: BudgetPlan,
  section: NavSection
): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  const keys = Object.keys(next) as Array<keyof BudgetPlan>;
  for (const key of keys) {
    if (key === 'updatedAt' || key === 'createdAt' || key === 'id') continue;
    if (JSON.stringify(prev[key]) !== JSON.stringify(next[key])) {
      patch[key] = next[key];
    }
  }
  // When patching paymentCycles from non-checklist pages (e.g. Dashboard/Savings/Investments),
  // tell the server to preserve other cycles' full payment arrays
  if (patch.paymentCycles && section !== 'checklist') {
    patch._preserveOtherCycleDetails = true;
  }
  return patch;
}

export function useFinanceApp(activeSection: NavSection) {
  const queryClient = useQueryClient();
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((msg: string) => setToast(msg), []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  // 1. Auth session check (React Query)
  const authQuery = useQuery<AuthUser | null>({
    queryKey: ['auth-me'],
    queryFn: async () => {
      try {
        const res = await apiGetMe();
        return res.user;
      } catch {
        clearLegacyLocalCaches();
        return null;
      }
    },
    staleTime: 5 * 60_000,
    retry: false,
  });

  const authUser = authQuery.data ?? null;

  // 2. Lightweight workspace metadata (only budget names/IDs, settings, overdue count)
  const metaQuery = useQuery({
    queryKey: ['workspace-meta'],
    queryFn: apiGetWorkspaceMeta,
    enabled: Boolean(authUser),
    staleTime: 60_000,
  });

  const activeBudgetId = metaQuery.data?.activeBudgetId || '';

  // 3. Per-page granular query — ONLY fetches the data needed for the currently open page!
  const pageQuery = useQuery<PageDataResponse>({
    queryKey: ['page-data', activeBudgetId, activeSection],
    queryFn: () => apiGetPageData(activeSection, activeBudgetId),
    enabled: Boolean(authUser && activeBudgetId),
    staleTime: 30_000,
  });

  // 3b. In-app due-expense notifications query
  const notificationsQuery = useQuery<NotificationsResponse>({
    queryKey: ['notifications'],
    queryFn: apiGetNotifications,
    enabled: Boolean(authUser),
    staleTime: 60_000,
  });

  const shownBrowserNotifIds = useRef<Set<string>>(new Set());

  // Trigger native browser notification for new unread due alerts when user opted in
  useEffect(() => {
    if (!metaQuery.data?.settings?.browserNotificationsEnabled) return;
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    const unread = (notificationsQuery.data?.notifications || []).filter((n) => !n.read);
    for (const item of unread.slice(0, 3)) {
      if (shownBrowserNotifIds.current.has(item.id)) continue;
      shownBrowserNotifIds.current.add(item.id);
      try {
        new Notification(item.title, {
          body: item.message,
          icon: '/favicon.svg',
        });
      } catch {
        // ignore notification errors
      }
    }
  }, [notificationsQuery.data?.notifications, metaQuery.data?.settings?.browserNotificationsEnabled]);

  const markNotificationRead = useCallback(
    async (id: string) => {
      queryClient.setQueryData<NotificationsResponse>(['notifications'], (prev) => {
        if (!prev) return prev;
        const nextList = prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n));
        return {
          notifications: nextList,
          unreadCount: nextList.filter((n) => !n.read).length,
        };
      });
      await apiMarkNotificationRead(id).catch(() => {});
    },
    [queryClient]
  );

  const markAllNotificationsRead = useCallback(async () => {
    queryClient.setQueryData<NotificationsResponse>(['notifications'], (prev) =>
      prev
        ? {
            notifications: prev.notifications.map((n) => ({ ...n, read: true })),
            unreadCount: 0,
          }
        : prev
    );
    await apiMarkAllNotificationsRead().catch(() => {});
  }, [queryClient]);

  const sendDueEmailNow = useCallback(async () => {
    const res = await apiSendDueEmailNow();
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
    notify(res.message);
    return res;
  }, [notify, queryClient]);

  // 4. Granular partial budget update mutation (sends ONLY changed fields)
  const patchBudgetMutation = useMutation({
    mutationFn: async (vars: {
      budgetId: string;
      section: NavSection;
      prevBudget: BudgetPlan;
      nextBudget: BudgetPlan;
      toastMessage?: string;
    }) => {
      const patch = diffBudgetPatch(vars.prevBudget, vars.nextBudget, vars.section);
      if (Object.keys(patch).length === 0) return { ok: true, updatedAt: new Date().toISOString() };
      return apiPatchPageData({
        action: 'patch_budget',
        budgetId: vars.budgetId,
        patch,
      });
    },
    onMutate: async (vars) => {
      const key = ['page-data', vars.budgetId, vars.section];
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<PageDataResponse>(key);
      if (previous) {
        queryClient.setQueryData<PageDataResponse>(key, {
          ...previous,
          budget: vars.nextBudget,
        });
      }
      return { previous, key };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(ctx.key, ctx.previous);
      }
      notify('Could not save changes — please retry');
    },
    onSuccess: (_data, vars) => {
      if (vars.toastMessage) notify(vars.toastMessage);
      // Invalidate other pages for this budget so they refetch fresh data when visited
      queryClient.invalidateQueries({
        queryKey: ['page-data', vars.budgetId],
        predicate: (q) => q.queryKey[2] !== vars.section,
      });
      queryClient.invalidateQueries({ queryKey: ['workspace-meta'] });
    },
  });

  // 5. General workspace actions mutation
  const actionMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => apiPatchPageData(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspace-meta'] });
      queryClient.invalidateQueries({ queryKey: ['page-data'] });
    },
    onError: (err) => {
      notify(err instanceof Error ? err.message : 'Action failed');
    },
  });

  const updateActiveBudget = useCallback(
    (updater: (budget: BudgetPlan) => BudgetPlan, toastMessage?: string) => {
      const currentBudget = pageQuery.data?.budget;
      if (!currentBudget || !activeBudgetId) return;
      const nextBudget = { ...updater(currentBudget), updatedAt: new Date().toISOString() };
      patchBudgetMutation.mutate({
        budgetId: activeBudgetId,
        section: activeSection,
        prevBudget: currentBudget,
        nextBudget,
        toastMessage,
      });
    },
    [activeBudgetId, activeSection, pageQuery.data?.budget, patchBudgetMutation]
  );

  const selectBudget = useCallback(
    (budgetId: string) => {
      const found = metaQuery.data?.budgets.find((b) => b.id === budgetId);
      // Optimistically update activeBudgetId so the new page query fires immediately
      queryClient.setQueryData(['workspace-meta'], (prev: typeof metaQuery.data) =>
        prev ? { ...prev, activeBudgetId: budgetId } : prev
      );
      actionMutation.mutate({ action: 'select_budget', budgetId });
      if (found) notify(`Switched to "${found.name}"`);
    },
    [actionMutation, metaQuery.data?.budgets, notify, queryClient]
  );

  const createBudget = useCallback(
    async (params: {
      name: string;
      year: number;
      month: number;
      currency: CurrencyCode;
      note: string;
      cloneFromId?: string;
    }) => {
      let newBudget: BudgetPlan;
      if (params.cloneFromId) {
        const ws = await apiGetWorkspace();
        const source = ws.state?.budgets.find((b) => b.id === params.cloneFromId);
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
          const summary = calculateBudgetSummary(
            cloned,
            metaQuery.data?.settings.emergencyFundMonths || 3
          );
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

      await actionMutation.mutateAsync({ action: 'create_budget', budget: newBudget });
      notify(`Created budget "${newBudget.name}"`);
    },
    [actionMutation, metaQuery.data?.settings.emergencyFundMonths, notify]
  );

  const duplicateBudget = useCallback(
    async (budgetId: string) => {
      const source = metaQuery.data?.budgets.find((b) => b.id === budgetId);
      if (!source) return;
      const nextMonth = source.month === 12 ? 1 : source.month + 1;
      const nextYear = source.month === 12 ? source.year + 1 : source.year;
      await createBudget({
        name: `${source.name} (Copy)`,
        year: nextYear,
        month: nextMonth,
        currency: source.currency,
        note: source.note,
        cloneFromId: source.id,
      });
    },
    [createBudget, metaQuery.data?.budgets]
  );

  const deleteBudget = useCallback(
    async (budgetId: string) => {
      if ((metaQuery.data?.budgets.length || 0) <= 1) {
        notify('You must keep at least one budget.');
        return;
      }
      await actionMutation.mutateAsync({ action: 'delete_budget', budgetId });
      notify('Budget deleted');
    },
    [actionMutation, metaQuery.data?.budgets.length, notify]
  );

  const updateBudgetMeta = useCallback(
    async (
      budgetId: string,
      updates: Partial<Pick<BudgetPlan, 'name' | 'year' | 'month' | 'currency' | 'note'>>
    ) => {
      const existing = metaQuery.data?.budgets.find((b) => b.id === budgetId);
      const nextYear = updates.year ?? existing?.year ?? new Date().getFullYear();
      const nextMonth = updates.month ?? existing?.month ?? new Date().getMonth() + 1;
      await actionMutation.mutateAsync({
        action: 'update_budget_meta',
        budgetId,
        updates: {
          ...updates,
          monthLabel: `${MONTH_NAMES[nextMonth - 1]} ${nextYear}`,
        },
      });
      notify('Budget updated');
    },
    [actionMutation, metaQuery.data?.budgets, notify]
  );

  const updateSettings = useCallback(
    (updates: Partial<UserSettings>) => {
      queryClient.setQueryData(['workspace-meta'], (prev: typeof metaQuery.data) =>
        prev ? { ...prev, settings: { ...prev.settings, ...updates } } : prev
      );
      actionMutation.mutate({ action: 'update_settings', updates });
      notify('Settings saved');
    },
    [actionMutation, notify, queryClient]
  );

  const changeDefaultCurrency = useCallback(
    async (targetCurrency: CurrencyCode): Promise<ExchangeRateResult | null> => {
      const ws = await apiGetWorkspace();
      const fullState = ws.state;
      if (!fullState) return null;

      const fromCurrency = fullState.settings.defaultCurrency;
      if (fromCurrency === targetCurrency) return null;

      const uniqueSources = Array.from(
        new Set(fullState.budgets.map((b) => b.currency).filter((c) => c !== targetCurrency))
      );

      const rateMap = new Map<CurrencyCode, ExchangeRateResult>();
      for (const src of uniqueSources) {
        const res = await fetchExchangeRate(src, targetCurrency);
        rateMap.set(src, res);
      }

      const primaryResult =
        rateMap.get(fromCurrency) || Array.from(rateMap.values())[0] || null;

      const nextState: FinanceStoreState = {
        ...fullState,
        settings: { ...fullState.settings, defaultCurrency: targetCurrency },
        budgets: fullState.budgets.map((b) => {
          const info = rateMap.get(b.currency);
          return info
            ? convertBudgetCurrency(b, targetCurrency, info.rate)
            : { ...b, currency: targetCurrency };
        }),
      };

      await actionMutation.mutateAsync({ action: 'replace_state', state: nextState });

      if (primaryResult) {
        notify(
          `Converted to ${targetCurrency} (1 ${primaryResult.base} = ${primaryResult.rate.toFixed(4)} ${targetCurrency})`
        );
      } else {
        notify(`Default currency changed to ${targetCurrency}`);
      }
      return primaryResult;
    },
    [actionMutation, notify]
  );

  const exportData = useCallback(async () => {
    try {
      const ws = await apiGetWorkspace();
      if (!ws.state) return;
      const blob = new Blob([JSON.stringify(ws.state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `financeflowtracker-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      notify('Backup JSON exported');
    } catch {
      notify('Failed to export backup');
    }
  }, [notify]);

  const importData = useCallback(
    (jsonText: string) => {
      try {
        const parsed = JSON.parse(jsonText) as FinanceStoreState;
        if (!parsed || !Array.isArray(parsed.budgets) || parsed.budgets.length === 0) {
          notify('Invalid backup file format');
          return false;
        }
        actionMutation.mutate({ action: 'replace_state', state: parsed });
        notify('Backup imported successfully');
        return true;
      } catch {
        notify('Could not parse JSON file');
        return false;
      }
    },
    [actionMutation, notify]
  );

  const resetToDemo = useCallback(async () => {
    const fresh = createInitialStoreState();
    if (authUser?.name) fresh.settings.userName = authUser.name;
    await actionMutation.mutateAsync({ action: 'replace_state', state: fresh });
    notify('Workspace reset to a fresh blank budget');
  }, [actionMutation, authUser?.name, notify]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      clearLegacyLocalCaches();
      const res = await apiLogin({ email, password });
      queryClient.setQueryData(['auth-me'], res.user);
      await queryClient.invalidateQueries({ queryKey: ['workspace-meta'] });
      notify(`Welcome back, ${res.user.name}`);
    },
    [notify, queryClient]
  );

  const signUp = useCallback(async (name: string, email: string, password: string) => {
    clearLegacyLocalCaches();
    const fresh = createInitialStoreState();
    fresh.settings.userName = name;
    return apiRegister({ name, email, password, initialState: fresh });
  }, []);

  const verifyEmailOtp = useCallback(
    async (email: string, code: string) => {
      clearLegacyLocalCaches();
      const res = await apiVerifyEmail({ email, code });
      queryClient.setQueryData(['auth-me'], res.user);
      await queryClient.invalidateQueries({ queryKey: ['workspace-meta'] });
      notify(`Email verified! Welcome, ${res.user.name}.`);
    },
    [notify, queryClient]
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
    clearLegacyLocalCaches();
    queryClient.clear();
    queryClient.setQueryData(['auth-me'], null);
    notify('Signed out safely');
  }, [notify, queryClient]);

  const syncNow = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['workspace-meta'] }),
      queryClient.invalidateQueries({ queryKey: ['page-data', activeBudgetId, activeSection] }),
    ]);
    notify('Refreshed from MongoDB Cloud');
  }, [activeBudgetId, activeSection, notify, queryClient]);

  const isMutating = patchBudgetMutation.isPending || actionMutation.isPending;
  const syncStatus: 'syncing' | 'synced' | 'error' =
    isMutating || pageQuery.isFetching || metaQuery.isFetching
      ? 'syncing'
      : pageQuery.isError || metaQuery.isError
      ? 'error'
      : 'synced';

  return {
    authChecking: authQuery.isPending,
    authUser,
    metaLoading: metaQuery.isPending,
    meta: metaQuery.data ?? null,
    pageLoading: pageQuery.isPending,
    pageFetching: pageQuery.isFetching,
    pageData: pageQuery.data ?? null,
    notifications: notificationsQuery.data?.notifications ?? [],
    unreadNotificationsCount: notificationsQuery.data?.unreadCount ?? 0,
    markNotificationRead,
    markAllNotificationsRead,
    sendDueEmailNow,
    syncStatus,
    toast,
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
