import { useRef, useState } from 'react';
import { X, Download, Upload, FileSpreadsheet } from 'lucide-react';
import type {
  Account,
  AccountId,
  BNote,
  Budget,
  Category,
  LedgerLabel,
  Transaction,
} from '../types';
import {
  createAccountsForLabel,
  createCategoriesForLabel,
  db,
  DEFAULT_LABELS,
} from '../db';
import {
  buildTransactionsCsv,
  shareOrDownloadFile,
  type BackupPayload,
} from '../utils/export';

interface SettingsModalProps {
  categories: Category[];
  transactions: Transaction[];
  onClose: () => void;
}

export function SettingsModal({
  categories,
  transactions,
  onClose,
}: SettingsModalProps) {
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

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
      mode === 'shared' ? 'CSV ready in share sheet!' : 'CSV downloaded!',
    );
  };

  const handleExportJson = async () => {
    const [labels, accounts, cats, txs, budgets, bnotes] = await Promise.all([
      db.labels.toArray(),
      db.accounts.toArray(),
      db.categories.toArray(),
      db.transactions.toArray(),
      db.budgets.toArray(),
      db.bnotes.toArray(),
    ]);
    const payload: BackupPayload = {
      version: 4,
      exportedAt: new Date().toISOString(),
      labels,
      accounts,
      categories: cats,
      transactions: txs,
      budgets,
      bnotes,
    };
    const filename = `VaravuSelavu_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    const mode = await shareOrDownloadFile(
      JSON.stringify(payload, null, 2),
      filename,
      'application/json',
    );
    setStatusMsg(
      mode === 'shared' ? 'Backup ready in share sheet!' : 'JSON full backup exported!',
    );
  };

  const handleRestoreJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        !Array.isArray(parsed.transactions) ||
        !Array.isArray(parsed.categories)
      ) {
        setStatusMsg('Invalid backup file format.');
        return;
      }

      // Normalize older v1/v2/v3 backups so every record has labelId & v4 fields
      const restoredLabels: LedgerLabel[] =
        Array.isArray(parsed.labels) && parsed.labels.length > 0
          ? parsed.labels
          : DEFAULT_LABELS;

      const labelIds = new Set(restoredLabels.map((l) => l.id));

      const normalizedTxs: Transaction[] = parsed.transactions.map((t) => {
        const lbl = t.labelId || 'shop';
        labelIds.add(lbl);
        return {
          ...t,
          labelId: lbl,
          isSample: Boolean(t.isSample),
        };
      });

      const normalizedCats: Category[] = parsed.categories.map((c) => {
        const lbl = c.labelId || 'shop';
        labelIds.add(lbl);
        return {
          ...c,
          labelId: lbl,
        };
      });

      const normalizedAccounts: Account[] = (parsed.accounts ?? []).map((a) => {
        const rawAcc = a as Account & { id: string; accountType?: AccountId };
        const accountType: AccountId =
          rawAcc.accountType ??
          (rawAcc.id === 'atm' || rawAcc.id.endsWith(':atm')
            ? 'atm'
            : rawAcc.id === 'bank_upi' || rawAcc.id.endsWith(':bank_upi')
              ? 'bank_upi'
              : 'cash_petti');
        const lbl = rawAcc.labelId || 'shop';
        labelIds.add(lbl);
        return {
          id: `${lbl}:${accountType}`,
          labelId: lbl,
          accountType,
          name: rawAcc.name,
          openingBalance: Number(rawAcc.openingBalance) || 0,
        };
      });

      const normalizedBudgets: Budget[] = (parsed.budgets ?? []).map((b) => {
        const rawB = b as Budget & { id: string; targetId?: string; labelId?: string };
        const lbl = rawB.labelId || 'shop';
        const targetId =
          rawB.targetId ??
          (rawB.id.includes(':') ? rawB.id.split(':')[1] : rawB.id);
        return {
          id: `${lbl}:${targetId}`,
          labelId: lbl,
          targetId,
          limit: Number(rawB.limit) || 0,
        };
      });

      const normalizedBNotes: BNote[] = (parsed.bnotes ?? []).map((n) => ({
        ...n,
        labelId: n.labelId || 'shop',
      }));

      // Ensure every labelId referenced has a label, accounts, and categories
      const finalLabels = [...restoredLabels];
      for (const lid of labelIds) {
        if (!finalLabels.some((l) => l.id === lid)) {
          finalLabels.push({
            id: lid,
            name: lid.charAt(0).toUpperCase() + lid.slice(1),
            subtitle: 'Restored ledger',
            icon: 'Store',
            color: '#10B981',
            order: finalLabels.length + 1,
          });
        }
      }

      const accMap = new Map(normalizedAccounts.map((a) => [a.id, a]));
      for (const lid of labelIds) {
        for (const defAcc of createAccountsForLabel(lid)) {
          if (!accMap.has(defAcc.id)) {
            accMap.set(defAcc.id, defAcc);
          }
        }
        if (!normalizedCats.some((c) => c.labelId === lid)) {
          normalizedCats.push(...createCategoriesForLabel(lid));
        }
      }

      await db.transaction(
        'rw',
        [db.labels, db.accounts, db.categories, db.transactions, db.budgets, db.bnotes],
        async () => {
          await db.labels.clear();
          await db.accounts.clear();
          await db.categories.clear();
          await db.transactions.clear();
          await db.budgets.clear();
          await db.bnotes.clear();

          await db.labels.bulkPut(finalLabels);
          await db.accounts.bulkPut(Array.from(accMap.values()));
          if (normalizedCats.length) await db.categories.bulkPut(normalizedCats);
          if (normalizedTxs.length) await db.transactions.bulkPut(normalizedTxs);
          if (normalizedBudgets.length) await db.budgets.bulkPut(normalizedBudgets);
          if (normalizedBNotes.length) await db.bnotes.bulkPut(normalizedBNotes);
        },
      );

      setStatusMsg(
        `Restored ${normalizedTxs.length} entries across ${finalLabels.length} labels!`,
      );
    } catch (err) {
      setStatusMsg(
        `Restore failed: ${(err as Error)?.message || 'Invalid JSON file.'}`,
      );
    }
  };

  const handleClearSampleData = async () => {
    const sampleIds = transactions.filter((t) => t.isSample).map((t) => t.id);
    if (sampleIds.length === 0) return;
    await db.transactions.bulkDelete(sampleIds);
    setStatusMsg(`Cleared ${sampleIds.length} sample transactions.`);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center">
      <div className="w-full max-w-[480px] max-h-[92dvh] bg-[var(--bg-surface-2)] rounded-t-3xl sm:rounded-3xl border border-[var(--border-subtle)] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-[var(--border-subtle)]">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Settings & Backup
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 pb-6 safe-bottom space-y-4 no-scrollbar">
          {statusMsg && (
            <div className="text-xs bg-emerald-500/15 text-[#10B981] border border-emerald-500/30 rounded-xl px-3 py-2">
              {statusMsg}
            </div>
          )}

          {/* Export CSV / Excel */}
          <div className="bg-[var(--bg-surface)] rounded-2xl p-3.5 border border-[var(--border-subtle)] space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <FileSpreadsheet className="w-4 h-4 text-[#10B981]" />
              <span>Export to CSV / Excel</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-[var(--text-muted)] mb-1">From</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full bg-[var(--bg-input)] text-[var(--text-primary)] text-xs rounded-xl px-2.5 py-2 border border-[var(--border-subtle)]"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[var(--text-muted)] mb-1">To</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full bg-[var(--bg-input)] text-[var(--text-primary)] text-xs rounded-xl px-2.5 py-2 border border-[var(--border-subtle)]"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={handleExportCsv}
              className="w-full py-2.5 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              <Download className="w-4 h-4" />
              <span>Export & Share CSV</span>
            </button>
          </div>

          {/* JSON Full Backup & Restore */}
          <div className="bg-[var(--bg-surface)] rounded-2xl p-3.5 border border-[var(--border-subtle)] space-y-2.5">
            <div className="text-sm font-semibold text-[var(--text-primary)]">
              JSON Full Backup & Restore
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleExportJson}
                className="py-2.5 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-semibold text-xs flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Backup JSON</span>
              </button>
              <button
                type="button"
                onClick={() => restoreInputRef.current?.click()}
                className="py-2.5 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-semibold text-xs flex items-center justify-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Restore JSON</span>
              </button>
              <input
                ref={restoreInputRef}
                type="file"
                accept=".json,application/json,text/plain,*/*"
                onChange={handleRestoreJson}
                className="hidden"
              />
            </div>
          </div>

          {/* Clear Sample Data */}
          <div className="bg-[var(--bg-surface)] rounded-2xl p-3.5 border border-[var(--border-subtle)] flex items-center justify-between gap-2">
            <div>
              <div className="text-sm font-semibold text-[var(--text-primary)]">
                Sample Shop Data
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">
                {sampleCount > 0
                  ? `${sampleCount} sample transactions active`
                  : 'Sample data cleared'}
              </div>
            </div>
            <button
              type="button"
              disabled={sampleCount === 0}
              onClick={handleClearSampleData}
              className="px-3 py-2 rounded-xl bg-red-500/15 text-[#EF4444] text-xs font-semibold disabled:opacity-40 shrink-0"
            >
              Clear Sample Data
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
