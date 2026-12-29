import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { Loader2, Play } from 'lucide-react';
import { DashboardSkeleton, ErrorBanner } from '../components/LoadingState';
import { apiRequest, formatCurrency, formatDate } from '../lib/api';
import type { AppSettings, SegmentationData } from '../types';

interface SegmentationPageProps {
  darkMode: boolean;
  currency: AppSettings['currency'];
  onDataChanged: () => void;
}

type AxisMode = 'recency_spending' | 'frequency_spending' | 'recency_frequency';

export function SegmentationPage({ darkMode, currency, onDataChanged }: SegmentationPageProps) {
  const [data, setData] = useState<SegmentationData | null>(null);
  const [k, setK] = useState<number>(6);
  const [axisMode, setAxisMode] = useState<AxisMode>('recency_spending');
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<SegmentationData>('/api/segmentation');
      setData(res);
      setK(res.k);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load segmentation results.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleRunClustering = async () => {
    setRunning(true);
    setError(null);
    try {
      const res = await apiRequest<SegmentationData>('/api/segmentation/run', {
        method: 'POST',
        body: JSON.stringify({ k }),
      });
      setData(res);
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'K-Means clustering failed.');
    } finally {
      setRunning(false);
    }
  };

  if (loading) return <DashboardSkeleton />;
  if (error || !data) {
    return <ErrorBanner message={error || 'No segmentation data available.'} onRetry={load} />;
  }

  const gridColor = darkMode ? '#1E293B' : '#EEF0F6';
  const axisColor = darkMode ? '#94A3B8' : '#64748B';
  const tooltipBg = darkMode ? '#0F172A' : '#FFFFFF';
  const tooltipBorder = darkMode ? '#334155' : '#E2E8F0';
  const tooltipText = darkMode ? '#F8FAFC' : '#1E1B4B';

  const axisConfig = {
    recency_spending: {
      xKey: 'recencyDays',
      yKey: 'totalSpending',
      xLabel: 'Recency (Days Since Last Order)',
      yLabel: 'Total Spending',
      xFmt: (v: number) => `${v}d`,
      yFmt: (v: number) => formatCurrency(v, currency, true),
    },
    frequency_spending: {
      xKey: 'purchaseFrequency',
      yKey: 'totalSpending',
      xLabel: 'Purchase Frequency (Orders)',
      yLabel: 'Total Spending',
      xFmt: (v: number) => `${v}`,
      yFmt: (v: number) => formatCurrency(v, currency, true),
    },
    recency_frequency: {
      xKey: 'recencyDays',
      yKey: 'purchaseFrequency',
      xLabel: 'Recency (Days Since Last Order)',
      yLabel: 'Purchase Frequency (Orders)',
      xFmt: (v: number) => `${v}d`,
      yFmt: (v: number) => `${v}`,
    },
  }[axisMode];

  return (
    <div className="space-y-6">
      {/* Control bar */}
      <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-5 sm:p-6 shadow-[0_4px_20px_rgba(30,27,75,0.04)] flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <h2 className="font-display text-lg font-bold text-[#1E1B4B] dark:text-white">
            K-Means++ Clustering Engine
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Clusters are derived live from z-score standardized Recency, log-Frequency, and log-Monetary features and labeled automatically by centroid behavior.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="flex items-center gap-3 px-4 py-2 rounded-xl bg-[#F3EEFC] dark:bg-slate-800">
            <label htmlFor="k-slider" className="text-xs font-medium text-[#4C1D95] dark:text-purple-200 whitespace-nowrap">
              Clusters (K)
            </label>
            <input
              id="k-slider"
              type="range"
              min={2}
              max={8}
              value={k}
              onChange={(e) => setK(Number(e.target.value))}
              className="w-24 accent-[#5B1493]"
            />
            <span className="font-mono text-sm font-semibold text-[#1E1B4B] dark:text-white w-4 text-center tabular-nums">
              {k}
            </span>
          </div>

          <button
            type="button"
            disabled={running}
            onClick={handleRunClustering}
            className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#4C1D95] hover:bg-[#3B0764] disabled:opacity-60 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
          >
            {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            Run K-Means
          </button>
        </div>
      </div>

      {/* Model Quality Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="rounded-2xl bg-gradient-to-br from-[#5B1493] to-[#3B0764] p-5 text-white">
          <div className="text-xs text-purple-200">Silhouette Score</div>
          <div className="mt-1.5 font-mono text-3xl font-semibold tabular-nums">
            {data.silhouetteScore.toFixed(3)}
          </div>
          <div className="mt-1 text-xs text-purple-100/80">
            {data.silhouetteScore >= 0.45
              ? 'Strong cluster separation'
              : data.silhouetteScore >= 0.3
              ? 'Moderate cluster structure'
              : 'Overlapping cohorts'}
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Inertia (WCSS)</div>
          <div className="mt-1.5 font-mono text-3xl font-semibold text-[#1E1B4B] dark:text-white tabular-nums">
            {data.inertiaWcss.toFixed(1)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Within-cluster sum of squares
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Active Clusters</div>
          <div className="mt-1.5 font-mono text-3xl font-semibold text-[#1E1B4B] dark:text-white tabular-nums">
            {data.k}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Converged in {data.iterations} iterations
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Reference Date</div>
          <div className="mt-1.5 font-mono text-xl font-semibold text-[#1E1B4B] dark:text-white tabular-nums mt-2.5">
            {formatDate(data.referenceDate)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {data.scatterPoints.length} points classified
          </div>
        </div>
      </div>

      {/* Segment Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {data.clusters.map((cluster) => (
          <div
            key={`${cluster.clusterIndex}-${cluster.segment}`}
            className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-5 shadow-[0_4px_20px_rgba(30,27,75,0.04)] flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-3.5 h-3.5 rounded shrink-0"
                    style={{ backgroundColor: cluster.color }}
                  />
                  <h3 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white truncate">
                    {cluster.segment}
                  </h3>
                </div>
                <span className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap shrink-0">
                  {cluster.count} ({cluster.sharePercent}%)
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {cluster.description}
              </p>
            </div>

            <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-2 text-xs">
              <div>
                <div className="text-slate-400">Avg. Recency</div>
                <div className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {cluster.avgRecencyDays}d
                </div>
              </div>
              <div>
                <div className="text-slate-400">Avg. Orders</div>
                <div className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {cluster.avgFrequency}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Avg. Spend</div>
                <div className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {formatCurrency(cluster.avgSpending, currency)}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Scatter Plot + Elbow Method Curve */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6 shadow-[0_4px_20px_rgba(30,27,75,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white">
                Cluster Scatter Projection
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Interactive projection of every customer colored by assigned K-Means segment
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
              {(
                [
                  ['recency_spending', 'Recency vs Spend'],
                  ['frequency_spending', 'Freq vs Spend'],
                  ['recency_frequency', 'Recency vs Freq'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setAxisMode(key)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    axisMode === key
                      ? 'bg-white dark:bg-[#131A2A] text-[#4C1D95] dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 20, bottom: 20, left: 4 }}>
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
                <XAxis
                  type="number"
                  dataKey={axisConfig.xKey}
                  name={axisConfig.xLabel}
                  tickFormatter={axisConfig.xFmt}
                  tick={{ fontSize: 11.5, fill: axisColor }}
                  axisLine={false}
                />
                <YAxis
                  type="number"
                  dataKey={axisConfig.yKey}
                  name={axisConfig.yLabel}
                  tickFormatter={axisConfig.yFmt}
                  tick={{ fontSize: 11.5, fill: axisColor }}
                  axisLine={false}
                  width={68}
                />
                <ZAxis range={[45, 70]} />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3', stroke: '#94A3B8' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const p = payload[0].payload as SegmentationData['scatterPoints'][number];
                    return (
                      <div
                        className="rounded-xl border p-3 text-xs shadow-lg"
                        style={{
                          backgroundColor: tooltipBg,
                          borderColor: tooltipBorder,
                          color: tooltipText,
                        }}
                      >
                        <div className="font-semibold mb-1">{p.name} ({p.customerId})</div>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <span className="w-2 h-2 rounded-sm" style={{ backgroundColor: p.color }} />
                          <span>{p.segment}</span>
                        </div>
                        <div className="space-y-0.5 font-mono tabular-nums opacity-85">
                          <div>Spend: {formatCurrency(p.totalSpending, currency)}</div>
                          <div>Frequency: {p.purchaseFrequency} orders</div>
                          <div>Recency: {p.recencyDays} days</div>
                          <div>RFM: {p.rfmScore}</div>
                        </div>
                      </div>
                    );
                  }}
                />
                {data.clusters.map((cluster) => (
                  <Scatter
                    key={cluster.clusterIndex}
                    name={cluster.segment}
                    data={data.scatterPoints.filter((pt) => pt.clusterIndex === cluster.clusterIndex)}
                    fill={cluster.color}
                    fillOpacity={0.82}
                  />
                ))}
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6 shadow-[0_4px_20px_rgba(30,27,75,0.04)] flex flex-col">
          <div className="mb-4">
            <h3 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white">
              Elbow Method (WCSS)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Within-cluster inertia across K = 2..8
            </p>
          </div>

          <div className="h-[220px] w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.elbowCurve} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="k"
                  tick={{ fontSize: 12, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `K=${v}`}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: tooltipText,
                  }}
                  formatter={(v) => [Number(v).toFixed(1), 'WCSS Inertia']}
                  labelFormatter={(l) => `Clusters: ${l}`}
                />
                <Line
                  type="monotone"
                  dataKey="wcss"
                  stroke="#6D28D9"
                  strokeWidth={2.5}
                  dot={(dotProps) => {
                    const isSelected = dotProps.payload?.k === data.k;
                    return (
                      <circle
                        key={`dot-${dotProps.index}`}
                        cx={dotProps.cx}
                        cy={dotProps.cy}
                        r={isSelected ? 6 : 4}
                        fill={isSelected ? '#14B8A6' : '#6D28D9'}
                        stroke="#FFFFFF"
                        strokeWidth={2}
                      />
                    );
                  }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
            Revenue distribution bar comparison below highlights which cluster contributes the most value.
          </div>
        </div>
      </div>

      {/* Segment Revenue Bar + Share Pie + Centroid Table */}
      <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6 shadow-[0_4px_20px_rgba(30,27,75,0.04)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-6 pb-6 border-b border-slate-100 dark:border-slate-800">
          <div className="lg:col-span-7">
            <h3 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white mb-1">
              Total Revenue by Segment
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Cumulative monetary contribution per K-Means++ cluster
            </p>
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.clusters} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="segment"
                    tick={{ fontSize: 11.5, fill: axisColor }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(s: string) => s.replace(' Customers', '')}
                  />
                  <YAxis
                    tick={{ fontSize: 11.5, fill: axisColor }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => formatCurrency(v, currency, true)}
                    width={66}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: tooltipBg,
                      borderColor: tooltipBorder,
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: tooltipText,
                    }}
                    formatter={(v) => [formatCurrency(Number(v), currency), 'Total Revenue']}
                  />
                  <Bar dataKey="totalRevenue" radius={[8, 8, 0, 0]} barSize={36}>
                    {data.clusters.map((c) => (
                      <Cell key={c.clusterIndex} fill={c.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-5">
            <h3 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white mb-1">
              Customer Share (Pie Chart)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Proportional size of each behavioral cluster
            </p>
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.clusters}
                    dataKey="count"
                    nameKey="segment"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={86}
                    paddingAngle={2.5}
                    strokeWidth={0}
                  >
                    {data.clusters.map((c) => (
                      <Cell key={c.clusterIndex} fill={c.color} />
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
                    formatter={(v, name) => [`${v} customers`, name]}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <th className="py-2.5 pr-4 font-medium">Segment Label</th>
                <th className="py-2.5 pr-4 font-medium text-right">Count</th>
                <th className="py-2.5 pr-4 font-medium text-right">Avg. Recency</th>
                <th className="py-2.5 pr-4 font-medium text-right">Avg. Frequency</th>
                <th className="py-2.5 pr-4 font-medium text-right">Avg. Spending</th>
                <th className="py-2.5 pr-4 font-medium">Top Category</th>
                <th className="py-2.5 font-medium text-right">Total Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {data.clusters.map((c) => (
                <tr key={c.clusterIndex} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3 pr-4 font-medium text-slate-900 dark:text-white">
                    <span className="inline-flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: c.color }} />
                      {c.segment}
                    </span>
                  </td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {c.count}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {c.avgRecencyDays} days
                  </td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {c.avgFrequency}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {formatCurrency(c.avgSpending, currency)}
                  </td>
                  <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">{c.topCategory}</td>
                  <td className="py-3 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                    {formatCurrency(c.totalRevenue, currency)}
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
