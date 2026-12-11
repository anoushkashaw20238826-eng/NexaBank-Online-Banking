import { jsPDF } from 'jspdf';
import type { BankAccount, Transaction } from '../types/banking';

export function formatINR(paise: number, masked = false): string {
  if (masked) return '₹ ••••••';
  const rupees = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}

export function formatCompactINR(paise: number, masked = false): string {
  if (masked) return '₹ ••••';
  const rupees = paise / 100;
  if (Math.abs(rupees) >= 10_000_000) {
    return `₹${(rupees / 10_000_000).toFixed(2)} Cr`;
  }
  if (Math.abs(rupees) >= 100_000) {
    return `₹${(rupees / 100_000).toFixed(2)} L`;
  }
  return formatINR(paise);
}

export function rupeesToPaise(value: string | number): number {
  const num = typeof value === 'string' ? Number(value.replace(/,/g, '').trim()) : value;
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * 100);
}

export function toDate(ts: unknown): Date {
  if (!ts) return new Date();
  if (ts instanceof Date) return ts;
  if (typeof ts === 'string' || typeof ts === 'number') return new Date(ts);
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate();
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return new Date(Number((ts as { seconds: number }).seconds) * 1000);
  }
  return new Date();
}

export function formatDateTime(ts: unknown): string {
  const date = toDate(ts);
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatShortDate(ts: unknown): string {
  const date = toDate(ts);
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function maskAccountNumber(accountNumber: string): string {
  if (!accountNumber || accountNumber.length < 4) return accountNumber;
  return `•••• ${accountNumber.slice(-4)}`;
}

export function generateId(prefix = 'id'): string {
  const random = Math.random().toString(36).slice(2, 10);
  const time = Date.now().toString(36);
  return `${prefix}_${time}_${random}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function generateUniqueAccountNumber(): string {
  const digits = Array.from({ length: 10 }, () => Math.floor(Math.random() * 10)).join('');
  return `NXB${digits}`;
}

export function downloadCSV(
  filename: string,
  headers: string[],
  rows: (string | number)[][]
): void {
  const escape = (val: string | number): string => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadTransactionReceiptPDF(tx: Transaction, viewerUid: string): void {
  const doc = new jsPDF();
  const isCredit = tx.receiverUid === viewerUid && tx.senderUid !== viewerUid;
  const amountStr = `${isCredit ? '+' : '-'}${formatINR(tx.amountInPaise)}`;

  doc.setFillColor(16, 42, 67);
  doc.rect(0, 0, 210, 36, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.text('NexaBank', 16, 18);
  doc.setFontSize(10);
  doc.text('Simulated Digital Banking Receipt', 16, 26);

  doc.setTextColor(23, 43, 77);
  doc.setFontSize(14);
  doc.text('Transaction Receipt', 16, 52);

  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(`Reference: ${tx.referenceNumber}`, 16, 60);
  doc.text(`Date: ${formatDateTime(tx.createdAt)}`, 16, 66);

  doc.setDrawColor(226, 232, 240);
  doc.line(16, 72, 194, 72);

  const lines: [string, string][] = [
    ['Status', tx.status],
    ['Amount', amountStr],
    ['Transaction Type', tx.transactionType],
    ['Category', tx.category],
    ['Description', tx.description],
    ['Source Account', tx.sourceAccountNumber || tx.sourceAccountId],
    ['Destination Account', tx.destinationAccountNumber || tx.destinationAccountId],
    ['Counterparty', tx.counterpartyName || 'NexaBank Clearing'],
    ['Transaction ID', tx.transactionId],
  ];

  let y = 84;
  lines.forEach(([label, value]) => {
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text(label, 16, y);
    doc.setTextColor(23, 43, 77);
    doc.text(String(value).slice(0, 68), 75, y);
    y += 10;
  });

  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    'Disclaimer: Simulated transaction record generated by NexaBank sandbox environment.',
    16,
    275
  );
  doc.save(`NexaBank_Receipt_${tx.referenceNumber}.pdf`);
}

export function downloadPDFStatement(params: {
  customerName: string;
  account: BankAccount;
  periodLabel: string;
  openingBalancePaise: number;
  closingBalancePaise: number;
  totalCreditsPaise: number;
  totalDebitsPaise: number;
  transactions: Transaction[];
}): void {
  const doc = new jsPDF();
  const {
    customerName,
    account,
    periodLabel,
    openingBalancePaise,
    closingBalancePaise,
    totalCreditsPaise,
    totalDebitsPaise,
    transactions,
  } = params;

  doc.setFillColor(16, 42, 67);
  doc.rect(0, 0, 210, 34, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text('NexaBank Account Statement', 14, 17);
  doc.setFontSize(10);
  doc.text(`Account ${account.accountNumber} (${account.accountType}) | Period: ${periodLabel}`, 14, 25);

  doc.setTextColor(23, 43, 77);
  doc.setFontSize(10);
  doc.text(`Account Holder: ${customerName}`, 14, 44);
  doc.text(`Generated: ${formatDateTime(new Date())}`, 14, 50);

  doc.text(`Opening Balance: ${formatINR(openingBalancePaise)}`, 14, 62);
  doc.text(`Total Credits: ${formatINR(totalCreditsPaise)}`, 110, 62);
  doc.text(`Closing Balance: ${formatINR(closingBalancePaise)}`, 14, 69);
  doc.text(`Total Debits: ${formatINR(totalDebitsPaise)}`, 110, 69);

  doc.setDrawColor(203, 213, 225);
  doc.line(14, 75, 196, 75);

  let y = 83;
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('Date', 14, y);
  doc.text('Reference', 44, y);
  doc.text('Description', 88, y);
  doc.text('Amount', 165, y);
  y += 6;

  transactions.slice(0, 35).forEach((tx) => {
    if (y > 272) {
      doc.addPage();
      y = 20;
    }
    const isCredit = tx.destinationAccountId === account.accountId && tx.sourceAccountId !== account.accountId;
    doc.setTextColor(23, 43, 77);
    doc.text(formatShortDate(tx.createdAt), 14, y);
    doc.text(tx.referenceNumber.slice(0, 18), 44, y);
    doc.text(tx.description.slice(0, 34), 88, y);
    doc.text(`${isCredit ? '+' : '-'}${formatINR(tx.amountInPaise)}`, 165, y);
    y += 7;
  });

  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text('Simulated statement generated from NexaBank Firestore records.', 14, 286);
  doc.save(`NexaBank_Statement_${account.accountNumber}.pdf`);
}
