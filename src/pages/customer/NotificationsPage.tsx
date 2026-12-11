import React, { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  deleteNotification,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../services/bankingService';
import type { BankNotification } from '../../types/banking';
import { formatDateTime } from '../../utils/formatters';

export function NotificationsPage() {
  const { firebaseUser } = useAuth();
  const { showToast } = useToast();

  const [notifications, setNotifications] = useState<BankNotification[]>([]);
  const [loading, setLoading] = useState(true);

  const loadList = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const list = await fetchNotifications(firebaseUser.uid);
      setNotifications(list);
    } catch (err) {
      showToast('Failed to load notifications', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [firebaseUser, showToast]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleMarkAll = async () => {
    try {
      await markAllNotificationsRead(notifications);
      showToast('All notifications marked as read', 'success');
      await loadList();
    } catch (err) {
      showToast('Action failed', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <AppShell title="Notifications" breadcrumb="NexaBank · Alert Center">
      <div className="max-w-3xl space-y-6">
        <div className="flex items-center justify-between gap-4">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {unreadCount} unread {unreadCount === 1 ? 'notification' : 'notifications'}
          </p>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <CheckCheck className="h-4 w-4 text-[#2563EB]" />
              Mark All as Read
            </button>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
          {loading ? (
            <div className="p-6 h-44 animate-pulse" />
          ) : notifications.length === 0 ? (
            <div className="p-10 text-center">
              <Bell className="h-9 w-9 text-slate-400 mx-auto" />
              <p className="mt-2 text-sm text-slate-500">Your notification center is empty.</p>
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.notificationId}
                className={`p-5 flex items-start justify-between gap-4 ${
                  !n.isRead ? 'bg-blue-50/40 dark:bg-blue-950/15' : ''
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-sm font-bold text-[#102A43] dark:text-white">
                      {n.title}
                    </h3>
                    <span className="text-xs font-medium text-[#2563EB] dark:text-[#06B6D4]">
                      {n.isRead ? 'Read' : 'Unread'}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {n.message}
                  </p>
                  <div className="mt-1.5 text-xs text-slate-400">
                    {formatDateTime(n.createdAt)}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={async () => {
                        await markNotificationRead(n.notificationId);
                        await loadList();
                      }}
                      className="text-xs font-semibold text-[#2563EB] hover:underline whitespace-nowrap"
                    >
                      Mark Read
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Delete notification"
                    onClick={async () => {
                      await deleteNotification(n.notificationId);
                      await loadList();
                    }}
                    className="p-1.5 rounded text-slate-400 hover:text-[#DC2626]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
