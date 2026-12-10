import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookOpen,
  PieChart,
  Wallet,
  Target,
  Settings,
  Plus,
  ArrowLeft,
} from 'lucide-react';
import { createAccountsForLabel, db, initializeDatabase } from './db';
import type { LedgerLabel, TabId, Transaction } from './types';
import { getMonthKey } from './utils/finance';
import { CategoryIcon } from './utils/icons';
import { LabelsHome } from './components/LabelsHome';
import { DailyTab } from './components/DailyTab';
import { StatsTab } from './components/StatsTab';
import { AccountsTab } from './components/AccountsTab';
import { BudgetTab } from './components/BudgetTab';
import { EntryModal } from './components/EntryModal';
import { SettingsModal } from './components/SettingsModal';

const TABS: { id: TabId; label: string; icon: typeof BookOpen }[] = [
  { id: 'daily', label: 'Daily', icon: BookOpen },
  { id: 'stats', label: 'Stats', icon: PieChart },
  { id: 'accounts', label: 'Accounts', icon: Wallet },
  { id: 'budget', label: 'Budget', icon: Target },
];

export function App() {
  const [ready, setReady] = useState(false);
  const [activeLabelId, setActiveLabelId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('daily');
  const [monthKey, setMonthKey] = useState<string>(() => getMonthKey(new Date()));
  const [entryOpen, setEntryOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    initializeDatabase().then(() => setReady(true));
  }, []);

  const labels = useLiveQuery(() => db.labels.toArray(), [], []);
  const accounts = useLiveQuery(() => db.accounts.toArray(), [], []);
  const categories = useLiveQuery(() => db.categories.toArray(), [], []);
  const transactions = useLiveQuery(() => db.transactions.toArray(), [], []);
  const budgets = useLiveQuery(() => db.budgets.toArray(), [], []);

  const activeLabel = labels.find((l) => l.id === activeLabelId) ?? null;

  const labelAccounts = activeLabelId
    ? accounts.filter((a) => a.labelId === activeLabelId)
    : accounts;
  const labelTransactions = activeLabelId
    ? transactions.filter((t) => t.labelId === activeLabelId)
    : transactions;
  const labelBudgets = activeLabelId
    ? budgets.filter((b) => b.labelId === activeLabelId)
    : budgets;

  const handleSelectLabel = (labelId: string) => {
    setActiveLabelId(labelId);
    setActiveTab('daily');
  };

  const handleAddLabel = async (input: Omit<LedgerLabel, 'id' | 'order'>) => {
    const id = `label_${Date.now()}`;
    const maxOrder = labels.reduce((m, l) => Math.max(m, l.order), 0);
    await db.transaction('rw', [db.labels, db.accounts], async () => {
      await db.labels.put({
        id,
        name: input.name,
        subtitle: input.subtitle,
        icon: input.icon,
        color: input.color,
        order: maxOrder + 1,
      });
      await db.accounts.bulkPut(createAccountsForLabel(id));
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
    });
  };

  const handleDeleteLabel = async (labelId: string) => {
    await db.transaction(
      'rw',
      [db.labels, db.accounts, db.transactions, db.budgets],
      async () => {
        await db.labels.delete(labelId);
        await db.accounts.where('labelId').equals(labelId).delete();
        await db.transactions.where('labelId').equals(labelId).delete();
        await db.budgets.where('labelId').equals(labelId).delete();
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
      <div className="min-h-dvh bg-[#121212] flex items-center justify-center text-neutral-400 text-sm">
        Loading VaravuSelavu...
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[#0B0B0B] flex justify-center">
      <div className="w-full max-w-[480px] min-h-dvh bg-[#121212] flex flex-col relative shadow-2xl border-x border-white/5">
        {/* Top App Bar */}
        <header className="sticky top-0 z-30 bg-[#121212]/90 backdrop-blur-md border-b border-white/5 px-4 py-3 flex items-center justify-between">
          {activeLabel ? (
            <button
              type="button"
              onClick={() => setActiveLabelId(null)}
              className="flex items-center gap-2.5 text-left group"
              aria-label="Back to Labels"
            >
              <div className="p-2 rounded-xl bg-[#1E1E1E] border border-white/5 text-neutral-300 group-hover:text-white transition">
                <ArrowLeft className="w-4 h-4" />
              </div>
              <div className="flex items-center gap-2">
                <span
                  className="w-7 h-7 rounded-lg flex items-center justify-center"
                  style={{
                    backgroundColor: `${activeLabel.color}22`,
                    color: activeLabel.color,
                  }}
                >
                  <CategoryIcon name={activeLabel.icon} className="w-4 h-4" />
                </span>
                <div>
                  <h1 className="text-base font-bold tracking-tight text-white leading-none">
                    {activeLabel.name}
                  </h1>
                  <span className="text-[10px] text-neutral-400">
                    Tap to switch label
                  </span>
                </div>
              </div>
            </button>
          ) : (
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#10B981] to-emerald-700 flex items-center justify-center text-black font-extrabold text-sm shadow">
                ₹
              </div>
              <div>
                <h1 className="text-base font-bold tracking-tight text-white leading-none">
                  VaravuSelavu
                </h1>
                <span className="text-[10px] text-neutral-400">
                  Home • Office • Shop
                </span>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="p-2 rounded-xl bg-[#1E1E1E] border border-white/5 text-neutral-300 hover:text-white active:scale-95 transition"
            aria-label="Settings and Backup"
          >
            <Settings className="w-5 h-5" />
          </button>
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
                  categories={categories}
                  onEditTransaction={openEditEntry}
                />
              )}
              {activeTab === 'stats' && (
                <StatsTab
                  monthKey={monthKey}
                  onMonthChange={setMonthKey}
                  transactions={labelTransactions}
                  categories={categories}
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
              {activeTab === 'budget' && (
                <BudgetTab
                  monthKey={monthKey}
                  onMonthChange={setMonthKey}
                  transactions={labelTransactions}
                  categories={categories}
                  budgets={labelBudgets}
                  onSaveBudget={handleSaveBudget}
                />
              )}
            </>
          )}
        </main>

        {/* Floating + Button & Bottom Nav only when a label is selected */}
        {activeLabelId && (
          <>
            <button
              type="button"
              onClick={openNewEntry}
              className="fixed bottom-20 right-5 sm:right-[calc(50%-220px)] z-40 w-14 h-14 rounded-2xl bg-[#10B981] hover:bg-emerald-400 text-black shadow-lg shadow-emerald-500/25 flex items-center justify-center active:scale-95 transition"
              aria-label="Add new transaction"
            >
              <Plus className="w-7 h-7 stroke-[2.5]" />
            </button>

            <nav className="sticky bottom-0 z-30 bg-[#161616]/95 backdrop-blur-md border-t border-white/10 px-2 py-1.5 grid grid-cols-4">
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
                        ? 'text-[#10B981]'
                        : 'text-neutral-500 hover:text-neutral-300'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="text-[10px] font-semibold mt-1">{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          </>
        )}

        {/* 3-Tap Entry Modal */}
        {entryOpen && activeLabelId && (
          <EntryModal
            categories={categories}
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
            categories={categories}
            transactions={labelTransactions}
            onClose={() => setSettingsOpen(false)}
          />
        )}
      </div>
    </div>
  );
}

export default App;
