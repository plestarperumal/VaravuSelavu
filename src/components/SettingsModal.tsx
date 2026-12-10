import { useRef, useState } from 'react';
import {
  X,
  Download,
  Upload,
  FileSpreadsheet,
  Trash2,
  Plus,
  ArrowUp,
  ArrowDown,
  Pencil,
} from 'lucide-react';
import type { Category, CategoryType, Transaction } from '../types';
import { db } from '../db';
import {
  buildTransactionsCsv,
  shareOrDownloadFile,
  type BackupPayload,
} from '../utils/export';
import { AVAILABLE_ICONS, CategoryIcon } from '../utils/icons';

interface SettingsModalProps {
  categories: Category[];
  transactions: Transaction[];
  onClose: () => void;
}

const PRESET_COLORS = [
  '#10B981',
  '#EF4444',
  '#F59E0B',
  '#3B82F6',
  '#8B5CF6',
  '#EC4899',
  '#06B6D4',
  '#F97316',
];

export function SettingsModal({
  categories,
  transactions,
  onClose,
}: SettingsModalProps) {
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Category manager state
  const [catTypeFilter, setCatTypeFilter] = useState<CategoryType>('selavu');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [newCatName, setNewCatName] = useState('');
  const [newCatIcon, setNewCatIcon] = useState('Tag');
  const [newCatColor, setNewCatColor] = useState('#10B981');

  const restoreInputRef = useRef<HTMLInputElement>(null);

  const sampleCount = transactions.filter((t) => t.isSample).length;

  const handleExportCsv = async () => {
    const csv = buildTransactionsCsv(
      transactions,
      categories,
      startDate || undefined,
      endDate || undefined,
    );
    const filename = `VaravuSelavu_${startDate || 'all'}_to_${endDate || 'latest'}.csv`;
    const mode = await shareOrDownloadFile(csv, filename, 'text/csv;charset=utf-8');
    setStatusMsg(
      mode === 'shared'
        ? 'CSV ready in share sheet!'
        : 'CSV downloaded!',
    );
  };

  const handleExportJson = async () => {
    const [accounts, cats, txs, budgets] = await Promise.all([
      db.accounts.toArray(),
      db.categories.toArray(),
      db.transactions.toArray(),
      db.budgets.toArray(),
    ]);
    const payload: BackupPayload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      accounts,
      categories: cats,
      transactions: txs,
      budgets,
    };
    const filename = `VaravuSelavu_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    await shareOrDownloadFile(
      JSON.stringify(payload, null, 2),
      filename,
      'application/json',
    );
    setStatusMsg('JSON full backup exported!');
  };

  const handleRestoreJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      if (!Array.isArray(parsed.transactions) || !Array.isArray(parsed.categories)) {
        setStatusMsg('Invalid backup file format.');
        return;
      }
      await db.transaction(
        'rw',
        [db.accounts, db.categories, db.transactions, db.budgets],
        async () => {
          await db.accounts.clear();
          await db.categories.clear();
          await db.transactions.clear();
          await db.budgets.clear();
          if (parsed.accounts?.length) await db.accounts.bulkPut(parsed.accounts);
          if (parsed.categories?.length) await db.categories.bulkPut(parsed.categories);
          if (parsed.transactions?.length) await db.transactions.bulkPut(parsed.transactions);
          if (parsed.budgets?.length) await db.budgets.bulkPut(parsed.budgets);
        },
      );
      setStatusMsg('Backup restored successfully!');
    } catch {
      setStatusMsg('Failed to parse backup JSON.');
    }
  };

  const handleClearSampleData = async () => {
    const sampleIds = transactions.filter((t) => t.isSample).map((t) => t.id);
    if (sampleIds.length === 0) return;
    await db.transactions.bulkDelete(sampleIds);
    setStatusMsg(`Cleared ${sampleIds.length} sample transactions.`);
  };

  const managedCategories = categories
    .filter((c) => c.type === catTypeFilter)
    .sort((a, b) => a.order - b.order);

  const handleSaveCategory = async () => {
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    if (editingCatId) {
      const existing = categories.find((c) => c.id === editingCatId);
      if (existing) {
        await db.categories.put({
          ...existing,
          name: trimmed,
          icon: newCatIcon,
          color: newCatColor,
        });
        setStatusMsg(`Updated category "${trimmed}".`);
      }
      setEditingCatId(null);
      setNewCatName('');
      return;
    }
    const maxOrder = managedCategories.reduce((m, c) => Math.max(m, c.order), 0);
    await db.categories.put({
      id: `custom_${Date.now()}`,
      name: trimmed,
      type: catTypeFilter,
      icon: newCatIcon,
      color: newCatColor,
      order: maxOrder + 1,
    });
    setNewCatName('');
    setStatusMsg(`Added category "${trimmed}".`);
  };

  const startEditCategory = (cat: Category) => {
    setEditingCatId(cat.id);
    setNewCatName(cat.name);
    setNewCatIcon(cat.icon);
    setNewCatColor(cat.color);
  };

  const cancelEditCategory = () => {
    setEditingCatId(null);
    setNewCatName('');
    setNewCatIcon('Tag');
    setNewCatColor('#10B981');
  };

  const handleMoveCategory = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= managedCategories.length) return;
    const current = managedCategories[index];
    const swap = managedCategories[targetIdx];
    await db.categories.bulkPut([
      { ...current, order: swap.order },
      { ...swap, order: current.order },
    ]);
  };

  const handleDeleteCategory = async (id: string) => {
    await db.categories.delete(id);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center">
      <div className="w-full max-w-[480px] max-h-[92dvh] bg-[#161616] rounded-t-3xl sm:rounded-3xl border border-white/10 flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/10">
          <h2 className="text-base font-semibold text-white">Settings & Backup</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 text-neutral-300 hover:text-white"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar">
          {statusMsg && (
            <div className="text-xs bg-emerald-500/15 text-[#10B981] border border-emerald-500/30 rounded-xl px-3 py-2">
              {statusMsg}
            </div>
          )}

          {/* Export CSV / Excel */}
          <div className="bg-[#1E1E1E] rounded-2xl p-3.5 border border-white/5 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <FileSpreadsheet className="w-4 h-4 text-[#10B981]" />
              <span>Export to CSV / Excel</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-neutral-400 mb-1">From</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full bg-[#121212] text-white text-xs rounded-xl px-2.5 py-2 border border-white/10"
                />
              </div>
              <div>
                <label className="block text-[10px] text-neutral-400 mb-1">To</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full bg-[#121212] text-white text-xs rounded-xl px-2.5 py-2 border border-white/10"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={handleExportCsv}
              className="w-full py-2.5 rounded-xl bg-[#10B981] text-black font-semibold text-xs flex items-center justify-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              <span>Export & Share CSV</span>
            </button>
          </div>

          {/* JSON Full Backup & Restore */}
          <div className="bg-[#1E1E1E] rounded-2xl p-3.5 border border-white/5 space-y-2.5">
            <div className="text-sm font-semibold text-white">JSON Full Backup & Restore</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleExportJson}
                className="py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-xs flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Backup JSON</span>
              </button>
              <button
                type="button"
                onClick={() => restoreInputRef.current?.click()}
                className="py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-xs flex items-center justify-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Restore JSON</span>
              </button>
              <input
                ref={restoreInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleRestoreJson}
                className="hidden"
              />
            </div>
          </div>

          {/* Clear Sample Data */}
          <div className="bg-[#1E1E1E] rounded-2xl p-3.5 border border-white/5 flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold text-white">Sample Shop Data</div>
              <div className="text-[11px] text-neutral-400">
                {sampleCount > 0
                  ? `${sampleCount} sample transactions active`
                  : 'Sample data cleared'}
              </div>
            </div>
            <button
              type="button"
              disabled={sampleCount === 0}
              onClick={handleClearSampleData}
              className="px-3 py-2 rounded-xl bg-red-500/15 text-[#EF4444] text-xs font-semibold disabled:opacity-40"
            >
              Clear Sample Data
            </button>
          </div>

          {/* Manage Categories */}
          <div className="bg-[#1E1E1E] rounded-2xl p-3.5 border border-white/5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-white">Manage Categories</span>
              <div className="flex gap-1 bg-[#121212] p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setCatTypeFilter('selavu')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                    catTypeFilter === 'selavu'
                      ? 'bg-[#EF4444] text-white'
                      : 'text-neutral-400'
                  }`}
                >
                  Selavu
                </button>
                <button
                  type="button"
                  onClick={() => setCatTypeFilter('varavu')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                    catTypeFilter === 'varavu'
                      ? 'bg-[#10B981] text-black'
                      : 'text-neutral-400'
                  }`}
                >
                  Varavu
                </button>
              </div>
            </div>

            {/* Add / Edit Custom Category */}
            <div className="space-y-2 bg-[#161616] p-2.5 rounded-xl border border-white/5">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder={editingCatId ? 'Edit category name...' : 'New Tamil/English category...'}
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className="flex-1 bg-[#121212] text-white text-xs rounded-xl px-3 py-2 border border-white/10 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveCategory}
                  className="px-3 py-2 rounded-xl bg-[#10B981] text-black text-xs font-bold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {editingCatId ? 'Update' : 'Add'}
                </button>
                {editingCatId && (
                  <button
                    type="button"
                    onClick={cancelEditCategory}
                    className="px-2.5 py-2 rounded-xl bg-white/10 text-neutral-300 text-xs"
                  >
                    Cancel
                  </button>
                )}
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                {AVAILABLE_ICONS.slice(0, 10).map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => setNewCatIcon(ic)}
                    className={`p-1.5 rounded-lg border shrink-0 ${
                      newCatIcon === ic
                        ? 'border-white/40 bg-white/10 text-white'
                        : 'border-white/5 text-neutral-400'
                    }`}
                  >
                    <CategoryIcon name={ic} className="w-3.5 h-3.5" />
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                {PRESET_COLORS.map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setNewCatColor(col)}
                    className={`w-5 h-5 rounded-full border-2 ${
                      newCatColor === col ? 'border-white scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: col }}
                  />
                ))}
              </div>
            </div>

            {/* Existing Category List */}
            <div className="space-y-1.5 max-h-52 overflow-y-auto no-scrollbar">
              {managedCategories.map((cat, idx) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between bg-[#161616] px-3 py-2 rounded-xl border border-white/5"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${cat.color}22`, color: cat.color }}
                    >
                      <CategoryIcon name={cat.icon} className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-xs text-white truncate">{cat.name}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditCategory(cat)}
                      className="p-1 text-neutral-400 hover:text-white"
                      aria-label="Edit category"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveCategory(idx, -1)}
                      disabled={idx === 0}
                      className="p-1 text-neutral-400 hover:text-white disabled:opacity-30"
                      aria-label="Move up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveCategory(idx, 1)}
                      disabled={idx === managedCategories.length - 1}
                      className="p-1 text-neutral-400 hover:text-white disabled:opacity-30"
                      aria-label="Move down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(cat.id)}
                      className="p-1 text-neutral-400 hover:text-[#EF4444]"
                      aria-label="Delete category"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
