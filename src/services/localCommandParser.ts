import type { FreeSpendingLog } from '@/types/finance';
import { getTodayISO, pad2 } from '@/utils/finance';

export type ParsedFinanceAction =
  | {
      type: 'add_expense_spend_log';
      expenseName: string;
      title: string;
      amount: number;
      date: string;
      note?: string;
    }
  | {
      type: 'mark_expense_paid';
      expenseName: string;
      date: string;
    }
  | {
      type: 'add_free_spending';
      title: string;
      category: FreeSpendingLog['category'];
      amount: number;
      date: string;
    }
  | {
      type: 'add_emergency_log';
      title: string;
      entryType: 'deposit' | 'withdrawal';
      amount: number;
      date: string;
    }
  | {
      type: 'add_reminder_note';
      text: string;
    }
  | {
      type: 'mark_wealth_completed';
      kind: 'savings' | 'investments' | 'emergency';
    };

export interface ParseContext {
  expenseNames: string[];
  todayIso?: string;
}

function shiftDays(baseIso: string, deltaDays: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

export function extractDateFromText(text: string, todayIso = getTodayISO()): string {
  const lower = text.toLowerCase();
  if (/\byesterday\b/.test(lower)) return shiftDays(todayIso, -1);
  if (/\btomorrow\b/.test(lower)) return shiftDays(todayIso, 1);
  const isoMatch = text.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch) return isoMatch[1];
  return todayIso;
}

export function extractAmountFromText(text: string): number | null {
  // Matches e.g. "₦6,500", "$45.50", "4.5k", "5k", "10,000", "2500"
  const kMatch = text.match(/(?:[₦$£€₵]\s*)?(\d+(?:\.\d+)?)\s*k\b/i);
  if (kMatch) {
    return Math.round(parseFloat(kMatch[1]) * 1000);
  }

  const thousandMatch = text.match(/(\d+(?:\.\d+)?)\s*thousand\b/i);
  if (thousandMatch) {
    return Math.round(parseFloat(thousandMatch[1]) * 1000);
  }

  const numMatch = text.match(/(?:[₦$£€₵]\s*)?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d{1,2})?)/);
  if (numMatch) {
    const val = parseFloat(numMatch[1].replace(/,/g, ''));
    if (!Number.isNaN(val) && val > 0) return val;
  }

  return null;
}

function findMatchingExpense(text: string, expenseNames: string[]): string | null {
  const lower = text.toLowerCase();
  // Exact substring match (longest first)
  const sorted = [...expenseNames].sort((a, b) => b.length - a.length);
  for (const name of sorted) {
    if (lower.includes(name.toLowerCase())) return name;
  }
  // Singular/plural tolerance (e.g. "grocery" -> "Groceries")
  for (const name of sorted) {
    const stem = name.toLowerCase().replace(/(ies|es|s)$/, '');
    if (stem.length >= 4 && lower.includes(stem)) return name;
  }
  return null;
}

function cleanItemTitle(raw: string, expenseName?: string): string {
  let cleaned = raw
    .replace(/(?:[₦$£€₵]\s*)?\d+(?:,\d{3})*(?:\.\d+)?\s*(?:k|thousand|naira|ngn|dollars|usd)?/gi, '')
    .replace(/\b(add|log|spend|spent|paid|pay|bought|buy|record|put|entry|entries|spending|expense|expenses|for|to|in|into|under|on|my|the|a|an|today|yesterday|tomorrow|free\s*spending|free\s*money|emergency\s*fund|deposit|withdraw|withdrawal)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (expenseName) {
    const escaped = expenseName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    cleaned = cleaned.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), '').replace(/\s+/g, ' ').trim();
    const stem = expenseName.replace(/(ies|es|s)$/i, '');
    if (stem.length >= 4) {
      cleaned = cleaned
        .replace(new RegExp(`\\b${stem}\\w*\\b`, 'gi'), '')
        .replace(/\s+/g, ' ')
        .trim();
    }
  }

  if (!cleaned) return expenseName ? `${expenseName} purchase` : 'Purchase';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function inferFreeSpendingCategory(text: string): FreeSpendingLog['category'] {
  const lower = text.toLowerCase();
  if (/(cinema|movie|game|concert|party|hangout|club|bowling)/.test(lower)) {
    return 'Entertainment';
  }
  if (/(lunch|dinner|breakfast|food|coffee|snack|restaurant|eat|drink|pizza|shawarma)/.test(lower)) {
    return 'Dining';
  }
  if (/(netflix|spotify|youtube|apple|subscription|prime|icloud)/.test(lower)) {
    return 'Subscriptions';
  }
  if (/(gift|present|birthday|donation)/.test(lower)) {
    return 'Gifts';
  }
  if (/(shirt|shoe|clothes|bag|shop|shopping|amazon|jumia|perfume)/.test(lower)) {
    return 'Shopping';
  }
  return 'Other';
}

/**
 * Fast, 100% offline deterministic NLP parser for common voice & text finance commands.
 * Returns null if the utterance is ambiguous so the Offline Edge LLM can handle it.
 */
export function parseFinanceCommandLocally(
  rawText: string,
  context: ParseContext
): ParsedFinanceAction | null {
  const text = rawText.trim();
  if (!text) return null;

  const lower = text.toLowerCase();
  const todayIso = context.todayIso || getTodayISO();
  const date = extractDateFromText(text, todayIso);
  const amount = extractAmountFromText(text);

  // 1. Reminder notes
  if (/^(remind me|add (a )?reminder|note to self|gentle reminder)/i.test(text)) {
    const reminderText = text
      .replace(/^(remind me( to)?|add (a )?reminder( to)?|note to self:?|gentle reminder:?)/i, '')
      .trim();
    if (reminderText.length >= 2) {
      return {
        type: 'add_reminder_note',
        text: reminderText.charAt(0).toUpperCase() + reminderText.slice(1),
      };
    }
  }

  // 2. Mark monthly wealth transfer completed (savings / investments / emergency fund)
  if (/\b(mark|marked|done|completed|finished)\b/.test(lower)) {
    if (/\bsavings?\b|\bsaved\b/.test(lower) && !amount) {
      return { type: 'mark_wealth_completed', kind: 'savings' };
    }
    if (/\binvest(ment|ments|ed)?\b/.test(lower) && !amount) {
      return { type: 'mark_wealth_completed', kind: 'investments' };
    }
    if (/\bemergency\s*fund\b/.test(lower) && !amount) {
      return { type: 'mark_wealth_completed', kind: 'emergency' };
    }
  }

  // 3. Emergency fund deposit / withdrawal
  if (/\bemergency\s*fund\b/.test(lower) && amount) {
    const isWithdrawal = /\b(withdraw|withdrawal|took|take|used|pull)\b/.test(lower);
    return {
      type: 'add_emergency_log',
      entryType: isWithdrawal ? 'withdrawal' : 'deposit',
      title: cleanItemTitle(text) || (isWithdrawal ? 'Emergency withdrawal' : 'Emergency deposit'),
      amount,
      date,
    };
  }

  // 4. Free spending log
  if (/\b(free\s*spending|free\s*money|personal\s*spending)\b/.test(lower) && amount) {
    return {
      type: 'add_free_spending',
      title: cleanItemTitle(text),
      category: inferFreeSpendingCategory(text),
      amount,
      date,
    };
  }

  // 5. Match against user's Essential Expenses (e.g. Groceries, Water, Transportation)
  const matchedExpense = findMatchingExpense(text, context.expenseNames);

  if (matchedExpense) {
    // If amount is present -> add spending log entry for that expense
    if (amount) {
      return {
        type: 'add_expense_spend_log',
        expenseName: matchedExpense,
        title: cleanItemTitle(text, matchedExpense),
        amount,
        date,
      };
    }
    // If no amount and mentions paid/mark -> mark expense as paid
    if (/\b(paid|pay|mark|done|settled)\b/.test(lower)) {
      return {
        type: 'mark_expense_paid',
        expenseName: matchedExpense,
        date,
      };
    }
  }

  // 5b. Generic "mark <expense> as paid" / "paid <expense>" even if expense name wasn't preloaded
  if (!amount) {
    const markPaidMatch = text.match(
      /^(?:mark|set|flag)\s+(.+?)\s+(?:as\s+)?(?:paid|done|settled)(?:\s+(?:today|yesterday|tomorrow))?$/i
    );
    const paidPrefixMatch = text.match(
      /^(?:i\s+)?paid\s+(?:for\s+)?(?:my\s+)?(.+?)(?:\s+(?:today|yesterday|tomorrow))?$/i
    );
    const extracted = (markPaidMatch?.[1] || paidPrefixMatch?.[1] || '').trim();
    if (extracted.length >= 2 && extracted.length <= 40) {
      const normalized = extracted.charAt(0).toUpperCase() + extracted.slice(1);
      return {
        type: 'mark_expense_paid',
        expenseName: normalized,
        date,
      };
    }
  }

  // 6. Generic grocery keyword fallback even if user hasn't renamed it yet
  if (/\bgrocer(y|ies)\b/.test(lower) && amount) {
    return {
      type: 'add_expense_spend_log',
      expenseName: matchedExpense || 'Groceries',
      title: cleanItemTitle(text, 'Groceries'),
      amount,
      date,
    };
  }

  // 6b. Generic "add <amount> for <item> to/under <expense>" fallback
  if (amount) {
    const toExpenseMatch = text.match(/\b(?:to|under|in|into)\s+(?:my\s+)?([a-z][a-z\s]{2,25}?)(?:\s+(?:log|spending|budget|today|yesterday|tomorrow))?$/i);
    if (toExpenseMatch?.[1]) {
      const targetName = toExpenseMatch[1].trim();
      const capitalized = targetName.charAt(0).toUpperCase() + targetName.slice(1);
      return {
        type: 'add_expense_spend_log',
        expenseName: capitalized,
        title: cleanItemTitle(text, capitalized),
        amount,
        date,
      };
    }
  }

  // 7. Generic "spent X on Y" fallback -> Free Spending
  if (/\b(spent|bought|paid)\b/.test(lower) && amount) {
    return {
      type: 'add_free_spending',
      title: cleanItemTitle(text),
      category: inferFreeSpendingCategory(text),
      amount,
      date,
    };
  }

  return null;
}
