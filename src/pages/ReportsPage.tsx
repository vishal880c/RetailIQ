import { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { ErrorBanner, TableSkeleton } from '../components/LoadingState';
import { apiRequest, formatDate } from '../lib/api';
import { exportReportCsv, exportReportPdf } from '../lib/export';
import type { ReportPayload } from '../types';

const REPORT_TABS: Array<{ key: ReportPayload['type']; label: string; desc: string }> = [
  {
    key: 'customers',
    label: 'Customer Report',
    desc: 'Complete customer directory with spend, frequency, tenure, and segment',
  },
  {
    key: 'segmentation',
    label: 'Segmentation Report',
    desc: 'K-Means++ cluster profiles, revenue shares, and centroid averages',
  },
  {
    key: 'sales',
    label: 'Sales Report',
    desc: 'Category-level revenue, order volume, and average spend per buyer',
  },
  {
    key: 'behavior',
    label: 'Behavior & RFM',
    desc: 'Individual RFM scores, recency gaps, engagement index, and segments',
  },
  {
    key: 'churn',
    label: 'Churn Prediction',
    desc: 'Estimated churn probabilities, risk tiers, and retention strategies',
  },
  {
    key: 'clv',
    label: 'Lifetime Value (CLV)',
    desc: 'Projected future value, retention probability, and customer rankings',
  },
  {
    key: 'marketing',
    label: 'Marketing Campaigns',
    desc: 'Budgets, audiences, open rates, discounts, duration, and est. revenue',
  },
  {
    key: 'forecast',
    label: 'Sales Forecast',
    desc: 'Historical monthly sales vs predicted future revenue and model metrics',
  },
];

export function ReportsPage({ refreshKey }: { refreshKey: number }) {
  const [activeType, setActiveType] = useState<ReportPayload['type']>('segmentation');
  const [report, setReport] = useState<ReportPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async (type: ReportPayload['type']) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<ReportPayload>(`/api/reports/${type}`);
      setReport(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate report.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(activeType);
  }, [activeType, refreshKey]);

  return (
    <div className="space-y-6">
      {/* Report selector tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {REPORT_TABS.map((tab) => {
          const active = activeType === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveType(tab.key)}
              className={`text-left rounded-2xl p-4 border transition-all ${
                active
                  ? 'bg-[#4C1D95] border-[#4C1D95] text-white shadow-[0_8px_24px_rgba(76,29,149,0.22)]'
                  : 'bg-white dark:bg-[#131A2A] border-slate-200/70 dark:border-slate-800 text-slate-900 dark:text-white hover:border-purple-300 dark:hover:border-purple-700'
              }`}
            >
              <FileText className={`w-4 h-4 mb-2 ${active ? 'text-teal-300' : 'text-[#5B1493] dark:text-purple-400'}`} />
              <div className="font-display text-sm font-bold">{tab.label}</div>
              <div className={`text-xs mt-1 leading-snug ${active ? 'text-purple-100/85' : 'text-slate-500 dark:text-slate-400'}`}>
                {tab.desc}
              </div>
            </button>
          );
        })}
      </div>

      {error && <ErrorBanner message={error} onRetry={() => load(activeType)} />}

      {loading || !report ? (
        <TableSkeleton rows={8} />
      ) : (
        <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 shadow-[0_4px_20px_rgba(30,27,75,0.04)] overflow-hidden">
          <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#1E1B4B] dark:text-white">
                {report.title}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Generated {formatDate(report.generatedAt)} · {report.rows.length} rows
              </p>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => exportReportCsv(report)}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
              >
                <FileSpreadsheet className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => exportReportPdf(report)}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#4C1D95] hover:bg-[#3B0764] text-white text-sm font-medium transition-colors whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                Export PDF
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="bg-slate-50/90 dark:bg-slate-800/60 text-xs text-slate-600 dark:text-slate-400 border-b border-slate-200/80 dark:border-slate-800">
                  {report.columns.map((col) => (
                    <th key={col} className="py-3 px-4 font-medium whitespace-nowrap">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {report.rows.slice(0, 50).map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className={`py-2.5 px-4 whitespace-nowrap ${
                          typeof cell === 'number'
                            ? 'font-mono tabular-nums text-slate-900 dark:text-slate-100'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {typeof cell === 'number'
                          ? cell.toLocaleString('en-US', { maximumFractionDigits: 2 })
                          : cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {report.rows.length > 50 && (
            <div className="px-6 py-3 text-xs text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800">
              Previewing first 50 rows. Export CSV or PDF to download all {report.rows.length} rows.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
