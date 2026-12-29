import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Gem, Info } from 'lucide-react';
import { DashboardSkeleton, ErrorBanner } from '../components/LoadingState';
import { apiRequest, formatCurrency } from '../lib/api';
import { SEGMENT_COLORS, type ClvData } from '../types';

interface ClvPageProps {
  darkMode: boolean;
  refreshKey: number;
}

export function ClvPage({ darkMode, refreshKey }: ClvPageProps) {
  const [data, setData] = useState<ClvData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    apiRequest<ClvData>('/api/clv')
      .then((res) => setData(res))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to compute CLV.'))
      .finally(() => setLoading(false));
  }, [refreshKey]);

  if (loading) return <DashboardSkeleton />;
  if (error || !data) return <ErrorBanner message={error || 'No CLV data available.'} />;

  const gridColor = darkMode ? '#1E293B' : '#EEF0F6';
  const axisColor = darkMode ? '#94A3B8' : '#64748B';
  const tooltipBg = darkMode ? '#0F172A' : '#FFFFFF';
  const tooltipBorder = darkMode ? '#334155' : '#E2E8F0';
  const tooltipText = darkMode ? '#F8FAFC' : '#1E1B4B';

  return (
    <div className="space-y-6">
      {/* Methodology Banner */}
      <div className="rounded-2xl bg-gradient-to-br from-[#172554] via-[#2E1065] to-[#4C1D95] p-6 text-white space-y-2.5">
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-300">
          <Gem className="w-4 h-4" />
          Customer Lifetime Value (CLV) Prediction
        </div>
        <div className="font-mono text-sm sm:text-base font-semibold bg-white/10 rounded-xl px-4 py-2.5">
          {data.methodology.formula}
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-indigo-100/85 pt-1">
          {data.methodology.assumptions.map((a, i) => (
            <span key={i} className="inline-flex items-center gap-1">
              <Info className="w-3.5 h-3.5 text-teal-300 shrink-0" /> {a}
            </span>
          ))}
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="rounded-2xl bg-[#F3EEFC] dark:bg-[#1B1732] p-5">
          <div className="text-xs text-[#5B21B6] dark:text-purple-300">Projected Total CLV Pool</div>
          <div className="mt-1 font-mono text-3xl font-bold text-[#1E1B4B] dark:text-white tabular-nums">
            {formatCurrency(data.summary.totalClv, data.currency, true)}
          </div>
          <div className="text-xs text-slate-500 mt-1">Across {data.summary.totalCustomers} profiles</div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-5">
          <div className="text-xs text-slate-500">Average Customer CLV</div>
          <div className="mt-1 font-mono text-3xl font-bold text-teal-600 dark:text-teal-400 tabular-nums">
            {formatCurrency(data.summary.avgClv, data.currency)}
          </div>
          <div className="text-xs text-slate-500 mt-1">Estimated projected lifetime spend</div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-5">
          <div className="text-xs text-slate-500">Highest-Value Profile</div>
          <div className="mt-1 font-mono text-3xl font-bold text-[#5B1493] dark:text-purple-300 tabular-nums">
            {formatCurrency(data.summary.topCustomerClv, data.currency)}
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-400 mt-1 truncate">
            {data.summary.topCustomerName}
          </div>
        </div>
      </div>

      {/* Segment-wise CLV Chart */}
      <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6">
        <h3 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white mb-4">
          Average CLV by Customer Segment
        </h3>
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.segmentClv} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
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
                tickFormatter={(v) => formatCurrency(v, data.currency, true)}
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
                formatter={(v) => [formatCurrency(Number(v), data.currency), 'Avg. CLV']}
              />
              <Bar dataKey="avgClv" radius={[8, 8, 0, 0]} barSize={44}>
                {data.segmentClv.map((entry) => (
                  <Cell key={entry.segment} fill={SEGMENT_COLORS[entry.segment] || '#6D28D9'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* CLV Leaderboard */}
      <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 font-display text-base font-bold text-[#1E1B4B] dark:text-white">
          Top Valuable Customers Ranking (Top 60)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400">
              <tr>
                <th className="py-3 px-4 font-medium">Rank</th>
                <th className="py-3 px-4 font-medium">Customer</th>
                <th className="py-3 px-4 font-medium">Segment</th>
                <th className="py-3 px-4 font-medium text-right">Avg Order</th>
                <th className="py-3 px-4 font-medium text-right">Annual Freq</th>
                <th className="py-3 px-4 font-medium text-right">Retention</th>
                <th className="py-3 px-4 font-medium text-right">Lifespan</th>
                <th className="py-3 px-4 font-medium text-right">Historical</th>
                <th className="py-3 px-4 font-medium text-right">Est. CLV</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {data.customers.slice(0, 60).map((c) => (
                <tr key={c.customerId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-4 font-mono font-semibold text-slate-500">#{c.rank}</td>
                  <td className="py-2.5 px-4 whitespace-nowrap">
                    <div className="font-medium text-slate-900 dark:text-white">{c.name}</div>
                    <div className="text-[11px] font-mono text-slate-400">{c.customerId}</div>
                  </td>
                  <td className="py-2.5 px-4 whitespace-nowrap text-slate-600 dark:text-slate-300">
                    {c.segment.replace(' Customers', '')}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                    {formatCurrency(c.avgOrderValue, data.currency)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{c.annualFrequency}/yr</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{c.retentionProb}%</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{c.expectedLifespanYears}y</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-500">
                    {formatCurrency(c.totalSpending, data.currency)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono font-bold text-teal-700 dark:text-teal-400 tabular-nums">
                    {formatCurrency(c.estimatedClv, data.currency)}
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
