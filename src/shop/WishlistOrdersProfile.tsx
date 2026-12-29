import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Heart,
  LogOut,
  MapPin,
  Package,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useClerk, useUser } from '@clerk/react';
import { ProductCard } from '../components/ProductCard';
import { formatDate, formatINR, setShopAuthToken, shopRequest } from '../lib/api';
import type { CustomerAddress, StoreOrder, StoreProduct, User } from '../types';

const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined;

function ClerkCustomerGoogleAction({
  onTriggerRef,
  onSignedIn,
}: {
  onTriggerRef: React.MutableRefObject<(() => void) | null>;
  onSignedIn: (profile: { email: string; name: string; avatarUrl: string }) => void;
}) {
  const { openSignIn } = useClerk();
  const { isLoaded, isSignedIn, user } = useUser();
  const syncedRef = useRef(false);
  const onSignedInRef = useRef(onSignedIn);
  onSignedInRef.current = onSignedIn;

  useEffect(() => {
    if (isLoaded && isSignedIn && user && !syncedRef.current) {
      const email = user.primaryEmailAddress?.emailAddress || user.emailAddresses?.[0]?.emailAddress;
      if (email) {
        syncedRef.current = true;
        onSignedInRef.current({
          email,
          name: user.fullName || user.firstName || email.split('@')[0],
          avatarUrl: user.imageUrl || '',
        });
      }
    }
  }, [isLoaded, isSignedIn, user]);

  useEffect(() => {
    onTriggerRef.current = () => {
      if (isLoaded && isSignedIn && user) {
        const email = user.primaryEmailAddress?.emailAddress || user.emailAddresses?.[0]?.emailAddress;
        if (email) {
          onSignedInRef.current({
            email,
            name: user.fullName || user.firstName || email.split('@')[0],
            avatarUrl: user.imageUrl || '',
          });
          return;
        }
      }
      openSignIn({ forceRedirectUrl: window.location.origin });
    };
  }, [openSignIn, isLoaded, isSignedIn, user, onTriggerRef]);

  return null;
}

const STATUS_STEPS = ['Pending', 'Confirmed', 'Shipped', 'Delivered'];

// ============================================================
// CUSTOMER LOGIN / REGISTER MODAL
// ============================================================
export function CustomerAuthModal({
  onClose,
  onAuthenticated,
}: {
  onClose: () => void;
  onAuthenticated: (user: User) => void;
}) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const clerkOpenSignInRef = useRef<(() => void) | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const endpoint = mode === 'login' ? '/api/shop/auth/login' : '/api/shop/auth/register';
      const payload = mode === 'login' ? { email, password } : { name, email, phone, password };
      const res = await shopRequest<{ token: string; user: User }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setShopAuthToken(res.token);
      onAuthenticated(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const loginDemoShopper = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await shopRequest<{ token: string; user: User }>('/api/shop/auth/demo', {
        method: 'POST',
      });
      setShopAuthToken(res.token);
      onAuthenticated(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleClerkCustomerSignedIn = async (profile: {
    email: string;
    name: string;
    avatarUrl: string;
  }) => {
    setGoogleLoading(true);
    setError('');
    try {
      const res = await shopRequest<{ token: string; user: User }>('/api/shop/auth/clerk', {
        method: 'POST',
        body: JSON.stringify(profile),
      });
      setShopAuthToken(res.token);
      onAuthenticated(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const loginWithGoogle = async () => {
    setError('');
    if (!clerkPublishableKey) {
      setError(
        'Clerk is not configured yet. Add VITE_CLERK_PUBLISHABLE_KEY to .env.local and restart the server.'
      );
      return;
    }
    if (clerkOpenSignInRef.current) {
      clerkOpenSignInRef.current();
    } else {
      setError('Clerk Sign-In is still loading. Please try again in a moment.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      {clerkPublishableKey && (
        <ClerkCustomerGoogleAction
          onTriggerRef={clerkOpenSignInRef}
          onSignedIn={handleClerkCustomerSignedIn}
        />
      )}
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {mode === 'login' ? 'Customer Sign In' : 'Create Shopper Account'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Shop faster with saved cart, wishlist, addresses, and order tracking.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Close
          </button>
        </div>

        <div className="mt-4 space-y-2.5">
          <button
            type="button"
            onClick={loginWithGoogle}
            disabled={loading || googleLoading}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-semibold text-slate-800 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-55 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700/80"
          >
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            {googleLoading ? 'Connecting to Google...' : 'Continue with Google'}
          </button>

          <button
            type="button"
            onClick={loginDemoShopper}
            disabled={loading || googleLoading}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-violet-300 bg-violet-50 py-2.5 text-xs font-semibold text-violet-700 transition hover:bg-violet-100 disabled:opacity-55 dark:border-violet-700 dark:bg-violet-900/30 dark:text-violet-300"
          >
            <Sparkles className="h-4 w-4" />
            One-Click Demo Shopper (shopper@retailiq.in)
          </button>
        </div>

        <div className="my-4 flex items-center gap-3 text-[11px] text-slate-400">
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          <span>or continue with email</span>
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
        </div>

        <form onSubmit={submit} className="space-y-3">
          {mode === 'register' && (
            <>
              <input
                required
                placeholder="Full Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <input
                placeholder="Phone Number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </>
          )}
          <input
            type="email"
            required
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <input
            type="password"
            required
            placeholder="Password (min 6 chars)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          {error && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-slate-500">
          {mode === 'login' ? 'New shopper?' : 'Already have an account?'}{' '}
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login');
              setError('');
            }}
            className="font-semibold text-violet-700 hover:underline dark:text-violet-400"
          >
            {mode === 'login' ? 'Create an account' : 'Sign in'}
          </button>
        </p>
      </div>
    </div>
  );
}

// ============================================================
// WISHLIST PAGE
// ============================================================
export function WishlistPage({
  items,
  shopUser,
  onViewProduct,
  onAddToCart,
  onToggleWishlist,
  onRequireLogin,
  onBrowse,
}: {
  items: StoreProduct[];
  shopUser: User | null;
  onViewProduct: (id: number) => void;
  onAddToCart: (p: StoreProduct) => void;
  onToggleWishlist: (p: StoreProduct) => void;
  onRequireLogin: () => void;
  onBrowse: () => void;
}) {
  if (!shopUser) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <Heart className="mx-auto h-10 w-10 text-rose-400" />
        <h2 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">Sign in to view your Wishlist</h2>
        <button type="button" onClick={onRequireLogin} className="mt-4 rounded-lg bg-violet-600 px-5 py-2.5 text-xs font-semibold text-white">
          Sign In
        </button>
      </div>
    );
  }

  return (
    <div className="py-6 space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">My Wishlist ({items.length})</h1>
        <p className="text-xs text-slate-500">Save products you love and move them to your cart anytime.</p>
      </div>
      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white py-14 text-center dark:border-slate-700 dark:bg-slate-900">
          <Heart className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-slate-800 dark:text-white">Your wishlist is empty</p>
          <button type="button" onClick={onBrowse} className="mt-4 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white">
            Explore Products
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              isWishlisted
              onView={onViewProduct}
              onAddToCart={onAddToCart}
              onToggleWishlist={onToggleWishlist}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================
// ORDERS HISTORY & TRACKING
// ============================================================
export function OrdersPage({
  shopUser,
  onRequireLogin,
}: {
  shopUser: User | null;
  onRequireLogin: () => void;
}) {
  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!shopUser) return;
    setLoading(true);
    shopRequest<{ orders: StoreOrder[] }>('/api/shop/orders')
      .then((res) => setOrders(res.orders || []))
      .finally(() => setLoading(false));
  }, [shopUser]);

  if (!shopUser) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <Package className="mx-auto h-10 w-10 text-violet-500" />
        <h2 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">Sign in to track your orders</h2>
        <button type="button" onClick={onRequireLogin} className="mt-4 rounded-lg bg-violet-600 px-5 py-2.5 text-xs font-semibold text-white">
          Sign In
        </button>
      </div>
    );
  }

  return (
    <div className="py-6 space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">My Orders & Tracking</h1>
        <p className="text-xs text-slate-500">Demo orders placed from this account with live status updates from Admin.</p>
      </div>

      {loading ? (
        <div className="h-40 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
      ) : orders.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white py-14 text-center dark:border-slate-700 dark:bg-slate-900">
          <ShoppingBag className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-slate-800 dark:text-white">No orders placed yet</p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((ord) => {
            const activeIdx = STATUS_STEPS.indexOf(ord.status);
            return (
              <div
                key={ord.id}
                className="rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span className="font-bold text-slate-900 dark:text-white">{ord.orderCode}</span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-500">{formatDate(ord.createdAt)}</span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-500">{ord.paymentMethod}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="font-bold text-slate-900 dark:text-white">{formatINR(ord.totalInr)}</span>
                    <span
                      className={`rounded-md px-2 py-0.5 font-semibold ${
                        ord.status === 'Delivered'
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                          : ord.status === 'Cancelled'
                          ? 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300'
                          : 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300'
                      }`}
                    >
                      {ord.status}
                    </span>
                  </div>
                </div>

                {ord.status !== 'Cancelled' && (
                  <div className="my-4 rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-3.5 dark:border-emerald-800/40 dark:bg-emerald-950/20">
                    <div className="mb-2.5 flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-300">
                        <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
                        {ord.status === 'Delivered'
                          ? 'Delivered successfully!'
                          : ord.status === 'Shipped'
                          ? 'Out for delivery · Arriving soon'
                          : ord.status === 'Confirmed'
                          ? 'Packed & ready for pickup'
                          : 'Order placed · Preparing'}
                      </span>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-700 shadow-sm dark:bg-slate-900 dark:text-emerald-300">
                        {ord.status === 'Delivered'
                          ? 'Completed'
                          : ord.status === 'Shipped'
                          ? 'ETA: 12 mins'
                          : ord.status === 'Confirmed'
                          ? 'ETA: 20 mins'
                          : 'ETA: 30 mins'}
                      </span>
                    </div>
                    <div className="relative h-2 w-full overflow-hidden rounded-full bg-emerald-100 dark:bg-emerald-950">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 transition-all duration-700"
                        style={{
                          width: `${Math.max(15, ((Math.max(0, activeIdx) + 1) / STATUS_STEPS.length) * 100)}%`,
                        }}
                      />
                    </div>
                    <div className="mt-2.5 grid grid-cols-4 gap-2">
                      {STATUS_STEPS.map((st, idx) => (
                        <div key={st} className="space-y-1 text-center">
                          <div className="flex items-center justify-center">
                            <CheckCircle2
                              className={`h-4 w-4 ${
                                idx <= activeIdx
                                  ? idx === activeIdx && ord.status !== 'Delivered'
                                    ? 'text-emerald-500 animate-pulse'
                                    : 'text-emerald-600'
                                  : 'text-slate-300 dark:text-slate-700'
                              }`}
                            />
                          </div>
                          <p
                            className={`text-[11px] font-semibold ${
                              idx <= activeIdx ? 'text-slate-900 dark:text-white' : 'text-slate-400'
                            }`}
                          >
                            {st}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-1.5 text-xs">
                  {ord.items.map((it) => (
                    <div key={it.id} className="flex justify-between text-slate-700 dark:text-slate-300">
                      <span>{it.productName} × {it.quantity}</span>
                      <span className="font-semibold">{formatINR(it.lineTotalInr)}</span>
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                    🪙 +{Math.max(10, Math.round((ord.totalInr || 0) * 0.05))} RetailIQ Coins Earned
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(
                        `My RetailIQ Order ${ord.orderCode} (${ord.status}) - Total: ${formatINR(ord.totalInr)}`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                    >
                      Share on WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={async () => {
                        const { jsPDF } = await import('jspdf');
                        const doc = new jsPDF();
                        doc.setFontSize(18);
                        doc.text('RetailIQ Store - Tax Invoice', 14, 20);
                        doc.setFontSize(11);
                        doc.text(`Order Code: ${ord.orderCode}`, 14, 32);
                        doc.text(`Date: ${formatDate(ord.createdAt)}`, 14, 39);
                        doc.text(`Status: ${ord.status}`, 14, 46);
                        let y = 60;
                        doc.setFontSize(11);
                        doc.text('Items:', 14, y);
                        y += 8;
                        ord.items.forEach((it) => {
                          doc.text(`${it.productName} x ${it.quantity}  -  INR ${it.lineTotalInr}`, 16, y);
                          y += 7;
                        });
                        y += 5;
                        doc.setFontSize(13);
                        doc.text(`Total Paid: INR ${ord.totalInr}`, 14, y);
                        doc.save(`RetailIQ-Invoice-${ord.orderCode}.pdf`);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-violet-300 bg-violet-50 px-3 py-1.5 text-xs font-bold text-violet-700 hover:bg-violet-100 dark:border-violet-700 dark:bg-violet-950/40 dark:text-violet-300"
                    >
                      <Download className="h-3.5 w-3.5" /> Download PDF Invoice
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ============================================================
// CUSTOMER PROFILE & ADDRESSES
// ============================================================
export function ProfilePage({
  shopUser,
  onUserUpdated,
  onLogout,
  onRequireLogin,
}: {
  shopUser: User | null;
  onUserUpdated: (user: User) => void;
  onLogout: () => void;
  onRequireLogin: () => void;
}) {
  const [name, setName] = useState(shopUser?.name || '');
  const [phone, setPhone] = useState(shopUser?.phone || '');
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [msg, setMsg] = useState('');
  const [newAddr, setNewAddr] = useState({
    label: 'Home',
    recipientName: shopUser?.name || '',
    phone: shopUser?.phone || '',
    street: '',
    city: '',
    state: '',
    postalCode: '',
  });
  const [showAddrForm, setShowAddrForm] = useState(false);

  const loadAddresses = async () => {
    const res = await shopRequest<{ addresses: CustomerAddress[] }>('/api/shop/addresses');
    setAddresses(res.addresses || []);
  };

  useEffect(() => {
    if (!shopUser) return;
    setName(shopUser.name);
    setPhone(shopUser.phone || '');
    loadAddresses().catch(() => {});
  }, [shopUser]);

  if (!shopUser) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <UserCheck className="mx-auto h-10 w-10 text-violet-500" />
        <h2 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">Sign in to manage your profile</h2>
        <button type="button" onClick={onRequireLogin} className="mt-4 rounded-lg bg-violet-600 px-5 py-2.5 text-xs font-semibold text-white">
          Sign In
        </button>
      </div>
    );
  }

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await shopRequest<{ user: User }>('/api/shop/profile', {
      method: 'PUT',
      body: JSON.stringify({ name, phone }),
    });
    onUserUpdated(res.user);
    setMsg('Profile saved.');
  };

  const addAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    await shopRequest('/api/shop/addresses', {
      method: 'POST',
      body: JSON.stringify({ ...newAddr, isDefault: addresses.length === 0 }),
    });
    setShowAddrForm(false);
    setNewAddr({ label: 'Home', recipientName: name, phone, street: '', city: '', state: '', postalCode: '' });
    await loadAddresses();
  };

  const deleteAddress = async (id: number) => {
    await shopRequest(`/api/shop/addresses/${id}`, { method: 'DELETE' });
    await loadAddresses();
  };

  return (
    <div className="py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">My Profile</h1>
          <p className="text-xs text-slate-500">{shopUser.email} · Customer ID {shopUser.linkedCustomerId || '—'}</p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:hover:bg-rose-900/20"
        >
          <LogOut className="h-3.5 w-3.5" /> Sign Out
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={saveProfile}
          className="space-y-3 rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Account Details</h2>
          <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="Full Name" className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
          <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone Number" className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
          {msg && <p className="text-xs font-medium text-emerald-600">{msg}</p>}
          <button type="submit" className="rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white">
            Save Changes
          </button>
        </form>

        <div className="space-y-3 rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Saved Addresses</h2>
            <button
              type="button"
              onClick={() => setShowAddrForm((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 dark:text-violet-400"
            >
              <Plus className="h-3.5 w-3.5" /> Add Address
            </button>
          </div>

          {showAddrForm && (
            <form onSubmit={addAddress} className="space-y-2 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/70">
              <div className="grid grid-cols-2 gap-2">
                <input required placeholder="Label (Home/Work)" value={newAddr.label} onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })} className="rounded border border-slate-200 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                <input required placeholder="Recipient Name" value={newAddr.recipientName} onChange={(e) => setNewAddr({ ...newAddr, recipientName: e.target.value })} className="rounded border border-slate-200 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
              </div>
              <input required placeholder="Phone" value={newAddr.phone} onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })} className="w-full rounded border border-slate-200 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
              <input required placeholder="Street Address" value={newAddr.street} onChange={(e) => setNewAddr({ ...newAddr, street: e.target.value })} className="w-full rounded border border-slate-200 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
              <div className="grid grid-cols-3 gap-2">
                <input required placeholder="City" value={newAddr.city} onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })} className="rounded border border-slate-200 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                <input required placeholder="State" value={newAddr.state} onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })} className="rounded border border-slate-200 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                <input required placeholder="PIN" value={newAddr.postalCode} onChange={(e) => setNewAddr({ ...newAddr, postalCode: e.target.value })} className="rounded border border-slate-200 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
              </div>
              <button type="submit" className="rounded bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white">Save Address</button>
            </form>
          )}

          {addresses.map((a) => (
            <div key={a.id} className="flex items-start justify-between rounded-lg border border-slate-200/80 p-3 text-xs dark:border-slate-800">
              <div className="flex gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-violet-500" />
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">{a.label} — {a.recipientName}</p>
                  <p className="text-slate-500">{a.street}, {a.city}, {a.state} - {a.postalCode}</p>
                  <p className="text-slate-400">{a.phone}</p>
                </div>
              </div>
              <button type="button" onClick={() => deleteAddress(a.id)} className="text-slate-400 hover:text-rose-600">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
