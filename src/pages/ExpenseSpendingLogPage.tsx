import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Plus,
  Receipt,
  Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { StatCard } from '@/components/ui/Primitives';
import { Progress } from '@/components/ui/progress';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { CurrencyCode, ExpensePaymentRecord, ExpenseSpendEntry } from '@/types/finance';
import {
  formatCurrency,
  formatPeriodRange,
  formatShortDate,
  getEffectivePaymentStatus,
  getPaymentSpentAmount,
  getTodayISO,
} from '@/utils/finance';

interface ExpenseSpendingLogPageProps {
  record: ExpensePaymentRecord;
  cycleLabel: string;
  currency: CurrencyCode;
  onBack: () => void;
  onAddEntry: (entry: Omit<ExpenseSpendEntry, 'id'>) => void;
  onDeleteEntry: (entryId: string) => void;
}

export function ExpenseSpendingLogPage({
  record,
  cycleLabel,
  currency,
  onBack,
  onAddEntry,
  onDeleteEntry,
}: ExpenseSpendingLogPageProps) {
  const fmt = (n: number) => formatCurrency(n, currency);

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [note, setNote] = useState('');

  const spent = getPaymentSpentAmount(record);
  const remaining = record.amount - spent;
  const pct =
    record.amount > 0 ? Math.min(100, Math.round((spent / record.amount) * 100)) : 0;
  const logs = record.spendLogs || [];
  const effStatus = getEffectivePaymentStatus(record);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const numeric = Math.max(0, Number(amount) || 0);
    if (numeric <= 0) return;

    onAddEntry({
      title: title.trim(),
      amount: numeric,
      date: date || getTodayISO(),
      note: note.trim(),
    });

    setTitle('');
    setAmount('');
    setNote('');
  };

  return (
    <div className="space-y-6">
      {/* Back navigation + Header */}
      <div className="space-y-3">
        <Button variant="ghost" size="sm" onClick={onBack} className="-ml-2 text-muted-foreground">
          <ArrowLeft className="h-4 w-4" />
          Back to Payment Checklist
        </Button>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                {record.name} · Spending Log
              </h1>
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
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {cycleLabel} · {record.category} · Period{' '}
              {formatPeriodRange(record.periodStart, record.periodEnd)} · Due{' '}
              {formatShortDate(record.dueDate)}
            </p>
          </div>
        </div>
      </div>

      {/* 4 Compact KPI StatCards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Monthly Budget"
          value={fmt(record.amount)}
          subtext="Planned limit for this cycle"
          icon={<Receipt className="h-5 w-5" />}
          tone="slate"
        />
        <StatCard
          label="Spent So Far"
          value={fmt(spent)}
          subtext={`${pct}% of budget used`}
          tone="emerald"
        />
        <StatCard
          label={remaining >= 0 ? 'Remaining' : 'Over Budget'}
          value={fmt(Math.abs(remaining))}
          subtext={remaining >= 0 ? 'Left to spend this month' : 'Exceeded monthly budget'}
          tone={remaining >= 0 ? 'teal' : 'rose'}
        />
        <StatCard
          label="Purchases Logged"
          value={String(logs.length)}
          subtext={logs.length === 1 ? '1 entry recorded' : `${logs.length} entries recorded`}
          tone="amber"
        />
      </div>

      {/* Budget Progress Bar */}
      <Card>
        <CardContent className="p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-muted-foreground">{record.name} Budget Utilization</span>
            <span className={remaining < 0 ? 'text-destructive' : 'text-primary'}>{pct}%</span>
          </div>
          <Progress
            value={pct}
            className="h-3"
            indicatorClassName={remaining < 0 ? 'bg-destructive' : undefined}
          />
          <div className="flex items-center justify-between text-xs text-muted-foreground tabular-nums">
            <span>Spent: {fmt(spent)}</span>
            <span>Budget: {fmt(record.amount)}</span>
          </div>
        </CardContent>
      </Card>

      {/* Main Content: Add Purchase Form + Purchase History Table */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5 h-fit">
          <CardHeader>
            <CardTitle>Log New Purchase</CardTitle>
            <CardDescription>
              Every spend is automatically deducted from your Balance After Deductions.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label>Item / Description</Label>
                <Input
                  type="text"
                  required
                  placeholder="e.g., Rice & beans, Market run, Bread & eggs"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Amount</Label>
                  <Input
                    type="number"
                    min={1}
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Date</Label>
                  <DatePicker value={date} onChange={setDate} />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Note (Optional)</Label>
                <Input
                  type="text"
                  placeholder="Store, vendor, or receipt note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>

              <Button type="submit" className="w-full">
                <Plus className="h-4 w-4" />
                Add Spend
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7 overflow-hidden">
          <CardHeader className="border-b border-border/70">
            <CardTitle>Spending History ({logs.length})</CardTitle>
            <CardDescription>All purchases recorded for {record.name} in {cycleLabel}.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-6">Item</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="pr-6 text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-12 text-center text-muted-foreground">
                      No purchases logged yet for {record.name}. Add your first spend on the left.
                    </TableCell>
                  </TableRow>
                ) : (
                  logs.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell className="pl-6">
                        <p className="font-medium text-foreground">{entry.title}</p>
                        {entry.note && (
                          <p className="text-xs text-muted-foreground">{entry.note}</p>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                        {formatShortDate(entry.date)}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {fmt(entry.amount)}
                      </TableCell>
                      <TableCell className="pr-6 text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => onDeleteEntry(entry.id)}
                          className="text-destructive hover:bg-rose-50 hover:text-destructive"
                          aria-label="Delete purchase"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
              {logs.length > 0 && (
                <TableFooter>
                  <TableRow>
                    <TableCell colSpan={2} className="pl-6 font-bold">
                      Total Spent
                    </TableCell>
                    <TableCell className="text-right font-bold tabular-nums">
                      {fmt(spent)}
                    </TableCell>
                    <TableCell />
                  </TableRow>
                </TableFooter>
              )}
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
