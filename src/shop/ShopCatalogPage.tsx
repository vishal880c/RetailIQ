import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, SlidersHorizontal, X } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { shopRequest } from '../lib/api';
import type { StoreCategory, StoreProduct } from '../types';

interface ShopCatalogPageProps {
  categories: StoreCategory[];
  initialSearch: string;
  initialCategory: string;
  initialBrand?: string;
  initialDealOnly: boolean;
  initialSort: string;
  wishlistIds: Set<number>;
  onViewProduct: (id: number) => void;
  onAddToCart: (p: StoreProduct) => void;
  onToggleWishlist: (p: StoreProduct) => void;
  onClearGlobalSearch: () => void;
}

export function ShopCatalogPage({
  categories,
  initialSearch,
  initialCategory,
  initialBrand = 'All',
  initialDealOnly,
  initialSort,
  wishlistIds,
  onViewProduct,
  onAddToCart,
  onToggleWishlist,
  onClearGlobalSearch,
}: ShopCatalogPageProps) {
  const [category, setCategory] = useState(initialCategory || 'All');
  const [brand, setBrand] = useState(initialBrand || 'All');
  const [brands, setBrands] = useState<string[]>([]);
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minRating, setMinRating] = useState(0);
  const [minDiscount, setMinDiscount] = useState(initialDealOnly ? 20 : 0);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sort, setSort] = useState(initialSort || 'popular');
  const [page, setPage] = useState(1);

  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    setCategory(initialCategory || 'All');
    setBrand(initialBrand || 'All');
    setMinDiscount(initialDealOnly ? 20 : 0);
    setSort(initialSort || 'popular');
    setPage(1);
  }, [initialCategory, initialBrand, initialDealOnly, initialSort, initialSearch]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (initialSearch.trim()) params.set('search', initialSearch.trim());
        if (category !== 'All') params.set('category', category);
        if (brand !== 'All') params.set('brand', brand);
        if (minPrice) params.set('minPrice', minPrice);
        if (maxPrice) params.set('maxPrice', maxPrice);
        if (minRating > 0) params.set('minRating', String(minRating));
        if (minDiscount > 0) params.set('minDiscount', String(minDiscount));
        if (inStockOnly) params.set('inStock', 'true');
        params.set('sort', sort);
        params.set('page', String(page));
        params.set('limit', '20');

        const res = await shopRequest<{
          products: StoreProduct[];
          total: number;
          totalPages: number;
          brands: string[];
        }>(`/api/shop/products?${params.toString()}`);

        if (!active) return;
        setProducts(res.products);
        setTotal(res.total);
        setTotalPages(res.totalPages);
        setBrands(res.brands || []);
      } catch {
        if (active) setProducts([]);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [initialSearch, category, brand, minPrice, maxPrice, minRating, minDiscount, inStockOnly, sort, page]);

  const resetFilters = () => {
    setCategory('All');
    setBrand('All');
    setMinPrice('');
    setMaxPrice('');
    setMinRating(0);
    setMinDiscount(0);
    setInStockOnly(false);
    setSort('popular');
    setPage(1);
    onClearGlobalSearch();
  };

  return (
    <div className="py-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            {initialSearch
              ? `Search results for "${initialSearch}"`
              : brand !== 'All'
              ? `${brand} Official Store`
              : category !== 'All'
              ? category
              : minDiscount >= 20
              ? 'Discount Deals & Offers'
              : 'All Products'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Showing {products.length} of {total} products
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 lg:hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filters
          </button>
          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            aria-label="Sort products"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-violet-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="popular">Sort: Popularity</option>
            <option value="latest">Sort: Latest Arrivals</option>
            <option value="rating">Sort: Highest Rated</option>
            <option value="price_asc">Sort: Price Low to High</option>
            <option value="price_desc">Sort: Price High to Low</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[240px_1fr]">
        {/* Sidebar Filters */}
        <aside
          className={`${
            filtersOpen ? 'block' : 'hidden'
          } h-fit space-y-5 rounded-xl border border-slate-200/80 bg-white p-4 lg:block dark:border-slate-800 dark:bg-slate-900`}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Filters</h2>
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-medium text-violet-600 hover:underline dark:text-violet-400"
            >
              Reset all
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Category</label>
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="All">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name} ({c.productCount})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Brand</label>
            <select
              value={brand}
              onChange={(e) => {
                setBrand(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="All">All Brands</option>
              {brands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Price Range (₹)</label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={0}
                placeholder="Min"
                value={minPrice}
                onChange={(e) => {
                  setMinPrice(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <input
                type="number"
                min={0}
                placeholder="Max"
                value={maxPrice}
                onChange={(e) => {
                  setMaxPrice(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Customer Rating</label>
            <select
              value={minRating}
              onChange={(e) => {
                setMinRating(Number(e.target.value));
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value={0}>Any rating</option>
              <option value={4}>4★ & above</option>
              <option value={4.5}>4.5★ & above</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Minimum Discount</label>
            <select
              value={minDiscount}
              onChange={(e) => {
                setMinDiscount(Number(e.target.value));
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value={0}>All discounts</option>
              <option value={10}>10% or more</option>
              <option value={20}>20% or more</option>
              <option value={30}>30% or more</option>
            </select>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => {
                setInStockOnly(e.target.checked);
                setPage(1);
              }}
              className="h-4 w-4 rounded border-slate-300 accent-violet-600"
            />
            In stock items only
          </label>
        </aside>

        {/* Product Grid */}
        <div className="space-y-5">
          {loading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-72 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white py-16 text-center dark:border-slate-700 dark:bg-slate-900">
              <X className="h-8 w-8 text-slate-400" />
              <p className="mt-2 text-sm font-semibold text-slate-800 dark:text-white">No matching products found</p>
              <p className="mt-1 text-xs text-slate-500">Try clearing some filters or searching a different keyword.</p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700"
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
              {products.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  isWishlisted={wishlistIds.has(p.id)}
                  onView={onViewProduct}
                  onAddToCart={onAddToCart}
                  onToggleWishlist={onToggleWishlist}
                />
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-3">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <ChevronLeft className="h-4 w-4" /> Prev
              </button>
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                Next <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
