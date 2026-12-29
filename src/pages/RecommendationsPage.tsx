import { useEffect, useState } from 'react';
import { ShoppingBag, Sparkles, Star } from 'lucide-react';
import { DashboardSkeleton, ErrorBanner } from '../components/LoadingState';
import { apiRequest, formatCurrency } from '../lib/api';
import type { Customer, RecommendationsData } from '../types';

interface RecommendationsPageProps {
  refreshKey: number;
}

export function RecommendationsPage({ refreshKey }: RecommendationsPageProps) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [data, setData] = useState<RecommendationsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ customers: Customer[] }>('/api/customers')
      .then((res) => {
        setCustomers(res.customers);
        const first = res.customers[0]?.customerId || '';
        setSelectedId((prev) => prev || first);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load customers.'));
  }, [refreshKey]);

  useEffect(() => {
    if (!selectedId) return;
    setLoading(true);
    setError(null);
    apiRequest<RecommendationsData>(
      `/api/recommendations?customerId=${encodeURIComponent(selectedId)}`
    )
      .then((res) => setData(res))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load recommendations.'))
      .finally(() => setLoading(false));
  }, [selectedId]);

  if (error && !data) return <ErrorBanner message={error} />;

  return (
    <div className="space-y-6">
      {/* Selector header */}
      <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#1E1B4B] dark:text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#5B1493] dark:text-teal-300" />
            Product Recommendation System
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Hybrid collaborative + favorite-category matching scored across our 24-product sample retail catalog.
          </p>
        </div>

        <select
          aria-label="Select customer for product recommendations"
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white min-w-[260px]"
        >
          {customers.slice(0, 150).map((c) => (
            <option key={c.customerId} value={c.customerId}>
              {c.name} ({c.customerId}) — {c.productCategory}
            </option>
          ))}
        </select>
      </div>

      {loading || !data ? (
        <DashboardSkeleton />
      ) : (
        <>
          {/* Selected Customer Context */}
          {data.customer && (
            <div className="rounded-2xl bg-gradient-to-r from-[#172554] via-[#2E1065] to-[#4C1D95] text-white p-6 grid grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="col-span-2 lg:col-span-1">
                <div className="text-xs text-purple-200">Selected Customer</div>
                <div className="font-display text-lg font-bold mt-0.5 truncate">{data.customer.name}</div>
                <div className="text-xs text-indigo-200">{data.customer.segment}</div>
              </div>
              <div>
                <div className="text-xs text-purple-200">Favorite Category</div>
                <div className="font-semibold text-base mt-1">{data.customer.productCategory}</div>
              </div>
              <div>
                <div className="text-xs text-purple-200">Total Spending</div>
                <div className="font-mono text-base font-semibold mt-1 tabular-nums">
                  {formatCurrency(data.customer.totalSpending, data.currency)}
                </div>
              </div>
              <div>
                <div className="text-xs text-purple-200">Avg. Order Value</div>
                <div className="font-mono text-base font-semibold mt-1 tabular-nums">
                  {formatCurrency(data.customer.avgOrderValue, data.currency)}
                </div>
              </div>
              <div>
                <div className="text-xs text-purple-200">Purchase Frequency</div>
                <div className="font-mono text-base font-semibold mt-1 tabular-nums">
                  {data.customer.purchaseFrequency} orders
                </div>
              </div>
            </div>
          )}

          {/* Top Personalized Matches */}
          <div>
            <h3 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white mb-3">
              Top Personalized Picks
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {data.recommendations.map((prod, idx) => (
                <article
                  key={prod.id}
                  className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-5 shadow-[0_4px_20px_rgba(30,27,75,0.04)] flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-[#F3EEFC] dark:bg-purple-950/60 text-[#4C1D95] dark:text-purple-200">
                        #{idx + 1} · {prod.matchType}
                      </span>
                      <span className="font-mono text-xs font-bold text-teal-600 dark:text-teal-400 tabular-nums">
                        {prod.score}% match
                      </span>
                    </div>
                    <h4 className="mt-3 font-display text-base font-bold text-slate-900 dark:text-white">
                      {prod.name}
                    </h4>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {prod.category} · SKU {prod.sku}
                    </div>
                    <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {prod.description}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    <div className="text-[11px] text-purple-800 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/30 rounded-lg px-2.5 py-1.5">
                      <strong>Why recommended:</strong> {prod.reason}
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono text-base font-bold text-[#1E1B4B] dark:text-white tabular-nums">
                        {formatCurrency(prod.price, data.currency)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
                        <Star className="w-3.5 h-3.5 fill-current" />
                        {prod.rating.toFixed(1)} · Stock {prod.stock}
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>

          {/* Complete 24-Product Catalog */}
          <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 overflow-hidden">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-teal-600" />
              <h3 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white">
                Sample Retail Product Catalog ({data.catalog.length} items)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400">
                  <tr>
                    <th className="py-2.5 px-4 font-medium">SKU</th>
                    <th className="py-2.5 px-4 font-medium">Product</th>
                    <th className="py-2.5 px-4 font-medium">Category</th>
                    <th className="py-2.5 px-4 font-medium text-right">Price</th>
                    <th className="py-2.5 px-4 font-medium text-right">Margin</th>
                    <th className="py-2.5 px-4 font-medium text-right">Rating</th>
                    <th className="py-2.5 px-4 font-medium text-right">Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {data.catalog.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-4 font-mono text-slate-400">{p.sku}</td>
                      <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-white">{p.name}</td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">{p.category}</td>
                      <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums">
                        {formatCurrency(p.price, data.currency)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-teal-700 dark:text-teal-400">
                        {p.marginPercent}%
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono">{p.rating.toFixed(1)}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">{p.stock}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
