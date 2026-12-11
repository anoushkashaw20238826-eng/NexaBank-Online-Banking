import React, { useEffect, useState } from 'react';
import { Lock, LogOut, Moon, ShieldCheck, Sun } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useToast } from '../../contexts/ToastContext';
import { fetchLoginEvents, updateUserProfile } from '../../services/bankingService';
import type { LoginEvent } from '../../types/banking';
import { formatDateTime } from '../../utils/formatters';

export function SettingsPage() {
  const { firebaseUser, profile, refreshProfile, changePassword, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();

  const [mfaEnabled, setMfaEnabled] = useState(false);
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [loginAlerts, setLoginAlerts] = useState(true);
  const [transactionAlerts, setTransactionAlerts] = useState(true);
  const [loginEvents, setLoginEvents] = useState<LoginEvent[]>([]);

  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [updatingPwd, setUpdatingPwd] = useState(false);

  const usesPassword = Boolean(
    firebaseUser?.providerData?.some((p) => p.providerId === 'password')
  );

  useEffect(() => {
    if (profile) {
      setMfaEnabled(Boolean(profile.mfaEnabled));
      setEmailAlerts(profile.emailAlerts ?? true);
      setLoginAlerts(profile.loginAlerts ?? true);
      setTransactionAlerts(profile.transactionAlerts ?? true);
    }
  }, [profile]);

  useEffect(() => {
    if (!firebaseUser) return;
    fetchLoginEvents(firebaseUser.uid)
      .then(setLoginEvents)
      .catch(() => {});
  }, [firebaseUser]);

  const handleSavePrefs = async (next: {
    mfaEnabled?: boolean;
    emailAlerts?: boolean;
    loginAlerts?: boolean;
    transactionAlerts?: boolean;
  }) => {
    if (!firebaseUser) return;
    try {
      await updateUserProfile(firebaseUser.uid, next);
      await refreshProfile();
      showToast('Security preference updated', 'success');
    } catch (err) {
      showToast('Could not update setting', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPwd.length < 8) {
      showToast('Password too short', 'error', 'Use at least 8 characters.');
      return;
    }
    setUpdatingPwd(true);
    try {
      await changePassword(currentPwd, newPwd);
      setCurrentPwd('');
      setNewPwd('');
      showToast('Password updated', 'success');
    } catch (err) {
      showToast('Password update failed', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setUpdatingPwd(false);
    }
  };

  return (
    <AppShell title="Security & Settings" breadcrumb="NexaBank · Preferences">
      <div className="max-w-3xl space-y-6">
        {/* Theme & Notification Preferences */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-[#102A43] dark:text-white">
                Appearance &amp; Theme
              </h2>
              <p className="text-xs text-slate-500">Switch between light and dark banking themes.</p>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
            </button>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#102A43] dark:text-white">
              Alerts &amp; Additional Authentication
            </h3>
            {[
              {
                label: 'Two-Step Transfer Verification Prompt',
                desc: 'Require confirmation code before processing simulated transfers',
                checked: mfaEnabled,
                onChange: (val: boolean) => {
                  setMfaEnabled(val);
                  handleSavePrefs({ mfaEnabled: val });
                },
              },
              {
                label: 'Transaction Alerts',
                desc: 'Create an alert on transfers, deposits, and bill payments',
                checked: transactionAlerts,
                onChange: (val: boolean) => {
                  setTransactionAlerts(val);
                  handleSavePrefs({ transactionAlerts: val });
                },
              },
              {
                label: 'Login Activity Alerts',
                desc: 'Monitor new browser sign-in sessions',
                checked: loginAlerts,
                onChange: (val: boolean) => {
                  setLoginAlerts(val);
                  handleSavePrefs({ loginAlerts: val });
                },
              },
              {
                label: 'Monthly Email Statement Digest',
                desc: 'Receive simulated statement summaries via email preference',
                checked: emailAlerts,
                onChange: (val: boolean) => {
                  setEmailAlerts(val);
                  handleSavePrefs({ emailAlerts: val });
                },
              },
            ].map((item) => (
              <label
                key={item.label}
                className="flex items-center justify-between gap-4 py-2 cursor-pointer"
              >
                <div>
                  <div className="text-sm font-medium text-[#172B4D] dark:text-slate-100">
                    {item.label}
                  </div>
                  <div className="text-xs text-slate-500">{item.desc}</div>
                </div>
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) => item.onChange(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Password Change */}
        {usesPassword && (
          <form
            onSubmit={handlePasswordChange}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
          >
            <h3 className="font-display text-base font-bold text-[#102A43] dark:text-white flex items-center gap-2">
              <Lock className="h-4 w-4 text-[#2563EB]" />
              Change Account Password
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                type="password"
                required
                value={currentPwd}
                onChange={(e) => setCurrentPwd(e.target.value)}
                placeholder="Current password"
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
              />
              <input
                type="password"
                required
                minLength={8}
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                placeholder="New password (min 8 chars)"
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={updatingPwd}
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
            >
              {updatingPwd ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        )}

        {/* Active Session & Login History */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#102A43] dark:text-white flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
              Recent Sign-In Activity
            </h3>
            <button
              type="button"
              onClick={() => logout()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-900/50 px-3 py-1.5 text-xs font-semibold text-[#DC2626]"
            >
              <LogOut className="h-3.5 w-3.5" />
              End Active Session
            </button>
          </div>
          {loginEvents.length === 0 ? (
            <p className="text-xs text-slate-500">Current session verified ({firebaseUser?.email}).</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {loginEvents.slice(0, 8).map((ev) => (
                <div key={ev.eventId} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-medium text-[#172B4D] dark:text-slate-200">
                      {ev.deviceLabel}
                    </div>
                    <div className="text-slate-500">{formatDateTime(ev.timestamp)}</div>
                  </div>
                  <span className="font-semibold text-[#16A34A]">{ev.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
