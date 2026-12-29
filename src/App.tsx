import { useCallback, useEffect, useState } from 'react';
import { useClerk } from '@clerk/react';
import { Sidebar } from './components/Sidebar';
import { Topbar } from './components/Topbar';
import { apiRequest, getAuthToken, setAuthToken, setUnauthorizedHandler } from './lib/api';
import { registerClerkSignOut, signOutGoogle } from './lib/firebaseAuth';

const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined;

function ClerkSignOutBridge() {
  const { signOut } = useClerk();
  useEffect(() => {
    registerClerkSignOut(async () => {
      await signOut({ redirectUrl: window.location.origin });
    });
    return () => registerClerkSignOut(null);
  }, [signOut]);
  return null;
}
import { AdminOrdersPage } from './pages/AdminOrdersPage';
import { AdminPage } from './pages/AdminPage';
import { AdminProductsPage } from './pages/AdminProductsPage';
import { AuthPage } from './pages/AuthPage';
import { BehaviorPage } from './pages/BehaviorPage';
import { CampaignsPage } from './pages/CampaignsPage';
import { ChatbotPage } from './pages/ChatbotPage';
import { ChurnPage } from './pages/ChurnPage';
import { ClvPage } from './pages/ClvPage';
import { ComparisonPage } from './pages/ComparisonPage';
import { CustomersPage } from './pages/CustomersPage';
import { DashboardPage } from './pages/DashboardPage';
import { ForecastPage } from './pages/ForecastPage';
import { IntelligencePage } from './pages/IntelligencePage';
import { LoyaltyPage } from './pages/LoyaltyPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { RecommendationsPage } from './pages/RecommendationsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SegmentationPage } from './pages/SegmentationPage';
import { SettingsPage } from './pages/SettingsPage';
import { SimulatorPage } from './pages/SimulatorPage';
import { UploadPage } from './pages/UploadPage';
import { StorefrontApp } from './shop/StorefrontApp';
import type { AppSettings, Campaign, PageKey, SegmentName, User } from './types';

export default function App() {
  const [viewMode, setViewMode] = useState<'shop' | 'admin'>('shop');
  const [user, setUser] = useState<User | null>(null);
  const [activePage, setActivePage] = useState<PageKey>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [compareCustomerId, setCompareCustomerId] = useState<string | undefined>(undefined);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('retailiq_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [settings, setSettings] = useState<AppSettings>({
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

  const [campaignPrefill, setCampaignPrefill] = useState<{
    segment: SegmentName;
    channel: Campaign['channel'];
    message: string;
  } | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('retailiq_theme', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage failures
    }
  }, [darkMode]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setAuthToken(null);
      setUser(null);
    });
    const savedToken = getAuthToken();
    if (savedToken) {
      apiRequest<{ user: User }>('/api/auth/me')
        .then((res) => {
          setUser(res.user);
          setViewMode(res.user.role === 'customer' ? 'shop' : 'admin');
        })
        .catch(() => {
          setAuthToken(null);
        });
    }
    return () => setUnauthorizedHandler(null);
  }, []);

  const refreshUnread = useCallback(() => {
    if (!user) return;
    apiRequest<{ unreadCount: number }>('/api/notifications')
      .then((res) => setUnreadCount(res.unreadCount))
      .catch(() => {
        // Keep last count
      });
  }, [user]);

  useEffect(() => {
    if (!user) return;
    apiRequest<{ settings: AppSettings }>('/api/settings')
      .then((res) => setSettings(res.settings))
      .catch(() => {
        // Keep defaults on transient error
      });
    refreshUnread();
  }, [user, refreshKey, refreshUnread]);

  const handleAuthenticated = useCallback(
    (nextUser: User, token: string, openAdmin = false) => {
      setAuthToken(token);
      setUser(nextUser);
      setActivePage(openAdmin && nextUser.role === 'admin' ? 'admin' : 'dashboard');
    },
    []
  );

  const handleLogout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Proceed with client logout regardless
    }
    await signOutGoogle();
    setAuthToken(null);
    setUser(null);
    setGlobalSearch('');
    setUnreadCount(0);
  }, []);

  const triggerRefresh = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  const handleLaunchCampaign = useCallback(
    (segment: SegmentName, channel: Campaign['channel'], message: string) => {
      setCampaignPrefill({ segment, channel, message });
      setActivePage('campaigns');
    },
    []
  );

  const handleClearPrefill = useCallback(() => {
    setCampaignPrefill(null);
  }, []);

  const handleCompareCustomer = useCallback((customerId: string) => {
    setCompareCustomerId(customerId);
    setActivePage('compare');
  }, []);

  if (!user) {
    return (
      <div className="relative">
        {clerkPublishableKey && <ClerkSignOutBridge />}
        <AuthPage
          onAuthenticated={handleAuthenticated}
          onCustomerLogin={(customerUser, token) => {
            setAuthToken(token);
            setUser(customerUser);
            setViewMode('shop');
          }}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((d) => !d)}
        />
      </div>
    );
  }

  if (viewMode === 'shop') {
    return (
      <>
        {clerkPublishableKey && <ClerkSignOutBridge />}
        <StorefrontApp
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode((d) => !d)}
          onOpenAdmin={() => setViewMode('admin')}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F6FB] dark:bg-[#0B0F1A] text-[#171530] dark:text-slate-100">
      {clerkPublishableKey && <ClerkSignOutBridge />}
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onLogout={handleLogout}
        platformName={settings.platformName}
        userRole={user.role}
        unreadCount={unreadCount}
        onOpenStorefront={() => setViewMode('shop')}
      />

      <div
        className={`flex flex-col min-h-screen transition-[padding-left] duration-200 ease-out ${
          sidebarCollapsed ? 'lg:pl-[76px]' : 'lg:pl-[258px]'
        }`}
      >
        <Topbar
          activePage={activePage}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          onOpenMobile={() => setMobileOpen(true)}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((d) => !d)}
          user={user}
          globalSearch={globalSearch}
          onGlobalSearchChange={setGlobalSearch}
          onGlobalSearchSubmit={() => setActivePage('customers')}
          onNavigate={setActivePage}
          unreadCount={unreadCount}
          onNotificationsRead={refreshUnread}
          onOpenStorefront={() => setViewMode('shop')}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {activePage === 'dashboard' && (
            <DashboardPage
              darkMode={darkMode}
              onNavigate={setActivePage}
              refreshKey={refreshKey}
            />
          )}
          {activePage === 'customers' && (
            <CustomersPage
              currency={settings.currency}
              initialSearch={globalSearch}
              refreshKey={refreshKey}
              onDataChanged={triggerRefresh}
              onCompareCustomer={handleCompareCustomer}
            />
          )}
          {activePage === 'upload' && (
            <UploadPage onDataChanged={triggerRefresh} onNavigate={setActivePage} />
          )}
          {activePage === 'segmentation' && (
            <SegmentationPage
              darkMode={darkMode}
              currency={settings.currency}
              onDataChanged={triggerRefresh}
            />
          )}
          {activePage === 'behavior' && (
            <BehaviorPage
              darkMode={darkMode}
              currency={settings.currency}
              refreshKey={refreshKey}
            />
          )}
          {activePage === 'churn' && (
            <ChurnPage darkMode={darkMode} refreshKey={refreshKey} />
          )}
          {activePage === 'recommendations' && (
            <RecommendationsPage refreshKey={refreshKey} />
          )}
          {activePage === 'forecast' && (
            <ForecastPage darkMode={darkMode} refreshKey={refreshKey} />
          )}
          {activePage === 'clv' && (
            <ClvPage darkMode={darkMode} refreshKey={refreshKey} />
          )}
          {activePage === 'loyalty' && <LoyaltyPage refreshKey={refreshKey} />}
          {activePage === 'intelligence' && (
            <IntelligencePage
              refreshKey={refreshKey}
              onLaunchCampaign={handleLaunchCampaign}
            />
          )}
          {activePage === 'chatbot' && <ChatbotPage />}
          {activePage === 'campaigns' && (
            <CampaignsPage
              darkMode={darkMode}
              refreshKey={refreshKey}
              onDataChanged={triggerRefresh}
              prefill={campaignPrefill}
              onClearPrefill={handleClearPrefill}
            />
          )}
          {activePage === 'simulator' && <SimulatorPage darkMode={darkMode} />}
          {activePage === 'compare' && (
            <ComparisonPage
              refreshKey={refreshKey}
              initialCustomerA={compareCustomerId}
            />
          )}
          {activePage === 'reports' && <ReportsPage refreshKey={refreshKey} />}
          {activePage === 'notifications' && (
            <NotificationsPage refreshKey={refreshKey} onUpdated={refreshUnread} />
          )}
          {activePage === 'settings' && (
            <SettingsPage
              darkMode={darkMode}
              onToggleDark={() => setDarkMode((d) => !d)}
              onSettingsUpdated={setSettings}
              onDataChanged={triggerRefresh}
              user={user}
              onUserUpdated={setUser}
              onLogout={handleLogout}
            />
          )}
          {activePage === 'admin' && (
            <AdminPage
              currentUser={user}
              onNavigate={setActivePage}
              onDataChanged={triggerRefresh}
              refreshKey={refreshKey}
            />
          )}
          {activePage === 'products' && (
            <AdminProductsPage onDataChanged={triggerRefresh} />
          )}
          {activePage === 'orders' && (
            <AdminOrdersPage onDataChanged={triggerRefresh} />
          )}
        </main>
      </div>
    </div>
  );
}
