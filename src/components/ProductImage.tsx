import { useState } from 'react';
import {
  BookOpen,
  Cpu,
  Dumbbell,
  Home,
  Package,
  Shirt,
  ShoppingBasket,
  Sparkles,
  Watch,
} from 'lucide-react';

interface ProductImageProps {
  src?: string;
  alt: string;
  category?: string;
  className?: string;
}

function getCategoryStyle(category = '') {
  const c = category.toLowerCase();
  if (c.includes('electronic') || c.includes('mobile') || c.includes('laptop') || c.includes('smart')) {
    return { bg: 'from-blue-600/15 to-violet-600/15', icon: Cpu, color: 'text-blue-600 dark:text-blue-400' };
  }
  if (c.includes('fashion') || c.includes('clothing') || c.includes('footwear')) {
    return { bg: 'from-violet-600/15 to-fuchsia-600/15', icon: Shirt, color: 'text-violet-600 dark:text-violet-400' };
  }
  if (c.includes('beauty') || c.includes('care')) {
    return { bg: 'from-pink-600/15 to-purple-600/15', icon: Sparkles, color: 'text-purple-600 dark:text-purple-400' };
  }
  if (c.includes('sport') || c.includes('fitness')) {
    return { bg: 'from-teal-600/15 to-blue-600/15', icon: Dumbbell, color: 'text-teal-600 dark:text-teal-400' };
  }
  if (c.includes('watch')) {
    return { bg: 'from-slate-600/15 to-indigo-600/15', icon: Watch, color: 'text-indigo-600 dark:text-indigo-400' };
  }
  if (c.includes('grocery')) {
    return { bg: 'from-emerald-600/15 to-teal-600/15', icon: ShoppingBasket, color: 'text-emerald-600 dark:text-emerald-400' };
  }
  if (c.includes('book')) {
    return { bg: 'from-amber-600/15 to-orange-600/15', icon: BookOpen, color: 'text-amber-600 dark:text-amber-400' };
  }
  if (c.includes('home') || c.includes('furniture')) {
    return { bg: 'from-sky-600/15 to-indigo-600/15', icon: Home, color: 'text-sky-600 dark:text-sky-400' };
  }
  return { bg: 'from-slate-500/15 to-violet-500/15', icon: Package, color: 'text-slate-600 dark:text-slate-300' };
}

export function ProductImage({ src, alt, category, className = 'h-full w-full object-cover' }: ProductImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    const { bg, icon: Icon, color } = getCategoryStyle(category);
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br ${bg} ${className}`}
        role="img"
        aria-label={alt}
      >
        <Icon className={`h-8 w-8 opacity-80 ${color}`} />
        <span className="mt-1.5 max-w-[85%] truncate text-[11px] font-medium text-slate-600 dark:text-slate-300">
          {category || 'RetailIQ Item'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
