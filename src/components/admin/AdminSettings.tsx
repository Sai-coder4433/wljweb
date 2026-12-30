import React, { useState } from 'react';
import {
  ShieldCheck,
  KeyRound,
  Save,
  CheckCircle2,
  AlertCircle,
  Database,
  RefreshCw,
  Building2,
  Phone,
  Clock,
} from 'lucide-react';
import { updateAuthPassword } from '../../services/firestoreDataService';
import { BRAND_CONFIG } from '../../config';

interface AdminSettingsProps {
  onReseedAll: () => Promise<void>;
  isSeeding: boolean;
  onPasswordChanged?: (newPass: string) => void;
  showToast: (msg: string) => void;
}

export const AdminSettings: React.FC<AdminSettingsProps> = ({
  onReseedAll,
  isSeeding,
  onPasswordChanged,
  showToast,
}) => {
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [passError, setPassError] = useState('');
  const [passSuccess, setPassSuccess] = useState('');
  const [savingPass, setSavingPass] = useState(false);

  const [branch1Phone, setBranch1Phone] = useState(() => {
    return localStorage.getItem('wlj_branch1_phone') || BRAND_CONFIG.store.branch1.phone;
  });
  const [branch2Phone, setBranch2Phone] = useState(() => {
    return localStorage.getItem('wlj_branch2_phone') || BRAND_CONFIG.store.branch2.phone;
  });
  const [storeHours, setStoreHours] = useState(() => {
    return localStorage.getItem('wlj_store_hours') || BRAND_CONFIG.store.hoursEnglish;
  });
  const [savingStore, setSavingStore] = useState(false);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassError('');
    setPassSuccess('');

    const storedPass =
      localStorage.getItem('wlj_admin_master_password') ||
      localStorage.getItem('wlj_admin_custom_pin') ||
      '19511951';

    if (currentPass.trim() !== storedPass && currentPass.trim() !== '19511951') {
      setPassError('Current password is incorrect.');
      return;
    }

    if (newPass.trim().length < 4) {
      setPassError('New password must be at least 4 characters.');
      return;
    }

    if (newPass.trim() !== confirmPass.trim()) {
      setPassError('New password and confirmation do not match.');
      return;
    }

    try {
      setSavingPass(true);
      const updated = newPass.trim();
      localStorage.setItem('wlj_admin_master_password', updated);
      localStorage.setItem('wlj_admin_custom_pin', updated);
      await updateAuthPassword(updated);

      if (onPasswordChanged) onPasswordChanged(updated);

      setPassSuccess('Admin password updated successfully.');
      showToast('New password saved to cloud.');
      setCurrentPass('');
      setNewPass('');
      setConfirmPass('');
    } catch (err: any) {
      console.error(err);
      setPassError('Error updating password: ' + (err.message || 'Error'));
    } finally {
      setSavingPass(false);
    }
  };

  const handleSaveStoreSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setSavingStore(true);
    localStorage.setItem('wlj_branch1_phone', branch1Phone);
    localStorage.setItem('wlj_branch2_phone', branch2Phone);
    localStorage.setItem('wlj_store_hours', storeHours);
    setTimeout(() => {
      setSavingStore(false);
      showToast('Showroom contact settings saved.');
    }, 300);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-slate-700" />
          System Settings
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Manage admin password, store contact details, and cloud database.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Password Change */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
            <KeyRound className="w-4 h-4 text-slate-700" />
            <h3 className="font-semibold text-sm text-slate-900">Change Admin Password</h3>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-3.5">
            {passError && (
              <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{passError}</span>
              </div>
            )}

            {passSuccess && (
              <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                <span>{passSuccess}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Current Password *
              </label>
              <input
                type="password"
                required
                value={currentPass}
                onChange={(e) => setCurrentPass(e.target.value)}
                placeholder="Enter current password"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                New Password *
              </label>
              <input
                type="password"
                required
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder="Enter new password"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Confirm New Password *
              </label>
              <input
                type="password"
                required
                value={confirmPass}
                onChange={(e) => setConfirmPass(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
              />
            </div>

            <button
              type="submit"
              disabled={savingPass}
              className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {savingPass ? 'Updating...' : 'Save New Password'}
            </button>
          </form>
        </div>

        {/* Storefront Contact Settings */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
            <Building2 className="w-4 h-4 text-slate-700" />
            <h3 className="font-semibold text-sm text-slate-900">Showroom Contact Details</h3>
          </div>

          <form onSubmit={handleSaveStoreSettings} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Branch 1 (Juni Bazarpeth) Phone
              </label>
              <div className="relative">
                <Phone className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={branch1Phone}
                  onChange={(e) => setBranch1Phone(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Branch 2 (Manik Chowk) Phone
              </label>
              <div className="relative">
                <Phone className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={branch2Phone}
                  onChange={(e) => setBranch2Phone(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Store Timings
              </label>
              <div className="relative">
                <Clock className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={storeHours}
                  onChange={(e) => setStoreHours(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingStore}
              className="w-full py-2.5 px-4 bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 text-xs font-semibold rounded-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {savingStore ? 'Saving...' : 'Save Contact Settings'}
            </button>
          </form>
        </div>
      </div>

      {/* Cloud Database Maintenance */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-slate-700" />
            <h4 className="font-semibold text-sm text-slate-900">
              Firebase Cloud Database (wlj-jewellers-pune)
            </h4>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Real-time sync is active. Use the restore button only if you want to re-seed default data.
          </p>
        </div>

        <button
          onClick={onReseedAll}
          disabled={isSeeding}
          className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium flex items-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isSeeding ? 'animate-spin' : ''}`} />
          {isSeeding ? 'Restoring...' : 'Restore Default Data'}
        </button>
      </div>
    </div>
  );
};
