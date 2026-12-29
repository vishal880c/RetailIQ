import {
  AlertTriangle,
  Award,
  BarChart3,
  Bell,
  Bot,
  BrainCircuit,
  Calculator,
  FileBarChart2,
  Gem,
  GitCompare,
  Home,
  Layers,
  LogOut,
  Megaphone,
  Package,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Store,
  TrendingUp,
  Upload,
  Users,
  X,
} from 'lucide-react';
import type { PageKey } from '../types';
import { MadeByVishal } from './MadeByVishal';

interface SidebarProps {
  activePage: PageKey;
  onNavigate: (page: PageKey) => void;
  collapsed: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onLogout: () => void;
  platformName: string;
  userRole: 'admin' | 'analyst' | 'customer';
  unreadCount?: number;
  onOpenStorefront?: () => void;
}

const NAV_GROUPS: Array<{
  title: string;
  items: Array<{ key: PageKey; label: string; icon: typeof Home }>;
}> = [
  {
    title: 'Core Analytics',
    items: [
      { key: 'dashboard', label: 'Dashboard', icon: Home },
      { key: 'customers', label: 'Customer Management', icon: Users },
      { key: 'upload', label: 'Dataset Upload', icon: Upload },
      { key: 'segmentation', label: 'Customer Segmentation', icon: Layers },
      { key: 'behavior', label: 'Behavior Analysis', icon: BarChart3 },
    ],
  },
  {
    title: 'AI/ML Intelligence',
    items: [
      { key: 'churn', label: 'Churn Prediction', icon: AlertTriangle },
      { key: 'recommendations', label: 'Product Recommendations', icon: ShoppingBag },
      { key: 'forecast', label: 'Sales Forecasting', icon: TrendingUp },
      { key: 'clv', label: 'Customer Lifetime Value', icon: Gem },
      { key: 'loyalty', label: 'Loyalty Score', icon: Award },
    ],
  },
  {
    title: 'Marketing & Tools',
    items: [
      { key: 'intelligence', label: 'Marketing Intelligence', icon: Sparkles },
      { key: 'chatbot', label: 'AI Chatbot', icon: Bot },
      { key: 'campaigns', label: 'Campaign Management', icon: Megaphone },
      { key: 'simulator', label: 'Marketing Simulator', icon: Calculator },
      { key: 'compare', label: 'Customer Comparison', icon: GitCompare },
    ],
  },
  {
    title: 'E-Commerce Store',
    items: [
      { key: 'products', label: 'Product Management', icon: Package },
      { key: 'orders', label: 'Order Management', icon: ShoppingCart },
    ],
  },
  {
    title: 'System',
    items: [
      { key: 'reports', label: 'Reports', icon: FileBarChart2 },
      { key: 'notifications', label: 'Notifications', icon: Bell },
      { key: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

export function Sidebar({
  activePage,
  onNavigate,
  collapsed,
  mobileOpen,
  onCloseMobile,
  onLogout,
  platformName,
  userRole,
  unreadCount = 0,
  onOpenStorefront,
}: SidebarProps) {
  const shortBrand = platformName.split(' ')[0] || 'RetailIQ';

  const handleNav = (key: PageKey) => {
    onNavigate(key);
    onCloseMobile();
  };

  const navContent = (isCollapsed: boolean) => (
    <div className="flex flex-col h-full bg-gradient-to-b from-[#172554] via-[#2E1065] to-[#1E0938] text-white select-none">
      {/* Brand header */}
      <div className="flex items-center justify-between h-[72px] px-5 shrink-0 border-b border-white/10">
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 rounded-lg min-w-0"
        >
          <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
            <BrainCircuit className="w-5 h-5 text-teal-300" />
          </div>
          {!isCollapsed && (
            <span className="font-display font-bold text-lg tracking-tight text-white truncate whitespace-nowrap">
              {shortBrand}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation links */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4" aria-label="Main navigation">
        {NAV_GROUPS.map((group) => {
          const items =
            group.title === 'System' && userRole === 'admin'
              ? [...group.items, { key: 'admin' as PageKey, label: 'Admin Panel', icon: ShieldCheck }]
              : group.items;

          return (
            <div key={group.title}>
              {!isCollapsed && (
                <div className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-indigo-200/55">
                  {group.title}
                </div>
              )}
              <div className="space-y-0.5">
                {items.map(({ key, label, icon: Icon }) => {
                  const active = activePage === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleNav(key)}
                      title={isCollapsed ? label : undefined}
                      className={`w-full flex items-center ${
                        isCollapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
                      } h-9 rounded-xl text-[13px] font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 ${
                        active
                          ? 'bg-gradient-to-r from-[#7C3AED]/95 to-[#4F46E5]/80 text-white shadow-[0_6px_16px_rgba(15,10,40,0.4)]'
                          : 'text-indigo-100/80 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          active ? 'text-teal-300' : 'text-indigo-200/75'
                        }`}
                      />
                      {!isCollapsed && (
                        <>
                          <span className="truncate whitespace-nowrap flex-1 text-left">{label}</span>
                          {key === 'notifications' && unreadCount > 0 && (
                            <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-mono font-semibold flex items-center justify-center">
                              {unreadCount > 99 ? '99+' : unreadCount}
                            </span>
                          )}
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Bottom storefront & logout controls */}
      <div className="p-3 border-t border-white/10 shrink-0 space-y-1">
        {onOpenStorefront && (
          <button
            type="button"
            onClick={onOpenStorefront}
            title={isCollapsed ? 'Open Storefront' : undefined}
            className={`w-full flex items-center ${
              isCollapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
            } h-9 rounded-xl text-[13px] font-medium text-teal-200 hover:text-white hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300`}
          >
            <Store className="w-4 h-4 shrink-0 text-teal-300" />
            {!isCollapsed && <span className="whitespace-nowrap">Open Storefront</span>}
          </button>
        )}
        <button
          type="button"
          onClick={onLogout}
          title={isCollapsed ? 'Logout' : undefined}
          className={`w-full flex items-center ${
            isCollapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
          } h-10 rounded-xl text-[13px] font-medium text-indigo-100/80 hover:text-white hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300`}
        >
          <LogOut className="w-4 h-4 shrink-0 text-indigo-200/80" />
          {!isCollapsed && <span className="whitespace-nowrap">Logout</span>}
        </button>
        <div className="pt-1.5">
          <MadeByVishal variant="sidebar" collapsed={isCollapsed} />
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden lg:block fixed inset-y-0 left-0 z-30 transition-[width] duration-200 ease-out shadow-[4px_0_24px_rgba(24,6,48,0.18)] ${
          collapsed ? 'w-[76px]' : 'w-[258px]'
        }`}
      >
        {navContent(collapsed)}
      </aside>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-[2px]"
            onClick={onCloseMobile}
          />
          <aside className="relative w-[272px] max-w-[85vw] h-full shadow-2xl z-10">
            {navContent(false)}
          </aside>
        </div>
      )}
    </>
  );
}
