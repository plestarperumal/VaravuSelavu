import { useState } from 'react';
import { Plus, Pencil, Trash2, ArrowUp, ArrowDown, X } from 'lucide-react';
import { db } from '../db';
import type { Category, CategoryType } from '../types';
import { AVAILABLE_ICONS, CategoryIcon } from '../utils/icons';

interface CategoriesTabProps {
  labelId: string;
  categories: Category[];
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

export function CategoriesTab({ labelId, categories }: CategoriesTabProps) {
  const [catTypeFilter, setCatTypeFilter] = useState<CategoryType>('selavu');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('Tag');
  const [color, setColor] = useState('#10B981');

  const filtered = categories
    .filter((c) => c.type === catTypeFilter)
    .sort((a, b) => a.order - b.order);

  const resetForm = () => {
    setEditingCatId(null);
    setName('');
    setIcon('Tag');
    setColor(catTypeFilter === 'varavu' ? '#10B981' : '#EF4444');
  };

  const handleSave = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (editingCatId) {
      const existing = categories.find((c) => c.id === editingCatId);
      if (existing) {
        await db.categories.put({
          ...existing,
          name: trimmed,
          icon,
          color,
        });
      }
      resetForm();
      return;
    }

    const maxOrder = filtered.reduce((m, c) => Math.max(m, c.order), 0);
    await db.categories.put({
      id: `custom_${Date.now()}`,
      labelId,
      name: trimmed,
      type: catTypeFilter,
      icon,
      color,
      order: maxOrder + 1,
    });
    resetForm();
  };

  const startEdit = (cat: Category) => {
    setEditingCatId(cat.id);
    setName(cat.name);
    setIcon(cat.icon);
    setColor(cat.color);
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= filtered.length) return;
    const current = filtered[index];
    const swap = filtered[targetIdx];
    await db.categories.bulkPut([
      { ...current, order: swap.order },
      { ...swap, order: current.order },
    ]);
  };

  const handleDelete = async (id: string) => {
    await db.categories.delete(id);
    setConfirmDeleteId(null);
    if (editingCatId === id) resetForm();
  };

  return (
    <div className="space-y-4 pb-24">
      {/* Selavu / Varavu Segmented Switch */}
      <div className="grid grid-cols-2 gap-1.5 p-1 bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)]">
        <button
          type="button"
          onClick={() => {
            setCatTypeFilter('selavu');
            setEditingCatId(null);
            setName('');
            setColor('#EF4444');
          }}
          className={`py-2 rounded-xl text-xs font-semibold transition ${
            catTypeFilter === 'selavu'
              ? 'bg-[#EF4444] text-white shadow'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          Selavu Categories
        </button>
        <button
          type="button"
          onClick={() => {
            setCatTypeFilter('varavu');
            setEditingCatId(null);
            setName('');
            setColor('#10B981');
          }}
          className={`py-2 rounded-xl text-xs font-semibold transition ${
            catTypeFilter === 'varavu'
              ? 'bg-[#10B981] text-black shadow'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          Varavu Categories
        </button>
      </div>

      {/* Add / Edit Category Card */}
      <div className="bg-[var(--bg-surface)] rounded-2xl p-3.5 border border-[var(--border-subtle)] space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            {editingCatId ? 'Edit Category' : 'Add New Category'}
          </h3>
          {editingCatId && (
            <button
              type="button"
              onClick={resetForm}
              className="p-1 rounded-lg bg-[var(--bg-surface-2)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Category name (Tamil / English)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="flex-1 bg-[var(--bg-input)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs rounded-xl px-3 py-2.5 border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--border-strong)]"
          />
          <button
            type="button"
            onClick={handleSave}
            disabled={!name.trim()}
            className="px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1 disabled:opacity-40 shrink-0"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{editingCatId ? 'Update' : 'Add'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 py-0.5">
          {AVAILABLE_ICONS.map((ic) => (
            <button
              key={ic}
              type="button"
              onClick={() => setIcon(ic)}
              className={`p-2 rounded-xl border transition ${
                icon === ic
                  ? 'border-[#10B981] bg-[#10B981]/15 text-[#10B981]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface-2)] text-[var(--text-muted)]'
              }`}
            >
              <CategoryIcon name={ic} className="w-4 h-4" />
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {PRESET_COLORS.map((col) => (
            <button
              key={col}
              type="button"
              onClick={() => setColor(col)}
              className={`w-6 h-6 rounded-full border-2 transition ${
                color === col ? 'border-[var(--text-primary)] scale-110' : 'border-transparent'
              }`}
              style={{ backgroundColor: col }}
            />
          ))}
        </div>
      </div>

      {/* Category List */}
      <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]">
        {filtered.map((cat, idx) => (
          <div
            key={cat.id}
            className="flex items-center justify-between px-3.5 py-2.5 gap-2"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: `${cat.color}22`, color: cat.color }}
              >
                <CategoryIcon name={cat.icon} className="w-4 h-4" />
              </span>
              <span className="text-sm font-medium text-[var(--text-primary)] truncate">
                {cat.name}
              </span>
            </div>

            {confirmDeleteId === cat.id ? (
              <div className="flex items-center gap-1.5 text-[11px] shrink-0">
                <button
                  type="button"
                  onClick={() => handleDelete(cat.id)}
                  className="px-2 py-1 rounded-lg bg-[#EF4444] text-white font-semibold"
                >
                  Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(null)}
                  className="px-2 py-1 rounded-lg bg-[var(--bg-surface-2)] text-[var(--text-secondary)]"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => startEdit(cat)}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  aria-label="Edit category"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleMove(idx, -1)}
                  disabled={idx === 0}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30"
                  aria-label="Move up"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleMove(idx, 1)}
                  disabled={idx === filtered.length - 1}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30"
                  aria-label="Move down"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(cat.id)}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[#EF4444]"
                  aria-label="Delete category"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
