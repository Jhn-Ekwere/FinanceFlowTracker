import { Download, PiggyBank, Printer, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SectionHeader, StatCard } from '@/components/ui/Primitives';
import type { BudgetPlan, BudgetSummary } from '@/types/finance';
import { describeRule, formatCurrency } from '@/utils/finance';

interface ReportsPageProps {
  budget: BudgetPlan;
  summary: BudgetSummary;
}

const COLORS = ['#0f766e', '#10b981', '#0ea5e9', '#6366f1', '#f59e0b', '#64748b'];

export function ReportsPage({ budget, summary }: ReportsPageProps) {
  const fmt = (n: number) => formatCurrency(n, budget.currency);

  const emergencyChartValue = Math.max(
    0,
    summary.emergencyFundMonthly > 0
      ? summary.emergencyFundMonthly
      : summary.emergencyFundedThisMonth
  );

  const allocationData = [
    { name: 'Essential Expenses', value: Math.max(0, summary.totalEssentials), color: COLORS[0] },
    { name: 'Savings', value: Math.max(0, summary.savingsAmount), color: COLORS[1] },
    { name: 'Emergency Fund', value: emergencyChartValue, color: COLORS[2] },
    { name: 'Investments', value: Math.max(0, summary.investmentsAmount), color: COLORS[3] },
    { name: 'Free Money', value: Math.max(0, summary.freeSpendingAmount), color: COLORS[4] },
    { name: 'Remaining Balance', value: Math.max(0, summary.remainingBalance), color: COLORS[5] },
  ];

  const pieData = allocationData.filter((d) => d.value > 0);

  const annualData = [
    { name: 'Savings', Monthly: summary.savingsAmount, Annual: summary.annualSavings },
    { name: 'Emergency', Monthly: summary.emergencyFundMonthly, Annual: summary.annualEmergencyFund },
    { name: 'Investments', Monthly: summary.investmentsAmount, Annual: summary.annualInvestments },
    {
      name: 'Total Wealth',
      Monthly: summary.monthlyWealthBuilding + summary.emergencyFundMonthly,
      Annual: summary.annualWealthBuilding + summary.annualEmergencyFund,
    },
  ];

  const exportCsv = () => {
    const rows = [
      ['Section', 'Item', 'Monthly Amount', 'Annual Projection'],
      ['Income', 'Gross Salary', summary.grossSalary, summary.grossSalary * 12],
      ['Income', 'Statutory Deductions', -summary.statutoryDeductions, -summary.statutoryDeductions * 12],
      ['Income', 'Net Salary', summary.netSalary, summary.netSalary * 12],
      ['Income', 'Allowances & Extra', summary.allowancesAndExtra, summary.allowancesAndExtra * 12],
      ['Income', 'Total Monthly Income', summary.totalIncome, summary.totalIncome * 12],
      ...budget.essentialExpenses.map((e) => ['Essential Expense', e.name, e.amount, e.amount * 12]),
      ['Allocation', 'Savings', summary.savingsAmount, summary.annualSavings],
      ['Allocation', 'Emergency Fund', summary.emergencyFundMonthly, summary.annualEmergencyFund],
      ['Allocation', 'Investments', summary.investmentsAmount, summary.annualInvestments],
      ['Allocation', 'Free Money', summary.freeSpendingAmount, summary.freeSpendingAmount * 12],
      ['Summary', 'Remaining Balance', summary.remainingBalance, summary.remainingBalance * 12],
      ['Progress So Far', 'Saved So Far (Actual)', summary.savedThisMonth, summary.totalSavedSoFar],
      ['Progress So Far', 'Invested So Far (Actual)', summary.investedThisMonth, summary.totalInvestedSoFar],
      ['Progress So Far', 'Free Spending Used', summary.freeSpendingUsed, summary.freeSpendingUsed],
      ['Progress So Far', 'Emergency Fund Saved', summary.emergencyFundCurrent, summary.emergencyFundTarget],
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${budget.name.toLowerCase().replace(/\s+/g, '-')}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const emergencyPct =
    summary.emergencyFundTarget > 0
      ? Math.min(100, Math.round((summary.emergencyFundCurrent / summary.emergencyFundTarget) * 100))
      : 0;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Financial Reports & Projections"
        subtitle={`${budget.name} · ${budget.monthLabel} (${budget.currency})`}
        action={
          <>
            <Button variant="outline" onClick={exportCsv} className="no-print">
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
            <Button onClick={() => globalThis.print()} className="no-print">
              <Printer className="h-4 w-4" />
              Print / Save PDF
            </Button>
          </>
        }
      />

      {/* Progress So Far StatCards */}
      <div className="space-y-2.5">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Progress So Far
        </p>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <StatCard
            label="Saved So Far"
            value={fmt(summary.totalSavedSoFar)}
            subtext={`This month: ${fmt(summary.savedThisMonth)} · ${summary.cyclesSavedCount} ${
              summary.cyclesSavedCount === 1 ? 'mo' : 'mos'
            }`}
            icon={<PiggyBank className="h-5 w-5" />}
            tone="emerald"
          />
          <StatCard
            label="Invested So Far"
            value={fmt(summary.totalInvestedSoFar)}
            subtext={`This month: ${fmt(summary.investedThisMonth)} · ${summary.cyclesInvestedCount} ${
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
                ? `${fmt(summary.freeSpendingLeft)} left of ${fmt(summary.freeSpendingAmount)}`
                : `Over cap by ${fmt(Math.abs(summary.freeSpendingLeft))}`
            }
            icon={<Sparkles className="h-5 w-5" />}
            tone={summary.freeSpendingLeft >= 0 ? 'amber' : 'rose'}
          />
          <StatCard
            label="Emergency Fund"
            value={fmt(summary.emergencyFundCurrent)}
            subtext={`${emergencyPct}% of ${fmt(summary.emergencyFundTarget)} target`}
            icon={<ShieldCheck className="h-5 w-5" />}
            tone="teal"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Monthly Allocation Breakdown</CardTitle>
            <CardDescription>Share of {fmt(summary.totalIncome)} total income</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={92}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => fmt(Number(val))} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
              {allocationData.map((item) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between rounded-lg bg-muted/60 px-3 py-2"
                >
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    {item.name}
                  </span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {fmt(item.value)}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Annual Savings &amp; Investment Projection</CardTitle>
            <CardDescription>
              Assuming consistent monthly contributions over 12 months
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={annualData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(val) => fmt(Number(val))} />
                  <Bar dataKey="Annual" fill="#059669" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 text-center text-xs sm:grid-cols-4">
              <div className="rounded-lg bg-emerald-50 p-2.5">
                <p className="text-muted-foreground">Annual Savings</p>
                <p className="mt-0.5 font-bold text-emerald-800 tabular-nums">
                  {fmt(summary.annualSavings)}
                </p>
              </div>
              <div className="rounded-lg bg-sky-50 p-2.5">
                <p className="text-muted-foreground">Annual Emerg.</p>
                <p className="mt-0.5 font-bold text-sky-800 tabular-nums">
                  {fmt(summary.annualEmergencyFund)}
                </p>
              </div>
              <div className="rounded-lg bg-indigo-50 p-2.5">
                <p className="text-muted-foreground">Annual Invest.</p>
                <p className="mt-0.5 font-bold text-indigo-800 tabular-nums">
                  {fmt(summary.annualInvestments)}
                </p>
              </div>
              <div className="rounded-lg bg-foreground p-2.5 text-background">
                <p className="opacity-75">Total Wealth</p>
                <p className="mt-0.5 font-bold tabular-nums">
                  {fmt(summary.annualWealthBuilding + summary.annualEmergencyFund)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>1. Monthly Income Summary</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border/70 text-sm">
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">Gross Salary</span>
              <span className="font-semibold tabular-nums">{fmt(summary.grossSalary)}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">Statutory Deductions</span>
              <span className="font-semibold text-destructive tabular-nums">
                -{fmt(summary.statutoryDeductions)}
              </span>
            </div>
            <div className="flex justify-between py-2">
              <span className="font-medium text-foreground">Net Salary</span>
              <span className="font-bold tabular-nums">{fmt(summary.netSalary)}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">Allowances &amp; Extra</span>
              <span className="font-semibold tabular-nums">{fmt(summary.allowancesAndExtra)}</span>
            </div>
            <div className="flex justify-between pt-2.5 text-base font-bold text-primary">
              <span>Total Monthly Income</span>
              <span className="tabular-nums">{fmt(summary.totalIncome)}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>2. Savings, Emergency Fund, Investments &amp; Free Spending</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border/70 text-sm">
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">
                Savings ({describeRule(budget.savingsRule, budget.currency)})
              </span>
              <span className="font-semibold tabular-nums">{fmt(summary.savingsAmount)}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">
                Emergency Fund (
                {budget.emergencyFundRule
                  ? describeRule(budget.emergencyFundRule, budget.currency)
                  : 'Fixed 0'}
                )
              </span>
              <span className="font-semibold text-sky-700 tabular-nums">
                {fmt(summary.emergencyFundMonthly)}
              </span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">
                Investments ({describeRule(budget.investmentsRule, budget.currency)})
              </span>
              <span className="font-semibold tabular-nums">{fmt(summary.investmentsAmount)}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">
                Free Money ({describeRule(budget.freeSpendingRule, budget.currency)})
              </span>
              <span className="font-semibold tabular-nums">{fmt(summary.freeSpendingAmount)}</span>
            </div>
            <div className="flex justify-between pt-2.5 text-base font-bold text-foreground">
              <span>Total Planned Allocations</span>
              <span className="tabular-nums">{fmt(summary.totalPlannedAllocations)}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
