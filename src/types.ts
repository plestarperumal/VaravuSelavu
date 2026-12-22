export type AccountId = 'cash_petti' | 'atm' | 'bank_upi';

export type TransactionType = 'varavu' | 'selavu' | 'transfer';

export type CategoryType = 'varavu' | 'selavu';

export interface LedgerLabel {
  id: string;
  name: string;
  subtitle: string;
  icon: string;
  color: string;
  order: number;
  defaultType?: 'varavu' | 'selavu';
  defaultAccount?: AccountId;
}

export interface Account {
  id: string; // `${labelId}:${accountType}`
  labelId: string;
  accountType: AccountId;
  name: string;
  openingBalance: number;
}

export interface Category {
  id: string;
  labelId: string;
  name: string;
  type: CategoryType;
  icon: string;
  color: string;
  order: number;
}

export interface Transaction {
  id: string;
  labelId: string;
  type: TransactionType;
  amount: number;
  date: string; // YYYY-MM-DD
  createdAt: number;
  categoryId: string | null;
  accountId: AccountId;
  toAccountId: AccountId | null;
  note: string;
  receiptImage: string | null;
  isSample: boolean;
}

export interface Budget {
  id: string; // `${labelId}:${targetId}`
  labelId: string;
  targetId: string; // 'overall' or categoryId
  limit: number;
}

export interface AppSetting {
  key: string;
  value: unknown;
}

export interface PettiDenominations {
  d500: number;
  d200: number;
  d100: number;
  d50: number;
  d20: number;
  d10: number;
  coins: number;
}

export interface BNote {
  id: string;
  labelId: string;
  title: string;
  amount: number;
  done: boolean;
  createdAt: number;
}

export type TabId = 'daily' | 'stats' | 'accounts' | 'bnotes' | 'budget' | 'categories';
