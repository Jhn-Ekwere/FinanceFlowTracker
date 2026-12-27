import type { Handler } from '@netlify/functions';
import { getAuthFromEvent, handleCors, jsonResponse } from './lib/auth';
import { decryptJson } from './lib/crypto';
import { getWorkspacesCollection } from './lib/db';

const MAX_PAYLOAD_BYTES = 2 * 1024 * 1024;

type AnyBudget = Record<string, unknown> & {
  id: string;
  name: string;
  monthLabel: string;
  year: number;
  month: number;
  currency: string;
  note?: string;
  createdAt?: string;
  updatedAt?: string;
  incomeItems: Array<{ id: string; name: string; type: string; amount: number; note?: string }>;
  essentialExpenses: Array<{ id: string; name: string; category: string; amount: number; defaultDueDay: number; note?: string }>;
  savingsRule: { mode: string; value: number };
  investmentsRule: { mode: string; value: number };
  freeSpendingRule: { mode: string; value: number };
  savingsGoals: Array<Record<string, unknown>>;
  investments: Array<Record<string, unknown>>;
  freeSpendingLogs: Array<Record<string, unknown>>;
  remainingAllocations: Array<Record<string, unknown>>;
  priorSavings?: number;
  priorInvestments?: number;
  paymentCycles: Array<Record<string, unknown>>;
  activeCycleId: string;
};

interface WorkspaceStateShape {
  budgets: AnyBudget[];
  activeBudgetId: string;
  settings: {
    userName: string;
    defaultCurrency: string;
    emergencyFundMonths: number;
    compactNumbers: boolean;
  };
}

function buildSectionSlice(
  section: string,
  budget: AnyBudget,
  allBudgets: AnyBudget[],
  settings: WorkspaceStateShape['settings']
) {
  const baseMeta = {
    id: budget.id,
    name: budget.name,
    monthLabel: budget.monthLabel,
    year: budget.year,
    month: budget.month,
    currency: budget.currency,
    note: budget.note || '',
    createdAt: budget.createdAt || '',
    updatedAt: budget.updatedAt || '',
    incomeItems: budget.incomeItems || [],
    essentialExpenses: budget.essentialExpenses || [],
    savingsRule: budget.savingsRule,
    investmentsRule: budget.investmentsRule,
    freeSpendingRule: budget.freeSpendingRule,
    emergencyFundRule: budget.emergencyFundRule || { mode: 'fixed', value: 0 },
    priorSavings: budget.priorSavings || 0,
    priorInvestments: budget.priorInvestments || 0,
    priorEmergencyFund: budget.priorEmergencyFund || 0,
    activeCycleId: budget.activeCycleId,
  };

  switch (section) {
    case 'dashboard': {
      const cycles = (budget.paymentCycles || []) as Array<Record<string, unknown>>;
      const activeCyc = cycles.find((c) => c.id === budget.activeCycleId) || cycles[0];
      // Include only active cycle's payments + lightweight wealth status from other cycles
      const minimalCycles = cycles.map((c) =>
        c.id === activeCyc?.id
          ? c
          : {
              id: c.id,
              label: c.label,
              year: c.year,
              month: c.month,
              createdAt: c.createdAt,
              expensePayments: [],
              actionItems: [],
              savingsRecord: c.savingsRecord,
              investmentRecord: c.investmentRecord,
              emergencyFundRecord: c.emergencyFundRecord,
            }
      );
      return {
        budget: {
          ...baseMeta,
          savingsGoals: budget.savingsGoals || [],
          investments: budget.investments || [],
          freeSpendingLogs: budget.freeSpendingLogs || [],
          emergencyFundLogs: budget.emergencyFundLogs || [],
          remainingAllocations: budget.remainingAllocations || [],
          paymentCycles: minimalCycles,
        },
      };
    }

    case 'budgets':
      return {
        budgets: allBudgets.map((b) => ({
          ...b,
          freeSpendingLogs: [],
          paymentCycles: (b.paymentCycles || []).map((c) => ({
            id: c.id,
            label: c.label,
            year: c.year,
            month: c.month,
            createdAt: c.createdAt,
            expensePayments: [],
            actionItems: [],
            savingsRecord: c.savingsRecord,
            investmentRecord: c.investmentRecord,
          })),
        })),
      };

    case 'income':
      return {
        budget: {
          ...baseMeta,
          essentialExpenses: [],
          savingsGoals: [],
          investments: [],
          freeSpendingLogs: [],
          remainingAllocations: [],
          paymentCycles: [],
        },
      };

    case 'expenses':
      return {
        budget: {
          ...baseMeta,
          savingsGoals: [],
          investments: [],
          freeSpendingLogs: [],
          remainingAllocations: [],
          paymentCycles: (budget.paymentCycles || []).map((c) =>
            c.id === budget.activeCycleId ? c : { ...c, expensePayments: [], actionItems: [] }
          ),
        },
      };

    case 'savings':
      return {
        budget: {
          ...baseMeta,
          savingsGoals: budget.savingsGoals || [],
          investments: [],
          freeSpendingLogs: [],
          remainingAllocations: budget.remainingAllocations || [],
          paymentCycles: (budget.paymentCycles || []).map((c) => ({
            id: c.id,
            label: c.label,
            year: c.year,
            month: c.month,
            createdAt: c.createdAt,
            expensePayments: [],
            actionItems: [],
            savingsRecord: c.savingsRecord,
            investmentRecord: c.investmentRecord,
          })),
        },
      };

    case 'emergency-fund':
      return {
        budget: {
          ...baseMeta,
          savingsGoals: budget.savingsGoals || [],
          investments: [],
          freeSpendingLogs: [],
          emergencyFundLogs: budget.emergencyFundLogs || [],
          remainingAllocations: [],
          paymentCycles: (budget.paymentCycles || []).map((c) => ({
            id: c.id,
            label: c.label,
            year: c.year,
            month: c.month,
            createdAt: c.createdAt,
            expensePayments: [],
            actionItems: [],
            savingsRecord: c.savingsRecord,
            investmentRecord: c.investmentRecord,
            emergencyFundRecord: c.emergencyFundRecord,
          })),
        },
      };

    case 'investments':
      return {
        budget: {
          ...baseMeta,
          savingsGoals: [],
          investments: budget.investments || [],
          freeSpendingLogs: [],
          remainingAllocations: [],
          paymentCycles: (budget.paymentCycles || []).map((c) => ({
            id: c.id,
            label: c.label,
            year: c.year,
            month: c.month,
            createdAt: c.createdAt,
            expensePayments: [],
            actionItems: [],
            savingsRecord: c.savingsRecord,
            investmentRecord: c.investmentRecord,
          })),
        },
      };

    case 'free-spending':
      return {
        budget: {
          ...baseMeta,
          savingsGoals: [],
          investments: [],
          freeSpendingLogs: budget.freeSpendingLogs || [],
          remainingAllocations: [],
          paymentCycles: [],
        },
      };

    case 'checklist':
      return {
        budget: {
          ...baseMeta,
          savingsGoals: budget.savingsGoals || [],
          investments: budget.investments || [],
          freeSpendingLogs: [],
          remainingAllocations: [],
          paymentCycles: budget.paymentCycles || [],
        },
      };

    case 'reports':
      return {
        budget: {
          ...baseMeta,
          savingsGoals: budget.savingsGoals || [],
          investments: budget.investments || [],
          freeSpendingLogs: budget.freeSpendingLogs || [],
          emergencyFundLogs: budget.emergencyFundLogs || [],
          remainingAllocations: budget.remainingAllocations || [],
          paymentCycles: (budget.paymentCycles || []).map((c) => ({
            id: c.id,
            label: c.label,
            year: c.year,
            month: c.month,
            createdAt: c.createdAt,
            expensePayments: [],
            actionItems: [],
            savingsRecord: c.savingsRecord,
            investmentRecord: c.investmentRecord,
            emergencyFundRecord: c.emergencyFundRecord,
          })),
        },
      };

    case 'settings':
      return { settings };

    default:
      return { budget };
  }
}

export const handler: Handler = async (event) => {
  const cors = handleCors(event);
  if (cors) return cors;

  const auth = getAuthFromEvent(event);
  if (!auth) {
    return jsonResponse(401, { error: 'Unauthorized. Please sign in.' }, event);
  }

  try {
    const workspaces = await getWorkspacesCollection();
    const doc = await workspaces.findOne({ userId: auth.userId });
    const state = doc?.state ? decryptJson<WorkspaceStateShape>(doc.state) : null;

    if (event.httpMethod === 'GET') {
      if (!state || !Array.isArray(state.budgets) || state.budgets.length === 0) {
        return jsonResponse(404, { error: 'Workspace not initialized.' }, event);
      }

      const section = event.queryStringParameters?.section || 'dashboard';
      const requestedBudgetId = event.queryStringParameters?.budgetId || state.activeBudgetId;
      const budget =
        state.budgets.find((b) => b.id === requestedBudgetId) || state.budgets[0];

      const payload = buildSectionSlice(section, budget, state.budgets, state.settings);
      return jsonResponse(
        200,
        {
          section,
          budgetId: budget.id,
          updatedAt: doc?.updatedAt || null,
          ...payload,
        },
        event
      );
    }

    if (event.httpMethod === 'PATCH') {
      if ((event.body || '').length > MAX_PAYLOAD_BYTES) {
        return jsonResponse(413, { error: 'Payload exceeds 2 MB limit.' }, event);
      }

      const body = JSON.parse(event.body || '{}') as {
        action: string;
        budgetId?: string;
        patch?: Record<string, unknown>;
        budget?: AnyBudget;
        updates?: Record<string, unknown>;
        settings?: WorkspaceStateShape['settings'];
        state?: WorkspaceStateShape;
        defaultCurrency?: string;
        budgets?: AnyBudget[];
      };

      const now = new Date().toISOString();

      if (body.action === 'replace_state' && body.state) {
        await workspaces.updateOne(
          { userId: auth.userId },
          { $set: { userId: auth.userId, state: body.state, updatedAt: now } },
          { upsert: true }
        );
        return jsonResponse(200, { ok: true, updatedAt: now }, event);
      }

      if (!state) {
        return jsonResponse(404, { error: 'Workspace not found.' }, event);
      }

      const nextState: WorkspaceStateShape = { ...state };

      switch (body.action) {
        case 'patch_budget': {
          const targetId = body.budgetId || state.activeBudgetId;
          const patch = body.patch || {};
          nextState.budgets = state.budgets.map((b) => {
            if (b.id !== targetId) return b;
            // Smart merge for paymentCycles so partial cycle slices never wipe other cycles' payments
            let mergedCycles = b.paymentCycles;
            if (Array.isArray(patch.paymentCycles)) {
              const incoming = patch.paymentCycles as Array<Record<string, unknown>>;
              const existingMap = new Map(b.paymentCycles.map((c) => [c.id, c]));
              mergedCycles = incoming.map((inc) => {
                const prev = existingMap.get(inc.id);
                if (!prev) return inc;
                // If incoming cycle has empty expensePayments because it came from a non-checklist slice, keep existing payments
                const incPayments = inc.expensePayments as unknown[] | undefined;
                const incActions = inc.actionItems as unknown[] | undefined;
                const preservePayments =
                  patch._preserveOtherCycleDetails === true &&
                  Array.isArray(incPayments) &&
                  incPayments.length === 0 &&
                  Array.isArray(prev.expensePayments) &&
                  (prev.expensePayments as unknown[]).length > 0;
                const preserveActions =
                  patch._preserveOtherCycleDetails === true &&
                  Array.isArray(incActions) &&
                  incActions.length === 0 &&
                  Array.isArray(prev.actionItems) &&
                  (prev.actionItems as unknown[]).length > 0;
                return {
                  ...prev,
                  ...inc,
                  expensePayments: preservePayments ? prev.expensePayments : inc.expensePayments,
                  actionItems: preserveActions ? prev.actionItems : inc.actionItems,
                };
              });
            }
            const cleanPatch = { ...patch };
            delete cleanPatch._preserveOtherCycleDetails;
            return {
              ...b,
              ...cleanPatch,
              paymentCycles: mergedCycles,
              updatedAt: now,
            };
          });
          break;
        }

        case 'select_budget':
          if (body.budgetId && state.budgets.some((b) => b.id === body.budgetId)) {
            nextState.activeBudgetId = body.budgetId;
          }
          break;

        case 'create_budget':
          if (body.budget) {
            nextState.budgets = [body.budget, ...state.budgets];
            nextState.activeBudgetId = body.budget.id;
          }
          break;

        case 'delete_budget':
          if (body.budgetId && state.budgets.length > 1) {
            nextState.budgets = state.budgets.filter((b) => b.id !== body.budgetId);
            if (nextState.activeBudgetId === body.budgetId) {
              nextState.activeBudgetId = nextState.budgets[0].id;
            }
          }
          break;

        case 'update_budget_meta':
          if (body.budgetId && body.updates) {
            nextState.budgets = state.budgets.map((b) =>
              b.id === body.budgetId ? { ...b, ...body.updates, updatedAt: now } : b
            );
          }
          break;

        case 'update_settings':
          if (body.updates) {
            nextState.settings = { ...state.settings, ...body.updates };
          }
          break;

        default:
          return jsonResponse(400, { error: 'Unknown action.' }, event);
      }

      await workspaces.updateOne(
        { userId: auth.userId },
        { $set: { userId: auth.userId, state: nextState, updatedAt: now } },
        { upsert: true }
      );

      return jsonResponse(200, { ok: true, updatedAt: now }, event);
    }

    return jsonResponse(405, { error: 'Method not allowed' }, event);
  } catch (err) {
    console.error('page-data error:', err);
    return jsonResponse(500, { error: 'Request failed. Please try again.' }, event);
  }
};
