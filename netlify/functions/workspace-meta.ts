import type { Handler } from '@netlify/functions';
import { getAuthFromEvent, handleCors, jsonResponse } from './lib/auth';
import { decryptJson } from './lib/crypto';
import { getWorkspacesCollection } from './lib/db';

interface MinimalBudget {
  id: string;
  name: string;
  monthLabel: string;
  year: number;
  month: number;
  currency: string;
  note?: string;
  updatedAt?: string;
  essentialExpenses?: unknown[];
  paymentCycles?: Array<{
    id: string;
    expensePayments?: Array<{ status: string; dueDate?: string }>;
  }>;
  activeCycleId?: string;
}

interface WorkspaceStateShape {
  budgets: MinimalBudget[];
  activeBudgetId: string;
  settings: {
    userName: string;
    defaultCurrency: string;
    emergencyFundMonths: number;
    compactNumbers: boolean;
  };
}

function getTodayISO(): string {
  const now = new Date();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${m}-${d}`;
}

function createEmptyWorkspace(userName: string): WorkspaceStateShape {
  const now = new Date();
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const monthLabel = `${months[month - 1]} ${year}`;
  const budgetId = `budget_${Date.now().toString(36)}`;
  const cycleId = `cyc_${Date.now().toString(36)}`;
  const iso = now.toISOString();

  return {
    budgets: [
      {
        id: budgetId,
        name: 'My Monthly Budget',
        monthLabel,
        year,
        month,
        currency: 'NGN',
        note: '',
        createdAt: iso,
        updatedAt: iso,
        incomeItems: [],
        essentialExpenses: [],
        savingsRule: { mode: 'percent_net', value: 10 },
        investmentsRule: { mode: 'percent_gross', value: 15 },
        freeSpendingRule: { mode: 'percent_net', value: 10 },
        savingsGoals: [],
        investments: [],
        freeSpendingLogs: [],
        remainingAllocations: [],
        priorSavings: 0,
        priorInvestments: 0,
        paymentCycles: [
          {
            id: cycleId,
            label: monthLabel,
            year,
            month,
            createdAt: iso,
            expensePayments: [],
            actionItems: [],
          },
        ],
        activeCycleId: cycleId,
      } as unknown as MinimalBudget,
    ],
    activeBudgetId: budgetId,
    settings: {
      userName,
      defaultCurrency: 'NGN',
      emergencyFundMonths: 3,
      compactNumbers: false,
    },
  };
}

export const handler: Handler = async (event) => {
  const cors = handleCors(event);
  if (cors) return cors;

  if (event.httpMethod !== 'GET') {
    return jsonResponse(405, { error: 'Method not allowed' }, event);
  }

  const auth = getAuthFromEvent(event);
  if (!auth) {
    return jsonResponse(401, { error: 'Unauthorized. Please sign in.' }, event);
  }

  try {
    const workspaces = await getWorkspacesCollection();
    const doc = await workspaces.findOne({ userId: auth.userId });
    let state = doc?.state ? decryptJson<WorkspaceStateShape>(doc.state) : null;

    if (!state || !Array.isArray(state.budgets) || state.budgets.length === 0) {
      state = createEmptyWorkspace(auth.name);
      const now = new Date().toISOString();
      await workspaces.updateOne(
        { userId: auth.userId },
        { $set: { userId: auth.userId, state, updatedAt: now } },
        { upsert: true }
      );
    }

    const today = getTodayISO();
    const activeBudget =
      state.budgets.find((b) => b.id === state!.activeBudgetId) || state.budgets[0];

    const activeCycle =
      activeBudget.paymentCycles?.find((c) => c.id === activeBudget.activeCycleId) ||
      activeBudget.paymentCycles?.[0];

    const overdueCount = (activeCycle?.expensePayments || []).filter(
      (p) => p.status !== 'paid' && p.dueDate && p.dueDate < today
    ).length;

    const budgetsMeta = state.budgets.map((b) => ({
      id: b.id,
      name: b.name,
      monthLabel: b.monthLabel,
      year: b.year,
      month: b.month,
      currency: b.currency,
      note: b.note || '',
      updatedAt: b.updatedAt || '',
      expensesCount: Array.isArray(b.essentialExpenses) ? b.essentialExpenses.length : 0,
      cyclesCount: Array.isArray(b.paymentCycles) ? b.paymentCycles.length : 0,
    }));

    const activeExpenseNames = Array.isArray(activeBudget.essentialExpenses)
      ? (activeBudget.essentialExpenses as Array<{ name?: string }>)
          .map((e) => e.name)
          .filter((n): n is string => Boolean(n))
      : [];

    return jsonResponse(
      200,
      {
        activeBudgetId: activeBudget.id,
        activeExpenseNames,
        settings: state.settings,
        budgets: budgetsMeta,
        overdueCount,
        updatedAt: doc?.updatedAt || new Date().toISOString(),
      },
      event
    );
  } catch (err) {
    console.error('workspace-meta error:', err);
    return jsonResponse(500, { error: 'Failed to load workspace metadata.' }, event);
  }
};
