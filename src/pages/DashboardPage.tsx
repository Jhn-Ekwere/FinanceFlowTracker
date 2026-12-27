import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  PiggyBank,
  Receipt,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { WealthTrackerCards } from '@/components/finance/WealthTrackerCards';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { SectionHeader, StatCard } from '@/components/ui/Primitives';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { BudgetPlan, BudgetSummary, NavSection } from '@/types/finance';
import {
  describeRule,
  formatCurrency,
  formatPeriodRange,
  formatShortDate,
  getEffectivePaymentStatus,
} from '@/utils/finance';

interface DashboardPageProps {
  budget: BudgetPlan;
  summary: BudgetSummary;
  compactNumbers: boolean;
  emergencyFundMonths: number;
  onUpdate: (updater: (b: BudgetPlan) => BudgetPlan, msg?: string) => void;
  onNavigate: (section: NavSection) => void;
}

const CHART_COLORS = ['#0f766e', '#10b981', '#0ea5e9', '#6366f1', '#f59e0b', '#64748b'];

export function DashboardPage({
  budget,
  summary,
  compactNumbers,
  emergencyFundMonths,
  onUpdate,
  onNavigate,
}: DashboardPageProps) {
  const fmt = (n: number) => formatCurrency(n, budget.currency, compactNumbers);
  const fmtFull = (n: number) => formatCurrency(n, budget.currency, false);

  const activeCycle =
    budget.paymentCycles.find((c) => c.id === budget.activeCycleId) || budget.paymentCycles[0];

  const payments = activeCycle?.expensePayments || [];
  const paidCount = payments.filter((p) => p.status === 'paid').length;
  const overduePayments = payments.filter((p) => getEffectivePaymentStatus(p) === 'overdue');
  const pendingPayments = payments.filter((p) => getEffectivePaymentStatus(p) === 'pending');

  const emergencyChartValue = Math.max(
    0,
    summary.emergencyFundMonthly > 0
      ? summary.emergencyFundMonthly
      : summary.emergencyFundedThisMonth
  );

  const allAllocationItems = [
    { name: 'Essential Expenses', value: Math.max(0, summary.totalEssentials), color: CHART_COLORS[0] },
    { name: 'Savings', value: Math.max(0, summary.savingsAmount), color: CHART_COLORS[1] },
    { name: 'Emergency Fund', value: emergencyChartValue, color: CHART_COLORS[2] },
    { name: 'Investments', value: Math.max(0, summary.investmentsAmount), color: CHART_COLORS[3] },
    { name: 'Free Money', value: Math.max(0, summary.freeSpendingAmount), color: CHART_COLORS[4] },
    { name: 'Remaining Balance', value: Math.max(0, summary.remainingBalance), color: CHART_COLORS[5] },
  ];

  const allocationData = allAllocationItems.filter((d) => d.value > 0);

  const emergencyPct =
    summary.emergencyFundTarget > 0
      ? Math.min(100, Math.round((summary.emergencyFundCurrent / summary.emergencyFundTarget) * 100))
      : 0;

  return (
    <div className="space-y-6">
      <SectionHeader
        title={budget.name}
        subtitle={`${budget.monthLabel} · ${budget.note || 'Personal monthly finance overview'}`}
        action={
          <>
            <Button variant="outline" onClick={() => onNavigate('checklist')}>
              <CalendarClock className="h-4 w-4 text-primary" />
              Payment Checklist
            </Button>
            <Button onClick={() => onNavigate('reports')}>
              View Full Report
              <ArrowRight className="h-4 w-4" />
            </Button>
          </>
        }
      />

      {/* Primary KPI Row */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Total Monthly Income"
          value={fmt(summary.totalIncome)}
          subtext={`Net ${fmtFull(summary.netSalary)} + ${fmtFull(summary.allowancesAndExtra)} allowances`}
          icon={<Wallet className="h-5 w-5" />}
          tone="emerald"
        />
        <StatCard
          label="Essential Expenses"
          value={fmt(summary.totalEssentials)}
          subtext={`${budget.essentialExpenses.length} items · ${
            summary.totalIncome > 0
              ? Math.round((summary.totalEssentials / summary.totalIncome) * 100)
              : 0
          }% of income`}
          icon={<Receipt className="h-5 w-5" />}
          tone="teal"
        />
        <StatCard
          label="Savings + Investments"
          value={fmt(summary.monthlyWealthBuilding)}
          subtext={`${fmtFull(summary.annualWealthBuilding)} / year wealth building`}
          icon={<TrendingUp className="h-5 w-5" />}
          tone="indigo"
        />
        <StatCard
          label="Balance After Deductions"
          value={fmt(summary.actualCashBalance)}
          subtext={`Deducted: ${fmtFull(summary.totalActualDeductionsThisMonth)} · Planned left: ${fmtFull(summary.remainingBalance)}`}
          icon={<Sparkles className="h-5 w-5" />}
          tone={summary.actualCashBalance >= 0 ? 'amber' : 'rose'}
        />
      </div>

      {/* Progress So Far StatCards */}
      <div className="space-y-2.5">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Progress So Far
        </p>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <StatCard
            label="Saved So Far"
            value={fmt(summary.totalSavedSoFar)}
            subtext={`This month: ${fmtFull(summary.savedThisMonth)} · ${summary.cyclesSavedCount} ${
              summary.cyclesSavedCount === 1 ? 'mo' : 'mos'
            }`}
            icon={<PiggyBank className="h-5 w-5" />}
            tone="emerald"
          />
          <StatCard
            label="Invested So Far"
            value={fmt(summary.totalInvestedSoFar)}
            subtext={`This month: ${fmtFull(summary.investedThisMonth)} · ${summary.cyclesInvestedCount} ${
              summary.cyclesInvestedCount === 1 ? 'mo' : 'mos'
            }`}
            icon={<TrendingUp className="h-5 w-5" />}
            tone="indigo"
          />
          <StatCard
            label="Free Spending Used"
            value={fmt(summary.freeSpendingUsed)}
            subtext={
              summary.freeSpendingLeft >= 0
                ? `${fmtFull(summary.freeSpendingLeft)} left of ${fmtFull(summary.freeSpendingAmount)}`
                : `Over cap by ${fmtFull(Math.abs(summary.freeSpendingLeft))}`
            }
            icon={<Sparkles className="h-5 w-5" />}
            tone={summary.freeSpendingLeft >= 0 ? 'amber' : 'rose'}
          />
          <StatCard
            label="Emergency Fund"
            value={fmt(summary.emergencyFundCurrent)}
            subtext={`${emergencyPct}% of ${fmtFull(summary.emergencyFundTarget)} target`}
            icon={<ShieldCheck className="h-5 w-5" />}
            tone="teal"
          />
        </div>
      </div>

      {/* Clickable Savings & Investments Execution Tracker (This Month vs So Far) */}
      <WealthTrackerCards budget={budget} summary={summary} onUpdate={onUpdate} />

      {/* Recommendation & Emergency Fund Banner */}
      <Card className="border-emerald-200/80 bg-gradient-to-r from-emerald-50/90 via-card to-teal-50/70">
        <CardContent className="p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Financial Position &amp; Emergency Fund Recommendation
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Keep your savings ({fmtFull(summary.savingsAmount)}) and investment (
                  {fmtFull(summary.investmentsAmount)}) contributions consistent. Prioritise
                  building an emergency fund of at least{' '}
                  <span className="font-semibold text-foreground">
                    {fmtFull(summary.emergencyFundTarget)}
                  </span>{' '}
                  ({emergencyFundMonths} months of essential expenses) before increasing your
                  investment allocation.
                </p>
              </div>
            </div>

            <div className="w-full rounded-xl border border-emerald-200/70 bg-card/90 p-3.5 lg:w-[260px] lg:shrink-0">
              <div className="flex items-center justify-between text-xs font-medium">
                <span className="text-muted-foreground">Emergency Fund Progress</span>
                <span className="font-bold text-primary tabular-nums">{emergencyPct}%</span>
              </div>
              <Progress value={emergencyPct} className="mt-2 h-2" />
              <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
                <span>Saved: {fmtFull(summary.emergencyFundCurrent)}</span>
                <span>Goal: {fmtFull(summary.emergencyFundTarget)}</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Middle Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Monthly Allocation Breakdown</CardTitle>
            <CardDescription>
              How your {fmtFull(summary.totalIncome)} is distributed
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-56 w-full">
              {allocationData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={allocationData}
                      cx="50%"
                      cy="50%"
                      innerRadius={58}
                      outerRadius={88}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {allocationData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val) => fmtFull(Number(val))}
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  Add income &amp; expenses to see breakdown
                </div>
              )}
            </div>

            <div className="mt-3 space-y-2">
              {allAllocationItems.map((item) => {
                const pct =
                  summary.totalIncome > 0
                    ? ((item.value / summary.totalIncome) * 100).toFixed(1)
                    : '0.0';
                return (
                  <div key={item.name} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.name}
                    </span>
                    <span className="font-semibold text-foreground tabular-nums">
                      {fmtFull(item.value)}{' '}
                      <span className="text-xs font-normal text-muted-foreground">({pct}%)</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
            <div className="min-w-0">
              <CardTitle>Complete Monthly Budget</CardTitle>
              <CardDescription>
                Income, planned allocations, and annual wealth projection
              </CardDescription>
            </div>
            <Button variant="link" size="sm" onClick={() => onNavigate('income')} className="shrink-0">
              Edit Plan →
            </Button>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-border/70 text-sm">
              <div className="flex items-center justify-between py-2.5">
                <span className="font-medium text-foreground">Total Monthly Income</span>
                <span className="font-bold text-foreground tabular-nums">
                  {fmtFull(summary.totalIncome)}
                </span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-muted-foreground">Essential Expenses</span>
                <span className="font-semibold text-foreground tabular-nums">
                  {fmtFull(summary.totalEssentials)}
                </span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <div>
                  <span className="text-muted-foreground">Savings</span>
                  <span className="ml-2 text-xs text-muted-foreground">
                    ({describeRule(budget.savingsRule, budget.currency)})
                  </span>
                </div>
                <span className="font-semibold text-primary tabular-nums">
                  {fmtFull(summary.savingsAmount)}
                </span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <div>
                  <span className="text-muted-foreground">Emergency Fund</span>
                  {budget.emergencyFundRule && (
                    <span className="ml-2 text-xs text-muted-foreground">
                      ({describeRule(budget.emergencyFundRule, budget.currency)})
                    </span>
                  )}
                </div>
                <span className="font-semibold text-sky-700 tabular-nums">
                  {fmtFull(emergencyChartValue)}
                </span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <div>
                  <span className="text-muted-foreground">Investments</span>
                  <span className="ml-2 text-xs text-muted-foreground">
                    ({describeRule(budget.investmentsRule, budget.currency)})
                  </span>
                </div>
                <span className="font-semibold text-indigo-700 tabular-nums">
                  {fmtFull(summary.investmentsAmount)}
                </span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <div>
                  <span className="text-muted-foreground">Free Money</span>
                  <span className="ml-2 text-xs text-muted-foreground">
                    ({describeRule(budget.freeSpendingRule, budget.currency)})
                  </span>
                </div>
                <span className="font-semibold text-amber-700 tabular-nums">
                  {fmtFull(summary.freeSpendingAmount)}
                </span>
              </div>
              {summary.savingsGoalsDeductions > 0 && (
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-muted-foreground">
                    Savings Goals ({budget.savingsGoals.length})
                  </span>
                  <span className="font-semibold text-teal-700 tabular-nums">
                    {fmtFull(summary.savingsGoalsDeductions)}
                  </span>
                </div>
              )}
              {summary.investmentsHoldingsDeductions > 0 && (
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-muted-foreground">
                    Investment Holdings ({budget.investments.length})
                  </span>
                  <span className="font-semibold text-indigo-700 tabular-nums">
                    {fmtFull(summary.investmentsHoldingsDeductions)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between pt-3">
                <span className="font-semibold text-foreground">Remaining Balance</span>
                <span
                  className={`text-base font-bold tabular-nums ${
                    summary.remainingBalance >= 0 ? 'text-primary' : 'text-destructive'
                  }`}
                >
                  {fmtFull(summary.remainingBalance)}
                </span>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 rounded-xl bg-muted/60 p-4 sm:grid-cols-3">
              <div>
                <p className="text-xs text-muted-foreground">Annual Savings</p>
                <p className="mt-0.5 text-base font-bold text-foreground tabular-nums">
                  {fmtFull(summary.annualSavings)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Annual Investments</p>
                <p className="mt-0.5 text-base font-bold text-foreground tabular-nums">
                  {fmtFull(summary.annualInvestments)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Total Annual Wealth</p>
                <p className="mt-0.5 text-base font-bold text-primary tabular-nums">
                  {fmtFull(summary.annualWealthBuilding)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
            <div className="min-w-0">
              <CardTitle>Payment Tracker · {activeCycle?.label || budget.monthLabel}</CardTitle>
              <CardDescription>
                {paidCount} of {payments.length} essential expenses paid
                {overduePayments.length > 0 && ` · ${overduePayments.length} overdue`}
              </CardDescription>
            </div>
            <Button variant="link" size="sm" onClick={() => onNavigate('checklist')} className="shrink-0">
              Open Checklist →
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-6">Expense</TableHead>
                  <TableHead>Period</TableHead>
                  <TableHead>Due</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="pr-6 text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  ...overduePayments,
                  ...pendingPayments,
                  ...payments.filter((p) => p.status === 'paid'),
                ]
                  .slice(0, 5)
                  .map((item) => {
                    const status = getEffectivePaymentStatus(item);
                    return (
                      <TableRow key={item.id}>
                        <TableCell className="pl-6 font-medium">{item.name}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {formatPeriodRange(item.periodStart, item.periodEnd)}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {formatShortDate(item.dueDate)}
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {fmtFull(item.amount)}
                        </TableCell>
                        <TableCell className="pr-6 text-right">
                          <Badge variant={status}>
                            {status === 'paid' && <CheckCircle2 className="h-3 w-3" />}
                            {status === 'overdue' && <AlertTriangle className="h-3 w-3" />}
                            {status.charAt(0).toUpperCase() + status.slice(1)}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
            <div className="min-w-0">
              <CardTitle>Remaining Balance Allocation</CardTitle>
              <CardDescription>
                How your remaining {fmtFull(summary.remainingBalance)} is assigned
              </CardDescription>
            </div>
            <Button variant="link" size="sm" onClick={() => onNavigate('savings')} className="shrink-0">
              Manage →
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {budget.remainingAllocations.length === 0 ? (
              <p className="rounded-xl bg-muted/60 p-4 text-sm text-muted-foreground">
                No remaining balance allocations configured yet.
              </p>
            ) : (
              budget.remainingAllocations.map((alloc) => (
                <div
                  key={alloc.id}
                  className="flex items-center justify-between rounded-xl border border-border/70 bg-muted/30 px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium text-foreground">{alloc.purpose}</p>
                    {alloc.note && (
                      <p className="text-xs text-muted-foreground">{alloc.note}</p>
                    )}
                  </div>
                  <span className="font-bold text-foreground tabular-nums">
                    {fmtFull(alloc.amount)}
                  </span>
                </div>
              ))
            )}

            <div className="flex items-center justify-between border-t border-border pt-3 text-sm">
              <span className="flex items-center gap-1.5 font-medium text-muted-foreground">
                <PiggyBank className="h-4 w-4 text-primary" />
                Unallocated Surplus
              </span>
              <span
                className={`font-bold tabular-nums ${
                  summary.remainingUnallocated >= 0 ? 'text-primary' : 'text-destructive'
                }`}
              >
                {fmtFull(summary.remainingUnallocated)}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
