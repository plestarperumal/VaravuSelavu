import { useEffect, useState } from 'react';
import { Wallet, Landmark, Coins, CheckCircle2, AlertTriangle, RotateCcw } from 'lucide-react';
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
      <div className="bg-[#1E1E1E] rounded-2xl p-4 border border-white/5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-neutral-400">
              Total Shop Balance
            </div>
            <div className="text-2xl font-bold text-white mt-0.5">
              {formatINR(balances.total)}
            </div>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-[#10B981] flex items-center justify-center">
            <Coins className="w-5 h-5" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-white/5">
          <div className="bg-[#161616] rounded-xl p-3 border border-white/5">
            <div className="flex items-center gap-1.5 text-xs text-neutral-400">
              <Wallet className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>Cash Petti</span>
            </div>
            <div className="text-base font-bold text-white mt-1 truncate">
              {formatINR(balances.cashPetti)}
            </div>
          </div>

          <div className="bg-[#161616] rounded-xl p-3 border border-white/5">
            <div className="flex items-center gap-1.5 text-xs text-neutral-400">
              <Landmark className="w-3.5 h-3.5 text-[#10B981]" />
              <span>Bank / UPI</span>
            </div>
            <div className="text-base font-bold text-white mt-1 truncate">
              {formatINR(balances.bankUpi)}
            </div>
          </div>
        </div>
      </div>

      {/* Daily Closing Petti Check Tool */}
      <div className="bg-[#1E1E1E] rounded-2xl p-4 border border-white/5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white">Daily Closing Petti Check</h3>
            <p className="text-[11px] text-neutral-400">
              Count physical cash drawer vs. app Cash Petti
            </p>
          </div>
          <button
            type="button"
            onClick={resetDenoms}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/5 text-xs text-neutral-300 hover:text-white"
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
                className="flex items-center justify-between bg-[#161616] rounded-xl px-3 py-2 border border-white/5"
              >
                <span className="text-xs font-medium text-neutral-200 w-24">
                  {row.label}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateDenom(row.key, count - 1)}
                    className="w-7 h-7 rounded-lg bg-white/5 text-white text-sm font-bold hover:bg-white/10"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min={0}
                    value={count || ''}
                    placeholder="0"
                    onChange={(e) => updateDenom(row.key, Number(e.target.value))}
                    className="w-14 text-center bg-[#121212] text-white text-xs font-semibold rounded-lg py-1.5 border border-white/10 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => updateDenom(row.key, count + 1)}
                    className="w-7 h-7 rounded-lg bg-white/5 text-white text-sm font-bold hover:bg-white/10"
                  >
                    +
                  </button>
                </div>

                <span className="text-xs font-semibold text-neutral-300 w-20 text-right">
                  {formatINR(lineTotal, false)}
                </span>
              </div>
            );
          })}
        </div>

        {/* Comparison Summary */}
        <div
          className={`rounded-xl p-3 border flex items-center justify-between ${
            isMatched
              ? 'bg-emerald-500/10 border-emerald-500/30'
              : 'bg-amber-500/10 border-amber-500/30'
          }`}
        >
          <div>
            <div className="text-[11px] text-neutral-300">
              Physical Drawer: <span className="font-bold text-white">{formatINR(physicalTotal)}</span>
            </div>
            <div className="text-[11px] text-neutral-400">
              App Cash Petti: {formatINR(balances.cashPetti)}
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs font-bold">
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
