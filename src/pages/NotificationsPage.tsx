import { useEffect, useState } from 'react';
import { Bell, CheckCheck, CheckCircle2, Trash2 } from 'lucide-react';
import { DashboardSkeleton, ErrorBanner } from '../components/LoadingState';
import { apiRequest } from '../lib/api';
import type { AppNotification } from '../types';

interface NotificationsPageProps {
  refreshKey: number;
  onUpdated: () => void;
}

const SEVERITY_STYLES: Record<AppNotification['severity'], string> = {
  alert: 'border-l-4 border-l-rose-500 bg-rose-50/30 dark:bg-rose-950/15',
  warning: 'border-l-4 border-l-amber-500 bg-amber-50/30 dark:bg-amber-950/15',
  success: 'border-l-4 border-l-teal-500 bg-teal-50/30 dark:bg-teal-950/15',
  info: 'border-l-4 border-l-indigo-500 bg-indigo-50/20 dark:bg-indigo-950/15',
};

export function NotificationsPage({ refreshKey, onUpdated }: NotificationsPageProps) {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ notifications: AppNotification[] }>('/api/notifications');
      setItems(res.notifications);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [refreshKey]);

  const handleMarkAllRead = async () => {
    try {
      await apiRequest('/api/notifications/read-all', { method: 'POST' });
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      onUpdated();
    } catch {
      // ignore
    }
  };

  const handleMarkRead = async (id: number) => {
    try {
      await apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' });
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      onUpdated();
    } catch {
      // ignore
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiRequest(`/api/notifications/${id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((n) => n.id !== id));
      onUpdated();
    } catch {
      // ignore
    }
  };

  if (loading) return <DashboardSkeleton />;
  if (error) return <ErrorBanner message={error} onRetry={load} />;

  const visible = filter === 'unread' ? items.filter((n) => !n.isRead) : items;
  const unreadCount = items.filter((n) => !n.isRead).length;

  return (
    <div className="max-w-4xl space-y-5">
      <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#F3EEFC] dark:bg-purple-950/60 text-[#4C1D95] dark:text-teal-300 flex items-center justify-center">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-[#1E1B4B] dark:text-white">
              Notifications &amp; Event Log
            </h2>
            <p className="text-xs text-slate-500">
              {unreadCount} unread alert{unreadCount === 1 ? '' : 's'} across customers, uploads, ML runs, and campaigns
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              filter === 'all' ? 'bg-[#4C1D95] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            All ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('unread')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              filter === 'unread' ? 'bg-[#4C1D95] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            Unread ({unreadCount})
          </button>
          <button
            type="button"
            disabled={unreadCount === 0}
            onClick={handleMarkAllRead}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 disabled:opacity-40"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            Mark all read
          </button>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-12 text-center text-sm text-slate-500">
          No notifications to show.
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((n) => (
            <div
              key={n.id}
              className={`rounded-2xl border border-slate-200/70 dark:border-slate-800 p-4 flex items-start justify-between gap-4 ${
                SEVERITY_STYLES[n.severity]
              } ${n.isRead ? 'opacity-70' : ''}`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-display text-sm font-bold text-[#1E1B4B] dark:text-white">
                    {n.title}
                  </span>
                  {!n.isRead && (
                    <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                  )}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  {n.message}
                </p>
                <div className="text-[11px] font-mono text-slate-400 mt-1.5">
                  {new Date(n.createdAt).toLocaleString()}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(n.id)}
                    title="Mark read"
                    className="p-1.5 rounded-lg text-slate-500 hover:text-teal-600 hover:bg-white/60 dark:hover:bg-slate-800"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDelete(n.id)}
                  title="Delete notification"
                  className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-white/60 dark:hover:bg-slate-800"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
