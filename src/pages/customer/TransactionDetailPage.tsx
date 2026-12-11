import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { AppShell } from '../../components/AppShell';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../lib/firebase';
import type { Transaction } from '../../types/banking';
import { downloadTransactionReceiptPDF, formatDateTime, formatINR } from '../../utils/formatters';

export function TransactionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { firebaseUser } = useAuth();
  const [tx, setTx] = useState<Transaction | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    getDoc(doc(db, 'transactions', id))
      .then((snap) => setTx(snap.exists() ? (snap.data() as Transaction) : null))
      .catch(() => setTx(null))
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <AppShell title="Transaction Receipt" breadcrumb="NexaBank · Transactions · Detail">
      <div className="max-w-2xl space-y-6">
        <Link
          to="/transactions"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-[#2563EB]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Transaction History
        </Link>

        {loading ? (
          <div className="h-56 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
        ) : !tx ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500">
            Transaction record not found or unauthorized.
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
              <div>
                <div className="text-xs font-mono text-slate-500">{tx.referenceNumber}</div>
                <h2 className="mt-1 font-display text-2xl font-bold text-[#102A43] dark:text-white">
                  {formatINR(tx.amountInPaise)}
                </h2>
                <div className="mt-1 text-xs font-medium text-slate-500">
                  {tx.status} · {formatDateTime(tx.createdAt)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => downloadTransactionReceiptPDF(tx, firebaseUser?.uid || '')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white self-start"
              >
                <Download className="h-4 w-4" />
                Download Receipt PDF
              </button>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              {[
                ['Transaction ID', tx.transactionId],
                ['Transaction Type', tx.transactionType],
                ['Category', tx.category],
                ['Counterparty', tx.counterpartyName || 'NexaBank Clearing'],
                ['Source Account', tx.sourceAccountNumber || tx.sourceAccountId],
                ['Destination Account', tx.destinationAccountNumber || tx.destinationAccountId],
                ['Description', tx.description],
              ].map(([label, val]) => (
                <div key={label}>
                  <dt className="text-xs text-slate-500">{label}</dt>
                  <dd className="mt-0.5 font-medium text-[#172B4D] dark:text-slate-100 break-all">
                    {val}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>
    </AppShell>
  );
}
