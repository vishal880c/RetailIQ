import { useEffect, useState } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Info, TrendingUp } from 'lucide-react';
import { DashboardSkeleton, ErrorBanner } from '../components/LoadingState';
import { apiRequest, formatCurrency } from '../lib/api';
import type { ForecastData } from '../types';

interface ForecastPageProps {
  darkMode: boolean;
  refreshKey: number;
}

export function ForecastPage({ darkMode, refreshKey }: ForecastPageProps) {
  const [data, setData] = useState<ForecastData | null>(null);
  const [mode, setMode] = useState<'monthly' | 'weekly'>('monthly');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<ForecastData>('/api/forecast');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load sales forecast.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [refreshKey]);

  if (loading) return <DashboardSkeleton />;
  if (error || !data) {
    return <ErrorBanner message={error || 'No forecast data available.'} onRetry={load} />;
  }

  const series = mode === 'monthly' ? data.monthlySeries : data.weeklySeries;
  const gridColor = darkMode ? '#1E293B' : '#EEF0F6';
  const axisColor = darkMode ? '#94A3B8' : '#64748B';
  const tooltipBg = darkMode ? '#0F172A' : '#FFFFFF';
  const tooltipBorder = darkMode ? '#334155' : '#E2E8F0';
  const tooltipText = darkMode ? '#F8FAFC' : '#1E1B4B';

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-br from-[#172554] via-[#2E1065] to-[#4C1D95] p-6 text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-300 mb-1">
            <TrendingUp className="w-3.5 h-3.5" />
            {data.modelName}
          </div>
          <h2 className="font-display text-xl font-bold">Sales &amp; Revenue Forecasting</h2>
          <p className="text-xs text-indigo-100/85 mt-1 flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-teal-300 shrink-0" />
            Historical actuals are plotted separately from dashed future forecast estimates.
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 rounded-xl bg-white/10 shrink-0">
          <button
            type="button"
            onClick={() => setMode('monthly')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
              mode === 'monthly' ? 'bg-teal-400 text-slate-900' : 'text-white/80 hover:text-white'
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setMode('weekly')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
              mode === 'weekly' ? 'bg-teal-400 text-slate-900' : 'text-white/80 hover:text-white'
            }`}
          >
            Weekly
          </button>
        </div>
      </div>

      {/* Forecast KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-[#F3EEFC] dark:bg-[#1B1732] p-5">
          <div className="text-xs text-[#5B21B6] dark:text-purple-300">Next Week Forecast</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#1E1B4B] dark:text-white tabular-nums">
            {formatCurrency(data.summary.nextWeekForecast, data.currency, true)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Estimated revenue</div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-5">
          <div className="text-xs text-slate-500">Next Month Forecast</div>
          <div className="mt-1 font-mono text-2xl font-bold text-teal-600 dark:text-teal-400 tabular-nums">
            {formatCurrency(data.summary.nextMonthForecast, data.currency, true)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Projected trend + season</div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-5">
          <div className="text-xs text-slate-500">6-Month Forecast Total</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#1E1B4B] dark:text-white tabular-nums">
            {formatCurrency(data.summary.sixMonthForecastTotal, data.currency, true)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Projected horizon</div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-5">
          <div className="text-xs text-slate-500">Historical Monthly Avg</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#1E1B4B] dark:text-white tabular-nums">
            {formatCurrency(data.summary.historicalMonthlyAvg, data.currency, true)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Observed baseline</div>
        </div>
      </div>

      {/* Main Chart */}
      <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <div>
            <h3 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white">
              Actual vs. Forecasted Revenue ({mode === 'monthly' ? 'Monthly' : 'Weekly'})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Solid teal area shows actual recorded sales; dashed purple line shows regression predictions
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-2 rounded-sm bg-teal-500" /> Actual
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-0.5 border-t-2 border-dashed border-[#6D28D9]" /> Forecast / Fit
            </span>
          </div>
        </div>

        <div className="h-[310px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={series} margin={{ top: 10, right: 16, left: 4, bottom: 0 }}>
              <defs>
                <linearGradient id="actualRevGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#14B8A6" stopOpacity={0.32} />
                  <stop offset="95%" stopColor="#14B8A6" stopOpacity={0.03} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="period" tick={{ fontSize: 11.5, fill: axisColor }} axisLine={false} tickLine={false} />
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
                formatter={(val, name) => [
                  val == null ? 'Forecast period' : formatCurrency(Number(val), data.currency),
                  name === 'actualRevenue' ? 'Actual Revenue' : 'Forecast / Fit',
                ]}
              />
              <Area
                type="monotone"
                dataKey="actualRevenue"
                stroke="#0D9488"
                strokeWidth={2.5}
                fill="url(#actualRevGrad)"
                connectNulls={false}
              />
              <Line
                type="monotone"
                dataKey="predictedRevenue"
                stroke="#6D28D9"
                strokeWidth={2.5}
                strokeDasharray="6 4"
                dot={{ r: 3, fill: '#6D28D9' }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Regression Evaluation Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500">MAE (Mean Abs. Error)</div>
          <div className="font-mono text-lg font-bold text-[#1E1B4B] dark:text-white mt-1 tabular-nums">
            {formatCurrency(data.metrics.mae, data.currency)}
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500">RMSE</div>
          <div className="font-mono text-lg font-bold text-[#1E1B4B] dark:text-white mt-1 tabular-nums">
            {formatCurrency(data.metrics.rmse, data.currency)}
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500">MAPE</div>
          <div className="font-mono text-lg font-bold text-[#1E1B4B] dark:text-white mt-1 tabular-nums">
            {data.metrics.mape}%
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500">R² Goodness of Fit</div>
          <div className="font-mono text-lg font-bold text-teal-600 dark:text-teal-400 mt-1 tabular-nums">
            {data.metrics.r2.toFixed(3)}
          </div>
        </div>
      </div>

      {/* Period Breakdown Table */}
      <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 overflow-hidden">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 font-display text-sm font-bold text-[#1E1B4B] dark:text-white">
          {mode === 'monthly' ? 'Monthly' : 'Weekly'} Forecast Table
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400">
              <tr>
                <th className="py-2.5 px-4 font-medium">Period</th>
                <th className="py-2.5 px-4 font-medium">Type</th>
                <th className="py-2.5 px-4 font-medium text-right">Actual Revenue</th>
                <th className="py-2.5 px-4 font-medium text-right">Predicted / Forecast</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {series.map((row) => (
                <tr key={row.period} className={row.type === 'forecast' ? 'bg-purple-50/40 dark:bg-purple-950/20' : ''}>
                  <td className="py-2.5 px-4 font-mono font-medium text-slate-900 dark:text-white">
                    {row.period}
                  </td>
                  <td className="py-2.5 px-4">
                    <span
                      className={`px-2 py-0.5 rounded-md font-medium ${
                        row.type === 'actual'
                          ? 'bg-teal-100 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300'
                          : 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300'
                      }`}
                    >
                      {row.type === 'actual' ? 'Historical Actual' : 'Forecast Estimate'}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                    {row.actualRevenue !== null ? formatCurrency(row.actualRevenue, data.currency) : '—'}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono font-semibold text-[#5B1493] dark:text-purple-300 tabular-nums">
                    {formatCurrency(row.predictedRevenue, data.currency)}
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
