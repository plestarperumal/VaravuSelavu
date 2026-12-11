import { useState } from 'react';
import { CheckCircle2, Circle, Pencil, Plus, Trash2, X } from 'lucide-react';
import { db } from '../db';
import type { BNote } from '../types';
import { formatINR } from '../utils/currency';

interface BNotesTabProps {
  labelId: string;
  notes: BNote[];
}

export function BNotesTab({ labelId, notes }: BNotesTabProps) {
  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const sortedNotes = [...notes].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    return b.createdAt - a.createdAt;
  });

  const pendingTotal = notes
    .filter((n) => !n.done)
    .reduce((sum, n) => sum + n.amount, 0);
  const doneTotal = notes
    .filter((n) => n.done)
    .reduce((sum, n) => sum + n.amount, 0);
  const grandTotal = pendingTotal + doneTotal;

  const resetForm = () => {
    setTitle('');
    setAmountInput('');
    setEditingId(null);
  };

  const handleSave = async () => {
    const trimmed = title.trim();
    const amount = Math.max(0, Number(amountInput) || 0);
    if (!trimmed) return;

    if (editingId) {
      const existing = notes.find((n) => n.id === editingId);
      if (existing) {
        await db.bnotes.put({
          ...existing,
          title: trimmed,
          amount,
        });
      }
      resetForm();
      return;
    }

    await db.bnotes.put({
      id: `bnote_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      labelId,
      title: trimmed,
      amount,
      done: false,
      createdAt: Date.now(),
    });
    resetForm();
  };

  const toggleDone = async (note: BNote) => {
    await db.bnotes.put({
      ...note,
      done: !note.done,
    });
  };

  const startEdit = (note: BNote) => {
    setEditingId(note.id);
    setTitle(note.title);
    setAmountInput(note.amount > 0 ? String(note.amount) : '');
  };

  const handleDelete = async (id: string) => {
    await db.bnotes.delete(id);
    if (editingId === id) resetForm();
  };

  return (
    <div className="space-y-4 pb-24">
      {/* Summary Header */}
      <div className="grid grid-cols-3 gap-2 bg-[var(--bg-surface)] rounded-2xl p-3 border border-[var(--border-subtle)] shadow-sm">
        <div className="text-center">
          <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium">
            Pending
          </div>
          <div className="text-sm font-bold text-[#F59E0B] mt-0.5 truncate">
            {formatINR(pendingTotal, false)}
          </div>
        </div>
        <div className="text-center border-x border-[var(--border-subtle)] px-1">
          <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium">
            Ticked
          </div>
          <div className="text-sm font-bold text-[#10B981] mt-0.5 truncate">
            {formatINR(doneTotal, false)}
          </div>
        </div>
        <div className="text-center">
          <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-medium">
            Total
          </div>
          <div className="text-sm font-bold text-[var(--text-primary)] mt-0.5 truncate">
            {formatINR(grandTotal, false)}
          </div>
        </div>
      </div>

      {/* Add / Edit B.Note Form */}
      <div className="bg-[var(--bg-surface)] rounded-2xl p-3.5 border border-[var(--border-subtle)] space-y-2.5 shadow-sm">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            {editingId ? 'Edit B.Note' : 'Add B.Note'}
          </h3>
          {editingId && (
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
            placeholder="Label (e.g. EB Bill, Milk, Supplier)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="flex-1 min-w-0 bg-[var(--bg-input)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs rounded-xl px-3 py-2.5 border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--border-strong)]"
          />
          <input
            type="number"
            placeholder="₹ Money"
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            className="w-24 bg-[var(--bg-input)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-xs rounded-xl px-2.5 py-2.5 border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--border-strong)]"
          />
          <button
            type="button"
            onClick={handleSave}
            disabled={!title.trim()}
            className="px-3 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1 disabled:opacity-40 shrink-0"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{editingId ? 'Update' : 'Add'}</span>
          </button>
        </div>
      </div>

      {/* Checklist Items */}
      {sortedNotes.length === 0 ? (
        <div className="bg-[var(--bg-surface)] rounded-2xl p-8 text-center border border-[var(--border-subtle)]">
          <p className="text-sm font-medium text-[var(--text-primary)]">No B.Notes yet</p>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Add a label and money above, then tap the label or tick icon to strike it out.
          </p>
        </div>
      ) : (
        <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)] shadow-sm">
          {sortedNotes.map((note) => (
            <div
              key={note.id}
              className="flex items-center justify-between px-3.5 py-3 gap-2"
            >
              {/* Clickable Tick + Label + Money -> Toggles Strikeout */}
              <button
                type="button"
                onClick={() => toggleDone(note)}
                className="flex-1 flex items-center gap-3 text-left min-w-0"
              >
                {note.done ? (
                  <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0" />
                ) : (
                  <Circle className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
                )}

                <div className="flex-1 flex items-center justify-between gap-2 min-w-0">
                  <span
                    className={`text-sm font-medium truncate transition ${
                      note.done
                        ? 'line-through text-[var(--text-muted)] opacity-60'
                        : 'text-[var(--text-primary)]'
                    }`}
                  >
                    {note.title}
                  </span>
                  <span
                    className={`text-sm font-bold shrink-0 transition ${
                      note.done
                        ? 'line-through text-[var(--text-muted)] opacity-60'
                        : 'text-[#10B981]'
                    }`}
                  >
                    {formatINR(note.amount, false)}
                  </span>
                </div>
              </button>

              {/* Edit & Delete */}
              <div className="flex items-center gap-1 shrink-0 ml-1">
                <button
                  type="button"
                  onClick={() => startEdit(note)}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  aria-label={`Edit ${note.title}`}
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(note.id)}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[#EF4444]"
                  aria-label={`Delete ${note.title}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
