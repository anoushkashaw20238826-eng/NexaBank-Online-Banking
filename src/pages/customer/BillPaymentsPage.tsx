import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, FileText } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  executeBillPayment,
  fetchBillPayments,
  fetchUserAccounts,
} from '../../services/bankingService';
import type { BankAccount, BillCategory, BillPayment } from '../../types/banking';
import { formatDateTime, formatINR, generateId, rupeesToPaise } from '../../utils/formatters';

const BILL_CATEGORIES: BillCategory[] = [
  'Electricity',
  'Water',
  'Internet',
  'Mobile Recharge',
  'Gas',
  'Broadband',
  'Insurance',
  'Credit Card Bills',
];

const DEFAULT_BILLERS: Record<BillCategory, string> = {
  Electricity: 'BESCOM / Tata Power',
  Water: 'Municipal Water Board',
  Internet: 'JioFiber Digital',
  'Mobile Recharge': 'Airtel Prepaid/Postpaid',
  Gas: 'Mahanagar Gas Ltd',
  Broadband: 'ACT Fibernet',
  Insurance: 'LIC / HDFC Life',
  'Credit Card Bills': 'Nexa Platinum Card',
};

export function BillPaymentsPage() {
  const { firebaseUser } = useAuth();
  const { showToast } = useToast();

  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [history, setHistory] = useState<BillPayment[]>([]);
  const [loading, setLoading] = useState(true);

  const [category, setCategory] = useState<BillCategory>('Electricity');
  const [billerName, setBillerName] = useState(DEFAULT_BILLERS.Electricity);
  const [consumerReference, setConsumerReference] = useState('');
  const [amountRupees, setAmountRupees] = useState('');
  const [sourceAccountId, setSourceAccountId] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => generateId('billidem'));

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [latestReceipt, setLatestReceipt] = useState<BillPayment | null>(null);

  const loadData = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const [accs, bills] = await Promise.all([
        fetchUserAccounts(firebaseUser.uid),
        fetchBillPayments(firebaseUser.uid),
      ]);
      setAccounts(accs);
      setHistory(bills);
      const active = accs.filter((a) => a.status === 'Active');
      if (active.length > 0 && !sourceAccountId) {
        setSourceAccountId(active[0].accountId);
      }
    } catch (err) {
      showToast('Failed to load bill payments', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [firebaseUser, showToast, sourceAccountId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const amountPaise = rupeesToPaise(amountRupees);

  const handleCategoryChange = (cat: BillCategory) => {
    setCategory(cat);
    setBillerName(DEFAULT_BILLERS[cat]);
  };

  const handleConfirmPay = async () => {
    setSubmitting(true);
    try {
      const payment = await executeBillPayment({
        sourceAccountId,
        category,
        billerName,
        consumerReference,
        amountInPaise: amountPaise,
        idempotencyKey,
      });
      setLatestReceipt(payment);
      setConfirmOpen(false);
      setConsumerReference('');
      setAmountRupees('');
      setIdempotencyKey(generateId('billidem'));
      showToast('Simulated bill paid', 'success', `Receipt: ${payment.receiptNumber}`);
      await loadData();
    } catch (err) {
      showToast('Bill payment failed', 'error', err instanceof Error ? err.message : undefined);
      setConfirmOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell title="Bill Payments" breadcrumb="NexaBank · Simulated Utility Hub">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 space-y-6">
          {latestReceipt && (
            <div className="rounded-xl border border-green-200 dark:border-green-900/50 bg-white dark:bg-slate-900 p-5 flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-[#16A34A] shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <div className="font-bold text-sm text-[#102A43] dark:text-white">
                  Bill Payment Confirmed
                </div>
                <div className="text-slate-600 dark:text-slate-300">
                  Receipt <span className="font-mono font-semibold">{latestReceipt.receiptNumber}</span> ·{' '}
                  {latestReceipt.billerName} · <span className="font-mono">{formatINR(latestReceipt.amountInPaise)}</span>
                </div>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <h2 className="font-display text-lg font-bold text-[#102A43] dark:text-white">
              Pay Simulated Utility or Recharge Bill
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Select a biller category. Simulated payments debit your selected account atomically.
            </p>

            <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2">
              {BILL_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCategoryChange(cat)}
                  className={`rounded-lg px-2.5 py-2 text-xs font-medium border transition-colors ${
                    category === cat
                      ? 'border-[#2563EB] bg-blue-50 dark:bg-blue-950/40 text-[#2563EB] dark:text-[#06B6D4]'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (amountPaise <= 0) {
                  showToast('Enter a valid amount', 'error');
                  return;
                }
                setConfirmOpen(true);
              }}
              className="mt-6 space-y-4"
            >
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Payment Account
                </label>
                <select
                  value={sourceAccountId}
                  onChange={(e) => setSourceAccountId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
                >
                  {accounts
                    .filter((a) => a.status === 'Active')
                    .map((acc) => (
                      <option key={acc.accountId} value={acc.accountId}>
                        {acc.accountType} ({acc.accountNumber}) — {formatINR(acc.balanceInPaise)}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Biller Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={billerName}
                  onChange={(e) => setBillerName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Consumer / Bill Reference No.
                  </label>
                  <input
                    type="text"
                    required
                    minLength={4}
                    value={consumerReference}
                    onChange={(e) => setConsumerReference(e.target.value.toUpperCase())}
                    placeholder="CONS-992011"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Amount (INR ₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="100000"
                    step="0.01"
                    required
                    value={amountRupees}
                    onChange={(e) => setAmountRupees(e.target.value)}
                    placeholder="1450.00"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full rounded-lg bg-[#2563EB] hover:bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors"
              >
                Review &amp; Pay Bill
              </button>
            </form>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <h3 className="font-display text-base font-bold text-[#102A43] dark:text-white mb-4">
            Simulated Bill Payment History
          </h3>
          {loading ? (
            <div className="h-44 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
          ) : history.length === 0 ? (
            <div className="py-12 text-center">
              <FileText className="h-9 w-9 text-slate-400 mx-auto" />
              <p className="mt-2 text-sm text-slate-500">No simulated bill payments yet.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {history.map((item) => (
                <div key={item.paymentId} className="py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-semibold text-[#172B4D] dark:text-white">
                      {item.billerName}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {item.category} · Ref {item.consumerReference} · {formatDateTime(item.createdAt)}
                    </div>
                    <div className="text-xs font-mono text-slate-400 mt-0.5">
                      Receipt: {item.receiptNumber}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-sm font-bold text-[#172B4D] dark:text-white tabular-nums">
                      {formatINR(item.amountInPaise)}
                    </div>
                    <div className="text-xs text-[#16A34A]">{item.status}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Confirm Simulated Bill Payment"
        description={`Pay ${formatINR(amountPaise)} to ${billerName} (${category}) for consumer reference ${consumerReference}?`}
        confirmLabel="Pay Bill"
        loading={submitting}
        onConfirm={handleConfirmPay}
        onCancel={() => setConfirmOpen(false)}
      />
    </AppShell>
  );
}
