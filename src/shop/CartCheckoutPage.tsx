import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Minus,
  Plus,
  ShoppingCart,
  Smartphone,
  Tag,
  Trash2,
  Truck,
} from 'lucide-react';
import { ProductImage } from '../components/ProductImage';
import { formatDate, formatINR, shopRequest } from '../lib/api';
import type { CartSummary, Coupon, CustomerAddress, StoreOrder, User } from '../types';

interface CartCheckoutPageProps {
  shopUser: User | null;
  cart: CartSummary | null;
  onRefreshCart: (couponCode?: string) => Promise<void>;
  onUpdateQty: (productId: number, qty: number, coupon?: string) => Promise<void>;
  onRemoveItem: (productId: number, coupon?: string) => Promise<void>;
  onOrderPlaced: (order: StoreOrder) => void;
  onContinueShopping: () => void;
  onRequireLogin: () => void;
  onViewOrders: () => void;
}

export function CartCheckoutPage({
  shopUser,
  cart,
  onRefreshCart,
  onUpdateQty,
  onRemoveItem,
  onOrderPlaced,
  onContinueShopping,
  onRequireLogin,
  onViewOrders,
}: CartCheckoutPageProps) {
  const [step, setStep] = useState<'cart' | 'checkout' | 'confirmation'>('cart');
  const [couponInput, setCouponInput] = useState('');
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<'UPI (Demo)' | 'Card (Demo)' | 'Cash on Delivery (Demo)'>('UPI (Demo)');
  const [shippingName, setShippingName] = useState('');
  const [shippingPhone, setShippingPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingCity, setShippingCity] = useState('Bengaluru');
  const [shippingState, setShippingState] = useState('Karnataka');
  const [shippingPostal, setShippingPostal] = useState('560038');
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');
  const [placedOrder, setPlacedOrder] = useState<StoreOrder | null>(null);

  useEffect(() => {
    shopRequest<{ coupons: Coupon[] }>('/api/shop/coupons')
      .then((res) => setCoupons(res.coupons || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!shopUser) return;
    setShippingName(shopUser.name);
    setShippingPhone(shopUser.phone || '9876543210');
    shopRequest<{ addresses: CustomerAddress[] }>('/api/shop/addresses')
      .then((res) => {
        setAddresses(res.addresses || []);
        const def = res.addresses?.[0];
        if (def) {
          setShippingName(def.recipientName);
          setShippingPhone(def.phone);
          setShippingAddress(def.street);
          setShippingCity(def.city);
          setShippingState(def.state);
          setShippingPostal(def.postalCode);
        }
      })
      .catch(() => {});
  }, [shopUser]);

  if (!shopUser && step !== 'confirmation') {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300">
          <ShoppingCart className="h-7 w-7" />
        </div>
        <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">Sign in to view your cart</h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Your shopping cart, coupons, addresses, and orders are synced securely to your account.
        </p>
        <button
          type="button"
          onClick={onRequireLogin}
          className="mt-5 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Sign In / Create Account
        </button>
      </div>
    );
  }

  if (step === 'confirmation' && placedOrder) {
    return (
      <div className="mx-auto max-w-2xl py-10">
        <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm sm:p-8 dark:border-emerald-900/50 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-400">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">Order Confirmed!</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Simulated demo payment accepted · Synced with Admin Dashboard & K-Means ML
              </p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-xs sm:grid-cols-4 dark:bg-slate-800/70">
            <div>
              <p className="text-slate-500">Order ID</p>
              <p className="font-bold text-slate-900 dark:text-white">{placedOrder.orderCode}</p>
            </div>
            <div>
              <p className="text-slate-500">Date</p>
              <p className="font-bold text-slate-900 dark:text-white">{formatDate(placedOrder.createdAt)}</p>
            </div>
            <div>
              <p className="text-slate-500">Payment</p>
              <p className="font-bold text-slate-900 dark:text-white">{placedOrder.paymentMethod}</p>
            </div>
            <div>
              <p className="text-slate-500">Total Paid</p>
              <p className="font-bold text-emerald-600 dark:text-emerald-400">{formatINR(placedOrder.totalInr)}</p>
            </div>
          </div>

          <div className="mt-5 space-y-2.5">
            {placedOrder.items.map((it) => (
              <div key={it.id} className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2 text-xs dark:border-slate-800">
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {it.productName} × {it.quantity}
                </span>
                <span className="font-semibold text-slate-900 dark:text-white">{formatINR(it.lineTotalInr)}</span>
              </div>
            ))}
          </div>

          <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
            Delivering to: <span className="font-semibold text-slate-800 dark:text-slate-200">{placedOrder.shippingName}</span>, {placedOrder.shippingAddress}, {placedOrder.shippingCity}, {placedOrder.shippingState} - {placedOrder.shippingPostal}
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onViewOrders}
              className="rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-2.5 text-xs font-semibold text-white"
            >
              Track My Orders
            </button>
            <button
              type="button"
              onClick={onContinueShopping}
              className="rounded-lg border border-slate-200 px-5 py-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    );
  }

  const items = cart?.items || [];

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <ShoppingCart className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
        <h2 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">Your cart is empty</h2>
        <p className="mt-1 text-xs text-slate-500">Explore our 225+ curated products and add your favorites.</p>
        <button
          type="button"
          onClick={onContinueShopping}
          className="mt-5 rounded-lg bg-violet-600 px-5 py-2.5 text-xs font-semibold text-white"
        >
          Start Shopping
        </button>
      </div>
    );
  }

  const applyCoupon = async (code: string) => {
    setCouponInput(code);
    await onRefreshCart(code);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setPlacing(true);
    setError('');
    try {
      const res = await shopRequest<{ order: StoreOrder }>('/api/shop/orders', {
        method: 'POST',
        body: JSON.stringify({
          shippingName,
          shippingPhone,
          shippingAddress,
          shippingCity,
          shippingState,
          shippingPostal,
          paymentMethod,
          couponCode: cart?.appliedCoupon?.code || '',
        }),
      });
      setPlacedOrder(res.order);
      onOrderPlaced(res.order);
      setStep('confirmation');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="py-6">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            {step === 'cart' ? `Shopping Cart (${cart?.itemCount || 0} items)` : 'Demo Checkout'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {step === 'checkout' ? 'Simulated payment flow for project demonstration — no real money is charged.' : 'Review items, apply a coupon code, and proceed to checkout.'}
          </p>
        </div>
        {step === 'checkout' && (
          <button
            type="button"
            onClick={() => setStep('cart')}
            className="text-xs font-semibold text-violet-600 hover:underline dark:text-violet-400"
          >
            ← Back to Cart
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left column: Cart items OR Checkout form */}
        <div className="space-y-4 lg:col-span-2">
          {step === 'cart' ? (
            items.map((it) => (
              <div
                key={it.productId}
                className="flex gap-4 rounded-xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="h-24 w-28 shrink-0 overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
                  <ProductImage src={it.product.imageUrl} alt={it.product.name} category={it.product.category} />
                </div>
                <div className="flex flex-1 flex-col justify-between">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-medium text-slate-500">{it.product.brand} · {it.product.category}</p>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{it.product.name}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(it.productId, cart?.appliedCoupon?.code)}
                      aria-label={`Remove ${it.product.name}`}
                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-900/30"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(it.productId, it.quantity - 1, cart?.appliedCoupon?.code)}
                        className="px-2.5 py-1 text-slate-600 dark:text-slate-300"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-7 text-center text-xs font-bold text-slate-900 dark:text-white">{it.quantity}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(it.productId, it.quantity + 1, cart?.appliedCoupon?.code)}
                        className="px-2.5 py-1 text-slate-600 dark:text-slate-300"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-slate-900 dark:text-white">{formatINR(it.lineTotalInr)}</p>
                      <p className="text-[11px] text-slate-400">{formatINR(it.unitPriceInr)} each</p>
                    </div>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <form
              id="checkout-form"
              onSubmit={handlePlaceOrder}
              className="space-y-5 rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              {addresses.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-slate-800 dark:text-white">Saved Addresses</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {addresses.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => {
                          setShippingName(a.recipientName);
                          setShippingPhone(a.phone);
                          setShippingAddress(a.street);
                          setShippingCity(a.city);
                          setShippingState(a.state);
                          setShippingPostal(a.postalCode);
                        }}
                        className="rounded-lg border border-slate-200 p-2.5 text-left text-xs transition hover:border-violet-500 dark:border-slate-700"
                      >
                        <p className="font-bold text-slate-900 dark:text-white">{a.label} — {a.recipientName}</p>
                        <p className="truncate text-slate-500">{a.street}, {a.city}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <p className="text-xs font-bold text-slate-800 dark:text-white">Shipping Details</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input required placeholder="Full Name" value={shippingName} onChange={(e) => setShippingName(e.target.value)} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                  <input required placeholder="Phone Number" value={shippingPhone} onChange={(e) => setShippingPhone(e.target.value)} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                </div>
                <input required placeholder="Street Address / Landmark" value={shippingAddress} onChange={(e) => setShippingAddress(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                <div className="grid gap-3 sm:grid-cols-3">
                  <input required placeholder="City" value={shippingCity} onChange={(e) => setShippingCity(e.target.value)} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                  <input required placeholder="State" value={shippingState} onChange={(e) => setShippingState(e.target.value)} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                  <input required placeholder="PIN Code" value={shippingPostal} onChange={(e) => setShippingPostal(e.target.value)} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-xs font-bold text-slate-800 dark:text-white">Simulated Payment Method (Demo Only)</p>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {[
                    { id: 'UPI (Demo)' as const, icon: Smartphone, desc: 'Simulated instant UPI' },
                    { id: 'Card (Demo)' as const, icon: CreditCard, desc: 'No card input needed' },
                    { id: 'Cash on Delivery (Demo)' as const, icon: Truck, desc: 'Pay on simulated delivery' },
                  ].map((pm) => (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setPaymentMethod(pm.id)}
                      className={`rounded-xl border p-3 text-left transition ${
                        paymentMethod === pm.id
                          ? 'border-violet-600 bg-violet-50/70 dark:bg-violet-900/30'
                          : 'border-slate-200 hover:border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      <pm.icon className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                      <p className="mt-1.5 text-xs font-bold text-slate-900 dark:text-white">{pm.id}</p>
                      <p className="text-[11px] text-slate-500">{pm.desc}</p>
                    </button>
                  ))}
                </div>
                {paymentMethod === 'UPI (Demo)' && (
                  <div className="flex flex-wrap items-center gap-4 rounded-xl border border-violet-200 bg-violet-50/60 p-3.5 dark:border-violet-800/50 dark:bg-violet-950/25">
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=110x110&data=${encodeURIComponent(
                        `upi://pay?pa=retailiq@upi&pn=RetailIQ+Store&cu=INR&am=${cart?.totalInr || 100}`
                      )}`}
                      alt="UPI QR Code"
                      className="h-24 w-24 rounded-lg border border-white bg-white p-1 shadow-sm"
                    />
                    <div className="space-y-1 text-xs">
                      <p className="font-bold text-violet-900 dark:text-violet-200">
                        Scan &amp; Pay with PhonePe / GPay / Paytm
                      </p>
                      <p className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                        UPI ID: <strong>retailiq@upi</strong>
                      </p>
                      <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                        🪙 Earn {Math.max(10, Math.round((cart?.totalInr || 0) * 0.05))} RetailIQ Cashback Coins on this order!
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600 dark:bg-rose-900/30 dark:text-rose-300">{error}</p>}
            </form>
          )}
        </div>

        {/* Right column: Order Summary */}
        <aside className="h-fit space-y-4 rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Order Summary</h2>

          {/* Coupon input */}
          <div className="space-y-2">
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Coupon code (e.g. WELCOME10)"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <button
                type="button"
                onClick={() => applyCoupon(couponInput)}
                className="rounded-lg border border-violet-600 px-3 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-50 dark:text-violet-300 dark:hover:bg-violet-900/30"
              >
                Apply
              </button>
            </div>
            {cart?.couponMessage && (
              <p className="text-[11px] text-rose-600 dark:text-rose-400">{cart.couponMessage}</p>
            )}
            {cart?.appliedCoupon && (
              <p className="flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                <Tag className="h-3 w-3" /> {cart.appliedCoupon.code} applied ({cart.appliedCoupon.discountPercent}% off)
              </p>
            )}
            {coupons.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {coupons.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => applyCoupon(c.code)}
                    className="rounded border border-dashed border-violet-300 px-2 py-0.5 text-[10px] font-semibold text-violet-700 hover:bg-violet-50 dark:border-violet-700 dark:text-violet-300"
                    title={c.description}
                  >
                    {c.code}
                  </button>
                ))}
              </div>
            )}
          </div>

          <dl className="space-y-2 border-t border-slate-200/80 pt-3 text-xs dark:border-slate-800">
            <div className="flex justify-between">
              <dt className="text-slate-500">Subtotal</dt>
              <dd className="font-semibold text-slate-900 dark:text-white">{formatINR(cart?.subtotalInr || 0)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Coupon Discount</dt>
              <dd className="font-semibold text-emerald-600 dark:text-emerald-400">
                -{formatINR(cart?.discountInr || 0)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Delivery Fee</dt>
              <dd className="font-semibold text-slate-900 dark:text-white">
                {cart?.deliveryInr === 0 ? 'FREE' : formatINR(cart?.deliveryInr || 0)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-slate-200/80 pt-2.5 text-sm font-bold dark:border-slate-800">
              <dt className="text-slate-900 dark:text-white">Total Payable</dt>
              <dd className="text-violet-700 dark:text-violet-400">{formatINR(cart?.totalInr || 0)}</dd>
            </div>
          </dl>

          {step === 'cart' ? (
            <button
              type="button"
              onClick={() => setStep('checkout')}
              className="w-full rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 py-2.5 text-sm font-semibold text-white transition hover:from-blue-700 hover:to-violet-700"
            >
              Proceed to Demo Checkout
            </button>
          ) : (
            <button
              type="submit"
              form="checkout-form"
              disabled={placing}
              className="w-full rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 py-2.5 text-sm font-semibold text-white transition hover:from-blue-700 hover:to-violet-700 disabled:opacity-50"
            >
              {placing ? 'Placing Demo Order...' : `Place Order (${formatINR(cart?.totalInr || 0)})`}
            </button>
          )}
        </aside>
      </div>
    </div>
  );
}
