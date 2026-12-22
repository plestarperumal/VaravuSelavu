import { useState } from 'react';
import { ChevronRight, Plus, X, Trash2, Pencil } from 'lucide-react';
import type { Account, AccountId, LedgerLabel, Transaction } from '../types';
import { formatINR } from '../utils/currency';
import {
  calculateAccountBalances,
  calculateMonthlySummary,
  getMonthKey,
} from '../utils/finance';
import { CategoryIcon } from '../utils/icons';

interface LabelsHomeProps {
  labels: LedgerLabel[];
  accounts: Account[];
  transactions: Transaction[];
  onSelectLabel: (labelId: string) => void;
  onAddLabel: (label: Omit<LedgerLabel, 'id' | 'order'>) => Promise<void>;
  onEditLabel: (id: string, updates: Omit<LedgerLabel, 'id' | 'order'>) => Promise<void>;
  onDeleteLabel: (labelId: string) => Promise<void>;
}

const LABEL_ICONS = [
  'Home',
  'Briefcase',
  'Store',
  'Building2',
  'Warehouse',
  'Car',
  'Bike',
  'User',
  'Users',
  'ShoppingBag',
  'Wallet',
  'Landmark',
  'PiggyBank',
  'Key',
];
const LABEL_COLORS = ['#3B82F6', '#8B5CF6', '#10B981', '#F59E0B', '#EF4444', '#EC4899', '#06B6D4'];

export function LabelsHome({
  labels,
  accounts,
  transactions,
  onSelectLabel,
  onAddLabel,
  onEditLabel,
  onDeleteLabel,
}: LabelsHomeProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingLabelId, setEditingLabelId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [icon, setIcon] = useState('Home');
  const [color, setColor] = useState('#3B82F6');
  const [defaultType, setDefaultType] = useState<'varavu' | 'selavu'>('selavu');
  const [defaultAccount, setDefaultAccount] = useState<AccountId>('bank_upi');

  const currentMonth = getMonthKey(new Date());
  const sortedLabels = [...labels].sort((a, b) => a.order - b.order);

  const openAddModal = () => {
    setEditingLabelId(null);
    setName('');
    setSubtitle('');
    setIcon('Home');
    setColor('#3B82F6');
    setDefaultType('selavu');
    setDefaultAccount('bank_upi');
    setModalOpen(true);
  };

  const openEditModal = (lbl: LedgerLabel) => {
    setEditingLabelId(lbl.id);
    setName(lbl.name);
    setSubtitle(lbl.subtitle);
    setIcon(lbl.icon);
    setColor(lbl.color);
    setDefaultType(lbl.defaultType ?? 'selavu');
    setDefaultAccount(lbl.defaultAccount ?? 'bank_upi');
    setModalOpen(true);
  };

  const handleSave = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const payload = {
      name: trimmed,
      subtitle: subtitle.trim() || 'Custom ledger',
      icon,
      color,
      defaultType,
      defaultAccount,
    };
    if (editingLabelId) {
      await onEditLabel(editingLabelId, payload);
    } else {
      await onAddLabel(payload);
    }
    setModalOpen(false);
    setEditingLabelId(null);
  };

  return (
    <div className="space-y-4 pb-10">
      <div className="px-1 pt-1">
        <h2 className="text-lg font-bold text-[var(--text-primary)]">Select a Ledger</h2>
        <p className="text-xs text-[var(--text-muted)] mt-0.5">
          Tap Home, Office, Shop, or add your own label to view & add entries
        </p>
      </div>

      {/* Label Cards */}
      <div className="space-y-2.5">
        {sortedLabels.map((lbl) => {
          const lblAccounts = accounts.filter((a) => a.labelId === lbl.id);
          const lblTxs = transactions.filter((t) => t.labelId === lbl.id);
          const balances = calculateAccountBalances(lblAccounts, lblTxs);
          const monthSummary = calculateMonthlySummary(lblTxs, currentMonth);
          const isConfirmingDelete = confirmDeleteId === lbl.id;

          return (
            <div
              key={lbl.id}
              className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] overflow-hidden hover:border-[var(--border-strong)] transition shadow-sm"
            >
              <button
                type="button"
                onClick={() => onSelectLabel(lbl.id)}
                className="w-full p-4 text-left flex items-center justify-between active:opacity-80 transition"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${lbl.color}22`, color: lbl.color }}
                  >
                    <CategoryIcon name={lbl.icon} className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-base font-bold text-[var(--text-primary)] truncate">
                      {lbl.name}
                    </div>
                    <div className="text-xs text-[var(--text-muted)] truncate mt-0.5">
                      {lbl.subtitle}
                    </div>
                    <div className="flex items-center gap-3 mt-1.5 text-[11px]">
                      <span className="text-[#10B981] font-medium">
                        In: {formatINR(monthSummary.totalVaravu, false)}
                      </span>
                      <span className="text-[#EF4444] font-medium">
                        Out: {formatINR(monthSummary.totalSelavu, false)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 ml-2">
                  <div className="text-right">
                    <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      Balance
                    </div>
                    <div
                      className={`text-sm font-bold ${
                        balances.total < 0
                          ? 'blink-negative'
                          : Math.abs(balances.total) < 0.01
                            ? 'blink-zero'
                            : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {formatINR(balances.total, false)}
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-[var(--text-muted)]" />
                </div>
              </button>

              {/* Edit / Delete footer */}
              <div className="px-4 py-1.5 bg-[var(--bg-surface-2)] border-t border-[var(--border-subtle)] flex items-center justify-end gap-3">
                {isConfirmingDelete ? (
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="text-[var(--text-muted)]">Delete {lbl.name}?</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await onDeleteLabel(lbl.id);
                        setConfirmDeleteId(null);
                      }}
                      className="px-2 py-0.5 rounded bg-[#EF4444] text-white font-semibold"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)]"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => openEditModal(lbl)}
                      className="flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(lbl.id)}
                      className="flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[#EF4444] transition"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Delete</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add New Label Button */}
      <button
        type="button"
        onClick={openAddModal}
        className="w-full py-3.5 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-sm font-semibold flex items-center justify-center gap-2 transition"
      >
        <Plus className="w-4 h-4" style={{ color: 'var(--accent)' }} />
        <span>Add New Label (e.g. Personal, Godown)</span>
      </button>

      {/* Add / Edit Label Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center">
          <div className="w-full max-w-[480px] bg-[var(--bg-surface-2)] rounded-t-3xl sm:rounded-3xl border border-[var(--border-subtle)] p-4 pb-6 safe-bottom space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                {editingLabelId ? 'Edit Label' : 'New Label'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  setEditingLabelId(null);
                }}
                className="p-1.5 rounded-xl bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[10px] uppercase text-[var(--text-muted)] mb-1">
                  Label Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Personal, Godown, Car"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-[var(--bg-input)] text-[var(--text-primary)] text-sm rounded-xl px-3 py-2.5 border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--border-strong)]"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-[10px] uppercase text-[var(--text-muted)] mb-1">
                  Description (Optional)
                </label>
                <input
                  type="text"
                  placeholder="Short note about this ledger"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  className="w-full bg-[var(--bg-input)] text-[var(--text-primary)] text-xs rounded-xl px-3 py-2.5 border border-[var(--border-subtle)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] uppercase text-[var(--text-muted)] mb-1.5">
                  Icon
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {LABEL_ICONS.map((ic) => (
                    <button
                      key={ic}
                      type="button"
                      onClick={() => setIcon(ic)}
                      className={`p-2.5 rounded-xl border transition ${
                        icon === ic
                          ? 'bg-[#10B981]/15 border-[#10B981] text-[#10B981]'
                          : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                      }`}
                    >
                      <CategoryIcon name={ic} className="w-4 h-4" />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[10px] uppercase text-[var(--text-muted)] mb-1.5">
                  Color
                </label>
                <div className="flex items-center gap-2.5">
                  {LABEL_COLORS.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setColor(col)}
                      className={`w-7 h-7 rounded-full border-2 transition ${
                        color === col ? 'border-[var(--text-primary)] scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: col }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[10px] uppercase text-[var(--text-muted)] mb-1.5">
                  Default New Entry Type
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDefaultType('selavu')}
                    className={`py-2 rounded-xl text-xs font-semibold border transition ${
                      defaultType === 'selavu'
                        ? 'bg-[#EF4444] text-white border-[#EF4444]'
                        : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                    }`}
                  >
                    Selavu (Out)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDefaultType('varavu')}
                    className={`py-2 rounded-xl text-xs font-semibold border transition ${
                      defaultType === 'varavu'
                        ? 'bg-[#10B981] text-black border-[#10B981]'
                        : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                    }`}
                  >
                    Varavu (In)
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[10px] uppercase text-[var(--text-muted)] mb-1.5">
                  Default New Entry Account
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'cash_petti', label: 'Cash Petti' },
                      { id: 'atm', label: 'ATM' },
                      { id: 'bank_upi', label: 'Bank / UPI' },
                    ] as { id: AccountId; label: string }[]
                  ).map((acc) => {
                    const selected = defaultAccount === acc.id;
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => setDefaultAccount(acc.id)}
                        className={`py-2 px-1.5 rounded-xl text-xs font-semibold border transition truncate ${
                          selected
                            ? 'text-[var(--accent)]'
                            : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                        }`}
                        style={
                          selected
                            ? {
                                backgroundColor: 'var(--accent-soft)',
                                borderColor: 'var(--accent)',
                              }
                            : undefined
                        }
                      >
                        {acc.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSave}
              disabled={!name.trim()}
              className="w-full py-3 rounded-2xl font-bold text-sm disabled:opacity-40"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              {editingLabelId ? 'Update Label' : 'Create Label'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
