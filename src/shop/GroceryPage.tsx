import { useEffect, useMemo, useState } from 'react';
import { Clock, Plus, Search, ShoppingBag, Sparkles, Zap } from 'lucide-react';
import { ProductImage } from '../components/ProductImage';
import { formatINR, shopRequest } from '../lib/api';
import type { StoreProduct } from '../types';

interface GroceryPageProps {
  onOpenProduct: (productId: number) => void;
  onAddToCart: (product: StoreProduct) => void;
}

const AISLES = [
  'All',
  'Fruits & Vegetables',
  'Dairy & Eggs',
  'Atta, Rice & Dal',
  'Oils & Masala',
  'Dry Fruits & Nuts',
  'Breakfast & Spreads',
  'Sauces & Instant Food',
  'Snacks & Munchies',
  'Beverages',
  'Tea & Coffee',
  'Bakery & Biscuits',
  'Household & Cleaning',
  'Personal Care',
  'Pooja & Daily Needs',
] as const;

export function GroceryPage({ onOpenProduct, onAddToCart }: GroceryPageProps) {
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeAisle, setActiveAisle] = useState<string>('All');
  const [query, setQuery] = useState('');

  useEffect(() => {
    setLoading(true);
    shopRequest<{ products?: StoreProduct[]; items?: StoreProduct[] }>(
      '/api/shop/products?category=Grocery&limit=250'
    )
      .then((res) => setProducts(res.products || res.items || []))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      const specs = (p.specs as Record<string, unknown> | undefined) || {};
      const aisle = String(specs.aisle || '');
      const asin = String(specs.asin || '');
      const matchesAisle =
        activeAisle === 'All' ||
        aisle.toLowerCase() === activeAisle.toLowerCase() ||
        p.name.toLowerCase().includes(activeAisle.split(' ')[0].toLowerCase());
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q) ||
        aisle.toLowerCase().includes(q) ||
        asin.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q);
      return matchesAisle && matchesQuery;
    });
  }, [products, activeAisle, query]);

  return (
    <div className="space-y-5">
      {/* Blinkit-style Quick Delivery Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-600 via-green-600 to-lime-500 px-6 py-6 text-white shadow-sm dark:border-emerald-800/60">
        <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-bold backdrop-blur-sm">
              <Zap className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
              Express Grocery Delivery · 10 Minutes
            </div>
            <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
              Fresh Groceries & Daily Essentials
            </h1>
            <p className="mt-1 max-w-xl text-sm text-emerald-50">
              Fruits, vegetables, Amul dairy, atta, rice, dal, spices, snacks, cold drinks & biscuits — add anything to cart and order instantly.
            </p>
          </div>

          <div className="flex items-center gap-3 rounded-xl bg-white/15 px-4 py-3 backdrop-blur-sm">
            <Clock className="h-8 w-8 text-amber-300" />
            <div>
              <p className="text-lg font-extrabold leading-none">{products.length}+ Items</p>
              <p className="mt-1 text-xs text-emerald-100">Ready to deliver now</p>
            </div>
          </div>
        </div>
      </section>

      {/* Search + Aisle Filter Pills */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search milk, apples, atta, chips, chai..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {AISLES.map((aisle) => (
            <button
              key={aisle}
              type="button"
              onClick={() => setActiveAisle(aisle)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                activeAisle === aisle
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {aisle}
            </button>
          ))}
        </div>
      </div>

      {/* Product Grid */}
      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="h-60 rounded-2xl bg-slate-200/70 dark:bg-slate-800" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <ShoppingBag className="mx-auto mb-2 h-8 w-8 text-slate-400" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            No grocery items match "{query || activeAisle}"
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {filtered.map((p) => (
            <div
              key={p.id}
              className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 transition hover:border-emerald-400 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
            >
              <button
                type="button"
                onClick={() => onOpenProduct(p.id)}
                className="block w-full text-left"
              >
                <div className="relative mb-2.5 h-32 w-full overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800">
                  <ProductImage src={p.imageUrl} alt={p.name} category={p.category} />
                  <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-md bg-white/90 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 shadow-sm">
                    <Sparkles className="h-2.5 w-2.5" /> 10 MINS
                  </span>
                  {p.discountPercent > 0 && (
                    <span className="absolute right-2 top-2 rounded-md bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {p.discountPercent}% OFF
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    {p.brand || 'Fresh'}
                  </p>
                  {Boolean((p.specs as Record<string, unknown> | undefined)?.asin) && (
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                      {String((p.specs as Record<string, unknown>).asin)}
                    </span>
                  )}
                </div>
                <h3 className="mt-0.5 line-clamp-2 text-xs font-bold text-slate-900 group-hover:text-emerald-700 dark:text-white dark:group-hover:text-emerald-400">
                  {p.name}
                </h3>
              </button>

              <div className="mt-3 flex items-center justify-between gap-2 pt-2">
                <div>
                  <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {formatINR(p.priceInr)}
                  </p>
                  {p.mrpInr > p.priceInr && (
                    <p className="text-[10px] text-slate-400 line-through">
                      {formatINR(p.mrpInr)}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onAddToCart(p)}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-600 bg-emerald-50 px-3 py-1.5 text-xs font-extrabold text-emerald-700 transition hover:bg-emerald-600 hover:text-white dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-600 dark:hover:text-white"
                >
                  <Plus className="h-3.5 w-3.5" /> ADD
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
