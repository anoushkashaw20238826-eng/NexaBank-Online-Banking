import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Database, AlertTriangle, CheckCircle2, Users, Wallet, Activity } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AppShell } from '../../components/AppShell';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { adminFetchOverviewData, seedDemoEnvironment } from '../../services/bankingService';
import type { AuditLog, BankAccount, Complaint, LoginEvent, Transaction, UserProfile } from '../../types/banking';
import { formatCompactINR, formatINR } from '../../utils/formatters';

export function AdminDashboardPage() {
  const { profile } = useAuth();
  const { showToast } = useToast();

  const [data, setData] = useState<{
    users: UserProfile[];
    accounts: BankAccount[];
    transactions: Transaction[];
    complaints: Complaint[];
    auditLogs: AuditLog[];
    loginEvents: LoginEvent[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetchOverviewData();
      setData(res);
    } catch (err) {
      showToast('Failed to load admin metrics', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const metrics = useMemo(() => {
    if (!data) return null;
    const totalVolume = data.transactions
      .filter((t) => t.status === 'Successful')
      .reduce((sum, t) => sum + t.amountInPaise, 0);
    const successfulCount = data.transactions.filter((t) => t.status === 'Successful').length;
    const failedCount = data.transactions.filter((t) => t.status === 'Failed').length;
    const pendingCount = data.transactions.filter((t) => t.status === 'Pending').length;
    const suspiciousCount = data.transactions.filter((t) => t.flaggedSuspicious).length;
    const activeAccounts = data.accounts.filter((a) => a.status === 'Active').length;

    const byType = new Map<string, number>();
    data.transactions.forEach((t) => {
      byType.set(t.transactionType, (byType.get(t.transactionType) || 0) + Math.round(t.amountInPaise / 100));
    });

    return {
      totalUsers: data.users.length,
      activeAccounts,
      totalAccounts: data.accounts.length,
      totalVolume,
      successfulCount,
      failedCount,
      pendingCount,
      suspiciousCount,
      chartData: Array.from(byType.entries()).map(([type, volumeINR]) => ({ type, volumeINR })),
    };
  }, [data]);

  const handleSeedDemo = async () => {
    if (!profile) return;
    setSeeding(true);
    try {
      const res = await seedDemoEnvironment(profile);
      if (res.seeded) {
        showToast('Demo environment seeded', 'success', '3 customers, 4 accounts, 22 transactions, and complaints added.');
        await loadOverview();
      } else {
        showToast('Demo dataset already seeded', 'info');
      }
    } catch (err) {
      showToast('Demo seeding failed', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setSeeding(false);
    }
  };

  return (
    <AppShell title="Administrator Overview" breadcrumb="NexaBank · Admin Console">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#102A43] dark:text-white">
              System Governance &amp; Monitoring
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Platform-wide simulated banking telemetry, compliance flags, and immutable audit trail.
            </p>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeedDemo}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white whitespace-nowrap self-start disabled:opacity-60"
          >
            <Database className="h-4 w-4" />
            {seeding ? 'Seeding Demo Data...' : 'Seed Demo Dataset'}
          </button>
        </div>

        {loading || !metrics ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-28 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
            ))}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Registered Users</span>
                  <Users className="h-4 w-4 text-[#2563EB]" />
                </div>
                <div className="mt-2 font-mono text-2xl font-bold tabular-nums">{metrics.totalUsers}</div>
                <Link to="/admin/users" className="mt-2 inline-block text-xs text-[#2563EB] hover:underline">
                  Manage users
                </Link>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Active Bank Accounts</span>
                  <Wallet className="h-4 w-4 text-[#06B6D4]" />
                </div>
                <div className="mt-2 font-mono text-2xl font-bold tabular-nums">
                  {metrics.activeAccounts} <span className="text-sm font-normal text-slate-400">/ {metrics.totalAccounts}</span>
                </div>
                <Link to="/admin/accounts" className="mt-2 inline-block text-xs text-[#2563EB] hover:underline">
                  Inspect accounts
                </Link>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Successful Volume</span>
                  <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
                </div>
                <div className="mt-2 font-mono text-2xl font-bold text-[#16A34A] tabular-nums">
                  {formatCompactINR(metrics.totalVolume)}
                </div>
                <div className="mt-2 text-xs text-slate-500">
                  {metrics.successfulCount} successful · {metrics.pendingCount} pending · {metrics.failedCount} failed
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Suspicious Alerts</span>
                  <AlertTriangle className="h-4 w-4 text-[#DC2626]" />
                </div>
                <div className="mt-2 font-mono text-2xl font-bold text-[#DC2626] tabular-nums">
                  {metrics.suspiciousCount}
                </div>
                <Link to="/admin/transactions" className="mt-2 inline-block text-xs text-[#2563EB] hover:underline">
                  Review flagged transactions
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
                <h3 className="font-display text-base font-bold text-[#102A43] dark:text-white mb-4">
                  Transaction Volume by Type (INR)
                </h3>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={metrics.chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis dataKey="type" tick={{ fontSize: 11 }} stroke="#94A3B8" />
                      <YAxis tick={{ fontSize: 11 }} stroke="#94A3B8" />
                      <Tooltip formatter={(val: unknown) => `₹${Number(val).toLocaleString('en-IN')}`} />
                      <Bar dataKey="volumeINR" name="Volume (₹)" fill="#102A43" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-bold text-[#102A43] dark:text-white flex items-center gap-2">
                    <Activity className="h-4 w-4 text-[#2563EB]" />
                    Recent Audit Events
                  </h3>
                  <Link to="/admin/audit-logs" className="text-xs font-semibold text-[#2563EB] hover:underline">
                    Full Log
                  </Link>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(data?.auditLogs || []).slice(0, 6).map((log) => (
                    <div key={log.logId} className="py-2.5 text-xs">
                      <div className="font-semibold text-[#172B4D] dark:text-slate-200">
                        {log.action}
                      </div>
                      <div className="text-slate-500 truncate">
                        {log.actorEmail} · {log.resourceType}/{log.resourceId}
                      </div>
                    </div>
                  ))}
                  {(data?.auditLogs || []).length === 0 && (
                    <p className="text-xs text-slate-500 py-4">No audit entries recorded yet.</p>
                  )}
                </div>
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500">
                  Total transaction ledger volume: <span className="font-mono font-semibold">{formatINR(metrics.totalVolume)}</span>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
