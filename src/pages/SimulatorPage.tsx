import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Calculator, Info, Loader2 } from 'lucide-react';
import { ErrorBanner } from '../components/LoadingState';
import { apiRequest, formatCurrency, formatNumber } from '../lib/api';
import { SEGMENT_LIST, type SegmentName, type SimulatorResult } from '../types';

interface SimulatorPageProps {
  darkMode: boolean;
}

export function SimulatorPage({ darkMode }: SimulatorPageProps) {
  const [targetSegment, setTargetSegment] = useState<SegmentName>('At-Risk Customers');
  const [discountPercent, setDiscountPercent] = useState(15);
  const [budget, setBudget] = useState(1500);
  const [conversionRate, setConversionRate] = useState(8);

  const [result, setResult] = useState<SimulatorResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runSimulation = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<SimulatorResult>('/api/simulator', {
        method: 'POST',
        body: JSON.stringify({
          targetSegment,
          discountPercent,
          budget,
          conversionRate,
        }),
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run simulation.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(runSimulation, 180);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetSegment, discountPercent, budget, conversionRate]);

  const gridColor = darkMode ? '#1E293B' : '#EEF0F6';
  const axisColor = darkMode ? '#94A3B8' : '#64748B';
  const tooltipBg = darkMode ? '#0F172A' : '#FFFFFF';
  const tooltipBorder = darkMode ? '#334155' : '#E2E8F0';
  const tooltipText = darkMode ? '#F8FAFC' : '#1E1B4B';

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-br from-[#172554] via-[#2E1065] to-[#4C1D95] p-6 text-white">
        <div className="flex items-center gap-2 text-xs font-medium text-teal-300 mb-1">
          <Calculator className="w-4 h-4" />
          What-If Marketing Simulator
        </div>
        <h2 className="font-display text-xl font-bold">Model Campaign ROI Before Launch</h2>
        <p className="text-xs text-indigo-100/85 mt-1 flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 text-teal-300 shrink-0" />
          Estimates are calculated from live segment audience size and average order value (simulated scenario projections).
        </p>
      </div>

      {error && <ErrorBanner message={error} onRetry={runSimulation} />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Controls Panel */}
        <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6 space-y-5 h-fit">
          <h3 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white">
            Scenario Parameters
          </h3>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Target Segment
            </label>
            <select
              value={targetSegment}
              onChange={(e) => setTargetSegment(e.target.value as SegmentName)}
              className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
            >
              {SEGMENT_LIST.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium text-slate-600 dark:text-slate-300">Discount Offer</span>
              <span className="font-mono font-bold text-[#4C1D95] dark:text-teal-300">{discountPercent}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={60}
              value={discountPercent}
              onChange={(e) => setDiscountPercent(Number(e.target.value))}
              className="w-full accent-[#6D28D9]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium text-slate-600 dark:text-slate-300">Expected Conversion Rate</span>
              <span className="font-mono font-bold text-[#4C1D95] dark:text-teal-300">{conversionRate}%</span>
            </div>
            <input
              type="range"
              min={1}
              max={40}
              step={0.5}
              value={conversionRate}
              onChange={(e) => setConversionRate(Number(e.target.value))}
              className="w-full accent-[#14B8A6]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Campaign Budget (USD base)
            </label>
            <input
              type="number"
              min={0}
              max={100000}
              step={100}
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value) || 0)}
              className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
            />
          </div>

          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Recalculating projection...
            </div>
          )}
        </div>

        {/* Outputs & Sensitivity Chart */}
        <div className="lg:col-span-8 space-y-5">
          {result && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="rounded-2xl bg-[#F3EEFC] dark:bg-[#1B1732] p-5">
                  <div className="text-xs text-[#5B21B6] dark:text-purple-300">Est. Revenue</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-[#1E1B4B] dark:text-white tabular-nums">
                    {formatCurrency(result.estimatedRevenue, result.currency, true)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                    {result.expectedConverters} / {result.audienceSize} convert
                  </div>
                </div>
                <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-5">
                  <div className="text-xs text-slate-500">Est. Total Cost</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-[#1E1B4B] dark:text-white tabular-nums">
                    {formatCurrency(result.estimatedCampaignCost, result.currency, true)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Budget + discount cost
                  </div>
                </div>
                <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-5">
                  <div className="text-xs text-slate-500">Est. Net Profit</div>
                  <div
                    className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
                      result.estimatedProfit >= 0
                        ? 'text-teal-600 dark:text-teal-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {formatCurrency(result.estimatedProfit, result.currency, true)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">After budget &amp; discount</div>
                </div>
                <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-5">
                  <div className="text-xs text-slate-500">Estimated ROI</div>
                  <div
                    className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
                      result.estimatedRoi >= 0
                        ? 'text-[#5B1493] dark:text-purple-300'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {result.estimatedRoi}%
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Simulated return</div>
                </div>
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-6">
                <h3 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white mb-1">
                  Conversion Rate Sensitivity Analysis
                </h3>
                <p className="text-xs text-slate-500 mb-4">
                  Estimated net revenue vs. net profit if conversion rate fluctuates around {conversionRate}%
                </p>
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={result.sensitivity} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                      <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="conversionRate" tick={{ fontSize: 12, fill: axisColor }} axisLine={false} tickLine={false} />
                      <YAxis
                        tick={{ fontSize: 11.5, fill: axisColor }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => formatCurrency(v, result.currency, true)}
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
                        formatter={(v, name) => [formatCurrency(Number(v), result.currency), name]}
                      />
                      <Bar dataKey="revenue" name="Est. Revenue" fill="#6D28D9" radius={[6, 6, 0, 0]} barSize={28} />
                      <Bar dataKey="profit" name="Est. Profit" fill="#14B8A6" radius={[6, 6, 0, 0]} barSize={28} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 p-5 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                <div>
                  <div className="text-slate-400">Audience Size</div>
                  <div className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    {formatNumber(result.audienceSize)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Segment Avg. Order</div>
                  <div className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    {formatCurrency(result.avgOrderValue, result.currency)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Gross Revenue</div>
                  <div className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    {formatCurrency(result.grossRevenue, result.currency)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Discount Subsidy</div>
                  <div className="font-mono font-semibold text-amber-600 dark:text-amber-400 mt-0.5 tabular-nums">
                    -{formatCurrency(result.discountCost, result.currency)}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
