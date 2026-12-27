import React, { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Edit3,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import type {
  BudgetPlan,
  BudgetSummary,
  EmergencyFundLog,
  WealthTransferRecord,
} from '@/types/finance';
import {
  formatCurrency,
  formatShortDate,
  generateId,
  getTodayISO,
  toISODate,
} from '@/utils/finance';

interface EmergencyFundPageProps {
  budget: BudgetPlan;
  summary: BudgetSummary;
  emergencyFundMonths: number;
  onUpdate: (updater: (b: BudgetPlan) => BudgetPlan, msg?: string) => void;
}

export function EmergencyFundPage({
  budget,
  summary,
  emergencyFundMonths,
  onUpdate,
}: EmergencyFundPageProps) {
  const fmt = (n: number) => formatCurrency(n, budget.currency);
  const activeCycle =
    budget.paymentCycles.find((c) => c.id === budget.activeCycleId) || budget.paymentCycles[0];

  const emergencyRule = budget.emergencyFundRule || { mode: 'fixed' as const, value: 0 };
  const logs = budget.emergencyFundLogs || [];

  const emergencyPct =
    summary.emergencyFundTarget > 0
      ? Math.min(100, Math.round((summary.emergencyFundCurrent / summary.emergencyFundTarget) * 100))
      : 0;
  const remainingToTarget = Math.max(0, summary.emergencyFundTarget - summary.emergencyFundCurrent);
  const monthsToTarget =
    summary.emergencyFundMonthly > 0 && remainingToTarget > 0
      ? Math.ceil(remainingToTarget / summary.emergencyFundMonthly)
      : null;

  // Edit actual funded amount modal
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editAmount, setEditAmount] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editNote, setEditNote] = useState('');

  // Prior emergency balance modal
  const [priorModalOpen, setPriorModalOpen] = useState(false);
  const [priorAmount, setPriorAmount] = useState('');

  // Deposit / Withdrawal log modal
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [logTitle, setLogTitle] = useState('');
  const [logType, setLogType] = useState<'deposit' | 'withdrawal'>('deposit');
  const [logAmount, setLogAmount] = useState('');
  const [logDate, setLogDate] = useState(getTodayISO());
  const [logNote, setLogNote] = useState('');

  const markFunded = () => {
    if (!activeCycle || activeCycle.emergencyFundRecord?.completed) return;
    const planned = summary.emergencyFundMonthly;
    const today = getTodayISO();
    const nextRecord: WealthTransferRecord = {
      plannedAmount: planned,
      actualAmount: planned,
      completed: true,
      completedDate: today,
      dueDate:
        activeCycle.emergencyFundRecord?.dueDate ||
        toISODate(activeCycle.year, activeCycle.month, 3),
      note: activeCycle.emergencyFundRecord?.note || '',
    };

    onUpdate(
      (b) => ({
        ...b,
        paymentCycles: b.paymentCycles.map((cyc) =>
          cyc.id === activeCycle.id ? { ...cyc, emergencyFundRecord: nextRecord } : cyc
        ),
      }),
      `Marked ${activeCycle.label} emergency fund (${fmt(planned)}) as funded`
    );
  };

  const openEditFunded = () => {
    const existing = activeCycle?.emergencyFundRecord;
    const currentAmount = existing?.completed ? existing.actualAmount : summary.emergencyFundMonthly;
    setEditAmount(currentAmount ? String(currentAmount) : '');
    setEditDate(existing?.completedDate || getTodayISO());
    setEditNote(existing?.note || '');
    setEditModalOpen(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCycle) return;
    const numeric = Math.max(0, Number(editAmount) || 0);
    const nextRecord: WealthTransferRecord = {
      plannedAmount: summary.emergencyFundMonthly,
      actualAmount: numeric,
      completed: true,
      completedDate: editDate || getTodayISO(),
      dueDate:
        activeCycle.emergencyFundRecord?.dueDate ||
        toISODate(activeCycle.year, activeCycle.month, 3),
      note: editNote.trim(),
    };

    onUpdate(
      (b) => ({
        ...b,
        paymentCycles: b.paymentCycles.map((cyc) =>
          cyc.id === activeCycle.id ? { ...cyc, emergencyFundRecord: nextRecord } : cyc
        ),
      }),
      'Emergency fund record updated'
    );
    setEditModalOpen(false);
  };

  const handleSavePrior = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Math.max(0, Number(priorAmount) || 0);
    onUpdate(
      (b) => ({ ...b, priorEmergencyFund: numeric }),
      'Previous emergency fund balance updated'
    );
    setPriorModalOpen(false);
  };

  const handleAddLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!logTitle.trim()) return;
    const numeric = Math.max(0, Number(logAmount) || 0);
    const entry: EmergencyFundLog = {
      id: generateId('ef'),
      title: logTitle.trim(),
      type: logType,
      amount: numeric,
      date: logDate || getTodayISO(),
      note: logNote.trim(),
    };
    onUpdate(
      (b) => ({ ...b, emergencyFundLogs: [entry, ...(b.emergencyFundLogs || [])] }),
      logType === 'deposit'
        ? `Added ${fmt(numeric)} to Emergency Fund & deducted from balance`
        : `Recorded ${fmt(numeric)} emergency withdrawal`
    );
    setLogTitle('');
    setLogAmount('');
    setLogNote('');
    setLogModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Emergency Fund"
        subtitle={`Build and protect a ${emergencyFundMonths}-month safety net of essential expenses.`}
        action={
          <Button
            onClick={() => {
              setLogType('deposit');
              setLogDate(getTodayISO());
              setLogModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Log Deposit / Withdrawal
          </Button>
        }
      />

      {/* 4 Compact StatCards (2x2 mobile, 4-col desktop) */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Monthly Allocation"
          value={fmt(summary.emergencyFundMonthly)}
          subtext={`Annual plan: ${fmt(summary.annualEmergencyFund)}`}
          icon={<ShieldCheck className="h-5 w-5" />}
          tone="teal"
        />
        <StatCard
          label="Funded This Month"
          value={fmt(summary.emergencyFundedThisMonth)}
          subtext={
            summary.isEmergencyFundedThisMonth
              ? 'Monthly transfer completed'
              : 'Not marked funded yet'
          }
          tone={summary.isEmergencyFundedThisMonth ? 'emerald' : 'amber'}
        />
        <StatCard
          label="Total Emergency Fund"
          value={fmt(summary.emergencyFundCurrent)}
          subtext={`${emergencyPct}% of target reached`}
          icon={<ShieldCheck className="h-5 w-5" />}
          tone="emerald"
        />
        <StatCard
          label={`${emergencyFundMonths}-Month Target`}
          value={fmt(summary.emergencyFundTarget)}
          subtext={
            remainingToTarget > 0
              ? `${fmt(remainingToTarget)} left${monthsToTarget ? ` · ~${monthsToTarget} mos` : ''}`
              : 'Safety net fully funded!'
          }
          tone="slate"
        />
      </div>

      {/* Progress Banner */}
      <Card>
        <CardContent className="p-5 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-muted-foreground">
              Safety Net Progress ({emergencyFundMonths}× Monthly Essentials)
            </span>
            <span className="text-primary tabular-nums">{emergencyPct}%</span>
          </div>
          <Progress value={emergencyPct} className="h-3" />
          <div className="flex items-center justify-between text-xs text-muted-foreground tabular-nums">
            <span>Current: {fmt(summary.emergencyFundCurrent)}</span>
            <span>Goal: {fmt(summary.emergencyFundTarget)}</span>
          </div>
        </CardContent>
      </Card>

      {/* Monthly Execution Card */}
      {activeCycle && (
        <Card
          className={
            summary.isEmergencyFundedThisMonth
              ? 'border-teal-200 bg-teal-50/40'
              : 'border-border bg-card'
          }
        >
          <CardContent className="p-4 sm:p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">
                    Emergency Fund · {activeCycle.label}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Planned:{' '}
                    <strong className="text-foreground tabular-nums">
                      {fmt(summary.emergencyFundMonthly)}
                    </strong>
                  </p>
                </div>
              </div>

              <Badge
                variant={summary.isEmergencyFundedThisMonth ? 'paid' : 'pending'}
                className="shrink-0"
              >
                {summary.isEmergencyFundedThisMonth ? (
                  <>
                    <CheckCircle2 className="h-3 w-3" />
                    Funded
                    {summary.emergencyFundedDateThisMonth &&
                      ` · ${formatShortDate(summary.emergencyFundedDateThisMonth)}`}
                  </>
                ) : (
                  <>
                    <Clock className="h-3 w-3" />
                    Pending
                  </>
                )}
              </Badge>
            </div>

            <div className="grid grid-cols-2 divide-x divide-border/70 rounded-xl border border-border/70 bg-background/80 py-3">
              <div className="px-3.5">
                <p className="text-[11px] font-medium text-muted-foreground">Funded This Month</p>
                <p className="mt-1 text-lg font-bold text-teal-700 tabular-nums">
                  {fmt(summary.emergencyFundedThisMonth)}
                </p>
              </div>
              <div className="px-3.5">
                <p className="text-[11px] font-medium text-muted-foreground">
                  Total Fund ({summary.cyclesEmergencyFundedCount}{' '}
                  {summary.cyclesEmergencyFundedCount === 1 ? 'mo' : 'mos'})
                </p>
                <p className="mt-1 text-lg font-bold text-foreground tabular-nums">
                  {fmt(summary.emergencyFundCurrent)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {!summary.isEmergencyFundedThisMonth && (
                  <Button size="sm" onClick={markFunded}>
                    Mark Funded
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={openEditFunded}>
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit
                </Button>
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setPriorAmount(
                    summary.priorEmergencyFund ? String(summary.priorEmergencyFund) : ''
                  );
                  setPriorModalOpen(true);
                }}
                className="text-xs text-teal-700 hover:text-teal-800"
              >
                <Plus className="h-3.5 w-3.5" />
                {summary.priorEmergencyFund > 0
                  ? `Prior: ${fmt(summary.priorEmergencyFund)}`
                  : 'Previous Balance'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Allocation Rule Editor */}
      <AllocationRuleEditor
        label="Emergency Fund"
        rule={emergencyRule}
        computedAmount={fmt(summary.emergencyFundMonthly)}
        currency={budget.currency}
        onChange={(next) =>
          onUpdate(
            (b) => ({ ...b, emergencyFundRule: next }),
            'Emergency fund allocation rule updated'
          )
        }
      />

      {/* Deposit & Withdrawal Log */}
      <Card className="overflow-hidden">
        <CardHeader className="border-b border-border/70">
          <CardTitle>Emergency Fund Activity Log</CardTitle>
          <CardDescription>
            Extra deposits (deducted from your monthly balance) and emergency withdrawals.
          </CardDescription>
        </CardHeader>
        <div className="divide-y divide-border/70">
          {logs.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-muted-foreground">
              No extra deposits or withdrawals logged yet.
            </p>
          ) : (
            logs.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-4 px-6 py-3.5 hover:bg-muted/40"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      entry.type === 'deposit'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {entry.type === 'deposit' ? (
                      <ArrowDownLeft className="h-4 w-4" />
                    ) : (
                      <ArrowUpRight className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{entry.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatShortDate(entry.date)}
                      {entry.note ? ` · ${entry.note}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`font-semibold tabular-nums ${
                      entry.type === 'deposit' ? 'text-primary' : 'text-destructive'
                    }`}
                  >
                    {entry.type === 'deposit' ? '+' : '-'}
                    {fmt(entry.amount)}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      onUpdate(
                        (b) => ({
                          ...b,
                          emergencyFundLogs: (b.emergencyFundLogs || []).filter(
                            (x) => x.id !== entry.id
                          ),
                        }),
                        'Entry removed'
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

      {/* Edit Funded Modal */}
      <Modal
        open={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title={`Record Emergency Fund Transfer · ${activeCycle?.label || ''}`}
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Actual Amount Funded</Label>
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
            <Label>Date Funded</Label>
            <DatePicker value={editDate} onChange={setEditDate} />
          </div>
          <div className="space-y-1.5">
            <Label>Note (Optional)</Label>
            <Input
              type="text"
              placeholder="e.g., Transferred to high-yield savings"
              value={editNote}
              onChange={(e) => setEditNote(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEditModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save as Funded</Button>
          </div>
        </form>
      </Modal>

      {/* Prior Balance Modal */}
      <Modal
        open={priorModalOpen}
        onClose={() => setPriorModalOpen(false)}
        title="Previous Emergency Fund Balance"
      >
        <form onSubmit={handleSavePrior} className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Enter the emergency fund balance you already had before starting this tracker.
          </p>
          <div className="space-y-1.5">
            <Label>Previous Emergency Fund Amount</Label>
            <Input
              type="number"
              min={0}
              value={priorAmount}
              onChange={(e) => setPriorAmount(e.target.value)}
              className="tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setPriorModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Balance</Button>
          </div>
        </form>
      </Modal>

      {/* Log Deposit / Withdrawal Modal */}
      <Modal
        open={logModalOpen}
        onClose={() => setLogModalOpen(false)}
        title="Log Emergency Fund Activity"
      >
        <form onSubmit={handleAddLog} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Description</Label>
            <Input
              type="text"
              required
              placeholder="e.g., Extra top-up from surplus, Medical expense"
              value={logTitle}
              onChange={(e) => setLogTitle(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select
                value={logType}
                onValueChange={(v) => setLogType(v as 'deposit' | 'withdrawal')}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="deposit">Deposit (Deducts from balance)</SelectItem>
                  <SelectItem value="withdrawal">Withdrawal</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Date</Label>
              <DatePicker value={logDate} onChange={setLogDate} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Amount</Label>
            <Input
              type="number"
              min={0}
              required
              value={logAmount}
              onChange={(e) => setLogAmount(e.target.value)}
              className="tabular-nums"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Note (Optional)</Label>
            <Input type="text" value={logNote} onChange={(e) => setLogNote(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setLogModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Entry</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
