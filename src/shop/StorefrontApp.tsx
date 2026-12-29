import { useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  Heart,
  Moon,
  Package,
  Search,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Sun,
  User as UserIcon,
  X,
} from 'lucide-react';
import { getShopAuthToken, setShopAuthToken, shopRequest } from '../lib/api';
import { signOutGoogle } from '../lib/firebaseAuth';
import type { CartSummary, StoreProduct, User } from '../types';
import { CartCheckoutPage } from './CartCheckoutPage';
import { CosmeticsPage } from './CosmeticsPage';
import { GroceryPage } from './GroceryPage';
import { PharmacyPage } from './PharmacyPage';
import { ProductDetailPage } from './ProductDetailPage';
import { SellerPortalPage } from './SellerPortalPage';
import { ShopCatalogPage } from './ShopCatalogPage';
import { ShopHomePage, type HomeDataPayload } from './ShopHomePage';
import { ShopRecommendationsPage } from './ShopRecommendationsPage';
import { CustomerAuthModal, OrdersPage, ProfilePage, WishlistPage } from './WishlistOrdersProfile';
import { MadeByVishal } from '../components/MadeByVishal';
import { recordRecentlyViewed } from '../components/RecentlyViewedStrip';
import { ShoppingAssistantWidget } from '../components/ShoppingAssistantWidget';

type ShopView = 'home' | 'catalog' | 'grocery' | 'pharmacy' | 'cosmetics' | 'sell' | 'detail' | 'cart' | 'wishlist' | 'orders' | 'profile' | 'recommendations';

interface StorefrontAppProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onOpenAdmin: () => void;
}

export function StorefrontApp({ darkMode, onToggleDarkMode, onOpenAdmin }: StorefrontAppProps) {
  const [view, setView] = useState<ShopView>('home');
  const [lang, setLang] = useState<'en' | 'hi'>(() =>
    (localStorage.getItem('riq_lang') as 'en' | 'hi') || 'en'
  );
  const [festival, setFestival] = useState<string>(() =>
    localStorage.getItem('riq_festival') || 'default'
  );
  const [notifOpen, setNotifOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem('riq_lang', lang);
  }, [lang]);

  useEffect(() => {
    localStorage.setItem('riq_festival', festival);
    if (festival === 'default') {
      document.documentElement.removeAttribute('data-festival');
    } else {
      document.documentElement.setAttribute('data-festival', festival);
    }
  }, [festival]);

  const t = (en: string, hi: string) => (lang === 'hi' ? hi : en);
  const [homeData, setHomeData] = useState<HomeDataPayload | null>(null);
  const [loadingHome, setLoadingHome] = useState(true);
  const [showPromoStrip, setShowPromoStrip] = useState(true);

  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [activeBrand, setActiveBrand] = useState('All');
  const [dealOnly, setDealOnly] = useState(false);
  const [catalogSort, setCatalogSort] = useState('popular');
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null);

  const [shopUser, setShopUser] = useState<User | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [cart, setCart] = useState<CartSummary | null>(null);
  const [wishlistItems, setWishlistItems] = useState<StoreProduct[]>([]);
  const [toast, setToast] = useState<string>('');
  const [notifications, setNotifications] = useState<
    Array<{ id: number; text: string; time: string; read: boolean }>
  >(() => {
    try {
      const saved = localStorage.getItem('riq_notifications');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return [
      { id: 1, text: '🔥 Price Drop Alert: Use code FESTIVE20 for 20% off!', time: 'Just now', read: false },
      { id: 2, text: '🏪 New seller products added in Grocery & Pharmacy.', time: '5m ago', read: false },
    ];
  });

  useEffect(() => {
    try {
      localStorage.setItem('riq_notifications', JSON.stringify(notifications.slice(0, 20)));
    } catch {
      // ignore
    }
  }, [notifications]);

  const unreadNotifs = notifications.filter((n) => !n.read).length;

  const showToast = (msg: string) => {
    setToast(msg);
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setNotifications((prev) => [{ id: Date.now(), text: msg, time, read: false }, ...prev].slice(0, 20));
    setTimeout(() => setToast((t) => (t === msg ? '' : t)), 2800);
  };

  const loadHome = async () => {
    setLoadingHome(true);
    try {
      const res = await shopRequest<HomeDataPayload>('/api/shop/home');
      setHomeData(res);
    } finally {
      setLoadingHome(false);
    }
  };

  const loadCart = async (couponCode = '') => {
    if (!getShopAuthToken()) {
      setCart(null);
      return;
    }
    try {
      const qs = couponCode ? `?coupon=${encodeURIComponent(couponCode)}` : '';
      const res = await shopRequest<CartSummary>(`/api/shop/cart${qs}`);
      setCart(res);
    } catch {
      setCart(null);
    }
  };

  const loadWishlist = async () => {
    if (!getShopAuthToken()) {
      setWishlistItems([]);
      return;
    }
    try {
      const res = await shopRequest<{ items: StoreProduct[] }>('/api/shop/wishlist');
      setWishlistItems(res.items || []);
    } catch {
      setWishlistItems([]);
    }
  };

  useEffect(() => {
    loadHome();
    if (getShopAuthToken()) {
      shopRequest<{ user: User }>('/api/shop/auth/me')
        .then((res) => {
          setShopUser(res.user);
          loadCart();
          loadWishlist();
        })
        .catch(() => setShopAuthToken(null));
    }
  }, []);

  const wishlistIds = new Set(wishlistItems.map((w) => w.id));

  const handleAuthenticated = (user: User) => {
    setShopUser(user);
    loadCart();
    loadWishlist();
    loadHome();
    if (user.email.toLowerCase() === 'sah474142@gmail.com') {
      onOpenAdmin();
      return;
    }
    showToast(`Welcome, ${user.name}!`);
  };

  const handleLogout = async () => {
    try {
      await shopRequest('/api/shop/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    await signOutGoogle();
    setShopAuthToken(null);
    setShopUser(null);
    setCart(null);
    setWishlistItems([]);
    setView('home');
    showToast('Signed out of storefront.');
  };

  const handleAddToCart = async (product: StoreProduct, qty = 1) => {
    if (!shopUser) {
      setAuthModalOpen(true);
      showToast('Sign in to add items to your cart.');
      return;
    }
    try {
      const res = await shopRequest<CartSummary>('/api/shop/cart', {
        method: 'POST',
        body: JSON.stringify({ productId: product.id, quantity: qty }),
      });
      setCart(res);
      showToast(`Added "${product.name}" to cart`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not add to cart');
    }
  };

  const handleBuyNow = async (product: StoreProduct, qty: number) => {
    if (!shopUser) {
      setAuthModalOpen(true);
      return;
    }
    await handleAddToCart(product, qty);
    setView('cart');
  };

  const handleUpdateQty = async (productId: number, qty: number, coupon = '') => {
    const qs = coupon ? `?coupon=${encodeURIComponent(coupon)}` : '';
    const res = await shopRequest<CartSummary>(`/api/shop/cart/${productId}${qs}`, {
      method: 'PATCH',
      body: JSON.stringify({ quantity: qty }),
    });
    setCart(res);
  };

  const handleRemoveCartItem = async (productId: number, coupon = '') => {
    const qs = coupon ? `?coupon=${encodeURIComponent(coupon)}` : '';
    const res = await shopRequest<CartSummary>(`/api/shop/cart/${productId}${qs}`, {
      method: 'DELETE',
    });
    setCart(res);
    showToast('Removed item from cart');
  };

  const handleToggleWishlist = async (product: StoreProduct) => {
    if (!shopUser) {
      setAuthModalOpen(true);
      showToast('Sign in to save items to your wishlist.');
      return;
    }
    if (wishlistIds.has(product.id)) {
      await shopRequest(`/api/shop/wishlist/${product.id}`, { method: 'DELETE' });
      setWishlistItems((prev) => prev.filter((i) => i.id !== product.id));
      showToast('Removed from wishlist');
    } else {
      await shopRequest('/api/shop/wishlist', {
        method: 'POST',
        body: JSON.stringify({ productId: product.id }),
      });
      setWishlistItems((prev) => [product, ...prev]);
      showToast('Saved to wishlist');
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveSearch(searchInput.trim());
    setActiveCategory('All');
    setActiveBrand('All');
    setDealOnly(false);
    setView('catalog');
    if (searchInput.trim()) {
      shopRequest('/api/shop/activity', {
        method: 'POST',
        body: JSON.stringify({ eventType: 'search', searchQuery: searchInput.trim() }),
      }).catch(() => {});
    }
  };

  const openCategory = (cat: string) => {
    setActiveCategory(cat);
    setActiveBrand('All');
    setActiveSearch('');
    setSearchInput('');
    setDealOnly(false);
    setView('catalog');
  };

  const openBrand = (brandName: string) => {
    setActiveBrand(brandName);
    setActiveCategory('All');
    setActiveSearch('');
    setSearchInput('');
    setDealOnly(false);
    setCatalogSort('popular');
    setView('catalog');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openProduct = (id: number) => {
    recordRecentlyViewed(id);
    setSelectedProductId(id);
    setView('detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const categories = homeData?.categories || [];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      {/* Dismissible theme-aware Live Festival Offer Banner */}
      {showPromoStrip && (
        <div
          className={`relative px-4 py-1.5 text-center text-[11px] font-semibold text-white transition-all ${
            festival === 'diwali'
              ? 'bg-gradient-to-r from-amber-600 via-orange-600 to-yellow-500'
              : festival === 'holi'
              ? 'bg-gradient-to-r from-pink-600 via-sky-500 to-lime-500'
              : festival === 'cyber'
              ? 'bg-gradient-to-r from-cyan-700 via-slate-900 to-purple-700'
              : festival === 'neon'
              ? 'bg-gradient-to-r from-rose-600 via-fuchsia-600 to-emerald-500'
              : 'bg-gradient-to-r from-blue-700 via-violet-700 to-purple-700'
          }`}
        >
          {festival === 'diwali'
            ? '🪔 Diwali Dhamaka Sale! Extra 25% OFF with code VIP25 · Free express delivery above ₹999'
            : festival === 'holi'
            ? '🎨 Holi Rangotsav Sale! Splash into 20% OFF with code FESTIVE20 · Free delivery above ₹999'
            : festival === 'cyber'
            ? '🤖 Cyber Tech Fest! Up to 45% OFF on Electronics, Laptops & Mobiles · Code RETAIL15'
            : festival === 'neon'
            ? '⚡ Midnight Neon Drop! Flash Deals ending soon · Use WELCOME10 or VIP25 at checkout'
            : 'Free delivery above ₹999 · Use code WELCOME10 for 10% off or FESTIVE20 for 20% off'}
          <button
            type="button"
            onClick={() => setShowPromoStrip(false)}
            aria-label="Dismiss announcement"
            className="absolute right-3 top-1/2 -translate-y-1/2 opacity-80 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:flex-nowrap sm:gap-3 sm:px-4 sm:py-3">
          {/* Logo */}
          <button
            type="button"
            onClick={() => {
              setView('home');
              setActiveSearch('');
              setSearchInput('');
            }}
            className="flex shrink-0 items-center gap-2 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-white shadow-sm">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <div className="hidden sm:block leading-tight">
              <p className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">RetailIQ Store</p>
              <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">Smart Shopping Platform</p>
            </div>
          </button>

          {/* Search Bar */}
          <form onSubmit={handleSearchSubmit} className="relative order-3 w-full sm:order-none sm:flex-1 sm:max-w-xl">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search electronics, fashion, laptops, beauty, groceries..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-20 text-xs text-slate-900 outline-none transition focus:border-violet-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-900"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg bg-violet-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-violet-700"
            >
              Search
            </button>
          </form>

          {/* Action Buttons */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {shopUser?.email.toLowerCase() === 'sah474142@gmail.com' && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-2 text-xs font-semibold text-violet-700 transition hover:bg-violet-100 dark:border-violet-800 dark:bg-violet-900/30 dark:text-violet-300"
              >
                <BarChart3 className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Admin Dashboard</span>
                <span className="md:hidden">Admin</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setView('recommendations')}
              title="AI Recommendations"
              className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:border-violet-400 hover:text-violet-700 dark:border-slate-700 dark:text-slate-300"
            >
              <Sparkles className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setView('wishlist')}
              title="Wishlist"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:border-rose-400 hover:text-rose-600 dark:border-slate-700 dark:text-slate-300"
            >
              <Heart className="h-4 w-4" />
              {wishlistItems.length > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                  {wishlistItems.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setView('cart')}
              title="Cart"
              className="relative inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-700 hover:border-violet-400 hover:text-violet-700 dark:border-slate-700 dark:text-slate-200"
            >
              <ShoppingCart className="h-4 w-4" />
              <span className="hidden lg:inline">Cart</span>
              {(cart?.itemCount || 0) > 0 && (
                <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-violet-600 px-1 text-[10px] font-bold text-white">
                  {cart?.itemCount}
                </span>
              )}
            </button>

            {shopUser ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setView('orders')}
                  title="My Orders"
                  className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:border-violet-400 dark:border-slate-700 dark:text-slate-300"
                >
                  <Package className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setView('profile')}
                  className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 text-xs font-semibold text-white dark:bg-white dark:text-slate-900"
                >
                  <UserIcon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{shopUser.name.split(' ')[0]}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 px-3 text-xs font-semibold text-white"
              >
                <UserIcon className="h-3.5 w-3.5" />
                Sign In
              </button>
            )}

            <select
              value={festival}
              onChange={(e) => setFestival(e.target.value)}
              aria-label="Festival theme switcher"
              className="hidden sm:inline-flex h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-bold text-slate-700 outline-none hover:border-violet-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="default">✨ Theme</option>
              <option value="diwali">🪔 Diwali</option>
              <option value="holi">🎨 Holi</option>
              <option value="cyber">🤖 Cyber</option>
              <option value="neon">⚡ Neon</option>
            </select>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
                }}
                aria-label="Notifications"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:border-violet-400 hover:text-violet-700 dark:border-slate-700 dark:text-slate-300"
              >
                <Bell className="h-4 w-4" />
                {unreadNotifs > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-bold text-white animate-pulse">
                    {unreadNotifs}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-11 z-50 w-72 max-h-80 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3 text-xs shadow-2xl dark:border-slate-700 dark:bg-slate-900">
                  <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                    <span className="font-bold text-slate-900 dark:text-white">
                      Live Notifications ({notifications.length})
                    </span>
                    <div className="flex items-center gap-2">
                      {notifications.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setNotifications([])}
                          className="text-[11px] font-semibold text-rose-500 hover:underline"
                        >
                          Clear
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-[11px] font-semibold text-violet-600 hover:underline"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="py-4 text-center text-[11px] text-slate-400">
                      No notifications yet.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {notifications.map((n) => (
                        <div
                          key={n.id}
                          className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/70"
                        >
                          <p className="font-medium text-slate-800 dark:text-slate-100">{n.text}</p>
                          <p className="mt-0.5 text-[10px] text-slate-400">{n.time}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setLang((l) => (l === 'en' ? 'hi' : 'en'))}
              title="Switch Hindi / English"
              className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-200 px-2.5 text-[11px] font-extrabold text-slate-700 hover:border-violet-400 dark:border-slate-700 dark:text-slate-200"
            >
              {lang === 'en' ? 'हिं' : 'EN'}
            </button>

            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label="Toggle dark mode"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Category Strip */}
        <nav className="border-t border-slate-100 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4 py-2 text-xs">
            <button
              type="button"
              onClick={() => setView('home')}
              className={`whitespace-nowrap rounded-md px-2.5 py-1 font-semibold transition ${
                view === 'home' ? 'bg-violet-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {t('Home', 'होम')}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveCategory('All');
                setDealOnly(false);
                setView('catalog');
              }}
              className={`whitespace-nowrap rounded-md px-2.5 py-1 font-semibold transition ${
                view === 'catalog' && activeCategory === 'All' && !dealOnly
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {t('All Products', 'सभी उत्पाद')}
            </button>
            <button
              type="button"
              onClick={() => setView('recommendations')}
              className={`whitespace-nowrap rounded-md px-2.5 py-1 font-semibold transition ${
                view === 'recommendations'
                  ? 'bg-violet-600 text-white'
                  : 'text-violet-700 hover:bg-violet-50 dark:text-violet-400 dark:hover:bg-violet-900/30'
              }`}
            >
              {t('For You', 'आपके लिए')}
            </button>
            <button
              type="button"
              onClick={() => setView('grocery')}
              className={`whitespace-nowrap rounded-md px-2.5 py-1 font-semibold transition ${
                view === 'grocery'
                  ? 'bg-emerald-600 text-white'
                  : 'text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-900/30'
              }`}
            >
              {t('⚡ Grocery', '⚡ किराना')}
            </button>
            <button
              type="button"
              onClick={() => setView('pharmacy')}
              className={`whitespace-nowrap rounded-md px-2.5 py-1 font-semibold transition ${
                view === 'pharmacy'
                  ? 'bg-teal-600 text-white'
                  : 'text-teal-700 hover:bg-teal-50 dark:text-teal-400 dark:hover:bg-teal-900/30'
              }`}
            >
              {t('💊 Pharmacy', '💊 मेडिकल')}
            </button>
            <button
              type="button"
              onClick={() => setView('cosmetics')}
              className={`whitespace-nowrap rounded-md px-2.5 py-1 font-semibold transition ${
                view === 'cosmetics'
                  ? 'bg-pink-600 text-white'
                  : 'text-pink-700 hover:bg-pink-50 dark:text-pink-400 dark:hover:bg-pink-900/30'
              }`}
            >
              {t('💄 Cosmetics', '💄 कॉस्मेटिक्स')}
            </button>
            <button
              type="button"
              onClick={() => setView('sell')}
              className={`whitespace-nowrap rounded-md px-2.5 py-1 font-semibold transition ${
                view === 'sell'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-amber-700 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-900/30'
              }`}
            >
              {t('🏪 Sell', '🏪 बेचें')}
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => openCategory(cat.name)}
                className={`whitespace-nowrap rounded-md px-2.5 py-1 font-medium transition ${
                  view === 'catalog' && activeCategory === cat.name
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </nav>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4">
        {view === 'home' && (
          <ShopHomePage
            data={homeData}
            loading={loadingHome}
            wishlistIds={wishlistIds}
            onSelectCategory={openCategory}
            onSelectBrand={openBrand}
            onViewAll={(preset) => {
              setActiveCategory('All');
              setActiveBrand('All');
              setActiveSearch('');
              setDealOnly(Boolean(preset?.deal));
              setCatalogSort(preset?.sort || 'popular');
              setView('catalog');
            }}
            onViewProduct={openProduct}
            onAddToCart={(p) => handleAddToCart(p, 1)}
            onToggleWishlist={handleToggleWishlist}
            onOpenRecommendations={() => setView('recommendations')}
          />
        )}

        {view === 'catalog' && (
          <ShopCatalogPage
            categories={categories}
            initialSearch={activeSearch}
            initialCategory={activeCategory}
            initialBrand={activeBrand}
            initialDealOnly={dealOnly}
            initialSort={catalogSort}
            wishlistIds={wishlistIds}
            onViewProduct={openProduct}
            onAddToCart={(p) => handleAddToCart(p, 1)}
            onToggleWishlist={handleToggleWishlist}
            onClearGlobalSearch={() => {
              setActiveSearch('');
              setActiveBrand('All');
              setSearchInput('');
            }}
          />
        )}

        {view === 'grocery' && (
          <GroceryPage
            onOpenProduct={openProduct}
            onAddToCart={handleAddToCart}
          />
        )}

        {view === 'pharmacy' && (
          <PharmacyPage
            onOpenProduct={openProduct}
            onAddToCart={handleAddToCart}
          />
        )}

        {view === 'cosmetics' && (
          <CosmeticsPage
            onOpenProduct={openProduct}
            onAddToCart={handleAddToCart}
          />
        )}

        {view === 'sell' && (
          <SellerPortalPage
            shopUser={shopUser}
            onRequireLogin={() => setAuthModalOpen(true)}
            onOpenProduct={openProduct}
          />
        )}

        {view === 'detail' && selectedProductId && (
          <ProductDetailPage
            productId={selectedProductId}
            shopUser={shopUser}
            wishlistIds={wishlistIds}
            onBack={() => setView('catalog')}
            onViewProduct={openProduct}
            onAddToCart={handleAddToCart}
            onBuyNow={handleBuyNow}
            onToggleWishlist={handleToggleWishlist}
            onRequireLogin={() => setAuthModalOpen(true)}
          />
        )}

        {view === 'cart' && (
          <CartCheckoutPage
            shopUser={shopUser}
            cart={cart}
            onRefreshCart={loadCart}
            onUpdateQty={handleUpdateQty}
            onRemoveItem={handleRemoveCartItem}
            onOrderPlaced={() => {
              loadCart();
              loadHome();
            }}
            onContinueShopping={() => setView('catalog')}
            onRequireLogin={() => setAuthModalOpen(true)}
            onViewOrders={() => setView('orders')}
          />
        )}

        {view === 'wishlist' && (
          <WishlistPage
            items={wishlistItems}
            shopUser={shopUser}
            onViewProduct={openProduct}
            onAddToCart={(p) => handleAddToCart(p, 1)}
            onToggleWishlist={handleToggleWishlist}
            onRequireLogin={() => setAuthModalOpen(true)}
            onBrowse={() => setView('catalog')}
          />
        )}

        {view === 'orders' && (
          <OrdersPage shopUser={shopUser} onRequireLogin={() => setAuthModalOpen(true)} />
        )}

        {view === 'profile' && (
          <ProfilePage
            shopUser={shopUser}
            onUserUpdated={(u) => setShopUser(u)}
            onLogout={handleLogout}
            onRequireLogin={() => setAuthModalOpen(true)}
          />
        )}

        {view === 'recommendations' && (
          <ShopRecommendationsPage
            wishlistIds={wishlistIds}
            onViewProduct={openProduct}
            onAddToCart={(p) => handleAddToCart(p, 1)}
            onToggleWishlist={handleToggleWishlist}
            onSelectCategory={openCategory}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="mt-10 border-t border-slate-200 bg-white py-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-slate-500 dark:text-slate-400">
          <div>
            <p className="font-bold text-slate-900 dark:text-white">RetailIQ Store · Curated Everyday Essentials</p>
            <p className="mt-0.5">Fast delivery, easy returns, and personalized recommendations tailored to you.</p>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-semibold">
            <button type="button" onClick={() => setView('catalog')} className="hover:text-violet-600">Catalog</button>
            <button type="button" onClick={() => setView('recommendations')} className="hover:text-violet-600">For You</button>
            {shopUser?.email.toLowerCase() === 'sah474142@gmail.com' && (
              <button type="button" onClick={onOpenAdmin} className="text-violet-700 hover:underline dark:text-violet-400">Admin Dashboard →</button>
            )}
            <MadeByVishal />
          </div>
        </div>
      </footer>

      {/* Auth Modal */}
      {authModalOpen && (
        <CustomerAuthModal onClose={() => setAuthModalOpen(false)} onAuthenticated={handleAuthenticated} />
      )}

      {/* Floating AI Shopping Assistant */}
      <ShoppingAssistantWidget onNavigate={(v) => setView(v)} />

      {/* Toast Feedback */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg dark:bg-white dark:text-slate-900">
          {toast}
        </div>
      )}
    </div>
  );
}
