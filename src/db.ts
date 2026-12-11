import Dexie, { type Table } from 'dexie';
import type {
  Account,
  AppSetting,
  BNote,
  Budget,
  Category,
  LedgerLabel,
  Transaction,
} from './types';

export class VaravuSelavuDB extends Dexie {
  labels!: Table<LedgerLabel, string>;
  accounts!: Table<Account, string>;
  categories!: Table<Category, string>;
  transactions!: Table<Transaction, string>;
  budgets!: Table<Budget, string>;
  bnotes!: Table<BNote, string>;
  settings!: Table<AppSetting, string>;

  constructor() {
    super('VaravuSelavuDB');
    this.version(1).stores({
      accounts: 'id',
      categories: 'id, type, order',
      transactions: 'id, type, date, categoryId, accountId, isSample, createdAt',
      budgets: 'id',
      settings: 'key',
    });

    this.version(2)
      .stores({
        labels: 'id, order',
        accounts: 'id, labelId, accountType',
        categories: 'id, type, order',
        transactions: 'id, labelId, type, date, categoryId, accountId, isSample, createdAt',
        budgets: 'id, labelId, targetId',
        settings: 'key',
      })
      .upgrade(async (tx) => {
        // Migrate v1 records to default 'shop' label
        const oldAccounts = await tx.table('accounts').toArray();
        if (oldAccounts.length > 0 && !oldAccounts[0].labelId) {
          await tx.table('accounts').clear();
          await tx.table('accounts').bulkPut(
            oldAccounts.map((a: { id: 'cash_petti' | 'bank_upi'; name: string; openingBalance: number }) => ({
              id: `shop:${a.id}`,
              labelId: 'shop',
              accountType: a.id,
              name: a.name,
              openingBalance: a.openingBalance,
            })),
          );
        }

        const oldTxs = await tx.table('transactions').toArray();
        for (const item of oldTxs) {
          if (!item.labelId) {
            await tx.table('transactions').update(item.id, { labelId: 'shop' });
          }
        }

        const oldBudgets = await tx.table('budgets').toArray();
        if (oldBudgets.length > 0 && !oldBudgets[0].labelId) {
          await tx.table('budgets').clear();
          await tx.table('budgets').bulkPut(
            oldBudgets.map((b: { id: string; limit: number }) => ({
              id: `shop:${b.id}`,
              labelId: 'shop',
              targetId: b.id,
              limit: b.limit,
            })),
          );
        }
      });

    this.version(3).stores({
      labels: 'id, order',
      accounts: 'id, labelId, accountType',
      categories: 'id, type, order',
      transactions: 'id, labelId, type, date, categoryId, accountId, isSample, createdAt',
      budgets: 'id, labelId, targetId',
      bnotes: 'id, labelId, done, createdAt',
      settings: 'key',
    });

    this.version(4)
      .stores({
        labels: 'id, order',
        accounts: 'id, labelId, accountType',
        categories: 'id, labelId, type, order',
        transactions: 'id, labelId, type, date, categoryId, accountId, isSample, createdAt',
        budgets: 'id, labelId, targetId',
        bnotes: 'id, labelId, done, createdAt',
        settings: 'key',
      })
      .upgrade(async (tx) => {
        const oldCats = await tx.table('categories').toArray();
        for (const c of oldCats) {
          if (!c.labelId) {
            await tx.table('categories').update(c.id, { labelId: 'shop' });
          }
        }
      });
  }
}

export const db = new VaravuSelavuDB();

export const DEFAULT_LABELS: LedgerLabel[] = [
  {
    id: 'home',
    name: 'Home',
    subtitle: 'Family, groceries & household bills',
    icon: 'Home',
    color: '#3B82F6',
    order: 1,
  },
  {
    id: 'office',
    name: 'Office',
    subtitle: 'Office supplies, staff & utilities',
    icon: 'Briefcase',
    color: '#8B5CF6',
    order: 2,
  },
  {
    id: 'shop',
    name: 'Shop',
    subtitle: 'Counter sales, sarakku & cash petti',
    icon: 'Store',
    color: '#10B981',
    order: 3,
  },
];

export function createAccountsForLabel(labelId: string): Account[] {
  return [
    {
      id: `${labelId}:cash_petti`,
      labelId,
      accountType: 'cash_petti',
      name: 'Cash Petti',
      openingBalance: 0,
    },
    {
      id: `${labelId}:atm`,
      labelId,
      accountType: 'atm',
      name: 'ATM',
      openingBalance: 0,
    },
    {
      id: `${labelId}:bank_upi`,
      labelId,
      accountType: 'bank_upi',
      name: 'Bank / UPI',
      openingBalance: 0,
    },
  ];
}

export const DEFAULT_CATEGORIES: Category[] = [
  // Varavu (Income) — Shop
  { id: 'v_counter', labelId: 'shop', name: 'Counter Sales', type: 'varavu', icon: 'Store', color: '#10B981', order: 1 },
  { id: 'v_upi', labelId: 'shop', name: 'UPI Sales', type: 'varavu', icon: 'Smartphone', color: '#34D399', order: 2 },
  { id: 'v_wholesale', labelId: 'shop', name: 'Wholesale Order', type: 'varavu', icon: 'Package', color: '#059669', order: 3 },
  { id: 'v_scrap', labelId: 'shop', name: 'Scrap/Box Sale', type: 'varavu', icon: 'Recycle', color: '#6EE7B7', order: 4 },
  { id: 'v_other', labelId: 'shop', name: 'Other Income', type: 'varavu', icon: 'PlusCircle', color: '#14B8A6', order: 5 },

  // Selavu (Expense) — Shop
  { id: 's_sarakku', labelId: 'shop', name: 'Sarakku (Stock)', type: 'selavu', icon: 'ShoppingBag', color: '#EF4444', order: 1 },
  { id: 's_staff', labelId: 'shop', name: 'Staff Bata/Salary', type: 'selavu', icon: 'Users', color: '#F97316', order: 2 },
  { id: 's_rent', labelId: 'shop', name: 'Shop Rent', type: 'selavu', icon: 'Home', color: '#EC4899', order: 3 },
  { id: 's_eb', labelId: 'shop', name: 'EB/Utilities', type: 'selavu', icon: 'Zap', color: '#EAB308', order: 4 },
  { id: 's_tea', labelId: 'shop', name: 'Tea & Snacks', type: 'selavu', icon: 'Coffee', color: '#F59E0B', order: 5 },
  { id: 's_transport', labelId: 'shop', name: 'Transport/Auto', type: 'selavu', icon: 'Truck', color: '#8B5CF6', order: 6 },
  { id: 's_packaging', labelId: 'shop', name: 'Packaging/Covers', type: 'selavu', icon: 'Box', color: '#06B6D4', order: 7 },
  { id: 's_maintenance', labelId: 'shop', name: 'Maintenance', type: 'selavu', icon: 'Wrench', color: '#64748B', order: 8 },
];

export function createCategoriesForLabel(labelId: string): Category[] {
  if (labelId === 'shop') {
    return DEFAULT_CATEGORIES;
  }
  if (labelId === 'home') {
    return [
      { id: 'home_v_salary', labelId: 'home', name: 'Salary / Income', type: 'varavu', icon: 'Banknote', color: '#10B981', order: 1 },
      { id: 'home_v_other', labelId: 'home', name: 'Other Income', type: 'varavu', icon: 'PlusCircle', color: '#14B8A6', order: 2 },
      { id: 'home_s_veg', labelId: 'home', name: 'Vegetables', type: 'selavu', icon: 'Carrot', color: '#10B981', order: 1 },
      { id: 'home_s_dairy', labelId: 'home', name: 'Dairy & Milk', type: 'selavu', icon: 'Milk', color: '#3B82F6', order: 2 },
      { id: 'home_s_fruits', labelId: 'home', name: 'Fruits', type: 'selavu', icon: 'Apple', color: '#EF4444', order: 3 },
      { id: 'home_s_rice', labelId: 'home', name: 'Rice & Groceries', type: 'selavu', icon: 'Wheat', color: '#F59E0B', order: 4 },
      { id: 'home_s_eb', labelId: 'home', name: 'EB / Water / Gas', type: 'selavu', icon: 'Flame', color: '#F97316', order: 5 },
      { id: 'home_s_rent', labelId: 'home', name: 'Home Rent', type: 'selavu', icon: 'Home', color: '#EC4899', order: 6 },
      { id: 'home_s_med', labelId: 'home', name: 'Medical', type: 'selavu', icon: 'HeartPulse', color: '#EF4444', order: 7 },
      { id: 'home_s_house', labelId: 'home', name: 'Household', type: 'selavu', icon: 'Sofa', color: '#8B5CF6', order: 8 },
    ];
  }
  if (labelId === 'office') {
    return [
      { id: 'office_v_client', labelId: 'office', name: 'Client Payment', type: 'varavu', icon: 'Briefcase', color: '#10B981', order: 1 },
      { id: 'office_v_other', labelId: 'office', name: 'Other Income', type: 'varavu', icon: 'PlusCircle', color: '#14B8A6', order: 2 },
      { id: 'office_s_staff', labelId: 'office', name: 'Staff Salary', type: 'selavu', icon: 'Users', color: '#F97316', order: 1 },
      { id: 'office_s_rent', labelId: 'office', name: 'Office Rent', type: 'selavu', icon: 'Building2', color: '#EC4899', order: 2 },
      { id: 'office_s_net', labelId: 'office', name: 'EB / Internet', type: 'selavu', icon: 'Wifi', color: '#3B82F6', order: 3 },
      { id: 'office_s_tea', labelId: 'office', name: 'Tea & Snacks', type: 'selavu', icon: 'Coffee', color: '#F59E0B', order: 4 },
      { id: 'office_s_print', labelId: 'office', name: 'Stationery', type: 'selavu', icon: 'Receipt', color: '#8B5CF6', order: 5 },
      { id: 'office_s_travel', labelId: 'office', name: 'Transport', type: 'selavu', icon: 'Car', color: '#06B6D4', order: 6 },
    ];
  }
  return [
    { id: `${labelId}_v_in`, labelId, name: 'Income', type: 'varavu', icon: 'PlusCircle', color: '#10B981', order: 1 },
    { id: `${labelId}_s_exp`, labelId, name: 'Expense', type: 'selavu', icon: 'Tag', color: '#EF4444', order: 1 },
    { id: `${labelId}_s_bill`, labelId, name: 'Bills', type: 'selavu', icon: 'Receipt', color: '#F59E0B', order: 2 },
    { id: `${labelId}_s_other`, labelId, name: 'Other', type: 'selavu', icon: 'CircleDot', color: '#64748B', order: 3 },
  ];
}

function formatYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createSampleTransactions(referenceDate: Date = new Date()): Transaction[] {
  const y = referenceDate.getFullYear();
  const m = referenceDate.getMonth();
  const todayDay = referenceDate.getDate();
  const day = (offset: number) => {
    const clamped = Math.max(1, todayDay - offset);
    return formatYMD(new Date(y, m, clamped));
  };
  const now = Date.now();

  return [
    {
      id: 'sample-1',
      labelId: 'shop',
      type: 'varavu',
      amount: 14500,
      date: day(0),
      createdAt: now - 1000 * 60 * 30,
      categoryId: 'v_counter',
      accountId: 'cash_petti',
      toAccountId: null,
      note: 'Morning & afternoon cash counter',
      receiptImage: null,
      isSample: true,
    },
    {
      id: 'sample-2',
      labelId: 'shop',
      type: 'varavu',
      amount: 8750,
      date: day(0),
      createdAt: now - 1000 * 60 * 60,
      categoryId: 'v_upi',
      accountId: 'bank_upi',
      toAccountId: null,
      note: 'GPay / PhonePe QR settlements',
      receiptImage: null,
      isSample: true,
    },
    {
      id: 'sample-3',
      labelId: 'shop',
      type: 'selavu',
      amount: 180,
      date: day(0),
      createdAt: now - 1000 * 60 * 90,
      categoryId: 's_tea',
      accountId: 'cash_petti',
      toAccountId: null,
      note: 'Staff evening tea & vadai',
      receiptImage: null,
      isSample: true,
    },
    {
      id: 'sample-4',
      labelId: 'shop',
      type: 'selavu',
      amount: 18500,
      date: day(1),
      createdAt: now - 1000 * 60 * 60 * 24,
      categoryId: 's_sarakku',
      accountId: 'bank_upi',
      toAccountId: null,
      note: 'Parrys wholesale stock replenishment',
      receiptImage: null,
      isSample: true,
    },
    {
      id: 'sample-5',
      labelId: 'shop',
      type: 'varavu',
      amount: 12200,
      date: day(1),
      createdAt: now - 1000 * 60 * 60 * 26,
      categoryId: 'v_wholesale',
      accountId: 'bank_upi',
      toAccountId: null,
      note: 'Bulk order — Sri Murugan Stores',
      receiptImage: null,
      isSample: true,
    },
    {
      id: 'sample-6',
      labelId: 'shop',
      type: 'transfer',
      amount: 5000,
      date: day(2),
      createdAt: now - 1000 * 60 * 60 * 48,
      categoryId: null,
      accountId: 'cash_petti',
      toAccountId: 'bank_upi',
      note: 'Cash deposited to shop bank',
      receiptImage: null,
      isSample: true,
    },
    {
      id: 'sample-7',
      labelId: 'shop',
      type: 'selavu',
      amount: 1200,
      date: day(2),
      createdAt: now - 1000 * 60 * 60 * 50,
      categoryId: 's_staff',
      accountId: 'cash_petti',
      toAccountId: null,
      note: 'Daily bata for 2 helpers',
      receiptImage: null,
      isSample: true,
    },
    {
      id: 'sample-8',
      labelId: 'shop',
      type: 'selavu',
      amount: 450,
      date: day(3),
      createdAt: now - 1000 * 60 * 60 * 72,
      categoryId: 's_transport',
      accountId: 'cash_petti',
      toAccountId: null,
      note: 'Load auto freight',
      receiptImage: null,
      isSample: true,
    },
    {
      id: 'sample-9',
      labelId: 'shop',
      type: 'selavu',
      amount: 850,
      date: day(4),
      createdAt: now - 1000 * 60 * 60 * 96,
      categoryId: 's_packaging',
      accountId: 'cash_petti',
      toAccountId: null,
      note: 'Carry bags & parcel covers',
      receiptImage: null,
      isSample: true,
    },
    {
      id: 'sample-10',
      labelId: 'shop',
      type: 'varavu',
      amount: 650,
      date: day(5),
      createdAt: now - 1000 * 60 * 60 * 120,
      categoryId: 'v_scrap',
      accountId: 'cash_petti',
      toAccountId: null,
      note: 'Old carton boxes sold',
      receiptImage: null,
      isSample: true,
    },
  ];
}

export const DEFAULT_BUDGETS: Budget[] = [
  { id: 'shop:overall', labelId: 'shop', targetId: 'overall', limit: 60000 },
  { id: 'shop:s_sarakku', labelId: 'shop', targetId: 's_sarakku', limit: 40000 },
  { id: 'shop:s_tea', labelId: 'shop', targetId: 's_tea', limit: 3000 },
  { id: 'shop:s_staff', labelId: 'shop', targetId: 's_staff', limit: 10000 },
];

export async function initializeDatabase(): Promise<void> {
  await db.transaction(
    'rw',
    [db.labels, db.accounts, db.categories, db.transactions, db.budgets, db.settings],
    async () => {
      const existingLabels = await db.labels.count();
      if (existingLabels === 0) {
        await db.labels.bulkPut(DEFAULT_LABELS);
        for (const lbl of DEFAULT_LABELS) {
          const accCount = await db.accounts.where('labelId').equals(lbl.id).count();
          if (accCount === 0) {
            await db.accounts.bulkPut(createAccountsForLabel(lbl.id));
          }
        }
      } else {
        // Ensure all existing labels have the ATM account
        const allLabels = await db.labels.toArray();
        for (const lbl of allLabels) {
          const atmId = `${lbl.id}:atm`;
          const hasAtm = await db.accounts.get(atmId);
          if (!hasAtm) {
            await db.accounts.put({
              id: atmId,
              labelId: lbl.id,
              accountType: 'atm',
              name: 'ATM',
              openingBalance: 0,
            });
          }
        }
      }

      // Ensure no sample transactions remain so the ledger starts fresh
      const sampleKeys = await db.transactions.filter((t) => t.isSample).primaryKeys();
      if (sampleKeys.length > 0) {
        await db.transactions.bulkDelete(sampleKeys);
      }

      // Ensure every label has its own categories
      const labelsList = await db.labels.toArray();
      for (const lbl of labelsList) {
        const catCount = await db.categories.where('labelId').equals(lbl.id).count();
        if (catCount === 0) {
          await db.categories.bulkPut(createCategoriesForLabel(lbl.id));
        }
      }

      const seeded = await db.settings.get('seeded');
      if (!seeded?.value) {
        const existingBudgets = await db.budgets.count();
        if (existingBudgets === 0) {
          await db.budgets.bulkPut(DEFAULT_BUDGETS);
        }

        await db.settings.put({ key: 'seeded', value: true });
      }
    },
  );
}
