import { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import { ProductImage } from './ProductImage';
import { formatINR, shopRequest } from '../lib/api';
import type { StoreProduct } from '../types';

export function recordRecentlyViewed(productId: number) {
  try {
    const raw = localStorage.getItem('riq_recent_ids');
    const prev = raw ? (JSON.parse(raw) as number[]) : [];
    const next = [productId, ...prev.filter((id) => id !== productId)].slice(0, 8);
    localStorage.setItem('riq_recent_ids', JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function RecentlyViewedStrip({
  onOpenProduct,
}: {
  onOpenProduct: (id: number) => void;
}) {
  const [items, setItems] = useState<StoreProduct[]>([]);

  useEffect(() => {
    let ids: number[] = [];
    try {
      const raw = localStorage.getItem('riq_recent_ids');
      ids = raw ? (JSON.parse(raw) as number[]) : [];
    } catch {
      ids = [];
    }
    if (ids.length === 0) return;

    Promise.all(
      ids.slice(0, 6).map((id) =>
        shopRequest<{ product: StoreProduct }>(`/api/shop/products/${id}`)
          .then((res) => res.product)
          .catch(() => null)
      )
    ).then((res) => {
      setItems(res.filter((p): p is StoreProduct => Boolean(p)));
    });
  }, []);

  if (items.length === 0) return null;

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-3 flex items-center gap-2">
        <History className="h-4 w-4 text-violet-600 dark:text-violet-400" />
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">
          Recently Viewed Products
        </h2>
      </div>
      <div className="flex gap-3 overflow-x-auto pb-1">
        {items.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onOpenProduct(p.id)}
            className="group w-36 shrink-0 rounded-xl border border-slate-100 bg-slate-50/70 p-2 text-left transition hover:border-violet-400 dark:border-slate-800 dark:bg-slate-800/40"
          >
            <div className="mb-2 h-20 w-full overflow-hidden rounded-lg bg-white dark:bg-slate-800">
              <ProductImage src={p.imageUrl} alt={p.name} category={p.category} />
            </div>
            <p className="line-clamp-1 text-[11px] font-bold text-slate-900 group-hover:text-violet-600 dark:text-white">
              {p.name}
            </p>
            <p className="mt-0.5 text-xs font-extrabold text-violet-700 dark:text-violet-400">
              {formatINR(p.priceInr)}
            </p>
          </button>
        ))}
      </div>
    </section>
  );
}
