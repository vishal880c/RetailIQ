import { Eye, Heart, ShoppingCart, Star } from 'lucide-react';
import { formatINR } from '../lib/api';
import type { StoreProduct } from '../types';
import { ProductImage } from './ProductImage';

interface ProductCardProps {
  product: StoreProduct;
  isWishlisted: boolean;
  onView: (productId: number) => void;
  onAddToCart: (product: StoreProduct) => void;
  onToggleWishlist: (product: StoreProduct) => void;
}

export function ProductCard({
  product,
  isWishlisted,
  onView,
  onAddToCart,
  onToggleWishlist,
}: ProductCardProps) {
  const outOfStock = product.stock <= 0;
  const lowStock = product.stock > 0 && product.stock <= 10;

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-slate-200/80 bg-white transition-all hover:border-violet-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-violet-700">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
        <button
          type="button"
          onClick={() => onView(product.id)}
          className="block h-full w-full text-left focus:outline-none"
          aria-label={`View ${product.name}`}
        >
          <ProductImage
            src={product.imageUrl}
            alt={product.name}
            category={product.category}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        </button>

        {product.discountPercent > 0 && (
          <span className="absolute left-2.5 top-2.5 rounded-md bg-violet-700 px-2 py-0.5 text-[11px] font-semibold text-white shadow-sm">
            {product.discountPercent}% OFF
          </span>
        )}

        <button
          type="button"
          onClick={() => onToggleWishlist(product)}
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          className={`absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-sm transition ${
            isWishlisted
              ? 'border-rose-300 bg-rose-500 text-white'
              : 'border-white/70 bg-white/85 text-slate-600 hover:text-rose-500 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-300'
          }`}
        >
          <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-current' : ''}`} />
        </button>
      </div>

      <div className="flex flex-1 flex-col p-3.5">
        <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
          {product.brand || 'RetailIQ'} · {product.category}
        </p>

        <button
          type="button"
          onClick={() => onView(product.id)}
          className="mt-1 line-clamp-2 min-h-[2.5rem] text-left text-sm font-semibold text-slate-900 transition-colors hover:text-violet-700 dark:text-white dark:hover:text-violet-400"
        >
          {product.name}
        </button>

        <div className="mt-1.5 flex items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            {product.rating.toFixed(1)}
          </span>
          <span className="text-slate-400">({product.reviewCount || 0})</span>
          <span className="ml-auto text-[11px] font-medium">
            {outOfStock ? (
              <span className="text-rose-600 dark:text-rose-400">Out of stock</span>
            ) : lowStock ? (
              <span className="text-amber-600 dark:text-amber-400">Only {product.stock} left</span>
            ) : (
              <span className="text-emerald-600 dark:text-emerald-400">In stock</span>
            )}
          </span>
        </div>

        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="text-base font-bold text-slate-900 dark:text-white">
            {formatINR(product.priceInr || 0)}
          </span>
          {product.discountPercent > 0 && product.mrpInr > product.priceInr && (
            <span className="text-xs text-slate-400 line-through">
              {formatINR(product.mrpInr)}
            </span>
          )}
        </div>

        {product.matchReason && (
          <p className="mt-1 truncate text-[11px] font-medium text-violet-600 dark:text-violet-400">
            {product.matchReason}
          </p>
        )}

        <div className="mt-auto flex items-center gap-2 pt-3">
          <button
            type="button"
            disabled={outOfStock}
            onClick={() => onAddToCart(product)}
            className="flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 px-3 py-2 text-xs font-semibold text-white transition hover:from-blue-700 hover:to-violet-700 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            {outOfStock ? 'Unavailable' : 'Add to Cart'}
          </button>
          <button
            type="button"
            onClick={() => onView(product.id)}
            aria-label="View product details"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-violet-400 hover:text-violet-700 dark:border-slate-700 dark:text-slate-300 dark:hover:border-violet-500 dark:hover:text-violet-400"
          >
            <Eye className="h-4 w-4" />
          </button>
        </div>
      </div>
    </article>
  );
}
