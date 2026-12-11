import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, PlusCircle, FileSpreadsheet } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  depositTestFunds,
  fetchUserAccounts,
  fetchUserTransactions,
} from '../../services/bankingService';
import type { BankAccount, Transaction } from '../../types/banking';
import { formatDateTime, formatINR, rupeesToPaise } from '../../utils/formatters';

export function AccountDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { firebaseUser } = useAuth();
  const { showToast } = useToast();

  const [account, setAccount] = useState<BankAccount | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [depositAmount, setDepositAmount] = useState('5000');
  const [depositing, setDepositing] = useState(false);

  const loadData = useCallback(async () => {
    if (!firebaseUser || !id) return;
    setLoading(true);
    try {
      const [accs, txs] = await Promise.all([
        fetchUserAccounts(firebaseUser.uid),
        fetchUserTransactions(firebaseUser.uid),
      ]);
      const found = accs.find((a) => a.accountId === id) || null;
      setAccount(found);
      setTransactions(
        txs.filter((t) => t.sourceAccountId === id || t.destinationAccountId === id)
      );
    } catch (err) {
      showToast('Error loading account', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [firebaseUser, id, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSimulatedDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account) return;
    const paise = rupeesToPaise(depositAmount);
    if (paise <= 0 || paise > 5000000) {
      showToast('Invalid deposit amount', 'error', 'Enter between ₹1.00 and ₹50,000.00.');
      return;
    }
    setDepositing(true);
    try {
      await depositTestFunds(account.accountId, paise, 'Sandbox Test Deposit');
      showToast('Simulated funds credited', 'success', formatINR(paise));
      await loadData();
    } catch (err) {
      showToast('Deposit failed', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setDepositing(false);
    }
  };

  return (
    <AppShell
      title={account ? `${account.accountType} Account` : 'Account Details'}
      breadcrumb="NexaBank · Accounts · Detail"
    >
      <div className="space-y-6">
        <Link
          to="/accounts"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-[#2563EB]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Accounts
        </Link>

        {loading ? (
          <div className="h-48 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
        ) : !account ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Account not found or you do not have permission to view it.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {account.accountType} Account · Status: {account.status}
                    </div>
                    <h2 className="mt-1 font-display text-2xl font-bold text-[#102A43] dark:text-white">
                      {account.accountLabel || `${account.accountType} Account`}
                    </h2>
                    <div className="mt-1 font-mono text-sm text-slate-600 dark:text-slate-300">
                      Account No: {account.accountNumber}
                    </div>
                  </div>
                  <Link
                    to="/statements"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    Statement
                  </Link>
                </div>

                <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-3 gap-4">
                  <div>
                    <div className="text-xs text-slate-500">Available Balance</div>
                    <div className="mt-1 font-mono text-xl font-bold text-[#102A43] dark:text-white tabular-nums">
                      {formatINR(account.balanceInPaise)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Interest Rate</div>
                    <div className="mt-1 font-mono text-base font-semibold tabular-nums">
                      {((account.interestRateBps || 0) / 100).toFixed(2)}% p.a.
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Created On</div>
                    <div className="mt-1 text-sm font-medium">
                      {formatDateTime(account.createdAt)}
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
                <h3 className="font-display text-base font-bold text-[#102A43] dark:text-white flex items-center gap-2">
                  <PlusCircle className="h-4 w-4 text-[#2563EB]" />
                  Add Simulated Test Funds
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Credit up to ₹50,000.00 in sandbox funds to test transfers and bill payments.
                </p>
                <form onSubmit={handleSimulatedDeposit} className="mt-4 space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Amount (INR ₹)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="50000"
                      step="0.01"
                      required
                      value={depositAmount}
                      onChange={(e) => setDepositAmount(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={depositing || account.status !== 'Active'}
                    className="w-full rounded-lg bg-[#2563EB] hover:bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {depositing ? 'Crediting...' : 'Credit Simulated Funds'}
                  </button>
                </form>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
              <h3 className="font-display text-base font-bold text-[#172B4D] dark:text-white mb-4">
                Account Ledger Activity
              </h3>
              {transactions.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">
                  No transactions recorded on this account yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                        <th className="py-2.5 pr-4">Date</th>
                        <th className="py-2.5 pr-4">Reference</th>
                        <th className="py-2.5 pr-4">Description</th>
                        <th className="py-2.5 pr-4">Status</th>
                        <th className="py-2.5 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {transactions.map((tx) => {
                        const isCredit =
                          tx.transactionType === 'Deposit' ||
                          tx.transactionType === 'Refund' ||
                          (tx.destinationAccountId === account.accountId &&
                            tx.sourceAccountId !== account.accountId);
                        return (
                          <tr key={tx.transactionId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            <td className="py-3 pr-4 text-xs text-slate-500 whitespace-nowrap">
                              {formatDateTime(tx.createdAt)}
                            </td>
                            <td className="py-3 pr-4 font-mono text-xs">{tx.referenceNumber}</td>
                            <td className="py-3 pr-4">
                              <Link
                                to={`/transactions/${tx.transactionId}`}
                                className="font-medium hover:text-[#2563EB]"
                              >
                                {tx.description}
                              </Link>
                            </td>
                            <td className="py-3 pr-4 text-xs">{tx.status}</td>
                            <td
                              className={`py-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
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
          </>
        )}
      </div>
    </AppShell>
  );
}
