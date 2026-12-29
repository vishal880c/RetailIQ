import { useEffect, useMemo, useState } from 'react';
import { Award, Search } from 'lucide-react';
import { DashboardSkeleton, ErrorBanner } from '../components/LoadingState';
import { apiRequest, formatCurrency } from '../lib/api';
import type { LoyaltyData } from '../types';

interface LoyaltyPageProps {
  refreshKey: number;
}

const TIER_STYLES: Record<string, string> = {
  Platinum: 'bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-200',
  Gold: 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200',
  Silver: 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-100',
  Bronze: 'bg-orange-100 dark:bg-orange-950/60 text-orange-800 dark:text-orange-200',
};

export function LoyaltyPage({ refreshKey }: LoyaltyPageProps) {
  const [data, setData] = useState<LoyaltyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<string>('All');

  useEffect(() => {
    setLoading(true);
    setError(null);
    apiRequest<LoyaltyData>('/api/loyalty')
      .then((res) => setData(res))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load loyalty scores.'))
      .finally(() => setLoading(false));
  }, [refreshKey]);

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.entries
      .filter((e) => {
        if (tierFilter !== 'All' && e.tier !== tierFilter) return false;
        if (!q) return true;
        return (
          e.name.toLowerCase().includes(q) ||
          e.customerId.toLowerCase().includes(q) ||
          e.segment.toLowerCase().includes(q)
        );
      })
      .slice(0, 75);
  }, [data, search, tierFilter]);

  if (loading) return <DashboardSkeleton />;
  if (error || !data) return <ErrorBanner message={error || 'No loyalty data available.'} />;

  return (
    <div className="space-y-6">
      {/* Header & Tier KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="col-span-2 lg:col-span-1 rounded-2xl bg-gradient-to-br from-[#5B1493] to-[#312E81] text-white p-5">
          <div className="flex items-center gap-1.5 text-xs text-purple-200">
            <Award className="w-4 h-4 text-teal-300" /> Avg Loyalty Score
          </div>
          <div className="mt-1.5 font-mono text-3xl font-bold tabular-nums">
            {data.avgScore} <span className="text-sm font-normal text-purple-200">/ 100</span>
          </div>
        </div>
        {data.tiers.map((t) => (
          <button
            key={t.tier}
            type="button"
            onClick={() => setTierFilter((prev) => (prev === t.tier ? 'All' : t.tier))}
            className={`text-left rounded-2xl p-5 border transition-colors ${
              tierFilter === t.tier
                ? 'bg-[#F3EEFC] dark:bg-[#1B1732] border-[#6D28D9]'
                : 'bg-white dark:bg-[#131A2A] border-slate-200/70 dark:border-slate-800 hover:border-purple-300'
            }`}
          >
            <div className="text-xs text-slate-500 dark:text-slate-400">{t.tier} Tier</div>
            <div className="mt-1 font-mono text-3xl font-semibold text-[#1E1B4B] dark:text-white tabular-nums">
              {t.count}
            </div>
          </button>
        ))}
      </div>

      {/* Table with Score Progress Bars */}
      <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#1E1B4B] dark:text-white">
              Customer Loyalty Score Breakdown (0–100)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Weighted by Frequency (35%), Recency (25%), Total Spending (25%), and Relationship Tenure (15%).
            </p>
          </div>
          <div className="relative min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer..."
              className="w-full h-9 pl-9 pr-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400">
              <tr>
                <th className="py-3 px-4 font-medium">Customer</th>
                <th className="py-3 px-4 font-medium">Tier</th>
                <th className="py-3 px-4 font-medium">Loyalty Score</th>
                <th className="py-3 px-4 font-medium text-right">Freq (35)</th>
                <th className="py-3 px-4 font-medium text-right">Recency (25)</th>
                <th className="py-3 px-4 font-medium text-right">Spend (25)</th>
                <th className="py-3 px-4 font-medium text-right">Tenure (15)</th>
                <th className="py-3 px-4 font-medium text-right">Total Spend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {filtered.map((e) => (
                <tr key={e.customerId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="font-medium text-slate-900 dark:text-white">{e.name}</div>
                    <div className="text-[11px] font-mono text-slate-400">{e.customerId}</div>
                  </td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-0.5 rounded-md font-semibold ${TIER_STYLES[e.tier] || ''}`}>
                      {e.tier}
                    </span>
                  </td>
                  <td className="py-3 px-4 min-w-[160px]">
                    <div className="flex items-center gap-2.5">
                      <div className="flex-1 h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#6D28D9] to-[#14B8A6]"
                          style={{ width: `${e.loyaltyScore}%` }}
                        />
                      </div>
                      <span className="font-mono font-bold text-slate-900 dark:text-white w-8 text-right tabular-nums">
                        {e.loyaltyScore}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{e.breakdown.frequency}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{e.breakdown.recency}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{e.breakdown.spending}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{e.breakdown.tenure}</td>
                  <td className="py-3 px-4 text-right font-mono font-medium tabular-nums">
                    {formatCurrency(e.totalSpending, data.currency)}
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
