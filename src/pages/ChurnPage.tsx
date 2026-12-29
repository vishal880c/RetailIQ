import { useEffect, useMemo, useState } from 'react';
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { AlertTriangle, Info, Loader2, RefreshCw, Search } from 'lucide-react';
import { DashboardSkeleton, ErrorBanner } from '../components/LoadingState';
import { apiRequest, formatCurrency, formatNumber } from '../lib/api';
import type { ChurnData } from '../types';

interface ChurnPageProps {
  darkMode: boolean;
  refreshKey: number;
}

export function ChurnPage({ darkMode, refreshKey }: ChurnPageProps) {
  const [data, setData] = useState<ChurnData | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState<'All' | 'High Risk' | 'Medium Risk' | 'Low Risk'>('All');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<ChurnData>('/api/churn');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load churn predictions.');
    } finally {
      setLoading(false);
    }
  };

  const handleRerun = async () => {
    setRunning(true);
    setError(null);
    try {
      const res = await apiRequest<ChurnData>('/api/churn/run', { method: 'POST' });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to re-train churn model.');
    } finally {
      setRunning(false);
    }
  };

  useEffect(() => {
    load();
  }, [refreshKey]);

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.customers
      .filter((c) => {
        if (riskFilter !== 'All' && c.riskLevel !== riskFilter) return false;
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.customerId.toLowerCase().includes(q) ||
          c.segment.toLowerCase().includes(q) ||
          c.productCategory.toLowerCase().includes(q)
        );
      })
      .slice(0, 80);
  }, [data, search, riskFilter]);

  if (loading) return <DashboardSkeleton />;
  if (error || !data) {
    return <ErrorBanner message={error || 'No churn data available.'} onRetry={load} />;
  }

  const tooltipBg = darkMode ? '#0F172A' : '#FFFFFF';
  const tooltipBorder = darkMode ? '#334155' : '#E2E8F0';
  const tooltipText = darkMode ? '#F8FAFC' : '#1E1B4B';

  return (
    <div className="space-y-6">
      {/* Header & Model Disclaimer */}
      <div className="rounded-2xl bg-gradient-to-br from-[#172554] via-[#2E1065] to-[#4C1D95] p-6 text-white shadow-[0_10px_28px_rgba(30,27,75,0.2)] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300 mb-1.5">
            <AlertTriangle className="w-3.5 h-3.5" />
            {data.modelType}
          </div>
          <h2 className="font-display text-xl font-bold">Customer Churn Risk Prediction</h2>
          <p className="text-xs text-indigo-100/85 mt-1.5 leading-relaxed flex items-start gap-1.5">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-teal-300" />
            <span>{data.disclaimer}</span>
          </p>
        </div>
        <button
          type="button"
          disabled={running}
          onClick={handleRerun}
          className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-xl bg-teal-400 hover:bg-teal-300 disabled:opacity-60 text-slate-900 text-sm font-semibold whitespace-nowrap shrink-0"
        >
          {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          Retrain Model
        </button>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 p-5">
          <div className="text-xs font-medium text-rose-700 dark:text-rose-300">High Risk</div>
          <div className="mt-1 font-mono text-3xl font-semibold text-rose-700 dark:text-rose-300 tabular-nums">
            {formatNumber(data.summary.highRiskCount)}
          </div>
        </div>
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-5">
          <div className="text-xs font-medium text-amber-700 dark:text-amber-300">Medium Risk</div>
          <div className="mt-1 font-mono text-3xl font-semibold text-amber-700 dark:text-amber-300 tabular-nums">
            {formatNumber(data.summary.mediumRiskCount)}
          </div>
        </div>
        <div className="rounded-2xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-900 p-5">
          <div className="text-xs font-medium text-teal-700 dark:text-teal-300">Low Risk</div>
          <div className="mt-1 font-mono text-3xl font-semibold text-teal-700 dark:text-teal-300 tabular-nums">
            {formatNumber(data.summary.lowRiskCount)}
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-5">
          <div className="text-xs text-slate-500">Avg Churn Prob</div>
          <div className="mt-1 font-mono text-3xl font-semibold text-[#1E1B4B] dark:text-white tabular-nums">
            {data.summary.avgChurnProbability}%
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-5">
          <div className="text-xs text-slate-500">Revenue at Risk</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
            {formatCurrency(data.summary.revenueAtRisk, data.currency, true)}
          </div>
        </div>
      </div>

      {/* Model Distribution & Holdout Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6">
          <h3 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white mb-2">
            Risk Tier Distribution
          </h3>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.distribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={84}
                  paddingAngle={3}
                  strokeWidth={0}
                >
                  {data.distribution.map((d) => (
                    <Cell key={d.name} fill={d.color} />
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
          <div className="grid grid-cols-3 gap-2 mt-2 text-center text-xs">
            {data.distribution.map((d) => (
              <div key={d.name} className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-2">
                <div className="text-slate-500">{d.name}</div>
                <div className="font-mono font-semibold text-slate-900 dark:text-white">
                  {formatCurrency(d.revenue, data.currency, true)}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6 space-y-5">
          <div>
            <h3 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white">
              80/20 Holdout Evaluation Metrics
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Trained on {data.metrics.trainingSamples} profiles, evaluated on {data.metrics.testSamples} unseen holdout profiles
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              ['Accuracy', `${data.metrics.accuracy}%`],
              ['Precision', `${data.metrics.precision}%`],
              ['Recall', `${data.metrics.recall}%`],
              ['F1 Score', `${data.metrics.f1Score}%`],
            ].map(([label, val]) => (
              <div key={label} className="rounded-xl bg-[#F3EEFC] dark:bg-[#1B1732] p-4">
                <div className="text-xs text-[#5B21B6] dark:text-purple-300">{label}</div>
                <div className="font-mono text-2xl font-bold text-[#1E1B4B] dark:text-white mt-1 tabular-nums">
                  {val}
                </div>
              </div>
            ))}
          </div>

          <div>
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Learned Standardized Feature Weights (Logistic Coefficients)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              {Object.entries(data.metrics.coefficients)
                .filter(([k]) => k !== 'bias')
                .map(([feat, coef]) => (
                  <div
                    key={feat}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2 flex items-center justify-between"
                  >
                    <span className="capitalize text-slate-600 dark:text-slate-400">{feat}</span>
                    <span
                      className={`font-mono font-semibold ${
                        coef >= 0 ? 'text-rose-600 dark:text-rose-400' : 'text-teal-600 dark:text-teal-400'
                      }`}
                    >
                      {coef >= 0 ? '+' : ''}
                      {coef.toFixed(2)}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>

      {/* Customer Churn Risk Table */}
      <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter customer or segment..."
              className="w-full h-9 pl-9 pr-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['All', 'High Risk', 'Medium Risk', 'Low Risk'] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setRiskFilter(tier)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  riskFilter === tier
                    ? 'bg-[#4C1D95] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {tier}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400">
              <tr>
                <th className="py-3 px-4 font-medium">Customer</th>
                <th className="py-3 px-4 font-medium">Segment</th>
                <th className="py-3 px-4 font-medium text-right">Recency</th>
                <th className="py-3 px-4 font-medium text-right">Spending</th>
                <th className="py-3 px-4 font-medium text-right">Churn Prob</th>
                <th className="py-3 px-4 font-medium">Risk Tier</th>
                <th className="py-3 px-4 font-medium">Key Risk Drivers</th>
                <th className="py-3 px-4 font-medium">Recommended Retention Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {filtered.map((c) => (
                <tr key={c.customerId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="font-medium text-slate-900 dark:text-white">{c.name}</div>
                    <div className="text-[11px] font-mono text-slate-400">{c.customerId}</div>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap text-slate-600 dark:text-slate-300">
                    {c.segment.replace(' Customers', '')}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{c.recencyDays}d</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
                    {formatCurrency(c.totalSpending, data.currency)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <div className="w-16 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            c.riskLevel === 'High Risk'
                              ? 'bg-rose-500'
                              : c.riskLevel === 'Medium Risk'
                              ? 'bg-amber-500'
                              : 'bg-teal-500'
                          }`}
                          style={{ width: `${c.churnProbability}%` }}
                        />
                      </div>
                      <span className="font-mono font-semibold tabular-nums">{c.churnProbability}%</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-md font-medium ${
                        c.riskLevel === 'High Risk'
                          ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                          : c.riskLevel === 'Medium Risk'
                          ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                          : 'bg-teal-100 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300'
                      }`}
                    >
                      {c.riskLevel}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-[200px]">
                    {c.factors.join(' · ')}
                  </td>
                  <td className="py-3 px-4 text-slate-700 dark:text-slate-300 max-w-[240px]">
                    {c.recommendedStrategy}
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
