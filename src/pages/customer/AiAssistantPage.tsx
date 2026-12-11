import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Send, Sparkles, RefreshCw, ShieldCheck } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { auth } from '../../lib/firebase';
import { fetchUserAccounts, fetchUserTransactions } from '../../services/bankingService';
import type { BankAccount, Transaction } from '../../types/banking';
import { formatDateTime, maskAccountNumber, toDate } from '../../utils/formatters';

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

interface SmartAnalysis {
  summary: string;
  topInsight: string;
  savingsTips: string[];
  categorized: { id: string; smartTag: string }[];
}

const SAMPLE_PROMPTS = [
  'How much did I spend this month?',
  'What is my highest spending category?',
  'Compare my income and expenses.',
  'Give me tips to improve my savings.',
  'Summarize my recent transactions.',
];

export function AiAssistantPage() {
  const { firebaseUser, profile } = useAuth();
  const { showToast } = useToast();

  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'model',
      text: 'Hello! I am Nexa AI, your financial assistant. Ask me about your monthly spending, income vs. expenses, top categories, or savings habits.',
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const [analysis, setAnalysis] = useState<SmartAnalysis | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  const loadData = useCallback(async () => {
    if (!firebaseUser) return;
    try {
      const [accs, txs] = await Promise.all([
        fetchUserAccounts(firebaseUser.uid),
        fetchUserTransactions(firebaseUser.uid),
      ]);
      setAccounts(accs);
      setTransactions(txs);
    } catch {
      // handled gracefully
    }
  }, [firebaseUser]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const financialContext = useMemo(() => {
    const now = new Date();
    let incomePaise = 0;
    let expensePaise = 0;
    const catMap = new Map<string, number>();

    transactions.forEach((tx) => {
      if (tx.status !== 'Successful') return;
      const d = toDate(tx.createdAt);
      if (d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()) {
        const isCredit =
          tx.transactionType === 'Deposit' ||
          tx.transactionType === 'Refund' ||
          (tx.receiverUid === firebaseUser?.uid && tx.senderUid !== firebaseUser?.uid);
        if (isCredit) incomePaise += tx.amountInPaise;
        else if (tx.transactionType !== 'Own Transfer') {
          expensePaise += tx.amountInPaise;
          catMap.set(tx.category, (catMap.get(tx.category) || 0) + tx.amountInPaise);
        }
      }
    });

    return {
      customerFirstName: profile?.fullName?.split(' ')[0] || 'Customer',
      accounts: accounts.map((a) => ({
        accountType: a.accountType,
        maskedNumber: maskAccountNumber(a.accountNumber),
        balanceINR: Number((a.balanceInPaise / 100).toFixed(2)),
        status: a.status,
      })),
      monthlySummary: {
        incomeINR: Number((incomePaise / 100).toFixed(2)),
        expenseINR: Number((expensePaise / 100).toFixed(2)),
        netSavingsINR: Number(((incomePaise - expensePaise) / 100).toFixed(2)),
      },
      categoryBreakdown: Array.from(catMap.entries()).map(([category, paise]) => ({
        category,
        totalINR: Number((paise / 100).toFixed(2)),
      })),
      recentTransactions: transactions.slice(0, 20).map((t) => ({
        date: formatDateTime(t.createdAt),
        description: t.description,
        category: t.category,
        type: t.transactionType,
        amountINR: Number((t.amountInPaise / 100).toFixed(2)),
        status: t.status,
      })),
    };
  }, [accounts, transactions, profile?.fullName, firebaseUser?.uid]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sending || !auth.currentUser) return;

    const userMsg: ChatMessage = { role: 'user', text: trimmed };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setSending(true);

    try {
      const token = await auth.currentUser.getIdToken();
      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          message: trimmed,
          history: nextHistory.slice(-8),
          financialContext,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Nexa AI request failed.');
      setMessages((prev) => [...prev, { role: 'model', text: data.reply }]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach Nexa AI.';
      showToast('Nexa AI Error', 'error', msg);
      setMessages((prev) => [
        ...prev,
        { role: 'model', text: `I ran into a problem: ${msg}` },
      ]);
    } finally {
      setSending(false);
    }
  };

  const runSmartAnalysis = async () => {
    if (!auth.currentUser) return;
    setAnalyzing(true);
    try {
      const token = await auth.currentUser.getIdToken();
      const res = await fetch('/api/ai/categorize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          transactions: transactions.slice(0, 20).map((t) => ({
            id: t.transactionId,
            description: t.description,
            amountINR: Number((t.amountInPaise / 100).toFixed(2)),
            type: t.transactionType,
            category: t.category,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Analysis failed.');
      setAnalysis(data);
    } catch (err) {
      showToast('Analysis unavailable', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <AppShell title="Nexa AI Assistant" breadcrumb="NexaBank · Financial Insights">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Chat Panel */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col h-[620px]">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[#06B6D4]" />
              <div>
                <h2 className="font-display text-base font-bold text-[#102A43] dark:text-white">
                  Nexa AI
                </h2>
                <p className="text-xs text-slate-500">
                  Scoped to your authenticated financial summary · Informational only
                </p>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-[#F5F7FB] dark:bg-slate-800 text-[#172B4D] dark:text-slate-100 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {sending && (
              <div className="flex justify-start">
                <div className="rounded-xl bg-[#F5F7FB] dark:bg-slate-800 px-4 py-3 text-xs text-slate-500">
                  Analyzing your ledger...
                </div>
              </div>
            )}
          </div>

          {/* Prompt Suggestions */}
          <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800 flex gap-2 overflow-x-auto">
            {SAMPLE_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                disabled={sending}
                onClick={() => sendMessage(p)}
                className="shrink-0 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-[#2563EB] hover:text-[#2563EB] transition-colors"
              >
                {p}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="p-4 border-t border-slate-200 dark:border-slate-800 flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Nexa AI about your spending or savings..."
              className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send message"
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              Ask
            </button>
          </form>
        </div>

        {/* Smart Spending Analysis Panel */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-base font-bold text-[#102A43] dark:text-white">
                Smart Spending Analysis
              </h3>
              <button
                type="button"
                disabled={analyzing}
                onClick={runSmartAnalysis}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#102A43] dark:bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${analyzing ? 'animate-spin' : ''}`} />
                {analyzing ? 'Analyzing...' : 'Generate Insights'}
              </button>
            </div>

            {!analysis ? (
              <p className="mt-4 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Click &ldquo;Generate Insights&rdquo; to categorize your recent transactions and get personalized monthly savings suggestions via Gemini.
              </p>
            ) : (
              <div className="mt-4 space-y-4 text-sm">
                <div>
                  <div className="text-xs font-medium text-slate-500">Monthly Overview</div>
                  <p className="mt-1 text-[#172B4D] dark:text-slate-200 leading-relaxed">
                    {analysis.summary}
                  </p>
                </div>
                <div className="rounded-lg bg-[#F5F7FB] dark:bg-slate-800 p-3.5">
                  <div className="text-xs font-semibold text-[#2563EB] dark:text-[#06B6D4]">
                    Key Highlight
                  </div>
                  <p className="mt-1 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {analysis.topInsight}
                  </p>
                </div>
                {analysis.savingsTips?.length > 0 && (
                  <div>
                    <div className="text-xs font-medium text-slate-500 mb-2">
                      Suggested Savings Habits
                    </div>
                    <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 list-disc pl-4">
                      {analysis.savingsTips.map((tip, i) => (
                        <li key={i}>{tip}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 text-xs text-slate-600 dark:text-slate-400 space-y-2">
            <div className="flex items-center gap-2 font-semibold text-[#102A43] dark:text-white">
              <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
              AI Privacy &amp; Guardrails
            </div>
            <p className="leading-relaxed">
              Nexa AI only inspects your own sanitized account summary. It never asks for passwords, OTPs, PINs, or CVVs, cannot execute money transfers directly, and does not provide regulated investment or credit advice.
            </p>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
