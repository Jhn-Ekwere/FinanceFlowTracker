import React, { useState } from 'react';
import { Edit3, Plus, Receipt, RefreshCw, Search, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal, SectionHeader, StatCard } from '@/components/ui/Primitives';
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
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type {
  BudgetPlan,
  BudgetSummary,
  EssentialExpense,
  ExpenseCategory,
  PaymentMode,
} from '@/types/finance';
import { formatCurrency, generateId, getDaysInMonth, toISODate } from '@/utils/finance';

interface ExpensesPageProps {
  budget: BudgetPlan;
  summary: BudgetSummary;
  onUpdate: (updater: (b: BudgetPlan) => BudgetPlan, msg?: string) => void;
}

const CATEGORIES: ExpenseCategory[] = [
  'Transportation',
  'Food & Groceries',
  'Utilities',
  'Personal Care',
  'Connectivity',
  'Housing',
  'Health',
  'Education',
  'Other',
];

export function ExpensesPage({ budget, summary, onUpdate }: ExpensesPageProps) {
  const fmt = (n: number) => formatCurrency(n, budget.currency);

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<EssentialExpense | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Food & Groceries');
  const [amount, setAmount] = useState('');
  const [defaultDueDay, setDefaultDueDay] = useState('5');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('once');
  const [note, setNote] = useState('');

  const filtered = budget.essentialExpenses.filter((e) => {
    const matchCat = catFilter === 'ALL' || e.category === catFilter;
    const matchSearch =
      !search.trim() ||
      e.name.toLowerCase().includes(search.toLowerCase()) ||
      e.category.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  const openAdd = () => {
    setEditing(null);
    setName('');
    setCategory('Food & Groceries');
    setAmount('');
    setDefaultDueDay('5');
    setPaymentMode('once');
    setNote('');
    setModalOpen(true);
  };

  const openEdit = (item: EssentialExpense) => {
    setEditing(item);
    setName(item.name);
    setCategory(item.category);
    setAmount(item.amount ? String(item.amount) : '');
    setDefaultDueDay(String(item.defaultDueDay || 5));
    setPaymentMode(item.paymentMode || 'once');
    setNote(item.note || '');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Math.max(0, Number(amount) || 0);
    const dueDay = Math.min(28, Math.max(1, Number(defaultDueDay) || 1));
    if (!name.trim()) return;

    if (editing) {
      onUpdate(
        (b) => ({
          ...b,
          essentialExpenses: b.essentialExpenses.map((item) =>
            item.id === editing.id
              ? {
                  ...item,
                  name: name.trim(),
                  category,
                  amount: numeric,
                  defaultDueDay: dueDay,
                  paymentMode,
                  note: note.trim(),
                }
              : item
          ),
          paymentCycles: b.paymentCycles.map((cyc) =>
            cyc.id === b.activeCycleId
              ? {
                  ...cyc,
                  expensePayments: cyc.expensePayments.map((p) =>
                    p.expenseId === editing.id
                      ? { ...p, name: name.trim(), category, paymentMode }
                      : p
                  ),
                }
              : cyc
          ),
        }),
        'Essential expense updated'
      );
    } else {
      const next: EssentialExpense = {
        id: generateId('exp'),
        name: name.trim(),
        category,
        amount: numeric,
        defaultDueDay: dueDay,
        paymentMode,
        note: note.trim(),
      };
      onUpdate((b) => {
        const updatedExpenses = [...b.essentialExpenses, next];
        const updatedCycles = b.paymentCycles.map((cyc) => {
          if (cyc.id !== b.activeCycleId) return cyc;
          const lastDay = getDaysInMonth(cyc.year, cyc.month);
          return {
            ...cyc,
            expensePayments: [
              ...cyc.expensePayments,
              {
                id: generateId('pay'),
                expenseId: next.id,
                name: next.name,
                category: next.category,
                amount: next.amount,
                paymentMode: next.paymentMode,
                spendLogs: [],
                periodStart: toISODate(cyc.year, cyc.month, 1),
                periodEnd: toISODate(cyc.year, cyc.month, lastDay),
                dueDate: toISODate(cyc.year, cyc.month, next.defaultDueDay),
                paidDate: null,
                status: 'pending' as const,
                note: next.note || '',
              },
            ],
          };
        });
        return { ...b, essentialExpenses: updatedExpenses, paymentCycles: updatedCycles };
      }, 'Expense added & synced to active checklist');
    }
    setModalOpen(false);
  };

  const handleDelete = (id: string) => {
    onUpdate(
      (b) => ({ ...b, essentialExpenses: b.essentialExpenses.filter((e) => e.id !== id) }),
      'Expense removed'
    );
  };

  const syncAmountsToActiveCycle = () => {
    onUpdate((b) => {
      const expMap = new Map(b.essentialExpenses.map((e) => [e.id, e]));
      const updatedCycles = b.paymentCycles.map((cyc) => {
        if (cyc.id !== b.activeCycleId) return cyc;
        const existingIds = new Set(cyc.expensePayments.map((p) => p.expenseId).filter(Boolean));
        const updatedPayments = cyc.expensePayments.map((p) => {
          if (p.expenseId && expMap.has(p.expenseId) && p.status !== 'paid') {
            const exp = expMap.get(p.expenseId)!;
            return {
              ...p,
              name: exp.name,
              category: exp.category,
              amount: exp.amount,
              paymentMode: exp.paymentMode || 'once',
            };
          }
          return p;
        });
        const lastDay = getDaysInMonth(cyc.year, cyc.month);
        const missing = b.essentialExpenses
          .filter((e) => !existingIds.has(e.id))
          .map((e) => ({
            id: generateId('pay'),
            expenseId: e.id,
            name: e.name,
            category: e.category,
            amount: e.amount,
            paymentMode: e.paymentMode || 'once',
            spendLogs: [],
            periodStart: toISODate(cyc.year, cyc.month, 1),
            periodEnd: toISODate(cyc.year, cyc.month, lastDay),
            dueDate: toISODate(cyc.year, cyc.month, e.defaultDueDay || 5),
            paidDate: null,
            status: 'pending' as const,
            note: e.note || '',
          }));
        return { ...cyc, expensePayments: [...updatedPayments, ...missing] };
      });
      return { ...b, paymentCycles: updatedCycles };
    }, 'Synced expenses to active payment cycle');
  };

  const pctOfIncome =
    summary.totalIncome > 0
      ? ((summary.totalEssentials / summary.totalIncome) * 100).toFixed(1)
      : '0.0';

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Essential Monthly Expenses"
        subtitle="Manage recurring monthly bills, categories, and default due days."
        action={
          <>
            <Button variant="outline" onClick={syncAmountsToActiveCycle}>
              <RefreshCw className="h-4 w-4" />
              Sync to Checklist
            </Button>
            <Button onClick={openAdd}>
              <Plus className="h-4 w-4" />
              Add Expense
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <StatCard
          label="Total Essential Expenses"
          value={fmt(summary.totalEssentials)}
          subtext={`${pctOfIncome}% of total monthly income`}
          icon={<Receipt className="h-5 w-5" />}
          tone="teal"
        />
        <StatCard
          label="Active Expense Items"
          value={String(budget.essentialExpenses.length)}
          subtext="Recurring monthly commitments"
          tone="slate"
        />
        <StatCard
          label="3-Month Emergency Baseline"
          value={fmt(summary.totalEssentials * 3)}
          subtext="3× your essential monthly expenses"
          tone="emerald"
        />
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border/70 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search expenses..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={catFilter} onValueChange={setCatFilter}>
            <SelectTrigger className="w-full sm:w-[200px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Categories</SelectItem>
              {CATEGORIES.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-6">Expense</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Payment Style</TableHead>
                <TableHead>Default Due Day</TableHead>
                <TableHead>Share</TableHead>
                <TableHead className="text-right">Monthly Budget</TableHead>
                <TableHead className="pr-6 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                    No essential expenses match your filter.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((item) => {
                  const share =
                    summary.totalEssentials > 0
                      ? ((item.amount / summary.totalEssentials) * 100).toFixed(1)
                      : '0.0';
                  return (
                    <TableRow key={item.id}>
                      <TableCell className="pl-6">
                        <p className="font-medium text-foreground">{item.name}</p>
                        {item.note && (
                          <p className="mt-0.5 text-xs text-muted-foreground">{item.note}</p>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="neutral">{item.category}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={item.paymentMode === 'bits' ? 'partial' : 'neutral'}>
                          {item.paymentMode === 'bits' ? 'Paid in bits' : 'Paid at once'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground tabular-nums">
                        Day {item.defaultDueDay || 1} of month
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground tabular-nums">
                        {share}%
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {fmt(item.amount)}
                      </TableCell>
                      <TableCell className="pr-6 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button variant="ghost" size="icon" onClick={() => openEdit(item)}>
                            <Edit3 className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(item.id)}
                            className="text-destructive hover:bg-rose-50 hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={5} className="pl-6 font-bold">
                  Total Essential Monthly Expenses
                </TableCell>
                <TableCell className="text-right font-bold tabular-nums">
                  {fmt(summary.totalEssentials)}
                </TableCell>
                <TableCell />
              </TableRow>
            </TableFooter>
          </Table>
        </CardContent>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Essential Expense' : 'Add Essential Expense'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Expense Name</Label>
            <Input
              type="text"
              required
              placeholder="e.g., Groceries, Electricity, Rent"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select value={category} onValueChange={(v) => setCategory(v as ExpenseCategory)}>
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
              <Label>Default Due Day (1–28)</Label>
              <Input
                type="number"
                min={1}
                max={28}
                value={defaultDueDay}
                onChange={(e) => setDefaultDueDay(e.target.value)}
                className="tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Monthly Budget Amount</Label>
              <Input
                type="number"
                min={0}
                required
                placeholder="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Payment Style</Label>
              <Select
                value={paymentMode}
                onValueChange={(v) => setPaymentMode(v as PaymentMode)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="once">Paid at once</SelectItem>
                  <SelectItem value="bits">Paid in bits (spending log)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Notes (Optional)</Label>
            <Input
              type="text"
              placeholder="e.g., Updated from ₦20,000 to ₦25,700"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editing ? 'Save Changes' : 'Add Expense'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
