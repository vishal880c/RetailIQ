import { useEffect, useState } from 'react';
import { Eye, Search, ShoppingCart, X } from 'lucide-react';
import { apiRequest, formatDate, formatINR } from '../lib/api';
import type { OrderStatus, StoreOrder } from '../types';

interface OrdersSummary {
  totalOrders: number;
  totalRevenueInr: number;
  pending: number;
  confirmed: number;
  shipped: number;
  delivered: number;
  cancelled: number;
}

const ALL_STATUSES: OrderStatus[] = ['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'];

export function AdminOrdersPage({ onDataChanged }: { onDataChanged?: () => void }) {
  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [summary, setSummary] = useState<OrdersSummary | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<StoreOrder | null>(null);
  const [toast, setToast] = useState('');

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((t) => (t === msg ? '' : t)), 2600);
  };

  const loadOrders = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter !== 'All') qs.set('status', statusFilter);
      const res = await apiRequest<{ orders: StoreOrder[]; summary: OrdersSummary }>(
        `/api/admin/orders?${qs.toString()}`
      );
      setOrders(res.orders);
      setSummary(res.summary);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, [statusFilter]);

  const updateStatus = async (orderId: number, status: OrderStatus) => {
    const res = await apiRequest<{ order: StoreOrder }>(`/api/admin/orders/${orderId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
    if (selected?.id === orderId) setSelected(res.order);
    notify(`Order ${res.order.orderCode} marked as ${status}.`);
    loadOrders();
    onDataChanged?.();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-[#1E1B4B] dark:text-white">
          Order Management
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Review storefront orders, inspect item receipts, update fulfillment statuses, or cancel demo orders.
        </p>
      </div>

      {summary && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">
          {[
            { label: 'Total Orders', val: summary.totalOrders, color: 'text-[#1E1B4B] dark:text-white' },
            { label: 'Order Revenue', val: formatINR(summary.totalRevenueInr), color: 'text-violet-700 dark:text-violet-300' },
            { label: 'Pending', val: summary.pending, color: 'text-amber-600' },
            { label: 'Confirmed', val: summary.confirmed, color: 'text-blue-600' },
            { label: 'Shipped', val: summary.shipped, color: 'text-indigo-600' },
            { label: 'Delivered', val: summary.delivered, color: 'text-emerald-600' },
          ].map((k) => (
            <div key={k.label} className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-[#131A2A]">
              <p className="text-[11px] font-medium text-slate-500">{k.label}</p>
              <p className={`mt-1 font-mono text-xl font-bold ${k.color}`}>{k.val}</p>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-[#131A2A]">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            placeholder="Search by Order ID, Customer Name, ID, or City..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadOrders()}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>
        <button type="button" onClick={loadOrders} className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white dark:bg-white dark:text-slate-900">
          Search
        </button>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          <option value="All">All Statuses</option>
          {ALL_STATUSES.map((st) => (
            <option key={st} value={st}>{st}</option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-[#131A2A]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-900/50">
              <tr>
                <th className="px-4 py-3">Order Code</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {loading ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-400">Loading orders...</td></tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    <ShoppingCart className="mx-auto mb-2 h-6 w-6 opacity-50" />
                    No orders match your filter.
                  </td>
                </tr>
              ) : (
                orders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="px-4 py-3 font-mono font-bold text-slate-900 dark:text-white">{ord.orderCode}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900 dark:text-white">{ord.shippingName}</p>
                      <p className="text-[11px] text-slate-500">{ord.customerId} · {ord.shippingCity}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(ord.createdAt)}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{ord.paymentMethod}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                      {formatINR(ord.totalInr)}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={ord.status}
                        onChange={(e) => updateStatus(ord.id, e.target.value as OrderStatus)}
                        aria-label={`Update status for ${ord.orderCode}`}
                        className={`rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                          ord.status === 'Delivered'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300'
                            : ord.status === 'Cancelled'
                            ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-900/30 dark:text-rose-300'
                            : 'border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {ALL_STATUSES.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelected(ord)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-slate-700 hover:border-violet-400 hover:text-violet-700 dark:border-slate-700 dark:text-slate-200"
                      >
                        <Eye className="h-3.5 w-3.5" /> View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order Detail Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">{selected.orderCode}</h3>
                <p className="text-xs text-slate-500">{formatDate(selected.createdAt)} · {selected.paymentMethod}</p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
                <p className="font-bold text-slate-900 dark:text-white">{selected.shippingName} ({selected.customerId})</p>
                <p className="text-slate-500">{selected.shippingAddress}, {selected.shippingCity}, {selected.shippingState} - {selected.shippingPostal}</p>
                <p className="text-slate-400">Phone: {selected.shippingPhone}</p>
              </div>

              <div className="space-y-2">
                {selected.items.map((it) => (
                  <div key={it.id} className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">{it.productName}</p>
                      <p className="text-[11px] text-slate-400">{it.sku} · Qty {it.quantity} × {formatINR(it.unitPriceInr)}</p>
                    </div>
                    <span className="font-bold text-slate-900 dark:text-white">{formatINR(it.lineTotalInr)}</span>
                  </div>
                ))}
              </div>

              <dl className="space-y-1 text-right">
                <div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd>{formatINR(selected.subtotalInr)}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">Discount ({selected.couponCode || 'None'})</dt><dd className="text-emerald-600">-{formatINR(selected.discountInr)}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">Delivery</dt><dd>{selected.deliveryInr === 0 ? 'FREE' : formatINR(selected.deliveryInr)}</dd></div>
                <div className="flex justify-between text-sm font-bold"><dt>Total</dt><dd className="text-violet-700 dark:text-violet-400">{formatINR(selected.totalInr)}</dd></div>
              </dl>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                <span className="font-semibold text-slate-600 dark:text-slate-300">Update Status:</span>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_STATUSES.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => updateStatus(selected.id, st)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                        selected.status === st
                          ? 'bg-violet-600 text-white'
                          : 'border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            </div>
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
