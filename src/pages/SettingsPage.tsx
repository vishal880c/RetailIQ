import { useEffect, useState, type FormEvent } from 'react';
import { Bell, CheckCircle2, KeyRound, Loader2, LogOut, RefreshCw, UserCheck } from 'lucide-react';
import { ErrorBanner } from '../components/LoadingState';
import { apiRequest } from '../lib/api';
import type { AppSettings, User } from '../types';

interface SettingsPageProps {
  darkMode: boolean;
  onToggleDark: () => void;
  onSettingsUpdated: (settings: AppSettings) => void;
  onDataChanged: () => void;
  user: User;
  onUserUpdated: (user: User) => void;
  onLogout: () => void;
}

export function SettingsPage({
  darkMode,
  onToggleDark,
  onSettingsUpdated,
  onDataChanged,
  user,
  onUserUpdated,
  onLogout,
}: SettingsPageProps) {
  const [form, setForm] = useState<AppSettings>({
    platformName: 'RetailIQ Intelligence',
    organization: 'Retail Analytics Lab',
    currency: 'INR',
    activeThresholdDays: 60,
    defaultClusters: 6,
    notifyNewCustomer: true,
    notifyHighChurn: true,
    notifyHighValue: true,
    notifyDataset: true,
  });
  const [profileName, setProfileName] = useState(user.name);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPass, setSavingPass] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ settings: AppSettings }>('/api/settings')
      .then((res) => setForm(res.settings))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load settings.'))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ settings: AppSettings }>('/api/settings', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      setForm(res.settings);
      onSettingsUpdated(res.settings);
      onDataChanged();
      setNotice('Settings saved and customer segments recalculated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ user: User }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ name: profileName }),
      });
      onUserUpdated(res.user);
      setNotice('Profile name updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    setSavingPass(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest('/api/auth/password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setNotice('Password changed successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to change password.');
    } finally {
      setSavingPass(false);
    }
  };

  const handleResetDataset = async () => {
    setResetting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ restored: number }>('/api/customers/reset-sample', {
        method: 'POST',
      });
      onDataChanged();
      setNotice(
        `Restored synthetic retail dataset (${res.restored} customer profiles) and re-ran K-Means++.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to restore sample dataset.');
    } finally {
      setResetting(false);
    }
  };

  if (loading) {
    return (
      <div className="h-64 rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 animate-pulse" />
    );
  }

  return (
    <div className="max-w-4xl space-y-6">
      {error && <ErrorBanner message={error} />}
      {notice && (
        <div className="flex items-center gap-2.5 rounded-xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 px-4 py-3 text-sm text-teal-900 dark:text-teal-200">
          <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Admin Profile & Password */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleSaveProfile}
          className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6 shadow-[0_4px_20px_rgba(30,27,75,0.04)] space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <UserCheck className="w-5 h-5 text-[#4C1D95] dark:text-teal-300" />
            <h2 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white">
              Edit Profile
            </h2>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Display Name
            </label>
            <input
              type="text"
              required
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Email Address
            </label>
            <input
              type="email"
              disabled
              value={user.email}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 text-sm text-slate-500"
            />
          </div>
          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-slate-500 capitalize">Role: {user.role}</span>
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 h-9 px-4 rounded-xl bg-[#312E81] hover:bg-[#1E1B4B] disabled:opacity-60 text-white text-xs font-medium"
            >
              {savingProfile && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Update Profile
            </button>
          </div>
        </form>

        <form
          onSubmit={handleChangePassword}
          className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6 shadow-[0_4px_20px_rgba(30,27,75,0.04)] space-y-3"
        >
          <div className="flex items-center gap-2.5">
            <KeyRound className="w-5 h-5 text-[#4C1D95] dark:text-teal-300" />
            <h2 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white">
              Change Password
            </h2>
          </div>
          {user.authProvider === 'google' ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 pt-2">
              Your account uses Google Sign-In. Password changes are managed securely through your Google account.
            </p>
          ) : (
            <>
              <input
                type="password"
                required
                placeholder="Current password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm text-slate-900 dark:text-white"
              />
              <input
                type="password"
                required
                minLength={6}
                placeholder="New password (min 6 chars)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm text-slate-900 dark:text-white"
              />
              <input
                type="password"
                required
                minLength={6}
                placeholder="Confirm new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm text-slate-900 dark:text-white"
              />
              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={savingPass}
                  className="inline-flex items-center gap-2 h-9 px-4 rounded-xl bg-[#4C1D95] hover:bg-[#3B0764] disabled:opacity-60 text-white text-xs font-medium"
                >
                  {savingPass && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Update Password
                </button>
              </div>
            </>
          )}
        </form>
      </div>

      {/* Platform & Notification Preferences */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6 shadow-[0_4px_20px_rgba(30,27,75,0.04)] space-y-5"
      >
        <div>
          <h2 className="font-display text-lg font-bold text-[#1E1B4B] dark:text-white">
            Platform &amp; ML Configuration
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Customize display currency (default INR), active customer window, and K-Means++ defaults.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Platform Name
            </label>
            <input
              type="text"
              required
              value={form.platformName}
              onChange={(e) => setForm({ ...form, platformName: e.target.value })}
              className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Organization / Department
            </label>
            <input
              type="text"
              required
              value={form.organization}
              onChange={(e) => setForm({ ...form, organization: e.target.value })}
              className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Display Currency
            </label>
            <select
              value={form.currency}
              onChange={(e) =>
                setForm({ ...form, currency: e.target.value as AppSettings['currency'] })
              }
              className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm text-slate-900 dark:text-white"
            >
              <option value="INR">INR (₹) — Default</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Active Customer Window (Days)
            </label>
            <input
              type="number"
              min={7}
              max={365}
              value={form.activeThresholdDays}
              onChange={(e) =>
                setForm({ ...form, activeThresholdDays: Number(e.target.value) })
              }
              className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Default K-Means Clusters (K)
            </label>
            <select
              value={form.defaultClusters}
              onChange={(e) => setForm({ ...form, defaultClusters: Number(e.target.value) })}
              className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm font-mono text-slate-900 dark:text-white"
            >
              {[2, 3, 4, 5, 6, 7, 8].map((k) => (
                <option key={k} value={k}>K = {k} clusters</option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={onToggleDark}
              className="w-full h-10 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
            >
              Appearance: {darkMode ? 'Dark Mode' : 'Light Mode'}
            </button>
          </div>
        </div>

        {/* Notification toggles */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 mb-3">
            <Bell className="w-4 h-4 text-[#4C1D95] dark:text-teal-300" />
            <h3 className="text-sm font-semibold text-[#1E1B4B] dark:text-white">
              Notification Preferences
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            {(
              [
                ['notifyNewCustomer', 'New Customer Added Alerts'],
                ['notifyHighValue', 'High-Value Customer Detected'],
                ['notifyHighChurn', 'High Churn Risk Alerts'],
                ['notifyDataset', 'Dataset Upload & Validation Alerts'],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
              >
                <input
                  type="checkbox"
                  checked={Boolean(form[key])}
                  onChange={(e) => setForm({ ...form, [key]: e.target.checked })}
                  className="rounded border-slate-300 text-purple-700 focus:ring-purple-500"
                />
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{label}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#4C1D95] hover:bg-[#3B0764] disabled:opacity-60 text-white text-sm font-medium"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Save Settings
          </button>
        </div>
      </form>

      <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6 shadow-[0_4px_20px_rgba(30,27,75,0.04)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white">
            Restore Synthetic Retail Dataset (520 Customers)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Re-seed SQLite with the realistic 520-customer dataset, historical transactions, and recompute K-Means++, RFM, Churn, and CLV models.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={resetting}
            onClick={handleResetDataset}
            className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            {resetting ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            Reset Data
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl border border-rose-200 dark:border-rose-800 text-sm font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </div>
    </div>
  );
}
