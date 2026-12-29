import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Bell, Menu, Moon, PanelLeftClose, PanelLeftOpen, Search, Store, Sun } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { AppNotification, PageKey, User } from '../types';

interface TopbarProps {
  activePage: PageKey;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onOpenMobile: () => void;
  darkMode: boolean;
  onToggleDark: () => void;
  user: User;
  globalSearch: string;
  onGlobalSearchChange: (q: string) => void;
  onGlobalSearchSubmit: () => void;
  onNavigate: (page: PageKey) => void;
  unreadCount: number;
  onNotificationsRead: () => void;
  onOpenStorefront?: () => void;
}

const PAGE_TITLES: Record<PageKey, string> = {
  dashboard: 'Executive Dashboard',
  customers: 'Customer Management',
  upload: 'Dataset Upload & Quality',
  segmentation: 'Customer Segmentation',
  behavior: 'Behavior Analysis',
  churn: 'Churn Prediction',
  recommendations: 'Product Recommendations',
  forecast: 'Sales & Revenue Forecasting',
  clv: 'Customer Lifetime Value',
  loyalty: 'Loyalty Score Rankings',
  intelligence: 'Marketing Intelligence',
  chatbot: 'AI Analytics Chatbot',
  campaigns: 'Campaign Management',
  simulator: 'What-If Simulator',
  compare: 'Customer Comparison',
  reports: 'Reports & Exports',
  notifications: 'Notifications Center',
  settings: 'Admin Settings',
  admin: 'Admin Panel',
  products: 'Product Management',
  orders: 'Order Management',
};

export function Topbar({
  activePage,
  collapsed,
  onToggleCollapse,
  onOpenMobile,
  darkMode,
  onToggleDark,
  user,
  globalSearch,
  onGlobalSearchChange,
  onGlobalSearchSubmit,
  onNavigate,
  unreadCount,
  onNotificationsRead,
  onOpenStorefront,
}: TopbarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [recentNotifs, setRecentNotifs] = useState<AppNotification[]>([]);
  const bellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleToggleBell = () => {
    const next = !bellOpen;
    setBellOpen(next);
    if (next) {
      apiRequest<{ notifications: AppNotification[] }>('/api/notifications')
        .then((res) => setRecentNotifs(res.notifications.slice(0, 6)))
        .catch(() => {});
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await apiRequest('/api/notifications/read-all', { method: 'POST' });
      setRecentNotifs((list) => list.map((n) => ({ ...n, isRead: true })));
      onNotificationsRead();
    } catch {
      // ignore
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onGlobalSearchSubmit();
  };

  return (
    <header className="sticky top-0 z-20 h-[72px] bg-white/90 dark:bg-[#0F1523]/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobile}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:inline-flex p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          {collapsed ? (
            <PanelLeftOpen className="w-5 h-5" />
          ) : (
            <PanelLeftClose className="w-5 h-5" />
          )}
        </button>

        <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#1E1B4B] dark:text-white truncate whitespace-nowrap">
          {PAGE_TITLES[activePage]}
        </h1>
      </div>

      <form
        onSubmit={handleSubmit}
        className="hidden md:flex items-center flex-1 max-w-sm relative"
      >
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
        <input
          type="search"
          value={globalSearch}
          onChange={(e) => onGlobalSearchChange(e.target.value)}
          placeholder="Search customers, ID, category..."
          className="w-full h-10 pl-10 pr-4 rounded-full bg-[#F4F3FA] dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/70 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:border-purple-500 transition-colors"
        />
      </form>

      <div className="flex items-center gap-2.5 shrink-0">
        {onOpenStorefront && (
          <button
            type="button"
            onClick={onOpenStorefront}
            className="hidden sm:inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-purple-200 dark:border-purple-800 bg-purple-50 dark:bg-purple-900/30 px-3 h-10 text-xs font-semibold text-[#4C1D95] dark:text-purple-200 hover:bg-purple-100 dark:hover:bg-purple-900/50 transition-colors"
          >
            <Store className="w-4 h-4" />
            Storefront
          </button>
        )}
        {/* Notifications dropdown */}
        <div className="relative" ref={bellRef}>
          <button
            type="button"
            onClick={handleToggleBell}
            aria-label="Open notifications"
            className="relative inline-flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:text-purple-700 dark:hover:text-teal-300 hover:border-purple-300 dark:hover:border-purple-600 transition-colors"
          >
            <Bell className="w-[18px] h-[18px]" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-mono font-semibold flex items-center justify-center shadow-sm">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          {bellOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden z-40">
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <span className="font-display font-bold text-sm text-[#1E1B4B] dark:text-white">
                  Notifications
                </span>
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="text-xs font-medium text-purple-700 dark:text-teal-300 hover:underline"
                >
                  Mark all read
                </button>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/70">
                {recentNotifs.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    No notifications yet.
                  </div>
                ) : (
                  recentNotifs.map((n) => (
                    <div
                      key={n.id}
                      className={`px-4 py-3 text-left ${
                        n.isRead ? 'opacity-70' : 'bg-purple-50/40 dark:bg-purple-950/20'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white">
                          {n.title}
                        </span>
                        <span
                          className={`w-2 h-2 rounded-full mt-1 shrink-0 ${
                            n.severity === 'alert'
                              ? 'bg-rose-500'
                              : n.severity === 'warning'
                              ? 'bg-amber-500'
                              : n.severity === 'success'
                              ? 'bg-teal-500'
                              : 'bg-indigo-500'
                          }`}
                        />
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                        {n.message}
                      </p>
                    </div>
                  ))
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setBellOpen(false);
                  onNavigate('notifications');
                }}
                className="w-full py-2.5 text-center text-xs font-medium text-[#4C1D95] dark:text-teal-300 bg-slate-50 dark:bg-slate-900/60 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                View all notifications
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleDark}
          aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:text-purple-700 dark:hover:text-teal-300 hover:border-purple-300 dark:hover:border-purple-600 transition-colors"
        >
          {darkMode ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
        </button>

        <div className="hidden sm:flex items-center gap-3 pl-3 border-l border-slate-200 dark:border-slate-800">
          <div className="text-right leading-tight">
            <div className="text-sm font-semibold text-slate-900 dark:text-white whitespace-nowrap max-w-[140px] truncate">
              {user.name}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 capitalize whitespace-nowrap">
              {user.role} account
            </div>
          </div>
          {!imgFailed ? (
            <img
              src={user.avatarUrl || '/src/assets/images/avatar_admin_profile_1798196708492.jpg'}
              alt={user.name}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-10 h-10 rounded-full object-cover ring-2 ring-purple-200 dark:ring-purple-800 shrink-0"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-[#312E81] text-white font-display font-semibold text-sm flex items-center justify-center shrink-0">
              {user.name.slice(0, 2).toUpperCase()}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
