import { useState } from 'react';
import { Pencil, ShieldCheck, CalendarClock } from 'lucide-react';
import type { Budget, Category, Transaction } from '../types';
import { formatINR } from '../utils/currency';
import {
  calculateMonthlySummary,
  calculateSafeDailySpend,
  getBudgetStatus,
  type BudgetColor,
} from '../utils/finance';
import { CategoryIcon } from '../utils/icons';
import { MonthSwitcher } from './MonthSwitcher';

interface BudgetTabProps {
  monthKey: string;
  onMonthChange: (mk: string) => void;
  transactions: Transaction[];
  categories: Category[];
  budgets: Budget[];
  onSaveBudget: (id: string, limit: number) => Promise<void>;
}

const BAR_COLORS: Record<BudgetColor, string> = {
  green: 'bg-[#10B981]',
  amber: 'bg-[#F59E0B]',
  red: 'bg-[#EF4444]',
};

const TEXT_COLORS: Record<BudgetColor, string> = {
  green: 'text-[#10B981]',
  amber: 'text-[#F59E0B]',
  red: 'text-[#EF4444]',
};

export function BudgetTab({
  monthKey,
  onMonthChange,
  transactions,
  categories,
  budgets,
  onSaveBudget,
}: BudgetTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [limitInput, setLimitInput] = useState<string>('');

  const budgetMap = new Map(budgets.map((b) => [b.targetId, b.limit]));
  const overallLimit = budgetMap.get('overall') ?? 0;
  const summary = calculateMonthlySummary(transactions, monthKey);
  const overallStatus = getBudgetStatus(summary.totalSelavu, overallLimit);
  const safeDaily = calculateSafeDailySpend(overallLimit, summary.totalSelavu, monthKey);

  const selavuCategories = categories
    .filter((c) => c.type === 'selavu')
    .sort((a, b) => a.order - b.order);

  const spentByCategory = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.type === 'selavu' && tx.date.startsWith(monthKey) && tx.categoryId) {
      spentByCategory.set(
        tx.categoryId,
        (spentByCategory.get(tx.categoryId) ?? 0) + tx.amount,
      );
    }
  }

  const startEdit = (id: string, currentLimit: number) => {
    setEditingId(id);
    setLimitInput(currentLimit > 0 ? String(currentLimit) : '');
  };

  const commitEdit = async (id: string) => {
    const val = Math.max(0, Number(limitInput) || 0);
    await onSaveBudget(id, val);
    setEditingId(null);
  };

  return (
    <div className="space-y-4 pb-24">
      <MonthSwitcher monthKey={monthKey} onChange={onMonthChange} />

      {/* Overall Monthly Budget + Safe Daily Spend */}
      <div className="bg-[var(--bg-surface)] rounded-2xl p-4 border border-[var(--border-subtle)] space-y-3 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="w-4 h-4 text-[#10B981] shrink-0" />
            <h3 className="text-sm font-semibold text-[var(--text-primary)] truncate">
              Overall Monthly Limit
            </h3>
          </div>
          {editingId === 'overall' ? (
            <div className="flex items-center gap-1.5 shrink-0">
              <input
                type="number"
                value={limitInput}
                onChange={(e) => setLimitInput(e.target.value)}
                className="w-24 bg-[var(--bg-input)] text-[var(--text-primary)] text-xs rounded-lg px-2 py-1 border border-[var(--border-strong)] focus:outline-none"
                placeholder="₹ Limit"
                autoFocus
              />
              <button
                type="button"
                onClick={() => commitEdit('overall')}
                className="px-2.5 py-1 rounded-lg text-xs font-bold"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                Save
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => startEdit('overall', overallLimit)}
              className="flex items-center gap-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-2.5 py-1 rounded-lg shrink-0"
            >
              <span>{overallLimit > 0 ? formatINR(overallLimit, false) : 'Set Limit'}</span>
              <Pencil className="w-3 h-3" />
            </button>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--text-muted)]">
              Spent:{' '}
              <strong className="text-[var(--text-primary)]">
                {formatINR(summary.totalSelavu)}
              </strong>
            </span>
            <span className={`font-bold ${TEXT_COLORS[overallStatus.color]}`}>
              {overallStatus.percent.toFixed(0)}%
            </span>
          </div>
          <div className="w-full h-2.5 bg-[var(--border-subtle)] rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${BAR_COLORS[overallStatus.color]}`}
              style={{ width: `${Math.min(100, overallStatus.percent)}%` }}
            />
          </div>
        </div>

        {/* Safe Daily Spend */}
        <div className="bg-[var(--bg-surface-2)] rounded-xl p-3 border border-[var(--border-subtle)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <CalendarClock className="w-4 h-4 text-[#F59E0B] shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                Safe Daily Spend
              </div>
              <div className="text-[10px] text-[var(--text-muted)]">
                {formatINR(safeDaily.remainingBudget, false)} left ÷ {safeDaily.remainingDays} days
              </div>
            </div>
          </div>
          <div className="text-base font-bold text-[#10B981] shrink-0">
            {formatINR(safeDaily.safeDaily)}
            <span className="text-[10px] text-[var(--text-muted)] font-normal">/day</span>
          </div>
        </div>
      </div>

      {/* Individual Category Limits */}
      <div className="bg-[var(--bg-surface)] rounded-2xl p-4 border border-[var(--border-subtle)] space-y-3 shadow-sm">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          Category Limits
        </h3>

        <div className="space-y-3">
          {selavuCategories.map((cat) => {
            const limit = budgetMap.get(cat.id) ?? 0;
            const spent = spentByCategory.get(cat.id) ?? 0;
            const status = limit > 0 ? getBudgetStatus(spent, limit) : null;

            return (
              <div
                key={cat.id}
                className="bg-[var(--bg-surface-2)] rounded-xl p-3 border border-[var(--border-subtle)] space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${cat.color}22`, color: cat.color }}
                    >
                      <CategoryIcon name={cat.icon} className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        {cat.name}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        Spent: {formatINR(spent)}
                      </div>
                    </div>
                  </div>

                  {editingId === cat.id ? (
                    <div className="flex items-center gap-1 shrink-0">
                      <input
                        type="number"
                        value={limitInput}
                        onChange={(e) => setLimitInput(e.target.value)}
                        className="w-20 bg-[var(--bg-input)] text-[var(--text-primary)] text-xs rounded-lg px-2 py-1 border border-[var(--border-strong)] focus:outline-none"
                        placeholder="₹"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => commitEdit(cat.id)}
                        className="px-2 py-1 rounded-lg text-xs font-bold"
                        style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                      >
                        OK
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => startEdit(cat.id, limit)}
                      className="flex items-center gap-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2 py-1 rounded-lg shrink-0"
                    >
                      <span>{limit > 0 ? formatINR(limit, false) : 'Set Cap'}</span>
                      <Pencil className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {status && (
                  <div className="space-y-1">
                    <div className="w-full h-1.5 bg-[var(--border-subtle)] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${BAR_COLORS[status.color]}`}
                        style={{ width: `${Math.min(100, status.percent)}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[10px]">
                      <span className={TEXT_COLORS[status.color]}>
                        {status.percent.toFixed(0)}% used
                      </span>
                      <span className="text-[var(--text-muted)]">
                        {status.remaining >= 0
                          ? `${formatINR(status.remaining)} left`
                          : `Over by ${formatINR(Math.abs(status.remaining))}`}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
