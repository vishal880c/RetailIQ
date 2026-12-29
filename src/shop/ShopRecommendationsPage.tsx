import { useEffect, useState } from 'react';
import { Clock, Layers, ShoppingBag, Sparkles } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { shopRequest } from '../lib/api';
import type { StoreProduct } from '../types';

interface RecsPayload {
  recommendedForYou: StoreProduct[];
  recentlyViewed: StoreProduct[];
  similarProducts: StoreProduct[];
  frequentlyBoughtTogether: StoreProduct[];
  topInterestCategories: string[];
}

export function ShopRecommendationsPage({
  wishlistIds,
  onViewProduct,
  onAddToCart,
  onToggleWishlist,
  onSelectCategory,
}: {
  wishlistIds: Set<number>;
  onViewProduct: (id: number) => void;
  onAddToCart: (p: StoreProduct) => void;
  onToggleWishlist: (p: StoreProduct) => void;
  onSelectCategory: (cat: string) => void;
}) {
  const [data, setData] = useState<RecsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    shopRequest<RecsPayload>('/api/shop/recommendations')
      .then((res) => setData(res))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return <div className="py-10 grid grid-cols-2 gap-4 sm:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-64 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />)}</div>;
  }

  return (
    <div className="space-y-10 py-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">AI-Powered Product Recommendations</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Dynamically computed using content-based category affinity, browsing history, wishlist, cart additions, and purchase popularity.
        </p>
        {data.topInterestCategories.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-slate-600 dark:text-slate-300">Based on your interests:</span>
            {data.topInterestCategories.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onSelectCategory(c)}
                className="rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1 font-semibold text-violet-700 hover:bg-violet-100 dark:border-violet-800 dark:bg-violet-900/30 dark:text-violet-300"
              >
                {c}
              </button>
            ))}
          </div>
        )}
      </div>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-violet-600" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Recommended for You</h2>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {data.recommendedForYou.slice(0, 8).map((p) => (
            <ProductCard key={p.id} product={p} isWishlisted={wishlistIds.has(p.id)} onView={onViewProduct} onAddToCart={onAddToCart} onToggleWishlist={onToggleWishlist} />
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Clock className="h-5 w-5 text-blue-600" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Recently Viewed</h2>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {data.recentlyViewed.slice(0, 4).map((p) => (
            <ProductCard key={p.id} product={p} isWishlisted={wishlistIds.has(p.id)} onView={onViewProduct} onAddToCart={onAddToCart} onToggleWishlist={onToggleWishlist} />
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Layers className="h-5 w-5 text-teal-600" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Trending Similar Picks</h2>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {data.similarProducts.slice(0, 4).map((p) => (
            <ProductCard key={p.id} product={p} isWishlisted={wishlistIds.has(p.id)} onView={onViewProduct} onAddToCart={onAddToCart} onToggleWishlist={onToggleWishlist} />
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <ShoppingBag className="h-5 w-5 text-amber-600" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Frequently Bought Together</h2>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {data.frequentlyBoughtTogether.slice(0, 4).map((p) => (
            <ProductCard key={p.id} product={p} isWishlisted={wishlistIds.has(p.id)} onView={onViewProduct} onAddToCart={onAddToCart} onToggleWishlist={onToggleWishlist} />
          ))}
        </div>
      </section>
    </div>
  );
}
