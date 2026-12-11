import type { Account, Category, PettiDenominations, Transaction } from '../types';

export interface AccountBalances {
  cashPetti: number;
  atm: number;
  bankUpi: number;
  total: number;
}

export function calculateAccountBalances(
  accounts: Account[],
  transactions: Transaction[],
): AccountBalances {
  let cashPetti = accounts.find((a) => a.accountType === 'cash_petti')?.openingBalance ?? 0;
  let atm = accounts.find((a) => a.accountType === 'atm')?.openingBalance ?? 0;
  let bankUpi = accounts.find((a) => a.accountType === 'bank_upi')?.openingBalance ?? 0;

  for (const tx of transactions) {
    if (tx.type === 'varavu') {
      if (tx.accountId === 'cash_petti') cashPetti += tx.amount;
      else if (tx.accountId === 'atm') atm += tx.amount;
      else if (tx.accountId === 'bank_upi') bankUpi += tx.amount;
    } else if (tx.type === 'selavu') {
      if (tx.accountId === 'cash_petti') cashPetti -= tx.amount;
      else if (tx.accountId === 'atm') atm -= tx.amount;
      else if (tx.accountId === 'bank_upi') bankUpi -= tx.amount;
    } else if (tx.type === 'transfer') {
      if (tx.accountId === 'cash_petti') cashPetti -= tx.amount;
      else if (tx.accountId === 'atm') atm -= tx.amount;
      else if (tx.accountId === 'bank_upi') bankUpi -= tx.amount;

      if (tx.toAccountId === 'cash_petti') cashPetti += tx.amount;
      else if (tx.toAccountId === 'atm') atm += tx.amount;
      else if (tx.toAccountId === 'bank_upi') bankUpi += tx.amount;
    }
  }

  return {
    cashPetti: Math.round(cashPetti * 100) / 100,
    atm: Math.round(atm * 100) / 100,
    bankUpi: Math.round(bankUpi * 100) / 100,
    total: Math.round((cashPetti + atm + bankUpi) * 100) / 100,
  };
}

export function getMonthKey(dateInput: Date | string): string {
  if (typeof dateInput === 'string') {
    return dateInput.slice(0, 7);
  }
  const y = dateInput.getFullYear();
  const m = String(dateInput.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const d = new Date(Number(yStr), Number(mStr) - 1 + delta, 1);
  return getMonthKey(d);
}

export function formatMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const d = new Date(Number(yStr), Number(mStr) - 1, 1);
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export interface MonthlySummary {
  totalVaravu: number;
  totalSelavu: number;
  netBalance: number;
}

export function calculateMonthlySummary(
  transactions: Transaction[],
  monthKey: string,
): MonthlySummary {
  let totalVaravu = 0;
  let totalSelavu = 0;

  for (const tx of transactions) {
    if (!tx.date.startsWith(monthKey)) continue;
    if (tx.type === 'varavu') totalVaravu += tx.amount;
    else if (tx.type === 'selavu') totalSelavu += tx.amount;
  }

  return {
    totalVaravu: Math.round(totalVaravu * 100) / 100,
    totalSelavu: Math.round(totalSelavu * 100) / 100,
    netBalance: Math.round((totalVaravu - totalSelavu) * 100) / 100,
  };
}

export interface DailyGroup {
  date: string;
  varavuSubtotal: number;
  selavuSubtotal: number;
  transactions: Transaction[];
}

export function groupTransactionsByDate(transactions: Transaction[]): DailyGroup[] {
  const map = new Map<string, DailyGroup>();

  for (const tx of transactions) {
    let group = map.get(tx.date);
    if (!group) {
      group = {
        date: tx.date,
        varavuSubtotal: 0,
        selavuSubtotal: 0,
        transactions: [],
      };
      map.set(tx.date, group);
    }
    group.transactions.push(tx);
    if (tx.type === 'varavu') group.varavuSubtotal += tx.amount;
    else if (tx.type === 'selavu') group.selavuSubtotal += tx.amount;
  }

  const groups = Array.from(map.values());
  groups.sort((a, b) => b.date.localeCompare(a.date));
  for (const g of groups) {
    g.transactions.sort((a, b) => b.createdAt - a.createdAt);
  }
  return groups;
}

export interface CategoryBreakdownItem {
  categoryId: string;
  name: string;
  color: string;
  icon: string;
  total: number;
  percentage: number;
}

export function calculateCategoryBreakdown(
  transactions: Transaction[],
  categories: Category[],
  monthKey: string,
  type: 'varavu' | 'selavu',
): CategoryBreakdownItem[] {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const totals = new Map<string, number>();
  let grandTotal = 0;

  for (const tx of transactions) {
    if (tx.type !== type || !tx.date.startsWith(monthKey)) continue;
    const catId = tx.categoryId ?? 'uncategorized';
    totals.set(catId, (totals.get(catId) ?? 0) + tx.amount);
    grandTotal += tx.amount;
  }

  const items: CategoryBreakdownItem[] = [];
  for (const [catId, total] of totals.entries()) {
    const cat = catMap.get(catId);
    items.push({
      categoryId: catId,
      name: cat?.name ?? 'Other',
      color: cat?.color ?? '#6B7280',
      icon: cat?.icon ?? 'CircleDot',
      total: Math.round(total * 100) / 100,
      percentage: grandTotal > 0 ? Math.round((total / grandTotal) * 1000) / 10 : 0,
    });
  }

  items.sort((a, b) => b.total - a.total);
  return items;
}

export interface MonthlyBarPoint {
  monthKey: string;
  label: string;
  varavu: number;
  selavu: number;
}

export function calculateMonthlyComparison(
  transactions: Transaction[],
  endMonthKey: string,
  monthsCount = 6,
): MonthlyBarPoint[] {
  const points: MonthlyBarPoint[] = [];
  for (let i = monthsCount - 1; i >= 0; i--) {
    const mk = shiftMonthKey(endMonthKey, -i);
    const summary = calculateMonthlySummary(transactions, mk);
    const [yStr, mStr] = mk.split('-');
    const d = new Date(Number(yStr), Number(mStr) - 1, 1);
    points.push({
      monthKey: mk,
      label: d.toLocaleDateString('en-US', { month: 'short' }),
      varavu: summary.totalVaravu,
      selavu: summary.totalSelavu,
    });
  }
  return points;
}

export type BudgetColor = 'green' | 'amber' | 'red';

export interface BudgetStatus {
  percent: number;
  color: BudgetColor;
  remaining: number;
}

export function getBudgetStatus(spent: number, limit: number): BudgetStatus {
  if (limit <= 0) {
    return {
      percent: spent > 0 ? 100 : 0,
      color: spent > 0 ? 'red' : 'green',
      remaining: -spent,
    };
  }
  const percent = (spent / limit) * 100;
  let color: BudgetColor = 'green';
  if (percent >= 100) color = 'red';
  else if (percent >= 80) color = 'amber';

  return {
    percent: Math.round(percent * 10) / 10,
    color,
    remaining: Math.round((limit - spent) * 100) / 100,
  };
}

export interface SafeDailySpendResult {
  safeDaily: number;
  remainingBudget: number;
  remainingDays: number;
}

export function calculateSafeDailySpend(
  limit: number,
  spent: number,
  monthKey: string,
  referenceDate: Date = new Date(),
): SafeDailySpendResult {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const monthIdx = Number(mStr) - 1;
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();

  const refMonthKey = getMonthKey(referenceDate);
  let remainingDays = daysInMonth;

  if (monthKey === refMonthKey) {
    remainingDays = Math.max(1, daysInMonth - referenceDate.getDate() + 1);
  } else if (monthKey < refMonthKey) {
    remainingDays = 0;
  }

  const remainingBudget = Math.max(0, Math.round((limit - spent) * 100) / 100);
  const safeDaily =
    remainingDays > 0 ? Math.round((remainingBudget / remainingDays) * 100) / 100 : 0;

  return { safeDaily, remainingBudget, remainingDays };
}

export function calculatePettiDrawerTotal(d: PettiDenominations): number {
  return (
    d.d500 * 500 +
    d.d200 * 200 +
    d.d100 * 100 +
    d.d50 * 50 +
    d.d20 * 20 +
    d.d10 * 10 +
    d.coins
  );
}
