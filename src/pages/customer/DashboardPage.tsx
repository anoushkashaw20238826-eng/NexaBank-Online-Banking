import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Bell,
  CreditCard,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Plus,
  ReceiptText,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppShell } from '../../components/AppShell';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  depositTestFunds,
  fetchNotifications,
  fetchUserAccounts,
  fetchUserTransactions,
  populateSampleCustomerActivity,
} from '../../services/bankingService';
import type { BankAccount, BankNotification, Transaction } from '../../types/banking';
import {
  formatCompactINR,
  formatDateTime,
  formatINR,
  maskAccountNumber,
  toDate,
} from '../../utils/formatters';

const CATEGORY_COLORS = ['#2563EB', '#06B6D4', '#102A43', '#16A34A', '#F59E0B', '#64748B'];

export function DashboardPage() {
  const { firebaseUser, profile } = useAuth();
  const { showToast } = useToast();

  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [notifications, setNotifications] = useState<BankNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [hideBalances, setHideBalances] = useState(false);
  const [seedingSample, setSeedingSample] = useState(false);

  const loadDashboard = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const [accs, txs, notifs] = await Promise.all([
        fetchUserAccounts(firebaseUser.uid),
        fetchUserTransactions(firebaseUser.uid),
        fetchNotifications(firebaseUser.uid),
      ]);
      setAccounts(accs);
      setTransactions(txs);
      setNotifications(notifs);
    } catch (err) {
      showToast('Could not load dashboard', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [firebaseUser, showToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const metrics = useMemo(() => {
    const totalBalance = accounts.reduce((sum, a) => sum + a.balanceInPaise, 0);
    const totalSavings = accounts
      .filter((a) => a.accountType === 'Savings' || a.accountType === 'Fixed Deposit')
      .reduce((sum, a) => sum + a.balanceInPaise, 0);
    const currentBalance = accounts
      .filter((a) => a.accountType === 'Current' || a.accountType === 'Salary')
      .reduce((sum, a) => sum + a.balanceInPaise, 0);

    const now = new Date();
    const thisMonthTxs = transactions.filter((tx) => {
      const d = toDate(tx.createdAt);
      return (
        d.getMonth() === now.getMonth() &&
        d.getFullYear() === now.getFullYear() &&
        tx.status === 'Successful'
      );
    });

    let monthlyIncome = 0;
    let monthlyExpenses = 0;
    const spendByCat = new Map<string, number>();

    thisMonthTxs.forEach((tx) => {
      const isCredit =
        tx.transactionType === 'Deposit' ||
        tx.transactionType === 'Refund' ||
        (tx.receiverUid === firebaseUser?.uid && tx.senderUid !== firebaseUser?.uid);
      if (isCredit) {
        monthlyIncome += tx.amountInPaise;
      } else if (tx.transactionType !== 'Own Transfer') {
        monthlyExpenses += tx.amountInPaise;
        spendByCat.set(tx.category, (spendByCat.get(tx.category) || 0) + tx.amountInPaise);
      }
    });

    return {
      totalBalance,
      totalSavings,
      currentBalance,
      monthlyIncome,
      monthlyExpenses,
      spendBreakdown: Array.from(spendByCat.entries()).map(([name, paise]) => ({
        name,
        value: Math.round(paise / 100),
      })),
    };
  }, [accounts, transactions, firebaseUser?.uid]);

  const incomeVsExpenseChart = useMemo(() => {
    const months: { month: string; income: number; expense: number }[] = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = d.toLocaleDateString('en-IN', { month: 'short' });
      let inc = 0;
      let exp = 0;
      transactions.forEach((tx) => {
        if (tx.status !== 'Successful') return;
        const td = toDate(tx.createdAt);
        if (td.getMonth() === d.getMonth() && td.getFullYear() === d.getFullYear()) {
          const isCredit =
            tx.transactionType === 'Deposit' ||
            tx.transactionType === 'Refund' ||
            (tx.receiverUid === firebaseUser?.uid && tx.senderUid !== firebaseUser?.uid);
          if (isCredit) inc += tx.amountInPaise / 100;
          else if (tx.transactionType !== 'Own Transfer') exp += tx.amountInPaise / 100;
        }
      });
      months.push({ month: label, income: Math.round(inc), expense: Math.round(exp) });
    }
    return months;
  }, [transactions, firebaseUser?.uid]);

  const handleLoadSample = async () => {
    if (!firebaseUser || accounts.length === 0) return;
    setSeedingSample(true);
    try {
      const activeAcc = accounts.find((a) => a.status === 'Active') || accounts[0];
      if (activeAcc.balanceInPaise < 800000) {
        await depositTestFunds(activeAcc.accountId, 2500000, 'Simulated Salary Credit');
      }
      await populateSampleCustomerActivity(firebaseUser.uid, activeAcc);
      showToast('Sample banking activity loaded', 'success');
      await loadDashboard();
    } catch (err) {
      showToast('Could not load sample activity', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setSeedingSample(false);
    }
  };

  if (loading) {
    return (
      <AppShell title="Dashboard" breadcrumb="Overview">
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-28 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
              />
            ))}
          </div>
          <div className="h-72 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell title="Financial Overview" breadcrumb="NexaBank · Customer Dashboard">
      <div className="space-y-6">
        {/* Welcome Bar & Balance Visibility Toggle */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#102A43] dark:text-white">
              Welcome back, {profile?.fullName?.split(' ')[0] || 'Customer'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {accounts.length} active simulated {accounts.length === 1 ? 'account' : 'accounts'} · Default currency INR (₹)
            </p>
          </div>
          <div className="flex items-center gap-3">
            {transactions.length < 2 && accounts.length > 0 && (
              <button
                type="button"
                disabled={seedingSample}
                onClick={handleLoadSample}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-[#172B4D] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                {seedingSample ? 'Adding Sample Data...' : 'Populate Sample Activity'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setHideBalances((h) => !h)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-[#172B4D] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              {hideBalances ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              {hideBalances ? 'Show Balances' : 'Hide Balances'}
            </button>
          </div>
        </div>

        {/* 4 Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl bg-[#102A43] dark:bg-slate-900 border border-[#102A43] dark:border-slate-800 p-5 text-white">
            <div className="text-xs font-medium text-slate-300">Total Available Balance</div>
            <div className="mt-2 font-mono text-2xl font-bold tabular-nums">
              {formatINR(metrics.totalBalance, hideBalances)}
            </div>
            <div className="mt-2 text-xs text-slate-300">
              Across {accounts.length} simulated {accounts.length === 1 ? 'account' : 'accounts'}
            </div>
          </div>

          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Savings &amp; Deposits
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-[#172B4D] dark:text-white tabular-nums">
              {formatINR(metrics.totalSavings, hideBalances)}
            </div>
            <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Current &amp; Salary: {formatCompactINR(metrics.currentBalance, hideBalances)}
            </div>
          </div>

          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Monthly Income
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-[#16A34A] tabular-nums">
              {formatINR(metrics.monthlyIncome, hideBalances)}
            </div>
            <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Deposits &amp; incoming credits
            </div>
          </div>

          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Monthly Expenses
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-[#DC2626] tabular-nums">
              {formatINR(metrics.monthlyExpenses, hideBalances)}
            </div>
            <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Transfers, bills &amp; card spends
            </div>
          </div>
        </div>

        {/* Quick Actions Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Transfer Money', to: '/transfer', icon: ArrowLeftRight },
            { label: 'Add Beneficiary', to: '/beneficiaries', icon: Users },
            { label: 'Pay Bills', to: '/bill-payments', icon: FileText },
            { label: 'View Statements', to: '/statements', icon: FileSpreadsheet },
            { label: 'Manage Cards', to: '/cards', icon: CreditCard },
            { label: 'Transactions', to: '/transactions', icon: ReceiptText },
          ].map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.to}
                to={action.to}
                className="flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 text-xs font-semibold text-[#172B4D] dark:text-slate-200 hover:border-[#2563EB] hover:text-[#2563EB] transition-colors whitespace-nowrap"
              >
                <Icon className="h-4 w-4 text-[#2563EB] shrink-0" />
                <span className="truncate">{action.label}</span>
              </Link>
            );
          })}
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display text-base font-bold text-[#172B4D] dark:text-white">
                  Income vs. Expenses
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  6-month simulated cashflow in INR
                </p>
              </div>
              <Link to="/statements" className="text-xs font-semibold text-[#2563EB] hover:underline">
                Download Statement
              </Link>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={incomeVsExpenseChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="#94A3B8" />
                  <YAxis tick={{ fontSize: 12 }} stroke="#94A3B8" />
                  <Tooltip
                    formatter={(value: unknown) => `₹${Number(value).toLocaleString('en-IN')}`}
                  />
                  <Bar dataKey="income" name="Income (₹)" fill="#16A34A" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expense" name="Expenses (₹)" fill="#2563EB" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display text-base font-bold text-[#172B4D] dark:text-white">
                  Monthly Spending Breakdown
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Categorized outflows this month
                </p>
              </div>
              <Link to="/ai-assistant" className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline">
                <Sparkles className="h-3.5 w-3.5" />
                Ask Nexa AI
              </Link>
            </div>
            {metrics.spendBreakdown.length === 0 ? (
              <div className="h-64 flex flex-col items-center justify-center text-center px-4">
                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                  No expenses recorded this month yet.
                </p>
                <Link
                  to="/bill-payments"
                  className="mt-3 text-xs font-semibold text-[#2563EB] hover:underline"
                >
                  Pay a simulated bill or transfer funds
                </Link>
              </div>
            ) : (
              <div className="h-64 flex flex-col sm:flex-row items-center gap-4">
                <div className="w-full sm:w-1/2 h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={metrics.spendBreakdown}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={45}
                        outerRadius={72}
                        paddingAngle={2}
                      >
                        {metrics.spendBreakdown.map((_, idx) => (
                          <Cell key={idx} fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value: unknown) => `₹${Number(value).toLocaleString('en-IN')}`}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="w-full sm:w-1/2 space-y-2">
                  {metrics.spendBreakdown.map((item, idx) => (
                    <div key={item.name} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300 truncate">
                        <span
                          className="h-2.5 w-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: CATEGORY_COLORS[idx % CATEGORY_COLORS.length] }}
                        />
                        {item.name}
                      </span>
                      <span className="font-mono font-semibold text-[#172B4D] dark:text-white tabular-nums">
                        {hideBalances ? '₹ ••••' : `₹${item.value.toLocaleString('en-IN')}`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom 3-Part Grid: Recent Transactions, Accounts, Notifications & AI */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Recent Transactions */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-base font-bold text-[#172B4D] dark:text-white">
                Recent Transactions
              </h3>
              <Link to="/transactions" className="text-xs font-semibold text-[#2563EB] hover:underline">
                View All
              </Link>
            </div>

            {transactions.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  No transactions yet. Start by transferring money or paying a bill.
                </p>
                <Link
                  to="/transfer"
                  className="mt-3 inline-flex items-center rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white"
                >
                  Make First Transfer
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {transactions.slice(0, 6).map((tx) => {
                  const isCredit =
                    tx.transactionType === 'Deposit' ||
                    tx.transactionType === 'Refund' ||
                    (tx.receiverUid === firebaseUser?.uid && tx.senderUid !== firebaseUser?.uid);
                  return (
                    <Link
                      key={tx.transactionId}
                      to={`/transactions/${tx.transactionId}`}
                      className="py-3 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 px-2 -mx-2 rounded-lg transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${
                            isCredit
                              ? 'bg-green-50 dark:bg-green-950/40 text-[#16A34A]'
                              : 'bg-slate-100 dark:bg-slate-800 text-[#102A43] dark:text-slate-200'
                          }`}
                        >
                          {isCredit ? (
                            <ArrowDownLeft className="h-4 w-4" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#172B4D] dark:text-white truncate">
                            {tx.description}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {tx.category} · {formatDateTime(tx.createdAt)} · {tx.status}
                          </div>
                        </div>
                      </div>
                      <div
                        className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${
                          isCredit ? 'text-[#16A34A]' : 'text-[#172B4D] dark:text-slate-200'
                        }`}
                      >
                        {hideBalances
                          ? '₹ ••••'
                          : `${isCredit ? '+' : '-'}${formatINR(tx.amountInPaise)}`}
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* Accounts & Notifications */}
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display text-base font-bold text-[#172B4D] dark:text-white">
                  My Accounts
                </h3>
                <Link to="/accounts" className="text-xs font-semibold text-[#2563EB] hover:underline">
                  Manage
                </Link>
              </div>
              <div className="space-y-3">
                {accounts.map((acc) => (
                  <Link
                    key={acc.accountId}
                    to={`/accounts/${acc.accountId}`}
                    className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 hover:border-[#2563EB] transition-colors"
                  >
                    <div>
                      <div className="text-sm font-semibold text-[#172B4D] dark:text-white">
                        {acc.accountType} Account
                      </div>
                      <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                        {maskAccountNumber(acc.accountNumber)} · {acc.status}
                      </div>
                    </div>
                    <div className="font-mono text-sm font-bold text-[#102A43] dark:text-white tabular-nums">
                      {formatINR(acc.balanceInPaise, hideBalances)}
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-display text-base font-bold text-[#172B4D] dark:text-white flex items-center gap-2">
                  <Bell className="h-4 w-4 text-[#2563EB]" />
                  Recent Alerts
                </h3>
                <Link to="/notifications" className="text-xs font-semibold text-[#2563EB] hover:underline">
                  All Alerts
                </Link>
              </div>
              {notifications.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">No recent notifications.</p>
              ) : (
                <div className="space-y-3">
                  {notifications.slice(0, 3).map((n) => (
                    <div key={n.notificationId} className="text-xs border-b last:border-b-0 border-slate-100 dark:border-slate-800 pb-2.5 last:pb-0">
                      <div className="font-semibold text-[#172B4D] dark:text-slate-200">
                        {n.title}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                        {n.message}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
