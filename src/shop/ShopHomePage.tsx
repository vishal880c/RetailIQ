import {
  ArrowRight,
  Award,
  Flame,
  Laptop,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tag,
  TrendingUp,
  Truck,
  Tv,
} from 'lucide-react';
import { FlashSaleWidget } from '../components/FlashSaleWidget';
import { RecentlyViewedStrip } from '../components/RecentlyViewedStrip';
import { ProductCard } from '../components/ProductCard';
import { ProductImage } from '../components/ProductImage';
import { formatINR } from '../lib/api';
import type { StoreCategory, StoreProduct } from '../types';

export interface HomeDataPayload {
  categories: StoreCategory[];
  totalProducts: number;
  featured: StoreProduct[];
  trending: StoreProduct[];
  bestsellers: StoreProduct[];
  newArrivals: StoreProduct[];
  topDeals: StoreProduct[];
  appleAndFlagships?: StoreProduct[];
  tvsAndAppliances?: StoreProduct[];
  fashionAndFootwear?: StoreProduct[];
  topBrands?: Array<{ name: string; count: number }>;
  recommendations: StoreProduct[];
}

interface ShopHomePageProps {
  data: HomeDataPayload | null;
  loading: boolean;
  wishlistIds: Set<number>;
  onSelectCategory: (cat: string) => void;
  onSelectBrand: (brand: string) => void;
  onViewAll: (preset?: { deal?: boolean; sort?: string }) => void;
  onViewProduct: (id: number) => void;
  onAddToCart: (p: StoreProduct) => void;
  onToggleWishlist: (p: StoreProduct) => void;
  onOpenRecommendations: () => void;
}

function ProductShelf({
  title,
  subtitle,
  products,
  wishlistIds,
  onViewAll,
  onViewProduct,
  onAddToCart,
  onToggleWishlist,
  accentIcon: Icon,
}: {
  title: string;
  subtitle: string;
  products: StoreProduct[];
  wishlistIds: Set<number>;
  onViewAll: () => void;
  onViewProduct: (id: number) => void;
  onAddToCart: (p: StoreProduct) => void;
  onToggleWishlist: (p: StoreProduct) => void;
  accentIcon: typeof Flame;
}) {
  if (!products.length) return null;
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300">
            <Icon className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">{title}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onViewAll}
          className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-violet-700 transition hover:text-violet-900 dark:text-violet-400 dark:hover:text-violet-300"
        >
          See all
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
        {products.slice(0, 5).map((p) => (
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
    </section>
  );
}

function DiscoveryQuadCard({
  title,
  ctaLabel,
  items,
  onViewProduct,
  onCtaClick,
}: {
  title: string;
  ctaLabel: string;
  items: StoreProduct[];
  onViewProduct: (id: number) => void;
  onCtaClick: () => void;
}) {
  if (items.length === 0) return null;
  return (
    <article className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:border-violet-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-violet-700">
      <h3 className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">{title}</h3>
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        {items.slice(0, 4).map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onViewProduct(p.id)}
            className="group text-left focus:outline-none"
          >
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
              <ProductImage
                src={p.imageUrl}
                alt={p.name}
                category={p.category}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              {p.discountPercent >= 15 && (
                <span className="absolute bottom-1 left-1 rounded bg-rose-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                  {p.discountPercent}% off
                </span>
              )}
            </div>
            <p className="mt-1 truncate text-[11px] font-semibold text-slate-800 group-hover:text-violet-700 dark:text-slate-200 dark:group-hover:text-violet-400">
              {p.brand}
            </p>
            <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
              {formatINR(p.priceInr || 0)}
            </p>
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={onCtaClick}
        className="mt-auto inline-flex items-center gap-1 pt-3.5 text-xs font-semibold text-violet-700 hover:underline dark:text-violet-400"
      >
        {ctaLabel}
        <ArrowRight className="h-3.5 w-3.5" />
      </button>
    </article>
  );
}

export function ShopHomePage({
  data,
  loading,
  wishlistIds,
  onSelectCategory,
  onSelectBrand,
  onViewAll,
  onViewProduct,
  onAddToCart,
  onToggleWishlist,
  onOpenRecommendations,
}: ShopHomePageProps) {
  if (loading && !data) {
    return (
      <div className="space-y-8 py-6">
        <div className="h-24 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-72 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-64 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      </div>
    );
  }

  if (!data) return null;

  const flagships = data.appleAndFlagships || data.featured;
  const appliances = data.tvsAndAppliances || data.trending;
  const fashion = data.fashionAndFootwear || data.bestsellers;
  const topBrands = data.topBrands || [];

  return (
    <div className="space-y-9 pb-12 pt-4">
      {/* Amazon / Flipkart Quick Category Icon Bar */}
      <section className="rounded-2xl border border-slate-200/80 bg-white px-3 py-3 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start gap-3 overflow-x-auto pb-1">
          {data.categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.name)}
              className="group flex w-[84px] shrink-0 flex-col items-center gap-1.5 text-center focus:outline-none"
            >
              <div className="h-14 w-14 overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50 shadow-sm transition group-hover:-translate-y-0.5 group-hover:border-violet-400 group-hover:shadow dark:border-slate-700 dark:bg-slate-800">
                <ProductImage
                  src={cat.imageUrl}
                  alt={cat.name}
                  category={cat.name}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-110"
                />
              </div>
              <span className="line-clamp-2 text-[11px] font-semibold leading-tight text-slate-700 group-hover:text-violet-700 dark:text-slate-300 dark:group-hover:text-violet-400">
                {cat.name.replace(' and ', ' & ')}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Hero Promotional Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-900 text-white shadow-sm dark:border-slate-800">
        <img
          src="/src/assets/images/hero_store_banner_1798199284020.jpg"
          alt="RetailIQ Smart Store Seasonal Showcase"
          referrerPolicy="no-referrer"
          className="h-[290px] w-full object-cover opacity-50 sm:h-[340px]"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/92 via-slate-900/72 to-transparent" />
        <div className="absolute inset-0 flex flex-col justify-center p-6 sm:max-w-2xl sm:p-10">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-300">
            Original Brand Marketplace · {data.totalProducts} Verified Products
          </p>
          <h1 className="mt-2 text-2xl font-bold leading-tight tracking-tight sm:text-4xl">
            Apple, Samsung, Sony, Nike, Levi&apos;s &amp; More — All in One Store
          </h1>
          <p className="mt-3 text-sm text-slate-200 sm:text-base">
            Shop MacBooks, iPhones, 4K Smart TVs, cameras, branded clothing, sneakers, watches, skincare, and kitchen appliances across {data.categories.length} departments in INR.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onSelectBrand('Apple')}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow transition hover:from-blue-700 hover:to-violet-700"
            >
              Explore Apple Store
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onViewAll({ deal: true })}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"
            >
              Today&apos;s Deals (Up to 45% Off)
            </button>
          </div>
        </div>
      </section>

      {/* Amazon / Flipkart 4-Card Discovery Bento Grid */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <DiscoveryQuadCard
          title="Apple, MacBook & Flagships"
          ctaLabel="Shop mobiles & laptops"
          items={flagships}
          onViewProduct={onViewProduct}
          onCtaClick={() => onSelectCategory('Mobiles and Accessories')}
        />
        <DiscoveryQuadCard
          title="Smart TVs, Cameras & Appliances"
          ctaLabel="Upgrade your home tech"
          items={appliances}
          onViewProduct={onViewProduct}
          onCtaClick={() => onSelectCategory('Electronics')}
        />
        <DiscoveryQuadCard
          title="Branded Fashion, Jeans & Shoes"
          ctaLabel="Explore fashion store"
          items={fashion}
          onViewProduct={onViewProduct}
          onCtaClick={() => onSelectCategory("Men's Clothing")}
        />
        <DiscoveryQuadCard
          title="Top Discount Deals Today"
          ctaLabel="See all deals"
          items={data.topDeals}
          onViewProduct={onViewProduct}
          onCtaClick={() => onViewAll({ deal: true })}
        />
      </section>

      {/* Shop by Original Brand Strip */}
      {topBrands.length > 0 && (
        <section className="space-y-3.5">
          <div className="flex items-end justify-between">
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-violet-600 dark:text-violet-400" />
              <div>
                <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                  Shop by Original Brand
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Click any company below to browse its full product lineup
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onViewAll({ sort: 'popular' })}
              className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-violet-700 dark:text-violet-400"
            >
              All brands <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-6">
            {topBrands.slice(0, 12).map((b) => (
              <button
                key={b.name}
                type="button"
                onClick={() => onSelectBrand(b.name)}
                className="group flex items-center justify-between rounded-xl border border-slate-200/80 bg-white px-3.5 py-3 text-left transition hover:border-violet-400 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-violet-600"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-900 group-hover:text-violet-700 dark:text-white dark:group-hover:text-violet-400">
                    {b.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {b.count} products
                  </p>
                </div>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-violet-600" />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Apple, Samsung & Flagship Devices */}
      <ProductShelf
        title="Apple, Samsung & Flagship Tech"
        subtitle="iPhone 16, MacBook Pro, iPad Air, Galaxy S24 Ultra, OnePlus 12 & premium laptops"
        products={flagships}
        wishlistIds={wishlistIds}
        onViewAll={() => onSelectBrand('Apple')}
        onViewProduct={onViewProduct}
        onAddToCart={onAddToCart}
        onToggleWishlist={onToggleWishlist}
        accentIcon={Smartphone}
      />

      {/* Smart TVs, Cameras & Appliances */}
      <ProductShelf
        title="Smart TVs, Cameras & Appliances"
        subtitle="Sony Bravia, Samsung Crystal 4K, Canon EOS, Philips Air Fryers & Dyson Purifiers"
        products={appliances}
        wishlistIds={wishlistIds}
        onViewAll={() => onSelectCategory('Smart Home and Appliances')}
        onViewProduct={onViewProduct}
        onAddToCart={onAddToCart}
        onToggleWishlist={onToggleWishlist}
        accentIcon={Tv}
      />

      {/* Branded Fashion, Jeans & Footwear */}
      <ProductShelf
        title="Branded Fashion, Jeans & Footwear"
        subtitle="Levi's 501, Nike, Adidas Ultraboost, American Tourister, Casio G-Shock & Titan"
        products={fashion}
        wishlistIds={wishlistIds}
        onViewAll={() => onSelectCategory('Fashion')}
        onViewProduct={onViewProduct}
        onAddToCart={onAddToCart}
        onToggleWishlist={onToggleWishlist}
        accentIcon={Laptop}
      />

      {/* Recently Viewed Products Strip */}
      <RecentlyViewedStrip onOpenProduct={onViewProduct} />

      {/* Live Flash Sale Countdown & Spin-the-Wheel Coupon Widget */}
      <FlashSaleWidget />

      {/* Value Proposition Strip */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { icon: Truck, title: 'Free Express Delivery', desc: 'On all orders of ₹999 or above across India' },
          { icon: Tag, title: 'Live Festive Coupons', desc: 'Use WELCOME10, RETAIL15, FESTIVE20 or VIP25' },
          { icon: ShieldCheck, title: '100% Secure Checkout', desc: 'Fast, encrypted checkout with easy order tracking' },
        ].map((item) => (
          <div
            key={item.title}
            className="flex items-center gap-3 rounded-xl border border-slate-200/80 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400">
              <item.icon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">{item.title}</p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">{item.desc}</p>
            </div>
          </div>
        ))}
      </section>

      {/* Personalized Recommendations */}
      <ProductShelf
        title="Recommended for You"
        subtitle="AI content-based picks weighted by browsing, wishlist, and purchase history"
        products={data.recommendations}
        wishlistIds={wishlistIds}
        onViewAll={onOpenRecommendations}
        onViewProduct={onViewProduct}
        onAddToCart={onAddToCart}
        onToggleWishlist={onToggleWishlist}
        accentIcon={Sparkles}
      />

      {/* Top Discount Deals */}
      <ProductShelf
        title="Deals of the Day"
        subtitle="Save 20% to 45% off MRP on popular branded products"
        products={data.topDeals}
        wishlistIds={wishlistIds}
        onViewAll={() => onViewAll({ deal: true })}
        onViewProduct={onViewProduct}
        onAddToCart={onAddToCart}
        onToggleWishlist={onToggleWishlist}
        accentIcon={Tag}
      />

      {/* Best Sellers */}
      <ProductShelf
        title="Best Sellers"
        subtitle="Most purchased products across all customer segments"
        products={data.bestsellers}
        wishlistIds={wishlistIds}
        onViewAll={() => onViewAll({ sort: 'popular' })}
        onViewProduct={onViewProduct}
        onAddToCart={onAddToCart}
        onToggleWishlist={onToggleWishlist}
        accentIcon={Flame}
      />

      {/* Trending Now */}
      <ProductShelf
        title="Trending Now"
        subtitle="High-velocity products gaining views this week"
        products={data.trending}
        wishlistIds={wishlistIds}
        onViewAll={() => onViewAll({ sort: 'rating' })}
        onViewProduct={onViewProduct}
        onAddToCart={onAddToCart}
        onToggleWishlist={onToggleWishlist}
        accentIcon={TrendingUp}
      />

      {/* New Arrivals */}
      <ProductShelf
        title="New Arrivals"
        subtitle="Recently added original-brand inventory ready for fast dispatch"
        products={data.newArrivals}
        wishlistIds={wishlistIds}
        onViewAll={() => onViewAll({ sort: 'latest' })}
        onViewProduct={onViewProduct}
        onAddToCart={onAddToCart}
        onToggleWishlist={onToggleWishlist}
        accentIcon={Sparkles}
      />
    </div>
  );
}
