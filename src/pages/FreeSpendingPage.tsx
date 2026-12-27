import React, { useState } from 'react';
import { Plus, Sparkles, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  AllocationRuleEditor,
  Modal,
  SectionHeader,
  StatCard,
} from '@/components/ui/Primitives';
import { Progress } from '@/components/ui/progress';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { BudgetPlan, BudgetSummary, FreeSpendingLog } from '@/types/finance';
import { formatCurrency, formatShortDate, generateId, getTodayISO } from '@/utils/finance';

interface FreeSpendingPageProps {
  budget: BudgetPlan;
  summary: BudgetSummary;
  onUpdate: (updater: (b: BudgetPlan) => BudgetPlan, msg?: string) => void;
}

const CATEGORIES: FreeSpendingLog['category'][] = [
  'Dining',
  'Entertainment',
  'Shopping',
  'Gifts',
  'Subscriptions',
  'Other',
];

export function FreeSpendingPage({ budget, summary, onUpdate }: FreeSpendingPageProps) {
  const fmt = (n: number) => formatCurrency(n, budget.currency);

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<FreeSpendingLog['category']>('Dining');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getTodayISO());

  const usedPct =
    summary.freeSpendingAmount > 0
      ? Math.min(100, Math.round((summary.freeSpendingUsed / summary.freeSpendingAmount) * 100))
      : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const next: FreeSpendingLog = {
      id: generateId('fs'),
      title: title.trim(),
      category,
      amount: Math.max(0, Number(amount) || 0),
      date: date || getTodayISO(),
    };
    onUpdate(
      (b) => ({ ...b, freeSpendingLogs: [next, ...b.freeSpendingLogs] }),
      'Personal spending logged'
    );
    setTitle('');
    setAmount('');
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Free Spending"
        subtitle="Guilt-free personal spending allowance — track discretionary purchases against your monthly cap."
        action={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Log Spending
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <StatCard
          label="Monthly Allowance"
          value={fmt(summary.freeSpendingAmount)}
          icon={<Sparkles className="h-5 w-5" />}
          tone="amber"
        />
        <StatCard
          label="Spent This Month"
          value={fmt(summary.freeSpendingUsed)}
          subtext={`${usedPct}% of allowance used`}
          tone="slate"
        />
        <StatCard
          label="Remaining Allowance"
          value={fmt(summary.freeSpendingLeft)}
          subtext={summary.freeSpendingLeft >= 0 ? 'Safe to spend' : 'Over monthly cap'}
          tone={summary.freeSpendingLeft >= 0 ? 'emerald' : 'rose'}
        />
      </div>

      <Card>
        <CardContent className="p-5">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-muted-foreground">Allowance Utilization</span>
            <span className={summary.freeSpendingLeft >= 0 ? 'text-primary' : 'text-destructive'}>
              {usedPct}%
            </span>
          </div>
          <Progress
            value={usedPct}
            className="mt-2 h-3"
            indicatorClassName={summary.freeSpendingLeft >= 0 ? 'bg-amber-500' : 'bg-destructive'}
          />
        </CardContent>
      </Card>

      <AllocationRuleEditor
        label="Free Money"
        rule={budget.freeSpendingRule}
        computedAmount={fmt(summary.freeSpendingAmount)}
        currency={budget.currency}
        onChange={(next) =>
          onUpdate((b) => ({ ...b, freeSpendingRule: next }), 'Free spending rule updated')
        }
      />

      <Card className="overflow-hidden">
        <CardHeader className="border-b border-border/70">
          <CardTitle>Personal Spending Log</CardTitle>
        </CardHeader>
        <div className="divide-y divide-border/70">
          {budget.freeSpendingLogs.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-muted-foreground">
              No personal spending recorded yet.
            </p>
          ) : (
            budget.freeSpendingLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between gap-4 px-6 py-3.5 hover:bg-muted/40"
              >
                <div>
                  <p className="text-sm font-medium text-foreground">{log.title}</p>
                  <div className="mt-1 flex items-center gap-2">
                    <Badge variant="neutral">{log.category}</Badge>
                    <span className="text-xs text-muted-foreground">
                      {formatShortDate(log.date)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-foreground tabular-nums">
                    {fmt(log.amount)}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      onUpdate(
                        (b) => ({
                          ...b,
                          freeSpendingLogs: b.freeSpendingLogs.filter((x) => x.id !== log.id),
                        }),
                        'Entry deleted'
                      )
                    }
                    className="text-destructive hover:bg-rose-50 hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Log Free Spending">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Description</Label>
            <Input
              type="text"
              required
              placeholder="e.g., Dinner out, Netflix, Coffee"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select
                value={category}
                onValueChange={(v) => setCategory(v as FreeSpendingLog['category'])}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Date</Label>
              <DatePicker value={date} onChange={setDate} placeholder="Select date" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Amount</Label>
            <Input
              type="number"
              min={0}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="tabular-nums"
            />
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
