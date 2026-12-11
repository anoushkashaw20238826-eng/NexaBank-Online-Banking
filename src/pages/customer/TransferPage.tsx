import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Download, Search, ShieldCheck } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  executeSimulatedTransfer,
  fetchBeneficiaries,
  fetchUserAccounts,
  lookupAccountByNumber,
} from '../../services/bankingService';
import type { BankAccount, Beneficiary, Transaction } from '../../types/banking';
import {
  downloadTransactionReceiptPDF,
  formatINR,
  generateId,
  rupeesToPaise,
  toDate,
} from '../../utils/formatters';

type TransferMode = 'Own Transfer' | 'Internal Transfer' | 'Beneficiary Transfer';

export function TransferPage() {
  const { firebaseUser } = useAuth();
  const { showToast } = useToast();

  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [loading, setLoading] = useState(true);

  const [mode, setMode] = useState<TransferMode>('Internal Transfer');
  const [sourceAccountId, setSourceAccountId] = useState('');
  const [ownDestAccountId, setOwnDestAccountId] = useState('');
  const [selectedBeneficiaryId, setSelectedBeneficiaryId] = useState('');
  const [destAccountNumber, setDestAccountNumber] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [verifiedRecipient, setVerifiedRecipient] = useState<string | null>(null);
  const [amountRupees, setAmountRupees] = useState('');
  const [description, setDescription] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => generateId('idem'));

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [completedTx, setCompletedTx] = useState<Transaction | null>(null);

  const loadForm = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const [accs, bens] = await Promise.all([
        fetchUserAccounts(firebaseUser.uid),
        fetchBeneficiaries(firebaseUser.uid),
      ]);
      setAccounts(accs);
      setBeneficiaries(bens);
      const activeAccs = accs.filter((a) => a.status === 'Active');
      if (activeAccs.length > 0) setSourceAccountId(activeAccs[0].accountId);
      if (activeAccs.length > 1) setOwnDestAccountId(activeAccs[1].accountId);
      if (bens.length > 0) setSelectedBeneficiaryId(bens[0].beneficiaryId);
    } catch (err) {
      showToast('Failed loading transfer options', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [firebaseUser, showToast]);

  useEffect(() => {
    loadForm();
  }, [loadForm]);

  const sourceAccount = accounts.find((a) => a.accountId === sourceAccountId);
  const amountPaise = rupeesToPaise(amountRupees);

  const handleLookupInternal = async () => {
    setVerifiedRecipient(null);
    const entry = await lookupAccountByNumber(destAccountNumber);
    if (entry) {
      setVerifiedRecipient(`${entry.ownerDisplayName} (${entry.accountType} · ${entry.status})`);
      setRecipientName(entry.ownerDisplayName);
    } else {
      showToast('Account not found in directory', 'info', 'Tip: Try seeded demo account NXB1002003001 or open a second account.');
    }
  };

  const resolveDestination = (): { accNum: string; name: string; coolingOffError?: string } => {
    if (mode === 'Own Transfer') {
      const dest = accounts.find((a) => a.accountId === ownDestAccountId);
      return {
        accNum: dest?.accountNumber || '',
        name: `Self (${dest?.accountType || 'Account'})`,
      };
    }
    if (mode === 'Beneficiary Transfer') {
      const ben = beneficiaries.find((b) => b.beneficiaryId === selectedBeneficiaryId);
      if (ben?.coolingOffUntil) {
        const coolUntil = toDate(ben.coolingOffUntil).getTime();
        if (Date.now() < coolUntil) {
          const secs = Math.ceil((coolUntil - Date.now()) / 1000);
          return {
            accNum: ben.accountNumber,
            name: ben.beneficiaryName,
            coolingOffError: `Security cooling-off active for newly added beneficiary (${secs}s remaining).`,
          };
        }
      }
      return {
        accNum: ben?.accountNumber || '',
        name: ben?.beneficiaryName || '',
      };
    }
    return {
      accNum: destAccountNumber.trim().toUpperCase(),
      name: recipientName.trim(),
    };
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceAccount) {
      showToast('Select a source account', 'error');
      return;
    }
    const dest = resolveDestination();
    if (dest.coolingOffError) {
      showToast('Cooling-off period active', 'error', dest.coolingOffError);
      return;
    }
    if (!dest.accNum || dest.accNum === sourceAccount.accountNumber) {
      showToast('Invalid destination account', 'error', 'Choose a different destination account.');
      return;
    }
    if (!dest.name || dest.name.length < 2) {
      showToast('Recipient name is required', 'error');
      return;
    }
    if (amountPaise <= 0) {
      showToast('Enter a valid amount', 'error', 'Transfer amount must be greater than ₹0.00.');
      return;
    }
    if (amountPaise > sourceAccount.balanceInPaise) {
      showToast('Insufficient balance', 'error', `Available balance is ${formatINR(sourceAccount.balanceInPaise)}.`);
      return;
    }
    if (!/^\d{4}$/.test(pinCode)) {
      showToast('Confirmation PIN required', 'error', 'Enter any 4-digit sandbox confirmation code (e.g., 1234).');
      return;
    }
    setConfirmOpen(true);
  };

  const handleConfirmTransfer = async () => {
    const dest = resolveDestination();
    setSubmitting(true);
    try {
      const tx = await executeSimulatedTransfer({
        sourceAccountId,
        destinationAccountNumber: dest.accNum,
        recipientName: dest.name,
        amountInPaise: amountPaise,
        transferType: mode,
        description: description.trim() || `${mode} to ${dest.name}`,
        idempotencyKey,
      });
      setCompletedTx(tx);
      setConfirmOpen(false);
      setIdempotencyKey(generateId('idem'));
      setAmountRupees('');
      setDescription('');
      setPinCode('');
      showToast('Simulated transfer completed', 'success', `Ref: ${tx.referenceNumber}`);
      await loadForm();
    } catch (err) {
      showToast('Transfer failed', 'error', err instanceof Error ? err.message : undefined);
      setConfirmOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const destPreview = resolveDestination();

  return (
    <AppShell title="Transfer Money" breadcrumb="NexaBank · Simulated Fund Transfer">
      <div className="max-w-3xl space-y-6">
        {completedTx && (
          <div className="rounded-xl border border-green-200 dark:border-green-900/50 bg-white dark:bg-slate-900 p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="h-6 w-6 text-[#16A34A] shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-display text-lg font-bold text-[#102A43] dark:text-white">
                    Simulated Transfer Successful
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    Reference: <span className="font-mono font-semibold">{completedTx.referenceNumber}</span> · Amount:{' '}
                    <span className="font-mono font-semibold">{formatINR(completedTx.amountInPaise)}</span>
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => downloadTransactionReceiptPDF(completedTx, firebaseUser?.uid || '')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Receipt PDF
                </button>
                <button
                  type="button"
                  onClick={() => setCompletedTx(null)}
                  className="rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white"
                >
                  New Transfer
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8">
          {/* Segmented Mode Selector */}
          <div className="flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg mb-6">
            {(['Internal Transfer', 'Own Transfer', 'Beneficiary Transfer'] as TransferMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`flex-1 px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  mode === m
                    ? 'bg-white dark:bg-slate-900 text-[#102A43] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#172B4D]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="h-56 animate-pulse bg-slate-100 dark:bg-slate-800 rounded-lg" />
          ) : (
            <form onSubmit={handleReviewSubmit} className="space-y-5">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Source Account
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

              {mode === 'Own Transfer' && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Destination Own Account
                  </label>
                  {accounts.filter((a) => a.accountId !== sourceAccountId && a.status === 'Active').length === 0 ? (
                    <p className="text-xs text-amber-600 dark:text-amber-400">
                      Open a second simulated account under Accounts to perform Own Account transfers.
                    </p>
                  ) : (
                    <select
                      value={ownDestAccountId}
                      onChange={(e) => setOwnDestAccountId(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
                    >
                      {accounts
                        .filter((a) => a.accountId !== sourceAccountId && a.status === 'Active')
                        .map((acc) => (
                          <option key={acc.accountId} value={acc.accountId}>
                            {acc.accountType} ({acc.accountNumber}) — {formatINR(acc.balanceInPaise)}
                          </option>
                        ))}
                    </select>
                  )}
                </div>
              )}

              {mode === 'Beneficiary Transfer' && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Saved Beneficiary
                  </label>
                  {beneficiaries.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No saved beneficiaries yet. Add one on the Beneficiaries page first.
                    </p>
                  ) : (
                    <select
                      value={selectedBeneficiaryId}
                      onChange={(e) => setSelectedBeneficiaryId(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
                    >
                      {beneficiaries.map((b) => (
                        <option key={b.beneficiaryId} value={b.beneficiaryId}>
                          {b.beneficiaryName} — {b.accountNumber} ({b.bankName})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {mode === 'Internal Transfer' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                      Recipient Account Number (e.g., NXB1002003001)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        required
                        value={destAccountNumber}
                        onChange={(e) => {
                          setDestAccountNumber(e.target.value.toUpperCase());
                          setVerifiedRecipient(null);
                        }}
                        placeholder="NXB1002003001"
                        className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono"
                      />
                      <button
                        type="button"
                        onClick={handleLookupInternal}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                      >
                        <Search className="h-3.5 w-3.5" />
                        Verify
                      </button>
                    </div>
                    {verifiedRecipient && (
                      <p className="mt-1.5 text-xs text-[#16A34A] flex items-center gap-1">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Verified account holder: {verifiedRecipient}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                      Recipient Name
                    </label>
                    <input
                      type="text"
                      required
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      placeholder="Aarav Mehta"
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Amount (INR ₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="500000"
                    step="0.01"
                    required
                    value={amountRupees}
                    onChange={(e) => setAmountRupees(e.target.value)}
                    placeholder="2500.00"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    4-Digit Sandbox Confirmation Code
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    required
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="e.g. 1234"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Transfer Description / Remark
                </label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Monthly rent, invoice settlement, or savings allocation"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-lg bg-[#2563EB] hover:bg-blue-700 px-5 py-3 text-sm font-semibold text-white transition-colors"
              >
                Review &amp; Confirm Transfer
              </button>
            </form>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Confirm Simulated Money Transfer"
        description="Review the transfer details carefully before committing this atomic ledger update."
        confirmLabel="Authorize Transfer"
        loading={submitting}
        onConfirm={handleConfirmTransfer}
        onCancel={() => setConfirmOpen(false)}
      >
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-[#F5F7FB] dark:bg-slate-950 p-4 space-y-2 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-500">From Account</span>
            <span className="font-mono font-semibold">{sourceAccount?.accountNumber}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">To Recipient</span>
            <span className="font-semibold">{destPreview.name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Destination Account</span>
            <span className="font-mono font-semibold">{destPreview.accNum}</span>
          </div>
          <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
            <span className="text-slate-500">Amount</span>
            <span className="font-mono text-sm font-bold text-[#102A43] dark:text-white">
              {formatINR(amountPaise)}
            </span>
          </div>
        </div>
      </ConfirmDialog>
    </AppShell>
  );
}
