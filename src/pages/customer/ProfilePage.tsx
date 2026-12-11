import React, { useEffect, useState } from 'react';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { Camera, ShieldCheck } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { storage } from '../../lib/firebase';
import { updateUserProfile } from '../../services/bankingService';

export function ProfilePage() {
  const { firebaseUser, profile, refreshProfile, reauthenticateSession } = useAuth();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [dob, setDob] = useState('');
  const [address, setAddress] = useState('');
  const [profileImage, setProfileImage] = useState('');

  const [reauthOpen, setReauthOpen] = useState(false);
  const [reauthPassword, setReauthPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName || '');
      setPhone(profile.phone || '');
      setDob(profile.dob || '');
      setAddress(profile.address || '');
      setProfileImage(profile.profileImage || '');
    }
  }, [profile]);

  const usesPasswordProvider = Boolean(
    firebaseUser?.providerData?.some((p) => p.providerId === 'password')
  );

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !firebaseUser) return;
    if (file.size > 2 * 1024 * 1024) {
      showToast('File too large', 'error', 'Profile photo must be under 2MB.');
      return;
    }
    setUploading(true);
    try {
      const storageRef = ref(storage, `profiles/${firebaseUser.uid}/avatar_${Date.now()}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      setProfileImage(url);
      await updateUserProfile(firebaseUser.uid, { profileImage: url });
      await refreshProfile();
      showToast('Profile image uploaded', 'success');
    } catch {
      showToast('Storage upload unavailable', 'info', 'You can save profile details without changing the photo.');
    } finally {
      setUploading(false);
    }
  };

  const handleConfirmSave = async () => {
    if (!firebaseUser) return;
    setSaving(true);
    try {
      await reauthenticateSession(usesPasswordProvider ? reauthPassword : undefined);
      await updateUserProfile(firebaseUser.uid, {
        fullName: fullName.trim(),
        phone: phone.trim(),
        dob: dob.trim(),
        address: address.trim(),
        profileImage: profileImage.trim(),
      });
      await refreshProfile();
      setReauthOpen(false);
      setReauthPassword('');
      showToast('Profile updated securely', 'success');
    } catch (err) {
      showToast('Re-authentication or update failed', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell title="Customer Profile" breadcrumb="NexaBank · Personal Information">
      <div className="max-w-2xl space-y-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-slate-100 dark:border-slate-800">
            <div className="relative h-20 w-20 rounded-xl bg-[#102A43] dark:bg-[#2563EB] text-white flex items-center justify-center text-2xl font-bold overflow-hidden shrink-0">
              {profileImage ? (
                <img
                  src={profileImage}
                  alt={fullName || 'Customer'}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                (fullName || 'N')[0].toUpperCase()
              )}
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-[#102A43] dark:text-white">
                {profile?.fullName || 'Customer'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {profile?.email} · Role: {profile?.role || 'customer'} · Status: {profile?.accountStatus || 'active'}
              </p>
              <label className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                <Camera className="h-3.5 w-3.5" />
                {uploading ? 'Uploading...' : 'Change Photo'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setReauthOpen(true);
            }}
            className="mt-6 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Date of Birth
                </label>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Registered Email (Read-only)
                </label>
                <input
                  type="email"
                  disabled
                  value={profile?.email || ''}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Address
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street, City, PIN Code"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="pt-2 flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
                Requires re-authentication to save
              </span>
              <button
                type="submit"
                className="rounded-lg bg-[#2563EB] hover:bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white"
              >
                Verify &amp; Save Profile
              </button>
            </div>
          </form>
        </div>
      </div>

      <ConfirmDialog
        open={reauthOpen}
        title="Re-authenticate to Update Profile"
        description={
          usesPasswordProvider
            ? 'Enter your current password to confirm these personal information changes.'
            : 'Click confirm to verify your Google session before updating sensitive profile details.'
        }
        confirmLabel="Verify & Save"
        loading={saving}
        onConfirm={handleConfirmSave}
        onCancel={() => setReauthOpen(false)}
      >
        {usesPasswordProvider && (
          <input
            type="password"
            value={reauthPassword}
            onChange={(e) => setReauthPassword(e.target.value)}
            placeholder="Current password"
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
          />
        )}
      </ConfirmDialog>
    </AppShell>
  );
}
