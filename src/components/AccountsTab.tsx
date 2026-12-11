import { useEffect, useState } from 'react';
import { Wallet, Landmark, Coins, CheckCircle2, AlertTriangle, RotateCcw, CreditCard } from 'lucide-react';
import type { Account, PettiDenominations, Transaction } from '../types';
import { db } from '../db';
import { formatINR } from '../utils/currency';
import { calculateAccountBalances, calculatePettiDrawerTotal } from '../utils/finance';

interface AccountsTabProps {
  labelId: string;
  accounts: Account[];
  transactions: Transaction[];
}

const EMPTY_DENOMINATIONS: PettiDenominations = {
  d500: 0,
  d200: 0,
  d100: 0,
  d50: 0,
  d20: 0,
  d10: 0,
  coins: 0,
};

const DENOM_ROWS: { key: keyof PettiDenominations; label: string; multiplier: number }[] = [
  { key: 'd500', label: '₹500 Notes', multiplier: 500 },
  { key: 'd200', label: '₹200 Notes', multiplier: 200 },
  { key: 'd100', label: '₹100 Notes', multiplier: 100 },
  { key: 'd50', label: '₹50 Notes', multiplier: 50 },
  { key: 'd20', label: '₹20 Notes', multiplier: 20 },
  { key: 'd10', label: '₹10 Notes', multiplier: 10 },
  { key: 'coins', label: 'Coins (₹)', multiplier: 1 },
];

export function AccountsTab({ labelId, accounts, transactions }: AccountsTabProps) {
  const balances = calculateAccountBalances(accounts, transactions);
  const [denoms, setDenoms] = useState<PettiDenominations>(EMPTY_DENOMINATIONS);
  const settingsKey = `pettiDenominations:${labelId}`;

  useEffect(() => {
    db.settings.get(settingsKey).then((s) => {
      if (s?.value) {
        setDenoms(s.value as PettiDenominations);
      } else {
        setDenoms(EMPTY_DENOMINATIONS);
      }
    });
  }, [settingsKey]);

  const updateDenom = (key: keyof PettiDenominations, value: number) => {
    const safe = Math.max(0, Math.floor(Number.isFinite(value) ? value : 0));
    const next = { ...denoms, [key]: safe };
    setDenoms(next);
    db.settings.put({ key: settingsKey, value: next });
  };

  const resetDenoms = () => {
    setDenoms(EMPTY_DENOMINATIONS);
    db.settings.put({ key: settingsKey, value: EMPTY_DENOMINATIONS });
  };

  const physicalTotal = calculatePettiDrawerTotal(denoms);
  const diff = Math.round((physicalTotal - balances.cashPetti) * 100) / 100;
  const isMatched = Math.abs(diff) < 0.01;

  return (
    <div className="space-y-4 pb-24">
      {/* Live Account Balance Cards */}
      <div className="bg-[var(--bg-surface)] rounded-2xl p-4 border border-[var(--border-subtle)] space-y-3 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              Total Balance
            </div>
            <div
              className={`text-2xl font-bold mt-0.5 ${
                balances.total < 0
                  ? 'blink-negative'
                  : Math.abs(balances.total) < 0.01
                    ? 'blink-zero'
                    : 'text-[var(--text-primary)]'
              }`}
            >
              {formatINR(balances.total)}
            </div>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-[#10B981] flex items-center justify-center">
            <Coins className="w-5 h-5" />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--border-subtle)]">
          <div className="bg-[var(--bg-surface-2)] rounded-xl p-2.5 border border-[var(--border-subtle)]">
            <div className="flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
              <Wallet className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
              <span className="truncate">Cash Petti</span>
            </div>
            <div
              className={`text-xs sm:text-sm font-bold mt-1 truncate ${
                balances.cashPetti < 0
                  ? 'blink-negative'
                  : Math.abs(balances.cashPetti) < 0.01
                    ? 'blink-zero'
                    : 'text-[var(--text-primary)]'
              }`}
            >
              {formatINR(balances.cashPetti, false)}
            </div>
          </div>

          <div className="bg-[var(--bg-surface-2)] rounded-xl p-2.5 border border-[var(--border-subtle)]">
            <div className="flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
              <CreditCard className="w-3.5 h-3.5 text-[#3B82F6] shrink-0" />
              <span className="truncate">ATM</span>
            </div>
            <div
              className={`text-xs sm:text-sm font-bold mt-1 truncate ${
                balances.atm < 0
                  ? 'blink-negative'
                  : Math.abs(balances.atm) < 0.01
                    ? 'blink-zero'
                    : 'text-[var(--text-primary)]'
              }`}
            >
              {formatINR(balances.atm, false)}
            </div>
          </div>

          <div className="bg-[var(--bg-surface-2)] rounded-xl p-2.5 border border-[var(--border-subtle)]">
            <div className="flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
              <Landmark className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
              <span className="truncate">Bank / UPI</span>
            </div>
            <div
              className={`text-xs sm:text-sm font-bold mt-1 truncate ${
                balances.bankUpi < 0
                  ? 'blink-negative'
                  : Math.abs(balances.bankUpi) < 0.01
                    ? 'blink-zero'
                    : 'text-[var(--text-primary)]'
              }`}
            >
              {formatINR(balances.bankUpi, false)}
            </div>
          </div>
        </div>
      </div>

      {/* Daily Closing Petti Check Tool */}
      <div className="bg-[var(--bg-surface)] rounded-2xl p-4 border border-[var(--border-subtle)] space-y-3 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Daily Closing Petti Check
            </h3>
            <p className="text-[11px] text-[var(--text-muted)]">
              Count physical cash drawer vs. app Cash Petti
            </p>
          </div>
          <button
            type="button"
            onClick={resetDenoms}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>

        <div className="space-y-2">
          {DENOM_ROWS.map((row) => {
            const count = denoms[row.key];
            const lineTotal = count * row.multiplier;
            return (
              <div
                key={row.key}
                className="flex items-center justify-between bg-[var(--bg-surface-2)] rounded-xl px-3 py-2 border border-[var(--border-subtle)] gap-2"
              >
                <span className="text-xs font-medium text-[var(--text-secondary)] min-w-0 flex-1">
                  {row.label}
                </span>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateDenom(row.key, count - 1)}
                    className="w-7 h-7 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] text-sm font-bold"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min={0}
                    value={count || ''}
                    placeholder="0"
                    onChange={(e) => updateDenom(row.key, Number(e.target.value))}
                    className="w-12 text-center bg-[var(--bg-input)] text-[var(--text-primary)] text-xs font-semibold rounded-lg py-1.5 border border-[var(--border-subtle)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => updateDenom(row.key, count + 1)}
                    className="w-7 h-7 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] text-sm font-bold"
                  >
                    +
                  </button>
                </div>

                <span className="text-xs font-semibold text-[var(--text-primary)] w-16 text-right shrink-0">
                  {formatINR(lineTotal, false)}
                </span>
              </div>
            );
          })}
        </div>

        {/* Comparison Summary */}
        <div
          className={`rounded-xl p-3 border flex items-center justify-between gap-2 ${
            isMatched
              ? 'bg-emerald-500/10 border-emerald-500/30'
              : 'bg-amber-500/10 border-amber-500/30'
          }`}
        >
          <div className="min-w-0">
            <div className="text-[11px] text-[var(--text-secondary)]">
              Physical Drawer:{' '}
              <span className="font-bold text-[var(--text-primary)]">
                {formatINR(physicalTotal)}
              </span>
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              App Cash Petti: {formatINR(balances.cashPetti)}
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs font-bold shrink-0">
            {isMatched ? (
              <span className="flex items-center gap-1 text-[#10B981]">
                <CheckCircle2 className="w-4 h-4" />
                Matched ✓
              </span>
            ) : (
              <span className="flex items-center gap-1 text-[#F59E0B]">
                <AlertTriangle className="w-4 h-4" />
                Diff: {diff > 0 ? '+' : ''}
                {formatINR(diff)}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
