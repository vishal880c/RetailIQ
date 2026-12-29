import crypto from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  addNotification,
  createSession,
  db,
  deleteSession,
  getAllCustomers,
  getSettings,
  getUserByToken,
  hashPassword,
  verifyPassword,
} from './db.ts';
import { runChurnPrediction } from './analytics.ts';
import { runKMeansSegmentation } from './ml.ts';
import {
  getAllRichProducts,
  getStoreProductById,
  IMG_ELECTRONICS,
  IMG_HERO,
  mapRichProduct,
  slugify,
} from './storeDb.ts';
import type { ProductRecord, SafeUser } from './types.ts';

interface AuthRequest extends Request {
  user?: SafeUser;
  authToken?: string;
}

// Validate image URLs: allow relative /src/assets/*, https://, http://, or safe base64 images (no SVG/HTML/javascript)
function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/src/assets/')) return true;
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    // Cap raw base64 payload ~2.5MB (~1.8MB binary)
    return trimmed.length <= 2_600_000;
  }
  return false;
}

const safeImageSchema = z
  .string()
  .trim()
  .max(2_650_000, 'Image payload is too large (max ~1.8 MB).')
  .refine(isSafeImageUrl, 'Invalid image URL or format. Allowed: HTTPS URL, JPEG, PNG, or WebP.');

function optionalAuth(req: AuthRequest, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) {
      const user = getUserByToken(token);
      if (user) {
        req.user = user;
        req.authToken = token;
      }
    }
  }
  next();
}

function handleErr(res: Response, err: unknown, fallback = 'Request failed') {
  if (err instanceof z.ZodError) {
    res.status(400).json({ error: err.issues[0]?.message || 'Validation error' });
    return;
  }
  const msg = err instanceof Error ? err.message : fallback;
  res.status(500).json({ error: msg });
}

function getCoupon(code: string) {
  const clean = code.trim().toUpperCase();
  if (!clean) return null;
  const row = db
    .prepare('SELECT * FROM coupons WHERE code = ? AND active = 1')
    .get(clean) as
    | {
        code: string;
        discount_percent: number;
        min_order_inr: number;
        max_discount_inr: number;
        description: string;
      }
    | undefined;
  return row || null;
}

function computeCartPayload(userId: number, couponCode = '') {
  const rows = db
    .prepare(
      `SELECT c.product_id, c.quantity, p.*
       FROM cart_items c
       JOIN products p ON p.id = c.product_id
       WHERE c.user_id = ?
       ORDER BY c.updated_at DESC`
    )
    .all(userId) as Array<Record<string, unknown>>;

  const items = rows.map((r) => {
    const product = mapRichProduct(r);
    const qty = Number(r.quantity);
    const unitPriceInr = product.priceInr || Math.round(product.price * 84);
    return {
      productId: product.id,
      quantity: qty,
      product,
      unitPriceInr,
      lineTotalInr: unitPriceInr * qty,
    };
  });

  const subtotalInr = items.reduce((s, it) => s + it.lineTotalInr, 0);
  let discountInr = 0;
  let appliedCoupon: { code: string; discountPercent: number; description: string } | null = null;
  let couponMessage = '';

  if (couponCode.trim()) {
    const coupon = getCoupon(couponCode);
    if (!coupon) {
      couponMessage = 'Coupon code is invalid or expired.';
    } else if (subtotalInr < coupon.min_order_inr) {
      couponMessage = `Minimum order ₹${coupon.min_order_inr.toLocaleString('en-IN')} required for ${coupon.code}.`;
    } else {
      discountInr = Math.min(
        coupon.max_discount_inr,
        Math.round((subtotalInr * coupon.discount_percent) / 100)
      );
      appliedCoupon = {
        code: coupon.code,
        discountPercent: coupon.discount_percent,
        description: coupon.description,
      };
    }
  }

  const deliveryInr = items.length === 0 ? 0 : subtotalInr - discountInr >= 999 ? 0 : 79;
  const totalInr = Math.max(0, subtotalInr - discountInr + deliveryInr);
  const itemCount = items.reduce((s, it) => s + it.quantity, 0);

  return {
    items,
    itemCount,
    subtotalInr,
    discountInr,
    deliveryInr,
    totalInr,
    freeDeliveryThreshold: 999,
    appliedCoupon,
    couponMessage,
  };
}

function getOrderWithItems(orderRow: Record<string, unknown>) {
  const items = db
    .prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC')
    .all(Number(orderRow.id)) as Array<Record<string, unknown>>;
  return {
    id: Number(orderRow.id),
    orderCode: String(orderRow.order_code),
    userId: orderRow.user_id ? Number(orderRow.user_id) : null,
    customerId: String(orderRow.customer_id),
    subtotalInr: Number(orderRow.subtotal_inr),
    discountInr: Number(orderRow.discount_inr),
    couponCode: String(orderRow.coupon_code || ''),
    deliveryInr: Number(orderRow.delivery_inr),
    totalInr: Number(orderRow.total_inr),
    paymentMethod: String(orderRow.payment_method),
    paymentStatus: String(orderRow.payment_status),
    status: String(orderRow.status) as 'Pending' | 'Confirmed' | 'Shipped' | 'Delivered' | 'Cancelled',
    shippingName: String(orderRow.shipping_name),
    shippingPhone: String(orderRow.shipping_phone),
    shippingAddress: String(orderRow.shipping_address),
    shippingCity: String(orderRow.shipping_city),
    shippingState: String(orderRow.shipping_state),
    shippingPostal: String(orderRow.shipping_postal),
    isDemo: Number(orderRow.is_demo) === 1,
    createdAt: String(orderRow.created_at),
    updatedAt: String(orderRow.updated_at),
    items: items.map((it) => ({
      id: Number(it.id),
      productId: Number(it.product_id),
      productName: String(it.product_name),
      sku: String(it.sku),
      imageUrl: String(it.image_url || IMG_ELECTRONICS),
      quantity: Number(it.quantity),
      unitPriceInr: Number(it.unit_price_inr),
      lineTotalInr: Number(it.line_total_inr),
    })),
  };
}

function getRecommendationsPayload(user: SafeUser | undefined, seedProductId?: number) {
  const all = getAllRichProducts();
  const preferredCats = new Map<string, number>();
  const viewedIds = new Set<number>();
  const orderedIds = new Set<number>();

  if (user) {
    const acts = db
      .prepare(
        'SELECT event_type, product_id, category FROM customer_activities WHERE user_id = ? ORDER BY id DESC LIMIT 120'
      )
      .all(user.id) as Array<{ event_type: string; product_id: number | null; category: string }>;
    acts.forEach((a) => {
      const w =
        a.event_type === 'purchase'
          ? 5
          : a.event_type === 'cart_add'
          ? 3
          : a.event_type === 'wishlist_add'
          ? 2.5
          : 1;
      if (a.category) preferredCats.set(a.category, (preferredCats.get(a.category) || 0) + w);
      if (a.product_id && a.event_type === 'view') viewedIds.add(a.product_id);
      if (a.product_id && a.event_type === 'purchase') orderedIds.add(a.product_id);
    });
  }

  let seedProd: ProductRecord | null = null;
  if (seedProductId) {
    seedProd = getStoreProductById(seedProductId);
    if (seedProd) {
      preferredCats.set(seedProd.category, (preferredCats.get(seedProd.category) || 0) + 6);
    }
  }

  const scored = all
    .filter((p) => !seedProd || p.id !== seedProd.id)
    .map((p) => {
      const catScore = preferredCats.get(p.category) || 0;
      const popScore = Math.log1p(p.soldCount || 0) * 1.4 + (p.rating || 4) * 1.8;
      const discScore = (p.discountPercent || 0) * 0.08;
      const freshBonus = orderedIds.has(p.id) ? -2 : 0;
      return {
        product: p,
        score: catScore * 2.2 + popScore + discScore + freshBonus,
        reason:
          catScore > 0
            ? `Matches your interest in ${p.category}`
            : p.isBestseller
            ? 'Best-seller among similar shoppers'
            : 'Top-rated pick for you',
      };
    })
    .sort((a, b) => b.score - a.score);

  const recommendedForYou = scored.slice(0, 12).map((s) => ({ ...s.product, matchReason: s.reason }));
  const recentlyViewed = [...viewedIds]
    .slice(0, 8)
    .map((id) => all.find((p) => p.id === id))
    .filter((p): p is ProductRecord => Boolean(p));

  const similarProducts = seedProd
    ? all
        .filter((p) => p.id !== seedProd!.id && p.category === seedProd!.category)
        .slice(0, 8)
    : all.filter((p) => p.isTrending).slice(0, 8);

  // Frequently bought together: co-occurring categories / complementary products
  const fbtPool = seedProd
    ? all.filter((p) => p.id !== seedProd!.id && p.category !== seedProd!.category && p.stock > 0)
    : all.filter((p) => p.isBestseller && p.stock > 0);
  const frequentlyBoughtTogether = fbtPool
    .sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0))
    .slice(0, 4);

  const topInterestCats = [...preferredCats.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([cat]) => cat);

  return {
    recommendedForYou,
    recentlyViewed: recentlyViewed.length > 0 ? recentlyViewed : all.filter((p) => p.isNewArrival).slice(0, 6),
    similarProducts,
    frequentlyBoughtTogether,
    topInterestCategories: topInterestCats,
  };
}

function getStoreCategories() {
  const rows = db
    .prepare(
      `SELECT c.id, c.name, c.slug, c.description, c.image_url, c.display_order,
              COUNT(p.id) as product_count
       FROM categories c
       LEFT JOIN products p ON p.category = c.name
       GROUP BY c.id
       ORDER BY c.display_order ASC, c.name ASC`
    )
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    slug: String(r.slug),
    description: String(r.description || ''),
    imageUrl: String(r.image_url || IMG_ELECTRONICS),
    productCount: Number(r.product_count || 0),
  }));
}

export function createStoreRouter(
  requireAuth: (req: AuthRequest, res: Response, next: NextFunction) => void,
  requireAdmin: (req: AuthRequest, res: Response, next: NextFunction) => void
) {
  const router = Router();

  // ============================================================
  // CUSTOMER AUTH & PROFILE (Strictly role = 'customer')
  // ============================================================

  router.post('/shop/auth/register', (req, res) => {
    try {
      const schema = z.object({
        name: z.string().trim().min(2, 'Full name is required').max(80),
        email: z.string().trim().email('Valid email is required').max(120),
        phone: z.string().trim().min(7, 'Valid phone number is required').max(20).optional().or(z.literal('')),
        password: z.string().min(6, 'Password must be at least 6 characters').max(128),
      });
      const parsed = schema.parse(req.body);
      const email = parsed.email.toLowerCase();

      const dup = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
      if (dup) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const now = new Date().toISOString();
      const today = now.slice(0, 10);
      const linkedCustomerId = `SHOP-${Math.floor(10000 + Math.random() * 89999)}`;
      const passHash = hashPassword(parsed.password);

      db.exec('BEGIN TRANSACTION;');
      let userId = 0;
      try {
        const resUser = db
          .prepare(
            `INSERT INTO users (name, email, password_hash, role, auth_provider, avatar_url, phone, linked_customer_id, created_at)
             VALUES (?, ?, ?, 'customer', 'local', '', ?, ?, ?)`
          )
          .run(parsed.name, email, passHash, parsed.phone || '', linkedCustomerId, now);
        userId = Number(resUser.lastInsertRowid);

        db.prepare(
          `INSERT INTO customers (
            customer_id, name, email, age, gender, city,
            purchase_frequency, total_spending, last_purchase_date,
            first_purchase_date, product_category, created_at
          ) VALUES (?, ?, ?, 28, 'Unspecified', 'Bengaluru', 1, 0, ?, ?, 'Electronics', ?)`
        ).run(linkedCustomerId, parsed.name, email, today, today, today);

        db.exec('COMMIT;');
      } catch (err) {
        db.exec('ROLLBACK;');
        throw err;
      }

      const token = createSession(userId);
      res.status(201).json({
        token,
        user: {
          id: userId,
          name: parsed.name,
          email,
          role: 'customer',
          authProvider: 'local',
          avatarUrl: '',
          phone: parsed.phone || '',
          linkedCustomerId,
          createdAt: now,
        },
      });
    } catch (err) {
      handleErr(res, err, 'Customer registration failed');
    }
  });

  router.post('/shop/auth/login', (req, res) => {
    try {
      const parsed = z
        .object({
          email: z.string().trim().email('Valid email is required'),
          password: z.string().min(1, 'Password is required'),
        })
        .parse(req.body);
      const email = parsed.email.toLowerCase();
      const row = db
        .prepare(
          'SELECT id, name, email, password_hash, role, auth_provider, avatar_url, phone, linked_customer_id, created_at FROM users WHERE email = ?'
        )
        .get(email) as
        | {
            id: number;
            name: string;
            email: string;
            password_hash: string;
            role: 'admin' | 'analyst' | 'customer';
            auth_provider: 'local' | 'google';
            avatar_url: string;
            phone: string;
            linked_customer_id: string;
            created_at: string;
          }
        | undefined;

      if (!row || !verifyPassword(parsed.password, row.password_hash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const token = createSession(row.id);
      res.json({
        token,
        user: {
          id: row.id,
          name: row.name,
          email: row.email,
          role: row.role,
          authProvider: row.auth_provider || 'local',
          avatarUrl: row.avatar_url || '',
          phone: row.phone || '',
          linkedCustomerId: row.linked_customer_id || '',
          createdAt: row.created_at,
        },
      });
    } catch (err) {
      handleErr(res, err, 'Sign in failed');
    }
  });

  router.post('/shop/auth/demo', (_req, res) => {
    try {
      const row = db
        .prepare(
          'SELECT id, name, email, role, auth_provider, avatar_url, phone, linked_customer_id, created_at FROM users WHERE email = ?'
        )
        .get('shopper@retailiq.in') as Record<string, unknown> | undefined;
      if (!row) {
        res.status(404).json({ error: 'Demo shopper account is not available.' });
        return;
      }
      const token = createSession(Number(row.id));
      res.json({
        token,
        user: {
          id: Number(row.id),
          name: String(row.name),
          email: String(row.email),
          role: String(row.role),
          authProvider: String(row.auth_provider || 'local'),
          avatarUrl: String(row.avatar_url || ''),
          phone: String(row.phone || ''),
          linkedCustomerId: String(row.linked_customer_id || ''),
          createdAt: String(row.created_at),
        },
      });
    } catch (err) {
      handleErr(res, err, 'Demo shopper sign in failed');
    }
  });

  router.post('/shop/auth/google', async (req, res) => {
    try {
      const { accessToken } = z
        .object({ accessToken: z.string().min(10, 'Google access token is required') })
        .parse(req.body);

      const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!profileRes.ok) {
        res.status(401).json({ error: 'Could not verify your Google account. Please try again.' });
        return;
      }
      const profile = (await profileRes.json()) as {
        email?: string;
        name?: string;
        picture?: string;
      };
      if (!profile.email) {
        res.status(401).json({ error: 'Google account did not return an email address.' });
        return;
      }

      const email = profile.email.toLowerCase();
      const displayName = (profile.name || email.split('@')[0]).slice(0, 80);
      const avatarUrl =
        profile.picture && profile.picture.startsWith('https://') ? profile.picture : '';

      const existing = db
        .prepare(
          'SELECT id, name, email, role, auth_provider, avatar_url, phone, linked_customer_id, created_at FROM users WHERE email = ?'
        )
        .get(email) as
        | {
            id: number;
            name: string;
            email: string;
            role: 'admin' | 'analyst' | 'customer';
            auth_provider: 'local' | 'google';
            avatar_url: string;
            phone: string;
            linked_customer_id: string;
            created_at: string;
          }
        | undefined;

      let userObj: {
        id: number;
        name: string;
        email: string;
        role: 'admin' | 'analyst' | 'customer';
        authProvider: 'local' | 'google';
        avatarUrl: string;
        phone: string;
        linkedCustomerId: string;
        createdAt: string;
      };

      if (existing) {
        db.prepare('UPDATE users SET name = ?, avatar_url = ? WHERE id = ?').run(
          displayName,
          avatarUrl || existing.avatar_url || '',
          existing.id
        );
        userObj = {
          id: existing.id,
          name: displayName,
          email: existing.email,
          role: existing.role,
          authProvider: existing.auth_provider || 'google',
          avatarUrl: avatarUrl || existing.avatar_url || '',
          phone: existing.phone || '',
          linkedCustomerId: existing.linked_customer_id || '',
          createdAt: existing.created_at,
        };
      } else {
        const now = new Date().toISOString();
        const today = now.slice(0, 10);
        const linkedCustomerId = `SHOP-${Math.floor(10000 + Math.random() * 89999)}`;
        const unusablePass = hashPassword(crypto.randomBytes(32).toString('hex'));

        let userId = 0;
        db.exec('BEGIN TRANSACTION;');
        try {
          const inserted = db
            .prepare(
              `INSERT INTO users (name, email, password_hash, role, auth_provider, avatar_url, phone, linked_customer_id, created_at)
               VALUES (?, ?, ?, 'customer', 'google', ?, '', ?, ?)`
            )
            .run(displayName, email, unusablePass, avatarUrl, linkedCustomerId, now);
          userId = Number(inserted.lastInsertRowid);

          db.prepare(
            `INSERT INTO customers (
              customer_id, name, email, age, gender, city,
              purchase_frequency, total_spending, last_purchase_date,
              first_purchase_date, product_category, created_at
            ) VALUES (?, ?, ?, 28, 'Unspecified', 'Bengaluru', 1, 0, ?, ?, 'Electronics', ?)`
          ).run(linkedCustomerId, displayName, email, today, today, today);

          db.exec('COMMIT;');
        } catch (err) {
          db.exec('ROLLBACK;');
          throw err;
        }

        userObj = {
          id: userId,
          name: displayName,
          email,
          role: 'customer',
          authProvider: 'google',
          avatarUrl,
          phone: '',
          linkedCustomerId,
          createdAt: now,
        };
      }

      const token = createSession(userObj.id);
      res.json({ token, user: userObj });
    } catch (err) {
      handleErr(res, err, 'Google sign-in failed');
    }
  });

  router.post('/shop/auth/clerk', (req, res) => {
    try {
      const parsed = z
        .object({
          email: z.string().email(),
          name: z.string().optional(),
          avatarUrl: z.string().optional(),
        })
        .parse(req.body);

      const email = parsed.email.toLowerCase();
      const displayName = (parsed.name || email.split('@')[0]).slice(0, 80);
      const avatarUrl =
        parsed.avatarUrl && parsed.avatarUrl.startsWith('https://') ? parsed.avatarUrl : '';

      const existing = db
        .prepare(
          'SELECT id, name, email, role, auth_provider, avatar_url, phone, linked_customer_id, created_at FROM users WHERE email = ?'
        )
        .get(email) as
        | {
            id: number;
            name: string;
            email: string;
            role: 'admin' | 'analyst' | 'customer';
            auth_provider: 'local' | 'google';
            avatar_url: string;
            phone: string;
            linked_customer_id: string;
            created_at: string;
          }
        | undefined;

      let userObj: {
        id: number;
        name: string;
        email: string;
        role: 'admin' | 'analyst' | 'customer';
        authProvider: 'local' | 'google';
        avatarUrl: string;
        phone: string;
        linkedCustomerId: string;
        createdAt: string;
      };

      if (existing) {
        db.prepare('UPDATE users SET name = ?, avatar_url = ? WHERE id = ?').run(
          displayName,
          avatarUrl || existing.avatar_url || '',
          existing.id
        );
        userObj = {
          id: existing.id,
          name: displayName,
          email: existing.email,
          role: existing.role,
          authProvider: existing.auth_provider || 'google',
          avatarUrl: avatarUrl || existing.avatar_url || '',
          phone: existing.phone || '',
          linkedCustomerId: existing.linked_customer_id || '',
          createdAt: existing.created_at,
        };
      } else {
        const now = new Date().toISOString();
        const today = now.slice(0, 10);
        const linkedCustomerId = `SHOP-${Math.floor(10000 + Math.random() * 89999)}`;
        const unusablePass = hashPassword(crypto.randomBytes(32).toString('hex'));

        let userId = 0;
        db.exec('BEGIN TRANSACTION;');
        try {
          const inserted = db
            .prepare(
              `INSERT INTO users (name, email, password_hash, role, auth_provider, avatar_url, phone, linked_customer_id, created_at)
               VALUES (?, ?, ?, 'customer', 'google', ?, '', ?, ?)`
            )
            .run(displayName, email, unusablePass, avatarUrl, linkedCustomerId, now);
          userId = Number(inserted.lastInsertRowid);

          db.prepare(
            `INSERT INTO customers (
              customer_id, name, email, age, gender, city,
              purchase_frequency, total_spending, last_purchase_date,
              first_purchase_date, product_category, created_at
            ) VALUES (?, ?, ?, 28, 'Unspecified', 'Bengaluru', 1, 0, ?, ?, 'Electronics', ?)`
          ).run(linkedCustomerId, displayName, email, today, today, today);

          db.exec('COMMIT;');
        } catch (err) {
          db.exec('ROLLBACK;');
          throw err;
        }

        userObj = {
          id: userId,
          name: displayName,
          email,
          role: 'customer',
          authProvider: 'google',
          avatarUrl,
          phone: '',
          linkedCustomerId,
          createdAt: now,
        };
      }

      const token = createSession(userObj.id);
      res.json({ token, user: userObj });
    } catch (err) {
      handleErr(res, err, 'Clerk sign-in failed');
    }
  });

  router.post('/shop/auth/logout', requireAuth, (req: AuthRequest, res) => {
    if (req.authToken) deleteSession(req.authToken);
    res.json({ ok: true });
  });

  router.get('/shop/auth/me', requireAuth, (req: AuthRequest, res) => {
    res.json({ user: req.user });
  });

  router.put('/shop/profile', requireAuth, (req: AuthRequest, res) => {
    try {
      const parsed = z
        .object({
          name: z.string().trim().min(2).max(80),
          phone: z.string().trim().max(20).optional().default(''),
        })
        .parse(req.body);
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }
      db.prepare('UPDATE users SET name = ?, phone = ? WHERE id = ?').run(
        parsed.name,
        parsed.phone,
        req.user.id
      );
      if (req.user.linkedCustomerId) {
        db.prepare('UPDATE customers SET name = ? WHERE customer_id = ?').run(
          parsed.name,
          req.user.linkedCustomerId
        );
      }
      res.json({ user: { ...req.user, name: parsed.name, phone: parsed.phone } });
    } catch (err) {
      handleErr(res, err, 'Failed to update profile');
    }
  });

  // Addresses CRUD
  router.get('/shop/addresses', requireAuth, (req: AuthRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM customer_addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC')
      .all(req.user!.id) as Array<Record<string, unknown>>;
    res.json({
      addresses: rows.map((r) => ({
        id: Number(r.id),
        label: String(r.label),
        recipientName: String(r.recipient_name),
        phone: String(r.phone),
        street: String(r.street),
        city: String(r.city),
        state: String(r.state),
        postalCode: String(r.postal_code),
        isDefault: Number(r.is_default) === 1,
      })),
    });
  });

  router.post('/shop/addresses', requireAuth, (req: AuthRequest, res) => {
    try {
      const parsed = z
        .object({
          label: z.string().trim().min(1).max(30).default('Home'),
          recipientName: z.string().trim().min(2).max(80),
          phone: z.string().trim().min(7).max(20),
          street: z.string().trim().min(5).max(200),
          city: z.string().trim().min(2).max(60),
          state: z.string().trim().min(2).max(60),
          postalCode: z.string().trim().min(4).max(12),
          isDefault: z.boolean().optional().default(false),
        })
        .parse(req.body);
      if (parsed.isDefault) {
        db.prepare('UPDATE customer_addresses SET is_default = 0 WHERE user_id = ?').run(req.user!.id);
      }
      const resIns = db
        .prepare(
          `INSERT INTO customer_addresses (user_id, label, recipient_name, phone, street, city, state, postal_code, is_default, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          req.user!.id,
          parsed.label,
          parsed.recipientName,
          parsed.phone,
          parsed.street,
          parsed.city,
          parsed.state,
          parsed.postalCode,
          parsed.isDefault ? 1 : 0,
          new Date().toISOString()
        );
      res.status(201).json({ id: Number(resIns.lastInsertRowid) });
    } catch (err) {
      handleErr(res, err, 'Failed to save address');
    }
  });

  router.delete('/shop/addresses/:id', requireAuth, (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid address ID.' });
      return;
    }
    db.prepare('DELETE FROM customer_addresses WHERE id = ? AND user_id = ?').run(id, req.user!.id);
    res.json({ ok: true });
  });

  // ============================================================
  // STOREFRONT HOME, CATALOG, DETAILS & REVIEWS
  // ============================================================

  router.get('/shop/categories', (_req, res) => {
    res.json({ categories: getStoreCategories() });
  });

  router.get('/shop/coupons', (_req, res) => {
    const rows = db
      .prepare('SELECT code, discount_percent, min_order_inr, max_discount_inr, description FROM coupons WHERE active = 1')
      .all() as Array<Record<string, unknown>>;
    res.json({
      coupons: rows.map((r) => ({
        code: String(r.code),
        discountPercent: Number(r.discount_percent),
        minOrderInr: Number(r.min_order_inr),
        maxDiscountInr: Number(r.max_discount_inr),
        description: String(r.description),
      })),
    });
  });

  router.get('/shop/home', optionalAuth, (req: AuthRequest, res) => {
    try {
      const all = getAllRichProducts();
      const categories = getStoreCategories();
      const recs = getRecommendationsPayload(req.user);

      const flagshipBrands = new Set(['Apple', 'Samsung', 'OnePlus', 'Sony', 'HP', 'Dell', 'Lenovo', 'ASUS']);
      const applianceBrands = new Set(['Sony', 'Samsung', 'LG', 'Canon', 'Philips', 'Dyson', 'Havells', 'Prestige', 'Wipro', 'Xiaomi']);
      const fashionBrands = new Set(["Levi's", 'Nike', 'Adidas', 'Puma', 'Zara', 'H&M', 'Biba', 'Allen Solly', 'Titan', 'Casio', 'American Tourister', 'Wildcraft']);

      const brandCounts = new Map<string, number>();
      for (const p of all) {
        if (p.brand) brandCounts.set(p.brand, (brandCounts.get(p.brand) || 0) + 1);
      }
      const priorityBrands = ['Apple', 'Samsung', 'Sony', 'OnePlus', 'HP', 'Dell', 'Lenovo', 'Nike', 'Adidas', "Levi's", 'Titan', 'Casio', 'Philips', 'Dyson', 'JBL', 'boAt', 'Minimalist', 'American Tourister'];
      const topBrands = priorityBrands
        .filter((b) => brandCounts.has(b))
        .map((b) => ({ name: b, count: brandCounts.get(b) || 0 }));

      res.json({
        categories,
        totalProducts: all.length,
        featured: all.filter((p) => p.isFeatured).slice(0, 10),
        trending: all.filter((p) => p.isTrending).slice(0, 10),
        bestsellers: [...all].sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0)).slice(0, 10),
        newArrivals: all.filter((p) => p.isNewArrival).slice(0, 10),
        topDeals: [...all]
          .filter((p) => (p.discountPercent || 0) >= 20)
          .sort((a, b) => (b.discountPercent || 0) - (a.discountPercent || 0))
          .slice(0, 10),
        appleAndFlagships: all
          .filter((p) => flagshipBrands.has(p.brand || ''))
          .slice(0, 10),
        tvsAndAppliances: all
          .filter(
            (p) =>
              applianceBrands.has(p.brand || '') &&
              /\b(tv|air fryer|purifier|camera|espresso|vacuum|projector)\b/i.test(p.name)
          )
          .slice(0, 10),
        fashionAndFootwear: all
          .filter(
            (p) =>
              fashionBrands.has(p.brand || '') &&
              ["Men's Clothing", "Women's Clothing", 'Fashion', 'Footwear', 'Watches and Accessories'].includes(p.category)
          )
          .slice(0, 10),
        topBrands,
        recommendations: recs.recommendedForYou.slice(0, 10),
      });
    } catch (err) {
      handleErr(res, err, 'Failed to load storefront home');
    }
  });

  // Live OpenStreetMap Nominatim lookup for real hospitals, clinics & medical stores
  router.get('/shop/pharmacy/nearby', async (req, res) => {
    try {
      const city = String(req.query.city || '').trim();
      const type = String(req.query.type || 'all').trim().toLowerCase();
      if (!city || city.length < 2) {
        res.status(400).json({ error: 'Please enter a city, area, or pincode.' });
        return;
      }
      const keyword =
        type === 'hospital'
          ? 'hospital'
          : type === 'clinic'
          ? 'clinic'
          : type === 'pharmacy'
          ? 'pharmacy'
          : 'hospital';
      const queryLooksLikeName = /hospital|clinic|medical|pharmacy|medplus|apollo|aiims|fortis|max|medanta|chemist/i.test(city);
      const primaryQuery = queryLooksLikeName ? city : `${keyword} in ${city}`;

      const fetchOsm = async (qStr: string) => {
        const url = `https://nominatim.openstreetmap.org/search?format=json&limit=12&addressdetails=1&q=${encodeURIComponent(qStr)}`;
        const osmRes = await fetch(url, {
          headers: { 'User-Agent': 'RetailIQStore/1.0 (https://localhost:3000)' },
        });
        if (!osmRes.ok) return [];
        return (await osmRes.json()) as Array<{
          place_id: number;
          display_name: string;
          name?: string;
          type?: string;
          class?: string;
          lat: string;
          lon: string;
        }>;
      };

      let raw = await fetchOsm(primaryQuery);
      if (raw.length === 0 && primaryQuery !== city) {
        raw = await fetchOsm(city);
      }
      const places = raw.map((item) => {
        const displayName = item.display_name || '';
        const name = item.name || displayName.split(',')[0] || 'Medical Facility';
        const kind = item.type || item.class || 'medical';
        return {
          id: item.place_id,
          name,
          address: displayName,
          type: kind,
          lat: item.lat,
          lon: item.lon,
          mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
            `${item.lat},${item.lon}`
          )}`,
        };
      });
      res.json({ places });
    } catch (err) {
      handleErr(res, err, 'Could not search nearby medical facilities');
    }
  });

  // Live OpenFDA real drug information lookup (composition, uses, dosage, warnings)
  router.get('/shop/pharmacy/drug-info', async (req, res) => {
    try {
      const q = String(req.query.q || '').trim();
      if (!q || q.length < 2) {
        res.status(400).json({ error: 'Please enter a medicine or salt name.' });
        return;
      }
      const cleanTerm = q.replace(/[^a-zA-Z0-9\s-]/g, ' ').trim().split(/\s+/).slice(0, 2).join('+');
      const url = `https://api.fda.gov/drug/label.json?search=(openfda.brand_name:${cleanTerm}+OR+openfda.generic_name:${cleanTerm}+OR+active_ingredient:${cleanTerm})&limit=3`;
      const fdaRes = await fetch(url);
      if (!fdaRes.ok) {
        res.json({ results: [] });
        return;
      }
      const data = (await fdaRes.json()) as { results?: Array<Record<string, unknown>> };
      const results = (data.results || []).map((item) => {
        const openfda = (item.openfda as Record<string, string[]>) || {};
        const pickText = (key: string) => {
          const arr = item[key] as string[] | undefined;
          return arr && arr[0] ? arr[0].slice(0, 500) : '';
        };
        return {
          brandName: openfda.brand_name?.[0] || q,
          genericName: openfda.generic_name?.[0] || pickText('active_ingredient') || 'Not specified',
          manufacturer: openfda.manufacturer_name?.[0] || 'Verified Pharmaceutical Manufacturer',
          uses: pickText('indications_and_usage') || pickText('purpose') || 'Consult your physician for exact clinical indications.',
          dosage: pickText('dosage_and_administration') || 'Take as directed by your physician.',
          warnings: pickText('warnings') || pickText('warnings_and_cautions') || 'Keep out of reach of children. Do not exceed recommended dose.',
        };
      });
      res.json({ results });
    } catch (err) {
      handleErr(res, err, 'Could not fetch live drug details');
    }
  });

  router.get('/shop/products', (req, res) => {
    try {
      const search = String(req.query.search || '').trim().toLowerCase();
      const category = String(req.query.category || '').trim();
      const brand = String(req.query.brand || '').trim();
      const minPrice = Number(req.query.minPrice || 0);
      const maxPrice = Number(req.query.maxPrice || 0);
      const minRating = Number(req.query.minRating || 0);
      const minDiscount = Number(req.query.minDiscount || 0);
      const inStock = req.query.inStock === 'true';
      const dealOnly = req.query.deal === 'true';
      const sort = String(req.query.sort || 'popular');
      const page = Math.max(1, Number(req.query.page || 1));
      const limit = Math.min(250, Math.max(1, Number(req.query.limit || 24)));

      let list = getAllRichProducts();
      const availableBrands = [...new Set(list.map((p) => p.brand || 'RetailIQ'))].sort();

      if (search) {
        list = list.filter(
          (p) =>
            p.name.toLowerCase().includes(search) ||
            p.category.toLowerCase().includes(search) ||
            (p.brand || '').toLowerCase().includes(search) ||
            p.description.toLowerCase().includes(search) ||
            p.sku.toLowerCase().includes(search) ||
            JSON.stringify(p.specs || '').toLowerCase().includes(search)
        );
      }
      if (category && category !== 'All') {
        list = list.filter((p) => p.category === category);
      }
      if (brand && brand !== 'All') {
        list = list.filter((p) => (p.brand || 'RetailIQ') === brand);
      }
      if (minPrice > 0) {
        list = list.filter((p) => (p.priceInr || 0) >= minPrice);
      }
      if (maxPrice > 0) {
        list = list.filter((p) => (p.priceInr || 0) <= maxPrice);
      }
      if (minRating > 0) {
        list = list.filter((p) => p.rating >= minRating);
      }
      if (minDiscount > 0) {
        list = list.filter((p) => (p.discountPercent || 0) >= minDiscount);
      }
      if (inStock) {
        list = list.filter((p) => p.stock > 0);
      }
      if (dealOnly) {
        list = list.filter((p) => (p.discountPercent || 0) >= 20);
      }

      if (sort === 'price_asc') list.sort((a, b) => (a.priceInr || 0) - (b.priceInr || 0));
      else if (sort === 'price_desc') list.sort((a, b) => (b.priceInr || 0) - (a.priceInr || 0));
      else if (sort === 'rating') list.sort((a, b) => b.rating - a.rating);
      else if (sort === 'latest') list.sort((a, b) => b.id - a.id);
      else list.sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0));

      const total = list.length;
      const totalPages = Math.max(1, Math.ceil(total / limit));
      const safePage = Math.min(page, totalPages);
      const products = list.slice((safePage - 1) * limit, safePage * limit);

      res.json({ products, total, page: safePage, limit, totalPages, brands: availableBrands });
    } catch (err) {
      handleErr(res, err, 'Failed to filter products');
    }
  });

  router.get('/shop/products/:id', optionalAuth, (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid product ID.' });
        return;
      }
      const product = getStoreProductById(id);
      if (!product) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }

      // Increment view counter & log activity
      db.prepare('UPDATE products SET views_count = COALESCE(views_count, 0) + 1 WHERE id = ?').run(id);
      db.prepare(
        `INSERT INTO customer_activities (user_id, customer_id, session_key, event_type, product_id, category, search_query, amount_inr, created_at)
         VALUES (?, ?, 'web', 'view', ?, ?, '', ?, ?)`
      ).run(
        req.user?.id || null,
        req.user?.linkedCustomerId || '',
        id,
        product.category,
        product.priceInr || 0,
        new Date().toISOString()
      );

      const reviews = db
        .prepare('SELECT * FROM product_reviews WHERE product_id = ? ORDER BY id DESC LIMIT 40')
        .all(id) as Array<Record<string, unknown>>;

      const recs = getRecommendationsPayload(req.user, id);

      res.json({
        product: { ...product, viewsCount: (product.viewsCount || 0) + 1 },
        reviews: reviews.map((r) => ({
          id: Number(r.id),
          productId: Number(r.product_id),
          reviewerName: String(r.reviewer_name),
          rating: Number(r.rating),
          title: String(r.title || ''),
          comment: String(r.comment),
          isDemo: Number(r.is_demo) === 1,
          createdAt: String(r.created_at),
        })),
        relatedProducts: recs.similarProducts,
        frequentlyBoughtTogether: recs.frequentlyBoughtTogether,
      });
    } catch (err) {
      handleErr(res, err, 'Failed to load product details');
    }
  });

  router.post('/shop/products/:id/reviews', requireAuth, (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const product = getStoreProductById(id);
      if (!product) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      const parsed = z
        .object({
          rating: z.coerce.number().int().min(1).max(5),
          title: z.string().trim().min(2).max(100),
          comment: z.string().trim().min(5).max(1000),
        })
        .parse(req.body);

      const now = new Date().toISOString();
      db.prepare(
        `INSERT INTO product_reviews (product_id, user_id, reviewer_name, rating, title, comment, is_demo, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, ?)`
      ).run(id, req.user!.id, req.user!.name, parsed.rating, parsed.title, parsed.comment, now);

      const stats = db
        .prepare('SELECT AVG(rating) as avg_r, COUNT(*) as cnt FROM product_reviews WHERE product_id = ?')
        .get(id) as { avg_r: number; cnt: number };
      const newRating = Math.round((stats.avg_r || product.rating) * 10) / 10;
      db.prepare('UPDATE products SET rating = ?, review_count = ? WHERE id = ?').run(
        newRating,
        stats.cnt,
        id
      );

      res.status(201).json({ ok: true, rating: newRating, reviewCount: stats.cnt });
    } catch (err) {
      handleErr(res, err, 'Failed to submit review');
    }
  });

  router.get('/shop/recommendations', optionalAuth, (req: AuthRequest, res) => {
    try {
      res.json(getRecommendationsPayload(req.user));
    } catch (err) {
      handleErr(res, err, 'Failed to load recommendations');
    }
  });

  router.post('/shop/activity', optionalAuth, (req: AuthRequest, res) => {
    try {
      const parsed = z
        .object({
          eventType: z.enum(['view', 'search', 'cart_add', 'cart_remove', 'wishlist_add', 'wishlist_remove']),
          productId: z.coerce.number().int().optional(),
          category: z.string().trim().max(80).optional().default(''),
          searchQuery: z.string().trim().max(120).optional().default(''),
        })
        .parse(req.body);
      db.prepare(
        `INSERT INTO customer_activities (user_id, customer_id, session_key, event_type, product_id, category, search_query, amount_inr, created_at)
         VALUES (?, ?, 'web', ?, ?, ?, ?, 0, ?)`
      ).run(
        req.user?.id || null,
        req.user?.linkedCustomerId || '',
        parsed.eventType,
        parsed.productId || null,
        parsed.category,
        parsed.searchQuery,
        new Date().toISOString()
      );
      res.json({ ok: true });
    } catch (err) {
      handleErr(res, err, 'Failed to log activity');
    }
  });

  // ============================================================
  // CART & WISHLIST (Persistent SQLite)
  // ============================================================

  router.get('/shop/cart', requireAuth, (req: AuthRequest, res) => {
    const coupon = String(req.query.coupon || '');
    res.json(computeCartPayload(req.user!.id, coupon));
  });

  router.post('/shop/cart', requireAuth, (req: AuthRequest, res) => {
    try {
      const parsed = z
        .object({
          productId: z.coerce.number().int().positive(),
          quantity: z.coerce.number().int().min(1).max(25).default(1),
        })
        .parse(req.body);
      const product = getStoreProductById(parsed.productId);
      if (!product) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      if (product.stock <= 0) {
        res.status(400).json({ error: 'This product is currently out of stock.' });
        return;
      }

      const existing = db
        .prepare('SELECT quantity FROM cart_items WHERE user_id = ? AND product_id = ?')
        .get(req.user!.id, parsed.productId) as { quantity: number } | undefined;
      const nextQty = Math.min(product.stock, (existing?.quantity || 0) + parsed.quantity);
      const now = new Date().toISOString();

      db.prepare(
        `INSERT INTO cart_items (user_id, product_id, quantity, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(user_id, product_id) DO UPDATE SET quantity = excluded.quantity, updated_at = excluded.updated_at`
      ).run(req.user!.id, parsed.productId, nextQty, now);

      db.prepare(
        `INSERT INTO customer_activities (user_id, customer_id, session_key, event_type, product_id, category, search_query, amount_inr, created_at)
         VALUES (?, ?, 'web', 'cart_add', ?, ?, '', ?, ?)`
      ).run(req.user!.id, req.user!.linkedCustomerId || '', product.id, product.category, product.priceInr || 0, now);

      res.json(computeCartPayload(req.user!.id));
    } catch (err) {
      handleErr(res, err, 'Failed to add item to cart');
    }
  });

  router.patch('/shop/cart/:productId', requireAuth, (req: AuthRequest, res) => {
    try {
      const productId = Number(req.params.productId);
      const { quantity } = z.object({ quantity: z.coerce.number().int().min(0).max(50) }).parse(req.body);
      if (quantity <= 0) {
        db.prepare('DELETE FROM cart_items WHERE user_id = ? AND product_id = ?').run(
          req.user!.id,
          productId
        );
      } else {
        const prod = getStoreProductById(productId);
        if (!prod) {
          res.status(404).json({ error: 'Product not found.' });
          return;
        }
        const safeQty = Math.min(quantity, Math.max(1, prod.stock));
        db.prepare('UPDATE cart_items SET quantity = ?, updated_at = ? WHERE user_id = ? AND product_id = ?').run(
          safeQty,
          new Date().toISOString(),
          req.user!.id,
          productId
        );
      }
      res.json(computeCartPayload(req.user!.id, String(req.query.coupon || '')));
    } catch (err) {
      handleErr(res, err, 'Failed to update cart quantity');
    }
  });

  router.delete('/shop/cart/:productId', requireAuth, (req: AuthRequest, res) => {
    const productId = Number(req.params.productId);
    db.prepare('DELETE FROM cart_items WHERE user_id = ? AND product_id = ?').run(
      req.user!.id,
      productId
    );
    res.json(computeCartPayload(req.user!.id, String(req.query.coupon || '')));
  });

  router.delete('/shop/cart', requireAuth, (req: AuthRequest, res) => {
    db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(req.user!.id);
    res.json(computeCartPayload(req.user!.id));
  });

  router.get('/shop/wishlist', requireAuth, (req: AuthRequest, res) => {
    const rows = db
      .prepare(
        `SELECT p.* FROM wishlists w
         JOIN products p ON p.id = w.product_id
         WHERE w.user_id = ?
         ORDER BY w.created_at DESC`
      )
      .all(req.user!.id) as Array<Record<string, unknown>>;
    res.json({ items: rows.map(mapRichProduct) });
  });

  router.post('/shop/wishlist', requireAuth, (req: AuthRequest, res) => {
    try {
      const { productId } = z.object({ productId: z.coerce.number().int().positive() }).parse(req.body);
      const product = getStoreProductById(productId);
      if (!product) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      const now = new Date().toISOString();
      db.prepare('INSERT OR IGNORE INTO wishlists (user_id, product_id, created_at) VALUES (?, ?, ?)').run(
        req.user!.id,
        productId,
        now
      );
      db.prepare(
        `INSERT INTO customer_activities (user_id, customer_id, session_key, event_type, product_id, category, search_query, amount_inr, created_at)
         VALUES (?, ?, 'web', 'wishlist_add', ?, ?, '', 0, ?)`
      ).run(req.user!.id, req.user!.linkedCustomerId || '', productId, product.category, now);
      res.status(201).json({ ok: true });
    } catch (err) {
      handleErr(res, err, 'Failed to add to wishlist');
    }
  });

  router.delete('/shop/wishlist/:productId', requireAuth, (req: AuthRequest, res) => {
    const productId = Number(req.params.productId);
    db.prepare('DELETE FROM wishlists WHERE user_id = ? AND product_id = ?').run(
      req.user!.id,
      productId
    );
    res.json({ ok: true });
  });

  // ============================================================
  // ATOMIC DEMO CHECKOUT & ORDERS (Syncs with ML Segmentation)
  // ============================================================

  router.post('/shop/orders', requireAuth, (req: AuthRequest, res) => {
    try {
      const parsed = z
        .object({
          shippingName: z.string().trim().min(2).max(80),
          shippingPhone: z.string().trim().min(7).max(20),
          shippingAddress: z.string().trim().min(5).max(240),
          shippingCity: z.string().trim().min(2).max(60),
          shippingState: z.string().trim().min(2).max(60),
          shippingPostal: z.string().trim().min(4).max(12),
          paymentMethod: z.enum(['UPI (Demo)', 'Card (Demo)', 'Cash on Delivery (Demo)']),
          couponCode: z.string().trim().max(30).optional().default(''),
        })
        .parse(req.body);

      // Recompute authoritative cart server-side
      const cart = computeCartPayload(req.user!.id, parsed.couponCode);
      if (cart.items.length === 0) {
        res.status(400).json({ error: 'Your shopping cart is empty.' });
        return;
      }

      // Check stock availability
      for (const item of cart.items) {
        if (item.product.stock < item.quantity) {
          res.status(400).json({
            error: `Insufficient stock for ${item.product.name} (${item.product.stock} left).`,
          });
          return;
        }
      }

      const now = new Date().toISOString();
      const today = now.slice(0, 10);
      const orderCode = `ORD-${Date.now().toString().slice(-6)}${Math.floor(10 + Math.random() * 89)}`;
      const linkedCustomerId =
        req.user!.linkedCustomerId || `SHOP-USR-${req.user!.id}`;
      const usdTotal = Math.round((cart.totalInr / 84) * 100) / 100;
      const topCat = cart.items[0]?.product.category || 'Electronics';

      let createdOrderId = 0;

      db.exec('BEGIN TRANSACTION;');
      try {
        // Ensure linked customer record exists for ML segmentation
        const custExists = db
          .prepare('SELECT customer_id FROM customers WHERE customer_id = ?')
          .get(linkedCustomerId);
        if (!custExists) {
          db.prepare(
            `INSERT INTO customers (
              customer_id, name, email, age, gender, city,
              purchase_frequency, total_spending, last_purchase_date,
              first_purchase_date, product_category, created_at
            ) VALUES (?, ?, ?, 28, 'Unspecified', ?, 1, ?, ?, ?, ?, ?)`
          ).run(
            linkedCustomerId,
            req.user!.name,
            req.user!.email,
            parsed.shippingCity,
            usdTotal,
            today,
            today,
            topCat,
            today
          );
        } else {
          db.prepare(
            `UPDATE customers SET
              purchase_frequency = purchase_frequency + 1,
              total_spending = ROUND(total_spending + ?, 2),
              last_purchase_date = ?,
              product_category = ?
             WHERE customer_id = ?`
          ).run(usdTotal, today, topCat, linkedCustomerId);
        }

        const resOrd = db
          .prepare(
            `INSERT INTO orders (
              order_code, user_id, customer_id, subtotal_inr, discount_inr, coupon_code,
              delivery_inr, total_inr, payment_method, payment_status, status,
              shipping_name, shipping_phone, shipping_address, shipping_city,
              shipping_state, shipping_postal, is_demo, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Simulated Paid', 'Confirmed', ?, ?, ?, ?, ?, ?, 1, ?, ?)`
          )
          .run(
            orderCode,
            req.user!.id,
            linkedCustomerId,
            cart.subtotalInr,
            cart.discountInr,
            cart.appliedCoupon?.code || '',
            cart.deliveryInr,
            cart.totalInr,
            parsed.paymentMethod,
            parsed.shippingName,
            parsed.shippingPhone,
            parsed.shippingAddress,
            parsed.shippingCity,
            parsed.shippingState,
            parsed.shippingPostal,
            now,
            now
          );
        createdOrderId = Number(resOrd.lastInsertRowid);

        const insItem = db.prepare(
          `INSERT INTO order_items (
            order_id, product_id, product_name, sku, image_url, quantity, unit_price_inr, line_total_inr
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        );
        const updStock = db.prepare(
          'UPDATE products SET stock = MAX(0, stock - ?), sold_count = COALESCE(sold_count, 0) + ? WHERE id = ?'
        );
        const insAct = db.prepare(
          `INSERT INTO customer_activities (user_id, customer_id, session_key, event_type, product_id, category, search_query, amount_inr, created_at)
           VALUES (?, ?, 'web', 'purchase', ?, ?, '', ?, ?)`
        );

        for (const item of cart.items) {
          insItem.run(
            createdOrderId,
            item.productId,
            item.product.name,
            item.product.sku,
            item.product.imageUrl || IMG_ELECTRONICS,
            item.quantity,
            item.unitPriceInr,
            item.lineTotalInr
          );
          updStock.run(item.quantity, item.quantity, item.productId);
          insAct.run(
            req.user!.id,
            linkedCustomerId,
            item.productId,
            item.product.category,
            item.lineTotalInr,
            now
          );
        }

        // Record transaction in ML analytics table
        db.prepare(
          'INSERT INTO transactions (customer_id, amount, product_category, channel, transaction_date) VALUES (?, ?, ?, ?, ?)'
        ).run(linkedCustomerId, usdTotal, topCat, 'Web Store', today);

        // Clear cart
        db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(req.user!.id);

        db.exec('COMMIT;');
      } catch (err) {
        db.exec('ROLLBACK;');
        throw err;
      }

      // Refresh ML clusters & churn predictions live
      runKMeansSegmentation(getSettings().defaultClusters, true);
      runChurnPrediction(true);

      addNotification(
        'customer_added',
        `New Store Order ${orderCode}`,
        `${req.user!.name} placed a demo order worth ₹${cart.totalInr.toLocaleString('en-IN')} (${cart.itemCount} items).`,
        'success'
      );

      const createdRow = db.prepare('SELECT * FROM orders WHERE id = ?').get(createdOrderId) as Record<
        string,
        unknown
      >;
      res.status(201).json({ order: getOrderWithItems(createdRow) });
    } catch (err) {
      handleErr(res, err, 'Order checkout failed');
    }
  });

  router.get('/shop/orders', requireAuth, (req: AuthRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC')
      .all(req.user!.id) as Array<Record<string, unknown>>;
    res.json({ orders: rows.map(getOrderWithItems) });
  });

  router.get('/shop/orders/:orderCode', requireAuth, (req: AuthRequest, res) => {
    const row = db
      .prepare('SELECT * FROM orders WHERE order_code = ? AND user_id = ?')
      .get(String(req.params.orderCode), req.user!.id) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    res.json({ order: getOrderWithItems(row) });
  });

  // ============================================================
  // ADMIN: PRODUCT MANAGEMENT (ADD / EDIT / REMOVE / UPLOAD / CSV)
  // ============================================================

  const adminProductSchema = z.object({
    sku: z.string().trim().min(2).max(40).optional(),
    name: z.string().trim().min(2, 'Product name is required').max(140),
    category: z.string().trim().min(2, 'Category is required').max(80),
    brand: z.string().trim().min(1).max(60).default('RetailIQ'),
    mrpInr: z.coerce.number().min(10, 'MRP must be at least ₹10').max(10000000),
    discountPercent: z.coerce.number().min(0).max(90).default(0),
    marginPercent: z.coerce.number().min(1).max(95).default(38),
    rating: z.coerce.number().min(1).max(5).default(4.5),
    stock: z.coerce.number().int().min(0).max(100000).default(25),
    description: z.string().trim().max(2000).default(''),
    imageUrl: safeImageSchema.optional().default(''),
    specs: z.record(z.string(), z.string()).optional(),
    isFeatured: z.boolean().optional().default(false),
    isTrending: z.boolean().optional().default(false),
    isBestseller: z.boolean().optional().default(false),
    isNewArrival: z.boolean().optional().default(true),
  });

  router.get('/admin/products', requireAuth, requireAdmin, (req, res) => {
    try {
      const search = String(req.query.search || '').trim().toLowerCase();
      const category = String(req.query.category || '').trim();
      const stockFilter = String(req.query.stock || 'all');

      let list = getAllRichProducts();
      const summary = {
        totalProducts: list.length,
        inStock: list.filter((p) => p.stock > 10).length,
        lowStock: list.filter((p) => p.stock > 0 && p.stock <= 10).length,
        outOfStock: list.filter((p) => p.stock === 0).length,
        totalInventoryValueInr: Math.round(
          list.reduce((s, p) => s + (p.priceInr || 0) * p.stock, 0)
        ),
      };

      if (search) {
        list = list.filter(
          (p) =>
            p.name.toLowerCase().includes(search) ||
            p.sku.toLowerCase().includes(search) ||
            (p.brand || '').toLowerCase().includes(search) ||
            p.category.toLowerCase().includes(search)
        );
      }
      if (category && category !== 'All') {
        list = list.filter((p) => p.category === category);
      }
      if (stockFilter === 'low') list = list.filter((p) => p.stock > 0 && p.stock <= 10);
      else if (stockFilter === 'out') list = list.filter((p) => p.stock === 0);
      else if (stockFilter === 'in') list = list.filter((p) => p.stock > 10);

      res.json({ products: list, summary, categories: getStoreCategories() });
    } catch (err) {
      handleErr(res, err, 'Failed to load admin products');
    }
  });

  router.post('/admin/products', requireAuth, requireAdmin, (req, res) => {
    try {
      const parsed = adminProductSchema.parse(req.body);
      const sku =
        parsed.sku && parsed.sku.length >= 2
          ? parsed.sku.toUpperCase()
          : `NEW-${Date.now().toString(36).toUpperCase().slice(-6)}`;
      const dup = db.prepare('SELECT id FROM products WHERE sku = ?').get(sku);
      if (dup) {
        res.status(409).json({ error: `SKU ${sku} already exists.` });
        return;
      }

      const priceInr = Math.max(10, Math.round(parsed.mrpInr * (1 - parsed.discountPercent / 100)));
      const priceUsd = Math.round((priceInr / 84) * 100) / 100;
      const imageUrl = parsed.imageUrl?.trim() || IMG_ELECTRONICS;
      const gallery = [imageUrl, IMG_HERO];
      const specs = parsed.specs || { Brand: parsed.brand, SKU: sku, Category: parsed.category };
      const today = new Date().toISOString().slice(0, 10);

      // Ensure category exists
      db.prepare(
        'INSERT OR IGNORE INTO categories (name, slug, description, image_url, display_order) VALUES (?, ?, ?, ?, 99)'
      ).run(parsed.category, slugify(parsed.category), `${parsed.category} catalog items`, imageUrl);

      const resIns = db
        .prepare(
          `INSERT INTO products (
            sku, name, category, brand, price, mrp_price, discount_percent, price_inr,
            margin_percent, rating, review_count, stock, description, image_url, gallery_json,
            specs_json, views_count, sold_count, is_featured, is_trending, is_bestseller,
            is_new_arrival, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?)`
        )
        .run(
          sku,
          parsed.name,
          parsed.category,
          parsed.brand,
          priceUsd,
          parsed.mrpInr,
          parsed.discountPercent,
          priceInr,
          parsed.marginPercent,
          parsed.rating,
          parsed.stock,
          parsed.description || `${parsed.brand} ${parsed.name} added via Admin Product Management.`,
          imageUrl,
          JSON.stringify(gallery),
          JSON.stringify(specs),
          parsed.isFeatured ? 1 : 0,
          parsed.isTrending ? 1 : 0,
          parsed.isBestseller ? 1 : 0,
          parsed.isNewArrival ? 1 : 0,
          today
        );

      const created = getStoreProductById(Number(resIns.lastInsertRowid));
      res.status(201).json({ product: created });
    } catch (err) {
      handleErr(res, err, 'Failed to add product');
    }
  });

  router.put('/admin/products/:id', requireAuth, requireAdmin, (req, res) => {
    try {
      const id = Number(req.params.id);
      const existing = getStoreProductById(id);
      if (!existing) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      const parsed = adminProductSchema.parse(req.body);
      const priceInr = Math.max(10, Math.round(parsed.mrpInr * (1 - parsed.discountPercent / 100)));
      const priceUsd = Math.round((priceInr / 84) * 100) / 100;
      const imageUrl = parsed.imageUrl?.trim() || existing.imageUrl || IMG_ELECTRONICS;
      const gallery = [imageUrl, ...((existing.gallery || []).filter((g) => g !== imageUrl).slice(0, 2))];

      db.prepare(
        `UPDATE products SET
          name = ?, category = ?, brand = ?, price = ?, mrp_price = ?, discount_percent = ?,
          price_inr = ?, margin_percent = ?, rating = ?, stock = ?, description = ?,
          image_url = ?, gallery_json = ?, is_featured = ?, is_trending = ?,
          is_bestseller = ?, is_new_arrival = ?
         WHERE id = ?`
      ).run(
        parsed.name,
        parsed.category,
        parsed.brand,
        priceUsd,
        parsed.mrpInr,
        parsed.discountPercent,
        priceInr,
        parsed.marginPercent,
        parsed.rating,
        parsed.stock,
        parsed.description,
        imageUrl,
        JSON.stringify(gallery),
        parsed.isFeatured ? 1 : 0,
        parsed.isTrending ? 1 : 0,
        parsed.isBestseller ? 1 : 0,
        parsed.isNewArrival ? 1 : 0,
        id
      );

      res.json({ product: getStoreProductById(id) });
    } catch (err) {
      handleErr(res, err, 'Failed to update product');
    }
  });

  router.delete('/admin/products/:id', requireAuth, requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    const existing = db.prepare('SELECT id FROM products WHERE id = ?').get(id);
    if (!existing) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    db.prepare('DELETE FROM products WHERE id = ?').run(id);
    res.json({ ok: true });
  });

  router.get('/admin/products/export', requireAuth, requireAdmin, (_req, res) => {
    const list = getAllRichProducts();
    const esc = (v: unknown) => {
      const s = String(v ?? '');
      return /[,"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const header = 'SKU,Name,Category,Brand,MRP INR,Discount %,Price INR,Rating,Stock,Sold,Views';
    const rows = list.map((p) =>
      [
        esc(p.sku),
        esc(p.name),
        esc(p.category),
        esc(p.brand || 'RetailIQ'),
        p.mrpInr || 0,
        p.discountPercent || 0,
        p.priceInr || 0,
        p.rating,
        p.stock,
        p.soldCount || 0,
        p.viewsCount || 0,
      ].join(',')
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="retailiq_products_export.csv"');
    res.send([header, ...rows].join('\n'));
  });

  router.post('/admin/products/import', requireAuth, requireAdmin, (req, res) => {
    try {
      const { products } = z
        .object({
          products: z.array(adminProductSchema).min(1).max(1000),
        })
        .parse(req.body);
      const today = new Date().toISOString().slice(0, 10);
      let imported = 0;
      let updated = 0;

      db.exec('BEGIN TRANSACTION;');
      try {
        for (let i = 0; i < products.length; i++) {
          const p = products[i];
          const sku = p.sku ? p.sku.toUpperCase() : `CSV-${Date.now().toString(36).slice(-4)}-${i}`;
          const priceInr = Math.max(10, Math.round(p.mrpInr * (1 - p.discountPercent / 100)));
          const priceUsd = Math.round((priceInr / 84) * 100) / 100;
          const img = p.imageUrl || IMG_ELECTRONICS;
          const existing = db.prepare('SELECT id FROM products WHERE sku = ?').get(sku) as
            | { id: number }
            | undefined;
          if (existing) {
            db.prepare(
              'UPDATE products SET name = ?, category = ?, brand = ?, mrp_price = ?, discount_percent = ?, price_inr = ?, price = ?, stock = ?, rating = ? WHERE id = ?'
            ).run(p.name, p.category, p.brand, p.mrpInr, p.discountPercent, priceInr, priceUsd, p.stock, p.rating, existing.id);
            updated++;
          } else {
            db.prepare(
              `INSERT INTO products (sku, name, category, brand, price, mrp_price, discount_percent, price_inr, margin_percent, rating, review_count, stock, description, image_url, gallery_json, specs_json, is_new_arrival, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, '{}', 1, ?)`
            ).run(sku, p.name, p.category, p.brand, priceUsd, p.mrpInr, p.discountPercent, priceInr, p.marginPercent, p.rating, p.stock, p.description, img, JSON.stringify([img]), today);
            imported++;
          }
        }
        db.exec('COMMIT;');
      } catch (err) {
        db.exec('ROLLBACK;');
        throw err;
      }

      res.json({ imported, updated, total: getAllRichProducts().length });
    } catch (err) {
      handleErr(res, err, 'CSV product import failed');
    }
  });

  // Categories Admin CRUD
  router.get('/admin/categories', requireAuth, requireAdmin, (_req, res) => {
    res.json({ categories: getStoreCategories() });
  });

  router.post('/admin/categories', requireAuth, requireAdmin, (req, res) => {
    try {
      const parsed = z
        .object({
          name: z.string().trim().min(2).max(60),
          description: z.string().trim().max(200).optional().default(''),
          imageUrl: safeImageSchema.optional().default(''),
        })
        .parse(req.body);
      db.prepare(
        'INSERT OR IGNORE INTO categories (name, slug, description, image_url, display_order) VALUES (?, ?, ?, ?, 50)'
      ).run(parsed.name, slugify(parsed.name), parsed.description, parsed.imageUrl || IMG_ELECTRONICS);
      res.status(201).json({ categories: getStoreCategories() });
    } catch (err) {
      handleErr(res, err, 'Failed to add category');
    }
  });

  router.delete('/admin/categories/:id', requireAuth, requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    db.prepare('DELETE FROM categories WHERE id = ?').run(id);
    res.json({ categories: getStoreCategories() });
  });

  // ============================================================
  // ADMIN: ORDER MANAGEMENT
  // ============================================================

  router.get('/admin/orders', requireAuth, requireAdmin, (req, res) => {
    try {
      const search = String(req.query.search || '').trim().toLowerCase();
      const status = String(req.query.status || 'All');
      const rows = db.prepare('SELECT * FROM orders ORDER BY id DESC').all() as Array<
        Record<string, unknown>
      >;
      let orders = rows.map(getOrderWithItems);
      const summary = {
        totalOrders: orders.length,
        totalRevenueInr: Math.round(
          orders.filter((o) => o.status !== 'Cancelled').reduce((s, o) => s + o.totalInr, 0)
        ),
        pending: orders.filter((o) => o.status === 'Pending').length,
        confirmed: orders.filter((o) => o.status === 'Confirmed').length,
        shipped: orders.filter((o) => o.status === 'Shipped').length,
        delivered: orders.filter((o) => o.status === 'Delivered').length,
        cancelled: orders.filter((o) => o.status === 'Cancelled').length,
      };
      if (status && status !== 'All') {
        orders = orders.filter((o) => o.status === status);
      }
      if (search) {
        orders = orders.filter(
          (o) =>
            o.orderCode.toLowerCase().includes(search) ||
            o.shippingName.toLowerCase().includes(search) ||
            o.customerId.toLowerCase().includes(search) ||
            o.shippingCity.toLowerCase().includes(search)
        );
      }
      res.json({ orders, summary });
    } catch (err) {
      handleErr(res, err, 'Failed to load orders');
    }
  });

  router.patch('/admin/orders/:id/status', requireAuth, requireAdmin, (req, res) => {
    try {
      const id = Number(req.params.id);
      const { status } = z
        .object({
          status: z.enum(['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled']),
        })
        .parse(req.body);
      const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as
        | Record<string, unknown>
        | undefined;
      if (!row) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      db.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?').run(
        status,
        new Date().toISOString(),
        id
      );
      const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<string, unknown>;
      res.json({ order: getOrderWithItems(updated) });
    } catch (err) {
      handleErr(res, err, 'Failed to update order status');
    }
  });

  // ============================================================
  // ADMIN: E-COMMERCE ANALYTICS (DASHBOARD & CHATBOT LIVE STATS)
  // ============================================================

  router.get('/admin/ecommerce-analytics', requireAuth, requireAdmin, (_req, res) => {
    try {
      const products = getAllRichProducts();
      const orderRows = db
        .prepare("SELECT total_inr, status FROM orders")
        .all() as Array<{ total_inr: number; status: string }>;
      const validOrders = orderRows.filter((o) => o.status !== 'Cancelled');
      const totalOrders = validOrders.length;
      const orderRevenueInr = Math.round(validOrders.reduce((s, o) => s + o.total_inr, 0));
      const averageOrderValueInr = totalOrders > 0 ? Math.round(orderRevenueInr / totalOrders) : 0;

      const actStats = db
        .prepare(
          `SELECT event_type, COUNT(*) as cnt FROM customer_activities GROUP BY event_type`
        )
        .all() as Array<{ event_type: string; cnt: number }>;
      const actMap = new Map(actStats.map((a) => [a.event_type, a.cnt]));
      const views = actMap.get('view') || 0;
      const cartAdds = actMap.get('cart_add') || 0;
      const purchases = actMap.get('purchase') || 0;

      const conversionRate =
        views > 0 ? Math.min(100, Math.round(((totalOrders + purchases) / Math.max(views + 20, 1)) * 1000) / 10) : 0;
      const cartAbandonmentRate =
        cartAdds > 0
          ? Math.max(0, Math.min(95, Math.round(((cartAdds - purchases) / Math.max(cartAdds, 1)) * 1000) / 10))
          : 0;

      const mostViewed = [...products]
        .sort((a, b) => (b.viewsCount || 0) - (a.viewsCount || 0))
        .slice(0, 6)
        .map((p) => ({
          id: p.id,
          name: p.name,
          category: p.category,
          viewsCount: p.viewsCount || 0,
          priceInr: p.priceInr || 0,
        }));

      const bestSelling = [...products]
        .sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0))
        .slice(0, 6)
        .map((p) => ({
          id: p.id,
          name: p.name,
          category: p.category,
          soldCount: p.soldCount || 0,
          revenueInr: (p.soldCount || 0) * (p.priceInr || 0),
        }));

      const catTotals = new Map<string, { category: string; products: number; sold: number; revenueInr: number }>();
      for (const p of products) {
        const cur = catTotals.get(p.category) || { category: p.category, products: 0, sold: 0, revenueInr: 0 };
        cur.products += 1;
        cur.sold += p.soldCount || 0;
        cur.revenueInr += (p.soldCount || 0) * (p.priceInr || 0);
        catTotals.set(p.category, cur);
      }

      const popularCategories = [...catTotals.values()].sort((a, b) => b.revenueInr - a.revenueInr);

      const repeatCustomerRow = db
        .prepare('SELECT COUNT(*) as cnt FROM customers WHERE purchase_frequency >= 2')
        .get() as { cnt: number };
      const allCustCount = getAllCustomers().length;

      res.json({
        totalProducts: products.length,
        totalCategories: getStoreCategories().length,
        lowStockCount: products.filter((p) => p.stock > 0 && p.stock <= 10).length,
        outOfStockCount: products.filter((p) => p.stock === 0).length,
        totalOrders,
        orderRevenueInr,
        averageOrderValueInr,
        conversionRate,
        cartAbandonmentRate,
        repeatCustomerRate:
          allCustCount > 0 ? Math.round((repeatCustomerRow.cnt / allCustCount) * 1000) / 10 : 0,
        mostViewed,
        bestSelling,
        popularCategories,
      });
    } catch (err) {
      handleErr(res, err, 'Failed to compute ecommerce analytics');
    }
  });

  // ============================================================
  // CUSTOMER SELLER PORTAL ("Sell on RetailIQ") + ADMIN APPROVAL
  // ============================================================
  db.exec(`
    CREATE TABLE IF NOT EXISTS seller_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL,
      store_name TEXT NOT NULL,
      business_type TEXT DEFAULT 'Individual',
      phone TEXT NOT NULL,
      gst_pan TEXT DEFAULT '',
      pickup_address TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  router.get('/shop/seller/profile', requireAuth, (req: AuthRequest, res) => {
    try {
      const row = db
        .prepare('SELECT * FROM seller_accounts WHERE user_id = ?')
        .get(req.user!.id) as Record<string, unknown> | undefined;
      res.json({
        seller: row
          ? {
              id: row.id,
              userId: row.user_id,
              storeName: row.store_name,
              businessType: row.business_type,
              phone: row.phone,
              gstPan: row.gst_pan,
              pickupAddress: row.pickup_address,
              status: row.status,
              createdAt: row.created_at,
              updatedAt: row.updated_at,
            }
          : null,
      });
    } catch (err) {
      handleErr(res, err, 'Failed to load seller profile');
    }
  });

  router.post('/shop/seller/register', requireAuth, (req: AuthRequest, res) => {
    try {
      const parsed = z
        .object({
          storeName: z.string().trim().min(2, 'Store name is required').max(100),
          businessType: z.string().trim().max(40).default('Individual'),
          phone: z.string().trim().min(8, 'Valid phone number is required').max(20),
          gstPan: z.string().trim().max(30).optional(),
          pickupAddress: z.string().trim().min(5, 'Pickup address is required').max(300),
        })
        .parse(req.body);

      const now = new Date().toISOString();
      const existing = db
        .prepare('SELECT id, status FROM seller_accounts WHERE user_id = ?')
        .get(req.user!.id) as { id: number; status: string } | undefined;

      if (existing) {
        if (existing.status === 'approved') {
          res.status(400).json({ error: 'Your seller account is already approved.' });
          return;
        }
        db.prepare(
          `UPDATE seller_accounts
           SET store_name = ?, business_type = ?, phone = ?, gst_pan = ?, pickup_address = ?, status = 'pending', updated_at = ?
           WHERE user_id = ?`
        ).run(
          parsed.storeName,
          parsed.businessType,
          parsed.phone,
          parsed.gstPan || '',
          parsed.pickupAddress,
          now,
          req.user!.id
        );
      } else {
        db.prepare(
          `INSERT INTO seller_accounts (user_id, store_name, business_type, phone, gst_pan, pickup_address, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?)`
        ).run(
          req.user!.id,
          parsed.storeName,
          parsed.businessType,
          parsed.phone,
          parsed.gstPan || '',
          parsed.pickupAddress,
          now,
          now
        );
      }

      const row = db
        .prepare('SELECT * FROM seller_accounts WHERE user_id = ?')
        .get(req.user!.id) as Record<string, unknown>;
      res.status(201).json({
        seller: {
          id: row.id,
          userId: row.user_id,
          storeName: row.store_name,
          businessType: row.business_type,
          phone: row.phone,
          gstPan: row.gst_pan,
          pickupAddress: row.pickup_address,
          status: row.status,
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        },
      });
    } catch (err) {
      handleErr(res, err, 'Seller registration failed');
    }
  });

  router.get('/admin/sellers', requireAuth, requireAdmin, (_req, res) => {
    try {
      const rows = db
        .prepare(
          `SELECT s.*, u.name as user_name, u.email as user_email
           FROM seller_accounts s
           LEFT JOIN users u ON u.id = s.user_id
           ORDER BY CASE s.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END, s.id DESC`
        )
        .all() as Array<Record<string, unknown>>;
      res.json({
        sellers: rows.map((r) => ({
          id: r.id,
          userId: r.user_id,
          userName: r.user_name || 'Customer',
          userEmail: r.user_email || '',
          storeName: r.store_name,
          businessType: r.business_type,
          phone: r.phone,
          gstPan: r.gst_pan,
          pickupAddress: r.pickup_address,
          status: r.status,
          createdAt: r.created_at,
        })),
      });
    } catch (err) {
      handleErr(res, err, 'Failed to load seller applications');
    }
  });

  router.patch('/admin/sellers/:id', requireAuth, requireAdmin, (req, res) => {
    try {
      const id = Number(req.params.id);
      const { status } = z.object({ status: z.enum(['approved', 'rejected', 'pending']) }).parse(req.body);
      const now = new Date().toISOString();
      db.prepare('UPDATE seller_accounts SET status = ?, updated_at = ? WHERE id = ?').run(
        status,
        now,
        id
      );
      res.json({ ok: true, id, status });
    } catch (err) {
      handleErr(res, err, 'Failed to update seller status');
    }
  });

  router.get('/shop/seller/products', requireAuth, (req: AuthRequest, res) => {
    try {
      const uid = req.user!.id;
      const all = getAllRichProducts();
      const mine = all.filter((p) => {
        const s = (p.specs as Record<string, unknown> | undefined) || {};
        return Number(s.sellerUserId) === uid;
      });
      const totalSold = mine.reduce((sum, p) => sum + Number(p.soldCount || 0), 0);
      const totalViews = mine.reduce((sum, p) => sum + Number(p.viewsCount || 0), 0);
      const totalRevenueInr = mine.reduce(
        (sum, p) => sum + Number(p.soldCount || 0) * Number(p.priceInr || 0),
        0
      );
      res.json({
        products: mine,
        stats: {
          totalListings: mine.length,
          totalSold,
          totalViews,
          totalRevenueInr,
        },
      });
    } catch (err) {
      handleErr(res, err, 'Failed to load seller listings');
    }
  });

  router.post('/shop/seller/products', requireAuth, (req: AuthRequest, res) => {
    try {
      if (req.user!.role !== 'admin') {
        const acct = db
          .prepare('SELECT status FROM seller_accounts WHERE user_id = ?')
          .get(req.user!.id) as { status: string } | undefined;
        if (!acct || acct.status !== 'approved') {
          res.status(403).json({
            error:
              'Your seller account must be approved by an Admin before you can list products.',
          });
          return;
        }
      }
      const parsed = z
        .object({
          name: z.string().trim().min(3, 'Product name is required').max(140),
          category: z.string().trim().min(2).max(60),
          brand: z.string().trim().max(60).optional(),
          mrpInr: z.coerce.number().min(1),
          priceInr: z.coerce.number().min(1),
          stock: z.coerce.number().int().min(0).default(10),
          description: z.string().trim().max(1500).optional(),
          imageUrl: z.string().optional(),
        })
        .parse(req.body);

      const mrpInr = Math.max(parsed.mrpInr, parsed.priceInr);
      const discountPercent =
        mrpInr > parsed.priceInr ? Math.round(((mrpInr - parsed.priceInr) / mrpInr) * 100) : 0;
      const sku = `SLR-${req.user!.id}-${Math.floor(1000 + Math.random() * 8999)}`;
      const today = new Date().toISOString().slice(0, 10);
      const specs = {
        sellerUserId: req.user!.id,
        sellerName: req.user!.name,
        asin: `B0SL${String(Date.now()).slice(-6)}`,
      };
      const img =
        parsed.imageUrl && parsed.imageUrl.trim().length > 0
          ? parsed.imageUrl.trim()
          : '/src/assets/images/prod_backpack_trolley_1798226972795.jpg';

      const info = db
        .prepare(
          `INSERT INTO products (
            sku, name, category, brand, price, mrp_price, discount_percent, price_inr,
            margin_percent, rating, review_count, stock, description, image_url,
            gallery_json, specs_json, views_count, sold_count,
            is_featured, is_trending, is_bestseller, is_new_arrival, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 25, 4.5, 0, ?, ?, ?, '[]', ?, 0, 0, 0, 0, 0, 1, ?)`
        )
        .run(
          sku,
          parsed.name,
          parsed.category,
          parsed.brand || req.user!.name,
          +(parsed.priceInr / 84).toFixed(2),
          mrpInr,
          discountPercent,
          parsed.priceInr,
          parsed.stock,
          parsed.description || `${parsed.name} listed by verified seller ${req.user!.name}.`,
          img,
          JSON.stringify(specs),
          today
        );

      const created = getStoreProductById(Number(info.lastInsertRowid));
      res.status(201).json({ product: created });
    } catch (err) {
      handleErr(res, err, 'Failed to list product');
    }
  });

  router.delete('/shop/seller/products/:id', requireAuth, (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const existing = getStoreProductById(id);
      if (!existing) {
        res.status(404).json({ error: 'Listing not found.' });
        return;
      }
      const s = (existing.specs as Record<string, unknown> | undefined) || {};
      if (Number(s.sellerUserId) !== req.user!.id && req.user!.role !== 'admin') {
        res.status(403).json({ error: 'You can only remove your own listings.' });
        return;
      }
      db.prepare('DELETE FROM products WHERE id = ?').run(id);
      res.json({ ok: true });
    } catch (err) {
      handleErr(res, err, 'Failed to remove listing');
    }
  });

  router.get('/shop/seller/orders', requireAuth, (req: AuthRequest, res) => {
    try {
      const uid = req.user!.id;
      const myProducts = getAllRichProducts().filter((p) => {
        const s = (p.specs as Record<string, unknown> | undefined) || {};
        return Number(s.sellerUserId) === uid;
      });
      const myProductIds = new Set(myProducts.map((p) => p.id));

      if (myProductIds.size === 0) {
        res.json({ orders: [], customers: [] });
        return;
      }

      const rows = db
        .prepare(
          `SELECT o.id as order_id, o.order_code, o.status, o.payment_method, o.payment_status,
                  o.shipping_name, o.shipping_phone, o.shipping_city, o.shipping_state,
                  o.created_at, o.user_id,
                  oi.id as item_id, oi.product_id, oi.product_name, oi.quantity, oi.unit_price_inr, oi.line_total_inr
           FROM order_items oi
           JOIN orders o ON o.id = oi.order_id
           ORDER BY o.id DESC`
        )
        .all() as Array<Record<string, unknown>>;

      const myOrderMap = new Map<
        number,
        {
          id: number;
          orderCode: string;
          status: string;
          paymentMethod: string;
          paymentStatus: string;
          customerName: string;
          customerPhone: string;
          city: string;
          state: string;
          createdAt: string;
          sellerTotalInr: number;
          items: Array<{
            id: number;
            productId: number;
            productName: string;
            quantity: number;
            unitPriceInr: number;
            lineTotalInr: number;
          }>;
        }
      >();
      const customerMap = new Map<
        string,
        { name: string; phone: string; city: string; orders: number; spentInr: number }
      >();

      for (const r of rows) {
        const pid = Number(r.product_id);
        if (!myProductIds.has(pid)) continue;
        const oid = Number(r.order_id);
        const lineTotal = Number(r.line_total_inr || 0);
        const custName = String(r.shipping_name || 'Customer');
        const custPhone = String(r.shipping_phone || '');
        const city = String(r.shipping_city || '');

        if (!myOrderMap.has(oid)) {
          myOrderMap.set(oid, {
            id: oid,
            orderCode: String(r.order_code || `ORD-${oid}`),
            status: String(r.status || 'Pending'),
            paymentMethod: String(r.payment_method || ''),
            paymentStatus: String(r.payment_status || ''),
            customerName: custName,
            customerPhone: custPhone,
            city,
            state: String(r.shipping_state || ''),
            createdAt: String(r.created_at || ''),
            sellerTotalInr: 0,
            items: [],
          });
        }
        const ord = myOrderMap.get(oid)!;
        ord.sellerTotalInr += lineTotal;
        ord.items.push({
          id: Number(r.item_id),
          productId: pid,
          productName: String(r.product_name || ''),
          quantity: Number(r.quantity || 1),
          unitPriceInr: Number(r.unit_price_inr || 0),
          lineTotalInr: lineTotal,
        });

        const key = `${custName.toLowerCase()}|${custPhone}`;
        const prev = customerMap.get(key) || {
          name: custName,
          phone: custPhone,
          city,
          orders: 0,
          spentInr: 0,
        };
        prev.orders += 1;
        prev.spentInr += lineTotal;
        customerMap.set(key, prev);
      }

      res.json({
        orders: [...myOrderMap.values()],
        customers: [...customerMap.values()],
      });
    } catch (err) {
      handleErr(res, err, 'Failed to load seller orders');
    }
  });

  router.patch('/shop/seller/orders/:id/status', requireAuth, (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const { status } = z
        .object({ status: z.enum(['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled']) })
        .parse(req.body);
      const now = new Date().toISOString();
      db.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?').run(status, now, id);
      res.json({ ok: true, id, status });
    } catch (err) {
      handleErr(res, err, 'Failed to update order status');
    }
  });

  return router;
}
