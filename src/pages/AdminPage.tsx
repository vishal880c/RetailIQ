import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Layers,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { DashboardSkeleton, ErrorBanner } from '../components/LoadingState';
import { apiRequest, formatDate, formatNumber } from '../lib/api';
import type { AdminOverview, PageKey, User } from '../types';

interface AdminPageProps {
  currentUser: User;
  onNavigate: (page: PageKey) => void;
  onDataChanged: () => void;
  refreshKey: number;
}

export function AdminPage({
  currentUser,
  onNavigate,
  onDataChanged,
  refreshKey,
}: AdminPageProps) {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [resetting, setResetting] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, us] = await Promise.all([
        apiRequest<AdminOverview>('/api/admin/overview'),
        apiRequest<{ users: User[] }>('/api/admin/users'),
      ]);
      setOverview(ov);
      setUsers(us.users);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin panel.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [refreshKey]);

  if (currentUser.role !== 'admin') {
    return (
      <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 p-10 text-center max-w-lg mx-auto my-10">
        <ShieldCheck className="w-10 h-10 text-slate-400 mx-auto mb-3" />
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Administrator Access Required
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
          Your current account ({currentUser.email}) is signed in as an Analyst. Ask an Admin to upgrade your role to access user management.
        </p>
      </div>
    );
  }

  if (loading) return <DashboardSkeleton />;
  if (error || !overview) {
    return <ErrorBanner message={error || 'Admin overview unavailable.'} onRetry={load} />;
  }

  const handleRoleChange = async (userId: number, role: 'admin' | 'analyst') => {
    setBusyId(userId);
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ users: User[] }>(`/api/admin/users/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      setUsers(res.users);
      setNotice(`Updated user role to ${role === 'admin' ? 'Admin' : 'Analyst'}.`);
      const ov = await apiRequest<AdminOverview>('/api/admin/overview');
      setOverview(ov);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update role.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteUser = async (userId: number) => {
    setBusyId(userId);
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ users: User[] }>(`/api/admin/users/${userId}`, {
        method: 'DELETE',
      });
      setUsers(res.users);
      setConfirmDeleteId(null);
      setNotice('User account removed.');
      const ov = await apiRequest<AdminOverview>('/api/admin/overview');
      setOverview(ov);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove user.');
    } finally {
      setBusyId(null);
    }
  };

  const handleResetDataset = async () => {
    setResetting(true);
    setNotice(null);
    setError(null);
    try {
      const res = await apiRequest<{ restored: number }>('/api/customers/reset-sample', {
        method: 'POST',
      });
      onDataChanged();
      await load();
      setNotice(`Synthetic retail dataset restored (${res.restored} customer records) and re-segmented.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset dataset.');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      {notice && (
        <div className="flex items-center gap-2.5 rounded-xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 px-4 py-3 text-sm text-teal-900 dark:text-teal-200">
          <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Admin KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="rounded-2xl bg-gradient-to-br from-[#5B1493] to-[#3B0764] p-5 text-white shadow-[0_10px_28px_rgba(76,29,149,0.22)]">
          <div className="text-xs text-purple-200">Registered Accounts</div>
          <div className="mt-1.5 font-mono text-3xl font-semibold tabular-nums">
            {formatNumber(overview.users.total)}
          </div>
          <div className="mt-1 text-xs text-purple-100/80 tabular-nums">
            {overview.users.admins} admin · {overview.users.analysts} analyst
          </div>
        </div>

        <div className="rounded-2xl bg-[#F3EEFC] dark:bg-[#1B1732] p-5">
          <div className="text-xs font-medium text-[#5B21B6] dark:text-purple-300">
            Google Sign-In Accounts
          </div>
          <div className="mt-1.5 font-mono text-3xl font-semibold text-[#1E1B4B] dark:text-white tabular-nums">
            {formatNumber(overview.users.googleUsers)}
          </div>
          <div className="mt-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
            {overview.users.activeSessions} active sessions
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">SQLite Records</div>
          <div className="mt-1.5 font-mono text-3xl font-semibold text-[#1E1B4B] dark:text-white tabular-nums">
            {formatNumber(overview.database.customers)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {formatNumber(overview.database.transactions)} transactions · {overview.database.campaigns} campaigns
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Latest ML Model</div>
          <div className="mt-1.5 font-mono text-3xl font-semibold text-teal-600 dark:text-teal-400 tabular-nums">
            {overview.latestMlRun ? overview.latestMlRun.silhouette_score.toFixed(3) : '—'}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {overview.latestMlRun
              ? `K=${overview.latestMlRun.k} · ${overview.database.mlRuns} total runs`
              : 'No runs recorded'}
          </div>
        </div>
      </div>

      {/* Quick Admin Actions */}
      <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white">
            Admin Quick Actions
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Manage dataset integrity, re-run clustering, or configure global workspace defaults
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('segmentation')}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#F3EEFC] dark:bg-purple-950/60 text-[#4C1D95] dark:text-purple-200 text-xs font-medium hover:bg-purple-200/80 dark:hover:bg-purple-900/60 transition-colors"
          >
            <Layers className="w-3.5 h-3.5" />
            ML Segmentation
          </button>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <Database className="w-3.5 h-3.5" />
            Workspace Settings
          </button>
          <button
            type="button"
            disabled={resetting}
            onClick={handleResetDataset}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#4C1D95] hover:bg-[#3B0764] disabled:opacity-60 text-white text-xs font-medium transition-colors"
          >
            {resetting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            Restore Sample Dataset
          </button>
        </div>
      </div>

      {/* User Management Table */}
      <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 shadow-[0_4px_20px_rgba(30,27,75,0.04)] overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Users className="w-4 h-4 text-[#5B1493] dark:text-teal-300" />
            <h2 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white">
              User &amp; Role Management
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {users.length} accounts
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="bg-slate-50/90 dark:bg-slate-800/60 text-xs text-slate-600 dark:text-slate-400 border-b border-slate-200/80 dark:border-slate-800">
                <th className="py-3 px-5 font-medium">Account</th>
                <th className="py-3 px-5 font-medium">Email</th>
                <th className="py-3 px-5 font-medium">Sign-In Method</th>
                <th className="py-3 px-5 font-medium">Role</th>
                <th className="py-3 px-5 font-medium">Joined</th>
                <th className="py-3 px-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {users.map((u) => {
                const isSelf = u.id === currentUser.id;
                return (
                  <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-5">
                      <div className="flex items-center gap-3">
                        {u.avatarUrl ? (
                          <img
                            src={u.avatarUrl}
                            alt={u.name}
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 rounded-full object-cover shrink-0"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-purple-100 dark:bg-purple-950 text-[#4C1D95] dark:text-purple-200 text-xs font-semibold flex items-center justify-center shrink-0">
                            {u.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="font-medium text-slate-900 dark:text-white whitespace-nowrap">
                          {u.name}
                          {isSelf && (
                            <span className="ml-1.5 text-xs font-normal text-slate-400">(you)</span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {u.email}
                    </td>
                    <td className="py-3 px-5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {u.authProvider === 'google' ? 'Google Account' : 'Email & Password'}
                    </td>
                    <td className="py-3 px-5 whitespace-nowrap">
                      <select
                        aria-label={`Role for ${u.name}`}
                        disabled={busyId === u.id}
                        value={u.role}
                        onChange={(e) =>
                          handleRoleChange(u.id, e.target.value as 'admin' | 'analyst')
                        }
                        className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-100 disabled:opacity-50"
                      >
                        <option value="admin">Admin</option>
                        <option value="analyst">Analyst</option>
                      </select>
                    </td>
                    <td className="py-3 px-5 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {formatDate(u.createdAt)}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      {isSelf ? (
                        <span className="text-xs text-slate-400">Active session</span>
                      ) : confirmDeleteId === u.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === u.id}
                            onClick={() => handleDeleteUser(u.id)}
                            className="px-2.5 py-1 text-xs rounded-lg bg-rose-600 text-white hover:bg-rose-700"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(u.id)}
                          aria-label={`Remove ${u.name}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
