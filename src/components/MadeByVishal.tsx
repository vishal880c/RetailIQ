import { Heart, Sparkles } from 'lucide-react';

interface MadeByVishalProps {
  variant?: 'default' | 'sidebar';
  collapsed?: boolean;
  className?: string;
}

export function MadeByVishal({
  variant = 'default',
  collapsed = false,
  className = '',
}: MadeByVishalProps) {
  if (variant === 'sidebar') {
    if (collapsed) {
      return (
        <div
          title="Made by Vishal"
          className={`flex items-center justify-center py-1.5 ${className}`}
        >
          <span className="vishal-heartbeat inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-[11px] font-bold text-teal-300 ring-1 ring-white/15">
            V
          </span>
        </div>
      );
    }

    return (
      <div
        className={`vishal-shine-bar relative overflow-hidden rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-center backdrop-blur-sm transition hover:border-teal-300/35 hover:bg-white/10 ${className}`}
      >
        <p className="inline-flex items-center justify-center gap-1.5 text-[11px] font-medium tracking-wide text-indigo-100/85">
          <span>Made with</span>
          <Heart className="vishal-heartbeat h-3 w-3 fill-rose-400 text-rose-400" aria-hidden="true" />
          <span>by</span>
          <span className="vishal-gradient-text-sidebar font-display text-xs font-extrabold tracking-tight">
            Vishal
          </span>
          <Sparkles className="vishal-sparkle h-3 w-3 text-teal-300" aria-hidden="true" />
        </p>
      </div>
    );
  }

  return (
    <div
      className={`group vishal-shine-bar relative inline-flex items-center gap-1.5 overflow-hidden rounded-full border border-slate-200/90 bg-white/85 px-4 py-1.5 text-xs font-medium text-slate-600 shadow-sm backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-md dark:border-slate-700/80 dark:bg-slate-900/85 dark:text-slate-300 dark:hover:border-violet-500/60 ${className}`}
    >
      <span>Made with</span>
      <Heart
        className="vishal-heartbeat h-3.5 w-3.5 fill-rose-500 text-rose-500 drop-shadow-[0_0_6px_rgba(244,63,94,0.45)]"
        aria-hidden="true"
      />
      <span>by</span>
      <span className="vishal-gradient-text font-display text-[13px] font-extrabold tracking-tight">
        Vishal
      </span>
      <Sparkles
        className="vishal-sparkle h-3.5 w-3.5 text-violet-500 dark:text-teal-300"
        aria-hidden="true"
      />
    </div>
  );
}
