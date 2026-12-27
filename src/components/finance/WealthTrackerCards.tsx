import React, { useState } from 'react';
import { CheckCircle2, Clock, Edit3, PiggyBank, TrendingUp } from 'lucide-react';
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
            <CardContent className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                    <PiggyBank className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-foreground">
                        Savings · {activeCycle.label}
                      </p>
                      <Badge variant={summary.isSavedThisMonth ? 'paid' : 'pending'}>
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
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Planned this month: <strong className="text-foreground">{fmt(summary.savingsAmount)}</strong>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant={summary.isSavedThisMonth ? 'secondary' : 'default'}
                    onClick={() => toggleTransfer('savings')}
                  >
                    {summary.isSavedThisMonth ? 'Undo' : 'Mark Saved'}
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => openEdit('savings')}
                    title="Edit actual saved amount & date"
                  >
                    <Edit3 className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-border/70 bg-background/80 p-3 text-xs">
                <div>
                  <p className="text-muted-foreground">Saved This Month</p>
                  <p className="mt-0.5 text-base font-bold text-primary tabular-nums">
                    {fmt(summary.savedThisMonth)}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">
                    Saved So Far ({summary.cyclesSavedCount}{' '}
                    {summary.cyclesSavedCount === 1 ? 'month' : 'months'})
                  </p>
                  <p className="mt-0.5 text-base font-bold text-foreground tabular-nums">
                    {fmt(summary.totalSavedSoFar)}
                  </p>
                </div>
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
            <CardContent className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                    <TrendingUp className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-foreground">
                        Investments · {activeCycle.label}
                      </p>
                      <Badge variant={summary.isInvestedThisMonth ? 'indigo' : 'pending'}>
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
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Planned this month:{' '}
                      <strong className="text-foreground">{fmt(summary.investmentsAmount)}</strong>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant={summary.isInvestedThisMonth ? 'secondary' : 'default'}
                    onClick={() => toggleTransfer('investments')}
                  >
                    {summary.isInvestedThisMonth ? 'Undo' : 'Mark Invested'}
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => openEdit('investments')}
                    title="Edit actual invested amount & date"
                  >
                    <Edit3 className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-border/70 bg-background/80 p-3 text-xs">
                <div>
                  <p className="text-muted-foreground">Invested This Month</p>
                  <p className="mt-0.5 text-base font-bold text-indigo-700 tabular-nums">
                    {fmt(summary.investedThisMonth)}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">
                    Invested So Far ({summary.cyclesInvestedCount}{' '}
                    {summary.cyclesInvestedCount === 1 ? 'month' : 'months'})
                  </p>
                  <p className="mt-0.5 text-base font-bold text-foreground tabular-nums">
                    {fmt(summary.totalInvestedSoFar)}
                  </p>
                </div>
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
    </>
  );
}
