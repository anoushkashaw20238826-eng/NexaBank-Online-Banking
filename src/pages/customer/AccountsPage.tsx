import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Wallet, ArrowRight } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { createBankAccount, fetchUserAccounts } from '../../services/bankingService';
import type { BankAccount, BankAccountType } from '../../types/banking';
import { formatINR, formatShortDate } from '../../utils/formatters';

const ACCOUNT_TYPES: BankAccountType[] = ['Savings', 'Current', 'Salary', 'Fixed Deposit'];

export function AccountsPage() {
  const { firebaseUser, profile } = useAuth();
  const { showToast } = useToast();

  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [accountType, setAccountType] = useState<BankAccountType>('Savings');
  const [accountLabel, setAccountLabel] = useState('');
  const [creating, setCreating] = useState(false);

  const loadAccounts = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const list = await fetchUserAccounts(firebaseUser.uid);
      setAccounts(list);
    } catch (err) {
      showToast('Failed to load accounts', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [firebaseUser, showToast]);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setCreating(true);
    try {
      await createBankAccount({
        ownerUid: firebaseUser.uid,
        ownerDisplayName: profile?.fullName || firebaseUser.email || 'NexaBank Customer',
        accountType,
        accountLabel: accountLabel.trim() || `${accountType} Account`,
      });
      showToast('Simulated account opened', 'success');
      setShowCreate(false);
      setAccountLabel('');
      await loadAccounts();
    } catch (err) {
      showToast('Could not open account', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setCreating(false);
    }
  };

  return (
    <AppShell title="Bank Accounts" breadcrumb="NexaBank · Accounts">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Manage your simulated Savings, Current, Salary, and Fixed Deposit accounts.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreate((s) => !s)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors whitespace-nowrap self-start"
          >
            <Plus className="h-4 w-4" />
            Open Simulated Account
          </button>
        </div>

        {showCreate && (
          <form
            onSubmit={handleCreate}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
          >
            <div>
              <h3 className="font-display text-base font-bold text-[#102A43] dark:text-white">
                Create Simulated Bank Account
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Sandbox disclosure: Opens a simulated record for testing only (₹10,000 test opening balance for Savings/Current/Salary; ₹0 for Fixed Deposit until funded).
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Account Type
                </label>
                <select
                  value={accountType}
                  onChange={(e) => setAccountType(e.target.value as BankAccountType)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
                >
                  {ACCOUNT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t} Account
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Nickname (Optional)
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={accountLabel}
                  onChange={(e) => setAccountLabel(e.target.value)}
                  placeholder="e.g., Emergency Reserve"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="rounded-lg bg-[#102A43] dark:bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {creating ? 'Opening...' : 'Confirm & Open'}
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2].map((i) => (
              <div key={i} className="h-44 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
            ))}
          </div>
        ) : accounts.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
            <Wallet className="h-10 w-10 text-slate-400 mx-auto" />
            <h3 className="mt-3 font-display text-lg font-bold">No accounts found</h3>
            <p className="mt-1 text-sm text-slate-500">Open a simulated account to get started.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {accounts.map((acc) => (
              <div
                key={acc.accountId}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {acc.accountType} Account · {acc.status}
                      </div>
                      <h3 className="mt-1 font-display text-lg font-bold text-[#102A43] dark:text-white">
                        {acc.accountLabel || `${acc.accountType} Account`}
                      </h3>
                    </div>
                    <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                      {acc.accountNumber}
                    </span>
                  </div>

                  <div className="mt-5 font-mono text-2xl font-bold text-[#172B4D] dark:text-white tabular-nums">
                    {formatINR(acc.balanceInPaise)}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Opened {formatShortDate(acc.createdAt)} · Interest {((acc.interestRateBps || 0) / 100).toFixed(2)}% p.a.
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                  <Link
                    to={`/accounts/${acc.accountId}`}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] hover:underline"
                  >
                    Account Details &amp; Activity <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/statements"
                    className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-[#172B4D] dark:hover:text-white"
                  >
                    Statement
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
