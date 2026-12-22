import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Category, Transaction } from '../types';

function formatPdfAmount(amount: number): string {
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
  return `Rs. ${formatted}`;
}

function formatAccountLabel(id: string | null): string {
  if (id === 'cash_petti') return 'Cash Petti';
  if (id === 'atm') return 'ATM';
  if (id === 'bank_upi') return 'Bank/UPI';
  return '-';
}

/**
 * Generates a PDF statement for the given transactions & date range,
 * returning base64 content (without data URI prefix) for native/web saving & sharing.
 */
export function buildTransactionsPdfBase64(
  transactions: Transaction[],
  categories: Category[],
  startDate?: string,
  endDate?: string,
  ledgerName = 'VaravuSelavu',
): string {
  const catMap = new Map(categories.map((c) => [c.id, c.name]));

  const filtered = transactions
    .filter((tx) => {
      if (startDate && tx.date < startDate) return false;
      if (endDate && tx.date > endDate) return false;
      return true;
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);

  let totalVaravu = 0;
  let totalSelavu = 0;
  for (const tx of filtered) {
    if (tx.type === 'varavu') totalVaravu += tx.amount;
    else if (tx.type === 'selavu') totalSelavu += tx.amount;
  }
  const balance = totalVaravu - totalSelavu;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });

  // Header
  doc.setFontSize(18);
  doc.setTextColor(16, 185, 129);
  doc.text('VaravuSelavu', 40, 44);

  doc.setFontSize(11);
  doc.setTextColor(60, 60, 60);
  doc.text(`${ledgerName} Statement`, 40, 62);
  doc.setFontSize(9);
  doc.setTextColor(110, 110, 110);
  const rangeLabel =
    startDate || endDate
      ? `Period: ${startDate || 'Start'} to ${endDate || 'Latest'}`
      : 'Period: All Transactions';
  doc.text(`${rangeLabel}   |   Entries: ${filtered.length}`, 40, 78);

  // Summary Boxes
  doc.setFontSize(10);
  doc.setTextColor(16, 185, 129);
  doc.text(`Varavu: ${formatPdfAmount(totalVaravu)}`, 40, 104);
  doc.setTextColor(239, 68, 68);
  doc.text(`Selavu: ${formatPdfAmount(totalSelavu)}`, 210, 104);
  doc.setTextColor(30, 30, 30);
  doc.text(`Balance: ${formatPdfAmount(balance)}`, 380, 104);

  const rows = filtered.map((tx) => {
    const typeLabel =
      tx.type === 'varavu' ? 'Varavu' : tx.type === 'selavu' ? 'Selavu' : 'Transfer';
    const catLabel =
      tx.type === 'transfer'
        ? `${formatAccountLabel(tx.accountId)} -> ${formatAccountLabel(tx.toAccountId)}`
        : catMap.get(tx.categoryId ?? '') ?? 'Other';
    const acctLabel =
      tx.type === 'transfer' ? 'Transfer' : formatAccountLabel(tx.accountId);
    const prefix = tx.type === 'varavu' ? '+' : tx.type === 'selavu' ? '-' : '';
    return [
      tx.date,
      typeLabel,
      catLabel,
      acctLabel,
      tx.note || '-',
      `${prefix}${formatPdfAmount(tx.amount)}`,
    ];
  });

  autoTable(doc, {
    startY: 120,
    head: [['Date', 'Type', 'Category', 'Account', 'Note', 'Amount']],
    body: rows.length > 0 ? rows : [['-', '-', 'No transactions in range', '-', '-', '-']],
    styles: { fontSize: 8.5, cellPadding: 5 },
    headStyles: { fillColor: [16, 185, 129], textColor: [0, 0, 0], fontStyle: 'bold' },
    columnStyles: {
      5: { halign: 'right', fontStyle: 'bold' },
    },
    margin: { left: 40, right: 40 },
  });

  const dataUri = doc.output('datauristring');
  return dataUri.split(',')[1] ?? '';
}
