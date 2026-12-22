import { useState, useRef } from 'react';
import {
  X,
  Camera,
  Image as ImageIcon,
  Trash2,
  Delete,
  Check,
  ArrowLeftRight,
  Plus,
  Pencil,
} from 'lucide-react';
import { db } from '../db';
import type { AccountId, Category, Transaction, TransactionType } from '../types';
import { evaluateExpression } from '../utils/calculator';
import { formatINR } from '../utils/currency';
import { AVAILABLE_ICONS, CategoryIcon } from '../utils/icons';

interface EntryModalProps {
  labelId: string;
  categories: Category[];
  defaultType?: 'varavu' | 'selavu';
  defaultAccount?: AccountId;
  initialTransaction?: Transaction | null;
  onSave: (tx: Omit<Transaction, 'id' | 'labelId' | 'createdAt' | 'isSample'> & { id?: string }) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
  onClose: () => void;
}

const ACCOUNT_OPTIONS: { id: AccountId; label: string }[] = [
  { id: 'cash_petti', label: 'Cash Petti' },
  { id: 'atm', label: 'ATM' },
  { id: 'bank_upi', label: 'Bank / UPI' },
];

const CAT_COLORS = ['#10B981', '#EF4444', '#F59E0B', '#3B82F6', '#8B5CF6', '#EC4899', '#06B6D4'];

function todayYMD(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 900;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.7));
      };
      img.onerror = () => reject(new Error('Invalid image'));
      img.src = reader.result as string;
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export function EntryModal({
  labelId,
  categories,
  defaultType = 'selavu',
  defaultAccount = 'bank_upi',
  initialTransaction,
  onSave,
  onDelete,
  onClose,
}: EntryModalProps) {
  const isEditing = Boolean(initialTransaction);

  const initialEntryType = initialTransaction?.type ?? defaultType;
  const [type, setType] = useState<TransactionType>(initialEntryType);
  const [expr, setExpr] = useState<string>(
    initialTransaction ? String(initialTransaction.amount) : '',
  );
  const [categoryId, setCategoryId] = useState<string | null>(() => {
    if (initialTransaction) return initialTransaction.categoryId;
    const matchType = initialEntryType === 'varavu' ? 'varavu' : 'selavu';
    const firstCat = categories
      .filter((c) => c.type === matchType)
      .sort((a, b) => a.order - b.order)[0];
    return firstCat?.id ?? null;
  });
  const [accountId, setAccountId] = useState<AccountId>(
    initialTransaction?.accountId ?? defaultAccount,
  );
  const [toAccountId, setToAccountId] = useState<AccountId>(
    initialTransaction?.toAccountId ??
      (defaultAccount === 'cash_petti' ? 'bank_upi' : 'cash_petti'),
  );
  const [date, setDate] = useState<string>(initialTransaction?.date ?? todayYMD());
  const [note, setNote] = useState<string>(initialTransaction?.note ?? '');
  const [receiptImage, setReceiptImage] = useState<string | null>(
    initialTransaction?.receiptImage ?? null,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Inline category add/edit/delete state
  const [catEditMode, setCatEditMode] = useState(false);
  const [catFormOpen, setCatFormOpen] = useState(false);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catName, setCatName] = useState('');
  const [catIcon, setCatIcon] = useState('Tag');
  const [catColor, setCatColor] = useState('#10B981');

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const activeCatType = type === 'varavu' ? 'varavu' : 'selavu';
  const filteredCategories = categories
    .filter((c) => c.type === activeCatType)
    .sort((a, b) => a.order - b.order);

  const handleTypeSwitch = (nextType: TransactionType) => {
    setType(nextType);
    setCatFormOpen(false);
    setCatEditMode(false);
    if (nextType === 'transfer') {
      setCategoryId(null);
      if (accountId === toAccountId) {
        setToAccountId(accountId === 'cash_petti' ? 'bank_upi' : 'cash_petti');
      }
    } else {
      const firstCat = categories
        .filter((c) => c.type === nextType)
        .sort((a, b) => a.order - b.order)[0];
      setCategoryId(firstCat?.id ?? null);
    }
  };

  const handleFromAccountChange = (acc: AccountId) => {
    setAccountId(acc);
    if (type === 'transfer' && acc === toAccountId) {
      const fallback = ACCOUNT_OPTIONS.find((o) => o.id !== acc)?.id ?? 'bank_upi';
      setToAccountId(fallback);
    }
  };

  const handleToAccountChange = (acc: AccountId) => {
    setToAccountId(acc);
    if (type === 'transfer' && acc === accountId) {
      const fallback = ACCOUNT_OPTIONS.find((o) => o.id !== acc)?.id ?? 'cash_petti';
      setAccountId(fallback);
    }
  };

  const openAddCategory = () => {
    setEditingCatId(null);
    setCatName('');
    setCatIcon('Tag');
    setCatColor(activeCatType === 'varavu' ? '#10B981' : '#EF4444');
    setCatFormOpen(true);
  };

  const openEditCategory = (cat: Category) => {
    setEditingCatId(cat.id);
    setCatName(cat.name);
    setCatIcon(cat.icon);
    setCatColor(cat.color);
    setCatFormOpen(true);
  };

  const handleSaveCategory = async () => {
    const trimmed = catName.trim();
    if (!trimmed) return;
    if (editingCatId) {
      const existing = categories.find((c) => c.id === editingCatId);
      if (existing) {
        await db.categories.put({
          ...existing,
          name: trimmed,
          icon: catIcon,
          color: catColor,
        });
      }
    } else {
      const id = `custom_${Date.now()}`;
      const maxOrder = filteredCategories.reduce((m, c) => Math.max(m, c.order), 0);
      await db.categories.put({
        id,
        labelId,
        name: trimmed,
        type: activeCatType,
        icon: catIcon,
        color: catColor,
        order: maxOrder + 1,
      });
      setCategoryId(id);
    }
    setCatFormOpen(false);
    setEditingCatId(null);
    setCatName('');
  };

  const handleDeleteCategory = async (id: string) => {
    await db.categories.delete(id);
    if (categoryId === id) {
      const remaining = filteredCategories.filter((c) => c.id !== id);
      setCategoryId(remaining[0]?.id ?? null);
    }
  };

  const evaluatedAmount = evaluateExpression(expr);

  const handleKeyPress = (key: string) => {
    setError(null);
    if (key === 'C') {
      setExpr('');
      return;
    }
    if (key === 'BACK') {
      setExpr((prev) => prev.slice(0, -1));
      return;
    }
    if (key === '=') {
      const val = evaluateExpression(expr);
      if (val !== null) {
        setExpr(String(val));
      }
      return;
    }
    const operators = ['+', '-', '×', '÷'];
    if (operators.includes(key)) {
      if (!expr) return;
      const lastChar = expr.slice(-1);
      if (operators.includes(lastChar)) {
        setExpr((prev) => prev.slice(0, -1) + key);
        return;
      }
    }
    setExpr((prev) => prev + key);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setReceiptImage(dataUrl);
    } catch {
      setError('Could not load selected image.');
    }
  };

  const handleSubmit = async () => {
    const finalAmount = evaluateExpression(expr);
    if (!finalAmount || finalAmount <= 0) {
      setError('Enter an amount greater than ₹0');
      return;
    }
    if (type !== 'transfer' && !categoryId) {
      setError('Please select a category');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        id: initialTransaction?.id,
        type,
        amount: finalAmount,
        date,
        categoryId: type === 'transfer' ? null : categoryId,
        accountId,
        toAccountId: type === 'transfer' ? toAccountId : null,
        note: note.trim(),
        receiptImage,
      });
      onClose();
    } catch {
      setError('Failed to save transaction.');
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!initialTransaction || !onDelete) return;
    setSaving(true);
    await onDelete(initialTransaction.id);
    onClose();
  };

  const accentBorder =
    type === 'varavu'
      ? 'border-[#10B981]/50'
      : type === 'selavu'
        ? 'border-[#EF4444]/50'
        : 'border-[#F59E0B]/50';

  const calcKeys = [
    '7', '8', '9', '÷',
    '4', '5', '6', '×',
    '1', '2', '3', '-',
    '.', '0', '=', '+',
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center">
      <div className="w-full max-w-[480px] max-h-[95dvh] bg-[var(--bg-surface-2)] rounded-t-3xl sm:rounded-3xl border border-[var(--border-subtle)] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-subtle)]">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            {isEditing ? 'Edit Entry' : 'New Entry'}
          </h2>
          <div className="flex items-center gap-2">
            {isEditing && onDelete && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={saving}
                className="p-2 rounded-xl bg-red-500/10 text-[#EF4444] hover:bg-red-500/20 transition"
                aria-label="Delete transaction"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 no-scrollbar">
          {/* Segmented Type Switch */}
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => handleTypeSwitch('varavu')}
              className={`py-2 rounded-xl text-xs font-semibold transition ${
                type === 'varavu'
                  ? 'bg-[#10B981] text-black shadow'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Varavu (In)
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch('selavu')}
              className={`py-2 rounded-xl text-xs font-semibold transition ${
                type === 'selavu'
                  ? 'bg-[#EF4444] text-white shadow'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Selavu (Out)
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch('transfer')}
              className={`py-2 rounded-xl text-xs font-semibold transition ${
                type === 'transfer'
                  ? 'bg-[#F59E0B] text-black shadow'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Transfer
            </button>
          </div>

          {/* Amount Display */}
          <div className={`bg-[var(--bg-surface)] rounded-2xl p-3 border ${accentBorder}`}>
            <div className="flex items-center justify-between">
              <span className="text-xs text-[var(--text-muted)] font-medium">Amount (₹)</span>
              {evaluatedAmount !== null && expr !== String(evaluatedAmount) && (
                <span className="text-xs text-[var(--text-muted)]">
                  = {formatINR(evaluatedAmount)}
                </span>
              )}
            </div>
            <div className="flex items-center justify-between mt-1 gap-2">
              <div className="text-2xl font-bold text-[var(--text-primary)] tracking-tight truncate">
                ₹ {expr || '0'}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleKeyPress('C')}
                  className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-secondary)]"
                >
                  C
                </button>
                <button
                  type="button"
                  onClick={() => handleKeyPress('BACK')}
                  className="p-1.5 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[var(--text-secondary)]"
                  aria-label="Backspace"
                >
                  <Delete className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Built-in Calculator Keypad */}
          <div className="grid grid-cols-4 gap-1.5">
            {calcKeys.map((k) => {
              const isOp = ['+', '-', '×', '÷', '='].includes(k);
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => handleKeyPress(k)}
                  className={`py-2.5 rounded-xl text-base font-semibold active:scale-95 transition border border-[var(--border-subtle)] ${
                    k === '='
                      ? 'bg-emerald-500/20 text-[#10B981] border-emerald-500/30'
                      : isOp
                        ? 'bg-[var(--bg-surface)] text-[#F59E0B]'
                        : 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  }`}
                >
                  {k}
                </button>
              );
            })}
          </div>

          {/* Account Selector: Cash Petti | ATM | Bank / UPI */}
          {type === 'transfer' ? (
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 bg-[var(--bg-surface)] p-3 rounded-2xl border border-[var(--border-subtle)]">
              <div>
                <div className="text-[10px] uppercase text-[var(--text-muted)] mb-1">
                  From Account
                </div>
                <select
                  value={accountId}
                  onChange={(e) => handleFromAccountChange(e.target.value as AccountId)}
                  className="w-full bg-[var(--bg-input)] text-[var(--text-primary)] text-xs font-semibold rounded-xl px-2.5 py-2 border border-[var(--border-subtle)] focus:outline-none"
                >
                  {ACCOUNT_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <ArrowLeftRight className="w-4 h-4 text-[#F59E0B] mt-4" />
              <div>
                <div className="text-[10px] uppercase text-[var(--text-muted)] mb-1">
                  To Account
                </div>
                <select
                  value={toAccountId}
                  onChange={(e) => handleToAccountChange(e.target.value as AccountId)}
                  className="w-full bg-[var(--bg-input)] text-[var(--text-primary)] text-xs font-semibold rounded-xl px-2.5 py-2 border border-[var(--border-subtle)] focus:outline-none"
                >
                  {ACCOUNT_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1.5">
              {ACCOUNT_OPTIONS.map((acc) => {
                const selected = accountId === acc.id;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => setAccountId(acc.id)}
                    className={`py-2.5 px-2 rounded-xl text-xs font-semibold border transition truncate ${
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
          )}

          {/* Category Grid with Inline Add / Edit / Delete */}
          {type !== 'transfer' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[var(--text-muted)]">Category</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={openAddCategory}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent)',
                    }}
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCatEditMode((prev) => !prev)}
                    className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border transition ${
                      catEditMode
                        ? 'bg-[#F59E0B]/15 border-[#F59E0B] text-[#F59E0B]'
                        : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <Pencil className="w-3 h-3" />
                    <span>{catEditMode ? 'Done' : 'Edit'}</span>
                  </button>
                </div>
              </div>

              {/* Inline Add / Edit Category Form */}
              {catFormOpen && (
                <div className="bg-[var(--bg-surface)] rounded-2xl p-3 border border-[var(--border-strong)] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[var(--text-primary)]">
                      {editingCatId ? 'Edit Category' : 'New Category'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCatFormOpen(false)}
                      className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder="Category name..."
                      value={catName}
                      onChange={(e) => setCatName(e.target.value)}
                      className="flex-1 bg-[var(--bg-input)] text-[var(--text-primary)] text-xs rounded-xl px-2.5 py-2 border border-[var(--border-subtle)] focus:outline-none"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={handleSaveCategory}
                      disabled={!catName.trim()}
                      className="px-3 py-2 rounded-xl text-xs font-bold disabled:opacity-40"
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-fg)',
                      }}
                    >
                      {editingCatId ? 'Update' : 'Save'}
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {AVAILABLE_ICONS.map((ic) => (
                      <button
                        key={ic}
                        type="button"
                        onClick={() => setCatIcon(ic)}
                        className={`p-1.5 rounded-lg border ${
                          catIcon === ic
                            ? 'border-[#10B981] bg-[#10B981]/15 text-[#10B981]'
                            : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
                        }`}
                      >
                        <CategoryIcon name={ic} className="w-3.5 h-3.5" />
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    {CAT_COLORS.map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => setCatColor(col)}
                        className={`w-5 h-5 rounded-full border-2 ${
                          catColor === col ? 'border-[var(--text-primary)] scale-110' : 'border-transparent'
                        }`}
                        style={{ backgroundColor: col }}
                      />
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-4 gap-1.5">
                {filteredCategories.map((cat) => {
                  const selected = categoryId === cat.id;
                  return (
                    <div key={cat.id} className="relative">
                      <button
                        type="button"
                        onClick={() =>
                          catEditMode ? openEditCategory(cat) : setCategoryId(cat.id)
                        }
                        className={`w-full flex flex-col items-center justify-center p-2 rounded-xl border text-center transition ${
                          selected
                            ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                            : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                        style={selected ? { borderColor: 'var(--accent)' } : undefined}
                      >
                        <div
                          className="w-7 h-7 rounded-lg flex items-center justify-center mb-1"
                          style={{ backgroundColor: `${cat.color}22`, color: cat.color }}
                        >
                          <CategoryIcon name={cat.icon} className="w-4 h-4" />
                        </div>
                        <span className="text-[10px] leading-tight line-clamp-2">{cat.name}</span>
                      </button>

                      {catEditMode && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteCategory(cat.id);
                          }}
                          className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#EF4444] text-white flex items-center justify-center shadow"
                          aria-label={`Delete ${cat.name}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Date, Note & Receipt */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] uppercase text-[var(--text-muted)] mb-1">
                Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-[var(--bg-surface)] text-[var(--text-primary)] text-xs rounded-xl px-3 py-2.5 border border-[var(--border-subtle)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase text-[var(--text-muted)] mb-1">
                Bill / Receipt
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="flex-1 flex items-center justify-center gap-1 bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs rounded-xl py-2.5 border border-[var(--border-subtle)]"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Camera</span>
                </button>
                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="flex-1 flex items-center justify-center gap-1 bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs rounded-xl py-2.5 border border-[var(--border-subtle)]"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Gallery</span>
                </button>
              </div>
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className="hidden"
              />
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          </div>

          <input
            type="text"
            placeholder="Optional note (e.g., Parrys wholesale bill, GPay)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs rounded-xl px-3 py-2.5 border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--border-strong)]"
          />

          {receiptImage && (
            <div className="relative rounded-2xl overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              <img
                src={receiptImage}
                alt="Receipt preview"
                className="w-full max-h-40 object-contain"
              />
              <button
                type="button"
                onClick={() => setReceiptImage(null)}
                className="absolute top-2 right-2 p-1.5 rounded-full bg-black/70 text-white hover:bg-black"
                aria-label="Remove receipt"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {error && (
            <div className="text-xs text-[#EF4444] bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">
              {error}
            </div>
          )}
        </div>

        {/* Save Button */}
        <div className="p-4 safe-bottom border-t border-[var(--border-subtle)] bg-[var(--bg-surface-2)]">
          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving}
            className="w-full py-3 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.99] transition disabled:opacity-50"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-fg)',
            }}
          >
            <Check className="w-4 h-4" />
            <span>{saving ? 'Saving...' : isEditing ? 'Update Entry' : 'Save Entry'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
