import { describe, expect, it } from 'vitest';
import {
  extractAmountFromText,
  extractDateFromText,
  parseFinanceCommandLocally,
} from '@/services/localCommandParser';

const CONTEXT = {
  expenseNames: ['Groceries', 'Transportation', 'Water', 'Mobile data', 'Cooking gas'],
  todayIso: '2026-12-29',
};

describe('localCommandParser', () => {
  it('extracts Naira, comma-formatted, and k-shorthand amounts accurately', () => {
    expect(extractAmountFromText('Add ₦6,500 for rice')).toBe(6500);
    expect(extractAmountFromText('spent 4.5k on groceries')).toBe(4500);
    expect(extractAmountFromText('paid 10 thousand for water')).toBe(10000);
  });

  it('extracts today, yesterday, and tomorrow dates accurately', () => {
    expect(extractDateFromText('bought rice today', '2026-12-29')).toBe('2026-12-29');
    expect(extractDateFromText('bought rice yesterday', '2026-12-29')).toBe('2026-12-28');
    expect(extractDateFromText('due tomorrow', '2026-12-29')).toBe('2026-12-30');
  });

  it('parses a groceries spending log command', () => {
    const res = parseFinanceCommandLocally(
      'Add 6500 for rice and beans to groceries yesterday',
      CONTEXT
    );
    expect(res).toEqual({
      type: 'add_expense_spend_log',
      expenseName: 'Groceries',
      title: 'Rice and beans',
      amount: 6500,
      date: '2026-12-28',
    });
  });

  it('parses mark expense as paid commands even when expenseNames is empty', () => {
    const res = parseFinanceCommandLocally('Mark water as paid today', CONTEXT);
    expect(res).toEqual({
      type: 'mark_expense_paid',
      expenseName: 'Water',
      date: '2026-12-29',
    });

    const resEmpty = parseFinanceCommandLocally('Mark water as paid', {
      expenseNames: [],
      todayIso: '2026-12-29',
    });
    expect(resEmpty).toEqual({
      type: 'mark_expense_paid',
      expenseName: 'Water',
      date: '2026-12-29',
    });
  });

  it('parses free spending log commands with inferred category', () => {
    const res = parseFinanceCommandLocally(
      'Log 3000 for cinema snacks under free spending',
      CONTEXT
    );
    expect(res).toEqual({
      type: 'add_free_spending',
      title: 'Cinema snacks',
      category: 'Entertainment',
      amount: 3000,
      date: '2026-12-29',
    });
  });

  it('parses emergency fund deposits and withdrawals', () => {
    const dep = parseFinanceCommandLocally('Deposit 10k into emergency fund', CONTEXT);
    expect(dep?.type).toBe('add_emergency_log');
    if (dep?.type === 'add_emergency_log') {
      expect(dep.entryType).toBe('deposit');
      expect(dep.amount).toBe(10000);
    }

    const wd = parseFinanceCommandLocally(
      'Withdraw 5000 from emergency fund for car repair',
      CONTEXT
    );
    expect(wd?.type).toBe('add_emergency_log');
    if (wd?.type === 'add_emergency_log') {
      expect(wd.entryType).toBe('withdrawal');
      expect(wd.amount).toBe(5000);
    }
  });

  it('parses gentle reminder notes and wealth completion commands', () => {
    expect(
      parseFinanceCommandLocally('Remind me to buy cooking gas on Friday', CONTEXT)
    ).toEqual({
      type: 'add_reminder_note',
      text: 'Buy cooking gas on Friday',
    });

    expect(
      parseFinanceCommandLocally('Mark this month savings as saved', CONTEXT)
    ).toEqual({
      type: 'mark_wealth_completed',
      kind: 'savings',
    });
  });
});
