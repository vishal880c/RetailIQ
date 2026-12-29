import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Heart,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Star,
  Truck,
} from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { ProductImage } from '../components/ProductImage';
import { formatDate, formatINR, shopRequest } from '../lib/api';
import type { ProductReview, StoreProduct, User } from '../types';

interface ProductDetailPageProps {
  productId: number;
  shopUser: User | null;
  wishlistIds: Set<number>;
  onBack: () => void;
  onViewProduct: (id: number) => void;
  onAddToCart: (p: StoreProduct, qty?: number) => Promise<void> | void;
  onBuyNow: (p: StoreProduct, qty: number) => Promise<void> | void;
  onToggleWishlist: (p: StoreProduct) => void;
  onRequireLogin: () => void;
}

export function ProductDetailPage({
  productId,
  shopUser,
  wishlistIds,
  onBack,
  onViewProduct,
  onAddToCart,
  onBuyNow,
  onToggleWishlist,
  onRequireLogin,
}: ProductDetailPageProps) {
  const [product, setProduct] = useState<StoreProduct | null>(null);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [related, setRelated] = useState<StoreProduct[]>([]);
  const [fbt, setFbt] = useState<StoreProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeImg, setActiveImg] = useState('');
  const [qty, setQty] = useState(1);

  // Review form
  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState('');
  const [revComment, setRevComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [revMsg, setRevMsg] = useState('');

  const loadDetail = async () => {
    setLoading(true);
    try {
      const res = await shopRequest<{
        product: StoreProduct;
        reviews: ProductReview[];
        relatedProducts: StoreProduct[];
        frequentlyBoughtTogether: StoreProduct[];
      }>(`/api/shop/products/${productId}`);
      setProduct(res.product);
      setActiveImg(res.product.gallery?.[0] || res.product.imageUrl);
      setReviews(res.reviews || []);
      setRelated(res.relatedProducts || []);
      setFbt(res.frequentlyBoughtTogether || []);
      setQty(1);
    } catch {
      setProduct(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [productId]);

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopUser) {
      onRequireLogin();
      return;
    }
    setSubmitting(true);
    setRevMsg('');
    try {
      await shopRequest(`/api/shop/products/${productId}/reviews`, {
        method: 'POST',
        body: JSON.stringify({ rating: revRating, title: revTitle, comment: revComment }),
      });
      setRevTitle('');
      setRevComment('');
      setRevRating(5);
      setRevMsg('Thank you! Your review has been published.');
      await loadDetail();
    } catch (err) {
      setRevMsg(err instanceof Error ? err.message : 'Failed to submit review');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 py-6">
        <div className="h-6 w-32 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="aspect-[4/3] animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
          <div className="space-y-4">
            <div className="h-8 w-3/4 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-24 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="py-16 text-center">
        <p className="text-sm font-semibold text-slate-800 dark:text-white">Product not found.</p>
        <button
          type="button"
          onClick={onBack}
          className="mt-3 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white"
        >
          Back to Catalog
        </button>
      </div>
    );
  }

  const outOfStock = product.stock <= 0;
  const gallery = product.gallery?.length ? product.gallery : [product.imageUrl];
  const isWishlisted = wishlistIds.has(product.id);

  return (
    <div className="space-y-10 py-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 transition hover:text-violet-700 dark:text-slate-300 dark:hover:text-violet-400"
      >
        <ArrowLeft className="h-4 w-4" /> Back to products
      </button>

      {/* Main Product Showcase */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        {/* Gallery */}
        <div className="space-y-3">
          <div className="aspect-[4/3] overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-100 dark:border-slate-800 dark:bg-slate-800">
            <ProductImage
              src={activeImg || product.imageUrl}
              alt={product.name}
              category={product.category}
              className="h-full w-full object-cover"
            />
          </div>
          {gallery.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {gallery.map((g, i) => (
                <button
                  key={`${g}-${i}`}
                  type="button"
                  onClick={() => setActiveImg(g)}
                  className={`h-16 w-20 shrink-0 overflow-hidden rounded-lg border-2 transition ${
                    (activeImg || product.imageUrl) === g
                      ? 'border-violet-600'
                      : 'border-slate-200 opacity-75 hover:opacity-100 dark:border-slate-700'
                  }`}
                >
                  <ProductImage src={g} alt={`${product.name} preview ${i + 1}`} category={product.category} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info & Purchase Panel */}
        <div className="space-y-5">
          <div>
            <p className="text-xs font-semibold text-violet-700 dark:text-violet-400">
              {product.brand || 'RetailIQ'} · {product.category} · SKU {product.sku}
            </p>
            <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              {product.name}
            </h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-3 text-sm">
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 font-semibold text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                {product.rating.toFixed(1)}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {product.reviewCount || reviews.length} ratings · {product.soldCount?.toLocaleString('en-IN') || 0} sold · {product.viewsCount?.toLocaleString('en-IN') || 0} views
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-900/60">
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="text-3xl font-bold text-slate-900 dark:text-white">
                {formatINR(product.priceInr || 0)}
              </span>
              {product.discountPercent > 0 && product.mrpInr > product.priceInr && (
                <>
                  <span className="text-sm text-slate-400 line-through">
                    MRP {formatINR(product.mrpInr)}
                  </span>
                  <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                    Save {product.discountPercent}% ({formatINR(product.mrpInr - product.priceInr)})
                  </span>
                </>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Inclusive of all taxes · Free delivery on orders above ₹999
            </p>
            <p className="mt-2 text-xs font-semibold">
              {outOfStock ? (
                <span className="text-rose-600 dark:text-rose-400">Currently Out of Stock</span>
              ) : product.stock <= 10 ? (
                <span className="text-amber-600 dark:text-amber-400">
                  Hurry! Only {product.stock} units remaining
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                  <Check className="h-3.5 w-3.5" /> In Stock ({product.stock} available)
                </span>
              )}
            </p>
          </div>

          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {product.description}
          </p>

          {/* Quantity & Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="px-3 py-2 text-slate-600 hover:text-slate-900 dark:text-slate-300"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-8 text-center text-sm font-semibold text-slate-900 dark:text-white">
                {qty}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQty((q) => Math.min(Math.max(1, product.stock), q + 1))}
                className="px-3 py-2 text-slate-600 hover:text-slate-900 dark:text-slate-300"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={outOfStock}
              onClick={() => onAddToCart(product, qty)}
              className="flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:from-blue-700 hover:to-violet-700 disabled:opacity-45"
            >
              <ShoppingCart className="h-4 w-4" /> Add to Cart
            </button>

            <button
              type="button"
              disabled={outOfStock}
              onClick={() => onBuyNow(product, qty)}
              className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-violet-600 bg-violet-50 px-5 py-2.5 text-sm font-semibold text-violet-700 transition hover:bg-violet-100 disabled:opacity-45 dark:bg-violet-900/30 dark:text-violet-300 dark:hover:bg-violet-900/50"
            >
              <ShoppingBag className="h-4 w-4" /> Buy Now
            </button>

            <button
              type="button"
              onClick={() => onToggleWishlist(product)}
              aria-label="Toggle wishlist"
              className={`flex h-10 w-10 items-center justify-center rounded-lg border transition ${
                isWishlisted
                  ? 'border-rose-300 bg-rose-500 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:text-rose-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              <Heart className={`h-4.5 w-4.5 ${isWishlisted ? 'fill-current' : ''}`} />
            </button>
          </div>

          {/* Store Promises */}
          <div className="grid grid-cols-3 gap-2 pt-2 text-center text-xs text-slate-600 dark:text-slate-300">
            <div className="rounded-lg border border-slate-200/80 p-2.5 dark:border-slate-800">
              <Truck className="mx-auto h-4 w-4 text-blue-600 dark:text-blue-400" />
              <p className="mt-1 font-medium">Fast Dispatch</p>
            </div>
            <div className="rounded-lg border border-slate-200/80 p-2.5 dark:border-slate-800">
              <RotateCcw className="mx-auto h-4 w-4 text-violet-600 dark:text-violet-400" />
              <p className="mt-1 font-medium">7-Day Returns</p>
            </div>
            <div className="rounded-lg border border-slate-200/80 p-2.5 dark:border-slate-800">
              <ShieldCheck className="mx-auto h-4 w-4 text-teal-600 dark:text-teal-400" />
              <p className="mt-1 font-medium">Demo Protected</p>
            </div>
          </div>

          {/* Specifications Table */}
          {product.specs && Object.keys(product.specs).length > 0 && (
            <div className="rounded-xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-200/80 px-4 py-2.5 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                Product Specifications
              </div>
              <dl className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
                {Object.entries(product.specs).map(([k, v]) => (
                  <div key={k} className="grid grid-cols-3 px-4 py-2.5">
                    <dt className="font-medium text-slate-500 dark:text-slate-400">{k}</dt>
                    <dd className="col-span-2 font-semibold text-slate-900 dark:text-white">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>

      {/* Frequently Bought Together */}
      {fbt.length > 0 && (
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Frequently Bought Together</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Complementary best-sellers shoppers often pair with this item
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {fbt.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                isWishlisted={wishlistIds.has(p.id)}
                onView={onViewProduct}
                onAddToCart={(prod) => onAddToCart(prod, 1)}
                onToggleWishlist={onToggleWishlist}
              />
            ))}
          </div>
        </section>
      )}

      {/* Related Products */}
      {related.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Related Products in {product.category}</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {related.slice(0, 4).map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                isWishlisted={wishlistIds.has(p.id)}
                onView={onViewProduct}
                onAddToCart={(prod) => onAddToCart(prod, 1)}
                onToggleWishlist={onToggleWishlist}
              />
            ))}
          </div>
        </section>
      )}

      {/* Reviews Section */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Customer Reviews ({reviews.length})
          </h2>
          {reviews.length === 0 ? (
            <p className="rounded-xl border border-slate-200/80 bg-white p-6 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              No reviews yet. Be the first to review this product!
            </p>
          ) : (
            <div className="space-y-3">
              {reviews.map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-0.5 rounded bg-amber-50 px-1.5 py-0.5 text-xs font-bold text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        {r.rating}
                      </span>
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">{r.title}</span>
                    </div>
                    <span className="text-[11px] text-slate-400">{formatDate(r.createdAt)}</span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{r.comment}</p>
                  <p className="mt-2 text-[11px] font-medium text-slate-500">
                    {r.reviewerName} {r.isDemo ? '· Sample Review' : '· Verified Shopper'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <form
          onSubmit={submitReview}
          className="h-fit space-y-3 rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Write a Review</h3>
          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Rating</label>
            <div className="mt-1 flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRevRating(n)}
                  className="p-0.5"
                >
                  <Star
                    className={`h-5 w-5 ${
                      n <= revRating ? 'fill-amber-400 text-amber-400' : 'text-slate-300 dark:text-slate-600'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>
          <input
            type="text"
            required
            placeholder="Review headline"
            value={revTitle}
            onChange={(e) => setRevTitle(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <textarea
            rows={3}
            required
            placeholder="Share what you liked about this product..."
            value={revComment}
            onChange={(e) => setRevComment(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          {revMsg && <p className="text-xs font-medium text-violet-600 dark:text-violet-400">{revMsg}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-violet-600 py-2 text-xs font-semibold text-white transition hover:bg-violet-700 disabled:opacity-50"
          >
            {shopUser ? (submitting ? 'Publishing...' : 'Submit Review') : 'Sign in to Review'}
          </button>
        </form>
      </section>
    </div>
  );
}
