import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardSkeleton, ErrorBanner } from '../components/LoadingState';
import { apiRequest, formatCurrency, formatDate } from '../lib/api';
import type { AppSettings, BehaviorData } from '../types';

interface BehaviorPageProps {
  darkMode: boolean;
  currency: AppSettings['currency'];
  refreshKey: number;
}

export function BehaviorPage({ darkMode, currency, refreshKey }: BehaviorPageProps) {
  const [data, setData] = useState<BehaviorData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<BehaviorData>('/api/behavior');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load behavior analytics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [refreshKey]);

  if (loading) return <DashboardSkeleton />;
  if (error || !data) {
    return <ErrorBanner message={error || 'No behavior data available.'} onRetry={load} />;
  }

  const gridColor = darkMode ? '#1E293B' : '#EEF0F6';
  const axisColor = darkMode ? '#94A3B8' : '#64748B';
  const tooltipBg = darkMode ? '#0F172A' : '#FFFFFF';
  const tooltipBorder = darkMode ? '#334155' : '#E2E8F0';
  const tooltipText = darkMode ? '#F8FAFC' : '#1E1B4B';

  const maxGridCount = Math.max(...data.rfmGrid.map((c) => c.count), 1);

  return (
    <div className="space-y-6">
      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="rounded-2xl bg-[#F3EEFC] dark:bg-[#1B1732] p-5">
          <div className="text-xs font-medium text-[#5B21B6] dark:text-purple-300">
            Avg. Engagement Index
          </div>
          <div className="mt-1.5 font-mono text-3xl font-semibold text-[#1E1B4B] dark:text-white tabular-nums">
            {data.summary.avgEngagement}
          </div>
          <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">Weighted RFM score (0–100)</div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Repeat Purchase Rate</div>
          <div className="mt-1.5 font-mono text-3xl font-semibold text-[#1E1B4B] dark:text-white tabular-nums">
            {data.summary.repeatPurchaseRate}%
          </div>
          <div className="mt-1 text-xs text-teal-700 dark:text-teal-400">2+ lifetime orders</div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">90-Day Retention</div>
          <div className="mt-1.5 font-mono text-3xl font-semibold text-[#1E1B4B] dark:text-white tabular-nums">
            {data.summary.retention90Day}%
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Purchased in last 90 days</div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Churn-Risk Accounts</div>
          <div className="mt-1.5 font-mono text-3xl font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
            {data.summary.churnRiskCount}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Inactive &gt; 90 days</div>
        </div>
      </div>

      {/* Frequency & Spending Histograms */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6">
          <h2 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white">
            Purchase Frequency Distribution
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-5">
            Number of customers grouped by lifetime order count
          </p>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.frequencyDistribution}>
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="bin" tick={{ fontSize: 11.5, fill: axisColor }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11.5, fill: axisColor }} axisLine={false} tickLine={false} width={36} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: tooltipText,
                  }}
                />
                <Bar dataKey="count" name="Customers" fill="#6D28D9" radius={[8, 8, 0, 0]} barSize={38} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6">
          <h2 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white">
            Spending Behavior Brackets
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-5">
            Distribution of cumulative customer spending tiers
          </p>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.spendingDistribution}>
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="bin" tick={{ fontSize: 11.5, fill: axisColor }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11.5, fill: axisColor }} axisLine={false} tickLine={false} width={36} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: tooltipText,
                  }}
                />
                <Bar dataKey="count" name="Customers" fill="#14B8A6" radius={[8, 8, 0, 0]} barSize={38} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 5x5 RFM Heatmap + Retention Curve */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6">
          <h2 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white">
            RFM Matrix (Recency vs Frequency)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-4">
            Cell density reflects customer count across R (5 = most recent) and F (5 = most frequent)
          </p>

          <div className="overflow-x-auto">
            <div className="min-w-[340px]">
              <div className="grid grid-cols-6 gap-1.5 text-center text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                <div className="flex items-center justify-center">R \ F</div>
                {[1, 2, 3, 4, 5].map((f) => (
                  <div key={f}>F{f}</div>
                ))}
              </div>
              {[5, 4, 3, 2, 1].map((r) => (
                <div key={r} className="grid grid-cols-6 gap-1.5 mb-1.5">
                  <div className="flex items-center justify-center text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    R{r}
                  </div>
                  {[1, 2, 3, 4, 5].map((f) => {
                    const cell = data.rfmGrid.find((x) => x.r === r && x.f === f);
                    const count = cell?.count || 0;
                    const intensity = count / maxGridCount;
                    const bg =
                      count === 0
                        ? darkMode
                          ? 'rgba(30,41,59,0.5)'
                          : '#F4F3FA'
                        : `rgba(91, 20, 147, ${0.15 + intensity * 0.8})`;
                    const textLight = intensity > 0.48;
                    return (
                      <div
                        key={`${r}-${f}`}
                        title={`R=${r}, F=${f}: ${count} customers · Avg Spend ${formatCurrency(cell?.avgSpend || 0, currency)}`}
                        className="h-12 rounded-lg flex flex-col items-center justify-center transition-transform hover:scale-[1.03]"
                        style={{ backgroundColor: bg }}
                      >
                        <span
                          className={`font-mono text-xs font-semibold tabular-nums ${
                            textLight ? 'text-white' : 'text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {count}
                        </span>
                        {count > 0 && (
                          <span
                            className={`text-[10px] font-mono tabular-nums ${
                              textLight ? 'text-purple-100' : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {formatCurrency(cell?.avgSpend || 0, currency, true)}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6">
          <h2 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white">
            Customer Retention Windows
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-5">
            Share of customers who placed an order within each recency threshold
          </p>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.retentionWindows} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="purpleRetGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6D28D9" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#6D28D9" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="window" tick={{ fontSize: 12, fill: axisColor }} axisLine={false} tickLine={false} />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 12, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  width={44}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: tooltipText,
                  }}
                  formatter={(v) => [`${v}%`, 'Retention Rate']}
                />
                <Area
                  type="monotone"
                  dataKey="retentionRate"
                  stroke="#5B1493"
                  strokeWidth={2.5}
                  fill="url(#purpleRetGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Category Engagement + Age Spending + Channels */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6">
          <h2 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white mb-4">
            Favorite Categories &amp; Engagement
          </h2>
          <div className="space-y-3.5">
            {data.favoriteCategories.map((cat, idx) => (
              <div key={cat.category} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-800 dark:text-slate-100">
                    {cat.category}
                  </span>
                  <span className="font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                    {cat.customers} buyers · Eng {cat.avgEngagement}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(100, cat.avgEngagement)}%`,
                      backgroundColor: idx % 2 === 0 ? '#14B8A6' : '#6D28D9',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6">
          <h2 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white mb-4">
            Avg. Spend by Age Group
          </h2>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.ageAnalysis}>
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="group" tick={{ fontSize: 12, fill: axisColor }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11.5, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCurrency(v, currency, true)}
                  width={56}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: tooltipText,
                  }}
                  formatter={(v) => [formatCurrency(Number(v), currency), 'Avg. Spend']}
                />
                <Bar dataKey="avgSpending" radius={[8, 8, 0, 0]} barSize={28}>
                  {data.ageAnalysis.map((_, i) => (
                    <Cell key={i} fill={i % 2 === 0 ? '#5B1493' : '#0D9488'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-3 rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6">
          <h2 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white mb-4">
            Channel Revenue
          </h2>
          <div className="space-y-4">
            {data.channelBreakdown.map((ch) => (
              <div
                key={ch.channel}
                className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800/70 last:border-0 last:pb-0"
              >
                <div>
                  <div className="text-sm font-medium text-slate-900 dark:text-white">
                    {ch.channel}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {ch.transactions} orders
                  </div>
                </div>
                <div className="font-mono text-sm font-semibold text-teal-700 dark:text-teal-400 tabular-nums">
                  {formatCurrency(ch.revenue, currency, true)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Seasonal Shopping Patterns */}
      {data.seasonalPatterns && data.monthlySeasonality && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6">
            <h2 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white">
              Seasonal Shopping Patterns
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-4">
              Aggregated retail revenue across quarterly seasons
            </p>
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.seasonalPatterns}>
                  <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="season" tick={{ fontSize: 11.5, fill: axisColor }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 11.5, fill: axisColor }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => formatCurrency(v, currency, true)}
                    width={58}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: tooltipBg,
                      borderColor: tooltipBorder,
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: tooltipText,
                    }}
                    formatter={(v) => [formatCurrency(Number(v), currency), 'Revenue']}
                  />
                  <Bar dataKey="revenue" radius={[8, 8, 0, 0]} barSize={38}>
                    {data.seasonalPatterns.map((_, i) => (
                      <Cell key={i} fill={i % 2 === 0 ? '#6D28D9' : '#14B8A6'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6">
            <h2 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white">
              Monthly Seasonality Index
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-4">
              Historical demand peaks by calendar month
            </p>
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.monthlySeasonality}>
                  <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11.5, fill: axisColor }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 11.5, fill: axisColor }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => formatCurrency(v, currency, true)}
                    width={58}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: tooltipBg,
                      borderColor: tooltipBorder,
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: tooltipText,
                    }}
                    formatter={(v) => [formatCurrency(Number(v), currency), 'Revenue']}
                  />
                  <Bar dataKey="revenue" fill="#4F46E5" radius={[6, 6, 0, 0]} barSize={24} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Recent Purchase History */}
      <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6">
        <h2 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white mb-4">
          Recent Purchase History
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <th className="py-2.5 pr-4 font-medium">Date</th>
                <th className="py-2.5 pr-4 font-medium">Customer</th>
                <th className="py-2.5 pr-4 font-medium">Category</th>
                <th className="py-2.5 pr-4 font-medium">Channel</th>
                <th className="py-2.5 font-medium text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {data.recentTransactions.slice(0, 12).map((tx) => (
                <tr key={tx.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 pr-4 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                    {formatDate(tx.transactionDate)}
                  </td>
                  <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-white">
                    {tx.customerName}{' '}
                    <span className="text-xs font-mono text-slate-400">({tx.customerId})</span>
                  </td>
                  <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-300">
                    {tx.productCategory}
                  </td>
                  <td className="py-2.5 pr-4 text-slate-500 dark:text-slate-400">{tx.channel}</td>
                  <td className="py-2.5 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                    {formatCurrency(tx.amount, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
