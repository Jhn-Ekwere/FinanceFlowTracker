import type { BudgetPlan, FinanceStoreState } from '@/types/finance';
import { generateId, MONTH_NAMES } from '@/utils/finance';

export function createBlankBudget(
  name: string,
  year: number,
  month: number,
  currency: BudgetPlan['currency'] = 'NGN',
  note = ''
): BudgetPlan {
  const monthLabel = `${MONTH_NAMES[month - 1]} ${year}`;
  const cycleId = generateId('cyc');

  return {
    id: generateId('budget'),
    name,
    monthLabel,
    year,
    month,
    currency,
    note,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    incomeItems: [],
    essentialExpenses: [],
    savingsRule: { mode: 'percent_net', value: 10 },
    investmentsRule: { mode: 'percent_gross', value: 15 },
    freeSpendingRule: { mode: 'percent_net', value: 10 },
    emergencyFundRule: { mode: 'fixed', value: 0 },
    savingsGoals: [],
    investments: [],
    freeSpendingLogs: [],
    emergencyFundLogs: [],
    remainingAllocations: [],
    priorSavings: 0,
    priorInvestments: 0,
    priorEmergencyFund: 0,
    paymentCycles: [
      {
        id: cycleId,
        label: monthLabel,
        year,
        month,
        createdAt: new Date().toISOString(),
        expensePayments: [],
        actionItems: [],
      },
    ],
    activeCycleId: cycleId,
  };
}

export function createInitialStoreState(): FinanceStoreState {
  const now = new Date();
  const initialBudget = createBlankBudget(
    'My Monthly Budget',
    now.getFullYear(),
    now.getMonth() + 1,
    'NGN',
    ''
  );

  return {
    budgets: [initialBudget],
    activeBudgetId: initialBudget.id,
    settings: {
      userName: 'My Finance Workspace',
      defaultCurrency: 'NGN',
      emergencyFundMonths: 3,
      compactNumbers: false,
    },
  };
}
