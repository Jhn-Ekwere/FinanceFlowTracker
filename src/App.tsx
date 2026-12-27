import { useMemo, useState } from 'react';
import { Loader2, Wallet } from 'lucide-react';
import { AuthScreen } from '@/components/auth/AuthScreen';
import { AppShell } from '@/components/layout/AppShell';
import { BudgetsPage } from '@/pages/BudgetsPage';
import { ChecklistPage } from '@/pages/ChecklistPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { ExpensesPage } from '@/pages/ExpensesPage';
import { FreeSpendingPage } from '@/pages/FreeSpendingPage';
import { IncomePage } from '@/pages/IncomePage';
import { InvestmentsPage } from '@/pages/InvestmentsPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { SavingsPage } from '@/pages/SavingsPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { useFinanceStore } from '@/store/useFinanceStore';
import type { NavSection } from '@/types/finance';
import { calculateBudgetSummary, getEffectivePaymentStatus } from '@/utils/finance';

export default function App() {
  const {
    authChecking,
    state,
    activeBudget,
    toast,
    authUser,
    syncStatus,
    signIn,
    signUp,
    verifyEmailOtp,
    changePassword,
    signOut,
    syncNow,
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
  } = useFinanceStore();

  const [section, setSection] = useState<NavSection>('dashboard');
  const [openCreateBudgetModal, setOpenCreateBudgetModal] = useState(false);

  const summary = useMemo(() => {
    if (!activeBudget || !state) return null;
    return calculateBudgetSummary(activeBudget, state.settings.emergencyFundMonths);
  }, [activeBudget, state]);

  const overdueCount = useMemo(() => {
    if (!activeBudget) return 0;
    const activeCycle =
      activeBudget.paymentCycles.find((c) => c.id === activeBudget.activeCycleId) ||
      activeBudget.paymentCycles[0];
    if (!activeCycle) return 0;
    return activeCycle.expensePayments.filter((p) => getEffectivePaymentStatus(p) === 'overdue')
      .length;
  }, [activeBudget]);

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

  // 2. Strict authentication gate: unauthenticated users ONLY see the Sign In / Sign Up screen
  if (!authUser || !state || !activeBudget || !summary) {
    return (
      <AuthScreen
        onLogin={signIn}
        onRegister={signUp}
        onVerifyEmail={verifyEmailOtp}
      />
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
      budgets={state.budgets}
      activeBudget={activeBudget}
      onSelectBudget={selectBudget}
      onQuickCreateBudget={handleQuickCreateBudget}
      overdueCount={overdueCount}
      authUser={authUser}
      syncStatus={syncStatus}
      onSignOut={signOut}
      onSyncNow={syncNow}
      toast={toast}
    >
      {section === 'dashboard' && (
        <DashboardPage
          budget={activeBudget}
          summary={summary}
          compactNumbers={state.settings.compactNumbers}
          emergencyFundMonths={state.settings.emergencyFundMonths}
          onUpdate={updateActiveBudget}
          onNavigate={setSection}
        />
      )}

      {section === 'budgets' && (
        <BudgetsPage
          budgets={state.budgets}
          activeBudgetId={activeBudget.id}
          defaultCurrency={state.settings.defaultCurrency}
          emergencyFundMonths={state.settings.emergencyFundMonths}
          onSelect={selectBudget}
          onCreate={createBudget}
          onUpdateMeta={updateBudgetMeta}
          onDuplicate={duplicateBudget}
          onDelete={deleteBudget}
          openCreateInitially={openCreateBudgetModal}
          onCloseCreateInitially={() => setOpenCreateBudgetModal(false)}
        />
      )}

      {section === 'income' && (
        <IncomePage budget={activeBudget} summary={summary} onUpdate={updateActiveBudget} />
      )}

      {section === 'expenses' && (
        <ExpensesPage budget={activeBudget} summary={summary} onUpdate={updateActiveBudget} />
      )}

      {section === 'savings' && (
        <SavingsPage budget={activeBudget} summary={summary} onUpdate={updateActiveBudget} />
      )}

      {section === 'investments' && (
        <InvestmentsPage budget={activeBudget} summary={summary} onUpdate={updateActiveBudget} />
      )}

      {section === 'free-spending' && (
        <FreeSpendingPage budget={activeBudget} summary={summary} onUpdate={updateActiveBudget} />
      )}

      {section === 'checklist' && (
        <ChecklistPage budget={activeBudget} summary={summary} onUpdate={updateActiveBudget} />
      )}

      {section === 'reports' && <ReportsPage budget={activeBudget} summary={summary} />}

      {section === 'settings' && (
        <SettingsPage
          settings={state.settings}
          authUser={authUser}
          onUpdateSettings={updateSettings}
          onChangeCurrency={changeDefaultCurrency}
          onChangePassword={changePassword}
          onExport={exportData}
          onImport={importData}
          onResetDemo={resetToDemo}
        />
      )}
    </AppShell>
  );
}
