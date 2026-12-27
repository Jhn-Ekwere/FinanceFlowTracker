import React, { useState } from 'react';
import { Edit3, MinusCircle, Plus, PlusCircle, Trash2, Wallet } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import type { BudgetPlan, BudgetSummary, IncomeItem, IncomeType } from '@/types/finance';
import { formatCurrency, generateId } from '@/utils/finance';

interface IncomePageProps {
  budget: BudgetPlan;
  summary: BudgetSummary;
  onUpdate: (updater: (b: BudgetPlan) => BudgetPlan, msg?: string) => void;
}

const INCOME_TYPE_LABELS: Record<IncomeType, { label: string; desc: string }> = {
  gross: { label: 'Gross Salary', desc: 'Base pay before statutory deductions' },
  deduction: { label: 'Statutory Deduction', desc: 'Tax, pension, NHF — subtracted from gross' },
  allowance: { label: 'Allowance', desc: 'Added on top of net salary (e.g. transport)' },
  extra: { label: 'Side / Extra Income', desc: 'Freelance, bonuses, or additional earnings' },
};

export function IncomePage({ budget, summary, onUpdate }: IncomePageProps) {
  const fmt = (n: number) => formatCurrency(n, budget.currency);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<IncomeItem | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<IncomeType>('gross');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');

  const openAdd = (defaultType: IncomeType = 'allowance') => {
    setEditing(null);
    setName('');
    setType(defaultType);
    setAmount('');
    setNote('');
    setModalOpen(true);
  };

  const openEdit = (item: IncomeItem) => {
    setEditing(item);
    setName(item.name);
    setType(item.type);
    setAmount(item.amount ? String(item.amount) : '');
    setNote(item.note || '');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Math.max(0, Number(amount) || 0);
    if (!name.trim()) return;

    if (editing) {
      onUpdate(
        (b) => ({
          ...b,
          incomeItems: b.incomeItems.map((i) =>
            i.id === editing.id
              ? { ...i, name: name.trim(), type, amount: numeric, note: note.trim() }
              : i
          ),
        }),
        'Income item updated'
      );
    } else {
      const next: IncomeItem = {
        id: generateId('inc'),
        name: name.trim(),
        type,
        amount: numeric,
        note: note.trim(),
      };
      onUpdate((b) => ({ ...b, incomeItems: [...b.incomeItems, next] }), 'Income item added');
    }
    setModalOpen(false);
  };

  const handleDelete = (id: string) => {
    onUpdate(
      (b) => ({ ...b, incomeItems: b.incomeItems.filter((i) => i.id !== id) }),
      'Income item removed'
    );
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Monthly Income"
        subtitle="Manage your gross salary, statutory deductions, allowances, and additional income sources."
        action={
          <Button onClick={() => openAdd('allowance')}>
            <Plus className="h-4 w-4" />
            Add Income / Deduction
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Gross Salary"
          value={fmt(summary.grossSalary)}
          icon={<Wallet className="h-5 w-5" />}
          tone="slate"
        />
        <StatCard
          label="Statutory Deductions"
          value={`-${fmt(summary.statutoryDeductions)}`}
          icon={<MinusCircle className="h-5 w-5" />}
          tone="rose"
        />
        <StatCard
          label="Net Salary"
          value={fmt(summary.netSalary)}
          subtext="Gross minus deductions"
          icon={<PlusCircle className="h-5 w-5" />}
          tone="teal"
        />
        <StatCard
          label="Total Monthly Income"
          value={fmt(summary.totalIncome)}
          subtext={`Includes ${fmt(summary.allowancesAndExtra)} allowances/extra`}
          icon={<Wallet className="h-5 w-5" />}
          tone="emerald"
        />
      </div>

      <Card className="overflow-hidden">
        <CardHeader className="border-b border-border/70">
          <CardTitle>Income Breakdown</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-6">Income Source</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Notes</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="pr-6 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {budget.incomeItems.map((item) => {
                const isDeduction = item.type === 'deduction';
                return (
                  <TableRow key={item.id}>
                    <TableCell className="pl-6 font-medium">{item.name}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          isDeduction
                            ? 'overdue'
                            : item.type === 'gross'
                            ? 'indigo'
                            : 'emerald'
                        }
                      >
                        {INCOME_TYPE_LABELS[item.type].label}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {item.note || '—'}
                    </TableCell>
                    <TableCell
                      className={`text-right font-semibold tabular-nums ${
                        isDeduction ? 'text-destructive' : 'text-foreground'
                      }`}
                    >
                      {isDeduction ? `-${fmt(item.amount)}` : fmt(item.amount)}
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
              })}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={3} className="pl-6 font-semibold">
                  Net Salary (Gross − Statutory Deductions)
                </TableCell>
                <TableCell className="text-right font-semibold tabular-nums">
                  {fmt(summary.netSalary)}
                </TableCell>
                <TableCell />
              </TableRow>
              <TableRow className="bg-emerald-50/70 hover:bg-emerald-50/70">
                <TableCell colSpan={3} className="pl-6 font-bold text-emerald-900">
                  Total Monthly Income (Net + Allowances &amp; Extra)
                </TableCell>
                <TableCell className="text-right font-bold text-primary tabular-nums">
                  {fmt(summary.totalIncome)}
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
        title={editing ? 'Edit Income Entry' : 'Add Income or Deduction'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Label</Label>
            <Input
              type="text"
              required
              placeholder="e.g., Gross salary, PAYE Tax, Housing allowance"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Type</Label>
            <Select value={type} onValueChange={(v) => setType(v as IncomeType)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(INCOME_TYPE_LABELS) as IncomeType[]).map((k) => (
                  <SelectItem key={k} value={k}>
                    {INCOME_TYPE_LABELS[k].label} — {INCOME_TYPE_LABELS[k].desc}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Monthly Amount</Label>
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
            <Label>Notes (Optional)</Label>
            <Input
              type="text"
              placeholder="Any extra context..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editing ? 'Save Changes' : 'Add Entry'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
