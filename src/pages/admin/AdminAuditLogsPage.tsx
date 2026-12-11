import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { useToast } from '../../contexts/ToastContext';
import { adminFetchOverviewData } from '../../services/bankingService';
import type { AuditLog, LoginEvent } from '../../types/banking';
import { formatDateTime } from '../../utils/formatters';

export function AdminAuditLogsPage() {
  const { showToast } = useToast();
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loginEvents, setLoginEvents] = useState<LoginEvent[]>([]);
  const [tab, setTab] = useState<'audit' | 'logins'>('audit');
  const [loading, setLoading] = useState(true);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetchOverviewData();
      setAuditLogs(res.auditLogs);
      setLoginEvents(res.loginEvents);
    } catch (err) {
      showToast('Failed to load audit logs', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <AppShell title="Audit Logs & System Monitoring" breadcrumb="NexaBank Admin · Security Trail">
      <div className="space-y-6">
        <div className="inline-flex gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          <button
            type="button"
            onClick={() => setTab('audit')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md ${
              tab === 'audit'
                ? 'bg-white dark:bg-slate-900 text-[#102A43] dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Audit Logs ({auditLogs.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('logins')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md ${
              tab === 'logins'
                ? 'bg-white dark:bg-slate-900 text-[#102A43] dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Login Activity ({loginEvents.length})
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          {loading ? (
            <div className="p-8 h-48 animate-pulse" />
          ) : tab === 'audit' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 bg-slate-50 dark:bg-slate-950/60">
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4">Actor</th>
                    <th className="py-3 px-4">Action</th>
                    <th className="py-3 px-4">Resource</th>
                    <th className="py-3 px-4">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {auditLogs.map((log) => (
                    <tr key={log.logId}>
                      <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                        {formatDateTime(log.timestamp)}
                      </td>
                      <td className="py-3 px-4 text-xs">{log.actorEmail}</td>
                      <td className="py-3 px-4 font-mono text-xs font-semibold">{log.action}</td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-500">
                        {log.resourceType}/{log.resourceId}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                        {log.details}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 bg-slate-50 dark:bg-slate-950/60">
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Device / Method</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {loginEvents.map((ev) => (
                    <tr key={ev.eventId}>
                      <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                        {formatDateTime(ev.timestamp)}
                      </td>
                      <td className="py-3 px-4 text-xs">{ev.email}</td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                        {ev.deviceLabel}
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold">
                        <span
                          className={
                            ev.status === 'Success' ? 'text-[#16A34A]' : 'text-[#DC2626]'
                          }
                        >
                          {ev.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
