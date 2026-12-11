import React, { useCallback, useEffect, useState } from 'react';
import { CreditCard, Lock, Plus, ShieldAlert, Snowflake } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  createSimulatedCard,
  fetchUserAccounts,
  fetchUserCards,
  fetchUserTransactions,
  updateCardControls,
} from '../../services/bankingService';
import type { BankAccount, BankCard, CardNetwork, CardType, Transaction } from '../../types/banking';
import { formatDateTime, formatINR } from '../../utils/formatters';

export function CardsPage() {
  const { firebaseUser, profile } = useAuth();
  const { showToast } = useToast();

  const [cards, setCards] = useState<BankCard[]>([]);
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [cardTxs, setCardTxs] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  const [showIssue, setShowIssue] = useState(false);
  const [cardType, setCardType] = useState<CardType>('Virtual');
  const [network, setNetwork] = useState<CardNetwork>('Visa');
  const [linkedAccountId, setLinkedAccountId] = useState('');
  const [spendingLimitINR, setSpendingLimitINR] = useState(50000);
  const [issuing, setIssuing] = useState(false);

  const [blockTarget, setBlockTarget] = useState<BankCard | null>(null);
  const [limitEdits, setLimitEdits] = useState<Record<string, number>>({});

  const loadData = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const [c, accs, txs] = await Promise.all([
        fetchUserCards(firebaseUser.uid),
        fetchUserAccounts(firebaseUser.uid),
        fetchUserTransactions(firebaseUser.uid),
      ]);
      setCards(c);
      setAccounts(accs);
      setCardTxs(txs.filter((t) => t.transactionType === 'Card Payment'));
      if (accs.length > 0 && !linkedAccountId) {
        setLinkedAccountId(accs[0].accountId);
      }
      const limits: Record<string, number> = {};
      c.forEach((card) => {
        limits[card.cardId] = Math.round(card.spendingLimitInPaise / 100);
      });
      setLimitEdits(limits);
    } catch (err) {
      showToast('Failed to load cards', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [firebaseUser, showToast, linkedAccountId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleIssueCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !linkedAccountId) return;
    setIssuing(true);
    try {
      await createSimulatedCard({
        ownerUid: firebaseUser.uid,
        linkedAccountId,
        cardholderName: profile?.fullName || firebaseUser.email || 'NEXABANK USER',
        cardType,
        network,
        spendingLimitInPaise: spendingLimitINR * 100,
      });
      showToast(`Simulated ${cardType} card issued`, 'success');
      setShowIssue(false);
      await loadData();
    } catch (err) {
      showToast('Could not issue card', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setIssuing(false);
    }
  };

  const handleToggleStatus = async (card: BankCard, nextStatus: 'Active' | 'Frozen' | 'Disabled') => {
    if (!firebaseUser) return;
    try {
      await updateCardControls(card.cardId, firebaseUser.uid, { status: nextStatus });
      showToast(`Card status set to ${nextStatus}`, 'info');
      await loadData();
    } catch (err) {
      showToast('Update failed', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const handleSaveLimit = async (card: BankCard) => {
    if (!firebaseUser) return;
    const rupees = limitEdits[card.cardId] || 50000;
    try {
      await updateCardControls(card.cardId, firebaseUser.uid, {
        spendingLimitInPaise: rupees * 100,
      });
      showToast('Spending limit updated', 'success', `₹${rupees.toLocaleString('en-IN')}`);
      await loadData();
    } catch (err) {
      showToast('Could not update limit', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const handleConfirmBlock = async () => {
    if (!blockTarget || !firebaseUser) return;
    try {
      await updateCardControls(blockTarget.cardId, firebaseUser.uid, { status: 'Blocked' });
      showToast('Simulated card permanently blocked', 'info');
      setBlockTarget(null);
      await loadData();
    } catch (err) {
      showToast('Block failed', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <AppShell title="Debit & Virtual Cards" breadcrumb="NexaBank · Card Controls">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Non-sensitive demo cards with masked numbers only (no CVV or full PAN stored).
          </p>
          <button
            type="button"
            onClick={() => setShowIssue((s) => !s)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white whitespace-nowrap self-start"
          >
            <Plus className="h-4 w-4" />
            Generate Demo Card
          </button>
        </div>

        {showIssue && (
          <form
            onSubmit={handleIssueCard}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
          >
            <h3 className="font-display text-base font-bold text-[#102A43] dark:text-white">
              Request Simulated Debit or Virtual Card
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Card Type
                </label>
                <select
                  value={cardType}
                  onChange={(e) => setCardType(e.target.value as CardType)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                >
                  <option value="Virtual">Virtual Card</option>
                  <option value="Debit">Debit Card</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Network
                </label>
                <select
                  value={network}
                  onChange={(e) => setNetwork(e.target.value as CardNetwork)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                >
                  <option value="Visa">Visa</option>
                  <option value="RuPay">RuPay</option>
                  <option value="Mastercard">Mastercard</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Linked Account
                </label>
                <select
                  value={linkedAccountId}
                  onChange={(e) => setLinkedAccountId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                >
                  {accounts.map((acc) => (
                    <option key={acc.accountId} value={acc.accountId}>
                      {acc.accountType} ({acc.accountNumber.slice(-4)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Monthly Limit (₹)
                </label>
                <input
                  type="number"
                  min={1000}
                  max={1000000}
                  step={1000}
                  value={spendingLimitINR}
                  onChange={(e) => setSpendingLimitINR(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowIssue(false)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={issuing}
                className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {issuing ? 'Issuing...' : 'Issue Simulated Card'}
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="h-52 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
        ) : cards.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
            <CreditCard className="h-10 w-10 text-slate-400 mx-auto" />
            <h3 className="mt-3 font-display text-lg font-bold">No cards issued</h3>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {cards.map((card) => {
              const isBlocked = card.status === 'Blocked';
              return (
                <div
                  key={card.cardId}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5"
                >
                  {/* Visual Card */}
                  <div
                    className={`rounded-xl p-6 text-white flex flex-col justify-between min-h-[180px] ${
                      isBlocked
                        ? 'bg-slate-700'
                        : card.status === 'Frozen'
                        ? 'bg-gradient-to-br from-[#1E3A5F] to-[#0E7490]'
                        : 'bg-gradient-to-br from-[#102A43] to-[#1D4ED8]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold">
                        NexaBank {card.cardType} · {card.network}
                      </span>
                      <span className="font-mono">{card.status}</span>
                    </div>
                    <div className="font-mono text-lg sm:text-xl tracking-wider tabular-nums">
                      {card.maskedCardNumber}
                    </div>
                    <div className="flex items-end justify-between text-xs">
                      <div>
                        <div className="text-slate-300 text-[10px]">CARDHOLDER</div>
                        <div className="font-semibold tracking-wide">{card.cardholderName}</div>
                      </div>
                      <div className="text-right font-mono">
                        <div className="text-slate-300 text-[10px]">EXPIRES</div>
                        <div>
                          {String(card.expiryMonth).padStart(2, '0')}/{String(card.expiryYear).slice(-2)}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Controls */}
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                      {!isBlocked && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleStatus(card, card.status === 'Frozen' ? 'Active' : 'Frozen')
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <Snowflake className="h-3.5 w-3.5 text-[#06B6D4]" />
                            {card.status === 'Frozen' ? 'Unfreeze Card' : 'Freeze Card'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleStatus(
                                card,
                                card.status === 'Disabled' ? 'Active' : 'Disabled'
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <Lock className="h-3.5 w-3.5 text-amber-500" />
                            {card.status === 'Disabled' ? 'Re-enable Card' : 'Temporarily Disable'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setBlockTarget(card)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-900/50 px-3 py-1.5 text-xs font-semibold text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/30"
                          >
                            <ShieldAlert className="h-3.5 w-3.5" />
                            Block Card
                          </button>
                        </>
                      )}
                      {isBlocked && (
                        <p className="text-xs text-[#DC2626] font-medium">
                          This card is permanently blocked and cannot be reactivated.
                        </p>
                      )}
                    </div>

                    {!isBlocked && (
                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                        <div className="flex items-center justify-between text-xs mb-2">
                          <span className="text-slate-500">Monthly Spending Limit</span>
                          <span className="font-mono font-semibold">
                            ₹{(limitEdits[card.cardId] || 50000).toLocaleString('en-IN')}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <input
                            type="range"
                            min={1000}
                            max={1000000}
                            step={5000}
                            value={limitEdits[card.cardId] || 50000}
                            onChange={(e) =>
                              setLimitEdits((prev) => ({
                                ...prev,
                                [card.cardId]: Number(e.target.value),
                              }))
                            }
                            className="flex-1 accent-[#2563EB]"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveLimit(card)}
                            className="rounded-lg bg-[#102A43] dark:bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white"
                          >
                            Save Limit
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Card Transactions */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <h3 className="font-display text-base font-bold text-[#102A43] dark:text-white mb-4">
            Recent Card Payments
          </h3>
          {cardTxs.length === 0 ? (
            <p className="text-sm text-slate-500">No card transactions recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {cardTxs.map((tx) => (
                <div key={tx.transactionId} className="py-3 flex items-center justify-between text-sm">
                  <div>
                    <div className="font-medium text-[#172B4D] dark:text-white">{tx.description}</div>
                    <div className="text-xs text-slate-500">
                      {tx.counterpartyName} · {formatDateTime(tx.createdAt)}
                    </div>
                  </div>
                  <div className="font-mono font-semibold tabular-nums">
                    -{formatINR(tx.amountInPaise)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(blockTarget)}
        title="Permanently Block Lost Card?"
        description={`Blocking card ${blockTarget?.maskedCardNumber} is permanent and cannot be undone.`}
        confirmLabel="Block Permanently"
        variant="danger"
        onConfirm={handleConfirmBlock}
        onCancel={() => setBlockTarget(null)}
      />
    </AppShell>
  );
}
