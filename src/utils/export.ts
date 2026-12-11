import type {
  Account,
  BNote,
  Budget,
  Category,
  LedgerLabel,
  Transaction,
} from '../types';

export interface BackupPayload {
  version: number;
  exportedAt: string;
  labels?: LedgerLabel[];
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  bnotes?: BNote[];
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildTransactionsCsv(
  transactions: Transaction[],
  categories: Category[],
  startDate?: string,
  endDate?: string,
): string {
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const filtered = transactions
    .filter((tx) => {
      if (startDate && tx.date < startDate) return false;
      if (endDate && tx.date > endDate) return false;
      return true;
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);

  const header = ['Date', 'Type', 'Category', 'Account', 'To Account', 'Amount (INR)', 'Note', 'Has Receipt'];
  const formatAccountName = (id: string) =>
    id === 'cash_petti' ? 'Cash Petti' : id === 'atm' ? 'ATM' : 'Bank / UPI';

  const rows = filtered.map((tx) => {
    const accountLabel = formatAccountName(tx.accountId);
    const toLabel = tx.toAccountId ? formatAccountName(tx.toAccountId) : '';
    const catLabel = tx.type === 'transfer' ? 'Transfer' : catMap.get(tx.categoryId ?? '') ?? 'Other';
    return [
      tx.date,
      tx.type.toUpperCase(),
      catLabel,
      accountLabel,
      toLabel,
      tx.amount.toFixed(2),
      tx.note,
      tx.receiptImage ? 'Yes' : 'No',
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  // UTF-8 BOM for clean Excel compatibility with ₹ and Tamil/English text
  return '\uFEFF' + [header.join(','), ...rows].join('\r\n');
}

export async function shareOrDownloadFile(
  content: string,
  filename: string,
  mimeType: string,
): Promise<'shared' | 'downloaded'> {
  const blob = new Blob([content], { type: mimeType });
  const file = new File([blob], filename, { type: mimeType });

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        title: filename,
        files: [file],
      });
      return 'shared';
    } catch (err) {
      // User cancelled share or share failed — fall back to direct download
      if ((err as Error)?.name === 'AbortError') {
        return 'shared';
      }
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return 'downloaded';
}
