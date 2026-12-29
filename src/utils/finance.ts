import type {
  AllocationRule,
  BudgetPlan,
  BudgetSummary,
  CurrencyCode,
  CurrencyConfig,
  EssentialExpense,
  ExpensePaymentRecord,
  PaymentCycle,
  PaymentStatus,
} from '../types/finance';

export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  NGN: { code: 'NGN', symbol: '₦', name: 'Nigerian Naira', locale: 'en-NG' },
  USD: { code: 'USD', symbol: '$', name: 'US Dollar', locale: 'en-US' },
  GBP: { code: 'GBP', symbol: '£', name: 'British Pound', locale: 'en-GB' },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro', locale: 'de-DE' },
  GHS: { code: 'GHS', symbol: '₵', name: 'Ghanaian Cedi', locale: 'en-GH' },
  KES: { code: 'KES', symbol: 'KSh ', name: 'Kenyan Shilling', locale: 'en-KE' },
  ZAR: { code: 'ZAR', symbol: 'R', name: 'South African Rand', locale: 'en-ZA' },
  CAD: { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', locale: 'en-CA' },
};

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function formatCurrency(amount: number, currency: CurrencyCode = 'NGN', compact = false): string {
  const cfg = CURRENCIES[currency] || CURRENCIES.NGN;
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';

  if (compact && abs >= 1_000_000) {
    return `${sign}${cfg.symbol}${(abs / 1_000_000).toFixed(2)}M`;
  }
  if (compact && abs >= 10_000) {
    return `${sign}${cfg.symbol}${(abs / 1_000).toFixed(1)}k`;
  }

  const hasDecimals = Math.abs(abs - Math.round(abs)) > 0.004 && abs < 10000;
  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: hasDecimals ? 2 : 0,
    minimumFractionDigits: hasDecimals ? 2 : 0,
  }).format(hasDecimals ? abs : Math.round(abs));

  return `${sign}${cfg.symbol}${formatted}`;
}

export function calculateRuleAmount(
  rule: AllocationRule,
  grossSalary: number,
  netSalary: number,
  totalIncome: number
): number {
  switch (rule.mode) {
    case 'percent_net':
      return Math.round((netSalary * rule.value) / 100);
    case 'percent_gross':
      return Math.round((grossSalary * rule.value) / 100);
    case 'percent_total':
      return Math.round((totalIncome * rule.value) / 100);
    case 'fixed':
    default:
      return Math.round(rule.value);
  }
}

export function describeRule(rule: AllocationRule, currency: CurrencyCode): string {
  switch (rule.mode) {
    case 'percent_net':
      return `${rule.value}% of net salary`;
    case 'percent_gross':
      return `${rule.value}% of gross salary`;
    case 'percent_total':
      return `${rule.value}% of total income`;
    case 'fixed':
      return `Fixed ${formatCurrency(rule.value, currency)}`;
  }
}

export function calculateBudgetSummary(budget: BudgetPlan, emergencyFundMonths = 3): BudgetSummary {
  const grossSalary = budget.incomeItems
    .filter((i) => i.type === 'gross')
    .reduce((sum, i) => sum + i.amount, 0);

  const statutoryDeductions = budget.incomeItems
    .filter((i) => i.type === 'deduction')
    .reduce((sum, i) => sum + i.amount, 0);

  const netSalary = Math.max(0, grossSalary - statutoryDeductions);

  const allowancesAndExtra = budget.incomeItems
    .filter((i) => i.type === 'allowance' || i.type === 'extra')
    .reduce((sum, i) => sum + i.amount, 0);

  const totalIncome = netSalary + allowancesAndExtra;

  const totalEssentials = budget.essentialExpenses.reduce((sum, e) => sum + e.amount, 0);

  const savingsAmount = calculateRuleAmount(budget.savingsRule, grossSalary, netSalary, totalIncome);
  const investmentsAmount = calculateRuleAmount(budget.investmentsRule, grossSalary, netSalary, totalIncome);
  const freeSpendingAmount = calculateRuleAmount(budget.freeSpendingRule, grossSalary, netSalary, totalIncome);
  const emergencyFundMonthly = budget.emergencyFundRule
    ? calculateRuleAmount(budget.emergencyFundRule, grossSalary, netSalary, totalIncome)
    : 0;

  const savingsGoalsDeductions = budget.savingsGoals.reduce(
    (sum, g) => sum + Math.max(0, g.deductedFromBalance ?? g.monthlyContribution ?? 0),
    0
  );

  const investmentsHoldingsDeductions = budget.investments.reduce(
    (sum, inv) => sum + Math.max(0, inv.deductedFromBalance ?? inv.monthlyAllocation ?? 0),
    0
  );

  const totalPlannedAllocations =
    savingsAmount + investmentsAmount + freeSpendingAmount + emergencyFundMonthly;
  const totalOutflows =
    totalEssentials +
    totalPlannedAllocations +
    savingsGoalsDeductions +
    investmentsHoldingsDeductions;
  const remainingBalance = totalIncome - totalOutflows;

  const monthlyWealthBuilding = savingsAmount + investmentsAmount;
  const annualSavings = savingsAmount * 12;
  const annualInvestments = investmentsAmount * 12;
  const annualEmergencyFund = emergencyFundMonthly * 12;
  const annualWealthBuilding = monthlyWealthBuilding * 12;

  const emergencyGoal = budget.savingsGoals.find((g) => g.isEmergencyFund);
  const emergencyFundTarget = emergencyGoal?.targetAmount || totalEssentials * emergencyFundMonths;

  const freeSpendingUsed = budget.freeSpendingLogs.reduce((sum, l) => sum + l.amount, 0);
  const freeSpendingLeft = freeSpendingAmount - freeSpendingUsed;

  const remainingAllocatedTotal = budget.remainingAllocations.reduce((sum, r) => sum + r.amount, 0);
  const remainingUnallocated = remainingBalance - remainingAllocatedTotal;

  const activeCycle =
    budget.paymentCycles.find((c) => c.id === budget.activeCycleId) || budget.paymentCycles[0];

  const activeSavingsRec = activeCycle?.savingsRecord;
  const activeInvestRec = activeCycle?.investmentRecord;
  const activeEmergencyRec = activeCycle?.emergencyFundRecord;

  const isSavedThisMonth = Boolean(activeSavingsRec?.completed);
  const isInvestedThisMonth = Boolean(activeInvestRec?.completed);
  const isEmergencyFundedThisMonth = Boolean(activeEmergencyRec?.completed);
  const savedThisMonth = isSavedThisMonth
    ? activeSavingsRec?.actualAmount ?? savingsAmount
    : 0;
  const investedThisMonth = isInvestedThisMonth
    ? activeInvestRec?.actualAmount ?? investmentsAmount
    : 0;

  const emergencyLogs = budget.emergencyFundLogs || [];
  const emergencyDepositsThisBudget = emergencyLogs
    .filter((l) => l.type === 'deposit')
    .reduce((sum, l) => sum + l.amount, 0);
  const emergencyWithdrawalsThisBudget = emergencyLogs
    .filter((l) => l.type === 'withdrawal')
    .reduce((sum, l) => sum + l.amount, 0);

  const emergencyCycleThisMonth = isEmergencyFundedThisMonth
    ? activeEmergencyRec?.actualAmount ?? emergencyFundMonthly
    : 0;
  const emergencyFundedThisMonth = emergencyCycleThisMonth + emergencyDepositsThisBudget;

  const priorSavings = Math.max(0, budget.priorSavings || 0);
  const priorInvestments = Math.max(0, budget.priorInvestments || 0);
  const priorEmergencyFund = Math.max(0, budget.priorEmergencyFund || 0);

  let cyclesSavedAmount = 0;
  let cyclesInvestedAmount = 0;
  let cyclesEmergencyAmount = 0;
  let cyclesSavedCount = 0;
  let cyclesInvestedCount = 0;
  let cyclesEmergencyFundedCount = 0;

  for (const cyc of budget.paymentCycles) {
    if (cyc.savingsRecord?.completed) {
      cyclesSavedAmount += cyc.savingsRecord.actualAmount;
      cyclesSavedCount += 1;
    }
    if (cyc.investmentRecord?.completed) {
      cyclesInvestedAmount += cyc.investmentRecord.actualAmount;
      cyclesInvestedCount += 1;
    }
    if (cyc.emergencyFundRecord?.completed) {
      cyclesEmergencyAmount += cyc.emergencyFundRecord.actualAmount;
      cyclesEmergencyFundedCount += 1;
    }
  }

  const savingsGoalsSavedTotal = budget.savingsGoals
    .filter((g) => !g.isEmergencyFund)
    .reduce(
      (sum, g) =>
        sum + Math.max(g.currentAmount || 0, g.deductedFromBalance ?? g.monthlyContribution ?? 0),
      0
    );

  const investmentsHoldingsTotal = budget.investments.reduce(
    (sum, inv) =>
      sum + Math.max(inv.currentValue || 0, inv.deductedFromBalance ?? inv.monthlyAllocation ?? 0),
    0
  );

  const totalSavedSoFar = priorSavings + cyclesSavedAmount + savingsGoalsSavedTotal;
  const totalInvestedSoFar = priorInvestments + cyclesInvestedAmount + investmentsHoldingsTotal;
  const emergencyFundCurrent = Math.max(
    0,
    priorEmergencyFund +
      cyclesEmergencyAmount +
      emergencyDepositsThisBudget -
      emergencyWithdrawalsThisBudget +
      (emergencyGoal?.currentAmount || 0)
  );

  const paidEssentialsThisMonth = (activeCycle?.expensePayments || []).reduce(
    (sum, p) => sum + getPaymentSpentAmount(p),
    0
  );

  const totalActualDeductionsThisMonth =
    paidEssentialsThisMonth +
    savedThisMonth +
    investedThisMonth +
    freeSpendingUsed +
    emergencyFundedThisMonth +
    savingsGoalsDeductions +
    investmentsHoldingsDeductions;

  const actualCashBalance = totalIncome - totalActualDeductionsThisMonth;

  return {
    grossSalary,
    statutoryDeductions,
    netSalary,
    allowancesAndExtra,
    totalIncome,
    totalEssentials,
    savingsAmount,
    investmentsAmount,
    freeSpendingAmount,
    emergencyFundMonthly,
    annualEmergencyFund,
    totalPlannedAllocations,
    totalOutflows,
    remainingBalance,
    monthlyWealthBuilding,
    annualSavings,
    annualInvestments,
    annualWealthBuilding,
    emergencyFundTarget,
    emergencyFundCurrent,
    priorEmergencyFund,
    emergencyFundedThisMonth,
    isEmergencyFundedThisMonth,
    emergencyFundedDateThisMonth: activeEmergencyRec?.completedDate || null,
    cyclesEmergencyFundedCount,
    freeSpendingUsed,
    freeSpendingLeft,
    remainingAllocatedTotal,
    remainingUnallocated,
    savedThisMonth,
    investedThisMonth,
    isSavedThisMonth,
    isInvestedThisMonth,
    savedDateThisMonth: activeSavingsRec?.completedDate || null,
    investedDateThisMonth: activeInvestRec?.completedDate || null,
    priorSavings,
    priorInvestments,
    totalSavedSoFar,
    totalInvestedSoFar,
    totalWealthSoFar: totalSavedSoFar + totalInvestedSoFar,
    cyclesSavedCount,
    cyclesInvestedCount,
    paidEssentialsThisMonth,
    savingsGoalsDeductions,
    investmentsHoldingsDeductions,
    totalActualDeductionsThisMonth,
    actualCashBalance,
  };
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function toISODate(year: number, month: number, day: number): string {
  const maxDay = getDaysInMonth(year, month);
  const clamped = Math.min(Math.max(1, day), maxDay);
  return `${year}-${pad2(month)}-${pad2(clamped)}`;
}

export function getTodayISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const monthIdx = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  if (monthIdx < 0 || monthIdx > 11 || isNaN(day)) return iso;
  return `${MONTH_SHORT[monthIdx]} ${day}`;
}

export function formatPeriodRange(startIso: string, endIso: string): string {
  if (!startIso || !endIso) return '—';
  const s = startIso.split('-');
  const e = endIso.split('-');
  if (s.length !== 3 || e.length !== 3) return `${startIso} – ${endIso}`;
  const sM = parseInt(s[1], 10) - 1;
  const sD = parseInt(s[2], 10);
  const eM = parseInt(e[1], 10) - 1;
  const eD = parseInt(e[2], 10);

  if (s[0] === e[0] && sM === eM) {
    return `${MONTH_SHORT[sM]} ${sD}–${eD}`;
  }
  return `${MONTH_SHORT[sM]} ${sD} – ${MONTH_SHORT[eM]} ${eD}`;
}

export function getPaymentSpentAmount(record: ExpensePaymentRecord): number {
  if (record.paymentMode === 'bits') {
    const logs = record.spendLogs || [];
    if (logs.length > 0) {
      return logs.reduce((sum, entry) => sum + Math.max(0, entry.amount), 0);
    }
    return record.status === 'paid' ? record.amount : 0;
  }
  return record.status === 'paid' ? record.amount : 0;
}

export function getEffectivePaymentStatus(
  record: ExpensePaymentRecord,
  referenceDate = getTodayISO()
): PaymentStatus {
  if (record.paymentMode === 'bits') {
    const spent = getPaymentSpentAmount(record);
    if (record.status === 'paid' || (record.amount > 0 && spent >= record.amount)) {
      return 'paid';
    }
    if (spent > 0) return 'partial';
    if (record.dueDate && record.dueDate < referenceDate) return 'overdue';
    return 'pending';
  }
  if (record.status === 'paid') return 'paid';
  if (record.dueDate && record.dueDate < referenceDate) return 'overdue';
  return 'pending';
}

export function buildPaymentCycleFromBudget(
  budget: Pick<BudgetPlan, 'essentialExpenses' | 'currency'>,
  summary: BudgetSummary,
  year: number,
  month: number
): PaymentCycle {
  const label = `${MONTH_NAMES[month - 1]} ${year}`;
  const lastDay = getDaysInMonth(year, month);
  const periodStart = toISODate(year, month, 1);
  const periodEnd = toISODate(year, month, lastDay);

  const expensePayments: ExpensePaymentRecord[] = budget.essentialExpenses.map((exp: EssentialExpense) => ({
    id: generateId('pay'),
    expenseId: exp.id,
    name: exp.name,
    category: exp.category,
    amount: exp.amount,
    paymentMode: exp.paymentMode || 'once',
    spendLogs: [],
    periodStart,
    periodEnd,
    dueDate: toISODate(year, month, exp.defaultDueDay || 5),
    paidDate: null,
    status: 'pending',
    note: exp.note || '',
  }));

  const actionItems = [
    {
      id: generateId('act'),
      label: `Receive ${formatCurrency(summary.totalIncome, budget.currency)} total monthly income`,
      amount: summary.totalIncome,
      dueDate: toISODate(year, month, 1),
      completedDate: null,
      completed: false,
    },
    {
      id: generateId('act'),
      label: `Set aside ${formatCurrency(summary.totalEssentials, budget.currency)} for essential expenses`,
      amount: summary.totalEssentials,
      dueDate: toISODate(year, month, 2),
      completedDate: null,
      completed: false,
    },
    {
      id: generateId('act'),
      label: `Transfer ${formatCurrency(summary.savingsAmount, budget.currency)} to savings`,
      amount: summary.savingsAmount,
      dueDate: toISODate(year, month, 3),
      completedDate: null,
      completed: false,
    },
    {
      id: generateId('act'),
      label: `Allocate ${formatCurrency(summary.investmentsAmount, budget.currency)} to investments`,
      amount: summary.investmentsAmount,
      dueDate: toISODate(year, month, 3),
      completedDate: null,
      completed: false,
    },
    {
      id: generateId('act'),
      label: `Keep ${formatCurrency(summary.freeSpendingAmount, budget.currency)} for personal spending`,
      amount: summary.freeSpendingAmount,
      dueDate: toISODate(year, month, 4),
      completedDate: null,
      completed: false,
    },
    {
      id: generateId('act'),
      label: `Allocate remaining ${formatCurrency(Math.max(0, summary.remainingBalance), budget.currency)} according to goals`,
      amount: Math.max(0, summary.remainingBalance),
      dueDate: toISODate(year, month, 5),
      completedDate: null,
      completed: false,
    },
  ];

  return {
    id: generateId('cyc'),
    label,
    year,
    month,
    createdAt: new Date().toISOString(),
    expensePayments,
    actionItems,
    savingsRecord: {
      plannedAmount: summary.savingsAmount,
      actualAmount: summary.savingsAmount,
      completed: false,
      completedDate: null,
      dueDate: toISODate(year, month, 3),
    },
    investmentRecord: {
      plannedAmount: summary.investmentsAmount,
      actualAmount: summary.investmentsAmount,
      completed: false,
      completedDate: null,
      dueDate: toISODate(year, month, 3),
    },
    emergencyFundRecord: {
      plannedAmount: summary.emergencyFundMonthly,
      actualAmount: summary.emergencyFundMonthly,
      completed: false,
      completedDate: null,
      dueDate: toISODate(year, month, 3),
    },
  };
}

function roundConverted(amount: number, rate: number, targetCurrency: CurrencyCode): number {
  const raw = amount * rate;
  // Whole-number rounding for high-nominal currencies, 2-decimal precision for USD/EUR/GBP/CAD etc.
  if (targetCurrency === 'NGN' || targetCurrency === 'KES') {
    return Math.round(raw);
  }
  return Math.round(raw * 100) / 100;
}

export function convertBudgetCurrency(
  budget: BudgetPlan,
  targetCurrency: CurrencyCode,
  rate: number
): BudgetPlan {
  if (budget.currency === targetCurrency || rate === 1) {
    return { ...budget, currency: targetCurrency };
  }

  const conv = (n: number) => roundConverted(n, rate, targetCurrency);

  return {
    ...budget,
    currency: targetCurrency,
    updatedAt: new Date().toISOString(),
    incomeItems: budget.incomeItems.map((i) => ({ ...i, amount: conv(i.amount) })),
    essentialExpenses: budget.essentialExpenses.map((e) => ({ ...e, amount: conv(e.amount) })),
    savingsRule:
      budget.savingsRule.mode === 'fixed'
        ? { ...budget.savingsRule, value: conv(budget.savingsRule.value) }
        : budget.savingsRule,
    investmentsRule:
      budget.investmentsRule.mode === 'fixed'
        ? { ...budget.investmentsRule, value: conv(budget.investmentsRule.value) }
        : budget.investmentsRule,
    freeSpendingRule:
      budget.freeSpendingRule.mode === 'fixed'
        ? { ...budget.freeSpendingRule, value: conv(budget.freeSpendingRule.value) }
        : budget.freeSpendingRule,
    emergencyFundRule: budget.emergencyFundRule
      ? budget.emergencyFundRule.mode === 'fixed'
        ? { ...budget.emergencyFundRule, value: conv(budget.emergencyFundRule.value) }
        : budget.emergencyFundRule
      : undefined,
    savingsGoals: budget.savingsGoals.map((g) => ({
      ...g,
      targetAmount: conv(g.targetAmount),
      currentAmount: conv(g.currentAmount),
      monthlyContribution: conv(g.monthlyContribution),
      deductedFromBalance:
        typeof g.deductedFromBalance === 'number' ? conv(g.deductedFromBalance) : undefined,
    })),
    investments: budget.investments.map((inv) => ({
      ...inv,
      monthlyAllocation: conv(inv.monthlyAllocation),
      currentValue: conv(inv.currentValue),
      deductedFromBalance:
        typeof inv.deductedFromBalance === 'number' ? conv(inv.deductedFromBalance) : undefined,
    })),
    freeSpendingLogs: budget.freeSpendingLogs.map((l) => ({ ...l, amount: conv(l.amount) })),
    emergencyFundLogs: (budget.emergencyFundLogs || []).map((l) => ({
      ...l,
      amount: conv(l.amount),
    })),
    remainingAllocations: budget.remainingAllocations.map((r) => ({
      ...r,
      amount: conv(r.amount),
    })),
    priorSavings: budget.priorSavings ? conv(budget.priorSavings) : 0,
    priorInvestments: budget.priorInvestments ? conv(budget.priorInvestments) : 0,
    priorEmergencyFund: budget.priorEmergencyFund ? conv(budget.priorEmergencyFund) : 0,
    paymentCycles: budget.paymentCycles.map((cyc) => ({
      ...cyc,
      expensePayments: cyc.expensePayments.map((p) => ({
        ...p,
        amount: conv(p.amount),
        spendLogs: (p.spendLogs || []).map((entry) => ({
          ...entry,
          amount: conv(entry.amount),
        })),
      })),
      actionItems: cyc.actionItems.map((a) => ({
        ...a,
        amount: typeof a.amount === 'number' ? conv(a.amount) : a.amount,
      })),
      savingsRecord: cyc.savingsRecord
        ? {
            ...cyc.savingsRecord,
            plannedAmount: conv(cyc.savingsRecord.plannedAmount),
            actualAmount: conv(cyc.savingsRecord.actualAmount),
          }
        : undefined,
      investmentRecord: cyc.investmentRecord
        ? {
            ...cyc.investmentRecord,
            plannedAmount: conv(cyc.investmentRecord.plannedAmount),
            actualAmount: conv(cyc.investmentRecord.actualAmount),
          }
        : undefined,
      emergencyFundRecord: cyc.emergencyFundRecord
        ? {
            ...cyc.emergencyFundRecord,
            plannedAmount: conv(cyc.emergencyFundRecord.plannedAmount),
            actualAmount: conv(cyc.emergencyFundRecord.actualAmount),
          }
        : undefined,
    })),
  };
}
