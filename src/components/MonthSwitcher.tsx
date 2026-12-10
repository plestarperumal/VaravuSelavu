import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatMonthLabel, shiftMonthKey } from '../utils/finance';

interface MonthSwitcherProps {
  monthKey: string;
  onChange: (newMonthKey: string) => void;
}

export function MonthSwitcher({ monthKey, onChange }: MonthSwitcherProps) {
  return (
    <div className="flex items-center justify-between px-1 py-1.5">
      <button
        type="button"
        onClick={() => onChange(shiftMonthKey(monthKey, -1))}
        className="p-2 rounded-xl bg-[#1E1E1E] border border-white/5 text-neutral-300 hover:text-white active:scale-95 transition"
        aria-label="Previous month"
      >
        <ChevronLeft className="w-5 h-5" />
      </button>
      <span className="text-base font-semibold tracking-wide text-white">
        {formatMonthLabel(monthKey)}
      </span>
      <button
        type="button"
        onClick={() => onChange(shiftMonthKey(monthKey, 1))}
        className="p-2 rounded-xl bg-[#1E1E1E] border border-white/5 text-neutral-300 hover:text-white active:scale-95 transition"
        aria-label="Next month"
      >
        <ChevronRight className="w-5 h-5" />
      </button>
    </div>
  );
}
