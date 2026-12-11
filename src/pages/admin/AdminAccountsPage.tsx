import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { adminFetchOverviewData, adminUpdateAccountStatus } from '../../services/bankingService';
import type { BankAccount, BankAccountStatus } from '../../types/banking';
import { formatINR, formatShortDate } from '../../utils/formatters';

export function AdminAccountsPage() {
  const { firebaseUser } = useAuth();
  const { showToast } = useToast();

  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetchOverviewData();
      setAccounts(res.accounts);
    } catch (err) {
      showToast('Failed to load accounts', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  const handleStatusChange = async (acc: BankAccount, nextStatus: BankAccountStatus) => {
    if (!firebaseUser) return;
    try {
      await adminUpdateAccountStatus(
        acc.accountId,
        nextStatus,
        firebaseUser.uid,
        firebaseUser.email || ''
      );
      showToast('Account status updated', 'success', `${acc.accountNumber} -> ${nextStatus}`);
      await loadAccounts();
    } catch (err) {
      showToast('Status update failed', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <AppShell title="Account Governance" breadcrumb="NexaBank Admin · Accounts">
      <div className="space-y-4">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          View all simulated bank accounts and update account status with audit logging. Administrators cannot arbitrarily alter account balances.
        </p>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          {loading ? (
            <div className="p-8 h-48 animate-pulse" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 bg-slate-50 dark:bg-slate-950/60">
                    <th className="py-3 px-4">Account Number</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Owner UID</th>
                    <th className="py-3 px-4">Balance</th>
                    <th className="py-3 px-4">Opened</th>
                    <th className="py-3 px-4">Status Control</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {accounts.map((acc) => (
                    <tr key={acc.accountId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-mono text-xs font-semibold">{acc.accountNumber}</td>
                      <td className="py-3 px-4 text-xs">{acc.accountType}</td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-500">{acc.ownerUid}</td>
                      <td className="py-3 px-4 font-mono font-semibold tabular-nums">
                        {formatINR(acc.balanceInPaise)}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500">
                        {formatShortDate(acc.createdAt)}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={acc.status}
                          onChange={(e) =>
                            handleStatusChange(acc, e.target.value as BankAccountStatus)
                          }
                          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1 text-xs font-semibold"
                        >
                          <option value="Active">Active</option>
                          <option value="Frozen">Frozen</option>
                          <option value="Closed">Closed</option>
                        </select>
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
