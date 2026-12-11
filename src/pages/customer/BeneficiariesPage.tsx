import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2, Users } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  addBeneficiary,
  fetchBeneficiaries,
  removeBeneficiary,
  updateBeneficiary,
} from '../../services/bankingService';
import type { Beneficiary } from '../../types/banking';
import { toDate } from '../../utils/formatters';

export function BeneficiariesPage() {
  const { firebaseUser } = useAuth();
  const { showToast } = useToast();

  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [bankName, setBankName] = useState('NexaBank Digital');
  const [ifscCode, setIfscCode] = useState('NXBK0001001');

  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Beneficiary | null>(null);
  const [busy, setBusy] = useState(false);

  const loadList = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const list = await fetchBeneficiaries(firebaseUser.uid);
      setBeneficiaries(list);
    } catch (err) {
      showToast('Failed to load beneficiaries', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [firebaseUser, showToast]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const startEdit = (b: Beneficiary) => {
    setEditingId(b.beneficiaryId);
    setName(b.beneficiaryName);
    setAccountNumber(b.accountNumber);
    setBankName(b.bankName);
    setIfscCode(b.ifscCode);
    setShowForm(true);
  };

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setAccountNumber('');
    setBankName('NexaBank Digital');
    setIfscCode('NXBK0001001');
    setShowForm(false);
  };

  const handleConfirmSave = async () => {
    if (!firebaseUser) return;
    setBusy(true);
    try {
      if (editingId) {
        await updateBeneficiary(editingId, {
          beneficiaryName: name,
          accountNumber,
          bankName,
          ifscCode,
        });
        showToast('Beneficiary updated', 'success');
      } else {
        await addBeneficiary({
          ownerUid: firebaseUser.uid,
          beneficiaryName: name,
          accountNumber,
          bankName,
          ifscCode,
        });
        showToast('Beneficiary added', 'success', 'A 2-minute security cooling-off window applies.');
      }
      setConfirmSaveOpen(false);
      resetForm();
      await loadList();
    } catch (err) {
      showToast('Validation error', 'error', err instanceof Error ? err.message : undefined);
      setConfirmSaveOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await removeBeneficiary(deleteTarget.beneficiaryId);
      showToast('Beneficiary deleted', 'info');
      setDeleteTarget(null);
      await loadList();
    } catch (err) {
      showToast('Could not delete beneficiary', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell title="Beneficiaries" breadcrumb="NexaBank · Saved Payees">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Save verified simulated payees for quick transfers. Newly added or edited payees have a 2-minute cooling-off period.
          </p>
          <button
            type="button"
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white whitespace-nowrap self-start"
          >
            <Plus className="h-4 w-4" />
            Add Beneficiary
          </button>
        </div>

        {showForm && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setConfirmSaveOpen(true);
            }}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
          >
            <h3 className="font-display text-base font-bold text-[#102A43] dark:text-white">
              {editingId ? 'Edit Beneficiary' : 'Add New Beneficiary'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Beneficiary Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Rohan Kulkarni"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Account Number
                </label>
                <input
                  type="text"
                  required
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value.toUpperCase())}
                  placeholder="NXB1002003003"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Bank Name
                </label>
                <input
                  type="text"
                  required
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="NexaBank Digital"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  IFSC Code (11 chars)
                </label>
                <input
                  type="text"
                  required
                  maxLength={11}
                  value={ifscCode}
                  onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                  placeholder="NXBK0001001"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white"
              >
                {editingId ? 'Save Changes' : 'Review & Save'}
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="h-44 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
        ) : beneficiaries.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
            <Users className="h-10 w-10 text-slate-400 mx-auto" />
            <h3 className="mt-3 font-display text-lg font-bold">No saved beneficiaries</h3>
            <p className="mt-1 text-sm text-slate-500">
              Add a payee with account number and IFSC code to enable quick beneficiary transfers.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {beneficiaries.map((b) => {
              const coolingActive = b.coolingOffUntil && Date.now() < toDate(b.coolingOffUntil).getTime();
              return (
                <div
                  key={b.beneficiaryId}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-start justify-between gap-4"
                >
                  <div>
                    <h3 className="font-display text-base font-bold text-[#102A43] dark:text-white">
                      {b.beneficiaryName}
                    </h3>
                    <div className="mt-1 font-mono text-xs text-slate-600 dark:text-slate-300">
                      {b.accountNumber} · IFSC {b.ifscCode}
                    </div>
                    <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {b.bankName}
                      {coolingActive ? ' · Cooling-off active' : ' · Ready for transfer'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(b)}
                      aria-label={`Edit ${b.beneficiaryName}`}
                      className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#2563EB]"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(b)}
                      aria-label={`Delete ${b.beneficiaryName}`}
                      className="p-2 rounded-lg text-slate-500 hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-[#DC2626]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmSaveOpen}
        title={editingId ? 'Confirm Beneficiary Update' : 'Confirm New Beneficiary'}
        description={`Save ${name} (${accountNumber}) with IFSC ${ifscCode}? A 2-minute security cooling-off window will apply before transfers.`}
        confirmLabel="Confirm Save"
        loading={busy}
        onConfirm={handleConfirmSave}
        onCancel={() => setConfirmSaveOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Beneficiary"
        description={`Remove ${deleteTarget?.beneficiaryName} from your saved payees?`}
        confirmLabel="Delete"
        variant="danger"
        loading={busy}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}
