import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownUp, Download, Eye, Search } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { fetchUserTransactions } from '../../services/bankingService';
import type { Transaction, TransactionCategory, TransactionStatus } from '../../types/banking';
import {
  downloadCSV,
  downloadTransactionReceiptPDF,
  formatDateTime,
  formatINR,
  toDate,
} from '../../utils/formatters';

const CATEGORIES: ('All' | TransactionCategory)[] = [
  'All',
  'Money Sent',
  'Money Received',
  'Bill Payments',
  'Deposits',
  'Withdrawals',
  'Card Payments',
  'Refunds',
];

const STATUSES: ('All' | TransactionStatus)[] = [
  'All',
  'Successful',
  'Pending',
  'Failed',
  'Reversed',
];

const PAGE_SIZE = 10;

export function TransactionsPage() {
  const { firebaseUser } = useAuth();
  const { showToast } = useToast();

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | TransactionCategory>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | TransactionStatus>('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState<'date_desc' | 'amount_desc' | 'amount_asc'>('date_desc');
  const [page, setPage] = useState(1);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);

  const loadTxs = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const list = await fetchUserTransactions(firebaseUser.uid);
      setTransactions(list);
    } catch (err) {
      showToast('Failed to load transactions', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [firebaseUser, showToast]);

  useEffect(() => {
    loadTxs();
  }, [loadTxs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = transactions.filter((tx) => {
      if (categoryFilter !== 'All' && tx.category !== categoryFilter) return false;
      if (statusFilter !== 'All' && tx.status !== statusFilter) return false;
      if (q) {
        const hay = `${tx.description} ${tx.referenceNumber} ${tx.counterpartyName || ''} ${tx.transactionType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      const d = toDate(tx.createdAt);
      if (dateFrom && d < new Date(dateFrom)) return false;
      if (dateTo) {
        const end = new Date(dateTo);
        end.setHours(23, 59, 59, 999);
        if (d > end) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'amount_desc') return b.amountInPaise - a.amountInPaise;
      if (sortBy === 'amount_asc') return a.amountInPaise - b.amountInPaise;
      return toDate(b.createdAt).getTime() - toDate(a.createdAt).getTime();
    });
  }, [transactions, search, categoryFilter, statusFilter, dateFrom, dateTo, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleExportCSV = () => {
    downloadCSV(
      `NexaBank_Transactions_${new Date().toISOString().slice(0, 10)}.csv`,
      ['Date', 'Reference', 'Description', 'Category', 'Type', 'Status', 'Amount (INR)'],
      filtered.map((tx) => [
        formatDateTime(tx.createdAt),
        tx.referenceNumber,
        tx.description,
        tx.category,
        tx.transactionType,
        tx.status,
        (tx.amountInPaise / 100).toFixed(2),
      ])
    );
    showToast('CSV exported', 'success');
  };

  return (
    <AppShell title="Transaction History" breadcrumb="NexaBank · Ledger">
      <div className="space-y-6">
        {/* Filters Toolbar */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="relative md:col-span-2">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by description, reference, or counterparty..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 pl-9 pr-3.5 py-2 text-sm"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value as 'All' | TransactionCategory);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  Category: {c}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'All' | TransactionStatus);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  Status: {s}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="flex items-center gap-1.5 text-slate-500">
                From
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => {
                    setDateFrom(e.target.value);
                    setPage(1);
                  }}
                  className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs text-[#172B4D] dark:text-slate-200"
                />
              </label>
              <label className="flex items-center gap-1.5 text-slate-500">
                To
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => {
                    setDateTo(e.target.value);
                    setPage(1);
                  }}
                  className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs text-[#172B4D] dark:text-slate-200"
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  setSortBy((s) =>
                    s === 'date_desc' ? 'amount_desc' : s === 'amount_desc' ? 'amount_asc' : 'date_desc'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <ArrowDownUp className="h-3.5 w-3.5" />
                Sort:{' '}
                {sortBy === 'date_desc'
                  ? 'Newest First'
                  : sortBy === 'amount_desc'
                  ? 'Highest Amount'
                  : 'Lowest Amount'}
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportCSV}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#102A43] dark:bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Ledger Table */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-10 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
              ))}
            </div>
          ) : paginated.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                No matching transactions found.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 bg-slate-50 dark:bg-slate-950/60">
                    <th className="py-3 px-4">Date &amp; Time</th>
                    <th className="py-3 px-4">Description</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Reference</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {paginated.map((tx) => {
                    const isCredit =
                      tx.transactionType === 'Deposit' ||
                      tx.transactionType === 'Refund' ||
                      (tx.receiverUid === firebaseUser?.uid && tx.senderUid !== firebaseUser?.uid);
                    return (
                      <tr key={tx.transactionId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                          {formatDateTime(tx.createdAt)}
                        </td>
                        <td className="py-3 px-4">
                          <Link
                            to={`/transactions/${tx.transactionId}`}
                            className="font-medium text-[#172B4D] dark:text-slate-100 hover:text-[#2563EB]"
                          >
                            {tx.description}
                          </Link>
                          <div className="text-xs text-slate-500">{tx.transactionType}</div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                          {tx.category}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-500">
                          {tx.referenceNumber}
                        </td>
                        <td className="py-3 px-4 text-xs font-medium">
                          <span
                            className={
                              tx.status === 'Successful'
                                ? 'text-[#16A34A]'
                                : tx.status === 'Pending'
                                ? 'text-[#F59E0B]'
                                : 'text-[#DC2626]'
                            }
                          >
                            {tx.status}
                          </span>
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                            isCredit ? 'text-[#16A34A]' : 'text-[#172B4D] dark:text-slate-200'
                          }`}
                        >
                          {isCredit ? '+' : '-'}
                          {formatINR(tx.amountInPaise)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedTx(tx)}
                            aria-label="Inspect transaction"
                            className="p-1.5 rounded text-slate-500 hover:text-[#2563EB]"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadTransactionReceiptPDF(tx, firebaseUser?.uid || '')}
                            aria-label="Download PDF receipt"
                            className="p-1.5 rounded text-slate-500 hover:text-[#2563EB]"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
              <span>
                Page {page} of {totalPages} ({filtered.length} entries)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page === 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page === totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Transaction Details Modal */}
      {selectedTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-[#102A43] dark:text-white">
              Transaction Details
            </h3>
            <div className="space-y-2 text-xs border-y border-slate-100 dark:border-slate-800 py-4">
              <div className="flex justify-between">
                <span className="text-slate-500">Reference</span>
                <span className="font-mono font-semibold">{selectedTx.referenceNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Status</span>
                <span className="font-semibold">{selectedTx.status}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Type / Category</span>
                <span>{selectedTx.transactionType} · {selectedTx.category}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Counterparty</span>
                <span>{selectedTx.counterpartyName || 'NexaBank'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Amount</span>
                <span className="font-mono font-bold text-sm">
                  {formatINR(selectedTx.amountInPaise)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Timestamp</span>
                <span>{formatDateTime(selectedTx.createdAt)}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => downloadTransactionReceiptPDF(selectedTx, firebaseUser?.uid || '')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white"
              >
                <Download className="h-3.5 w-3.5" />
                Download Receipt
              </button>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
