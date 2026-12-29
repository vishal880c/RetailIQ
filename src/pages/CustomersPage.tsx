import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowUpDown,
  Download,
  Eye,
  GitCompare,
  Loader2,
  Pencil,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { ErrorBanner, TableSkeleton } from '../components/LoadingState';
import { apiRequest, formatCurrency, formatDate } from '../lib/api';
import {
  SEGMENT_COLORS,
  SEGMENT_LIST,
  type AppSettings,
  type ComparisonResult,
  type Customer,
  type RecommendationsData,
  type SegmentName,
} from '../types';

interface CustomersPageProps {
  currency: AppSettings['currency'];
  initialSearch: string;
  refreshKey: number;
  onDataChanged: () => void;
  onCompareCustomer?: (customerId: string) => void;
}

const CATEGORIES = [
  'Electronics',
  'Apparel',
  'Home & Living',
  'Beauty & Care',
  'Sports & Fitness',
  'Groceries',
];

type SortField = 'name' | 'age' | 'purchaseFrequency' | 'totalSpending' | 'recencyDays' | 'engagementScore';

const TODAY_ISO = new Date().toISOString().slice(0, 10);

const EMPTY_FORM = {
  customerId: '',
  name: '',
  email: '',
  age: '30',
  gender: 'Female',
  city: 'Mumbai',
  purchaseFrequency: '5',
  totalSpending: '1250',
  firstPurchaseDate: TODAY_ISO,
  lastPurchaseDate: TODAY_ISO,
  productCategory: 'Apparel',
};

export function CustomersPage({
  currency,
  initialSearch,
  refreshKey,
  onDataChanged,
  onCompareCustomer,
}: CustomersPageProps) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState(initialSearch);
  const [segmentFilter, setSegmentFilter] = useState<string>('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [sortField, setSortField] = useState<SortField>('totalSpending');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  // Customer Profile drawer state
  const [profileCustomer, setProfileCustomer] = useState<Customer | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileMetrics, setProfileMetrics] = useState<ComparisonResult['customerA']>(null);
  const [profileRecs, setProfileRecs] = useState<RecommendationsData['recommendations']>([]);

  useEffect(() => {
    setSearch(initialSearch);
    setPage(1);
  }, [initialSearch]);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ customers: Customer[] }>('/api/customers');
      setCustomers(res.customers);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load customer records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [refreshKey]);

  const openProfile = async (c: Customer) => {
    setProfileCustomer(c);
    setProfileLoading(true);
    setProfileMetrics(null);
    setProfileRecs([]);
    try {
      const [cmp, recs] = await Promise.all([
        apiRequest<ComparisonResult>(`/api/compare?a=${encodeURIComponent(c.customerId)}&b=${encodeURIComponent(c.customerId)}`),
        apiRequest<RecommendationsData>(`/api/recommendations?customerId=${encodeURIComponent(c.customerId)}`),
      ]);
      setProfileMetrics(cmp.customerA);
      setProfileRecs(recs.recommendations.slice(0, 4));
    } catch {
      // Keep base profile visible
    } finally {
      setProfileLoading(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers
      .filter((c) => {
        if (segmentFilter !== 'All' && c.segment !== segmentFilter) return false;
        if (categoryFilter !== 'All' && c.productCategory !== categoryFilter) return false;
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.customerId.toLowerCase().includes(q) ||
          c.productCategory.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const av = a[sortField];
        const bv = b[sortField];
        const cmp = typeof av === 'string' ? av.localeCompare(String(bv)) : Number(av) - Number(bv);
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [customers, search, segmentFilter, categoryFilter, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pagedRows = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'name' ? 'asc' : 'desc');
    }
  };

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (c: Customer) => {
    setEditing(c);
    setForm({
      customerId: c.customerId,
      name: c.name,
      email: c.email,
      age: String(c.age),
      gender: c.gender,
      city: c.city,
      purchaseFrequency: String(c.purchaseFrequency),
      totalSpending: String(c.totalSpending),
      firstPurchaseDate: c.firstPurchaseDate || c.lastPurchaseDate,
      lastPurchaseDate: c.lastPurchaseDate,
      productCategory: c.productCategory,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        customerId: form.customerId.trim() || undefined,
        name: form.name.trim(),
        email: form.email.trim(),
        age: Number(form.age),
        gender: form.gender,
        city: form.city.trim(),
        purchaseFrequency: Number(form.purchaseFrequency),
        totalSpending: Number(form.totalSpending),
        firstPurchaseDate: form.firstPurchaseDate,
        lastPurchaseDate: form.lastPurchaseDate,
        productCategory: form.productCategory,
      };
      if (editing) {
        await apiRequest(`/api/customers/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/api/customers', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setModalOpen(false);
      await load();
      onDataChanged();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save customer.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiRequest(`/api/customers/${id}`, { method: 'DELETE' });
      setConfirmDeleteId(null);
      if (profileCustomer?.id === id) setProfileCustomer(null);
      await load();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete customer.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, ID, email, city..."
              className="w-full h-10 pl-9 pr-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/40"
            />
          </div>

          <select
            aria-label="Filter by segment"
            value={segmentFilter}
            onChange={(e) => {
              setSegmentFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-100"
          >
            <option value="All">All Segments</option>
            {SEGMENT_LIST.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-100"
          >
            <option value="All">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <a
            href="/api/customers/sample-csv"
            download
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Sample CSV
          </a>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#4C1D95] hover:bg-[#3B0764] text-white text-sm font-medium transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Customer
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}

      {loading ? (
        <TableSkeleton rows={10} />
      ) : (
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 shadow-[0_4px_20px_rgba(30,27,75,0.04)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="bg-slate-50/90 dark:bg-slate-800/60 text-xs text-slate-600 dark:text-slate-400 border-b border-slate-200/80 dark:border-slate-800">
                  <th className="py-3 px-4 font-medium whitespace-nowrap">Customer ID</th>
                  <th className="py-3 px-4 font-medium whitespace-nowrap">
                    <button type="button" onClick={() => toggleSort('name')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white">
                      Name <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 font-medium text-right whitespace-nowrap">
                    <button type="button" onClick={() => toggleSort('purchaseFrequency')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white">
                      Frequency <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 font-medium text-right whitespace-nowrap">
                    <button type="button" onClick={() => toggleSort('totalSpending')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white">
                      Total Spending <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 font-medium whitespace-nowrap">First Purchase</th>
                  <th className="py-3 px-4 font-medium whitespace-nowrap">Last Purchase</th>
                  <th className="py-3 px-4 font-medium whitespace-nowrap">Category</th>
                  <th className="py-3 px-4 font-medium whitespace-nowrap">Segment</th>
                  <th className="py-3 px-4 font-medium text-right whitespace-nowrap">RFM</th>
                  <th className="py-3 px-4 font-medium text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {pagedRows.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-slate-500 dark:text-slate-400">
                      No customers match the current search or filter criteria.
                    </td>
                  </tr>
                ) : (
                  pagedRows.map((c) => (
                    <tr
                      key={c.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        {c.customerId}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openProfile(c)}
                          className="text-left group"
                        >
                          <div className="font-medium text-slate-900 dark:text-white group-hover:text-[#5B1493] dark:group-hover:text-teal-300">
                            {c.name}
                          </div>
                          <div className="text-xs text-slate-400">{c.email || c.city}</div>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {c.purchaseFrequency}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
                        {formatCurrency(c.totalSpending, currency)}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {formatDate(c.firstPurchaseDate || c.lastPurchaseDate)}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {formatDate(c.lastPurchaseDate)}
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {c.productCategory}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-2 text-xs text-slate-800 dark:text-slate-200">
                          <span
                            className="w-2 h-2 rounded-sm shrink-0"
                            style={{ backgroundColor: SEGMENT_COLORS[c.segment as SegmentName] || '#64748B' }}
                          />
                          {c.segment.replace(' Customers', '')}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs font-medium text-[#5B1493] dark:text-teal-300 tabular-nums">
                        {c.rfmScore}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {confirmDeleteId === c.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDelete(c.id)}
                              className="px-2 py-1 text-xs font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-700"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openProfile(c)}
                              aria-label={`View profile for ${c.name}`}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-teal-700 dark:hover:text-teal-300 hover:bg-teal-50 dark:hover:bg-slate-800 transition-colors"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(c)}
                              aria-label={`Edit ${c.name}`}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-[#4C1D95] dark:hover:text-teal-300 hover:bg-purple-50 dark:hover:bg-slate-800 transition-colors"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(c.id)}
                              aria-label={`Delete ${c.name}`}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
            <div className="tabular-nums">
              Showing {pagedRows.length > 0 ? (currentPage - 1) * pageSize + 1 : 0}–
              {(currentPage - 1) * pageSize + pagedRows.length} of {filtered.length} customers
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                Previous
              </button>
              <span className="font-mono tabular-nums px-1">
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Individual Customer Profile Drawer */}
      {profileCustomer && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/55 backdrop-blur-[2px]">
          <div className="w-full max-w-md h-full bg-white dark:bg-[#131A2A] border-l border-slate-200 dark:border-slate-800 shadow-2xl overflow-y-auto flex flex-col">
            <div className="p-5 bg-gradient-to-br from-[#172554] via-[#2E1065] to-[#4C1D95] text-white flex items-start justify-between gap-3">
              <div>
                <div className="font-mono text-xs text-purple-200">{profileCustomer.customerId}</div>
                <h3 className="font-display text-xl font-bold mt-0.5">{profileCustomer.name}</h3>
                <p className="text-xs text-indigo-100/80 mt-1">
                  {profileCustomer.email || 'No email'} · {profileCustomer.city}
                </p>
                <div className="mt-2.5 inline-flex items-center gap-2 text-xs font-medium bg-white/15 px-2.5 py-1 rounded-lg">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: SEGMENT_COLORS[profileCustomer.segment] || '#14B8A6' }}
                  />
                  {profileCustomer.segment}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setProfileCustomer(null)}
                className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-5 flex-1">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                  <div className="text-slate-500">Total Spending</div>
                  <div className="font-mono text-base font-semibold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    {formatCurrency(profileCustomer.totalSpending, currency)}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                  <div className="text-slate-500">Purchase Frequency</div>
                  <div className="font-mono text-base font-semibold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    {profileCustomer.purchaseFrequency} orders
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                  <div className="text-slate-500">First Purchase</div>
                  <div className="font-mono text-xs font-semibold text-slate-900 dark:text-white mt-1">
                    {formatDate(profileCustomer.firstPurchaseDate || profileCustomer.lastPurchaseDate)}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                  <div className="text-slate-500">Last Purchase</div>
                  <div className="font-mono text-xs font-semibold text-slate-900 dark:text-white mt-1">
                    {formatDate(profileCustomer.lastPurchaseDate)} ({profileCustomer.recencyDays}d ago)
                  </div>
                </div>
              </div>

              {profileLoading ? (
                <div className="flex items-center justify-center py-8 text-slate-400 text-xs gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" /> Loading ML insights...
                </div>
              ) : (
                <>
                  {profileMetrics && (
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                      <h4 className="font-display text-sm font-bold text-[#1E1B4B] dark:text-white">
                        AI / ML Behavior Metrics
                      </h4>
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="rounded-xl bg-[#F3EEFC] dark:bg-purple-950/40 p-2.5">
                          <div className="text-[10px] text-purple-700 dark:text-purple-300">Loyalty Score</div>
                          <div className="font-mono text-lg font-bold text-[#1E1B4B] dark:text-white tabular-nums">
                            {profileMetrics.loyaltyScore}
                          </div>
                          <div className="text-[10px] text-slate-500">{profileMetrics.loyaltyTier}</div>
                        </div>
                        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 p-2.5">
                          <div className="text-[10px] text-amber-700 dark:text-amber-300">Churn Risk</div>
                          <div className="font-mono text-lg font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                            {profileMetrics.churnProbability}%
                          </div>
                          <div className="text-[10px] text-slate-500">{profileMetrics.churnRisk}</div>
                        </div>
                        <div className="rounded-xl bg-teal-50 dark:bg-teal-950/30 p-2.5">
                          <div className="text-[10px] text-teal-700 dark:text-teal-300">Est. CLV</div>
                          <div className="font-mono text-sm font-bold text-teal-700 dark:text-teal-300 mt-1 tabular-nums">
                            {formatCurrency(profileMetrics.estimatedClv, currency, true)}
                          </div>
                          <div className="text-[10px] text-slate-500">Projected</div>
                        </div>
                      </div>
                    </div>
                  )}

                  {profileRecs.length > 0 && (
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-2 text-sm font-bold font-display text-[#1E1B4B] dark:text-white">
                        <ShoppingBag className="w-4 h-4 text-teal-600" />
                        Recommended Products
                      </div>
                      {profileRecs.map((prod) => (
                        <div
                          key={prod.id}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                              {prod.name}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {prod.reason}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400 tabular-nums">
                              {formatCurrency(prod.price, currency)}
                            </div>
                            <div className="text-[10px] text-slate-400 tabular-nums">
                              {prod.score}% match
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
              {onCompareCustomer && (
                <button
                  type="button"
                  onClick={() => {
                    const id = profileCustomer.customerId;
                    setProfileCustomer(null);
                    onCompareCustomer(id);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 h-10 rounded-xl bg-[#4C1D95] hover:bg-[#3B0764] text-white text-xs font-medium"
                >
                  <GitCompare className="w-4 h-4" />
                  Compare Customer
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const target = profileCustomer;
                  setProfileCustomer(null);
                  openEdit(target);
                }}
                className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Edit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-display text-lg font-bold text-[#1E1B4B] dark:text-white">
                {editing ? 'Edit Customer Record' : 'Add Customer Record'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Customer ID
                  </label>
                  <input
                    type="text"
                    disabled={Boolean(editing)}
                    value={form.customerId}
                    onChange={(e) => setForm({ ...form, customerId: e.target.value })}
                    placeholder="Auto-generated if blank"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm text-slate-900 dark:text-white disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Age *
                  </label>
                  <input
                    type="number"
                    required
                    min={16}
                    max={110}
                    value={form.age}
                    onChange={(e) => setForm({ ...form, age: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Purchase Frequency *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={1000}
                    value={form.purchaseFrequency}
                    onChange={(e) => setForm({ ...form, purchaseFrequency: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Total Spending (USD base) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    min={0}
                    value={form.totalSpending}
                    onChange={(e) => setForm({ ...form, totalSpending: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Product Category *
                  </label>
                  <select
                    value={form.productCategory}
                    onChange={(e) => setForm({ ...form, productCategory: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm text-slate-900 dark:text-white"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    First Purchase Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.firstPurchaseDate}
                    onChange={(e) => setForm({ ...form, firstPurchaseDate: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm font-mono text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Last Purchase Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.lastPurchaseDate}
                    onChange={(e) => setForm({ ...form, lastPurchaseDate: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm font-mono text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {formError && (
                <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                  {formError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#4C1D95] hover:bg-[#3B0764] disabled:opacity-60 text-white text-sm font-medium"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editing ? 'Save Changes' : 'Add & Re-Segment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
