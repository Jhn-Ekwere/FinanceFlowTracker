import React from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { AllocationMode, AllocationRule, CurrencyCode } from '@/types/finance';
import { CURRENCIES } from '@/utils/finance';

export { Card, Badge };

export function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  subtext,
  icon,
  tone = 'slate',
}: {
  label: string;
  value: string;
  subtext?: string;
  icon?: React.ReactNode;
  tone?: 'emerald' | 'indigo' | 'amber' | 'rose' | 'teal' | 'slate';
}) {
  const toneStyles: Record<string, string> = {
    emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200/70',
    indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-200/70',
    amber: 'bg-amber-50 text-amber-700 ring-amber-200/70',
    rose: 'bg-rose-50 text-rose-700 ring-rose-200/70',
    teal: 'bg-teal-50 text-teal-700 ring-teal-200/70',
    slate: 'bg-secondary text-secondary-foreground ring-border',
  };

  return (
    <Card>
      <CardContent className="p-3.5 sm:p-5">
        <div className="flex items-start justify-between gap-2 sm:gap-3">
          <div className="min-w-0">
            <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-muted-foreground sm:text-xs">
              {label}
            </p>
            <p className="mt-1 truncate text-lg font-bold tracking-tight text-foreground tabular-nums sm:mt-2 sm:text-2xl">
              {value}
            </p>
            {subtext && (
              <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-muted-foreground sm:mt-1 sm:text-xs">
                {subtext}
              </p>
            )}
          </div>
          {icon && (
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ring-1 sm:h-10 sm:w-10 sm:rounded-xl [&_svg]:h-4 [&_svg]:w-4 sm:[&_svg]:h-5 sm:[&_svg]:w-5 ${toneStyles[tone]}`}
            >
              {icon}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className={maxWidth}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = true,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="pt-1">{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 pt-2 sm:space-x-0">
          <Button type="button" variant="outline" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={destructive ? 'destructive' : 'default'}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AllocationRuleEditor({
  label,
  rule,
  computedAmount,
  currency,
  onChange,
}: {
  label: string;
  rule: AllocationRule;
  computedAmount: string;
  currency: CurrencyCode;
  onChange: (next: AllocationRule) => void;
}) {
  const symbol = CURRENCIES[currency]?.symbol || '₦';
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-foreground">{label} Allocation Rule</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Automatically calculates your monthly {label.toLowerCase()} target from income or a
              fixed amount.
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs font-medium text-muted-foreground">Monthly Target</p>
            <p className="text-xl font-bold text-primary tabular-nums">{computedAmount}</p>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Calculation Basis</Label>
            <Select
              value={rule.mode}
              onValueChange={(val) => onChange({ ...rule, mode: val as AllocationMode })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="percent_net">% of Net Salary</SelectItem>
                <SelectItem value="percent_gross">% of Gross Salary</SelectItem>
                <SelectItem value="percent_total">% of Total Monthly Income</SelectItem>
                <SelectItem value="fixed">Fixed Amount ({symbol})</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>{rule.mode === 'fixed' ? `Amount (${symbol})` : 'Percentage (%)'}</Label>
            <Input
              type="number"
              min={0}
              step={rule.mode === 'fixed' ? 500 : 0.5}
              value={rule.value}
              onChange={(e) =>
                onChange({ ...rule, value: Math.max(0, Number(e.target.value) || 0) })
              }
              className="tabular-nums"
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
