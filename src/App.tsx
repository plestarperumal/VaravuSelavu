import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookOpen,
  PieChart,
  Wallet,
  StickyNote,
  Target,
  Tags,
  Settings,
  Plus,
  ArrowLeft,
  Sun,
  Moon,
  Palette,
  Check,
} from 'lucide-react';
import {
  createAccountsForLabel,
  createCategoriesForLabel,
  db,
  initializeDatabase,
} from './db';
import type { LedgerLabel, TabId, Transaction } from './types';
import { getMonthKey } from './utils/finance';
import { CategoryIcon } from './utils/icons';
import { LabelsHome } from './components/LabelsHome';
import { DailyTab } from './components/DailyTab';
import { StatsTab } from './components/StatsTab';
import { AccountsTab } from './components/AccountsTab';
import { BNotesTab } from './components/BNotesTab';
import { BudgetTab } from './components/BudgetTab';
import { CategoriesTab } from './components/CategoriesTab';
import { EntryModal } from './components/EntryModal';
import { SettingsModal } from './components/SettingsModal';

const TABS: { id: TabId; label: string; icon: typeof BookOpen }[] = [
  { id: 'daily', label: 'Daily', icon: BookOpen },
  { id: 'stats', label: 'Stats', icon: PieChart },
  { id: 'accounts', label: 'Accounts', icon: Wallet },
  { id: 'bnotes', label: 'B.Notes', icon: StickyNote },
  { id: 'budget', label: 'Budget', icon: Target },
  { id: 'categories', label: 'Category', icon: Tags },
];

const THEME_COLORS = [
  { name: 'White', hex: '#FFFFFF', fg: '#000000' },
  { name: 'Black', hex: '#111111', fg: '#FFFFFF' },
  { name: 'Emerald', hex: '#10B981', fg: '#000000' },
  { name: 'Teal', hex: '#14B8A6', fg: '#000000' },
  { name: 'Cyan', hex: '#06B6D4', fg: '#000000' },
  { name: 'Sky Blue', hex: '#0EA5E9', fg: '#FFFFFF' },
  { name: 'Ocean Blue', hex: '#3B82F6', fg: '#FFFFFF' },
  { name: 'Indigo', hex: '#6366F1', fg: '#FFFFFF' },
  { name: 'Royal Purple', hex: '#8B5CF6', fg: '#FFFFFF' },
  { name: 'Fuchsia', hex: '#D946EF', fg: '#FFFFFF' },
  { name: 'Rose Pink', hex: '#EC4899', fg: '#FFFFFF' },
  { name: 'Crimson', hex: '#EF4444', fg: '#FFFFFF' },
  { name: 'Coral', hex: '#F43F5E', fg: '#FFFFFF' },
  { name: 'Orange', hex: '#F97316', fg: '#FFFFFF' },
  { name: 'Amber Gold', hex: '#F59E0B', fg: '#000000' },
  { name: 'Lime', hex: '#84CC16', fg: '#000000' },
];

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function mixHex(baseHex: string, tintHex: string, tintWeight: number): string {
  const [r1, g1, b1] = hexToRgb(baseHex);
  const [r2, g2, b2] = hexToRgb(tintHex);
  const r = Math.round(r1 * (1 - tintWeight) + r2 * tintWeight);
  const g = Math.round(g1 * (1 - tintWeight) + g2 * tintWeight);
  const b = Math.round(b1 * (1 - tintWeight) + b2 * tintWeight);
  return `rgb(${r}, ${g}, ${b})`;
}

function mixRgba(baseHex: string, tintHex: string, tintWeight: number, alpha: number): string {
  const [r1, g1, b1] = hexToRgb(baseHex);
  const [r2, g2, b2] = hexToRgb(tintHex);
  const r = Math.round(r1 * (1 - tintWeight) + r2 * tintWeight);
  const g = Math.round(g1 * (1 - tintWeight) + g2 * tintWeight);
  const b = Math.round(b1 * (1 - tintWeight) + b2 * tintWeight);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function App() {
  const [ready, setReady] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('vs_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });
  const [accentHex, setAccentHex] = useState<string>(() => {
    return localStorage.getItem('vs_accent') || '#10B981';
  });
  const [themePickerOpen, setThemePickerOpen] = useState(false);
  const [activeLabelId, setActiveLabelId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('daily');
  const [monthKey, setMonthKey] = useState<string>(() => getMonthKey(new Date()));
  const [entryOpen, setEntryOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    const isDark = theme === 'dark';
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('vs_theme', theme);

    const matched = THEME_COLORS.find((c) => c.hex === accentHex) ?? THEME_COLORS[2];
    const [ar, ag, ab] = hexToRgb(matched.hex);
    localStorage.setItem('vs_accent', matched.hex);

    if (matched.hex === '#FFFFFF') {
      // Pure White theme
      if (isDark) {
        root.style.setProperty('--accent', '#FFFFFF');
        root.style.setProperty('--accent-soft', 'rgba(255, 255, 255, 0.14)');
        root.style.setProperty('--accent-fg', '#000000');
        root.style.setProperty('--bg-outer', '#09090b');
        root.style.setProperty('--bg-app', '#121212');
        root.style.setProperty('--bg-surface', '#1e1e1e');
        root.style.setProperty('--bg-surface-2', '#262626');
        root.style.setProperty('--bg-header', 'rgba(18, 18, 18, 0.94)');
        root.style.setProperty('--bg-input', '#121212');
        root.style.setProperty('--border-subtle', 'rgba(255, 255, 255, 0.10)');
        root.style.setProperty('--border-strong', 'rgba(255, 255, 255, 0.22)');
      } else {
        root.style.setProperty('--accent', '#1e293b');
        root.style.setProperty('--accent-soft', 'rgba(30, 41, 59, 0.10)');
        root.style.setProperty('--accent-fg', '#FFFFFF');
        root.style.setProperty('--bg-outer', '#f1f5f9');
        root.style.setProperty('--bg-app', '#ffffff');
        root.style.setProperty('--bg-surface', '#ffffff');
        root.style.setProperty('--bg-surface-2', '#f8fafc');
        root.style.setProperty('--bg-header', 'rgba(255, 255, 255, 0.96)');
        root.style.setProperty('--bg-input', '#f1f5f9');
        root.style.setProperty('--border-subtle', 'rgba(15, 23, 42, 0.10)');
        root.style.setProperty('--border-strong', 'rgba(15, 23, 42, 0.22)');
      }
    } else if (matched.hex === '#111111') {
      // Pure Black theme
      if (isDark) {
        root.style.setProperty('--accent', '#FFFFFF');
        root.style.setProperty('--accent-soft', 'rgba(255, 255, 255, 0.15)');
        root.style.setProperty('--accent-fg', '#000000');
        root.style.setProperty('--bg-outer', '#000000');
        root.style.setProperty('--bg-app', '#000000');
        root.style.setProperty('--bg-surface', '#111111');
        root.style.setProperty('--bg-surface-2', '#1a1a1a');
        root.style.setProperty('--bg-header', 'rgba(0, 0, 0, 0.94)');
        root.style.setProperty('--bg-input', '#0a0a0a');
        root.style.setProperty('--border-subtle', 'rgba(255, 255, 255, 0.12)');
        root.style.setProperty('--border-strong', 'rgba(255, 255, 255, 0.28)');
      } else {
        root.style.setProperty('--accent', '#111111');
        root.style.setProperty('--accent-soft', 'rgba(17, 17, 17, 0.10)');
        root.style.setProperty('--accent-fg', '#FFFFFF');
        root.style.setProperty('--bg-outer', '#e5e7eb');
        root.style.setProperty('--bg-app', '#f3f4f6');
        root.style.setProperty('--bg-surface', '#ffffff');
        root.style.setProperty('--bg-surface-2', '#e5e7eb');
        root.style.setProperty('--bg-header', 'rgba(243, 244, 246, 0.95)');
        root.style.setProperty('--bg-input', '#f3f4f6');
        root.style.setProperty('--border-subtle', 'rgba(17, 17, 17, 0.12)');
        root.style.setProperty('--border-strong', 'rgba(17, 17, 17, 0.26)');
      }
    } else {
      root.style.setProperty('--accent', matched.hex);
      root.style.setProperty('--accent-soft', `rgba(${ar}, ${ag}, ${ab}, 0.16)`);
      root.style.setProperty('--accent-fg', matched.fg);

      if (isDark) {
        const bgApp = mixHex('#0f1115', matched.hex, 0.14);
        root.style.setProperty('--bg-outer', mixHex('#08090c', matched.hex, 0.10));
        root.style.setProperty('--bg-app', bgApp);
        root.style.setProperty('--bg-surface', mixHex('#161920', matched.hex, 0.18));
        root.style.setProperty('--bg-surface-2', mixHex('#1d212a', matched.hex, 0.22));
        root.style.setProperty('--bg-header', mixRgba('#0f1115', matched.hex, 0.16, 0.94));
        root.style.setProperty('--bg-input', mixHex('#0b0d11', matched.hex, 0.14));
        root.style.setProperty('--border-subtle', `rgba(${ar}, ${ag}, ${ab}, 0.24)`);
        root.style.setProperty('--border-strong', `rgba(${ar}, ${ag}, ${ab}, 0.42)`);
      } else {
        const bgApp = mixHex('#ffffff', matched.hex, 0.08);
        root.style.setProperty('--bg-outer', mixHex('#e5e7eb', matched.hex, 0.14));
        root.style.setProperty('--bg-app', bgApp);
        root.style.setProperty('--bg-surface', mixHex('#ffffff', matched.hex, 0.03));
        root.style.setProperty('--bg-surface-2', mixHex('#ffffff', matched.hex, 0.11));
        root.style.setProperty('--bg-header', mixRgba('#ffffff', matched.hex, 0.09, 0.94));
        root.style.setProperty('--bg-input', mixHex('#ffffff', matched.hex, 0.09));
        root.style.setProperty('--border-subtle', `rgba(${ar}, ${ag}, ${ab}, 0.20)`);
        root.style.setProperty('--border-strong', `rgba(${ar}, ${ag}, ${ab}, 0.38)`);
      }
    }

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#121212' : '#ffffff');
    }
  }, [theme, accentHex]);

  useEffect(() => {
    initializeDatabase().then(() => setReady(true));
  }, []);

  const labels = useLiveQuery(() => db.labels.toArray(), [], []);
  const accounts = useLiveQuery(() => db.accounts.toArray(), [], []);
  const categories = useLiveQuery(() => db.categories.toArray(), [], []);
  const transactions = useLiveQuery(() => db.transactions.toArray(), [], []);
  const budgets = useLiveQuery(() => db.budgets.toArray(), [], []);
  const bnotes = useLiveQuery(() => db.bnotes.toArray(), [], []);

  const activeLabel = labels.find((l) => l.id === activeLabelId) ?? null;

  const labelAccounts = activeLabelId
    ? accounts.filter((a) => a.labelId === activeLabelId)
    : accounts;
  const labelCategories = activeLabelId
    ? categories.filter((c) => c.labelId === activeLabelId)
    : categories;
  const labelTransactions = activeLabelId
    ? transactions.filter((t) => t.labelId === activeLabelId)
    : transactions;
  const labelBudgets = activeLabelId
    ? budgets.filter((b) => b.labelId === activeLabelId)
    : budgets;
  const labelBNotes = activeLabelId
    ? bnotes.filter((n) => n.labelId === activeLabelId)
    : bnotes;

  const handleSelectLabel = (labelId: string) => {
    setActiveLabelId(labelId);
    setActiveTab('daily');
  };

  const handleAddLabel = async (input: Omit<LedgerLabel, 'id' | 'order'>) => {
    const id = `label_${Date.now()}`;
    const maxOrder = labels.reduce((m, l) => Math.max(m, l.order), 0);
    await db.transaction('rw', [db.labels, db.accounts, db.categories], async () => {
      await db.labels.put({
        id,
        name: input.name,
        subtitle: input.subtitle,
        icon: input.icon,
        color: input.color,
        order: maxOrder + 1,
        defaultType: input.defaultType ?? 'selavu',
        defaultAccount: input.defaultAccount ?? 'bank_upi',
      });
      await db.accounts.bulkPut(createAccountsForLabel(id));
      await db.categories.bulkPut(createCategoriesForLabel(id));
    });
  };

  const handleEditLabel = async (
    id: string,
    updates: Omit<LedgerLabel, 'id' | 'order'>,
  ) => {
    const existing = await db.labels.get(id);
    if (!existing) return;
    await db.labels.put({
      ...existing,
      name: updates.name,
      subtitle: updates.subtitle,
      icon: updates.icon,
      color: updates.color,
      defaultType: updates.defaultType ?? existing.defaultType ?? 'selavu',
      defaultAccount: updates.defaultAccount ?? existing.defaultAccount ?? 'bank_upi',
    });
  };

  const handleDeleteLabel = async (labelId: string) => {
    await db.transaction(
      'rw',
      [db.labels, db.accounts, db.categories, db.transactions, db.budgets, db.bnotes],
      async () => {
        await db.labels.delete(labelId);
        await db.accounts.where('labelId').equals(labelId).delete();
        await db.categories.where('labelId').equals(labelId).delete();
        await db.transactions.where('labelId').equals(labelId).delete();
        await db.budgets.where('labelId').equals(labelId).delete();
        await db.bnotes.where('labelId').equals(labelId).delete();
      },
    );
  };

  const handleSaveTransaction = async (
    txInput: Omit<Transaction, 'id' | 'labelId' | 'createdAt' | 'isSample'> & { id?: string },
  ) => {
    if (!activeLabelId) return;
    if (txInput.id) {
      const existing = await db.transactions.get(txInput.id);
      await db.transactions.put({
        id: txInput.id,
        labelId: existing?.labelId ?? activeLabelId,
        type: txInput.type,
        amount: txInput.amount,
        date: txInput.date,
        createdAt: existing?.createdAt ?? Date.now(),
        categoryId: txInput.categoryId,
        accountId: txInput.accountId,
        toAccountId: txInput.toAccountId,
        note: txInput.note,
        receiptImage: txInput.receiptImage,
        isSample: existing?.isSample ?? false,
      });
    } else {
      await db.transactions.put({
        id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        labelId: activeLabelId,
        type: txInput.type,
        amount: txInput.amount,
        date: txInput.date,
        createdAt: Date.now(),
        categoryId: txInput.categoryId,
        accountId: txInput.accountId,
        toAccountId: txInput.toAccountId,
        note: txInput.note,
        receiptImage: txInput.receiptImage,
        isSample: false,
      });
    }
  };

  const handleDeleteTransaction = async (id: string) => {
    await db.transactions.delete(id);
  };

  const handleSaveBudget = async (targetId: string, limit: number) => {
    if (!activeLabelId) return;
    await db.budgets.put({
      id: `${activeLabelId}:${targetId}`,
      labelId: activeLabelId,
      targetId,
      limit,
    });
  };

  const openNewEntry = () => {
    setEditingTx(null);
    setEntryOpen(true);
  };

  const openEditEntry = (tx: Transaction) => {
    setEditingTx(tx);
    setEntryOpen(true);
  };

  if (!ready) {
    return (
      <div className="min-h-dvh bg-[var(--bg-app)] flex items-center justify-center text-[var(--text-muted)] text-sm">
        Loading VaravuSelavu...
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[var(--bg-outer)] flex justify-center">
      <div className="w-full max-w-[480px] min-h-dvh bg-[var(--bg-app)] flex flex-col relative shadow-2xl border-x border-[var(--border-subtle)]">
        {/* Top App Bar */}
        <header className="sticky top-0 z-30 bg-[var(--bg-header)] backdrop-blur-md border-b border-[var(--border-subtle)] px-4 pb-3 safe-top flex items-center justify-between gap-2">
          {activeLabel ? (
            <button
              type="button"
              onClick={() => setActiveLabelId(null)}
              className="flex items-center gap-2.5 text-left group min-w-0"
              aria-label="Back to Labels"
            >
              <div className="p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] transition shrink-0">
                <ArrowLeft className="w-4 h-4" />
              </div>
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: `${activeLabel.color}22`,
                    color: activeLabel.color,
                  }}
                >
                  <CategoryIcon name={activeLabel.icon} className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h1 className="text-base font-bold tracking-tight text-[var(--text-primary)] leading-none truncate">
                    {activeLabel.name}
                  </h1>
                  <span className="text-[10px] text-[var(--text-muted)]">
                    Tap to switch label
                  </span>
                </div>
              </div>
            </button>
          ) : (
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="./logo.jpg"
                alt="VaravuSelavu"
                className="w-9 h-9 rounded-xl object-cover shadow border border-[var(--border-subtle)] shrink-0"
              />
              <h1 className="text-lg font-extrabold tracking-tight leading-none truncate">
                <span style={{ color: 'var(--accent)' }}>Varavu</span>
                <span className="text-[var(--text-primary)]">Selavu</span>
              </h1>
            </div>
          )}

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setThemePickerOpen((prev) => !prev)}
              className="p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)] active:scale-95 transition"
              style={{ color: 'var(--accent)' }}
              aria-label="Choose Theme Color"
              title="Choose Theme Color"
            >
              <Palette className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              className="p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] active:scale-95 transition"
              aria-label="Toggle Dark/Light Mode"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] active:scale-95 transition"
              aria-label="Settings and Backup"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 px-3.5 pt-3 overflow-y-auto">
          {!activeLabelId ? (
            <LabelsHome
              labels={labels}
              accounts={accounts}
              transactions={transactions}
              onSelectLabel={handleSelectLabel}
              onAddLabel={handleAddLabel}
              onEditLabel={handleEditLabel}
              onDeleteLabel={handleDeleteLabel}
            />
          ) : (
            <>
              {activeTab === 'daily' && (
                <DailyTab
                  monthKey={monthKey}
                  onMonthChange={setMonthKey}
                  transactions={labelTransactions}
                  categories={labelCategories}
                  onEditTransaction={openEditEntry}
                />
              )}
              {activeTab === 'stats' && (
                <StatsTab
                  monthKey={monthKey}
                  onMonthChange={setMonthKey}
                  transactions={labelTransactions}
                  categories={labelCategories}
                  onEditTransaction={openEditEntry}
                />
              )}
              {activeTab === 'accounts' && (
                <AccountsTab
                  labelId={activeLabelId}
                  accounts={labelAccounts}
                  transactions={labelTransactions}
                />
              )}
              {activeTab === 'bnotes' && (
                <BNotesTab labelId={activeLabelId} notes={labelBNotes} />
              )}
              {activeTab === 'budget' && (
                <BudgetTab
                  monthKey={monthKey}
                  onMonthChange={setMonthKey}
                  transactions={labelTransactions}
                  categories={labelCategories}
                  budgets={labelBudgets}
                  onSaveBudget={handleSaveBudget}
                />
              )}
              {activeTab === 'categories' && (
                <CategoriesTab labelId={activeLabelId} categories={labelCategories} />
              )}
            </>
          )}
        </main>

        {/* Floating + Button & Bottom Nav only when a label is selected */}
        {activeLabelId && (
          <>
            {activeTab !== 'categories' && activeTab !== 'bnotes' && (
              <button
                type="button"
                onClick={openNewEntry}
                className="fixed bottom-20 right-4 sm:right-[calc(50%-220px)] z-40 w-14 h-14 rounded-2xl shadow-lg flex items-center justify-center active:scale-95 transition"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-fg)',
                }}
                aria-label="Add new transaction"
              >
                <Plus className="w-7 h-7 stroke-[2.5]" />
              </button>
            )}

            <nav className="sticky bottom-0 z-30 bg-[var(--bg-header)] backdrop-blur-md border-t border-[var(--border-subtle)] px-1 pt-1.5 safe-bottom grid grid-cols-6">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex flex-col items-center justify-center py-1.5 rounded-xl transition ${
                      active
                        ? ''
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                    style={active ? { color: 'var(--accent)' } : undefined}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="text-[10px] font-semibold mt-1 truncate max-w-full">
                      {tab.label}
                    </span>
                  </button>
                );
              })}
            </nav>
          </>
        )}

        {/* 3-Tap Entry Modal */}
        {entryOpen && activeLabelId && (
          <EntryModal
            labelId={activeLabelId}
            categories={labelCategories}
            defaultType={activeLabel?.defaultType ?? 'selavu'}
            defaultAccount={activeLabel?.defaultAccount ?? 'bank_upi'}
            initialTransaction={editingTx}
            onSave={handleSaveTransaction}
            onDelete={handleDeleteTransaction}
            onClose={() => {
              setEntryOpen(false);
              setEditingTx(null);
            }}
          />
        )}

        {/* Settings & Backup Modal */}
        {settingsOpen && (
          <SettingsModal
            ledgerName={activeLabel?.name ?? 'All Ledgers'}
            categories={labelCategories}
            transactions={labelTransactions}
            onClose={() => setSettingsOpen(false)}
          />
        )}

        {/* Theme Color Picker Modal */}
        {themePickerOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-start justify-center pt-16 px-4"
            onClick={() => setThemePickerOpen(false)}
          >
            <div
              className="w-full max-w-[380px] bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-4 shadow-2xl space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  App Theme Color
                </h3>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Applies everywhere
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2.5">
                {THEME_COLORS.map((c) => {
                  const selected = accentHex === c.hex;
                  return (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => {
                        setAccentHex(c.hex);
                        setThemePickerOpen(false);
                      }}
                      className={`flex flex-col items-center gap-1.5 p-2 rounded-xl border transition ${
                        selected
                          ? 'border-[var(--text-primary)] bg-[var(--bg-surface-2)]'
                          : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <span
                        className="w-8 h-8 rounded-full flex items-center justify-center shadow border border-black/15"
                        style={{ backgroundColor: c.hex, color: c.fg }}
                      >
                        {selected && <Check className="w-4 h-4 stroke-[3]" />}
                      </span>
                      <span className="text-[10px] font-medium text-[var(--text-secondary)] truncate max-w-full">
                        {c.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
