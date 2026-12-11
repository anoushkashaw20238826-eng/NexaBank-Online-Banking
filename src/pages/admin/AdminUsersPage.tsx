import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { adminFetchOverviewData, adminUpdateUserStatus } from '../../services/bankingService';
import type { UserAccountStatus, UserProfile } from '../../types/banking';
import { formatShortDate } from '../../utils/formatters';

export function AdminUsersPage() {
  const { firebaseUser } = useAuth();
  const { showToast } = useToast();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetchOverviewData();
      setUsers(res.users);
    } catch (err) {
      showToast('Failed to load users', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
    );
  }, [users, search]);

  const handleStatusChange = async (user: UserProfile, nextStatus: UserAccountStatus) => {
    if (!firebaseUser) return;
    try {
      await adminUpdateUserStatus(user.uid, nextStatus, firebaseUser.uid, firebaseUser.email || '');
      showToast('User status updated', 'success', `${user.fullName} is now ${nextStatus}.`);
      await loadUsers();
    } catch (err) {
      showToast('Status update failed', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <AppShell title="User Management" breadcrumb="NexaBank Admin · Customers">
      <div className="space-y-6">
        <div className="relative max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by customer name, email, or UID..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3.5 py-2 text-sm"
          />
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          {loading ? (
            <div className="p-8 h-48 animate-pulse" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 bg-slate-50 dark:bg-slate-950/60">
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Joined</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filtered.map((u) => (
                    <tr key={u.uid} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-semibold text-[#172B4D] dark:text-white">
                        {u.fullName}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">{u.email}</td>
                      <td className="py-3 px-4 text-xs">{u.role}</td>
                      <td className="py-3 px-4 text-xs font-semibold">
                        <span
                          className={
                            u.accountStatus === 'active'
                              ? 'text-[#16A34A]'
                              : u.accountStatus === 'suspended'
                              ? 'text-[#DC2626]'
                              : 'text-[#F59E0B]'
                          }
                        >
                          {u.accountStatus}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500">{formatShortDate(u.createdAt)}</td>
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedUser(u)}
                          className="text-xs font-semibold text-[#2563EB] hover:underline"
                        >
                          View Profile
                        </button>
                        {u.role !== 'admin' && (
                          <button
                            type="button"
                            onClick={() =>
                              handleStatusChange(u, u.accountStatus === 'active' ? 'suspended' : 'active')
                            }
                            className={`text-xs font-semibold hover:underline ${
                              u.accountStatus === 'active' ? 'text-[#DC2626]' : 'text-[#16A34A]'
                            }`}
                          >
                            {u.accountStatus === 'active' ? 'Suspend' : 'Activate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-[#102A43] dark:text-white">
              {selectedUser.fullName}
            </h3>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-500">UID</dt>
                <dd className="font-mono">{selectedUser.uid}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Email</dt>
                <dd>{selectedUser.email}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Phone</dt>
                <dd>{selectedUser.phone || 'Not provided'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Address</dt>
                <dd className="text-right max-w-[220px]">{selectedUser.address || 'Not provided'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Status</dt>
                <dd className="font-semibold">{selectedUser.accountStatus}</dd>
              </div>
            </dl>
            <button
              type="button"
              onClick={() => setSelectedUser(null)}
              className="w-full rounded-lg bg-[#102A43] dark:bg-[#2563EB] py-2 text-xs font-semibold text-white"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </AppShell>
  );
}
