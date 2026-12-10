import { ArrowLeftRight, Paperclip } from 'lucide-react';
import type { Category, Transaction } from '../types';
import { formatINR } from '../utils/currency';
import { calculateMonthlySummary, groupTransactionsByDate } from '../utils/finance';
import { CategoryIcon } from '../utils/icons';
import { MonthSwitcher } from './MonthSwitcher';

interface DailyTabProps {
  monthKey: string;
  onMonthChange: (mk: string) => void;
  transactions: Transaction[];
  categories: Category[];
  onEditTransaction: (tx: Transaction) => void;
}

function formatDayHeader(dateStr: string): { dayNum: string; weekday: string; monthYear: string } {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d);
  return {
    dayNum: String(d).padStart(2, '0'),
    weekday: dateObj.toLocaleDateString('en-US', { weekday: 'short' }),
    monthYear: dateObj.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
  };
}

export function DailyTab({
  monthKey,
  onMonthChange,
  transactions,
  categories,
  onEditTransaction,
}: DailyTabProps) {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const monthTransactions = transactions.filter((tx) => tx.date.startsWith(monthKey));
  const summary = calculateMonthlySummary(transactions, monthKey);
  const groups = groupTransactionsByDate(monthTransactions);

  return (
    <div className="space-y-3 pb-24">
      <MonthSwitcher monthKey={monthKey} onChange={onMonthChange} />

      {/* 3-Column Summary Bar */}
      <div className="grid grid-cols-3 gap-2 bg-[#1E1E1E] rounded-2xl p-3 border border-white/5 shadow-lg">
        <div className="text-center">
          <div className="text-[11px] uppercase tracking-wider text-neutral-400 font-medium">
            Varavu
          </div>
          <div className="text-sm font-bold text-[#10B981] mt-0.5 truncate">
            {formatINR(summary.totalVaravu)}
          </div>
        </div>
        <div className="text-center border-x border-white/10 px-1">
          <div className="text-[11px] uppercase tracking-wider text-neutral-400 font-medium">
            Selavu
          </div>
          <div className="text-sm font-bold text-[#EF4444] mt-0.5 truncate">
            {formatINR(summary.totalSelavu)}
          </div>
        </div>
        <div className="text-center">
          <div className="text-[11px] uppercase tracking-wider text-neutral-400 font-medium">
            Balance
          </div>
          <div
            className={`text-sm font-bold mt-0.5 truncate ${
              summary.netBalance >= 0 ? 'text-white' : 'text-[#EF4444]'
            }`}
          >
            {formatINR(summary.netBalance)}
          </div>
        </div>
      </div>

      {/* Grouped Transactions */}
      {groups.length === 0 ? (
        <div className="bg-[#1E1E1E] rounded-2xl p-8 text-center border border-white/5 mt-4">
          <p className="text-neutral-300 font-medium">No transactions for this month</p>
          <p className="text-neutral-500 text-xs mt-1">
            Tap the <span className="text-[#10B981] font-semibold">+</span> button below to record Varavu, Selavu, or Transfer.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {groups.map((group) => {
            const { dayNum, weekday, monthYear } = formatDayHeader(group.date);
            return (
              <div
                key={group.date}
                className="bg-[#1E1E1E] rounded-2xl border border-white/5 overflow-hidden"
              >
                {/* Daily Subtotal Header */}
                <div className="flex items-center justify-between px-3.5 py-2.5 bg-white/[0.03] border-b border-white/5">
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-bold text-white leading-none">{dayNum}</span>
                    <div className="flex flex-col leading-tight">
                      <span className="text-[11px] font-semibold text-neutral-300 uppercase">
                        {weekday}
                      </span>
                      <span className="text-[10px] text-neutral-500">{monthYear}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-xs font-semibold">
                    {group.varavuSubtotal > 0 && (
                      <span className="text-[#10B981]">+{formatINR(group.varavuSubtotal)}</span>
                    )}
                    {group.selavuSubtotal > 0 && (
                      <span className="text-[#EF4444]">-{formatINR(group.selavuSubtotal)}</span>
                    )}
                  </div>
                </div>

                {/* Day Rows */}
                <div className="divide-y divide-white/5">
                  {group.transactions.map((tx) => {
                    const cat = tx.categoryId ? catMap.get(tx.categoryId) : undefined;
                    const accountLabel =
                      tx.accountId === 'cash_petti' ? 'Cash Petti' : 'Bank/UPI';
                    const toAccountLabel =
                      tx.toAccountId === 'cash_petti' ? 'Cash Petti' : 'Bank/UPI';

                    const amountColor =
                      tx.type === 'varavu'
                        ? 'text-[#10B981]'
                        : tx.type === 'selavu'
                          ? 'text-[#EF4444]'
                          : 'text-[#F59E0B]';

                    const amountPrefix =
                      tx.type === 'varavu' ? '+' : tx.type === 'selavu' ? '-' : '';

                    return (
                      <button
                        key={tx.id}
                        type="button"
                        onClick={() => onEditTransaction(tx)}
                        className="w-full flex items-center justify-between px-3.5 py-3 text-left hover:bg-white/[0.03] active:bg-white/[0.06] transition"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                            style={{
                              backgroundColor:
                                tx.type === 'transfer'
                                  ? 'rgba(245, 158, 11, 0.15)'
                                  : `${cat?.color ?? '#6B7280'}22`,
                              color:
                                tx.type === 'transfer' ? '#F59E0B' : cat?.color ?? '#9CA3AF',
                            }}
                          >
                            {tx.type === 'transfer' ? (
                              <ArrowLeftRight className="w-4 h-4" />
                            ) : (
                              <CategoryIcon name={cat?.icon ?? 'CircleDot'} className="w-4 h-4" />
                            )}
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm font-medium text-white truncate">
                                {tx.type === 'transfer'
                                  ? `${accountLabel} → ${toAccountLabel}`
                                  : cat?.name ?? 'Other'}
                              </span>
                              {tx.receiptImage && (
                                <Paperclip className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                              )}
                            </div>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-neutral-300 font-medium shrink-0">
                                {tx.type === 'transfer' ? 'Transfer' : accountLabel}
                              </span>
                              {tx.note && (
                                <span className="text-xs text-neutral-400 truncate">{tx.note}</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className={`text-sm font-bold shrink-0 ml-2 ${amountColor}`}>
                          {amountPrefix}
                          {formatINR(tx.amount)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
