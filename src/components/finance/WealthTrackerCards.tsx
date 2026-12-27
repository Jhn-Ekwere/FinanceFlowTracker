import React, { useState } from 'react';
import { CheckCircle2, Clock, Edit3, PiggyBank, Plus, TrendingUp } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/Primitives';
import type { BudgetPlan, BudgetSummary, WealthTransferRecord } from '@/types/finance';
import { formatCurrency, formatShortDate, getTodayISO, toISODate } from '@/utils/finance';

interface WealthTrackerCardsProps {
  budget: BudgetPlan;
  summary: BudgetSummary;
  onUpdate: (updater: (b: BudgetPlan) => BudgetPlan, msg?: string) => void;
  show?: 'both' | 'savings' | 'investments';
}

export function WealthTrackerCards({
  budget,
  summary,
  onUpdate,
  show = 'both',
}: WealthTrackerCardsProps) {
  const fmt = (n: number) => formatCurrency(n, budget.currency);
  const activeCycle =
    budget.paymentCycles.find((c) => c.id === budget.activeCycleId) || budget.paymentCycles[0];

  const [editKind, setEditKind] = useState<'savings' | 'investments' | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editNote, setEditNote] = useState('');

  const [priorKind, setPriorKind] = useState<'savings' | 'investments' | null>(null);
  const [priorAmount, setPriorAmount] = useState('');

  if (!activeCycle) return null;

  const toggleTransfer = (kind: 'savings' | 'investments') => {
    const field = kind === 'savings' ? 'savingsRecord' : 'investmentRecord';
    const planned = kind === 'savings' ? summary.savingsAmount : summary.investmentsAmount;
    const existing = activeCycle[field];
    const nextCompleted = !existing?.completed;
    const today = getTodayISO();

    const nextRecord: WealthTransferRecord = {
      plannedAmount: planned,
      actualAmount: existing?.actualAmount || planned,
      completed: nextCompleted,
      completedDate: nextCompleted ? existing?.completedDate || today : null,
      dueDate: existing?.dueDate || toISODate(activeCycle.year, activeCycle.month, 3),
      note: existing?.note || '',
    };

    onUpdate(
      (b) => ({
        ...b,
        paymentCycles: b.paymentCycles.map((cyc) =>
          cyc.id === activeCycle.id ? { ...cyc, [field]: nextRecord } : cyc
        ),
      }),
      nextCompleted
        ? kind === 'savings'
          ? `Marked ${activeCycle.label} savings (${fmt(nextRecord.actualAmount)}) as saved`
          : `Marked ${activeCycle.label} investment (${fmt(nextRecord.actualAmount)}) as invested`
        : kind === 'savings'
        ? `Marked ${activeCycle.label} savings as not yet saved`
        : `Marked ${activeCycle.label} investment as not yet invested`
    );
  };

  const openEdit = (kind: 'savings' | 'investments') => {
    const field = kind === 'savings' ? 'savingsRecord' : 'investmentRecord';
    const planned = kind === 'savings' ? summary.savingsAmount : summary.investmentsAmount;
    const existing = activeCycle[field];
    const currentAmount = existing?.actualAmount ?? planned;
    setEditKind(kind);
    setEditAmount(currentAmount ? String(currentAmount) : '');
    setEditDate(existing?.completedDate || getTodayISO());
    setEditNote(existing?.note || '');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editKind) return;
    const field = editKind === 'savings' ? 'savingsRecord' : 'investmentRecord';
    const planned = editKind === 'savings' ? summary.savingsAmount : summary.investmentsAmount;
    const existing = activeCycle[field];
    const numeric = Math.max(0, Number(editAmount) || 0);

    const nextRecord: WealthTransferRecord = {
      plannedAmount: planned,
      actualAmount: numeric,
      completed: true,
      completedDate: editDate || getTodayISO(),
      dueDate: existing?.dueDate || toISODate(activeCycle.year, activeCycle.month, 3),
      note: editNote.trim(),
    };

    onUpdate(
      (b) => ({
        ...b,
        paymentCycles: b.paymentCycles.map((cyc) =>
          cyc.id === activeCycle.id ? { ...cyc, [field]: nextRecord } : cyc
        ),
      }),
      editKind === 'savings' ? 'Savings record updated' : 'Investment record updated'
    );
    setEditKind(null);
  };

  const openPriorModal = (kind: 'savings' | 'investments') => {
    const existing = kind === 'savings' ? summary.priorSavings : summary.priorInvestments;
    setPriorKind(kind);
    setPriorAmount(existing ? String(existing) : '');
  };

  const handleSavePrior = (e: React.FormEvent) => {
    e.preventDefault();
    if (!priorKind) return;
    const numeric = Math.max(0, Number(priorAmount) || 0);
    onUpdate(
      (b) => ({
        ...b,
        ...(priorKind === 'savings'
          ? { priorSavings: numeric }
          : { priorInvestments: numeric }),
      }),
      priorKind === 'savings'
        ? 'Previous savings balance updated'
        : 'Previous investments balance updated'
    );
    setPriorKind(null);
  };

  const gridClass =
    show === 'both' ? 'grid grid-cols-1 gap-4 md:grid-cols-2' : 'grid grid-cols-1 gap-4';

  return (
    <>
      <div className={gridClass}>
        {(show === 'both' || show === 'savings') && (
          <Card
            className={
              summary.isSavedThisMonth
                ? 'border-emerald-200 bg-emerald-50/40'
                : 'border-border bg-card'
            }
          >
            <CardContent className="p-4 sm:p-5 space-y-4">
              {/* Row 1: Icon + Title + Status Badge */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                    <PiggyBank className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      Savings · {activeCycle.label}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Planned: <strong className="text-foreground tabular-nums">{fmt(summary.savingsAmount)}</strong>
                    </p>
                  </div>
                </div>

                <Badge variant={summary.isSavedThisMonth ? 'paid' : 'pending'} className="shrink-0">
                  {summary.isSavedThisMonth ? (
                    <>
                      <CheckCircle2 className="h-3 w-3" />
                      Saved
                      {summary.savedDateThisMonth &&
                        ` · ${formatShortDate(summary.savedDateThisMonth)}`}
                    </>
                  ) : (
                    <>
                      <Clock className="h-3 w-3" />
                      Pending
                    </>
                  )}
                </Badge>
              </div>

              {/* Row 2: Symmetrical 2-Column Metrics */}
              <div className="grid grid-cols-2 divide-x divide-border/70 rounded-xl border border-border/70 bg-background/80 py-3">
                <div className="px-3.5">
                  <p className="text-[11px] font-medium text-muted-foreground">Saved This Month</p>
                  <p className="mt-1 text-lg font-bold text-primary tabular-nums">
                    {fmt(summary.savedThisMonth)}
                  </p>
                </div>
                <div className="px-3.5">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Saved So Far ({summary.cyclesSavedCount}{' '}
                    {summary.cyclesSavedCount === 1 ? 'mo' : 'mos'})
                  </p>
                  <p className="mt-1 text-lg font-bold text-foreground tabular-nums">
                    {fmt(summary.totalSavedSoFar)}
                  </p>
                </div>
              </div>

              {/* Row 3: Clean Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant={summary.isSavedThisMonth ? 'secondary' : 'default'}
                    onClick={() => toggleTransfer('savings')}
                  >
                    {summary.isSavedThisMonth ? 'Undo Saved' : 'Mark Saved'}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openEdit('savings')}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => openPriorModal('savings')}
                  className="text-xs text-primary hover:text-primary"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {summary.priorSavings > 0
                    ? `Prior: ${fmt(summary.priorSavings)}`
                    : 'Previous Savings'}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {(show === 'both' || show === 'investments') && (
          <Card
            className={
              summary.isInvestedThisMonth
                ? 'border-indigo-200 bg-indigo-50/40'
                : 'border-border bg-card'
            }
          >
            <CardContent className="p-4 sm:p-5 space-y-4">
              {/* Row 1: Icon + Title + Status Badge */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                    <TrendingUp className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      Investments · {activeCycle.label}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Planned: <strong className="text-foreground tabular-nums">{fmt(summary.investmentsAmount)}</strong>
                    </p>
                  </div>
                </div>

                <Badge variant={summary.isInvestedThisMonth ? 'indigo' : 'pending'} className="shrink-0">
                  {summary.isInvestedThisMonth ? (
                    <>
                      <CheckCircle2 className="h-3 w-3" />
                      Invested
                      {summary.investedDateThisMonth &&
                        ` · ${formatShortDate(summary.investedDateThisMonth)}`}
                    </>
                  ) : (
                    <>
                      <Clock className="h-3 w-3" />
                      Pending
                    </>
                  )}
                </Badge>
              </div>

              {/* Row 2: Symmetrical 2-Column Metrics */}
              <div className="grid grid-cols-2 divide-x divide-border/70 rounded-xl border border-border/70 bg-background/80 py-3">
                <div className="px-3.5">
                  <p className="text-[11px] font-medium text-muted-foreground">Invested This Month</p>
                  <p className="mt-1 text-lg font-bold text-indigo-700 tabular-nums">
                    {fmt(summary.investedThisMonth)}
                  </p>
                </div>
                <div className="px-3.5">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Invested So Far ({summary.cyclesInvestedCount}{' '}
                    {summary.cyclesInvestedCount === 1 ? 'mo' : 'mos'})
                  </p>
                  <p className="mt-1 text-lg font-bold text-foreground tabular-nums">
                    {fmt(summary.totalInvestedSoFar)}
                  </p>
                </div>
              </div>

              {/* Row 3: Clean Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant={summary.isInvestedThisMonth ? 'secondary' : 'default'}
                    onClick={() => toggleTransfer('investments')}
                  >
                    {summary.isInvestedThisMonth ? 'Undo Invested' : 'Mark Invested'}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openEdit('investments')}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => openPriorModal('investments')}
                  className="text-xs text-indigo-700 hover:text-indigo-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {summary.priorInvestments > 0
                    ? `Prior: ${fmt(summary.priorInvestments)}`
                    : 'Previous Invest.'}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <Modal
        open={Boolean(editKind)}
        onClose={() => setEditKind(null)}
        title={
          editKind === 'savings'
            ? `Record Saved Amount · ${activeCycle.label}`
            : `Record Invested Amount · ${activeCycle.label}`
        }
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>
              {editKind === 'savings' ? 'Actual Amount Saved' : 'Actual Amount Invested'}
            </Label>
            <Input
              type="number"
              min={0}
              required
              value={editAmount}
              onChange={(e) => setEditAmount(e.target.value)}
              className="tabular-nums"
            />
          </div>
          <div className="space-y-1.5">
            <Label>{editKind === 'savings' ? 'Date Saved' : 'Date Invested'}</Label>
            <DatePicker value={editDate} onChange={setEditDate} />
          </div>
          <div className="space-y-1.5">
            <Label>Note (Optional)</Label>
            <Input
              type="text"
              placeholder="e.g., Transferred to PiggyVest / Money Market Fund"
              value={editNote}
              onChange={(e) => setEditNote(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEditKind(null)}>
              Cancel
            </Button>
            <Button type="submit">
              {editKind === 'savings' ? 'Save as Saved' : 'Save as Invested'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(priorKind)}
        onClose={() => setPriorKind(null)}
        title={
          priorKind === 'savings'
            ? 'Previous Savings Balance'
            : 'Previous Investments Balance'
        }
      >
        <form onSubmit={handleSavePrior} className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {priorKind === 'savings'
              ? 'Enter the total savings you already had before tracking here. It will be added to your monthly saved totals.'
              : 'Enter the total investments you already had before tracking here. It will be added to your monthly invested totals.'}
          </p>
          <div className="space-y-1.5">
            <Label>
              {priorKind === 'savings'
                ? 'Previous Savings Amount'
                : 'Previous Investments Amount'}
            </Label>
            <Input
              type="number"
              min={0}
              value={priorAmount}
              onChange={(e) => setPriorAmount(e.target.value)}
              className="tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setPriorKind(null)}>
              Cancel
            </Button>
            <Button type="submit">Save Balance</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
