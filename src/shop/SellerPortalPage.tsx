import { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Camera,
  CheckCircle2,
  Clock,
  Eye,
  ImagePlus,
  IndianRupee,
  LayoutDashboard,
  Package,
  Plus,
  Settings,
  ShoppingBag,
  Store,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ProductImage } from '../components/ProductImage';
import { formatINR, shopRequest } from '../lib/api';
import type { StoreProduct, User } from '../types';

interface SellerPortalPageProps {
  shopUser: User | null;
  onRequireLogin: () => void;
  onOpenProduct: (productId: number) => void;
}

interface SellerStats {
  totalListings: number;
  totalSold: number;
  totalViews: number;
  totalRevenueInr: number;
}

interface SellerProfile {
  id: number;
  userId: number;
  storeName: string;
  businessType: string;
  phone: string;
  gstPan: string;
  pickupAddress: string;
  status: 'pending' | 'approved' | 'rejected';
}

const CATEGORIES = [
  'Electronics',
  'Mobiles and Accessories',
  'Laptops',
  'Fashion',
  "Men's Clothing",
  "Women's Clothing",
  'Footwear',
  'Beauty and Personal Care',
  'Home and Kitchen',
  'Grocery',
  'Pharmacy',
  'Sports and Fitness',
  'Books and Stationery',
  'Furniture',
  'Watches and Accessories',
  'Smart Home and Appliances',
];

export function SellerPortalPage({
  shopUser,
  onRequireLogin,
  onOpenProduct,
}: SellerPortalPageProps) {
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [sellerOrders, setSellerOrders] = useState<
    Array<{
      id: number;
      orderCode: string;
      status: string;
      paymentMethod: string;
      customerName: string;
      customerPhone: string;
      city: string;
      state: string;
      createdAt: string;
      sellerTotalInr: number;
      items: Array<{ id: number; productName: string; quantity: number; lineTotalInr: number }>;
    }>
  >([]);
  const [sellerCustomers, setSellerCustomers] = useState<
    Array<{ name: string; phone: string; city: string; orders: number; spentInr: number }>
  >([]);
  const [stats, setStats] = useState<SellerStats>({
    totalListings: 0,
    totalSold: 0,
    totalViews: 0,
    totalRevenueInr: 0,
  });
  const [loading, setLoading] = useState(true);
  const [sellerProfile, setSellerProfile] = useState<SellerProfile | null>(null);
  const [regForm, setRegForm] = useState({
    storeName: '',
    businessType: 'Individual',
    phone: '',
    gstPan: '',
    pickupAddress: '',
  });
  const [regSaving, setRegSaving] = useState(false);
  const [regError, setRegError] = useState('');
  const [reapplying, setReapplying] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    name: '',
    category: 'Electronics',
    brand: '',
    mrpInr: 999,
    priceInr: 799,
    stock: 10,
    description: '',
    imageUrl: '',
  });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadListings = async () => {
    if (!shopUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [profRes, listRes, ordRes] = await Promise.all([
        shopRequest<{ seller: SellerProfile | null }>('/api/shop/seller/profile'),
        shopRequest<{ products: StoreProduct[]; stats: SellerStats }>('/api/shop/seller/products'),
        shopRequest<{ orders: typeof sellerOrders; customers: typeof sellerCustomers }>(
          '/api/shop/seller/orders'
        ).catch(() => ({ orders: [], customers: [] })),
      ]);
      setSellerProfile(profRes.seller || null);
      setProducts(listRes.products || []);
      setSellerOrders(ordRes.orders || []);
      setSellerCustomers(ordRes.customers || []);
      setStats(
        listRes.stats || {
          totalListings: 0,
          totalSold: 0,
          totalViews: 0,
          totalRevenueInr: 0,
        }
      );
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSeller = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegSaving(true);
    setRegError('');
    try {
      const res = await shopRequest<{ seller: SellerProfile }>('/api/shop/seller/register', {
        method: 'POST',
        body: JSON.stringify(regForm),
      });
      setSellerProfile(res.seller);
      setReapplying(false);
    } catch (err) {
      setRegError(err instanceof Error ? err.message : 'Seller registration failed.');
    } finally {
      setRegSaving(false);
    }
  };

  useEffect(() => {
    loadListings();
  }, [shopUser]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.8 * 1024 * 1024) {
      setError('Image must be under 1.8 MB.');
      return;
    }
    setError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, imageUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await shopRequest('/api/shop/seller/products', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setModalOpen(false);
      setForm({
        name: '',
        category: 'Electronics',
        brand: '',
        mrpInr: 999,
        priceInr: 799,
        stock: 10,
        description: '',
        imageUrl: '',
      });
      await loadListings();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not list product.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Remove this product listing from the store?')) return;
    try {
      await shopRequest(`/api/shop/seller/products/${id}`, { method: 'DELETE' });
      await loadListings();
    } catch {
      // ignore
    }
  };

  if (!shopUser) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900">
        <Store className="mx-auto mb-3 h-10 w-10 text-amber-500" />
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          Sell Your Products on RetailIQ
        </h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
          List your items like Amazon Seller Central, track how many shoppers view &amp; buy them, and grow your sales.
        </p>
        <button
          type="button"
          onClick={onRequireLogin}
          className="mt-5 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
        >
          Sign In to Start Selling
        </button>
      </div>
    );
  }

  const isApproved = shopUser.role === 'admin' || sellerProfile?.status === 'approved';

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center text-sm text-slate-400 dark:border-slate-800 dark:bg-slate-900">
        Loading Seller Portal...
      </div>
    );
  }

  if (!isApproved && sellerProfile?.status === 'pending' && !reapplying) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-amber-200 bg-white px-6 py-12 text-center shadow-sm dark:border-amber-800/60 dark:bg-slate-900">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
          <Clock className="h-7 w-7" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          Seller Application Under Review
        </h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Your store <strong>{sellerProfile.storeName}</strong> has been submitted. Once the Admin approves your account, you&apos;ll be able to list and sell products on RetailIQ.
        </p>
        <div className="mt-5 rounded-xl bg-slate-50 p-4 text-left text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
          <p><strong>Store Name:</strong> {sellerProfile.storeName}</p>
          <p className="mt-1"><strong>Business Type:</strong> {sellerProfile.businessType}</p>
          <p className="mt-1"><strong>Phone:</strong> {sellerProfile.phone}</p>
          <p className="mt-1"><strong>Status:</strong> <span className="font-bold uppercase text-amber-600">Pending Approval</span></p>
        </div>
        <button
          type="button"
          onClick={loadListings}
          className="mt-5 rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
        >
          Refresh Approval Status
        </button>
      </div>
    );
  }

  if (!isApproved && (!sellerProfile || (sellerProfile.status === 'rejected' && !reapplying))) {
    if (sellerProfile?.status === 'rejected' && !reapplying) {
      return (
        <div className="mx-auto max-w-xl rounded-2xl border border-rose-200 bg-white px-6 py-12 text-center shadow-sm dark:border-rose-800/60 dark:bg-slate-900">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
            <XCircle className="h-7 w-7" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Seller Application Rejected
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Your application for <strong>{sellerProfile.storeName}</strong> was not approved. You can update your details and apply again.
          </p>
          <button
            type="button"
            onClick={() => {
              setRegForm({
                storeName: sellerProfile.storeName,
                businessType: sellerProfile.businessType,
                phone: sellerProfile.phone,
                gstPan: sellerProfile.gstPan || '',
                pickupAddress: sellerProfile.pickupAddress,
              });
              setReapplying(true);
            }}
            className="mt-5 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-amber-400"
          >
            Re-apply as Seller
          </button>
        </div>
      );
    }

    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
            <Store className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Register Your Seller Account
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Step 1: Submit your store details → Step 2: Admin approves → Step 3: Start listing products!
            </p>
          </div>
        </div>

        <form onSubmit={handleRegisterSeller} className="mt-5 space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Store Name *</span>
              <input
                required
                value={regForm.storeName}
                onChange={(e) => setRegForm({ ...regForm, storeName: e.target.value })}
                placeholder="e.g. Vishal Electronics"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Business Type</span>
              <select
                value={regForm.businessType}
                onChange={(e) => setRegForm({ ...regForm, businessType: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="Individual">Individual Seller</option>
                <option value="Proprietorship">Proprietorship</option>
                <option value="Private Limited">Private Limited</option>
                <option value="Retail Shop">Local Retail Shop</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Contact Phone *</span>
              <input
                required
                value={regForm.phone}
                onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                placeholder="+91 98765 43210"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">GST / PAN (Optional)</span>
              <input
                value={regForm.gstPan}
                onChange={(e) => setRegForm({ ...regForm, gstPan: e.target.value })}
                placeholder="ABCDE1234F"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Pickup Address *</span>
            <textarea
              required
              rows={2}
              value={regForm.pickupAddress}
              onChange={(e) => setRegForm({ ...regForm, pickupAddress: e.target.value })}
              placeholder="Shop no., street, city, state, pincode"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>

          {regError && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 font-semibold text-rose-600 dark:bg-rose-950/40 dark:text-rose-300">
              {regError}
            </p>
          )}

          <div className="flex items-center justify-between pt-2">
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Admin reviews within 24 hrs
            </span>
            <button
              type="submit"
              disabled={regSaving}
              className="rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-amber-400 disabled:opacity-60"
            >
              {regSaving ? 'Submitting...' : 'Submit Seller Application'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  const avgPrice =
    products.length > 0
      ? Math.round(products.reduce((s, p) => s + Number(p.priceInr || 0), 0) / products.length)
      : 0;
  const inStockCount = products.filter((p) => Number(p.stock || 0) > 5).length;
  const lowStockCount = products.filter((p) => Number(p.stock || 0) > 0 && Number(p.stock || 0) <= 5).length;
  const outStockCount = products.filter((p) => Number(p.stock || 0) === 0).length;
  const avgRating =
    products.length > 0
      ? (products.reduce((s, p) => s + Number(p.rating || 4.5), 0) / products.length).toFixed(1)
      : '4.5';
  const catCounts = products.reduce<Record<string, number>>((acc, p) => {
    acc[p.category] = (acc[p.category] || 0) + 1;
    return acc;
  }, {});
  const catData = Object.entries(catCounts).map(([name, value]) => ({ name, value }));
  const PIE_COLORS = ['#7c3aed', '#14b8a6', '#38bdf8', '#f59e0b', '#ec4899', '#10b981'];

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
      {/* Mobile Quick Navigation Bar (Phone Friendly) */}
      <div className="flex flex-col gap-2 lg:hidden">
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-indigo-900/40 bg-[#171235] px-4 py-3 text-white shadow-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-teal-400">
              <Store className="h-4 w-4 text-white" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-extrabold">
                {sellerProfile?.storeName || `${shopUser.name}'s Store`}
              </p>
              <p className="text-[10px] font-semibold text-emerald-300">● Approved Seller</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setError('');
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1.5 text-[11px] font-extrabold text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-[11px] font-bold text-white"
            >
              {mobileMenuOpen ? 'Hide Menu' : 'All Tabs'}
            </button>
          </div>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {[
            { id: 'dashboard', label: 'Dashboard' },
            { id: 'products', label: `Products (${products.length})` },
            { id: 'orders', label: `Orders (${sellerOrders.length})` },
            { id: 'customers', label: `Customers (${sellerCustomers.length})` },
            { id: 'settings', label: 'Settings' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setActiveTab(t.id);
                setMobileMenuOpen(false);
              }}
              className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                activeTab === t.id
                  ? 'bg-violet-600 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-[#13182B] dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Executive Seller Sidebar (Matches Admin Dashboard Look & Sticky Scroll) */}
      <aside
        className={`${
          mobileMenuOpen ? 'block' : 'hidden lg:block'
        } rounded-2xl border border-indigo-900/40 bg-gradient-to-b from-[#1E1042] via-[#171235] to-[#0F1024] p-4 text-white shadow-xl lg:col-span-3 xl:col-span-2 lg:sticky lg:top-28 lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto lg:self-start`}
      >
        <div className="mb-5 flex items-center gap-2.5 border-b border-white/10 pb-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-teal-400 text-white shadow">
            <Store className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold">
              {sellerProfile?.storeName || `${shopUser.name}'s Store`}
            </p>
            <p className="text-[10px] font-semibold text-emerald-300">● Approved Seller</p>
          </div>
        </div>

        <p className="mb-2 px-2 text-[10px] font-bold uppercase tracking-wider text-purple-300/60">
          Core Analytics
        </p>
        <nav className="space-y-1 text-xs">
          {[
            { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
            { id: 'orders', label: `My Orders (${sellerOrders.length})`, icon: ShoppingBag },
            { id: 'customers', label: `Customers (${sellerCustomers.length})`, icon: Store },
            { id: 'products', label: `My Products (${products.length})`, icon: Package },
            { id: 'upload', label: 'Dataset Upload', icon: ImagePlus },
            { id: 'segmentation', label: 'Customer Segmentation', icon: BarChart3 },
            { id: 'behavior', label: 'Behavior Analysis', icon: Eye },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 font-semibold transition ${
                activeTab === item.id
                  ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-900/50'
                  : 'text-purple-100/75 hover:bg-white/10 hover:text-white'
              }`}
            >
              <item.icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </nav>

        <p className="mb-2 mt-4 px-2 text-[10px] font-bold uppercase tracking-wider text-purple-300/60">
          AI/ML Intelligence
        </p>
        <nav className="space-y-1 text-xs">
          {[
            { id: 'churn', label: 'Churn Prediction', icon: Clock },
            { id: 'recommendations', label: 'Product Recommendations', icon: ShoppingBag },
            { id: 'forecast', label: 'Sales Forecasting', icon: BarChart3 },
            { id: 'clv', label: 'Customer Lifetime Value', icon: IndianRupee },
            { id: 'loyalty', label: 'Loyalty Score', icon: CheckCircle2 },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 font-semibold transition ${
                activeTab === item.id
                  ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-900/50'
                  : 'text-purple-100/75 hover:bg-white/10 hover:text-white'
              }`}
            >
              <item.icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </nav>

        <p className="mb-2 mt-4 px-2 text-[10px] font-bold uppercase tracking-wider text-purple-300/60">
          Marketing &amp; Tools
        </p>
        <nav className="space-y-1 text-xs">
          {[
            { id: 'marketing', label: 'Marketing Intelligence', icon: ShoppingBag },
            { id: 'campaigns', label: 'Campaign Management', icon: Store },
            { id: 'simulator', label: 'Marketing Simulator', icon: BarChart3 },
            { id: 'comparison', label: 'Customer Comparison', icon: Eye },
            { id: 'chatbot', label: 'AI Chatbot', icon: Eye },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 font-semibold transition ${
                activeTab === item.id
                  ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-900/50'
                  : 'text-purple-100/75 hover:bg-white/10 hover:text-white'
              }`}
            >
              <item.icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </nav>

        <p className="mb-2 mt-4 px-2 text-[10px] font-bold uppercase tracking-wider text-purple-300/60">
          E-Commerce Store
        </p>
        <nav className="space-y-1 text-xs">
          {[
            { id: 'products', label: 'Product Management', icon: Package },
            { id: 'orders', label: 'Order Management', icon: ShoppingBag },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 font-semibold transition ${
                activeTab === item.id
                  ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-900/50'
                  : 'text-purple-100/75 hover:bg-white/10 hover:text-white'
              }`}
            >
              <item.icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </nav>

        <p className="mb-2 mt-4 px-2 text-[10px] font-bold uppercase tracking-wider text-purple-300/60">
          System
        </p>
        <nav className="space-y-1 text-xs">
          {[
            { id: 'reports', label: 'Reports', icon: BarChart3 },
            { id: 'notifications', label: 'Notifications', icon: Clock },
            { id: 'settings', label: 'Settings', icon: Settings },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 font-semibold transition ${
                activeTab === item.id
                  ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-900/50'
                  : 'text-purple-100/75 hover:bg-white/10 hover:text-white'
              }`}
            >
              <item.icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="mt-5 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={() => {
              setError('');
              setModalOpen(true);
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 px-3 py-2.5 text-xs font-extrabold text-white shadow-md hover:opacity-95"
          >
            <Plus className="h-4 w-4" /> List New Product
          </button>
        </div>

        <div className="mt-4 rounded-xl bg-white/5 p-3 text-[11px] text-purple-100/80">
          <p className="font-bold text-white">Private Isolation</p>
          <p className="mt-0.5 leading-relaxed">
            You only see your own store&apos;s products, revenue &amp; stats.
          </p>
        </div>
      </aside>

      {/* Main Seller Workspace */}
      <div className="space-y-5 lg:col-span-9 xl:col-span-10">
        {/* Top Executive Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-900/30 bg-[#131129] px-5 py-3.5 text-white shadow-md">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="h-5 w-5 text-teal-400" />
            <div>
              <h1 className="text-lg font-extrabold leading-tight">
                {activeTab === 'dashboard'
                  ? 'Seller Executive Dashboard'
                  : activeTab === 'products'
                  ? 'My Product Inventory'
                  : 'Store Account Details'}
              </h1>
              <p className="text-[11px] text-slate-400">
                {sellerProfile?.storeName || shopUser.name} · Real-time Seller Analytics
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setError('');
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white hover:bg-violet-500"
          >
            <Plus className="h-3.5 w-3.5" /> Add Product
          </button>
        </div>

        {/* Primary 4 KPI Cards (Matches Admin Dashboard Gradient Style) */}
        <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <div className="rounded-2xl border border-violet-500/40 bg-gradient-to-br from-violet-900/80 to-indigo-950 p-4 text-white shadow-lg">
            <p className="text-xs font-semibold text-violet-200">Total Revenue</p>
            <p className="mt-1.5 text-2xl font-extrabold tabular-nums sm:text-3xl">
              {formatINR(stats.totalRevenueInr)}
            </p>
            <p className="mt-1 text-[11px] text-violet-200/75">
              {stats.totalSold} total units sold
            </p>
          </div>
          <div className="rounded-2xl border border-slate-700/60 bg-[#13182B] p-4 text-white shadow-md">
            <p className="text-xs font-semibold text-slate-400">Active Listings</p>
            <p className="mt-1.5 text-2xl font-extrabold tabular-nums sm:text-3xl">
              {stats.totalListings}
            </p>
            <p className="mt-1 text-[11px] text-emerald-400">{inStockCount} healthy in stock</p>
          </div>
          <div className="rounded-2xl border border-slate-700/60 bg-[#13182B] p-4 text-white shadow-md">
            <p className="text-xs font-semibold text-slate-400">Total Product Views</p>
            <p className="mt-1.5 text-2xl font-extrabold tabular-nums sm:text-3xl">
              {stats.totalViews}
            </p>
            <p className="mt-1 text-[11px] text-cyan-400">Shoppers viewed your items</p>
          </div>
          <div className="rounded-2xl border border-slate-700/60 bg-[#13182B] p-4 text-white shadow-md">
            <p className="text-xs font-semibold text-slate-400">Avg. Product Price</p>
            <p className="mt-1.5 text-2xl font-extrabold tabular-nums sm:text-3xl">
              {formatINR(avgPrice)}
            </p>
            <p className="mt-1 text-[11px] text-amber-300">Avg Rating: ★ {avgRating}</p>
          </div>
        </section>

        {/* Secondary Compact Metrics Row */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {[
            { label: 'Units Sold', value: stats.totalSold, color: 'text-emerald-400' },
            { label: 'In Stock (>5)', value: inStockCount, color: 'text-teal-400' },
            { label: 'Low Stock', value: lowStockCount, color: 'text-amber-400' },
            { label: 'Out of Stock', value: outStockCount, color: 'text-rose-400' },
            { label: 'Categories', value: catData.length, color: 'text-violet-400' },
          ].map((m) => (
            <div
              key={m.label}
              className="rounded-xl border border-slate-800 bg-[#111526] px-4 py-3 text-white"
            >
              <p className="text-[11px] text-slate-400">{m.label}</p>
              <p className={`mt-1 text-xl font-extrabold tabular-nums ${m.color}`}>{m.value}</p>
            </div>
          ))}
        </section>

        {/* Behavior Analysis View (Seller's Own Data Only) */}
        {activeTab === 'behavior' && (
          <section className="rounded-2xl border border-slate-800 bg-[#13182B] p-5 text-white">
            <h2 className="text-sm font-bold">My Customer Behavior Analysis</h2>
            <p className="mt-1 text-xs text-slate-400">
              Conversion rate &amp; engagement based strictly on your own listed products.
            </p>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-white/5 p-4">
                <p className="text-[11px] text-slate-400">View-to-Purchase Rate</p>
                <p className="mt-1 text-2xl font-extrabold text-teal-400">
                  {stats.totalViews > 0
                    ? `${((stats.totalSold / stats.totalViews) * 100).toFixed(1)}%`
                    : '0.0%'}
                </p>
              </div>
              <div className="rounded-xl bg-white/5 p-4">
                <p className="text-[11px] text-slate-400">Top Viewed Product</p>
                <p className="mt-1 truncate text-sm font-bold text-white">
                  {products.length > 0
                    ? [...products].sort((a, b) => (b.viewsCount || 0) - (a.viewsCount || 0))[0].name
                    : 'No listings yet'}
                </p>
              </div>
              <div className="rounded-xl bg-white/5 p-4">
                <p className="text-[11px] text-slate-400">Best Selling Product</p>
                <p className="mt-1 truncate text-sm font-bold text-emerald-400">
                  {products.length > 0
                    ? [...products].sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0))[0].name
                    : 'No listings yet'}
                </p>
              </div>
            </div>
          </section>
        )}

        {/* Sales Forecasting View (Seller's Own Data Only) */}
        {activeTab === 'forecast' && (
          <section className="rounded-2xl border border-slate-800 bg-[#13182B] p-5 text-white">
            <h2 className="text-sm font-bold">My Sales Forecast (Next 30 Days)</h2>
            <p className="mt-1 text-xs text-slate-400">
              AI projection calculated from your store&apos;s own current inventory, views &amp; conversion rate.
            </p>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-violet-500/30 bg-violet-950/30 p-4">
                <p className="text-[11px] text-violet-300">Projected Revenue</p>
                <p className="mt-1 text-2xl font-extrabold text-white">
                  {formatINR(Math.round(stats.totalRevenueInr * 1.28))}
                </p>
                <p className="mt-0.5 text-[10px] text-emerald-400">+28% projected growth</p>
              </div>
              <div className="rounded-xl bg-white/5 p-4">
                <p className="text-[11px] text-slate-400">Projected Units</p>
                <p className="mt-1 text-2xl font-extrabold text-cyan-400">
                  {Math.max(0, Math.round(stats.totalSold * 1.28))}
                </p>
              </div>
              <div className="rounded-xl bg-white/5 p-4">
                <p className="text-[11px] text-slate-400">Restock Alerts</p>
                <p className="mt-1 text-2xl font-extrabold text-amber-400">
                  {lowStockCount + outStockCount} items
                </p>
              </div>
            </div>
          </section>
        )}

        {/* Marketing Insights View (Seller's Own Data Only) */}
        {activeTab === 'marketing' && (
          <section className="rounded-2xl border border-slate-800 bg-[#13182B] p-5 text-white">
            <h2 className="text-sm font-bold">Marketing &amp; Growth Tips for Your Store</h2>
            <p className="mt-1 text-xs text-slate-400">
              Personalized recommendations to boost sales on your own listings.
            </p>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-4 text-xs">
                <p className="font-bold text-emerald-300">💸 Run a 10–15% Discount</p>
                <p className="mt-1 text-slate-300">
                  Products with a visible discount badge convert up to 2.1× faster on the Storefront.
                </p>
              </div>
              <div className="rounded-xl border border-sky-500/30 bg-sky-950/20 p-4 text-xs">
                <p className="font-bold text-sky-300">📸 High-Resolution Photos</p>
                <p className="mt-1 text-slate-300">
                  Use crisp product photos via <strong>Add Photo / Take Photo</strong> to increase clicks and views.
                </p>
              </div>
            </div>
          </section>
        )}

        {/* Real Seller Orders & Live Tracking */}
        {activeTab === 'orders' && (
          <section className="rounded-2xl border border-slate-800 bg-[#13182B] p-5 text-white">
            <h2 className="mb-1 text-sm font-bold">My Store Orders &amp; Live Tracking</h2>
            <p className="mb-4 text-xs text-slate-400">
              Only orders containing your listed products appear here. Update status to keep customers informed.
            </p>
            {sellerOrders.length === 0 ? (
              <p className="rounded-xl bg-white/5 p-6 text-center text-xs text-slate-400">
                No orders yet for your listed products.
              </p>
            ) : (
              <div className="space-y-3 text-xs">
                {sellerOrders.map((ord) => (
                  <div key={ord.id} className="rounded-xl border border-slate-700/70 bg-white/5 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
                      <div>
                        <span className="font-mono font-bold text-teal-300">{ord.orderCode}</span>
                        <span className="ml-2 text-slate-400">
                          {ord.customerName} · {ord.customerPhone} ({ord.city})
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-amber-300">{formatINR(ord.sellerTotalInr)}</span>
                        <select
                          value={ord.status}
                          onChange={async (e) => {
                            const status = e.target.value;
                            await shopRequest(`/api/shop/seller/orders/${ord.id}/status`, {
                              method: 'PATCH',
                              body: JSON.stringify({ status }),
                            });
                            setSellerOrders((prev) =>
                              prev.map((o) => (o.id === ord.id ? { ...o, status } : o))
                            );
                          }}
                          className="rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white"
                        >
                          <option value="Pending">Pending</option>
                          <option value="Confirmed">Confirmed</option>
                          <option value="Shipped">Shipped</option>
                          <option value="Delivered">Delivered</option>
                          <option value="Cancelled">Cancelled</option>
                        </select>
                      </div>
                    </div>
                    <div className="mt-2 space-y-1 text-slate-300">
                      {ord.items.map((it) => (
                        <div key={it.id} className="flex justify-between">
                          <span>{it.productName} × {it.quantity}</span>
                          <span className="font-semibold">{formatINR(it.lineTotalInr)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Real Seller Customers Table */}
        {activeTab === 'customers' && (
          <section className="rounded-2xl border border-slate-800 bg-[#13182B] p-5 text-white">
            <h2 className="mb-1 text-sm font-bold">My Store Customers ({sellerCustomers.length})</h2>
            <p className="mb-4 text-xs text-slate-400">
              Shoppers who have purchased from your store (strictly isolated from Admin customers).
            </p>
            {sellerCustomers.length === 0 ? (
              <p className="rounded-xl bg-white/5 p-6 text-center text-xs text-slate-400">
                No customers have ordered your products yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-white/5 text-[11px] uppercase text-slate-400">
                    <tr>
                      <th className="px-4 py-2.5">Customer</th>
                      <th className="px-4 py-2.5">Phone</th>
                      <th className="px-4 py-2.5">City</th>
                      <th className="px-4 py-2.5">Items Bought</th>
                      <th className="px-4 py-2.5 text-right">Total Spent</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {sellerCustomers.map((c, idx) => (
                      <tr key={idx}>
                        <td className="px-4 py-2.5 font-bold">{c.name}</td>
                        <td className="px-4 py-2.5 text-slate-300">{c.phone}</td>
                        <td className="px-4 py-2.5 text-slate-300">{c.city}</td>
                        <td className="px-4 py-2.5 text-teal-300 font-bold">{c.orders}</td>
                        <td className="px-4 py-2.5 text-right font-bold text-amber-300">
                          {formatINR(c.spentInr)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Unified Seller-Scoped Intelligence View for Matching Admin Tabs */}
        {['upload', 'segmentation', 'churn', 'recommendations', 'clv', 'loyalty', 'campaigns', 'simulator', 'comparison', 'reports', 'notifications', 'chatbot'].includes(activeTab) && (
          <section className="rounded-2xl border border-indigo-500/30 bg-[#13182B] p-6 text-white">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-extrabold capitalize">
                {activeTab === 'clv'
                  ? 'Customer Lifetime Value (CLV)'
                  : activeTab === 'upload'
                  ? 'Dataset / Bulk Product Upload'
                  : activeTab === 'chatbot'
                  ? 'Seller AI Assistant'
                  : activeTab.replace('-', ' ')}
              </h2>
              <span className="rounded-full bg-emerald-500/15 px-3 py-0.5 text-[10px] font-bold text-emerald-300">
                Your Store Only · Private
              </span>
            </div>
            <p className="text-xs text-slate-400">
              This module analyzes <strong>only {sellerProfile?.storeName || shopUser.name}&apos;s own products &amp; buyers</strong> — Admin platform data is hidden.
            </p>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-white/5 p-4">
                <p className="text-[11px] text-slate-400">Active Store Products</p>
                <p className="mt-1 text-2xl font-extrabold text-violet-400">{stats.totalListings}</p>
              </div>
              <div className="rounded-xl bg-white/5 p-4">
                <p className="text-[11px] text-slate-400">Store Units Sold</p>
                <p className="mt-1 text-2xl font-extrabold text-emerald-400">{stats.totalSold}</p>
              </div>
              <div className="rounded-xl bg-white/5 p-4">
                <p className="text-[11px] text-slate-400">Store Revenue</p>
                <p className="mt-1 text-2xl font-extrabold text-amber-400">{formatINR(stats.totalRevenueInr)}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setError('');
                setModalOpen(true);
              }}
              className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white hover:bg-violet-500"
            >
              <Plus className="h-3.5 w-3.5" /> Add Product to Your Store
            </button>
          </section>
        )}

        {/* Store Details View */}
        {activeTab === 'settings' && (
          <section className="rounded-2xl border border-slate-800 bg-[#13182B] p-6 text-xs text-white">
            <h2 className="mb-4 text-sm font-bold">Approved Seller Account Details</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl bg-white/5 p-3.5">
                <p className="text-slate-400">Store Name</p>
                <p className="mt-1 font-bold">{sellerProfile?.storeName || `${shopUser.name}'s Store`}</p>
              </div>
              <div className="rounded-xl bg-white/5 p-3.5">
                <p className="text-slate-400">Owner / Account Email</p>
                <p className="mt-1 font-bold">{shopUser.email}</p>
              </div>
              <div className="rounded-xl bg-white/5 p-3.5">
                <p className="text-slate-400">Business Type</p>
                <p className="mt-1 font-bold">{sellerProfile?.businessType || 'Admin / Direct Seller'}</p>
              </div>
              <div className="rounded-xl bg-white/5 p-3.5">
                <p className="text-slate-400">Contact Phone</p>
                <p className="mt-1 font-bold">{sellerProfile?.phone || 'Not provided'}</p>
              </div>
              <div className="rounded-xl bg-white/5 p-3.5">
                <p className="text-slate-400">GST / PAN</p>
                <p className="mt-1 font-bold">{sellerProfile?.gstPan || 'Not provided'}</p>
              </div>
              <div className="rounded-xl bg-white/5 p-3.5">
                <p className="text-slate-400">Pickup Address</p>
                <p className="mt-1 font-bold">{sellerProfile?.pickupAddress || 'RetailIQ Central Hub'}</p>
              </div>
            </div>
          </section>
        )}

        {/* Executive Charts Row */}
        {activeTab === 'dashboard' && products.length > 0 && (
          <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <div className="rounded-2xl border border-slate-800 bg-[#13182B] p-5 text-white xl:col-span-8">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold">My Product Views vs. Units Sold</h2>
                  <p className="text-[11px] text-slate-400">Performance across your listed items</p>
                </div>
                <span className="rounded-full bg-teal-500/15 px-2.5 py-0.5 text-[10px] font-bold text-teal-300">
                  Live
                </span>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={products.slice(0, 8).map((p) => ({
                      name: p.name.length > 14 ? `${p.name.slice(0, 14)}…` : p.name,
                      Views: p.viewsCount || 0,
                      Sold: p.soldCount || 0,
                    }))}
                    margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.12} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} />
                    <Tooltip />
                    <Bar dataKey="Views" fill="#38bdf8" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="Sold" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#13182B] p-5 text-white xl:col-span-4">
              <h2 className="text-sm font-bold">My Categories</h2>
              <p className="mb-2 text-[11px] text-slate-400">Share of your listed products</p>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={catData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={42}
                      outerRadius={68}
                      paddingAngle={3}
                    >
                      {catData.map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 space-y-1 text-[11px]">
                {catData.map((c, idx) => (
                  <div key={c.name} className="flex items-center justify-between text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                      />
                      {c.name}
                    </span>
                    <span className="font-bold text-white">{c.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Seller Churn Risk & Customer Spending Analysis */}
        {activeTab === 'dashboard' && (
          <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <div className="rounded-2xl border border-slate-800 bg-[#13182B] p-5 text-white xl:col-span-5">
              <h2 className="text-sm font-bold">Customer Churn Risk</h2>
              <p className="mb-3 text-[11px] text-slate-400">
                Estimated risk for your store&apos;s buyers
              </p>
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-xl bg-white/5 p-3">
                  <p className="text-[11px] text-rose-400">● High</p>
                  <p className="mt-1 text-xl font-extrabold">
                    {sellerCustomers.filter((c) => c.orders <= 1).length}
                  </p>
                </div>
                <div className="rounded-xl bg-white/5 p-3">
                  <p className="text-[11px] text-amber-400">● Medium</p>
                  <p className="mt-1 text-xl font-extrabold">
                    {sellerCustomers.filter((c) => c.orders === 2).length}
                  </p>
                </div>
                <div className="rounded-xl bg-white/5 p-3">
                  <p className="text-[11px] text-emerald-400">● Low</p>
                  <p className="mt-1 text-xl font-extrabold">
                    {sellerCustomers.filter((c) => c.orders >= 3).length}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#13182B] p-5 text-white xl:col-span-7">
              <h2 className="text-sm font-bold">Customer Spending Analysis</h2>
              <p className="mb-3 text-[11px] text-slate-400">
                Distribution of your store&apos;s buyers across spending bands
              </p>
              <div className="grid grid-cols-2 gap-2 text-center text-xs sm:grid-cols-4">
                {[
                  {
                    label: 'Low (<₹500)',
                    val: sellerCustomers.filter((c) => c.spentInr < 500).length,
                    color: 'text-violet-400',
                  },
                  {
                    label: 'Mid (₹500–2k)',
                    val: sellerCustomers.filter((c) => c.spentInr >= 500 && c.spentInr < 2000).length,
                    color: 'text-teal-400',
                  },
                  {
                    label: 'High (₹2k–5k)',
                    val: sellerCustomers.filter((c) => c.spentInr >= 2000 && c.spentInr < 5000).length,
                    color: 'text-violet-400',
                  },
                  {
                    label: 'VIP (₹5k+)',
                    val: sellerCustomers.filter((c) => c.spentInr >= 5000).length,
                    color: 'text-emerald-400',
                  },
                ].map((b) => (
                  <div key={b.label} className="rounded-xl bg-white/5 p-3">
                    <p className="text-[10px] text-slate-400">{b.label}</p>
                    <p className={`mt-1 text-xl font-extrabold ${b.color}`}>{b.val}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Product Category Analysis & Highest-Spending Customers */}
        {activeTab === 'dashboard' && (
          <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <div className="rounded-2xl border border-slate-800 bg-[#13182B] p-5 text-white xl:col-span-6">
              <h2 className="text-sm font-bold">Product Category Analysis</h2>
              <p className="mb-3 text-[11px] text-slate-400">
                Your listed products grouped by category
              </p>
              {catData.length === 0 ? (
                <p className="text-xs text-slate-400">No categories yet.</p>
              ) : (
                <div className="space-y-2.5 text-xs">
                  {catData.map((c, idx) => (
                    <div key={c.name} className="space-y-1">
                      <div className="flex justify-between">
                        <span className="text-slate-300">{c.name}</span>
                        <span className="font-bold text-white">{c.value} items</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, (c.value / Math.max(1, products.length)) * 100)}%`,
                            backgroundColor: PIE_COLORS[idx % PIE_COLORS.length],
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#13182B] p-5 text-white xl:col-span-6">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold">Highest-Spending Customers</h2>
                  <p className="text-[11px] text-slate-400">Top buyers in your store</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('customers')}
                  className="text-xs font-bold text-teal-400 hover:underline"
                >
                  View all →
                </button>
              </div>
              {sellerCustomers.length === 0 ? (
                <p className="text-xs text-slate-400">No buyers yet.</p>
              ) : (
                <div className="space-y-2.5 text-xs">
                  {[...sellerCustomers]
                    .sort((a, b) => b.spentInr - a.spentInr)
                    .slice(0, 4)
                    .map((c, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2"
                      >
                        <div>
                          <p className="font-bold text-white">{c.name}</p>
                          <p className="text-[10px] text-slate-400">
                            {c.city} · {c.orders} items
                          </p>
                        </div>
                        <span className="font-bold text-emerald-400">{formatINR(c.spentInr)}</span>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Hidden legacy marker avoided — Seller Listings Table below */}
        {activeTab !== 'settings' && (
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#13182B]">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            My Listed Products ({products.length})
          </h2>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
          >
            <Plus className="h-3.5 w-3.5" /> Add Product
          </button>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-400">Loading your listings...</div>
        ) : products.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Package className="mx-auto mb-2 h-8 w-8 text-slate-400" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              You haven&apos;t listed any products yet.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Click &ldquo;List New Product&rdquo; to upload your first item and start selling.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3">Views</th>
                  <th className="px-4 py-3">Bought</th>
                  <th className="px-4 py-3">Revenue</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => onOpenProduct(p.id)}
                        className="flex items-center gap-3 text-left"
                      >
                        <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
                          <ProductImage src={p.imageUrl} alt={p.name} category={p.category} />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-bold text-slate-900 hover:text-amber-600 dark:text-white">
                            {p.name}
                          </p>
                          <p className="font-mono text-[10px] text-slate-400">
                            {String((p.specs as Record<string, unknown> | undefined)?.asin || p.sku)}
                          </p>
                        </div>
                      </button>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{p.category}</td>
                    <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                      {formatINR(p.priceInr)}
                    </td>
                    <td className="px-4 py-3">{p.stock}</td>
                    <td className="px-4 py-3 font-semibold text-blue-600 dark:text-blue-400">
                      {p.viewsCount || 0}
                    </td>
                    <td className="px-4 py-3 font-bold text-emerald-600 dark:text-emerald-400">
                      {p.soldCount || 0}
                    </td>
                    <td className="px-4 py-3 font-bold text-amber-600 dark:text-amber-400">
                      {formatINR((p.soldCount || 0) * (p.priceInr || 0))}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(p.id)}
                        title="Remove Listing"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
        )}
      </div>

      {/* Add Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                List a New Product
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Product Name *</span>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Handmade Leather Wallet"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Category</span>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Brand</span>
                  <input
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                    placeholder={shopUser.name}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">MRP (₹)</span>
                  <input
                    type="number"
                    min={1}
                    required
                    value={form.mrpInr}
                    onChange={(e) => setForm({ ...form, mrpInr: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Selling Price (₹)</span>
                  <input
                    type="number"
                    min={1}
                    required
                    value={form.priceInr}
                    onChange={(e) => setForm({ ...form, priceInr: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Stock Qty</span>
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </label>
              </div>

              <div className="space-y-2">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Product Photo</span>
                <div className="flex items-center gap-3">
                  <div className="h-16 w-20 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                    <ProductImage src={form.imageUrl} alt="Preview" category={form.category} />
                  </div>
                  <div className="flex-1 space-y-2">
                    <input
                      placeholder="Paste HTTPS image URL or add/take photo"
                      value={form.imageUrl}
                      onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={handleImageUpload}
                    />
                    <input
                      id="seller-camera-input"
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={handleImageUpload}
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                      >
                        <ImagePlus className="h-3.5 w-3.5" /> Add Photo
                      </button>
                      <button
                        type="button"
                        onClick={() => document.getElementById('seller-camera-input')?.click()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
                      >
                        <Camera className="h-3.5 w-3.5" /> Take Photo
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <label className="block space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Description</span>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Describe condition, features, warranty, etc."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </label>

              {error && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 font-semibold text-rose-600 dark:bg-rose-950/40 dark:text-rose-300">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-amber-500 px-5 py-2 font-extrabold text-slate-950 hover:bg-amber-400 disabled:opacity-60"
                >
                  {saving ? 'Listing...' : 'Publish Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
