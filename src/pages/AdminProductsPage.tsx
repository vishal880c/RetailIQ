import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Download,
  Edit3,
  ImagePlus,
  Package,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ProductImage } from '../components/ProductImage';
import { apiRequest, formatINR, getAuthToken } from '../lib/api';
import type { StoreCategory, StoreProduct } from '../types';

interface ProductsSummary {
  totalProducts: number;
  inStock: number;
  lowStock: number;
  outOfStock: number;
  totalInventoryValueInr: number;
}

const EMPTY_FORM = {
  sku: '',
  name: '',
  category: 'Electronics',
  brand: 'RetailIQ',
  mrpInr: 1999,
  discountPercent: 15,
  marginPercent: 38,
  rating: 4.5,
  stock: 25,
  description: '',
  imageUrl: '',
  isFeatured: false,
  isTrending: false,
  isBestseller: false,
  isNewArrival: true,
};

export function AdminProductsPage({ onDataChanged }: { onDataChanged?: () => void }) {
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [categories, setCategories] = useState<StoreCategory[]>([]);
  const [summary, setSummary] = useState<ProductsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [stockFilter, setStockFilter] = useState<'all' | 'in' | 'low' | 'out'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<StoreProduct | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [sellers, setSellers] = useState<
    Array<{
      id: number;
      userName: string;
      userEmail: string;
      storeName: string;
      businessType: string;
      phone: string;
      gstPan: string;
      pickupAddress: string;
      status: 'pending' | 'approved' | 'rejected';
    }>
  >([]);

  const loadSellers = async () => {
    try {
      const res = await apiRequest<{ sellers: typeof sellers }>('/api/admin/sellers');
      setSellers(res.sellers || []);
    } catch {
      // ignore
    }
  };

  const updateSellerStatus = async (id: number, status: 'approved' | 'rejected') => {
    try {
      await apiRequest(`/api/admin/sellers/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      notify(`Seller application ${status}.`);
      loadSellers();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update seller status.');
    }
  };

  const fileInputRef = useRef<HTMLInputElement>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((t) => (t === msg ? '' : t)), 3000);
  };

  const loadProducts = async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (categoryFilter !== 'All') qs.set('category', categoryFilter);
      if (stockFilter !== 'all') qs.set('stock', stockFilter);
      const res = await apiRequest<{
        products: StoreProduct[];
        summary: ProductsSummary;
        categories: StoreCategory[];
      }>(`/api/admin/products?${qs.toString()}`);
      setProducts(res.products);
      setSummary(res.summary);
      setCategories(res.categories);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load products.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
    loadSellers();
  }, [categoryFilter, stockFilter]);

  const openAddModal = () => {
    setEditingProduct(null);
    setForm({ ...EMPTY_FORM, category: categories[0]?.name || 'Electronics' });
    setModalOpen(true);
  };

  const openEditModal = (p: StoreProduct) => {
    setEditingProduct(p);
    setForm({
      sku: p.sku,
      name: p.name,
      category: p.category,
      brand: p.brand || 'RetailIQ',
      mrpInr: p.mrpInr || Math.round(p.price * 84),
      discountPercent: p.discountPercent || 0,
      marginPercent: p.marginPercent || 38,
      rating: p.rating || 4.5,
      stock: p.stock || 0,
      description: p.description || '',
      imageUrl: p.imageUrl || '',
      isFeatured: Boolean(p.isFeatured),
      isTrending: Boolean(p.isTrending),
      isBestseller: Boolean(p.isBestseller),
      isNewArrival: Boolean(p.isNewArrival),
    });
    setModalOpen(true);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      notify('Only JPEG, PNG, or WebP images are allowed.');
      return;
    }
    if (file.size > 1.8 * 1024 * 1024) {
      notify('Image must be under 1.8 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, imageUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editingProduct) {
        await apiRequest(`/api/admin/products/${editingProduct.id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
        notify(`Updated "${form.name}"`);
      } else {
        await apiRequest('/api/admin/products', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        notify(`Added new product "${form.name}"`);
      }
      setModalOpen(false);
      await loadProducts();
      onDataChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (p: StoreProduct) => {
    if (!window.confirm(`Remove "${p.name}" (${p.sku}) from the storefront catalog?`)) return;
    try {
      await apiRequest(`/api/admin/products/${p.id}`, { method: 'DELETE' });
      notify(`Removed "${p.name}"`);
      await loadProducts();
      onDataChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete product.');
    }
  };

  const handleAddCategory = async () => {
    if (newCategoryName.trim().length < 2) return;
    try {
      await apiRequest('/api/admin/categories', {
        method: 'POST',
        body: JSON.stringify({ name: newCategoryName.trim() }),
      });
      setNewCategoryName('');
      notify('Category added.');
      await loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add category');
    }
  };

  const handleExportCsv = async () => {
    const token = getAuthToken();
    const res = await fetch('/api/admin/products/export', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'retailiq_products_export.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCsvImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2) throw new Error('CSV must include a header row and at least one product row.');
      const rows = lines.slice(1).map((line) => {
        const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
        return {
          sku: cols[0] || undefined,
          name: cols[1] || 'Imported Item',
          category: cols[2] || 'Electronics',
          brand: cols[3] || 'RetailIQ',
          mrpInr: Number(cols[4]) || 999,
          discountPercent: Number(cols[5]) || 10,
          rating: Math.min(5, Math.max(1, Number(cols[7]) || 4.3)),
          stock: Math.max(0, Math.round(Number(cols[8]) || 20)),
          description: 'Imported via Admin CSV upload.',
        };
      });
      const res = await apiRequest<{ imported: number; updated: number }>('/api/admin/products/import', {
        method: 'POST',
        body: JSON.stringify({ products: rows }),
      });
      notify(`CSV imported: ${res.imported} added, ${res.updated} updated.`);
      await loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV import failed');
    } finally {
      if (csvInputRef.current) csvInputRef.current.value = '';
    }
  };

  const previewPrice = Math.max(0, Math.round(Number(form.mrpInr || 0) * (1 - Number(form.discountPercent || 0) / 100)));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-[#1E1B4B] dark:text-white">
            Product & Inventory Management
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Add brand-new products, edit pricing & stock, remove discontinued items, or bulk import/export CSV.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input ref={csvInputRef} type="file" accept=".csv" className="hidden" onChange={handleCsvImport} />
          <button
            type="button"
            onClick={() => csvInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-purple-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Upload className="h-3.5 w-3.5" /> Import CSV
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-purple-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:from-blue-700 hover:to-violet-700"
          >
            <Plus className="h-4 w-4" /> Add New Product
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      {summary && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          {[
            { label: 'Total Products', value: summary.totalProducts, tone: 'text-[#1E1B4B] dark:text-white' },
            { label: 'Healthy Stock (>10)', value: summary.inStock, tone: 'text-emerald-600 dark:text-emerald-400' },
            { label: 'Low Stock Alerts', value: summary.lowStock, tone: 'text-amber-600 dark:text-amber-400' },
            { label: 'Out of Stock', value: summary.outOfStock, tone: 'text-rose-600 dark:text-rose-400' },
            { label: 'Inventory Value', value: formatINR(summary.totalInventoryValueInr), tone: 'text-violet-700 dark:text-violet-300' },
          ].map((k) => (
            <div
              key={k.label}
              className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-[#131A2A]"
            >
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{k.label}</p>
              <p className={`mt-1 font-mono text-xl font-bold ${k.tone}`}>{k.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Seller Approval Queue */}
      <section className="rounded-2xl border border-amber-200 bg-white p-4 dark:border-amber-800/50 dark:bg-slate-900">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Seller Account Approvals ({sellers.filter((s) => s.status === 'pending').length} Pending)
          </h3>
          <button
            type="button"
            onClick={loadSellers}
            className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
          >
            Refresh
          </button>
        </div>
        {sellers.length === 0 ? (
          <p className="rounded-xl bg-slate-50 px-3.5 py-3 text-xs text-slate-500 dark:bg-slate-800/40 dark:text-slate-400">
            No seller applications yet. When a customer registers on the <strong>🏪 Sell</strong> tab, their request will appear here for approval.
          </p>
        ) : (
          <div className="space-y-2">
            {sellers.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-800/40"
              >
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 dark:text-white">
                    {s.storeName}{' '}
                    <span className="font-normal text-slate-500">({s.businessType})</span>
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {s.userName} · {s.userEmail} · {s.phone}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      s.status === 'approved'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : s.status === 'rejected'
                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                        : 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                    }`}
                  >
                    {s.status}
                  </span>
                  {s.status !== 'approved' && (
                    <button
                      type="button"
                      onClick={() => updateSellerStatus(s.id, 'approved')}
                      className="rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                    >
                      Approve
                    </button>
                  )}
                  {s.status !== 'rejected' && (
                    <button
                      type="button"
                      onClick={() => updateSellerStatus(s.id, 'rejected')}
                      className="rounded-lg border border-rose-300 px-3 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300"
                    >
                      Reject
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Search, Filter & Quick Add Category */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-[#131A2A]">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search by product name, SKU, or brand..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadProducts()}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>
        <button
          type="button"
          onClick={loadProducts}
          className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white dark:bg-white dark:text-slate-900"
        >
          Search
        </button>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          <option value="All">All Categories ({categories.length})</option>
          {categories.map((c) => (
            <option key={c.id} value={c.name}>{c.name}</option>
          ))}
        </select>

        <select
          value={stockFilter}
          onChange={(e) => setStockFilter(e.target.value as 'all' | 'in' | 'low' | 'out')}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          <option value="all">All Stock Levels</option>
          <option value="in">In Stock (&gt;10)</option>
          <option value="low">Low Stock (1–10)</option>
          <option value="out">Out of Stock (0)</option>
        </select>

        <div className="flex items-center gap-1.5 border-l border-slate-200 pl-3 dark:border-slate-700">
          <input
            type="text"
            placeholder="New category..."
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            className="w-32 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <button
            type="button"
            onClick={handleAddCategory}
            className="rounded-lg border border-violet-500 px-2.5 py-1.5 text-xs font-semibold text-violet-700 dark:text-violet-300"
          >
            + Cat
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:bg-rose-900/30 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Products Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-[#131A2A]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">MRP</th>
                <th className="px-4 py-3 text-right">Price (INR)</th>
                <th className="px-4 py-3 text-right">Stock</th>
                <th className="px-4 py-3 text-right">Sold</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    Loading products...
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    <Package className="mx-auto mb-2 h-6 w-6 opacity-50" />
                    <p className="mb-3">No products match your filter.</p>
                    <button
                      type="button"
                      onClick={openAddModal}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:from-blue-700 hover:to-violet-700"
                    >
                      <Plus className="h-4 w-4" /> Add New Product
                    </button>
                  </td>
                </tr>
              ) : (
                products.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-12 shrink-0 overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
                          <ProductImage src={p.imageUrl} alt={p.name} category={p.category} />
                        </div>
                        <div className="min-w-0">
                          <p className="max-w-[260px] truncate font-semibold text-slate-900 dark:text-white">
                            {p.name}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {p.sku} · {p.brand || 'RetailIQ'} · ★ {p.rating.toFixed(1)}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">{p.category}</td>
                    <td className="px-4 py-2.5 text-right text-slate-400 line-through">
                      {formatINR(p.mrpInr || 0)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-slate-900 dark:text-white">
                      {formatINR(p.priceInr || 0)}
                      {p.discountPercent > 0 && (
                        <span className="ml-1 text-[10px] font-bold text-emerald-600">
                          -{p.discountPercent}%
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold">
                      {p.stock === 0 ? (
                        <span className="inline-flex items-center gap-1 text-rose-600">
                          <AlertTriangle className="h-3 w-3" /> 0
                        </span>
                      ) : p.stock <= 10 ? (
                        <span className="text-amber-600">{p.stock}</span>
                      ) : (
                        <span className="text-emerald-600">{p.stock}</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-slate-600 dark:text-slate-300">
                      {p.soldCount || 0}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(p)}
                          title="Edit product"
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-blue-400 hover:text-blue-600 dark:border-slate-700 dark:text-slate-300"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p)}
                          title="Remove product"
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-rose-400 hover:text-rose-600 dark:border-slate-700 dark:text-slate-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {editingProduct ? 'Edit Product' : 'Add New Product'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="mt-4 space-y-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Product Name *</span>
                  <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">SKU (auto if blank)</span>
                  <input disabled={Boolean(editingProduct)} placeholder="e.g. ELC-999" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Category *</span>
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-white">
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Brand</span>
                  <input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">MRP (₹) *</span>
                  <input type="number" min={10} required value={form.mrpInr} onChange={(e) => setForm({ ...form, mrpInr: Number(e.target.value) })} className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Discount %</span>
                  <input type="number" min={0} max={90} value={form.discountPercent} onChange={(e) => setForm({ ...form, discountPercent: Number(e.target.value) })} className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Stock Qty *</span>
                  <input type="number" min={0} required value={form.stock} onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })} className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Rating</span>
                  <input type="number" step="0.1" min={1} max={5} value={form.rating} onChange={(e) => setForm({ ...form, rating: Number(e.target.value) })} className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                </label>
              </div>
              <p className="text-[11px] font-semibold text-emerald-600">
                Final selling price shown to customers: {formatINR(previewPrice)}
              </p>

              {/* Image URL / Upload */}
              <div className="space-y-2">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Product Image</span>
                <div className="flex items-center gap-3">
                  <div className="h-16 w-20 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                    <ProductImage src={form.imageUrl} alt="Preview" category={form.category} />
                  </div>
                  <div className="flex-1 space-y-2">
                    <input
                      placeholder="Paste HTTPS image URL or upload file (JPEG/PNG/WebP)"
                      value={form.imageUrl}
                      onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                    <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleImageUpload} />
                    <input id="admin-product-camera-input" type="file" accept="image/*" capture="environment" className="hidden" onChange={handleImageUpload} />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                      >
                        <ImagePlus className="h-3.5 w-3.5" /> Add Photo
                      </button>
                      <button
                        type="button"
                        onClick={() => document.getElementById('admin-product-camera-input')?.click()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-violet-300 bg-violet-50 px-3 py-1.5 font-semibold text-violet-700 hover:bg-violet-100 dark:border-violet-700 dark:bg-violet-950/40 dark:text-violet-300"
                      >
                        <Camera className="h-3.5 w-3.5" /> Take Photo
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <label className="block space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Description</span>
                <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
              </label>

              <div className="flex flex-wrap gap-4">
                {[
                  { key: 'isFeatured' as const, label: 'Featured' },
                  { key: 'isTrending' as const, label: 'Trending' },
                  { key: 'isBestseller' as const, label: 'Best Seller' },
                  { key: 'isNewArrival' as const, label: 'New Arrival' },
                ].map((f) => (
                  <label key={f.key} className="flex cursor-pointer items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                    <input type="checkbox" checked={form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: e.target.checked })} className="accent-violet-600" />
                    {f.label}
                  </label>
                ))}
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-2 font-semibold text-white disabled:opacity-50">
                  {saving ? 'Saving...' : editingProduct ? 'Save Changes' : 'Add Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg dark:bg-white dark:text-slate-900">
          {toast}
        </div>
      )}
    </div>
  );
}
