import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Flag, Search } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { adminFetchOverviewData, adminFlagTransaction } from '../../services/bankingService';
import type { Transaction } from '../../types/banking';
import { formatDateTime, formatINR } from '../../utils/formatters';

export function AdminTransactionsPage() {
  const { firebaseUser } = useAuth();
  const { showToast } = useToast();

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadTxs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetchOverviewData();
      setTransactions(res.transactions);
    } catch (err) {
      showToast('Failed to load transactions', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadTxs();
  }, [loadTxs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      if (statusFilter !== 'All' && t.status !== statusFilter) return false;
      if (flaggedOnly && !t.flaggedSuspicious) return false;
      if (q) {
        const hay = `${t.referenceNumber} ${t.description} ${t.counterpartyName || ''} ${t.senderUid}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, search, statusFilter, flaggedOnly]);

  const handleToggleFlag = async (tx: Transaction) => {
    if (!firebaseUser) return;
    try {
      await adminFlagTransaction(
        tx.transactionId,
        !tx.flaggedSuspicious,
        firebaseUser.uid,
        firebaseUser.email || ''
      );
      showToast(
        tx.flaggedSuspicious ? 'Flag cleared' : 'Transaction flagged as suspicious',
        'info'
      );
      await loadTxs();
    } catch (err) {
      showToast('Failed to update flag', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <AppShell title="Transaction Oversight" breadcrumb="NexaBank Admin · Ledger Monitoring">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search reference, description, counterparty, or UID..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3.5 py-2 text-sm"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
          >
            <option value="All">All Statuses</option>
            <option value="Successful">Successful</option>
            <option value="Pending">Pending</option>
            <option value="Failed">Failed</option>
            <option value="Reversed">Reversed</option>
          </select>
          <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={flaggedOnly}
              onChange={(e) => setFlaggedOnly(e.target.checked)}
              className="rounded border-slate-300 text-[#DC2626]"
            />
            Flagged Suspicious Only
          </label>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          {loading ? (
            <div className="p-8 h-48 animate-pulse" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 bg-slate-50 dark:bg-slate-950/60">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Reference</th>
                    <th className="py-3 px-4">Description</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4 text-right">Compliance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filtered.map((tx) => (
                    <tr key={tx.transactionId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                        {formatDateTime(tx.createdAt)}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs">{tx.referenceNumber}</td>
                      <td className="py-3 px-4">
                        <div className="font-medium">{tx.description}</div>
                        <div className="text-xs text-slate-500">{tx.transactionType}</div>
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold">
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
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                        {formatINR(tx.amountInPaise)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleToggleFlag(tx)}
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${
                            tx.flaggedSuspicious
                              ? 'text-[#DC2626]'
                              : 'text-slate-500 hover:text-[#DC2626]'
                          }`}
                        >
                          <Flag className="h-3.5 w-3.5" />
                          {tx.flaggedSuspicious ? 'Flagged' : 'Flag'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
