import { describe, it, expect } from 'vitest';
import type { Account, Transaction } from '../types';
import {
  calculateAccountBalances,
  calculateMonthlySummary,
  calculatePettiDrawerTotal,
  calculateSafeDailySpend,
  getBudgetStatus,
} from './finance';
import { evaluateExpression } from './calculator';
import { formatINR } from './currency';

const BASE_ACCOUNTS: Account[] = [
  { id: 'shop:cash_petti', labelId: 'shop', accountType: 'cash_petti', name: 'Cash Petti', openingBalance: 1000 },
  { id: 'shop:atm', labelId: 'shop', accountType: 'atm', name: 'ATM', openingBalance: 2000 },
  { id: 'shop:bank_upi', labelId: 'shop', accountType: 'bank_upi', name: 'Bank / UPI', openingBalance: 5000 },
];

const makeTx = (overrides: Partial<Transaction>): Transaction => ({
  id: 'tx-1',
  labelId: 'shop',
  type: 'varavu',
  amount: 0,
  date: '2026-12-10',
  createdAt: 1000,
  categoryId: 'v_counter',
  accountId: 'cash_petti',
  toAccountId: null,
  note: '',
  receiptImage: null,
  isSample: false,
  ...overrides,
});

describe('calculateAccountBalances & Transfers', () => {
  it('computes Cash Petti, ATM, Bank/UPI, and Total Shop Balance accurately', () => {
    const txs: Transaction[] = [
      makeTx({ id: '1', type: 'varavu', amount: 2500, accountId: 'cash_petti' }),
      makeTx({ id: '2', type: 'varavu', amount: 1500, accountId: 'bank_upi' }),
      makeTx({ id: '3', type: 'selavu', amount: 500, accountId: 'cash_petti' }),
      makeTx({ id: '4', type: 'selavu', amount: 1000, accountId: 'bank_upi' }),
      makeTx({ id: '5', type: 'selavu', amount: 500, accountId: 'atm' }),
    ];

    const res = calculateAccountBalances(BASE_ACCOUNTS, txs);
    expect(res.cashPetti).toBe(3000); // 1000 + 2500 - 500
    expect(res.atm).toBe(1500); // 2000 - 500
    expect(res.bankUpi).toBe(5500); // 5000 + 1500 - 1000
    expect(res.total).toBe(10000);
  });

  it('handles Cash-to-Bank and Bank-to-ATM transfers without changing total balance or monthly Varavu/Selavu', () => {
    const txs: Transaction[] = [
      makeTx({ id: '1', type: 'varavu', amount: 10000, accountId: 'cash_petti' }),
      makeTx({
        id: '2',
        type: 'transfer',
        amount: 4000,
        categoryId: null,
        accountId: 'cash_petti',
        toAccountId: 'bank_upi',
      }),
      makeTx({
        id: '2b',
        type: 'transfer',
        amount: 1000,
        categoryId: null,
        accountId: 'bank_upi',
        toAccountId: 'atm',
      }),
      makeTx({ id: '3', type: 'selavu', amount: 1200, accountId: 'bank_upi' }),
    ];

    const balances = calculateAccountBalances(BASE_ACCOUNTS, txs);
    expect(balances.cashPetti).toBe(7000); // 1000 + 10000 - 4000
    expect(balances.atm).toBe(3000); // 2000 + 1000
    expect(balances.bankUpi).toBe(6800); // 5000 + 4000 - 1000 - 1200
    expect(balances.total).toBe(16800);

    const summary = calculateMonthlySummary(txs, '2026-12');
    expect(summary.totalVaravu).toBe(10000);
    expect(summary.totalSelavu).toBe(1200);
    expect(summary.netBalance).toBe(8800);
  });
});

describe('Budget thresholds & Safe Daily Spend', () => {
  it('assigns green (<80%), amber (80%-99%), and red (>=100%)', () => {
    expect(getBudgetStatus(7999, 10000).color).toBe('green');
    expect(getBudgetStatus(8000, 10000).color).toBe('amber');
    expect(getBudgetStatus(9999, 10000).color).toBe('amber');
    expect(getBudgetStatus(10000, 10000).color).toBe('red');
    expect(getBudgetStatus(12500, 10000).color).toBe('red');
  });

  it('calculates Safe Daily Spend = Remaining Budget / Remaining Days in Month', () => {
    // Dec 2026 has 31 days; on Dec 10, remaining days inclusive = 31 - 10 + 1 = 22
    const refDate = new Date(2026, 11, 10);
    const res = calculateSafeDailySpend(30000, 8000, '2026-12', refDate);
    expect(res.remainingBudget).toBe(22000);
    expect(res.remainingDays).toBe(22);
    expect(res.safeDaily).toBe(1000);
  });

  it('clamps Safe Daily Spend to 0 when budget is exceeded', () => {
    const refDate = new Date(2026, 11, 10);
    const res = calculateSafeDailySpend(10000, 12500, '2026-12', refDate);
    expect(res.remainingBudget).toBe(0);
    expect(res.safeDaily).toBe(0);
  });
});

describe('Calculator & Currency & Petti Check', () => {
  it('evaluates inline arithmetic expressions with precedence', () => {
    expect(evaluateExpression('120+45×2-10')).toBe(200);
    expect(evaluateExpression('1000÷4')).toBe(250);
    expect(evaluateExpression('50+25.5')).toBe(75.5);
    expect(evaluateExpression('100÷0')).toBeNull();
  });

  it('formats Indian Rupees cleanly', () => {
    expect(formatINR(1250)).toBe('₹1,250.00');
    expect(formatINR(125000, false)).toBe('₹1,25,000');
  });

  it('sums Indian currency denominations for Petti Check', () => {
    const total = calculatePettiDrawerTotal({
      d500: 4, // 2000
      d200: 3, // 600
      d100: 5, // 500
      d50: 2, // 100
      d20: 5, // 100
      d10: 5, // 50
      coins: 35, // 35
    });
    expect(total).toBe(3385);
  });
});
