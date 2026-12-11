import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { adminFetchOverviewData, adminUpdateComplaint } from '../../services/bankingService';
import type { Complaint, ComplaintStatus } from '../../types/banking';
import { formatDateTime } from '../../utils/formatters';

export function AdminComplaintsPage() {
  const { firebaseUser } = useAuth();
  const { showToast } = useToast();

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [notesMap, setNotesMap] = useState<Record<string, string>>({});
  const [statusMap, setStatusMap] = useState<Record<string, ComplaintStatus>>({});
  const [loading, setLoading] = useState(true);

  const loadComplaints = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetchOverviewData();
      setComplaints(res.complaints);
      const nMap: Record<string, string> = {};
      const sMap: Record<string, ComplaintStatus> = {};
      res.complaints.forEach((c) => {
        nMap[c.complaintId] = c.adminNotes || '';
        sMap[c.complaintId] = c.status;
      });
      setNotesMap(nMap);
      setStatusMap(sMap);
    } catch (err) {
      showToast('Failed to load complaints', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadComplaints();
  }, [loadComplaints]);

  const handleSave = async (c: Complaint) => {
    if (!firebaseUser) return;
    try {
      await adminUpdateComplaint(
        c.complaintId,
        statusMap[c.complaintId] || c.status,
        notesMap[c.complaintId] || '',
        firebaseUser.uid,
        firebaseUser.email || ''
      );
      showToast('Complaint updated', 'success');
      await loadComplaints();
    } catch (err) {
      showToast('Update failed', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <AppShell title="Complaint Management" breadcrumb="NexaBank Admin · Disputes">
      <div className="space-y-4">
        {loading ? (
          <div className="h-48 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
        ) : complaints.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500">
            No customer complaints filed.
          </div>
        ) : (
          complaints.map((c) => (
            <div
              key={c.complaintId}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-[#102A43] dark:text-white">
                    {c.subject}
                  </h3>
                  <div className="text-xs text-slate-500">
                    {c.ownerName} · {c.category} · {formatDateTime(c.createdAt)}
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#2563EB]">{c.status}</span>
              </div>

              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {c.description}
              </p>

              {c.status !== 'Closed' ? (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  <div className="md:col-span-3">
                    <label className="block text-xs font-medium text-slate-500 mb-1">Status</label>
                    <select
                      value={statusMap[c.complaintId] || c.status}
                      onChange={(e) =>
                        setStatusMap((prev) => ({
                          ...prev,
                          [c.complaintId]: e.target.value as ComplaintStatus,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
                    >
                      <option value="Open">Open</option>
                      <option value="In Review">In Review</option>
                      <option value="Resolved">Resolved</option>
                      <option value="Closed">Closed</option>
                    </select>
                  </div>
                  <div className="md:col-span-7">
                    <label className="block text-xs font-medium text-slate-500 mb-1">
                      Internal &amp; Resolution Notes
                    </label>
                    <input
                      type="text"
                      value={notesMap[c.complaintId] || ''}
                      onChange={(e) =>
                        setNotesMap((prev) => ({ ...prev, [c.complaintId]: e.target.value }))
                      }
                      placeholder="Add investigation notes..."
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <button
                      type="button"
                      onClick={() => handleSave(c)}
                      className="w-full rounded-lg bg-[#2563EB] px-3 py-2 text-xs font-semibold text-white"
                    >
                      Update
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500">Ticket is closed. Notes: {c.adminNotes || 'None'}</p>
              )}
            </div>
          ))
        )}
      </div>
    </AppShell>
  );
}
