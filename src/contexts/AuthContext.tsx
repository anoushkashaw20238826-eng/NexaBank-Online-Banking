import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  type User,
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import {
  ADMIN_EMAIL,
  fetchUserProfile,
  initializeCustomerProfile,
  recordLoginEvent,
} from '../services/bankingService';
import type { UserProfile } from '../types/banking';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  isEmailVerified: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (params: {
    fullName: string;
    email: string;
    phone: string;
    dob: string;
    address: string;
    password: string;
  }) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshAuthUser: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  reauthenticateSession: (password?: string) => Promise<void>;
  logout: () => Promise<void>;
  failedAttemptsCount: number;
  lockoutUntil: number | null;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 60_000;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [failedAttemptsCount, setFailedAttemptsCount] = useState(0);
  const [lockoutUntil, setLockoutUntil] = useState<number | null>(null);

  const loadOrInitProfile = useCallback(async (user: User) => {
    if (!user.emailVerified) {
      setProfile(null);
      return;
    }
    const existing = await fetchUserProfile(user.uid);
    if (existing) {
      setProfile(existing);
    } else {
      const created = await initializeCustomerProfile(user);
      setProfile(created);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          await loadOrInitProfile(user);
        } catch (err) {
          console.error('Failed loading user profile:', err);
        }
      } else {
        setProfile(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [loadOrInitProfile]);

  // 30-minute inactivity session expiration
  useEffect(() => {
    if (!firebaseUser) return;
    let timer: ReturnType<typeof setTimeout>;
    const resetTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        signOut(auth).catch(() => {});
      }, 30 * 60 * 1000);
    };
    const events = ['mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    resetTimer();
    return () => {
      clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [firebaseUser]);

  const signInWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    if (cred.user) {
      await loadOrInitProfile(cred.user);
      await recordLoginEvent(cred.user.uid, cred.user.email || '', 'Success', 'Google OAuth Sign-In');
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    if (lockoutUntil && Date.now() < lockoutUntil) {
      const secs = Math.ceil((lockoutUntil - Date.now()) / 1000);
      throw new Error(`Account temporarily locked due to repeated failed attempts. Try again in ${secs}s.`);
    }
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      setFailedAttemptsCount(0);
      setLockoutUntil(null);
      if (cred.user.emailVerified) {
        await loadOrInitProfile(cred.user);
        await recordLoginEvent(cred.user.uid, email.trim(), 'Success', 'Email & Password Sign-In');
      }
    } catch (err) {
      const next = failedAttemptsCount + 1;
      setFailedAttemptsCount(next);
      if (next >= MAX_FAILED_ATTEMPTS) {
        setLockoutUntil(Date.now() + LOCKOUT_MS);
        throw new Error('Maximum login attempts reached. Sign-in locked for 60 seconds for security.');
      }
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        throw new Error(
          'Email/Password login is not enabled in Firebase Console yet. Enable it under Authentication > Sign-in method, or use Continue with Google.'
        );
      }
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        throw new Error('Invalid email or password.');
      }
      throw err;
    }
  };

  const registerWithEmail = async (params: {
    fullName: string;
    email: string;
    phone: string;
    dob: string;
    address: string;
    password: string;
  }) => {
    try {
      const cred = await createUserWithEmailAndPassword(auth, params.email.trim(), params.password);
      await sendEmailVerification(cred.user);
      // Save pending profile metadata in sessionStorage until email verification completes
      sessionStorage.setItem(
        `nexa_pending_profile_${cred.user.uid}`,
        JSON.stringify({
          fullName: params.fullName,
          phone: params.phone,
          dob: params.dob,
          address: params.address,
        })
      );
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        throw new Error(
          'Email/Password registration requires enabling Email/Password provider in Firebase Console Authentication > Sign-in method. You can also register instantly with Google.'
        );
      }
      throw err;
    }
  };

  const refreshAuthUser = async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    const updated = auth.currentUser;
    setFirebaseUser(updated);
    if (updated?.emailVerified) {
      const pendingRaw = sessionStorage.getItem(`nexa_pending_profile_${updated.uid}`);
      const pending = pendingRaw ? JSON.parse(pendingRaw) : undefined;
      const prof = await initializeCustomerProfile(updated, pending);
      sessionStorage.removeItem(`nexa_pending_profile_${updated.uid}`);
      setProfile(prof);
    }
  };

  const refreshProfile = async () => {
    if (!auth.currentUser) return;
    const p = await fetchUserProfile(auth.currentUser.uid);
    if (p) setProfile(p);
  };

  const sendPasswordReset = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const resendVerificationEmail = async () => {
    if (!auth.currentUser) throw new Error('No active user session.');
    await sendEmailVerification(auth.currentUser);
  };

  const reauthenticateSession = async (password?: string) => {
    const user = auth.currentUser;
    if (!user) throw new Error('Not signed in.');
    const usesPassword = user.providerData.some((p) => p.providerId === 'password');
    if (usesPassword) {
      if (!password) throw new Error('Current password is required to verify your identity.');
      const cred = EmailAuthProvider.credential(user.email || '', password);
      await reauthenticateWithCredential(user, cred);
    } else {
      const provider = new GoogleAuthProvider();
      await reauthenticateWithPopup(user, provider);
    }
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    const user = auth.currentUser;
    if (!user) throw new Error('Not signed in.');
    await reauthenticateSession(currentPassword);
    await updatePassword(user, newPassword);
  };

  const logout = async () => {
    await signOut(auth);
    setProfile(null);
  };

  const isAdmin = Boolean(
    profile?.role === 'admin' ||
      (firebaseUser?.emailVerified && firebaseUser?.email?.toLowerCase() === ADMIN_EMAIL)
  );

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        authReady,
        isAdmin,
        isEmailVerified: Boolean(firebaseUser?.emailVerified),
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        sendPasswordReset,
        resendVerificationEmail,
        refreshAuthUser,
        refreshProfile,
        changePassword,
        reauthenticateSession,
        logout,
        failedAttemptsCount,
        lockoutUntil,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
