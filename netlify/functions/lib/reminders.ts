import { decryptJson } from './crypto';
import { getNotificationsCollection, getWorkspacesCollection } from './db';
import { sendDueExpensesReminderEmail, type DueExpenseEmailItem } from './mailer';

const CURRENCY_SYMBOLS: Record<string, string> = {
  NGN: '₦',
  USD: '$',
  GBP: '£',
  EUR: '€',
  GHS: '₵',
  KES: 'KSh ',
  ZAR: 'R',
  CAD: 'C$',
};

interface PaymentRecordShape {
  id: string;
  name: string;
  amount: number;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  status: 'paid' | 'pending';
}

interface WorkspaceShape {
  budgets: Array<{
    id: string;
    name: string;
    currency: string;
    activeCycleId: string;
    paymentCycles: Array<{
      id: string;
      label: string;
      expensePayments: PaymentRecordShape[];
    }>;
  }>;
  activeBudgetId: string;
  settings?: {
    emailRemindersEnabled?: boolean;
    remindDaysBefore?: number;
  };
}

function toIsoDate(d: Date): string {
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${d.getUTCFullYear()}-${m}-${day}`;
}

function addDaysIso(baseDate: Date, days: number): string {
  const next = new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);
  return toIsoDate(next);
}

function formatAmount(amount: number, currency: string): string {
  const symbol = CURRENCY_SYMBOLS[currency] || `${currency} `;
  return `${symbol}${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(amount)}`;
}

export async function processDueExpensesForUser(params: {
  userId: string;
  email: string;
  name: string;
  sendEmail: boolean;
  forceEmail?: boolean;
}): Promise<{ dueCount: number; newNotifications: number; emailSent: boolean }> {
  const workspaces = await getWorkspacesCollection();
  const wsDoc = await workspaces.findOne({ userId: params.userId });
  const state = wsDoc?.state ? decryptJson<WorkspaceShape>(wsDoc.state) : null;

  if (!state || !Array.isArray(state.budgets) || state.budgets.length === 0) {
    return { dueCount: 0, newNotifications: 0, emailSent: false };
  }

  const emailEnabled = state.settings?.emailRemindersEnabled !== false;
  const remindDaysBefore = Math.max(0, Math.min(7, state.settings?.remindDaysBefore ?? 1));

  const activeBudget =
    state.budgets.find((b) => b.id === state.activeBudgetId) || state.budgets[0];
  const activeCycle =
    activeBudget.paymentCycles?.find((c) => c.id === activeBudget.activeCycleId) ||
    activeBudget.paymentCycles?.[0];

  if (!activeCycle || !Array.isArray(activeCycle.expensePayments)) {
    return { dueCount: 0, newNotifications: 0, emailSent: false };
  }

  const now = new Date();
  const today = toIsoDate(now);
  const thresholdDate = addDaysIso(now, remindDaysBefore);
  const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // 30-day TTL

  const duePayments = activeCycle.expensePayments.filter(
    (p) => p.status !== 'paid' && p.dueDate && p.dueDate <= thresholdDate
  );

  if (duePayments.length === 0) {
    return { dueCount: 0, newNotifications: 0, emailSent: false };
  }

  const notifCol = await getNotificationsCollection();
  const emailItems: DueExpenseEmailItem[] = [];
  let newNotifications = 0;

  for (const p of duePayments) {
    const status: 'overdue' | 'due_today' | 'due_soon' =
      p.dueDate < today ? 'overdue' : p.dueDate === today ? 'due_today' : 'due_soon';

    const dedupeKey = `${today}:${p.id}`;
    const amountFormatted = formatAmount(p.amount, activeBudget.currency);

    const title =
      status === 'overdue'
        ? `Overdue: ${p.name}`
        : status === 'due_today'
        ? `Due Today: ${p.name}`
        : `Upcoming Due: ${p.name}`;

    const message = `${amountFormatted} · Due ${p.dueDate} (${activeCycle.label})`;

    const res = await notifCol.updateOne(
      { userId: params.userId, dedupeKey },
      {
        $setOnInsert: {
          userId: params.userId,
          dedupeKey,
          type: status,
          title,
          message,
          expenseName: p.name,
          amount: p.amount,
          currency: activeBudget.currency,
          dueDate: p.dueDate,
          read: false,
          createdAt: now.toISOString(),
          expiresAt,
        },
      },
      { upsert: true }
    );

    const wasNewlyCreated = Boolean(res.upsertedId);
    if (wasNewlyCreated) {
      newNotifications += 1;
    }

    if (wasNewlyCreated || params.forceEmail) {
      emailItems.push({
        name: p.name,
        amountFormatted,
        dueDate: p.dueDate,
        periodLabel: `${p.periodStart} – ${p.periodEnd}`,
        status,
      });
    }
  }

  let emailSent = false;
  if (params.sendEmail && (emailEnabled || params.forceEmail) && emailItems.length > 0) {
    await sendDueExpensesReminderEmail(
      params.email,
      params.name,
      `${activeBudget.name} (${activeCycle.label})`,
      emailItems
    );
    emailSent = true;
  }

  return {
    dueCount: duePayments.length,
    newNotifications,
    emailSent,
  };
}
