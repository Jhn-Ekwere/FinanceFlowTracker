import React, { useState } from 'react';
import {
  BarChart3,
  CalendarCheck2,
  Cloud,
  CloudOff,
  FolderKanban,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  PiggyBank,
  Plus,
  Receipt,
  RefreshCw,
  Settings,
  Sparkles,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import type { AuthUser } from '@/services/api';
import type { SyncStatus } from '@/store/useFinanceStore';
import type { BudgetPlan, NavSection } from '@/types/finance';

interface AppShellProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  budgets: BudgetPlan[];
  activeBudget: BudgetPlan;
  onSelectBudget: (id: string) => void;
  onQuickCreateBudget: () => void;
  overdueCount: number;
  authUser: AuthUser;
  syncStatus: SyncStatus;
  onSignOut: () => void;
  onSyncNow: () => void;
  toast: string | null;
  children: React.ReactNode;
}

const NAV_ITEMS: {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: string;
}[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, group: 'Overview' },
  { id: 'budgets', label: 'My Budgets', icon: FolderKanban, group: 'Overview' },
  { id: 'income', label: 'Income', icon: Wallet, group: 'Plan' },
  { id: 'expenses', label: 'Essential Expenses', icon: Receipt, group: 'Plan' },
  { id: 'savings', label: 'Savings', icon: PiggyBank, group: 'Wealth & Spending' },
  { id: 'investments', label: 'Investments', icon: TrendingUp, group: 'Wealth & Spending' },
  { id: 'free-spending', label: 'Free Spending', icon: Sparkles, group: 'Wealth & Spending' },
  { id: 'checklist', label: 'Payment Checklist', icon: CalendarCheck2, group: 'Tracking' },
  { id: 'reports', label: 'Reports', icon: BarChart3, group: 'Tracking' },
  { id: 'settings', label: 'Settings', icon: Settings, group: 'System' },
];

export function AppShell({
  activeSection,
  onNavigate,
  budgets,
  activeBudget,
  onSelectBudget,
  onQuickCreateBudget,
  overdueCount,
  authUser,
  syncStatus,
  onSignOut,
  onSyncNow,
  toast,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const groups = ['Overview', 'Plan', 'Wealth & Spending', 'Tracking', 'System'];

  const renderNav = (onAfterClick?: () => void) => (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-5 py-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
          <Wallet className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-base font-bold tracking-tight text-foreground">
            FinanceFlowTracker
          </p>
          <p className="truncate text-xs text-muted-foreground">{authUser.name}</p>
        </div>
      </div>

      <Separator />

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {groups.map((group) => (
          <div key={group}>
            <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {group}
            </p>
            <div className="space-y-0.5">
              {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      onNavigate(item.id);
                      onAfterClick?.();
                    }}
                    className={cn(
                      'flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors cursor-pointer',
                      active
                        ? 'bg-accent text-accent-foreground shadow-2xs ring-1 ring-primary/20'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                    )}
                  >
                    <span className="flex items-center gap-3">
                      <Icon
                        className={cn(
                          'h-4 w-4',
                          active ? 'text-primary' : 'text-muted-foreground'
                        )}
                      />
                      {item.label}
                    </span>
                    {item.id === 'checklist' && overdueCount > 0 && (
                      <Badge variant="overdue" className="px-2 py-0 text-[11px] tabular-nums">
                        {overdueCount}
                      </Badge>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <Separator />
      <div className="p-4">
        <div className="space-y-2.5 rounded-xl border border-border bg-muted/40 p-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-foreground">{authUser.name}</p>
            <p className="truncate text-[11px] text-muted-foreground">{authUser.email}</p>
          </div>
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="sm" onClick={onSyncNow} className="flex-1 h-7 text-xs">
              <RefreshCw className="h-3 w-3" />
              Sync
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={onSignOut}
              className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive"
            >
              <LogOut className="h-3 w-3" />
              Sign Out
            </Button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background text-foreground">
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-border bg-card lg:block">
        {renderNav()}
      </aside>

      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative flex w-72 max-w-[85vw] flex-col bg-card shadow-xl">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-4"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </Button>
            {renderNav(() => setMobileOpen(false))}
          </div>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="no-print sticky top-0 z-20 border-b border-border bg-card/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <Button
                variant="outline"
                size="icon"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden shrink-0"
                aria-label="Open navigation"
              >
                <Menu className="h-4 w-4" />
              </Button>

              <Select value={activeBudget.id} onValueChange={onSelectBudget}>
                <SelectTrigger className="w-[200px] sm:w-[300px] font-semibold">
                  <SelectValue placeholder="Select budget" />
                </SelectTrigger>
                <SelectContent>
                  {budgets.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name} · {b.monthLabel} ({b.currency})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={onSyncNow}
                title="Click to sync now"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-muted-foreground hover:bg-muted cursor-pointer"
              >
                {syncStatus === 'syncing' && (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                    Syncing…
                  </>
                )}
                {syncStatus === 'synced' && (
                  <>
                    <Cloud className="h-3.5 w-3.5 text-primary" />
                    Encrypted &amp; Synced
                  </>
                )}
                {syncStatus === 'error' && (
                  <>
                    <CloudOff className="h-3.5 w-3.5 text-destructive" />
                    Sync Retry
                  </>
                )}
              </button>

              <Button onClick={onQuickCreateBudget}>
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">New Budget</span>
              </Button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>

      {toast && (
        <div className="no-print fixed right-5 bottom-5 z-50 flex items-center gap-2 rounded-xl border border-border bg-foreground px-4 py-3 text-sm font-medium text-background shadow-lg">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          {toast}
        </div>
      )}
    </div>
  );
}
