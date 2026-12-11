import React, { useCallback, useEffect, useState } from 'react';
import { LifeBuoy } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { fetchUserComplaints, submitComplaint } from '../../services/bankingService';
import type { Complaint, ComplaintCategory } from '../../types/banking';
import { formatDateTime } from '../../utils/formatters';

const CATEGORIES: ComplaintCategory[] = [
  'Transaction Dispute',
  'Card Issue',
  'Account Access',
  'Bill Payment',
  'General Support',
];

export function SupportPage() {
  const { firebaseUser, profile } = useAuth();
  const { showToast } = useToast();

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);

  const [category, setCategory] = useState<ComplaintCategory>('Transaction Dispute');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadComplaints = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const list = await fetchUserComplaints(firebaseUser.uid);
      setComplaints(list);
    } catch (err) {
      showToast('Failed to load support tickets', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [firebaseUser, showToast]);

  useEffect(() => {
    loadComplaints();
  }, [loadComplaints]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSubmitting(true);
    try {
      await submitComplaint({
        ownerUid: firebaseUser.uid,
        ownerName: profile?.fullName || firebaseUser.email || 'Customer',
        subject,
        category,
        description,
      });
      setSubject('');
      setDescription('');
      showToast('Support ticket raised', 'success');
      await loadComplaints();
    } catch (err) {
      showToast('Could not submit ticket', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell title="Support & Disputes" breadcrumb="NexaBank · Customer Care">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <h2 className="font-display text-lg font-bold text-[#102A43] dark:text-white">
            Raise a Complaint or Dispute
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Submitted tickets appear immediately in the Administrator Console for investigation.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Subject
              </label>
              <input
                type="text"
                required
                minLength={4}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief summary of the issue"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Details
              </label>
              <textarea
                required
                minLength={10}
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Include transaction reference or card details..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-[#2563EB] hover:bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Submit Ticket'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <h3 className="font-display text-base font-bold text-[#102A43] dark:text-white mb-4">
            Your Support Tickets
          </h3>
          {loading ? (
            <div className="h-44 animate-pulse" />
          ) : complaints.length === 0 ? (
            <div className="py-10 text-center">
              <LifeBuoy className="h-9 w-9 text-slate-400 mx-auto" />
              <p className="mt-2 text-sm text-slate-500">No complaints or support tickets submitted.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {complaints.map((cmp) => (
                <div
                  key={cmp.complaintId}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-semibold text-sm text-[#172B4D] dark:text-white">
                        {cmp.subject}
                      </div>
                      <div className="text-xs text-slate-500">
                        {cmp.category} · {formatDateTime(cmp.createdAt)}
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-[#2563EB] dark:text-[#06B6D4]">
                      {cmp.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {cmp.description}
                  </p>
                  {cmp.adminNotes && (
                    <div className="rounded bg-[#F5F7FB] dark:bg-slate-800 p-2.5 text-xs text-slate-700 dark:text-slate-300">
                      <span className="font-semibold">Admin Update:</span> {cmp.adminNotes}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
