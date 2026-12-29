import { useEffect, useState } from 'react';
import { GitCompare } from 'lucide-react';
import { DashboardSkeleton, ErrorBanner } from '../components/LoadingState';
import { apiRequest, formatCurrency, formatDate } from '../lib/api';
import { SEGMENT_COLORS, type ComparisonResult, type Customer } from '../types';

interface ComparisonPageProps {
  refreshKey: number;
  initialCustomerA?: string;
}

export function ComparisonPage({ refreshKey, initialCustomerA }: ComparisonPageProps) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [idA, setIdA] = useState<string>(initialCustomerA || '');
  const [idB, setIdB] = useState<string>('');
  const [data, setData] = useState<ComparisonResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ customers: Customer[] }>('/api/customers')
      .then((res) => {
        setCustomers(res.customers);
        const first = initialCustomerA || res.customers[0]?.customerId || '';
        const second =
          res.customers.find((c) => c.customerId !== first)?.customerId || first;
        setIdA((prev) => initialCustomerA || prev || first);
        setIdB((prev) => prev || second);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load customers.'));
  }, [refreshKey, initialCustomerA]);

  useEffect(() => {
    if (!idA || !idB) return;
    setLoading(true);
    setError(null);
    apiRequest<ComparisonResult>(
      `/api/compare?a=${encodeURIComponent(idA)}&b=${encodeURIComponent(idB)}`
    )
      .then((res) => setData(res))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to compare customers.'))
      .finally(() => setLoading(false));
  }, [idA, idB]);

  if (error && !data) return <ErrorBanner message={error} />;

  const a = data?.customerA;
  const b = data?.customerB;

  const metrics =
    a && b && data
      ? [
          {
            label: 'Total Spending',
            valA: formatCurrency(a.totalSpending, data.currency),
            valB: formatCurrency(b.totalSpending, data.currency),
            winner: a.totalSpending > b.totalSpending ? 'a' : b.totalSpending > a.totalSpending ? 'b' : 'tie',
          },
          {
            label: 'Purchase Frequency',
            valA: `${a.purchaseFrequency} orders`,
            valB: `${b.purchaseFrequency} orders`,
            winner: a.purchaseFrequency > b.purchaseFrequency ? 'a' : b.purchaseFrequency > a.purchaseFrequency ? 'b' : 'tie',
          },
          {
            label: 'Avg. Order Value',
            valA: formatCurrency(a.avgOrderValue, data.currency),
            valB: formatCurrency(b.avgOrderValue, data.currency),
            winner: a.avgOrderValue > b.avgOrderValue ? 'a' : b.avgOrderValue > a.avgOrderValue ? 'b' : 'tie',
          },
          {
            label: 'Estimated CLV',
            valA: formatCurrency(a.estimatedClv, data.currency),
            valB: formatCurrency(b.estimatedClv, data.currency),
            winner: a.estimatedClv > b.estimatedClv ? 'a' : b.estimatedClv > a.estimatedClv ? 'b' : 'tie',
          },
          {
            label: 'Loyalty Score',
            valA: `${a.loyaltyScore} / 100 (${a.loyaltyTier})`,
            valB: `${b.loyaltyScore} / 100 (${b.loyaltyTier})`,
            winner: a.loyaltyScore > b.loyaltyScore ? 'a' : b.loyaltyScore > a.loyaltyScore ? 'b' : 'tie',
          },
          {
            label: 'Churn Risk (Lower Better)',
            valA: `${a.churnProbability}% (${a.churnRisk})`,
            valB: `${b.churnProbability}% (${b.churnRisk})`,
            winner: a.churnProbability < b.churnProbability ? 'a' : b.churnProbability < a.churnProbability ? 'b' : 'tie',
          },
          {
            label: 'Last Purchase Date',
            valA: `${formatDate(a.lastPurchaseDate)} (${a.recencyDays}d ago)`,
            valB: `${formatDate(b.lastPurchaseDate)} (${b.recencyDays}d ago)`,
            winner: a.recencyDays < b.recencyDays ? 'a' : b.recencyDays < a.recencyDays ? 'b' : 'tie',
          },
          {
            label: 'First Purchase Date',
            valA: formatDate(a.firstPurchaseDate),
            valB: formatDate(b.firstPurchaseDate),
            winner: 'tie',
          },
          {
            label: 'Favorite Category',
            valA: a.productCategory,
            valB: b.productCategory,
            winner: 'tie',
          },
          {
            label: 'RFM Score',
            valA: a.rfmScore,
            valB: b.rfmScore,
            winner: 'tie',
          },
        ]
      : [];

  return (
    <div className="space-y-6">
      {/* Selector Bar */}
      <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6">
        <div className="flex items-center gap-2 mb-4">
          <GitCompare className="w-5 h-5 text-[#5B1493] dark:text-teal-300" />
          <h2 className="font-display text-lg font-bold text-[#1E1B4B] dark:text-white">
            Side-by-Side Customer Comparison
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-purple-700 dark:text-purple-300 mb-1">
              Customer A
            </label>
            <select
              value={idA}
              onChange={(e) => setIdA(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-purple-300 dark:border-purple-700 bg-purple-50/40 dark:bg-purple-950/20 text-sm text-slate-900 dark:text-white"
            >
              {customers.slice(0, 150).map((c) => (
                <option key={c.customerId} value={c.customerId}>
                  {c.name} ({c.customerId}) — {c.segment.replace(' Customers', '')}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-teal-700 dark:text-teal-300 mb-1">
              Customer B
            </label>
            <select
              value={idB}
              onChange={(e) => setIdB(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-teal-300 dark:border-teal-700 bg-teal-50/40 dark:bg-teal-950/20 text-sm text-slate-900 dark:text-white"
            >
              {customers.slice(0, 150).map((c) => (
                <option key={c.customerId} value={c.customerId}>
                  {c.name} ({c.customerId}) — {c.segment.replace(' Customers', '')}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {loading || !a || !b ? (
        <DashboardSkeleton />
      ) : (
        <>
          {/* Profile Headers */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {[
              { c: a, border: 'border-purple-300 dark:border-purple-700', tag: 'Customer A' },
              { c: b, border: 'border-teal-300 dark:border-teal-700', tag: 'Customer B' },
            ].map(({ c, border, tag }) => (
              <div
                key={tag}
                className={`rounded-2xl bg-white dark:bg-[#131A2A] border-2 ${border} p-5 flex items-center justify-between gap-4`}
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {tag} · {c.customerId}
                  </div>
                  <div className="font-display text-xl font-bold text-[#1E1B4B] dark:text-white mt-0.5 truncate">
                    {c.name}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {c.city} · Age {c.age} · {c.email || 'No email'}
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 shrink-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: SEGMENT_COLORS[c.segment] || '#64748B' }}
                  />
                  {c.segment.replace(' Customers', '')}
                </span>
              </div>
            ))}
          </div>

          {/* Comparison Table */}
          <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <th className="py-3 px-5 text-left font-medium w-1/3">Metric</th>
                  <th className="py-3 px-5 text-center font-medium w-1/3">{a.name}</th>
                  <th className="py-3 px-5 text-center font-medium w-1/3">{b.name}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {metrics.map((m) => (
                  <tr key={m.label}>
                    <td className="py-3 px-5 font-medium text-slate-700 dark:text-slate-300">
                      {m.label}
                    </td>
                    <td
                      className={`py-3 px-5 text-center font-mono text-xs sm:text-sm tabular-nums ${
                        m.winner === 'a'
                          ? 'bg-purple-50/70 dark:bg-purple-950/30 font-bold text-[#4C1D95] dark:text-purple-200'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {m.valA}
                    </td>
                    <td
                      className={`py-3 px-5 text-center font-mono text-xs sm:text-sm tabular-nums ${
                        m.winner === 'b'
                          ? 'bg-teal-50/70 dark:bg-teal-950/30 font-bold text-teal-800 dark:text-teal-200'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {m.valB}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
