import { describe, expect, it } from 'vitest';
import { createBlankBudget } from '@/data/seed';
import type { BudgetPlan } from '@/types/finance';
import {
  buildPaymentCycleFromBudget,
  calculateBudgetSummary,
  convertBudgetCurrency,
  formatCurrency,
  formatPeriodRange,
  getEffectivePaymentStatus,
} from '@/utils/finance';

function buildDecember2026TestBudget(): BudgetPlan {
  const b = createBlankBudget('December 2026 Plan', 2026, 12, 'NGN');
  b.incomeItems = [
    { id: 'i1', name: 'Gross salary', type: 'gross', amount: 180000 },
    { id: 'i2', name: 'Statutory deductions', type: 'deduction', amount: 27442 },
    { id: 'i3', name: 'Transportation allowance', type: 'allowance', amount: 35000 },
  ];
  b.essentialExpenses = [
    { id: 'e1', name: 'Transportation', category: 'Transportation', amount: 40000, defaultDueDay: 1 },
    { id: 'e2', name: 'Water', category: 'Utilities', amount: 5500, defaultDueDay: 5 },
    { id: 'e3', name: 'Haircut', category: 'Personal Care', amount: 3000, defaultDueDay: 12 },
    { id: 'e4', name: 'Cooking gas', category: 'Utilities', amount: 5500, defaultDueDay: 7 },
    { id: 'e5', name: 'Groceries', category: 'Food & Groceries', amount: 25700, defaultDueDay: 3 },
    { id: 'e6', name: 'Bathing soap', category: 'Personal Care', amount: 3000, defaultDueDay: 6 },
    { id: 'e7', name: 'Washing soap', category: 'Personal Care', amount: 1000, defaultDueDay: 6 },
    { id: 'e8', name: 'Mobile data', category: 'Connectivity', amount: 9000, defaultDueDay: 10 },
  ];
  b.savingsRule = { mode: 'percent_net', value: 10 };
  b.investmentsRule = { mode: 'percent_gross', value: 15 };
  b.freeSpendingRule = { mode: 'percent_net', value: 10 };
  return b;
}

describe('calculateBudgetSummary', () => {
  it('matches the exact December 2026 Personal Monthly Finance Plan figures', () => {
    const budget = buildDecember2026TestBudget();
    const summary = calculateBudgetSummary(budget, 3);

    expect(summary.grossSalary).toBe(180000);
    expect(summary.statutoryDeductions).toBe(27442);
    expect(summary.netSalary).toBe(152558);
    expect(summary.allowancesAndExtra).toBe(35000);
    expect(summary.totalIncome).toBe(187558);

    expect(summary.totalEssentials).toBe(92700);
    expect(summary.savingsAmount).toBe(15256);
    expect(summary.investmentsAmount).toBe(27000);
    expect(summary.freeSpendingAmount).toBe(15256);
    expect(summary.totalPlannedAllocations).toBe(57512);
    expect(summary.remainingBalance).toBe(37346);

    expect(summary.monthlyWealthBuilding).toBe(42256);
    expect(summary.annualSavings).toBe(183072);
    expect(summary.annualInvestments).toBe(324000);
    expect(summary.annualWealthBuilding).toBe(507072);
  });

  it('deducts paid essentials, saved, invested, free spending, savings goals, and investments from actualCashBalance', () => {
    const budget = buildDecember2026TestBudget();
    const initialSummary = calculateBudgetSummary(budget, 3);
    const decCycle = buildPaymentCycleFromBudget(budget, initialSummary, 2026, 12);

    // Mark Transportation (40,000) as paid
    decCycle.expensePayments[0].status = 'paid';
    decCycle.expensePayments[0].paidDate = '2026-12-02';

    // Mark monthly savings & investments as completed
    decCycle.savingsRecord = {
      plannedAmount: 15256,
      actualAmount: 15256,
      completed: true,
      completedDate: '2026-12-03',
      dueDate: '2026-12-03',
    };
    decCycle.investmentRecord = {
      plannedAmount: 27000,
      actualAmount: 27000,
      completed: true,
      completedDate: '2026-12-03',
      dueDate: '2026-12-03',
    };

    budget.paymentCycles = [decCycle];
    budget.activeCycleId = decCycle.id;

    // Add free spending (5,000), a new savings goal (10,000), and a new investment holding (8,000)
    budget.freeSpendingLogs = [
      { id: 'f1', title: 'Lunch', category: 'Dining', amount: 5000, date: '2026-12-05' },
    ];
    budget.savingsGoals = [
      {
        id: 'g1',
        name: 'Emergency Fund',
        targetAmount: 278100,
        currentAmount: 10000,
        monthlyContribution: 10000,
        deductedFromBalance: 10000,
        isEmergencyFund: true,
      },
    ];
    budget.investments = [
      {
        id: 'inv1',
        name: 'Money Market Fund',
        assetClass: 'Mutual Funds',
        monthlyAllocation: 8000,
        currentValue: 8000,
        deductedFromBalance: 8000,
        expectedAnnualReturn: 15,
      },
    ];

    const s = calculateBudgetSummary(budget, 3);
    const expectedDeductions = 40000 + 15256 + 27000 + 5000 + 10000 + 8000;

    expect(s.paidEssentialsThisMonth).toBe(40000);
    expect(s.savedThisMonth).toBe(15256);
    expect(s.investedThisMonth).toBe(27000);
    expect(s.freeSpendingUsed).toBe(5000);
    expect(s.savingsGoalsDeductions).toBe(10000);
    expect(s.investmentsHoldingsDeductions).toBe(8000);
    expect(s.totalActualDeductionsThisMonth).toBe(expectedDeductions);
    expect(s.actualCashBalance).toBe(187558 - expectedDeductions);
  });

  it('accumulates priorSavings & priorInvestments with completed monthly cycles', () => {
    const budget = buildDecember2026TestBudget();
    budget.priorSavings = 100000;
    budget.priorInvestments = 250000;

    const base = calculateBudgetSummary(budget, 3);
    const dec = buildPaymentCycleFromBudget(budget, base, 2026, 12);
    const jan = buildPaymentCycleFromBudget(budget, base, 2027, 1);

    dec.savingsRecord!.completed = true;
    dec.investmentRecord!.completed = true;
    jan.savingsRecord!.completed = true;

    budget.paymentCycles = [jan, dec];
    budget.activeCycleId = jan.id;

    const s = calculateBudgetSummary(budget, 3);
    expect(s.cyclesSavedCount).toBe(2);
    expect(s.cyclesInvestedCount).toBe(1);
    expect(s.totalSavedSoFar).toBe(100000 + 15256 * 2);
    expect(s.totalInvestedSoFar).toBe(250000 + 27000);

    // Adding a new non-emergency savings goal and a new investment immediately reflects in Total Saved / Invested So Far
    budget.savingsGoals.push({
      id: 'g_laptop',
      name: 'New Laptop',
      targetAmount: 500000,
      currentAmount: 0,
      monthlyContribution: 25000,
      deductedFromBalance: 25000,
    });
    budget.investments.push({
      id: 'inv_tbill',
      name: 'Treasury Bills',
      assetClass: 'Treasury Bills',
      monthlyAllocation: 30000,
      currentValue: 0,
      deductedFromBalance: 30000,
      expectedAnnualReturn: 18,
    });

    const updated = calculateBudgetSummary(budget, 3);
    expect(updated.totalSavedSoFar).toBe(100000 + 15256 * 2 + 25000);
    expect(updated.totalInvestedSoFar).toBe(250000 + 27000 + 30000);
  });

  it('tracks dedicated Emergency Fund allocation, monthly funding, deposits, withdrawals, and balance deductions', () => {
    const budget = buildDecember2026TestBudget();
    budget.emergencyFundRule = { mode: 'fixed', value: 20000 };
    budget.priorEmergencyFund = 50000;

    const base = calculateBudgetSummary(budget, 3);
    expect(base.emergencyFundMonthly).toBe(20000);
    expect(base.annualEmergencyFund).toBe(240000);
    // Remaining planned balance decreases by the 20,000 emergency fund allocation
    expect(base.remainingBalance).toBe(37346 - 20000);

    const dec = buildPaymentCycleFromBudget(budget, base, 2026, 12);
    dec.emergencyFundRecord!.completed = true;
    budget.paymentCycles = [dec];
    budget.activeCycleId = dec.id;

    budget.emergencyFundLogs = [
      { id: 'ef1', title: 'Extra top-up', type: 'deposit', amount: 10000, date: '2026-12-10' },
      { id: 'ef2', title: 'Car repair', type: 'withdrawal', amount: 5000, date: '2026-12-15' },
    ];

    const s = calculateBudgetSummary(budget, 3);
    expect(s.emergencyFundedThisMonth).toBe(30000); // 20,000 monthly + 10,000 deposit
    expect(s.emergencyFundCurrent).toBe(50000 + 20000 + 10000 - 5000); // 75,000
    expect(s.actualCashBalance).toBe(187558 - 30000);
  });
});

describe('payment status & date formatting', () => {
  it('marks unpaid past-due items as overdue and paid items as paid', () => {
    const unpaidPast = {
      id: 'p1',
      name: 'Water',
      category: 'Utilities' as const,
      amount: 5500,
      periodStart: '2026-12-01',
      periodEnd: '2026-12-31',
      dueDate: '2026-12-05',
      paidDate: null,
      status: 'pending' as const,
    };

    expect(getEffectivePaymentStatus(unpaidPast, '2026-12-10')).toBe('overdue');
    expect(getEffectivePaymentStatus(unpaidPast, '2026-12-03')).toBe('pending');
    expect(
      getEffectivePaymentStatus({ ...unpaidPast, status: 'paid', paidDate: '2026-12-06' }, '2026-12-10')
    ).toBe('paid');
  });

  it('formats same-month and cross-month coverage periods cleanly', () => {
    expect(formatPeriodRange('2026-12-01', '2026-12-31')).toBe('Dec 1–31');
    expect(formatPeriodRange('2026-12-10', '2027-01-09')).toBe('Dec 10 – Jan 9');
  });

  it('tracks paid-in-bits expenses with spending logs, partial status, and live balance deductions', () => {
    const budget = buildDecember2026TestBudget();
    budget.essentialExpenses[4].paymentMode = 'bits'; // Groceries ₦25,700
    const base = calculateBudgetSummary(budget, 3);
    const dec = buildPaymentCycleFromBudget(budget, base, 2026, 12);

    const groceries = dec.expensePayments.find((p) => p.name === 'Groceries')!;
    expect(groceries.paymentMode).toBe('bits');
    expect(getEffectivePaymentStatus(groceries, '2026-12-02')).toBe('pending');

    // Log first grocery trip (₦10,000) -> partial status & deducted from balance
    groceries.spendLogs = [
      { id: 's1', title: 'Rice & oil', amount: 10000, date: '2026-12-03' },
    ];
    budget.paymentCycles = [dec];
    budget.activeCycleId = dec.id;

    expect(getEffectivePaymentStatus(groceries, '2026-12-04')).toBe('partial');
    const partialSummary = calculateBudgetSummary(budget, 3);
    expect(partialSummary.paidEssentialsThisMonth).toBe(10000);
    expect(partialSummary.actualCashBalance).toBe(187558 - 10000);

    // Log remaining ₦15,700 -> automatically becomes 'paid'
    groceries.spendLogs.push({
      id: 's2',
      title: 'Market restock',
      amount: 15700,
      date: '2026-12-12',
    });
    expect(getEffectivePaymentStatus(groceries, '2026-12-12')).toBe('paid');
    const fullSummary = calculateBudgetSummary(budget, 3);
    expect(fullSummary.paidEssentialsThisMonth).toBe(25700);
  });
});

describe('convertBudgetCurrency & formatCurrency', () => {
  it('converts all monetary values while preserving percentage rules', () => {
    const budget = buildDecember2026TestBudget();
    budget.priorSavings = 150000;
    const rate = 0.001; // 1000 NGN = 1 USD for clean math

    const converted = convertBudgetCurrency(budget, 'USD', rate);

    expect(converted.currency).toBe('USD');
    expect(converted.incomeItems[0].amount).toBe(180);
    expect(converted.essentialExpenses[0].amount).toBe(40);
    expect(converted.priorSavings).toBe(150);
    // Percentage rules remain percentages!
    expect(converted.savingsRule).toEqual({ mode: 'percent_net', value: 10 });
    expect(converted.investmentsRule).toEqual({ mode: 'percent_gross', value: 15 });
  });

  it('formats NGN without decimals and USD with decimals when fractional', () => {
    expect(formatCurrency(187558, 'NGN')).toBe('₦187,558');
    expect(formatCurrency(118.45, 'USD')).toBe('$118.45');
  });
});
