import React, { useState } from 'react';
import { Edit3, PiggyBank, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { WealthTrackerCards } from '@/components/finance/WealthTrackerCards';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  AllocationRuleEditor,
  Modal,
  SectionHeader,
  StatCard,
} from '@/components/ui/Primitives';
import { Progress } from '@/components/ui/progress';
import type {
  BudgetPlan,
  BudgetSummary,
  RemainingAllocation,
  SavingsGoal,
} from '@/types/finance';
import { formatCurrency, generateId } from '@/utils/finance';

interface SavingsPageProps {
  budget: BudgetPlan;
  summary: BudgetSummary;
  onUpdate: (updater: (b: BudgetPlan) => BudgetPlan, msg?: string) => void;
}

export function SavingsPage({ budget, summary, onUpdate }: SavingsPageProps) {
  const fmt = (n: number) => formatCurrency(n, budget.currency);

  const [goalModal, setGoalModal] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [gName, setGName] = useState('');
  const [gTarget, setGTarget] = useState('');
  const [gCurrent, setGCurrent] = useState('');
  const [gMonthly, setGMonthly] = useState('');
  const [gIsEmergency, setGIsEmergency] = useState(false);

  const [remModal, setRemModal] = useState(false);
  const [editingRem, setEditingRem] = useState<RemainingAllocation | null>(null);
  const [rPurpose, setRPurpose] = useState('');
  const [rAmount, setRAmount] = useState('');
  const [rNote, setRNote] = useState('');

  const openAddGoal = () => {
    setEditingGoal(null);
    setGName('');
    setGTarget('');
    setGCurrent('');
    setGMonthly('');
    setGIsEmergency(false);
    setGoalModal(true);
  };

  const openEditGoal = (g: SavingsGoal) => {
    setEditingGoal(g);
    setGName(g.name);
    setGTarget(g.targetAmount ? String(g.targetAmount) : '');
    setGCurrent(g.currentAmount ? String(g.currentAmount) : '');
    setGMonthly(g.monthlyContribution ? String(g.monthlyContribution) : '');
    setGIsEmergency(Boolean(g.isEmergencyFund));
    setGoalModal(true);
  };

  const submitGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gName.trim()) return;
    const targetAmount = Math.max(0, Number(gTarget) || 0);
    const currentAmount = Math.max(0, Number(gCurrent) || 0);
    const monthlyContribution = Math.max(0, Number(gMonthly) || 0);
    const initialDeduction = monthlyContribution > 0 ? monthlyContribution : currentAmount;

    const payload = {
      name: gName.trim(),
      targetAmount,
      currentAmount,
      monthlyContribution,
      deductedFromBalance: editingGoal
        ? editingGoal.deductedFromBalance ?? initialDeduction
        : initialDeduction,
      isEmergencyFund: gIsEmergency,
    };

    if (editingGoal) {
      onUpdate(
        (b) => ({
          ...b,
          savingsGoals: b.savingsGoals.map((g) =>
            g.id === editingGoal.id ? { ...g, ...payload } : g
          ),
        }),
        'Savings goal updated'
      );
    } else {
      onUpdate(
        (b) => ({
          ...b,
          savingsGoals: [...b.savingsGoals, { id: generateId('goal'), ...payload }],
        }),
        initialDeduction > 0
          ? `Savings goal created & ${fmt(initialDeduction)} deducted from balance`
          : 'Savings goal added'
      );
    }
    setGoalModal(false);
  };

  const logMonthlyContribution = (goalId: string) => {
    onUpdate(
      (b) => ({
        ...b,
        savingsGoals: b.savingsGoals.map((g) =>
          g.id === goalId
            ? {
                ...g,
                currentAmount: g.currentAmount + g.monthlyContribution,
                deductedFromBalance:
                  (g.deductedFromBalance ?? g.monthlyContribution) + g.monthlyContribution,
              }
            : g
        ),
      }),
      'Contribution added & deducted from balance'
    );
  };

  const openAddRem = () => {
    setEditingRem(null);
    setRPurpose('');
    setRAmount('');
    setRNote('');
    setRemModal(true);
  };

  const openEditRem = (r: RemainingAllocation) => {
    setEditingRem(r);
    setRPurpose(r.purpose);
    setRAmount(r.amount ? String(r.amount) : '');
    setRNote(r.note || '');
    setRemModal(true);
  };

  const submitRem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rPurpose.trim()) return;
    const payload = {
      purpose: rPurpose.trim(),
      amount: Math.max(0, Number(rAmount) || 0),
      note: rNote.trim(),
    };
    if (editingRem) {
      onUpdate(
        (b) => ({
          ...b,
          remainingAllocations: b.remainingAllocations.map((r) =>
            r.id === editingRem.id ? { ...r, ...payload } : r
          ),
        }),
        'Remaining balance allocation updated'
      );
    } else {
      onUpdate(
        (b) => ({
          ...b,
          remainingAllocations: [
            ...b.remainingAllocations,
            { id: generateId('rem'), ...payload },
          ],
        }),
        'Remaining balance allocation added'
      );
    }
    setRemModal(false);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Savings & Remaining Balance"
        subtitle="Configure your monthly savings rule, track emergency fund targets, and assign remaining balance."
        action={
          <Button onClick={openAddGoal}>
            <Plus className="h-4 w-4" />
            New Savings Goal
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Monthly Savings Target"
          value={fmt(summary.savingsAmount)}
          subtext={`Annual projection: ${fmt(summary.annualSavings)}`}
          icon={<PiggyBank className="h-5 w-5" />}
          tone="emerald"
        />
        <StatCard
          label="Saved This Month"
          value={fmt(summary.savedThisMonth)}
          subtext={summary.isSavedThisMonth ? 'Completed for this cycle' : 'Not marked saved yet'}
          icon={<PiggyBank className="h-5 w-5" />}
          tone={summary.isSavedThisMonth ? 'emerald' : 'amber'}
        />
        <StatCard
          label="Total Saved So Far"
          value={fmt(summary.totalSavedSoFar)}
          subtext={`Across ${summary.cyclesSavedCount} completed ${summary.cyclesSavedCount === 1 ? 'month' : 'months'}`}
          tone="teal"
        />
        <StatCard
          label="Emergency Fund"
          value={fmt(summary.emergencyFundCurrent)}
          subtext={`Target: ${fmt(summary.emergencyFundTarget)}`}
          icon={<ShieldCheck className="h-5 w-5" />}
          tone="teal"
        />
      </div>

      <WealthTrackerCards budget={budget} summary={summary} onUpdate={onUpdate} show="savings" />

      <AllocationRuleEditor
        label="Savings"
        rule={budget.savingsRule}
        computedAmount={fmt(summary.savingsAmount)}
        currency={budget.currency}
        onChange={(next) =>
          onUpdate((b) => ({ ...b, savingsRule: next }), 'Savings allocation rule updated')
        }
      />

      <div className="space-y-3">
        <h2 className="text-base font-semibold text-foreground">Savings Goals &amp; Targets</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {budget.savingsGoals.map((goal) => {
            const pct =
              goal.targetAmount > 0
                ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100))
                : 0;
            const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
            const monthsLeft =
              goal.monthlyContribution > 0 ? Math.ceil(remaining / goal.monthlyContribution) : null;

            return (
              <Card key={goal.id}>
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="font-semibold text-foreground">{goal.name}</h3>
                        {goal.isEmergencyFund && <Badge variant="emerald">Emergency Fund</Badge>}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Monthly contribution:{' '}
                        <strong className="text-foreground">
                          {fmt(goal.monthlyContribution)}
                        </strong>
                        {monthsLeft !== null && remaining > 0 && ` · ~${monthsLeft} mos to goal`}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" onClick={() => openEditGoal(goal)}>
                        <Edit3 className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          onUpdate(
                            (b) => ({
                              ...b,
                              savingsGoals: b.savingsGoals.filter((g) => g.id !== goal.id),
                            }),
                            'Savings goal removed'
                          )
                        }
                        className="text-destructive hover:bg-rose-50 hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs font-medium">
                      <span className="text-foreground tabular-nums">
                        {fmt(goal.currentAmount)} of {fmt(goal.targetAmount)}
                      </span>
                      <span className="font-bold text-primary tabular-nums">{pct}%</span>
                    </div>
                    <Progress value={pct} className="mt-1.5" />
                  </div>

                  {goal.monthlyContribution > 0 && (
                    <div className="mt-4 flex justify-end">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => logMonthlyContribution(goal.id)}
                      >
                        + Log {fmt(goal.monthlyContribution)} Contribution
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      <Card className="overflow-hidden">
        <CardHeader className="flex flex-col gap-3 border-b border-border/70 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>
              Allocation of Remaining Balance ({fmt(summary.remainingBalance)})
            </CardTitle>
            <CardDescription>
              Assign every unit of your surplus to emergency funds, unexpected buffers, or future
              goals.
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={openAddRem}>
            <Plus className="h-3.5 w-3.5" />
            Add Allocation
          </Button>
        </CardHeader>

        <div className="divide-y divide-border/70">
          {budget.remainingAllocations.map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between gap-4 px-6 py-3.5 hover:bg-muted/40"
            >
              <div>
                <p className="text-sm font-medium text-foreground">{r.purpose}</p>
                {r.note && <p className="text-xs text-muted-foreground">{r.note}</p>}
              </div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-foreground tabular-nums">{fmt(r.amount)}</span>
                <Button variant="ghost" size="icon" onClick={() => openEditRem(r)}>
                  <Edit3 className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() =>
                    onUpdate(
                      (b) => ({
                        ...b,
                        remainingAllocations: b.remainingAllocations.filter((x) => x.id !== r.id),
                      }),
                      'Allocation removed'
                    )
                  }
                  className="text-destructive hover:bg-rose-50 hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
          <div className="flex items-center justify-between bg-muted/50 px-6 py-3.5 text-sm font-bold">
            <span className="text-foreground">Total Assigned / Unallocated</span>
            <span className="tabular-nums">
              {fmt(summary.remainingAllocatedTotal)}{' '}
              <span
                className={`ml-2 text-xs ${
                  summary.remainingUnallocated >= 0 ? 'text-primary' : 'text-destructive'
                }`}
              >
                ({summary.remainingUnallocated >= 0 ? '+' : ''}
                {fmt(summary.remainingUnallocated)} left)
              </span>
            </span>
          </div>
        </div>
      </Card>

      <Modal
        open={goalModal}
        onClose={() => setGoalModal(false)}
        title={editingGoal ? 'Edit Savings Goal' : 'Create Savings Goal'}
      >
        <form onSubmit={submitGoal} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Goal Name</Label>
            <Input
              type="text"
              required
              placeholder="e.g., Emergency Fund, New Laptop, Rent Reserve"
              value={gName}
              onChange={(e) => setGName(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Target Amount</Label>
              <Input
                type="number"
                min={0}
                required
                value={gTarget}
                onChange={(e) => setGTarget(e.target.value)}
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Saved So Far</Label>
              <Input
                type="number"
                min={0}
                value={gCurrent}
                onChange={(e) => setGCurrent(e.target.value)}
                className="tabular-nums"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Planned Monthly Contribution</Label>
            <Input
              type="number"
              min={0}
              value={gMonthly}
              onChange={(e) => setGMonthly(e.target.value)}
              className="tabular-nums"
            />
          </div>
          <div className="flex items-center space-x-2">
            <Checkbox
              id="emergency-goal"
              checked={gIsEmergency}
              onCheckedChange={(checked) => setGIsEmergency(Boolean(checked))}
            />
            <Label htmlFor="emergency-goal" className="font-normal text-sm cursor-pointer">
              Track this goal as my primary Emergency Fund
            </Label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setGoalModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Goal</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={remModal}
        onClose={() => setRemModal(false)}
        title={editingRem ? 'Edit Surplus Allocation' : 'Add Surplus Allocation'}
      >
        <form onSubmit={submitRem} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Purpose</Label>
            <Input
              type="text"
              required
              placeholder="e.g., Emergency fund, Unexpected expenses"
              value={rPurpose}
              onChange={(e) => setRPurpose(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Amount</Label>
            <Input
              type="number"
              min={0}
              required
              value={rAmount}
              onChange={(e) => setRAmount(e.target.value)}
              className="tabular-nums"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Note (Optional)</Label>
            <Input type="text" value={rNote} onChange={(e) => setRNote(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setRemModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Save</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
