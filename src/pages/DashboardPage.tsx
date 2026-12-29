import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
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
import { ArrowRight } from 'lucide-react';
import { DashboardSkeleton, ErrorBanner } from '../components/LoadingState';
import { apiRequest, formatCurrency, formatINR, formatNumber } from '../lib/api';
import type { DashboardData, EcommerceAnalytics, PageKey } from '../types';

interface DashboardPageProps {
  darkMode: boolean;
  onNavigate: (page: PageKey) => void;
  refreshKey: number;
}

export function DashboardPage({ darkMode, onNavigate, refreshKey }: DashboardPageProps) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [ecom, setEcom] = useState<EcommerceAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<DashboardData>('/api/dashboard');
      setData(res);
      apiRequest<EcommerceAnalytics>('/api/admin/ecommerce-analytics')
        .then((er) => setEcom(er))
        .catch(() => setEcom(null));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard analytics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [refreshKey]);

  if (loading) return <DashboardSkeleton />;
  if (error || !data) {
    return <ErrorBanner message={error || 'No dashboard data available.'} onRetry={load} />;
  }

  const {
    kpis,
    segmentDistribution,
    churnDistribution,
    spendingBands,
    monthlyTrend,
    categoryBreakdown,
    topCustomers,
    campaignSummary,
    currency,
  } = data;

  const maxTopSpend = Math.max(...topCustomers.map((c) => c.totalSpending), 1);
  const campaignRoi =
    campaignSummary.totalBudget > 0
      ? Math.round(
          ((campaignSummary.estimatedRevenue - campaignSummary.totalBudget) /
            campaignSummary.totalBudget) *
            100
        )
      : 0;

  const gridColor = darkMode ? '#1E293B' : '#EEF0F6';
  const axisColor = darkMode ? '#94A3B8' : '#64748B';
  const tooltipBg = darkMode ? '#0F172A' : '#FFFFFF';
  const tooltipBorder = darkMode ? '#334155' : '#E2E8F0';
  const tooltipText = darkMode ? '#F8FAFC' : '#1E1B4B';

  return (
    <div className="space-y-6">
      {/* Row 1: Primary 4 Hero KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="rounded-2xl bg-gradient-to-br from-[#5B1493] to-[#3B0764] p-6 text-white shadow-[0_10px_28px_rgba(76,29,149,0.22)]">
          <div className="text-xs font-medium text-purple-200">Total Revenue</div>
          <div className="mt-2 font-mono text-3xl font-semibold tracking-tight tabular-nums">
            {formatCurrency(kpis.totalRevenue, currency, true)}
          </div>
          <div className="mt-2 text-xs text-purple-100/80 tabular-nums">
            {formatNumber(kpis.totalSales)} total purchases · Silhouette {kpis.silhouetteScore.toFixed(2)}
          </div>
        </div>

        <div className="rounded-2xl bg-[#F3EEFC] dark:bg-[#1B1732] p-6 shadow-[0_4px_20px_rgba(30,27,75,0.04)]">
          <div className="text-xs font-medium text-[#5B21B6] dark:text-purple-300">Total Customers</div>
          <div className="mt-2 font-mono text-3xl font-semibold tracking-tight text-[#1E1B4B] dark:text-white tabular-nums">
            {formatNumber(kpis.totalCustomers)}
          </div>
          <div className="mt-2 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
            {kpis.activeRate}% active · {formatNumber(kpis.activeCustomers)} recent buyers
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6 shadow-[0_4px_20px_rgba(30,27,75,0.04)]">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Avg. Customer Spending</div>
          <div className="mt-2 font-mono text-3xl font-semibold tracking-tight text-[#1E1B4B] dark:text-white tabular-nums">
            {formatCurrency(kpis.avgSpending, currency)}
          </div>
          <div className="mt-2 text-xs text-teal-700 dark:text-teal-400 tabular-nums">
            {formatNumber(kpis.totalSales)} cumulative orders
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6 shadow-[0_4px_20px_rgba(30,27,75,0.04)]">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Avg. Lifetime Value (CLV)</div>
          <div className="mt-2 font-mono text-3xl font-semibold tracking-tight text-[#1E1B4B] dark:text-white tabular-nums">
            {formatCurrency(kpis.avgClv, currency, true)}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Projected pool {formatCurrency(kpis.totalClv, currency, true)}
          </div>
        </div>
      </div>

      {/* Row 2: Secondary 6 Dynamic KPI Tiles (completes all 10 KPIs cleanly) */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Total Purchases</div>
          <div className="mt-1 font-mono text-xl font-semibold text-[#1E1B4B] dark:text-white tabular-nums">
            {formatNumber(kpis.totalSales)}
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Active Customers</div>
          <div className="mt-1 font-mono text-xl font-semibold text-teal-600 dark:text-teal-400 tabular-nums">
            {formatNumber(kpis.activeCustomers)}
          </div>
          <div className="text-[10px] text-slate-400 tabular-nums">{kpis.activeRate}% of base</div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Loyal Customers</div>
          <div className="mt-1 font-mono text-xl font-semibold text-[#5B1493] dark:text-purple-300 tabular-nums">
            {formatNumber(kpis.loyalCustomers)}
          </div>
          <div className="text-[10px] text-slate-400 tabular-nums">{kpis.loyalRate}% share</div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">High-Value</div>
          <div className="mt-1 font-mono text-xl font-semibold text-[#6D28D9] dark:text-indigo-300 tabular-nums">
            {formatNumber(kpis.highValueCustomers)}
          </div>
          <div className="text-[10px] text-slate-400">Top spend tier</div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">At-Risk / High Churn</div>
          <div className="mt-1 font-mono text-xl font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
            {formatNumber(kpis.atRiskCustomers)} · {formatNumber(kpis.highChurnCount)}
          </div>
          <div className="text-[10px] text-slate-400">At-risk · ML flagged</div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Campaign Perf.</div>
          <div className="mt-1 font-mono text-xl font-semibold text-teal-600 dark:text-teal-400 tabular-nums">
            {campaignRoi}% ROI
          </div>
          <div className="text-[10px] text-slate-400 tabular-nums">
            {campaignSummary.avgOpenRate}% open · simulated
          </div>
        </div>
      </div>

      {/* Row 3: Revenue Trend + Customer Segments Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6 shadow-[0_4px_20px_rgba(30,27,75,0.04)]">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
            <div>
              <h2 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white">
                Monthly Sales &amp; Revenue Trend
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Aggregated retail revenue across the last 10 months
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('forecast')}
              className="text-xs font-medium text-[#5B1493] dark:text-teal-300 hover:underline whitespace-nowrap shrink-0"
            >
              View Forecast →
            </button>
          </div>

          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyTrend} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="tealAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#14B8A6" stopOpacity={0.34} />
                    <stop offset="95%" stopColor="#14B8A6" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 12, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCurrency(v, currency, true)}
                  width={68}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: tooltipText,
                    boxShadow: '0 10px 25px rgba(15,23,42,0.12)',
                  }}
                  formatter={(value, name) => [
                    name === 'revenue' ? formatCurrency(Number(value), currency) : formatNumber(Number(value)),
                    name === 'revenue' ? 'Revenue' : 'Orders',
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#0D9488"
                  strokeWidth={2.5}
                  fill="url(#tealAreaGrad)"
                  activeDot={{ r: 5, fill: '#0D9488', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6 shadow-[0_4px_20px_rgba(30,27,75,0.04)] flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white">
                Customer Segments
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Live K-Means++ clusters
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('segmentation')}
              className="text-xs font-medium text-[#5B1493] dark:text-teal-300 hover:underline whitespace-nowrap shrink-0"
            >
              Inspect
            </button>
          </div>

          <div className="h-[190px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={segmentDistribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={2.5}
                  strokeWidth={0}
                >
                  {segmentDistribution.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: tooltipText,
                  }}
                  formatter={(value, name) => [`${value} customers`, name]}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-2 space-y-2 flex-1">
            {segmentDistribution.map((seg) => (
              <div key={seg.name} className="flex items-center justify-between text-xs gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="text-slate-700 dark:text-slate-300 truncate">{seg.name}</span>
                </div>
                <span className="font-mono text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap shrink-0">
                  {seg.value} · {seg.sharePercent}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 4: Churn Risk Donut + Spending Bands Bar Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6 shadow-[0_4px_20px_rgba(30,27,75,0.04)] flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white">
                Customer Churn Risk
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Estimated risk via Logistic Regression on RFM
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('churn')}
              className="text-xs font-medium text-[#5B1493] dark:text-teal-300 hover:underline whitespace-nowrap shrink-0"
            >
              Details
            </button>
          </div>
          <div className="h-[195px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={churnDistribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={76}
                  paddingAngle={3}
                  strokeWidth={0}
                >
                  {churnDistribution.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: tooltipText,
                  }}
                  formatter={(value, name) => [`${value} customers`, name]}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-3 gap-2 mt-2">
            {churnDistribution.map((item) => (
              <div
                key={item.name}
                className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5 text-center"
              >
                <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                  {item.name.replace(' Risk', '')}
                </div>
                <div className="font-mono text-sm font-semibold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                  {item.value}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6 shadow-[0_4px_20px_rgba(30,27,75,0.04)]">
          <div className="mb-4">
            <h2 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white">
              Customer Spending Analysis
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Distribution of customers across cumulative spending bands
            </p>
          </div>
          <div className="h-[245px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={spendingBands} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="band" tick={{ fontSize: 12, fill: axisColor }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: axisColor }} axisLine={false} tickLine={false} width={38} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: tooltipText,
                  }}
                  formatter={(value) => [`${value} customers`, 'Count']}
                />
                <Bar dataKey="count" radius={[8, 8, 0, 0]} barSize={42}>
                  {spendingBands.map((_, idx) => (
                    <Cell key={idx} fill={idx % 2 === 0 ? '#6D28D9' : '#14B8A6'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 5: Category Bar Chart + Top Customers */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6 shadow-[0_4px_20px_rgba(30,27,75,0.04)]">
          <div className="mb-5">
            <h2 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white">
              Product Category Analysis
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Total customer spending grouped by primary category
            </p>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categoryBreakdown}
                layout="vertical"
                margin={{ top: 0, right: 20, left: 10, bottom: 0 }}
              >
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11.5, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCurrency(v, currency, true)}
                />
                <YAxis
                  type="category"
                  dataKey="category"
                  tick={{ fontSize: 12, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  width={112}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: tooltipText,
                  }}
                  formatter={(value) => [formatCurrency(Number(value), currency), 'Revenue']}
                />
                <Bar dataKey="revenue" radius={[0, 8, 8, 0]} barSize={20}>
                  {categoryBreakdown.map((_, idx) => (
                    <Cell key={idx} fill={idx % 2 === 0 ? '#4F46E5' : '#14B8A6'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6 shadow-[0_4px_20px_rgba(30,27,75,0.04)]">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white">
                Highest-Spending Customers
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Top contributors ranked by lifetime spending
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('customers')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#5B1493] dark:text-teal-300 hover:underline whitespace-nowrap shrink-0"
            >
              View all <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-4">
            {topCustomers.map((c, idx) => {
              const pct = Math.max(10, Math.round((c.totalSpending / maxTopSpend) * 100));
              return (
                <div key={c.customerId} className="grid grid-cols-12 items-center gap-3">
                  <div className="col-span-5 min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                      {c.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {c.customerId} · {c.productCategory}
                    </div>
                  </div>
                  <div className="col-span-4">
                    <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: idx % 2 === 0 ? '#6D28D9' : '#14B8A6',
                        }}
                      />
                    </div>
                  </div>
                  <div className="col-span-3 text-right font-mono text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                    {formatCurrency(c.totalSpending, currency)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Row 6: Marketing Campaign Performance Strip */}
      <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6 shadow-[0_4px_20px_rgba(30,27,75,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white">
              Marketing Campaign Performance
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Simulated demo estimates based on current segment audiences and channel benchmarks
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('campaigns')}
            className="px-4 py-2 text-xs font-medium rounded-xl bg-[#4C1D95] text-white hover:bg-[#3B0764] transition-colors whitespace-nowrap shrink-0"
          >
            Manage Campaigns
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 pb-5 border-b border-slate-200/70 dark:border-slate-800">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Active Campaigns</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[#1E1B4B] dark:text-white tabular-nums">
              {campaignSummary.activeCount} / {campaignSummary.totalCampaigns}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Total Budget</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[#1E1B4B] dark:text-white tabular-nums">
              {formatCurrency(campaignSummary.totalBudget, currency)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Est. Revenue (Simulated)</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-teal-600 dark:text-teal-400 tabular-nums">
              {formatCurrency(campaignSummary.estimatedRevenue, currency)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Avg. Open · Conv. Rate</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[#5B1493] dark:text-purple-300 tabular-nums">
              {campaignSummary.avgOpenRate}% · {campaignSummary.avgConversionRate}%
            </div>
          </div>
        </div>

        {campaignSummary.recentCampaigns.length > 0 && (
          <div className="overflow-x-auto mt-4">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="text-xs text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                  <th className="py-2.5 pr-4 font-medium">Campaign</th>
                  <th className="py-2.5 pr-4 font-medium">Target Segment</th>
                  <th className="py-2.5 pr-4 font-medium">Channel</th>
                  <th className="py-2.5 pr-4 font-medium">Status</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Audience</th>
                  <th className="py-2.5 font-medium text-right">Est. Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {campaignSummary.recentCampaigns.map((camp) => (
                  <tr key={camp.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 pr-4 font-medium text-slate-900 dark:text-white">
                      {camp.name}
                    </td>
                    <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">
                      {camp.targetSegment}
                    </td>
                    <td className="py-3 pr-4 text-slate-500 dark:text-slate-400">
                      {camp.channel}
                    </td>
                    <td className="py-3 pr-4 text-slate-700 dark:text-slate-300">
                      {camp.status}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {camp.audienceSize}
                    </td>
                    <td className="py-3 text-right font-mono font-semibold tabular-nums text-teal-700 dark:text-teal-400">
                      {formatCurrency(camp.estimatedRevenue, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Live E-Commerce Storefront Analytics Strip */}
      {ecom && (
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6 shadow-[0_4px_20px_rgba(30,27,75,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white">
                Live Storefront Performance
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Real-time metrics synced from the integrated shopping storefront and SQLite database
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('products')}
                className="px-3.5 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-purple-400 transition-colors whitespace-nowrap"
              >
                Manage Products ({ecom.totalProducts})
              </button>
              <button
                type="button"
                onClick={() => onNavigate('orders')}
                className="px-3.5 py-2 text-xs font-medium rounded-xl bg-[#4C1D95] text-white hover:bg-[#3B0764] transition-colors whitespace-nowrap"
              >
                Manage Orders ({ecom.totalOrders})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-6 gap-4 py-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <div className="text-[11px] text-slate-500">Total Products</div>
              <div className="mt-1 font-mono text-xl font-semibold text-[#1E1B4B] dark:text-white tabular-nums">
                {ecom.totalProducts}
              </div>
              <div className="text-[10px] text-amber-600">{ecom.lowStockCount} low stock</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Store Orders</div>
              <div className="mt-1 font-mono text-xl font-semibold text-[#1E1B4B] dark:text-white tabular-nums">
                {ecom.totalOrders}
              </div>
              <div className="text-[10px] text-emerald-600">{formatINR(ecom.orderRevenueInr)}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Avg. Order Value</div>
              <div className="mt-1 font-mono text-xl font-semibold text-[#5B1493] dark:text-purple-300 tabular-nums">
                {formatINR(ecom.averageOrderValueInr)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Conversion Rate</div>
              <div className="mt-1 font-mono text-xl font-semibold text-teal-600 dark:text-teal-400 tabular-nums">
                {ecom.conversionRate}%
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Cart Abandonment</div>
              <div className="mt-1 font-mono text-xl font-semibold text-amber-600 tabular-nums">
                {ecom.cartAbandonmentRate}%
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Repeat Buyers</div>
              <div className="mt-1 font-mono text-xl font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                {ecom.repeatCustomerRate}%
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-4">
            <div>
              <h4 className="text-xs font-bold text-slate-800 dark:text-white mb-2.5">Best-Selling Products</h4>
              <div className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                {ecom.bestSelling.slice(0, 5).map((p) => (
                  <div key={p.id} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900 dark:text-white truncate">{p.name}</div>
                      <div className="text-[10px] text-slate-500">{p.category}</div>
                    </div>
                    <div className="text-right shrink-0 font-mono tabular-nums">
                      <div className="font-semibold text-teal-700 dark:text-teal-400">{p.soldCount} sold</div>
                      <div className="text-[10px] text-slate-400">{formatINR(p.revenueInr)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h4 className="text-xs font-bold text-slate-800 dark:text-white mb-2.5">Most Viewed Products</h4>
              <div className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                {ecom.mostViewed.slice(0, 5).map((p) => (
                  <div key={p.id} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900 dark:text-white truncate">{p.name}</div>
                      <div className="text-[10px] text-slate-500">{p.category}</div>
                    </div>
                    <div className="text-right shrink-0 font-mono tabular-nums">
                      <div className="font-semibold text-[#5B1493] dark:text-purple-300">{p.viewsCount} views</div>
                      <div className="text-[10px] text-slate-400">{formatINR(p.priceInr)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
