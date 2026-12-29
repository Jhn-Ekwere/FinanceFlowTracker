import { useMemo, useState } from 'react';
import { Loader2, Wallet } from 'lucide-react';
import { VoiceAssistantDialog } from '@/components/ai/VoiceAssistantDialog';
import { AuthScreen } from '@/components/auth/AuthScreen';
import { AppShell } from '@/components/layout/AppShell';
import { Card, CardContent } from '@/components/ui/card';
import { useFinanceApp } from '@/hooks/useFinanceQueries';
import { BudgetsPage } from '@/pages/BudgetsPage';
import { ChecklistPage } from '@/pages/ChecklistPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { EmergencyFundPage } from '@/pages/EmergencyFundPage';
import { ExpensesPage } from '@/pages/ExpensesPage';
import { FreeSpendingPage } from '@/pages/FreeSpendingPage';
import { IncomePage } from '@/pages/IncomePage';
import { InvestmentsPage } from '@/pages/InvestmentsPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { SavingsPage } from '@/pages/SavingsPage';
import { SettingsPage } from '@/pages/SettingsPage';
import type { NavSection } from '@/types/finance';
import { calculateBudgetSummary } from '@/utils/finance';

function PageLoadingSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-7 w-56 rounded-lg bg-muted" />
        <div className="h-4 w-80 rounded-md bg-muted/70" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <Card key={n}>
            <CardContent className="p-5 space-y-3">
              <div className="h-3 w-24 rounded bg-muted" />
              <div className="h-7 w-32 rounded bg-muted" />
              <div className="h-3 w-28 rounded bg-muted/70" />
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardContent className="p-6 space-y-4">
          <div className="h-5 w-44 rounded bg-muted" />
          <div className="h-40 w-full rounded-xl bg-muted/60" />
        </CardContent>
      </Card>
    </div>
  );
}

export default function App() {
  const [section, setSection] = useState<NavSection>('dashboard');
  const [openCreateBudgetModal, setOpenCreateBudgetModal] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);

  const {
    authChecking,
    authUser,
    metaLoading,
    meta,
    pageLoading,
    pageData,
    notifications,
    unreadNotificationsCount,
    markNotificationRead,
    markAllNotificationsRead,
    sendDueEmailNow,
    executeVoiceAction,
    toast,
    signIn,
    signUp,
    verifyEmailOtp,
    changePassword,
    signOut,
    selectBudget,
    createBudget,
    duplicateBudget,
    deleteBudget,
    updateBudgetMeta,
    updateActiveBudget,
    updateSettings,
    changeDefaultCurrency,
    exportData,
    importData,
    resetToDemo,
  } = useFinanceApp(section);

  const activeBudget = pageData?.budget ?? null;
  const settings = pageData?.settings ?? meta?.settings ?? null;

  const summary = useMemo(() => {
    if (!activeBudget || !settings) return null;
    return calculateBudgetSummary(activeBudget, settings.emergencyFundMonths);
  }, [activeBudget, settings]);

  // 1. While verifying HttpOnly session cookie, never flash any financial UI
  if (authChecking) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
          <Wallet className="h-6 w-6" />
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          Verifying your session…
        </div>
      </div>
    );
  }

  // 2. Strict authentication gate: unauthenticated users ONLY see Sign In / Sign Up
  if (!authUser) {
    return (
      <AuthScreen
        onLogin={signIn}
        onRegister={signUp}
        onVerifyEmail={verifyEmailOtp}
      />
    );
  }

  // 3. Loading lightweight workspace shell metadata
  if (metaLoading || !meta || !settings) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
          <Wallet className="h-6 w-6" />
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          Loading your workspace…
        </div>
      </div>
    );
  }

  const handleQuickCreateBudget = () => {
    setOpenCreateBudgetModal(true);
    setSection('budgets');
  };

  return (
    <AppShell
      activeSection={section}
      onNavigate={setSection}
      budgets={meta.budgets}
      activeBudgetId={meta.activeBudgetId}
      onSelectBudget={selectBudget}
      onQuickCreateBudget={handleQuickCreateBudget}
      overdueCount={meta.overdueCount}
      authUser={authUser}
      notifications={notifications}
      unreadNotificationsCount={unreadNotificationsCount}
      onMarkNotificationRead={markNotificationRead}
      onMarkAllNotificationsRead={markAllNotificationsRead}
      reminderNotes={settings.reminderNotes || []}
      onUpdateReminderNotes={(reminderNotes) => updateSettings({ reminderNotes })}
      onOpenVoiceAssistant={() => setVoiceOpen(true)}
      onSignOut={signOut}
      toast={toast}
    >
      {pageLoading ? (
        <PageLoadingSkeleton />
      ) : (
        <>
          {section === 'dashboard' && activeBudget && summary && (
            <DashboardPage
              budget={activeBudget}
              summary={summary}
              compactNumbers={settings.compactNumbers}
              emergencyFundMonths={settings.emergencyFundMonths}
              onUpdate={updateActiveBudget}
              onNavigate={setSection}
            />
          )}

          {section === 'budgets' && pageData?.budgets && (
            <BudgetsPage
              budgets={pageData.budgets}
              activeBudgetId={meta.activeBudgetId}
              defaultCurrency={settings.defaultCurrency}
              emergencyFundMonths={settings.emergencyFundMonths}
              onSelect={selectBudget}
              onCreate={createBudget}
              onUpdateMeta={updateBudgetMeta}
              onDuplicate={duplicateBudget}
              onDelete={deleteBudget}
              openCreateInitially={openCreateBudgetModal}
              onCloseCreateInitially={() => setOpenCreateBudgetModal(false)}
            />
          )}

          {section === 'income' && activeBudget && summary && (
            <IncomePage budget={activeBudget} summary={summary} onUpdate={updateActiveBudget} />
          )}

          {section === 'expenses' && activeBudget && summary && (
            <ExpensesPage budget={activeBudget} summary={summary} onUpdate={updateActiveBudget} />
          )}

          {section === 'savings' && activeBudget && summary && (
            <SavingsPage budget={activeBudget} summary={summary} onUpdate={updateActiveBudget} />
          )}

          {section === 'emergency-fund' && activeBudget && summary && (
            <EmergencyFundPage
              budget={activeBudget}
              summary={summary}
              emergencyFundMonths={settings.emergencyFundMonths}
              onUpdate={updateActiveBudget}
            />
          )}

          {section === 'investments' && activeBudget && summary && (
            <InvestmentsPage budget={activeBudget} summary={summary} onUpdate={updateActiveBudget} />
          )}

          {section === 'free-spending' && activeBudget && summary && (
            <FreeSpendingPage
              budget={activeBudget}
              summary={summary}
              onUpdate={updateActiveBudget}
            />
          )}

          {section === 'checklist' && activeBudget && summary && (
            <ChecklistPage budget={activeBudget} summary={summary} onUpdate={updateActiveBudget} />
          )}

          {section === 'reports' && activeBudget && summary && (
            <ReportsPage budget={activeBudget} summary={summary} />
          )}

          {section === 'settings' && (
            <SettingsPage
              settings={settings}
              authUser={authUser}
              onUpdateSettings={updateSettings}
              onChangeCurrency={changeDefaultCurrency}
              onChangePassword={changePassword}
              onSendDueEmailNow={sendDueEmailNow}
              onExport={exportData}
              onImport={importData}
              onResetDemo={resetToDemo}
            />
          )}
        </>
      )}

      <VoiceAssistantDialog
        open={voiceOpen}
        onClose={() => setVoiceOpen(false)}
        expenseNames={
          activeBudget?.essentialExpenses?.map((e) => e.name) ||
          meta.activeExpenseNames ||
          []
        }
        currency={activeBudget?.currency || settings.defaultCurrency}
        preferOfflineStt={settings.preferOfflineStt}
        onExecuteAction={executeVoiceAction}
      />
    </AppShell>
  );
}
