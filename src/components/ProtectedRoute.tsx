import React, { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { MailCheck, RefreshCw, LogOut, ShieldAlert } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

export function ProtectedRoute({
  children,
  requireAdmin = false,
}: {
  children: React.ReactNode;
  requireAdmin?: boolean;
}) {
  const {
    firebaseUser,
    profile,
    authReady,
    isAdmin,
    isEmailVerified,
    resendVerificationEmail,
    refreshAuthUser,
    logout,
  } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();
  const [checking, setChecking] = useState(false);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F5F7FB] dark:bg-[#0B1120] p-8 flex items-center justify-center">
        <div className="w-full max-w-md space-y-4">
          <div className="h-8 w-40 rounded-lg bg-slate-200 dark:bg-slate-800 animate-pulse" />
          <div className="h-32 w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
          <div className="h-24 w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!isEmailVerified) {
    return (
      <div className="min-h-screen bg-[#F5F7FB] dark:bg-[#0B1120] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8">
          <div className="h-12 w-12 rounded-xl bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center text-[#2563EB] mb-4">
            <MailCheck className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-[#172B4D] dark:text-white">
            Verify Your Email Address
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            A verification link was sent to <span className="font-semibold text-[#172B4D] dark:text-slate-200">{firebaseUser.email}</span>. Please confirm your email before accessing banking features.
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <button
              type="button"
              disabled={checking}
              onClick={async () => {
                setChecking(true);
                try {
                  await refreshAuthUser();
                  showToast('Verification status refreshed', 'info');
                } catch {
                  showToast('Could not refresh status', 'error');
                } finally {
                  setChecking(false);
                }
              }}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 px-4 py-2.5 text-sm font-medium text-white transition-colors"
            >
              <RefreshCw className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} />
              I Have Verified My Email
            </button>
            <button
              type="button"
              onClick={async () => {
                try {
                  await resendVerificationEmail();
                  showToast('Verification email resent', 'success');
                } catch (err) {
                  showToast('Unable to resend email', 'error', err instanceof Error ? err.message : undefined);
                }
              }}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              Resend Verification Link
            </button>
            <button
              type="button"
              onClick={() => logout()}
              className="inline-flex items-center justify-center gap-2 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 mt-2"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out and switch account
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (profile && profile.accountStatus !== 'active') {
    return (
      <div className="min-h-screen bg-[#F5F7FB] dark:bg-[#0B1120] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-xl border border-red-200 dark:border-red-900/50 bg-white dark:bg-slate-900 p-8 text-center">
          <div className="mx-auto h-12 w-12 rounded-xl bg-red-50 dark:bg-red-950/40 flex items-center justify-center text-[#DC2626] mb-4">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-[#172B4D] dark:text-white">
            Account {profile.accountStatus === 'suspended' ? 'Suspended' : 'Locked'}
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Access to this simulated customer profile is currently restricted by an administrator.
          </p>
          <button
            type="button"
            onClick={() => logout()}
            className="mt-6 rounded-lg bg-[#102A43] px-4 py-2 text-sm font-medium text-white"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  if (requireAdmin && !isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}
