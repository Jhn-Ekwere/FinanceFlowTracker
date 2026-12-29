import React, { useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Edit3,
  ListPlus,
  Plus,
  Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { WealthTrackerCards } from '@/components/finance/WealthTrackerCards';
import { ExpenseSpendingLogPage } from '@/pages/ExpenseSpendingLogPage';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { DatePicker, DateRangePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal, SectionHeader, StatCard } from '@/components/ui/Primitives';
import { Progress } from '@/components/ui/progress';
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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type {
  BudgetPlan,
  BudgetSummary,
  ExpenseCategory,
  ExpensePaymentRecord,
  ExpenseSpendEntry,
  PaymentMode,
  PaymentStatus,
} from '@/types/finance';
import {
  buildPaymentCycleFromBudget,
  formatCurrency,
  formatPeriodRange,
  formatShortDate,
  generateId,
  getDaysInMonth,
  getEffectivePaymentStatus,
  getPaymentSpentAmount,
  getTodayISO,
  MONTH_NAMES,
  toISODate,
} from '@/utils/finance';

interface ChecklistPageProps {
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

export function ChecklistPage({ budget, summary, onUpdate }: ChecklistPageProps) {
  const fmt = (n: number) => formatCurrency(n, budget.currency);

  const activeCycle =
    budget.paymentCycles.find((c) => c.id === budget.activeCycleId) || budget.paymentCycles[0];

  const [statusFilter, setStatusFilter] = useState<'all' | PaymentStatus>('all');

  const [cycleModalOpen, setCycleModalOpen] = useState(false);
  const nextDefaultMonth = activeCycle ? (activeCycle.month === 12 ? 1 : activeCycle.month + 1) : 1;
  const nextDefaultYear = activeCycle
    ? activeCycle.month === 12
      ? activeCycle.year + 1
      : activeCycle.year
    : new Date().getFullYear();
  const [newCycleMonth, setNewCycleMonth] = useState(nextDefaultMonth);
  const [newCycleYear, setNewCycleYear] = useState(nextDefaultYear);

  const [recordModalOpen, setRecordModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<ExpensePaymentRecord | null>(null);
  const [rName, setRName] = useState('');
  const [rCategory, setRCategory] = useState<ExpenseCategory>('Utilities');
  const [rPaymentMode, setRPaymentMode] = useState<PaymentMode>('once');
  const [rAmount, setRAmount] = useState('');
  const [rPeriodStart, setRPeriodStart] = useState('');
  const [rPeriodEnd, setRPeriodEnd] = useState('');
  const [rDueDate, setRDueDate] = useState('');
  const [rStatus, setRStatus] = useState<'paid' | 'pending'>('pending');
  const [rPaidDate, setRPaidDate] = useState('');
  const [rNote, setRNote] = useState('');

  // Spending Log Page state (for expenses paid in bits, e.g. Groceries)
  const [spendPagePaymentId, setSpendPagePaymentId] = useState<string | null>(null);

  const payments = activeCycle?.expensePayments || [];
  const activeSpendRecord =
    payments.find((p) => p.id === spendPagePaymentId) || null;
  const totalDue = payments.reduce((s, p) => s + p.amount, 0);
  const paidItems = payments.filter((p) => getEffectivePaymentStatus(p) === 'paid');
  const pendingItems = payments.filter(
    (p) =>
      getEffectivePaymentStatus(p) === 'pending' ||
      getEffectivePaymentStatus(p) === 'partial'
  );
  const overdueItems = payments.filter((p) => getEffectivePaymentStatus(p) === 'overdue');

  const paidAmount = payments.reduce((s, p) => s + getPaymentSpentAmount(p), 0);
  const unpaidAmount = Math.max(0, totalDue - paidAmount);

  const filteredPayments = payments.filter((p) => {
    if (statusFilter === 'all') return true;
    return getEffectivePaymentStatus(p) === statusFilter;
  });

  const handleSelectCycle = (cycleId: string) => {
    onUpdate((b) => ({ ...b, activeCycleId: cycleId }));
  };

  const handleCreateCycle = (e: React.FormEvent) => {
    e.preventDefault();
    const newCycle = buildPaymentCycleFromBudget(budget, summary, newCycleYear, newCycleMonth);
    onUpdate(
      (b) => ({
        ...b,
        paymentCycles: [newCycle, ...b.paymentCycles],
        activeCycleId: newCycle.id,
      }),
      `Created ${newCycle.label} payment cycle`
    );
    setCycleModalOpen(false);
  };

  const togglePaymentStatus = (record: ExpensePaymentRecord) => {
    const nextStatus = record.status === 'paid' ? 'pending' : 'paid';
    const nextPaidDate = nextStatus === 'paid' ? getTodayISO() : null;

    onUpdate(
      (b) => ({
        ...b,
        paymentCycles: b.paymentCycles.map((cyc) =>
          cyc.id === activeCycle.id
            ? {
                ...cyc,
                expensePayments: cyc.expensePayments.map((p) =>
                  p.id === record.id
                    ? { ...p, status: nextStatus, paidDate: nextPaidDate }
                    : p
                ),
              }
            : cyc
        ),
      }),
      nextStatus === 'paid' ? `Marked "${record.name}" as paid` : `Marked "${record.name}" as pending`
    );
  };

  const openAddRecord = () => {
    const y = activeCycle?.year || new Date().getFullYear();
    const m = activeCycle?.month || new Date().getMonth() + 1;
    const lastDay = getDaysInMonth(y, m);
    setEditingRecord(null);
    setRName('');
    setRCategory('Utilities');
    setRPaymentMode('once');
    setRAmount('');
    setRPeriodStart(toISODate(y, m, 1));
    setRPeriodEnd(toISODate(y, m, lastDay));
    setRDueDate(toISODate(y, m, 5));
    setRStatus('pending');
    setRPaidDate('');
    setRNote('');
    setRecordModalOpen(true);
  };

  const openEditRecord = (rec: ExpensePaymentRecord) => {
    setEditingRecord(rec);
    setRName(rec.name);
    setRCategory(rec.category);
    setRPaymentMode(rec.paymentMode || 'once');
    setRAmount(rec.amount ? String(rec.amount) : '');
    setRPeriodStart(rec.periodStart);
    setRPeriodEnd(rec.periodEnd);
    setRDueDate(rec.dueDate);
    setRStatus(rec.status);
    setRPaidDate(rec.paidDate || '');
    setRNote(rec.note || '');
    setRecordModalOpen(true);
  };

  const handleSaveRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rName.trim() || !activeCycle) return;

    const payload: Omit<ExpensePaymentRecord, 'id'> = {
      expenseId: editingRecord?.expenseId,
      name: rName.trim(),
      category: rCategory,
      paymentMode: rPaymentMode,
      spendLogs: editingRecord?.spendLogs || [],
      amount: Math.max(0, Number(rAmount) || 0),
      periodStart: rPeriodStart,
      periodEnd: rPeriodEnd,
      dueDate: rDueDate,
      status: rStatus,
      paidDate: rStatus === 'paid' ? rPaidDate || getTodayISO() : null,
      note: rNote.trim(),
    };

    onUpdate(
      (b) => ({
        ...b,
        paymentCycles: b.paymentCycles.map((cyc) => {
          if (cyc.id !== activeCycle.id) return cyc;
          if (editingRecord) {
            return {
              ...cyc,
              expensePayments: cyc.expensePayments.map((p) =>
                p.id === editingRecord.id ? { ...p, ...payload } : p
              ),
            };
          }
          return {
            ...cyc,
            expensePayments: [...cyc.expensePayments, { id: generateId('pay'), ...payload }],
          };
        }),
      }),
      editingRecord ? 'Payment record updated' : 'Payment record added'
    );
    setRecordModalOpen(false);
  };

  const handleDeleteRecord = (id: string) => {
    if (!activeCycle) return;
    onUpdate(
      (b) => ({
        ...b,
        paymentCycles: b.paymentCycles.map((cyc) =>
          cyc.id === activeCycle.id
            ? { ...cyc, expensePayments: cyc.expensePayments.filter((p) => p.id !== id) }
            : cyc
        ),
      }),
      'Payment record deleted'
    );
  };

  const handleAddSpendEntry = (payload: Omit<ExpenseSpendEntry, 'id'>) => {
    if (!activeCycle || !activeSpendRecord) return;
    const entry: ExpenseSpendEntry = {
      id: generateId('spd'),
      ...payload,
    };

    onUpdate(
      (b) => ({
        ...b,
        paymentCycles: b.paymentCycles.map((cyc) => {
          if (cyc.id !== activeCycle.id) return cyc;
          return {
            ...cyc,
            expensePayments: cyc.expensePayments.map((p) => {
              if (p.id !== activeSpendRecord.id) return p;
              const nextLogs = [entry, ...(p.spendLogs || [])];
              const totalSpent = nextLogs.reduce((s, x) => s + x.amount, 0);
              const reachedBudget = p.amount > 0 && totalSpent >= p.amount;
              return {
                ...p,
                paymentMode: 'bits',
                spendLogs: nextLogs,
                status: reachedBudget ? 'paid' : p.status,
                paidDate: reachedBudget ? entry.date : p.paidDate,
              };
            }),
          };
        }),
      }),
      `Logged ${fmt(entry.amount)} under ${activeSpendRecord.name}`
    );
  };

  const handleDeleteSpendEntry = (paymentId: string, entryId: string) => {
    if (!activeCycle) return;
    onUpdate(
      (b) => ({
        ...b,
        paymentCycles: b.paymentCycles.map((cyc) => {
          if (cyc.id !== activeCycle.id) return cyc;
          return {
            ...cyc,
            expensePayments: cyc.expensePayments.map((p) => {
              if (p.id !== paymentId) return p;
              const nextLogs = (p.spendLogs || []).filter((x) => x.id !== entryId);
              const totalSpent = nextLogs.reduce((s, x) => s + x.amount, 0);
              const reachedBudget = p.amount > 0 && totalSpent >= p.amount;
              return {
                ...p,
                spendLogs: nextLogs,
                status: reachedBudget ? 'paid' : 'pending',
                paidDate: reachedBudget ? p.paidDate : null,
              };
            }),
          };
        }),
      }),
      'Spending entry removed'
    );
  };

  const toggleActionItem = (actionId: string) => {
    if (!activeCycle) return;
    onUpdate((b) => ({
      ...b,
      paymentCycles: b.paymentCycles.map((cyc) =>
        cyc.id === activeCycle.id
          ? {
              ...cyc,
              actionItems: cyc.actionItems.map((a) =>
                a.id === actionId
                  ? {
                      ...a,
                      completed: !a.completed,
                      completedDate: !a.completed ? getTodayISO() : null,
                    }
                  : a
              ),
            }
          : cyc
      ),
    }));
  };

  // Render full dedicated Spending Log page when a paid-in-bits expense is opened
  if (activeSpendRecord && activeCycle) {
    return (
      <ExpenseSpendingLogPage
        record={activeSpendRecord}
        cycleLabel={activeCycle.label}
        currency={budget.currency}
        onBack={() => setSpendPagePaymentId(null)}
        onAddEntry={handleAddSpendEntry}
        onDeleteEntry={(entryId) => handleDeleteSpendEntry(activeSpendRecord.id, entryId)}
      />
    );
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Dated Monthly Payment Checklist"
        subtitle="Track coverage periods, due dates, actual payment dates, and preserve past monthly cycles."
        action={
          <>
            <Select value={activeCycle?.id || ''} onValueChange={handleSelectCycle}>
              <SelectTrigger className="w-[230px] font-semibold">
                <SelectValue placeholder="Select cycle" />
              </SelectTrigger>
              <SelectContent>
                {budget.paymentCycles.map((cyc) => (
                  <SelectItem key={cyc.id} value={cyc.id}>
                    {cyc.label} ({cyc.expensePayments.filter((p) => p.status === 'paid').length}/
                    {cyc.expensePayments.length} paid)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              onClick={() => {
                setNewCycleMonth(nextDefaultMonth);
                setNewCycleYear(nextDefaultYear);
                setCycleModalOpen(true);
              }}
            >
              <CalendarPlus className="h-4 w-4" />
              New Monthly Cycle
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label={`Total Cycle Due (${activeCycle?.label})`}
          value={fmt(totalDue)}
          subtext={`${payments.length} scheduled expenses`}
          icon={<Calendar className="h-5 w-5" />}
          tone="slate"
        />
        <StatCard
          label="Paid So Far"
          value={fmt(paidAmount)}
          subtext={`${paidItems.length} of ${payments.length} items completed`}
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="emerald"
        />
        <StatCard
          label="Remaining to Pay"
          value={fmt(unpaidAmount)}
          subtext={`${pendingItems.length} pending`}
          icon={<Clock className="h-5 w-5" />}
          tone="amber"
        />
        <StatCard
          label="Overdue Payments"
          value={String(overdueItems.length)}
          subtext={
            overdueItems.length > 0
              ? `${fmt(overdueItems.reduce((s, x) => s + x.amount, 0))} past due date`
              : 'All due dates on track'
          }
          icon={<AlertTriangle className="h-5 w-5" />}
          tone={overdueItems.length > 0 ? 'rose' : 'teal'}
        />
      </div>

      {/* Savings & Investments Execution Tracker */}
      <WealthTrackerCards budget={budget} summary={summary} onUpdate={onUpdate} />

      <Card className="overflow-hidden">
        <CardHeader className="flex flex-col gap-3 border-b border-border/70 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>
              Essential Expenses Payment Schedule · {activeCycle?.label}
            </CardTitle>
            <CardDescription>
              Mark expenses paid with today's date, or edit coverage periods and due dates.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Tabs
              value={statusFilter}
              onValueChange={(v) => setStatusFilter(v as 'all' | PaymentStatus)}
            >
              <TabsList>
                <TabsTrigger value="all">All</TabsTrigger>
                <TabsTrigger value="pending">Pending</TabsTrigger>
                <TabsTrigger value="partial">In Bits</TabsTrigger>
                <TabsTrigger value="overdue">Overdue</TabsTrigger>
                <TabsTrigger value="paid">Paid</TabsTrigger>
              </TabsList>
            </Tabs>
            <Button variant="outline" size="sm" onClick={openAddRecord}>
              <Plus className="h-3.5 w-3.5" />
              Add Item
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-6">Expense</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Period Covered</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Paid Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="pr-6 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredPayments.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                    No payment records in this view.
                  </TableCell>
                </TableRow>
              ) : (
                filteredPayments.map((rec) => {
                  const effStatus = getEffectivePaymentStatus(rec);
                  const isBits = rec.paymentMode === 'bits';
                  const spent = getPaymentSpentAmount(rec);
                  const pct =
                    rec.amount > 0 ? Math.min(100, Math.round((spent / rec.amount) * 100)) : 0;
                  const logCount = (rec.spendLogs || []).length;

                  return (
                    <TableRow key={rec.id}>
                      <TableCell className="pl-6">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isBits ? (
                            <button
                              type="button"
                              onClick={() => setSpendPagePaymentId(rec.id)}
                              className="text-left font-semibold text-foreground hover:text-primary hover:underline cursor-pointer"
                            >
                              {rec.name}
                            </button>
                          ) : (
                            <p className="font-semibold text-foreground">{rec.name}</p>
                          )}
                          {isBits && (
                            <Badge variant="partial" className="text-[10px]">
                              In bits · {logCount} {logCount === 1 ? 'log' : 'logs'}
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {rec.category}
                          {rec.note ? ` · ${rec.note}` : ''}
                        </p>
                        {isBits && (
                          <div className="mt-1.5 max-w-[200px] space-y-1">
                            <Progress value={pct} className="h-1.5" />
                            <p className="text-[11px] text-muted-foreground tabular-nums">
                              Spent {fmt(spent)} / {fmt(rec.amount)} ({pct}%)
                            </p>
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {fmt(rec.amount)}
                      </TableCell>
                      <TableCell className="text-xs font-medium whitespace-nowrap">
                        {formatPeriodRange(rec.periodStart, rec.periodEnd)}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                        {formatShortDate(rec.dueDate)}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                        {formatShortDate(rec.paidDate)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={effStatus}>
                          {effStatus === 'paid' && <CheckCircle2 className="h-3 w-3" />}
                          {effStatus === 'overdue' && <AlertTriangle className="h-3 w-3" />}
                          {(effStatus === 'pending' || effStatus === 'partial') && (
                            <Clock className="h-3 w-3" />
                          )}
                          {effStatus === 'partial'
                            ? 'In Progress'
                            : effStatus.charAt(0).toUpperCase() + effStatus.slice(1)}
                        </Badge>
                      </TableCell>
                      <TableCell className="pr-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {isBits ? (
                            <Button
                              size="sm"
                              variant={effStatus === 'paid' ? 'secondary' : 'default'}
                              onClick={() => setSpendPagePaymentId(rec.id)}
                            >
                              <ListPlus className="h-3.5 w-3.5" />
                              Spending Log
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant={rec.status === 'paid' ? 'secondary' : 'default'}
                              onClick={() => togglePaymentStatus(rec)}
                            >
                              {rec.status === 'paid' ? 'Undo' : 'Mark Paid'}
                            </Button>
                          )}
                          <Button variant="ghost" size="icon" onClick={() => openEditRecord(rec)}>
                            <Edit3 className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDeleteRecord(rec.id)}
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
          </Table>
        </CardContent>
      </Card>

      {activeCycle && activeCycle.actionItems.length > 0 && (
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-border/70">
            <CardTitle>Monthly Financial Action Checklist · {activeCycle.label}</CardTitle>
            <CardDescription>
              Core monthly money-flow milestones (income receipt, transfers, and allocations).
            </CardDescription>
          </CardHeader>
          <div className="divide-y divide-border/70">
            {activeCycle.actionItems.map((item) => (
              <div
                key={item.id}
                onClick={() => toggleActionItem(item.id)}
                className="flex cursor-pointer items-center justify-between gap-4 px-6 py-3.5 transition-colors hover:bg-muted/40"
              >
                <div className="flex items-center gap-3.5">
                  <Checkbox
                    checked={item.completed}
                    onCheckedChange={() => toggleActionItem(item.id)}
                    onClick={(e) => e.stopPropagation()}
                  />
                  <div>
                    <p
                      className={`text-sm font-medium ${
                        item.completed
                          ? 'text-muted-foreground line-through'
                          : 'text-foreground'
                      }`}
                    >
                      {item.label}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Target date: {formatShortDate(item.dueDate)}
                      {item.completedDate && ` · Completed ${formatShortDate(item.completedDate)}`}
                    </p>
                  </div>
                </div>
                <Badge variant={item.completed ? 'paid' : 'pending'}>
                  {item.completed ? 'Done' : 'Pending'}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Modal
        open={cycleModalOpen}
        onClose={() => setCycleModalOpen(false)}
        title="Start New Monthly Payment Cycle"
      >
        <form onSubmit={handleCreateCycle} className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Creates a brand-new dated payment schedule from your current Essential Expenses and
            budget allocations. Previous months remain saved in history.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Month</Label>
              <Select
                value={String(newCycleMonth)}
                onValueChange={(v) => setNewCycleMonth(Number(v))}
              >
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
                value={newCycleYear}
                onChange={(e) => setNewCycleYear(Number(e.target.value))}
                className="tabular-nums"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCycleModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Cycle</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={recordModalOpen}
        onClose={() => setRecordModalOpen(false)}
        title={editingRecord ? 'Edit Payment Record & Dates' : 'Add Dated Payment Item'}
      >
        <form onSubmit={handleSaveRecord} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 sm:col-span-1 space-y-1.5">
              <Label>Expense Name</Label>
              <Input
                type="text"
                required
                value={rName}
                onChange={(e) => setRName(e.target.value)}
              />
            </div>
            <div className="col-span-2 sm:col-span-1 space-y-1.5">
              <Label>Category</Label>
              <Select value={rCategory} onValueChange={(v) => setRCategory(v as ExpenseCategory)}>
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
          </div>

          <div className="grid grid-cols-2 gap-3">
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
              <Label>Payment Style</Label>
              <Select
                value={rPaymentMode}
                onValueChange={(v) => setRPaymentMode(v as PaymentMode)}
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
            <Label>Status</Label>
            <Select
              value={rStatus}
              onValueChange={(v) => {
                const next = v as 'paid' | 'pending';
                setRStatus(next);
                if (next === 'paid' && !rPaidDate) setRPaidDate(getTodayISO());
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="paid">Paid</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Period Covered (Start – End)</Label>
            <DateRangePicker
              startDate={rPeriodStart}
              endDate={rPeriodEnd}
              onChange={(start, end) => {
                setRPeriodStart(start);
                setRPeriodEnd(end);
              }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Due Date</Label>
              <DatePicker
                value={rDueDate}
                onChange={setRDueDate}
                placeholder="Select due date"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Paid Date {rStatus === 'pending' && '(Optional)'}</Label>
              <DatePicker
                value={rPaidDate}
                onChange={setRPaidDate}
                disabled={rStatus === 'pending'}
                placeholder="Select paid date"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Notes</Label>
            <Input
              type="text"
              placeholder="Receipt ref, payment method, etc."
              value={rNote}
              onChange={(e) => setRNote(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setRecordModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Payment</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
