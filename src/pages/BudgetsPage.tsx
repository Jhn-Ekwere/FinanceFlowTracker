import React, { useState } from 'react';
import { CheckCircle2, Copy, Edit3, FolderPlus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ConfirmDialog, Modal, SectionHeader } from '@/components/ui/Primitives';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { BudgetPlan, CurrencyCode } from '@/types/finance';
import { calculateBudgetSummary, CURRENCIES, formatCurrency, MONTH_NAMES } from '@/utils/finance';

interface BudgetsPageProps {
  budgets: BudgetPlan[];
  activeBudgetId: string;
  defaultCurrency: CurrencyCode;
  emergencyFundMonths: number;
  onSelect: (id: string) => void;
  onCreate: (params: {
    name: string;
    year: number;
    month: number;
    currency: CurrencyCode;
    note: string;
    cloneFromId?: string;
  }) => void;
  onUpdateMeta: (
    id: string,
    updates: Partial<Pick<BudgetPlan, 'name' | 'year' | 'month' | 'currency' | 'note'>>
  ) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  openCreateInitially?: boolean;
  onCloseCreateInitially?: () => void;
}

export function BudgetsPage({
  budgets,
  activeBudgetId,
  defaultCurrency,
  emergencyFundMonths,
  onSelect,
  onCreate,
  onUpdateMeta,
  onDuplicate,
  onDelete,
  openCreateInitially,
  onCloseCreateInitially,
}: BudgetsPageProps) {
  const now = new Date();
  const [modalOpen, setModalOpen] = useState(Boolean(openCreateInitially));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BudgetPlan | null>(null);

  const [name, setName] = useState('');
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [currency, setCurrency] = useState<CurrencyCode>(defaultCurrency);
  const [note, setNote] = useState('');
  const [cloneFromId, setCloneFromId] = useState<string>('NONE');

  const openCreate = () => {
    setEditingId(null);
    setName('');
    setYear(now.getFullYear());
    setMonth(now.getMonth() + 1);
    setCurrency(defaultCurrency);
    setNote('');
    setCloneFromId('NONE');
    setModalOpen(true);
  };

  const openEdit = (b: BudgetPlan) => {
    setEditingId(b.id);
    setName(b.name);
    setYear(b.year);
    setMonth(b.month);
    setCurrency(b.currency);
    setNote(b.note);
    setCloneFromId('NONE');
    setModalOpen(true);
  };

  const handleClose = () => {
    setModalOpen(false);
    onCloseCreateInitially?.();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (editingId) {
      onUpdateMeta(editingId, { name: name.trim(), year, month, currency, note: note.trim() });
    } else {
      onCreate({
        name: name.trim(),
        year,
        month,
        currency,
        note: note.trim(),
        cloneFromId: cloneFromId !== 'NONE' ? cloneFromId : undefined,
      });
    }
    handleClose();
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="My Budgets"
        subtitle="Create, switch between, duplicate, and organize multiple independent monthly or scenario budgets."
        action={
          <Button onClick={openCreate}>
            <FolderPlus className="h-4 w-4" />
            Create Budget
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {budgets.map((b) => {
          const summary = calculateBudgetSummary(b, emergencyFundMonths);
          const isActive = b.id === activeBudgetId;
          return (
            <Card
              key={b.id}
              className={`flex flex-col justify-between transition ${
                isActive ? 'ring-2 ring-primary/70' : 'hover:border-primary/40'
              }`}
            >
              <div>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <CardTitle className="truncate">{b.name}</CardTitle>
                      <p className="mt-1 text-xs font-medium text-muted-foreground">
                        {b.monthLabel} · {CURRENCIES[b.currency]?.name} ({b.currency})
                      </p>
                    </div>
                    {isActive && (
                      <Badge variant="emerald" className="shrink-0">
                        <CheckCircle2 className="h-3 w-3" /> Active
                      </Badge>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="space-y-3">
                  {b.note && <p className="line-clamp-2 text-xs text-muted-foreground">{b.note}</p>}

                  <div className="grid grid-cols-2 gap-3 rounded-xl bg-muted/60 p-3.5 text-xs">
                    <div>
                      <p className="text-muted-foreground">Total Income</p>
                      <p className="mt-0.5 font-bold text-foreground tabular-nums">
                        {formatCurrency(summary.totalIncome, b.currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Essentials</p>
                      <p className="mt-0.5 font-bold text-foreground tabular-nums">
                        {formatCurrency(summary.totalEssentials, b.currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Savings + Inv.</p>
                      <p className="mt-0.5 font-bold text-primary tabular-nums">
                        {formatCurrency(summary.monthlyWealthBuilding, b.currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Remaining</p>
                      <p
                        className={`mt-0.5 font-bold tabular-nums ${
                          summary.remainingBalance >= 0 ? 'text-foreground' : 'text-destructive'
                        }`}
                      >
                        {formatCurrency(summary.remainingBalance, b.currency)}
                      </p>
                    </div>
                  </div>

                  <p className="text-[11px] text-muted-foreground">
                    {b.essentialExpenses.length} expenses · {b.paymentCycles.length} payment cycle
                    {b.paymentCycles.length === 1 ? '' : 's'}
                  </p>
                </CardContent>
              </div>

              <CardFooter className="gap-2 border-t border-border/70 pt-3.5">
                <Button
                  variant={isActive ? 'secondary' : 'default'}
                  size="sm"
                  onClick={() => onSelect(b.id)}
                  disabled={isActive}
                  className="flex-1"
                >
                  {isActive ? 'Currently Active' : 'Switch to Budget'}
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => openEdit(b)}
                  title="Edit budget details"
                >
                  <Edit3 className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => onDuplicate(b.id)}
                  title="Duplicate budget"
                >
                  <Copy className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setDeleteTarget(b)}
                  disabled={budgets.length <= 1}
                  title="Delete budget"
                  className="text-destructive hover:bg-rose-50 hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </CardFooter>
            </Card>
          );
        })}
      </div>

      <Modal
        open={modalOpen}
        onClose={handleClose}
        title={editingId ? 'Edit Budget Details' : 'Create New Budget'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Budget Name</Label>
            <Input
              type="text"
              required
              placeholder="e.g., January 2027 Plan, Side Hustle Budget"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Month</Label>
              <Select value={String(month)} onValueChange={(v) => setMonth(Number(v))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MONTH_NAMES.map((m, idx) => (
                    <SelectItem key={m} value={String(idx + 1)}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Year</Label>
              <Input
                type="number"
                min={2020}
                max={2050}
                value={year}
                onChange={(e) => setYear(Number(e.target.value) || now.getFullYear())}
                className="tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Currency</Label>
            <Select value={currency} onValueChange={(v) => setCurrency(v as CurrencyCode)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.values(CURRENCIES).map((c) => (
                  <SelectItem key={c.code} value={c.code}>
                    {c.symbol} · {c.name} ({c.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {!editingId && (
            <div className="space-y-1.5">
              <Label>Start From Template (Optional)</Label>
              <Select value={cloneFromId} onValueChange={setCloneFromId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">Blank budget (start from scratch)</SelectItem>
                  {budgets.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      Clone "{b.name}" ({b.monthLabel})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Notes</Label>
            <Textarea
              rows={2}
              placeholder="Optional notes about this month's goals or adjustments..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit">{editingId ? 'Save Changes' : 'Create Budget'}</Button>
          </div>
        </form>
      </Modal>
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDelete(deleteTarget.id);
        }}
        title="Delete Budget"
        description={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.name}" (${deleteTarget.monthLabel})? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Budget"
      />
    </div>
  );
}
