export type NavSection =
  | 'dashboard'
  | 'budgets'
  | 'income'
  | 'expenses'
  | 'savings'
  | 'emergency-fund'
  | 'investments'
  | 'free-spending'
  | 'checklist'
  | 'reports'
  | 'settings';

export type CurrencyCode = 'NGN' | 'USD' | 'GBP' | 'EUR' | 'GHS' | 'KES' | 'ZAR' | 'CAD';

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  name: string;
  locale: string;
}

export type IncomeType = 'gross' | 'deduction' | 'allowance' | 'extra';

export interface IncomeItem {
  id: string;
  name: string;
  type: IncomeType;
  amount: number; // positive number; deductions are subtracted automatically
  note?: string;
}

export type ExpenseCategory =
  | 'Transportation'
  | 'Food & Groceries'
  | 'Utilities'
  | 'Personal Care'
  | 'Connectivity'
  | 'Housing'
  | 'Health'
  | 'Education'
  | 'Other';

export type PaymentMode = 'once' | 'bits';

export interface EssentialExpense {
  id: string;
  name: string;
  category: ExpenseCategory;
  amount: number;
  defaultDueDay: number; // 1 - 28
  paymentMode?: PaymentMode; // 'once' (default) or 'bits' (e.g. Groceries)
  note?: string;
}

export type AllocationMode = 'percent_net' | 'percent_gross' | 'percent_total' | 'fixed';

export interface AllocationRule {
  mode: AllocationMode;
  value: number; // percentage (e.g. 10) or fixed currency amount
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  monthlyContribution: number;
  deductedFromBalance?: number;
  isEmergencyFund?: boolean;
  targetDate?: string;
  note?: string;
}

export interface InvestmentHolding {
  id: string;
  name: string;
  assetClass: 'Mutual Funds' | 'Treasury Bills' | 'Stocks / ETFs' | 'Fixed Income' | 'Real Estate' | 'Crypto' | 'Other';
  monthlyAllocation: number;
  currentValue: number;
  deductedFromBalance?: number;
  expectedAnnualReturn: number; // e.g., 12 for 12%
  note?: string;
}

export interface FreeSpendingLog {
  id: string;
  title: string;
  category: 'Dining' | 'Entertainment' | 'Shopping' | 'Gifts' | 'Subscriptions' | 'Other';
  amount: number;
  date: string; // YYYY-MM-DD
  note?: string;
}

export interface EmergencyFundLog {
  id: string;
  title: string;
  type: 'deposit' | 'withdrawal';
  amount: number;
  date: string; // YYYY-MM-DD
  note?: string;
}

export interface RemainingAllocation {
  id: string;
  purpose: string;
  amount: number;
  note?: string;
}

export type PaymentStatus = 'paid' | 'partial' | 'pending' | 'overdue';

export interface ExpenseSpendEntry {
  id: string;
  title: string;
  amount: number;
  date: string; // YYYY-MM-DD
  note?: string;
}

export interface ExpensePaymentRecord {
  id: string;
  expenseId?: string; // links to EssentialExpense if created from one
  name: string;
  category: ExpenseCategory;
  amount: number;
  paymentMode?: PaymentMode;
  spendLogs?: ExpenseSpendEntry[];
  periodStart: string; // YYYY-MM-DD
  periodEnd: string;   // YYYY-MM-DD
  dueDate: string;     // YYYY-MM-DD
  paidDate: string | null; // YYYY-MM-DD or null
  status: 'paid' | 'pending'; // overdue & partial are dynamically derived
  note?: string;
}

export interface ActionChecklistItem {
  id: string;
  label: string;
  amount?: number;
  dueDate: string; // YYYY-MM-DD
  completedDate: string | null;
  completed: boolean;
}

export interface WealthTransferRecord {
  plannedAmount: number;
  actualAmount: number;
  completed: boolean;
  completedDate: string | null;
  dueDate: string;
  note?: string;
}

export interface PaymentCycle {
  id: string;
  label: string; // e.g. "December 2026"
  year: number;
  month: number; // 1 - 12
  createdAt: string;
  expensePayments: ExpensePaymentRecord[];
  actionItems: ActionChecklistItem[];
  savingsRecord?: WealthTransferRecord;
  investmentRecord?: WealthTransferRecord;
  emergencyFundRecord?: WealthTransferRecord;
}

export interface BudgetPlan {
  id: string;
  name: string;
  monthLabel: string; // e.g. "December 2026"
  year: number;
  month: number; // 1 - 12
  currency: CurrencyCode;
  note: string;
  createdAt: string;
  updatedAt: string;
  incomeItems: IncomeItem[];
  essentialExpenses: EssentialExpense[];
  savingsRule: AllocationRule;
  investmentsRule: AllocationRule;
  freeSpendingRule: AllocationRule;
  emergencyFundRule?: AllocationRule;
  savingsGoals: SavingsGoal[];
  investments: InvestmentHolding[];
  freeSpendingLogs: FreeSpendingLog[];
  emergencyFundLogs?: EmergencyFundLog[];
  remainingAllocations: RemainingAllocation[];
  priorSavings?: number;
  priorInvestments?: number;
  priorEmergencyFund?: number;
  paymentCycles: PaymentCycle[];
  activeCycleId: string;
}

export interface ReminderNote {
  id: string;
  text: string;
  done: boolean;
  createdAt: string;
  completedAt: string | null;
}

export interface UserSettings {
  userName: string;
  defaultCurrency: CurrencyCode;
  emergencyFundMonths: number; // default 3
  compactNumbers: boolean;
  emailRemindersEnabled?: boolean; // default true
  remindDaysBefore?: number; // default 1 (0 = on due date, 1 = 1 day before, etc.)
  browserNotificationsEnabled?: boolean;
  preferOfflineStt?: boolean;
  reminderNotes?: ReminderNote[];
}

export interface FinanceStoreState {
  budgets: BudgetPlan[];
  activeBudgetId: string;
  settings: UserSettings;
}

export interface BudgetSummary {
  grossSalary: number;
  statutoryDeductions: number;
  netSalary: number;
  allowancesAndExtra: number;
  totalIncome: number;
  totalEssentials: number;
  savingsAmount: number;
  investmentsAmount: number;
  freeSpendingAmount: number;
  emergencyFundMonthly: number;
  annualEmergencyFund: number;
  totalPlannedAllocations: number; // savings + investments + freeSpending + emergencyFundMonthly
  totalOutflows: number; // essentials + totalPlannedAllocations + goals/holdings deductions
  remainingBalance: number;
  monthlyWealthBuilding: number; // savings + investments
  annualSavings: number;
  annualInvestments: number;
  annualWealthBuilding: number;
  emergencyFundTarget: number;
  emergencyFundCurrent: number;
  priorEmergencyFund: number;
  emergencyFundedThisMonth: number;
  isEmergencyFundedThisMonth: boolean;
  emergencyFundedDateThisMonth: string | null;
  cyclesEmergencyFundedCount: number;
  freeSpendingUsed: number;
  freeSpendingLeft: number;
  remainingAllocatedTotal: number;
  remainingUnallocated: number;
  // Actual execution tracking (this month vs cumulative across all cycles)
  savedThisMonth: number;
  investedThisMonth: number;
  isSavedThisMonth: boolean;
  isInvestedThisMonth: boolean;
  savedDateThisMonth: string | null;
  investedDateThisMonth: string | null;
  priorSavings: number;
  priorInvestments: number;
  totalSavedSoFar: number;
  totalInvestedSoFar: number;
  totalWealthSoFar: number;
  cyclesSavedCount: number;
  cyclesInvestedCount: number;
  paidEssentialsThisMonth: number;
  savingsGoalsDeductions: number;
  investmentsHoldingsDeductions: number;
  totalActualDeductionsThisMonth: number;
  actualCashBalance: number;
}
