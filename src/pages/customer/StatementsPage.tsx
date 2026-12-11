import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { fetchUserAccounts, fetchUserTransactions } from '../../services/bankingService';
import type { BankAccount, Transaction } from '../../types/banking';
import {
  downloadCSV,
  downloadPDFStatement,
  formatDateTime,
  formatINR,
  toDate,
} from '../../utils/formatters';

export function StatementsPage() {
  const { firebaseUser, profile } = useAuth();
  const { showToast } = useToast();

  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [periodDays, setPeriodDays] = useState<number>(30);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const [accs, txs] = await Promise.all([
        fetchUserAccounts(firebaseUser.uid),
        fetchUserTransactions(firebaseUser.uid),
      ]);
      setAccounts(accs);
      setTransactions(txs);
      if (accs.length > 0 && !selectedAccountId) {
        setSelectedAccountId(accs[0].accountId);
      }
    } catch (err) {
      showToast('Failed to load statement data', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [firebaseUser, showToast, selectedAccountId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedAccount = accounts.find((a) => a.accountId === selectedAccountId);

  const statement = useMemo(() => {
    if (!selectedAccount) {
      return {
        filtered: [] as Transaction[],
        credits: 0,
        debits: 0,
        opening: 0,
        closing: 0,
      };
    }

    const cutoff = new Date(Date.now() - periodDays * 24 * 60 * 60 * 1000);
    const filtered = transactions.filter((tx) => {
      const involvesAccount =
        tx.sourceAccountId === selectedAccount.accountId ||
        tx.destinationAccountId === selectedAccount.accountId;
      if (!involvesAccount || tx.status !== 'Successful') return false;
      return toDate(tx.createdAt) >= cutoff;
    });

    let credits = 0;
    let debits = 0;
    filtered.forEach((tx) => {
      const isCredit =
        tx.transactionType === 'Deposit' ||
        tx.transactionType === 'Refund' ||
        (tx.destinationAccountId === selectedAccount.accountId &&
          tx.sourceAccountId !== selectedAccount.accountId);
      if (isCredit) credits += tx.amountInPaise;
      else debits += tx.amountInPaise;
    });

    const closing = selectedAccount.balanceInPaise;
    const opening = Math.max(0, closing - credits + debits);

    return { filtered, credits, debits, opening, closing };
  }, [selectedAccount, transactions, periodDays]);

  const handleDownloadPDF = () => {
    if (!selectedAccount) return;
    downloadPDFStatement({
      customerName: profile?.fullName || firebaseUser?.email || 'NexaBank Customer',
      account: selectedAccount,
      periodLabel: `Last ${periodDays} Days`,
      openingBalancePaise: statement.opening,
      closingBalancePaise: statement.closing,
      totalCreditsPaise: statement.credits,
      totalDebitsPaise: statement.debits,
      transactions: statement.filtered,
    });
    showToast('PDF statement downloaded', 'success');
  };

  const handleExportCSV = () => {
    if (!selectedAccount) return;
    downloadCSV(
      `NexaBank_Statement_${selectedAccount.accountNumber}.csv`,
      ['Date', 'Reference', 'Description', 'Type', 'Amount (INR)'],
      statement.filtered.map((tx) => [
        formatDateTime(tx.createdAt),
        tx.referenceNumber,
        tx.description,
        tx.transactionType,
        (tx.amountInPaise / 100).toFixed(2),
      ])
    );
    showToast('CSV statement exported', 'success');
  };

  return (
    <AppShell title="Bank Statements" breadcrumb="NexaBank · Statements">
      <div className="space-y-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Select Account
              </label>
              <select
                value={selectedAccountId}
                onChange={(e) => setSelectedAccountId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
              >
                {accounts.map((acc) => (
                  <option key={acc.accountId} value={acc.accountId}>
                    {acc.accountType} ({acc.accountNumber})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Statement Period
              </label>
              <select
                value={periodDays}
                onChange={(e) => setPeriodDays(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
              >
                <option value={7}>Last 7 Days</option>
                <option value={30}>Last 30 Days</option>
                <option value={90}>Last 90 Days</option>
                <option value={365}>Last 12 Months</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportCSV}
              disabled={!selectedAccount}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={handleDownloadPDF}
              disabled={!selectedAccount}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white"
            >
              <Download className="h-4 w-4" />
              Download PDF
            </button>
          </div>
        </div>

        {/* Summary Figures */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Opening Balance', val: formatINR(statement.opening), color: 'text-[#172B4D] dark:text-white' },
            { label: 'Total Credits', val: formatINR(statement.credits), color: 'text-[#16A34A]' },
            { label: 'Total Debits', val: formatINR(statement.debits), color: 'text-[#DC2626]' },
            { label: 'Closing Balance', val: formatINR(statement.closing), color: 'text-[#102A43] dark:text-white' },
          ].map((box) => (
            <div
              key={box.label}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
            >
              <div className="text-xs text-slate-500">{box.label}</div>
              <div className={`mt-1.5 font-mono text-lg font-bold tabular-nums ${box.color}`}>
                {box.val}
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          {loading ? (
            <div className="p-8 h-40 animate-pulse" />
          ) : statement.filtered.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No transactions found for the selected account and period.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 bg-slate-50 dark:bg-slate-950/60">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Reference</th>
                    <th className="py-3 px-4">Description</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {statement.filtered.map((tx) => {
                    const isCredit =
                      tx.transactionType === 'Deposit' ||
                      tx.transactionType === 'Refund' ||
                      (selectedAccount &&
                        tx.destinationAccountId === selectedAccount.accountId &&
                        tx.sourceAccountId !== selectedAccount.accountId);
                    return (
                      <tr key={tx.transactionId}>
                        <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                          {formatDateTime(tx.createdAt)}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs">{tx.referenceNumber}</td>
                        <td className="py-3 px-4 font-medium">{tx.description}</td>
                        <td className="py-3 px-4 text-xs text-slate-500">{tx.transactionType}</td>
                        <td
                          className={`py-3 px-4 text-right font-mono font-semibold tabular-nums ${
                            isCredit ? 'text-[#16A34A]' : 'text-[#172B4D] dark:text-slate-200'
                          }`}
                        >
                          {isCredit ? '+' : '-'}
                          {formatINR(tx.amountInPaise)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
