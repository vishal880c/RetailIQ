import { AlertCircle, RefreshCw } from 'lucide-react';

export function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-32 rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800"
          />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 h-80 rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800" />
        <div className="h-80 rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800" />
      </div>
      <div className="h-64 rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800" />
    </div>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="rounded-2xl bg-white dark:bg-[#131A2A] border border-slate-200/70 dark:border-slate-800 overflow-hidden animate-pulse">
      <div className="h-12 bg-slate-100/70 dark:bg-slate-800/50 border-b border-slate-200/70 dark:border-slate-800" />
      <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="h-12 px-5 flex items-center gap-4">
            <div className="h-3.5 w-20 bg-slate-200/80 dark:bg-slate-700/60 rounded" />
            <div className="h-3.5 w-36 bg-slate-200/80 dark:bg-slate-700/60 rounded" />
            <div className="h-3.5 w-24 bg-slate-200/80 dark:bg-slate-700/60 rounded ml-auto" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-300/70 dark:border-amber-700/60 bg-amber-50/90 dark:bg-amber-950/30 px-4 py-3.5 text-sm text-amber-900 dark:text-amber-200"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 self-start sm:self-center px-3 py-1.5 text-xs font-medium rounded-lg bg-amber-600 text-white hover:bg-amber-700 transition-colors whitespace-nowrap shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Retry
        </button>
      )}
    </div>
  );
}
