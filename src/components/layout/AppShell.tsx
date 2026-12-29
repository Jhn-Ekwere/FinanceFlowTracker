import React, { useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  CalendarCheck2,
  CheckCheck,
  CheckCircle2,
  Clock,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Mic,
  PiggyBank,
  Plus,
  Receipt,
  Settings,
  ShieldCheck,
  Sparkles,
  StickyNote,
  Trash2,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import type { AppNotification, AuthUser, BudgetMetaItem } from '@/services/api';
import type { NavSection, ReminderNote } from '@/types/finance';
import { generateId } from '@/utils/finance';

interface AppShellProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  budgets: BudgetMetaItem[];
  activeBudgetId: string;
  onSelectBudget: (id: string) => void;
  onQuickCreateBudget: () => void;
  overdueCount: number;
  authUser: AuthUser;
  notifications: AppNotification[];
  unreadNotificationsCount: number;
  onMarkNotificationRead: (id: string) => void;
  onMarkAllNotificationsRead: () => void;
  reminderNotes: ReminderNote[];
  onUpdateReminderNotes: (notes: ReminderNote[]) => void;
  onOpenVoiceAssistant: () => void;
  onSignOut: () => void;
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
  { id: 'emergency-fund', label: 'Emergency Fund', icon: ShieldCheck, group: 'Wealth & Spending' },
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
  activeBudgetId,
  onSelectBudget,
  onQuickCreateBudget,
  overdueCount,
  authUser,
  notifications,
  unreadNotificationsCount,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  reminderNotes,
  onUpdateReminderNotes,
  onOpenVoiceAssistant,
  onSignOut,
  toast,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [newNoteText, setNewNoteText] = useState('');

  const pendingNotes = reminderNotes.filter((n) => !n.done);
  const activeReminder = pendingNotes[0] || null;

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newNoteText.trim();
    if (!clean) return;
    const next: ReminderNote = {
      id: generateId('note'),
      text: clean,
      done: false,
      createdAt: new Date().toISOString(),
      completedAt: null,
    };
    onUpdateReminderNotes([next, ...reminderNotes]);
    setNewNoteText('');
  };

  const handleToggleNote = (id: string) => {
    onUpdateReminderNotes(
      reminderNotes.map((n) =>
        n.id === id
          ? {
              ...n,
              done: !n.done,
              completedAt: !n.done ? new Date().toISOString() : null,
            }
          : n
      )
    );
  };

  const handleDeleteNote = (id: string) => {
    onUpdateReminderNotes(reminderNotes.filter((n) => n.id !== id));
  };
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

              <Select value={activeBudgetId} onValueChange={onSelectBudget}>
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
              {/* Voice & Offline Edge AI Assistant */}
              <Button
                variant="outline"
                size="icon"
                onClick={onOpenVoiceAssistant}
                title="Voice Finance Assistant (Offline Edge AI)"
                aria-label="Open Voice Finance Assistant"
                className="border-emerald-200 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100/80 hover:text-emerald-800"
              >
                <Mic className="h-4 w-4" />
              </Button>

              {/* Gentle Reminder Note Popover */}
              <Popover open={notesOpen} onOpenChange={setNotesOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className={cn(
                      'relative h-9 gap-2 px-2.5 sm:px-3',
                      activeReminder
                        ? 'border-amber-200 bg-amber-50/70 text-amber-900 hover:bg-amber-100/70'
                        : 'text-muted-foreground'
                    )}
                    aria-label="Gentle reminder notes"
                  >
                    <StickyNote
                      className={cn(
                        'h-4 w-4 shrink-0',
                        activeReminder ? 'text-amber-600' : 'text-muted-foreground'
                      )}
                    />
                    <span className="hidden max-w-[160px] truncate text-xs font-medium md:inline">
                      {activeReminder ? activeReminder.text : 'Add reminder'}
                    </span>
                    {pendingNotes.length > 0 && (
                      <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-600 px-1 text-[10px] font-bold text-white tabular-nums">
                        {pendingNotes.length}
                      </span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-80 sm:w-96 p-0">
                  <div className="border-b border-border px-4 py-3">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold text-foreground">Gentle Reminders</p>
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {pendingNotes.length} pending · {reminderNotes.length - pendingNotes.length}{' '}
                        done
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      Jot down quick financial notes and check them off when accomplished.
                    </p>
                  </div>

                  <form
                    onSubmit={handleAddNote}
                    className="flex items-center gap-2 border-b border-border/70 px-4 py-3"
                  >
                    <Input
                      type="text"
                      placeholder="Write a gentle reminder…"
                      value={newNoteText}
                      onChange={(e) => setNewNoteText(e.target.value)}
                      className="h-8 text-xs"
                    />
                    <Button type="submit" size="sm" className="h-8 shrink-0 px-3 text-xs">
                      Add
                    </Button>
                  </form>

                  <div className="max-h-72 divide-y divide-border/70 overflow-y-auto">
                    {reminderNotes.length === 0 ? (
                      <p className="px-4 py-8 text-center text-xs text-muted-foreground">
                        No reminder notes yet. Add one above!
                      </p>
                    ) : (
                      reminderNotes.map((note) => (
                        <div
                          key={note.id}
                          className={cn(
                            'flex items-start justify-between gap-2.5 px-4 py-3 transition-colors hover:bg-muted/40',
                            note.done && 'bg-emerald-50/30'
                          )}
                        >
                          <div
                            onClick={() => handleToggleNote(note.id)}
                            className="flex flex-1 cursor-pointer items-start gap-2.5 min-w-0"
                          >
                            <Checkbox
                              checked={note.done}
                              onCheckedChange={() => handleToggleNote(note.id)}
                              onClick={(e) => e.stopPropagation()}
                              className="mt-0.5"
                            />
                            <div className="min-w-0 flex-1">
                              <p
                                className={cn(
                                  'text-xs font-medium break-words',
                                  note.done
                                    ? 'text-muted-foreground line-through'
                                    : 'text-foreground'
                                )}
                              >
                                {note.text}
                              </p>
                              {note.done && (
                                <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-primary">
                                  <CheckCircle2 className="h-3 w-3" />
                                  Accomplished
                                </span>
                              )}
                            </div>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDeleteNote(note.id)}
                            className="h-7 w-7 shrink-0 text-muted-foreground hover:bg-rose-50 hover:text-destructive"
                            aria-label="Delete note"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ))
                    )}
                  </div>
                </PopoverContent>
              </Popover>

              <Popover open={notifOpen} onOpenChange={setNotifOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    size="icon"
                    className="relative"
                    aria-label="Payment notifications"
                  >
                    <Bell className="h-4 w-4" />
                    {unreadNotificationsCount > 0 && (
                      <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white tabular-nums">
                        {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                      </span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-80 p-0">
                  <div className="flex items-center justify-between border-b border-border px-4 py-3">
                    <div>
                      <p className="text-sm font-semibold text-foreground">Payment Alerts</p>
                      <p className="text-[11px] text-muted-foreground">
                        Due &amp; overdue essential expenses
                      </p>
                    </div>
                    {unreadNotificationsCount > 0 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={onMarkAllNotificationsRead}
                        className="h-7 px-2 text-xs text-primary"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        Mark all
                      </Button>
                    )}
                  </div>
                  <div className="max-h-72 divide-y divide-border/70 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="px-4 py-8 text-center text-xs text-muted-foreground">
                        You're all caught up — no due expense alerts.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            if (!n.read) onMarkNotificationRead(n.id);
                            setNotifOpen(false);
                            onNavigate('checklist');
                          }}
                          className={cn(
                            'flex w-full items-start gap-2.5 px-4 py-3 text-left transition-colors hover:bg-muted/50 cursor-pointer',
                            !n.read && 'bg-emerald-50/40'
                          )}
                        >
                          <div className="mt-0.5 shrink-0">
                            {n.type === 'overdue' ? (
                              <AlertTriangle className="h-4 w-4 text-rose-600" />
                            ) : (
                              <Clock className="h-4 w-4 text-amber-600" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="truncate text-xs font-semibold text-foreground">
                                {n.title}
                              </p>
                              {!n.read && (
                                <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />
                              )}
                            </div>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">{n.message}</p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </PopoverContent>
              </Popover>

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
