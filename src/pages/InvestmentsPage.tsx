import React, { useState } from 'react';
import { Edit3, Plus, Trash2, TrendingUp } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { WealthTrackerCards } from '@/components/finance/WealthTrackerCards';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  AllocationRuleEditor,
  Modal,
  SectionHeader,
  StatCard,
} from '@/components/ui/Primitives';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { BudgetPlan, BudgetSummary, InvestmentHolding } from '@/types/finance';
import { formatCurrency, generateId } from '@/utils/finance';

interface InvestmentsPageProps {
  budget: BudgetPlan;
  summary: BudgetSummary;
  onUpdate: (updater: (b: BudgetPlan) => BudgetPlan, msg?: string) => void;
}

const ASSET_CLASSES: InvestmentHolding['assetClass'][] = [
  'Mutual Funds',
  'Treasury Bills',
  'Stocks / ETFs',
  'Fixed Income',
  'Real Estate',
  'Crypto',
  'Other',
];

export function InvestmentsPage({ budget, summary, onUpdate }: InvestmentsPageProps) {
  const fmt = (n: number) => formatCurrency(n, budget.currency);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<InvestmentHolding | null>(null);
  const [name, setName] = useState('');
  const [assetClass, setAssetClass] = useState<InvestmentHolding['assetClass']>('Mutual Funds');
  const [monthlyAllocation, setMonthlyAllocation] = useState('');
  const [currentValue, setCurrentValue] = useState('');
  const [expectedAnnualReturn, setExpectedAnnualReturn] = useState('15');
  const [note, setNote] = useState('');

  const totalPortfolioValue = budget.investments.reduce((s, i) => s + i.currentValue, 0);
  const totalAssignedMonthly = budget.investments.reduce((s, i) => s + i.monthlyAllocation, 0);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setAssetClass('Mutual Funds');
    setMonthlyAllocation('');
    setCurrentValue('');
    setExpectedAnnualReturn('15');
    setNote('');
    setModalOpen(true);
  };

  const openEdit = (item: InvestmentHolding) => {
    setEditing(item);
    setName(item.name);
    setAssetClass(item.assetClass);
    setMonthlyAllocation(item.monthlyAllocation ? String(item.monthlyAllocation) : '');
    setCurrentValue(item.currentValue ? String(item.currentValue) : '');
    setExpectedAnnualReturn(item.expectedAnnualReturn ? String(item.expectedAnnualReturn) : '');
    setNote(item.note || '');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const monthlyNum = Math.max(0, Number(monthlyAllocation) || 0);
    const currentNum = Math.max(0, Number(currentValue) || 0);
    const initialDeduction = monthlyNum > 0 ? monthlyNum : currentNum;

    const payload = {
      name: name.trim(),
      assetClass,
      monthlyAllocation: monthlyNum,
      currentValue: currentNum,
      deductedFromBalance: editing
        ? editing.deductedFromBalance ?? initialDeduction
        : initialDeduction,
      expectedAnnualReturn: Math.max(0, Number(expectedAnnualReturn) || 0),
      note: note.trim(),
    };
    if (editing) {
      onUpdate(
        (b) => ({
          ...b,
          investments: b.investments.map((i) => (i.id === editing.id ? { ...i, ...payload } : i)),
        }),
        'Investment updated'
      );
    } else {
      onUpdate(
        (b) => ({
          ...b,
          investments: [...b.investments, { id: generateId('inv'), ...payload }],
        }),
        initialDeduction > 0
          ? `Investment added & ${fmt(initialDeduction)} deducted from balance`
          : 'Investment added'
      );
    }
    setModalOpen(false);
  };

  const logContribution = (id: string) => {
    onUpdate(
      (b) => ({
        ...b,
        investments: b.investments.map((i) =>
          i.id === id
            ? {
                ...i,
                currentValue: i.currentValue + i.monthlyAllocation,
                deductedFromBalance:
                  (i.deductedFromBalance ?? i.monthlyAllocation) + i.monthlyAllocation,
              }
            : i
        ),
      }),
      'Investment deposit logged & deducted from balance'
    );
  };

  const projected5Year = (() => {
    const r = 0.12 / 12;
    const n = 60;
    const fvMonthly = summary.investmentsAmount * (((1 + r) ** n - 1) / r);
    const fvCurrent = totalPortfolioValue * (1 + r) ** n;
    return Math.round(fvMonthly + fvCurrent);
  })();

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Investments"
        subtitle="Set your monthly investment target, allocate across asset classes, and log contributions."
        action={
          <Button onClick={openAdd}>
            <Plus className="h-4 w-4" />
            Add Investment
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <StatCard
          label="Monthly Investment Target"
          value={fmt(summary.investmentsAmount)}
          subtext={`Annual contribution: ${fmt(summary.annualInvestments)}`}
          icon={<TrendingUp className="h-5 w-5" />}
          tone="indigo"
        />
        <StatCard
          label="Invested This Month"
          value={fmt(summary.investedThisMonth)}
          subtext={summary.isInvestedThisMonth ? 'Completed for this cycle' : 'Not marked invested yet'}
          tone={summary.isInvestedThisMonth ? 'indigo' : 'amber'}
        />
        <StatCard
          label="Total Invested So Far"
          value={fmt(summary.totalInvestedSoFar)}
          subtext={`Across ${summary.cyclesInvestedCount} completed ${summary.cyclesInvestedCount === 1 ? 'month' : 'months'} · 5yr est. ${fmt(projected5Year)}`}
          tone="emerald"
        />
      </div>

      <WealthTrackerCards budget={budget} summary={summary} onUpdate={onUpdate} show="investments" />

      <AllocationRuleEditor
        label="Investments"
        rule={budget.investmentsRule}
        computedAmount={fmt(summary.investmentsAmount)}
        currency={budget.currency}
        onChange={(next) =>
          onUpdate((b) => ({ ...b, investmentsRule: next }), 'Investment rule updated')
        }
      />

      <Card className="overflow-hidden">
        <CardHeader className="border-b border-border/70">
          <CardTitle>Investment Holdings</CardTitle>
          <CardDescription>
            Assigned monthly: {fmt(totalAssignedMonthly)} of {fmt(summary.investmentsAmount)} target
          </CardDescription>
        </CardHeader>

        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-6">Instrument</TableHead>
                <TableHead>Asset Class</TableHead>
                <TableHead className="text-right">Monthly Plan</TableHead>
                <TableHead className="text-right">Est. Return</TableHead>
                <TableHead className="text-right">Current Value</TableHead>
                <TableHead className="pr-6 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {budget.investments.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                    No investments added yet. Click "Add Investment" to start tracking.
                  </TableCell>
                </TableRow>
              ) : (
                budget.investments.map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell className="pl-6">
                      <p className="font-medium text-foreground">{inv.name}</p>
                      {inv.note && <p className="text-xs text-muted-foreground">{inv.note}</p>}
                    </TableCell>
                    <TableCell>
                      <Badge variant="indigo">{inv.assetClass}</Badge>
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {fmt(inv.monthlyAllocation)}
                    </TableCell>
                    <TableCell className="text-right text-xs font-semibold text-primary tabular-nums">
                      {inv.expectedAnnualReturn}% p.a.
                    </TableCell>
                    <TableCell className="text-right font-bold tabular-nums">
                      {fmt(inv.currentValue)}
                    </TableCell>
                    <TableCell className="pr-6 text-right">
                      <div className="inline-flex items-center gap-1">
                        {inv.monthlyAllocation > 0 && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => logContribution(inv.id)}
                            className="mr-1"
                          >
                            + Deposit
                          </Button>
                        )}
                        <Button variant="ghost" size="icon" onClick={() => openEdit(inv)}>
                          <Edit3 className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() =>
                            onUpdate(
                              (b) => ({
                                ...b,
                                investments: b.investments.filter((x) => x.id !== inv.id),
                              }),
                              'Investment removed'
                            )
                          }
                          className="text-destructive hover:bg-rose-50 hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Investment' : 'Add Investment'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Investment Name</Label>
            <Input
              type="text"
              required
              placeholder="e.g., Money Market Fund, S&P 500 ETF, T-Bills"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Asset Class</Label>
              <Select
                value={assetClass}
                onValueChange={(v) => setAssetClass(v as InvestmentHolding['assetClass'])}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ASSET_CLASSES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Expected Return (% p.a.)</Label>
              <Input
                type="number"
                min={0}
                step={0.5}
                value={expectedAnnualReturn}
                onChange={(e) => setExpectedAnnualReturn(e.target.value)}
                className="tabular-nums"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Monthly Allocation</Label>
              <Input
                type="number"
                min={0}
                required
                value={monthlyAllocation}
                onChange={(e) => setMonthlyAllocation(e.target.value)}
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Current Value</Label>
              <Input
                type="number"
                min={0}
                value={currentValue}
                onChange={(e) => setCurrentValue(e.target.value)}
                className="tabular-nums"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Notes (Optional)</Label>
            <Input type="text" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
