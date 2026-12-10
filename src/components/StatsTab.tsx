import { useState } from 'react';
import { X } from 'lucide-react';
import type { Category, Transaction } from '../types';
import { formatINR } from '../utils/currency';
import {
  calculateCategoryBreakdown,
  calculateMonthlyComparison,
} from '../utils/finance';
import { CategoryIcon } from '../utils/icons';
import { MonthSwitcher } from './MonthSwitcher';

interface StatsTabProps {
  monthKey: string;
  onMonthChange: (mk: string) => void;
  transactions: Transaction[];
  categories: Category[];
  onEditTransaction: (tx: Transaction) => void;
}

export function StatsTab({
  monthKey,
  onMonthChange,
  transactions,
  categories,
  onEditTransaction,
}: StatsTabProps) {
  const [breakdownType, setBreakdownType] = useState<'selavu' | 'varavu'>('selavu');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);

  const breakdown = calculateCategoryBreakdown(
    transactions,
    categories,
    monthKey,
    breakdownType,
  );
  const grandTotal = breakdown.reduce((sum, item) => sum + item.total, 0);
  const barSeries = calculateMonthlyComparison(transactions, monthKey, 6);
  const maxBarValue = Math.max(
    1,
    ...barSeries.flatMap((p) => [p.varavu, p.selavu]),
  );

  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  let cumulativePercent = 0;

  const filteredCategoryTransactions = selectedCategoryId
    ? transactions
        .filter(
          (tx) =>
            tx.date.startsWith(monthKey) &&
            tx.type === breakdownType &&
            tx.categoryId === selectedCategoryId,
        )
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
    : [];

  const selectedCategoryInfo = breakdown.find(
    (b) => b.categoryId === selectedCategoryId,
  );

  return (
    <div className="space-y-4 pb-24">
      <MonthSwitcher monthKey={monthKey} onChange={onMonthChange} />

      {/* Toggle: Selavu vs Varavu Breakdown */}
      <div className="grid grid-cols-2 gap-1.5 p-1 bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)]">
        <button
          type="button"
          onClick={() => {
            setBreakdownType('selavu');
            setSelectedCategoryId(null);
          }}
          className={`py-2 rounded-xl text-xs font-semibold transition ${
            breakdownType === 'selavu'
              ? 'bg-[#EF4444] text-white shadow'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          Selavu Breakdown
        </button>
        <button
          type="button"
          onClick={() => {
            setBreakdownType('varavu');
            setSelectedCategoryId(null);
          }}
          className={`py-2 rounded-xl text-xs font-semibold transition ${
            breakdownType === 'varavu'
              ? 'bg-[#10B981] text-black shadow'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          Varavu Breakdown
        </button>
      </div>

      {/* Interactive Donut Chart */}
      <div className="bg-[var(--bg-surface)] rounded-2xl p-4 border border-[var(--border-subtle)] shadow-sm">
        {breakdown.length === 0 ? (
          <div className="py-10 text-center text-sm text-[var(--text-muted)]">
            No {breakdownType === 'selavu' ? 'expenses' : 'income'} recorded this month.
          </div>
        ) : (
          <div className="flex flex-col items-center">
            <div className="relative w-44 h-44 flex items-center justify-center">
              <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90">
                <circle
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="transparent"
                  stroke="var(--border-subtle)"
                  strokeWidth="20"
                />
                {breakdown.map((item) => {
                  const dashLength = (item.percentage / 100) * circumference;
                  const dashOffset = -((cumulativePercent / 100) * circumference);
                  cumulativePercent += item.percentage;
                  const isSelected = selectedCategoryId === item.categoryId;
                  return (
                    <circle
                      key={item.categoryId}
                      cx="80"
                      cy="80"
                      r={radius}
                      fill="transparent"
                      stroke={item.color}
                      strokeWidth={isSelected ? 24 : 20}
                      strokeDasharray={`${dashLength} ${circumference - dashLength}`}
                      strokeDashoffset={dashOffset}
                      className="cursor-pointer transition-all duration-200"
                      onClick={() =>
                        setSelectedCategoryId(
                          isSelected ? null : item.categoryId,
                        )
                      }
                    />
                  );
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-4 text-center">
                <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  {breakdownType === 'selavu' ? 'Total Selavu' : 'Total Varavu'}
                </span>
                <span className="text-sm font-bold text-[var(--text-primary)] mt-0.5 truncate max-w-[110px]">
                  {formatINR(grandTotal, false)}
                </span>
              </div>
            </div>

            {/* Ranked List */}
            <div className="w-full mt-4 space-y-2.5">
              {breakdown.map((item) => {
                const isSelected = selectedCategoryId === item.categoryId;
                return (
                  <button
                    key={item.categoryId}
                    type="button"
                    onClick={() =>
                      setSelectedCategoryId(isSelected ? null : item.categoryId)
                    }
                    className={`w-full text-left p-2.5 rounded-xl border transition ${
                      isSelected
                        ? 'bg-[var(--bg-surface-2)] border-[var(--border-strong)]'
                        : 'bg-[var(--bg-surface-2)]/60 border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: `${item.color}22`,
                            color: item.color,
                          }}
                        >
                          <CategoryIcon name={item.icon} className="w-3.5 h-3.5" />
                        </span>
                        <span className="font-medium text-[var(--text-primary)] truncate">
                          {item.name}
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                          {item.percentage.toFixed(1)}%
                        </span>
                      </div>
                      <span className="font-bold text-[var(--text-primary)] ml-2 shrink-0">
                        {formatINR(item.total)}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[var(--border-subtle)] rounded-full overflow-hidden mt-2">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, item.percentage)}%`,
                          backgroundColor: item.color,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Tap-to-filter Drawer */}
      {selectedCategoryId && selectedCategoryInfo && (
        <div className="bg-[var(--bg-surface)] rounded-2xl p-3.5 border border-[var(--border-strong)] space-y-2">
          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold text-[var(--text-primary)]">
              {selectedCategoryInfo.name} ({filteredCategoryTransactions.length})
            </div>
            <button
              type="button"
              onClick={() => setSelectedCategoryId(null)}
              className="p-1 rounded-lg bg-[var(--bg-surface-2)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {filteredCategoryTransactions.map((tx) => (
              <button
                key={tx.id}
                type="button"
                onClick={() => onEditTransaction(tx)}
                className="w-full flex items-center justify-between py-2 text-left hover:bg-[var(--bg-surface-2)] rounded-lg px-1"
              >
                <div className="min-w-0">
                  <div className="text-xs text-[var(--text-secondary)]">{tx.date}</div>
                  {tx.note && (
                    <div className="text-[11px] text-[var(--text-muted)] truncate">
                      {tx.note}
                    </div>
                  )}
                </div>
                <span
                  className={`text-xs font-bold ${
                    tx.type === 'varavu' ? 'text-[#10B981]' : 'text-[#EF4444]'
                  }`}
                >
                  {formatINR(tx.amount)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Monthly Varavu vs Selavu Bar Chart */}
      <div className="bg-[var(--bg-surface)] rounded-2xl p-4 border border-[var(--border-subtle)] shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Varavu vs. Selavu (6 Months)
          </h3>
          <div className="flex items-center gap-3 text-[10px]">
            <span className="flex items-center gap-1 text-[var(--text-secondary)]">
              <span className="w-2 h-2 rounded-full bg-[#10B981]" /> Varavu
            </span>
            <span className="flex items-center gap-1 text-[var(--text-secondary)]">
              <span className="w-2 h-2 rounded-full bg-[#EF4444]" /> Selavu
            </span>
          </div>
        </div>

        <div className="grid grid-cols-6 gap-2 items-end h-36 pt-4">
          {barSeries.map((pt) => {
            const vHeight = Math.round((pt.varavu / maxBarValue) * 100);
            const sHeight = Math.round((pt.selavu / maxBarValue) * 100);
            const isCurrent = pt.monthKey === monthKey;
            return (
              <div key={pt.monthKey} className="flex flex-col items-center h-full justify-end">
                <div className="flex items-end gap-1 h-24 w-full justify-center">
                  <div
                    className="w-2.5 rounded-t bg-[#10B981] transition-all duration-300"
                    style={{ height: `${Math.max(pt.varavu > 0 ? 6 : 2, vHeight)}%` }}
                    title={`Varavu: ${formatINR(pt.varavu)}`}
                  />
                  <div
                    className="w-2.5 rounded-t bg-[#EF4444] transition-all duration-300"
                    style={{ height: `${Math.max(pt.selavu > 0 ? 6 : 2, sHeight)}%` }}
                    title={`Selavu: ${formatINR(pt.selavu)}`}
                  />
                </div>
                <span
                  className={`text-[10px] mt-1.5 ${
                    isCurrent ? 'text-[var(--text-primary)] font-bold' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {pt.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
