import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  AppSettings,
  CampaignRecord,
  CustomerRecord,
  NotificationRecord,
  ProductRecord,
  SafeUser,
  SavedMessageRecord,
  SegmentName,
  TransactionRecord,
} from './types.ts';

const SOURCE_DATA_DIR = path.resolve(process.cwd(), 'data');
const IS_VERCEL = Boolean(process.env.VERCEL);
const DATA_DIR = IS_VERCEL ? '/tmp' : SOURCE_DATA_DIR;
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'retail_intelligence.sqlite');
if (IS_VERCEL && !fs.existsSync(DB_PATH)) {
  const bundledDb = path.join(SOURCE_DATA_DIR, 'retail_intelligence.sqlite');
  if (fs.existsSync(bundledDb)) {
    fs.copyFileSync(bundledDb, DB_PATH);
  }
}
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'analyst',
      auth_provider TEXT NOT NULL DEFAULT 'local',
      avatar_url TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      age INTEGER NOT NULL,
      gender TEXT NOT NULL DEFAULT 'Unspecified',
      city TEXT NOT NULL DEFAULT 'Mumbai',
      purchase_frequency INTEGER NOT NULL,
      total_spending REAL NOT NULL,
      last_purchase_date TEXT NOT NULL,
      first_purchase_date TEXT NOT NULL DEFAULT '',
      product_category TEXT NOT NULL,
      segment TEXT NOT NULL DEFAULT 'Budget Customers',
      cluster_index INTEGER NOT NULL DEFAULT 0,
      recency_days INTEGER NOT NULL DEFAULT 0,
      r_score INTEGER NOT NULL DEFAULT 3,
      f_score INTEGER NOT NULL DEFAULT 3,
      m_score INTEGER NOT NULL DEFAULT 3,
      rfm_score TEXT NOT NULL DEFAULT '333',
      engagement_score REAL NOT NULL DEFAULT 50,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      price REAL NOT NULL,
      margin_percent REAL NOT NULL,
      rating REAL NOT NULL,
      stock INTEGER NOT NULL,
      description TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id TEXT NOT NULL,
      amount REAL NOT NULL,
      product_category TEXT NOT NULL,
      channel TEXT NOT NULL,
      transaction_date TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      target_segment TEXT NOT NULL,
      channel TEXT NOT NULL,
      status TEXT NOT NULL,
      budget REAL NOT NULL,
      discount_percent REAL NOT NULL DEFAULT 10,
      audience_size INTEGER NOT NULL,
      estimated_open_rate REAL NOT NULL,
      estimated_conversion_rate REAL NOT NULL,
      estimated_revenue REAL NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL,
      launch_date TEXT NOT NULL,
      end_date TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS predictions (
      customer_id TEXT PRIMARY KEY,
      churn_probability REAL NOT NULL,
      churn_risk TEXT NOT NULL,
      clv_estimate REAL NOT NULL,
      loyalty_score REAL NOT NULL,
      top_factors TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'info',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS saved_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      channel TEXT NOT NULL,
      target_segment TEXT NOT NULL,
      discount_percent REAL NOT NULL DEFAULT 10,
      subject TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'template',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ml_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      k INTEGER NOT NULL,
      silhouette_score REAL NOT NULL,
      inertia_wcss REAL NOT NULL,
      iterations INTEGER NOT NULL,
      reference_date TEXT NOT NULL,
      run_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  // Safe migrations for existing SQLite databases
  for (const sql of [
    "ALTER TABLE users ADD COLUMN auth_provider TEXT NOT NULL DEFAULT 'local'",
    "ALTER TABLE users ADD COLUMN avatar_url TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE campaigns ADD COLUMN end_date TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE campaigns ADD COLUMN discount_percent REAL NOT NULL DEFAULT 10",
    "ALTER TABLE customers ADD COLUMN first_purchase_date TEXT NOT NULL DEFAULT ''",
  ]) {
    try {
      db.exec(sql);
    } catch {
      // Column already exists
    }
  }
}

// Deterministic seeded PRNG (Mulberry32) so initial synthetic dataset is realistic & reproducible
function createRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRST_NAMES = [
  'Aarav', 'Maya', 'Liam', 'Sophia', 'Noah', 'Priya', 'Ethan', 'Elena',
  'Lucas', 'Ananya', 'Oliver', 'Zara', 'Marcus', 'Isabella', 'Rohan', 'Chloe',
  'Daniel', 'Nadia', 'Arjun', 'Hannah', 'Benjamin', 'Kavya', 'Julian', 'Amelia',
  'Mateo', 'Sneha', 'Caleb', 'Freya', 'Vikram', 'Grace', 'Henry', 'Meera',
  'Sebastian', 'Layla', 'Aditya', 'Clara', 'Gabriel', 'Tanya', 'Samuel', 'Aisha',
];

const LAST_NAMES = [
  'Patel', 'Bennett', 'Sharma', 'Morales', 'Kulkarni', 'Carter', 'Nair', 'Hayes',
  'Verma', 'Foster', 'Reddy', 'Collins', 'Desai', 'Brooks', 'Iyer', 'Reynolds',
  'Gupta', 'Kim', 'Mehta', 'Chen', 'Joshi', 'Hughes', 'Rao', 'Stewart',
  'Kapoor', 'Rivera', 'Bhat', 'Ward', 'Singh', 'Park', 'Malhotra', 'Evans',
];

const CITIES = [
  'New York', 'San Francisco', 'Chicago', 'Austin', 'Seattle',
  'Boston', 'Denver', 'Atlanta', 'Miami', 'Toronto',
];

const CATEGORIES = [
  'Electronics',
  'Apparel',
  'Home & Living',
  'Beauty & Care',
  'Sports & Fitness',
  'Groceries',
];

const CHANNELS = ['Web Store', 'Mobile App', 'Retail Store', 'Marketplace'];

function formatIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function addDays(base: Date, delta: number): Date {
  const d = new Date(base);
  d.setUTCDate(d.getUTCDate() + delta);
  return d;
}

export function seedSyntheticDataset(force = false): { inserted: number } {
  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM customers').get() as { cnt: number };
  if (countRow.cnt > 0 && !force) {
    return { inserted: 0 };
  }

  const rng = createRng(20261225);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];
  const randRange = (min: number, max: number) => min + rng() * (max - min);
  const randInt = (min: number, max: number) => Math.floor(randRange(min, max + 1));

  // Use today's UTC date so recency calculations remain realistic
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  // 6 realistic behavioral archetypes totaling 520 customers
  const archetypes: Array<{
    count: number;
    recency: [number, number];
    frequency: [number, number];
    spending: [number, number];
    age: [number, number];
    preferredCategories: string[];
  }> = [
    // High-Value Customers
    {
      count: 72,
      recency: [2, 22],
      frequency: [20, 40],
      spending: [5200, 12200],
      age: [28, 58],
      preferredCategories: ['Electronics', 'Home & Living', 'Apparel'],
    },
    // Loyal Customers
    {
      count: 102,
      recency: [5, 34],
      frequency: [14, 25],
      spending: [2300, 4900],
      age: [25, 54],
      preferredCategories: ['Apparel', 'Beauty & Care', 'Sports & Fitness', 'Groceries'],
    },
    // New Customers
    {
      count: 82,
      recency: [1, 22],
      frequency: [1, 4],
      spending: [160, 980],
      age: [19, 36],
      preferredCategories: ['Apparel', 'Beauty & Care', 'Electronics'],
    },
    // Budget Customers
    {
      count: 108,
      recency: [18, 65],
      frequency: [5, 11],
      spending: [300, 1200],
      age: [21, 48],
      preferredCategories: ['Groceries', 'Apparel', 'Home & Living'],
    },
    // At-Risk Customers
    {
      count: 84,
      recency: [78, 158],
      frequency: [8, 19],
      spending: [1500, 4400],
      age: [30, 62],
      preferredCategories: ['Electronics', 'Sports & Fitness', 'Home & Living'],
    },
    // Inactive Customers
    {
      count: 72,
      recency: [185, 345],
      frequency: [1, 5],
      spending: [120, 820],
      age: [24, 65],
      preferredCategories: ['Groceries', 'Home & Living', 'Apparel'],
    },
  ];

  const usedIds = new Set<string>();

  db.exec('BEGIN TRANSACTION;');
  try {
    if (force) {
      db.exec('DELETE FROM customers; DELETE FROM transactions; DELETE FROM ml_runs;');
    }

    const insertCustomer = db.prepare(`
      INSERT INTO customers (
        customer_id, name, email, age, gender, city,
        purchase_frequency, total_spending, last_purchase_date,
        first_purchase_date, product_category, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertTx = db.prepare(`
      INSERT INTO transactions (customer_id, amount, product_category, channel, transaction_date)
      VALUES (?, ?, ?, ?, ?)
    `);

    let seq = 1001;
    let totalInserted = 0;

    for (const arch of archetypes) {
      for (let i = 0; i < arch.count; i++) {
        let custId = `RET-${seq++}`;
        while (usedIds.has(custId)) {
          custId = `RET-${seq++}`;
        }
        usedIds.add(custId);

        const firstName = pick(FIRST_NAMES);
        const lastName = pick(LAST_NAMES);
        const name = `${firstName} ${lastName}`;
        const email = `${firstName.toLowerCase()}.${lastName.toLowerCase()}${seq % 97}@example.com`;
        const age = randInt(arch.age[0], arch.age[1]);
        const gender = rng() < 0.49 ? 'Female' : rng() < 0.96 ? 'Male' : 'Non-binary';
        const city = pick(CITIES);
        const recencyDays = randInt(arch.recency[0], arch.recency[1]);
        const frequency = randInt(arch.frequency[0], arch.frequency[1]);
        const totalSpending = Math.round(randRange(arch.spending[0], arch.spending[1]) * 100) / 100;
        const primaryCategory = rng() < 0.78 ? pick(arch.preferredCategories) : pick(CATEGORIES);
        const lastPurchaseDate = formatIsoDate(addDays(today, -recencyDays));
        const tenureSpan = frequency <= 3 ? randInt(10, 75) : randInt(120, 640);
        const firstPurchaseDate = formatIsoDate(addDays(today, -(recencyDays + tenureSpan)));
        const createdAt = firstPurchaseDate;

        insertCustomer.run(
          custId,
          name,
          email,
          age,
          gender,
          city,
          frequency,
          totalSpending,
          lastPurchaseDate,
          firstPurchaseDate,
          primaryCategory,
          createdAt
        );

        // Generate realistic seasonal historical transactions summing close to totalSpending across past 12 months
        const txCount = Math.min(frequency, 8);
        let remaining = totalSpending;
        for (let t = 0; t < txCount; t++) {
          const isLast = t === txCount - 1;
          const amount = isLast
            ? Math.max(15, Math.round(remaining * 100) / 100)
            : Math.round((remaining / (txCount - t)) * randRange(0.7, 1.3) * 100) / 100;
          remaining = Math.max(0, remaining - amount);
          const daysAgo = t === 0 ? recencyDays : Math.min(358, recencyDays + t * randInt(10, 42));
          const txDate = formatIsoDate(addDays(today, -daysAgo));
          const txCat = rng() < 0.7 ? primaryCategory : pick(CATEGORIES);
          insertTx.run(custId, amount, txCat, pick(CHANNELS), txDate);
        }

        totalInserted++;
      }
    }

    db.exec('COMMIT;');

    // Seed initial realistic campaigns if empty
    const campCount = db.prepare('SELECT COUNT(*) as cnt FROM campaigns').get() as { cnt: number };
    if (campCount.cnt === 0) {
      const insertCamp = db.prepare(`
        INSERT INTO campaigns (
          name, target_segment, channel, status, budget, discount_percent, audience_size,
          estimated_open_rate, estimated_conversion_rate, estimated_revenue,
          message, created_at, launch_date, end_date
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const nowStr = new Date().toISOString();
      const seedCampaigns: Array<Omit<CampaignRecord, 'id' | 'createdAt'>> = [
        {
          name: 'VIP Early Access Showcase',
          targetSegment: 'High-Value Customers',
          channel: 'Omnichannel',
          status: 'Active',
          budget: 4500,
          discountPercent: 10,
          audienceSize: 72,
          estimatedOpenRate: 62.4,
          estimatedConversionRate: 18.5,
          estimatedRevenue: 44800,
          message: 'Private preview: enjoy early access to our flagship seasonal collection with complimentary express delivery and dedicated concierge support.',
          launchDate: formatIsoDate(addDays(today, -6)),
          endDate: formatIsoDate(addDays(today, 14)),
        },
        {
          name: 'Loyalty Tier Bonus Points',
          targetSegment: 'Loyal Customers',
          channel: 'Email',
          status: 'Active',
          budget: 2800,
          discountPercent: 12,
          audienceSize: 102,
          estimatedOpenRate: 51.2,
          estimatedConversionRate: 14.2,
          estimatedRevenue: 28200,
          message: 'Thank you for shopping with us consistently! Earn double loyalty points on every order placed this week and unlock an exclusive member reward.',
          launchDate: formatIsoDate(addDays(today, -12)),
          endDate: formatIsoDate(addDays(today, 8)),
        },
        {
          name: 'Welcome First-Repeat Offer',
          targetSegment: 'New Customers',
          channel: 'Email',
          status: 'Scheduled',
          budget: 1600,
          discountPercent: 15,
          audienceSize: 82,
          estimatedOpenRate: 44.8,
          estimatedConversionRate: 11.0,
          estimatedRevenue: 11900,
          message: 'Welcome aboard! Take 15% off your next purchase and explore curated picks tailored to your favorite category.',
          launchDate: formatIsoDate(addDays(today, 4)),
          endDate: formatIsoDate(addDays(today, 25)),
        },
        {
          name: 'We Miss You Comeback Voucher',
          targetSegment: 'At-Risk Customers',
          channel: 'SMS',
          status: 'Active',
          budget: 2200,
          discountPercent: 20,
          audienceSize: 84,
          estimatedOpenRate: 39.5,
          estimatedConversionRate: 9.8,
          estimatedRevenue: 18400,
          message: 'It has been a while! Claim 20% off your comeback order and see what is new in your favorite department.',
          launchDate: formatIsoDate(addDays(today, -2)),
          endDate: formatIsoDate(addDays(today, 10)),
        },
        {
          name: 'Value Essentials Bundle Drive',
          targetSegment: 'Budget Customers',
          channel: 'Push Notification',
          status: 'Completed',
          budget: 1200,
          discountPercent: 25,
          audienceSize: 108,
          estimatedOpenRate: 33.1,
          estimatedConversionRate: 8.6,
          estimatedRevenue: 9100,
          message: 'Save up to 25% on everyday essentials bundles curated for maximum value this month.',
          launchDate: formatIsoDate(addDays(today, -24)),
          endDate: formatIsoDate(addDays(today, -4)),
        },
      ];

      for (const c of seedCampaigns) {
        insertCamp.run(
          c.name,
          c.targetSegment,
          c.channel,
          c.status,
          c.budget,
          c.discountPercent,
          c.audienceSize,
          c.estimatedOpenRate,
          c.estimatedConversionRate,
          c.estimatedRevenue,
          c.message,
          nowStr,
          c.launchDate,
          c.endDate
        );
      }
    }

    // Seed default settings (default currency INR)
    const defaultSettings: AppSettings = {
      platformName: 'RetailIQ Intelligence',
      organization: 'Retail Analytics Lab',
      currency: 'INR',
      activeThresholdDays: 60,
      defaultClusters: 6,
      notifyNewCustomer: true,
      notifyHighChurn: true,
      notifyHighValue: true,
      notifyDataset: true,
    };
    const upsertSetting = db.prepare(
      'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)'
    );
    for (const [k, v] of Object.entries(defaultSettings)) {
      upsertSetting.run(k, JSON.stringify(v));
    }
    db.prepare(
      "INSERT OR REPLACE INTO settings (key, value) VALUES ('datasetVersion', ?)"
    ).run(JSON.stringify('v2_520'));

    return { inserted: totalInserted };
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

// Password hashing with scrypt + random salt
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(keyHex, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  process.env.CLERK_SECRET_KEY ||
  'retailiq-stateless-session-secret-2026';

export function createSession(userId: number): string {
  const now = new Date();
  const expires = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, exp: expires.getTime() })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const token = `v1.${payload}.${sig}`;
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  try {
    db.prepare(
      'INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
    ).run(tokenHash, userId, expires.toISOString(), now.toISOString());
  } catch {
    // Ignore on ephemeral/read-only instances; stateless token still validates
  }
  return token;
}

export function getUserByToken(token: string): SafeUser | null {
  if (token.startsWith('v1.')) {
    const parts = token.split('.');
    if (parts.length === 3) {
      const [, payload, sig] = parts;
      const expected = crypto
        .createHmac('sha256', SESSION_SECRET)
        .update(payload)
        .digest('base64url');
      if (sig === expected) {
        try {
          const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
            uid?: number;
            exp?: number;
          };
          if (decoded.uid && decoded.exp && decoded.exp > Date.now()) {
            const u = db
              .prepare(
                'SELECT id, name, email, role, auth_provider, avatar_url, phone, linked_customer_id, created_at FROM users WHERE id = ?'
              )
              .get(decoded.uid) as
              | {
                  id: number;
                  name: string;
                  email: string;
                  role: 'admin' | 'analyst' | 'customer';
                  auth_provider: 'local' | 'google';
                  avatar_url: string;
                  phone?: string;
                  linked_customer_id?: string;
                  created_at: string;
                }
              | undefined;
            if (u) {
              return {
                id: u.id,
                name: u.name,
                email: u.email,
                role: u.role,
                authProvider: u.auth_provider,
                avatarUrl: u.avatar_url,
                phone: u.phone || '',
                linkedCustomerId: u.linked_customer_id || '',
                createdAt: u.created_at,
              };
            }
          }
        } catch {
          // Fall through to DB lookup
        }
      }
    }
  }

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const row = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.role, u.auth_provider, u.avatar_url, u.phone, u.linked_customer_id, u.created_at, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as
    | {
        id: number;
        name: string;
        email: string;
        role: 'admin' | 'analyst' | 'customer';
        auth_provider: 'local' | 'google';
        avatar_url: string;
        phone?: string;
        linked_customer_id?: string;
        created_at: string;
        expires_at: string;
      }
    | undefined;

  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    authProvider: row.auth_provider || 'local',
    avatarUrl: row.avatar_url || '',
    phone: row.phone || '',
    linkedCustomerId: row.linked_customer_id || '',
    createdAt: row.created_at,
  };
}

export function deleteSession(token: string): void {
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
}

// Row mappers
export function mapCustomerRow(row: Record<string, unknown>): CustomerRecord {
  const created = String(row.created_at);
  return {
    id: Number(row.id),
    customerId: String(row.customer_id),
    name: String(row.name),
    email: String(row.email || ''),
    age: Number(row.age),
    gender: String(row.gender || 'Unspecified'),
    city: String(row.city || 'Unknown'),
    purchaseFrequency: Number(row.purchase_frequency),
    totalSpending: Number(row.total_spending),
    lastPurchaseDate: String(row.last_purchase_date),
    firstPurchaseDate: String(row.first_purchase_date || created),
    productCategory: String(row.product_category),
    segment: String(row.segment) as SegmentName,
    clusterIndex: Number(row.cluster_index),
    recencyDays: Number(row.recency_days),
    rScore: Number(row.r_score),
    fScore: Number(row.f_score),
    mScore: Number(row.m_score),
    rfmScore: String(row.rfm_score),
    engagementScore: Number(row.engagement_score),
    createdAt: created,
  };
}

export function getAllCustomers(): CustomerRecord[] {
  const rows = db.prepare('SELECT * FROM customers ORDER BY total_spending DESC').all() as Array<
    Record<string, unknown>
  >;
  return rows.map(mapCustomerRow);
}

export function getAllProducts(): ProductRecord[] {
  const rows = db.prepare('SELECT * FROM products ORDER BY category ASC, rating DESC').all() as Array<
    Record<string, unknown>
  >;
  return rows.map((r) => ({
    id: Number(r.id),
    sku: String(r.sku),
    name: String(r.name),
    category: String(r.category),
    price: Number(r.price),
    marginPercent: Number(r.margin_percent),
    rating: Number(r.rating),
    stock: Number(r.stock),
    description: String(r.description || ''),
  }));
}

export function getAllTransactions(): TransactionRecord[] {
  const rows = db
    .prepare(
      `SELECT t.id, t.customer_id, COALESCE(c.name, t.customer_id) as customer_name,
              t.amount, t.product_category, t.channel, t.transaction_date
       FROM transactions t
       LEFT JOIN customers c ON c.customer_id = t.customer_id
       ORDER BY t.transaction_date DESC`
    )
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    customerId: String(r.customer_id),
    customerName: String(r.customer_name),
    amount: Number(r.amount),
    productCategory: String(r.product_category),
    channel: String(r.channel),
    transactionDate: String(r.transaction_date),
  }));
}

export function getAllCampaigns(): CampaignRecord[] {
  const rows = db.prepare('SELECT * FROM campaigns ORDER BY id DESC').all() as Array<
    Record<string, unknown>
  >;
  return rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    targetSegment: String(r.target_segment) as SegmentName,
    channel: String(r.channel) as CampaignRecord['channel'],
    status: String(r.status) as CampaignRecord['status'],
    budget: Number(r.budget),
    discountPercent: Number(r.discount_percent ?? 10),
    audienceSize: Number(r.audience_size),
    estimatedOpenRate: Number(r.estimated_open_rate),
    estimatedConversionRate: Number(r.estimated_conversion_rate),
    estimatedRevenue: Number(r.estimated_revenue),
    message: String(r.message),
    createdAt: String(r.created_at),
    launchDate: String(r.launch_date),
    endDate: String(r.end_date || r.launch_date),
  }));
}

export function getSettings(): AppSettings {
  const rows = db.prepare('SELECT key, value FROM settings').all() as Array<{
    key: string;
    value: string;
  }>;
  const map: Record<string, unknown> = {};
  for (const r of rows) {
    try {
      map[r.key] = JSON.parse(r.value);
    } catch {
      map[r.key] = r.value;
    }
  }
  return {
    platformName: String(map.platformName || 'RetailIQ Intelligence'),
    organization: String(map.organization || 'Retail Analytics Lab'),
    currency: (map.currency as AppSettings['currency']) || 'INR',
    activeThresholdDays: Number(map.activeThresholdDays) || 60,
    defaultClusters: Number(map.defaultClusters) || 6,
    notifyNewCustomer: map.notifyNewCustomer === undefined ? true : Boolean(map.notifyNewCustomer),
    notifyHighChurn: map.notifyHighChurn === undefined ? true : Boolean(map.notifyHighChurn),
    notifyHighValue: map.notifyHighValue === undefined ? true : Boolean(map.notifyHighValue),
    notifyDataset: map.notifyDataset === undefined ? true : Boolean(map.notifyDataset),
  };
}

export function saveSettings(next: Partial<AppSettings>): AppSettings {
  const current = getSettings();
  const merged: AppSettings = { ...current, ...next };
  const stmt = db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  );
  for (const [k, v] of Object.entries(merged)) {
    stmt.run(k, JSON.stringify(v));
  }
  return merged;
}

export function addNotification(
  type: NotificationRecord['type'],
  title: string,
  message: string,
  severity: NotificationRecord['severity'] = 'info'
): NotificationRecord {
  const now = new Date().toISOString();
  const res = db
    .prepare(
      'INSERT INTO notifications (type, title, message, severity, is_read, created_at) VALUES (?, ?, ?, ?, 0, ?)'
    )
    .run(type, title, message, severity, now);
  return {
    id: Number(res.lastInsertRowid),
    type,
    title,
    message,
    severity,
    isRead: false,
    createdAt: now,
  };
}

export function getAllNotifications(limit = 60): NotificationRecord[] {
  const rows = db
    .prepare('SELECT * FROM notifications ORDER BY id DESC LIMIT ?')
    .all(limit) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    type: String(r.type) as NotificationRecord['type'],
    title: String(r.title),
    message: String(r.message),
    severity: String(r.severity) as NotificationRecord['severity'],
    isRead: Number(r.is_read) === 1,
    createdAt: String(r.created_at),
  }));
}

export function getAllSavedMessages(): SavedMessageRecord[] {
  const rows = db.prepare('SELECT * FROM saved_messages ORDER BY id DESC').all() as Array<
    Record<string, unknown>
  >;
  return rows.map((r) => ({
    id: Number(r.id),
    title: String(r.title),
    channel: String(r.channel) as SavedMessageRecord['channel'],
    targetSegment: String(r.target_segment) as SegmentName,
    discountPercent: Number(r.discount_percent ?? 10),
    subject: String(r.subject || ''),
    body: String(r.body),
    source: (String(r.source) === 'ai' ? 'ai' : 'template') as 'ai' | 'template',
    createdAt: String(r.created_at),
  }));
}

export function seedProductCatalog(): void {
  const cnt = (db.prepare('SELECT COUNT(*) as cnt FROM products').get() as { cnt: number }).cnt;
  if (cnt > 0) return;

  const catalog: Array<Omit<ProductRecord, 'id'>> = [
    { sku: 'ELC-101', name: 'Wireless Noise-Canceling Headphones', category: 'Electronics', price: 189, marginPercent: 34, rating: 4.8, stock: 85, description: 'Adaptive ANC over-ear audio with 40-hour battery life.' },
    { sku: 'ELC-102', name: 'Smart Fitness Watch Pro', category: 'Electronics', price: 249, marginPercent: 32, rating: 4.7, stock: 64, description: 'AMOLED display with heart rate, SpO2, and sleep tracking.' },
    { sku: 'ELC-103', name: '4K Compact Action Camera', category: 'Electronics', price: 299, marginPercent: 30, rating: 4.6, stock: 42, description: 'Waterproof stabilized camera built for travel and vlogging.' },
    { sku: 'ELC-104', name: 'Portable Fast-Charge Power Bank', category: 'Electronics', price: 54, marginPercent: 45, rating: 4.5, stock: 210, description: '20,000 mAh PD USB-C slim charger for everyday carry.' },

    { sku: 'APR-201', name: 'Tailored Merino Blend Sweater', category: 'Apparel', price: 79, marginPercent: 52, rating: 4.7, stock: 120, description: 'Breathable fine-gauge knit suitable for year-round layering.' },
    { sku: 'APR-202', name: 'All-Weather Urban Jacket', category: 'Apparel', price: 145, marginPercent: 48, rating: 4.8, stock: 74, description: 'Water-resistant commuter shell with sealed seams.' },
    { sku: 'APR-203', name: 'Organic Cotton Essentials Tee Pack', category: 'Apparel', price: 48, marginPercent: 55, rating: 4.5, stock: 310, description: 'Three-pack pre-shrunk combed cotton crew tees.' },
    { sku: 'APR-204', name: 'Stretch Comfort Chinos', category: 'Apparel', price: 68, marginPercent: 50, rating: 4.6, stock: 145, description: 'Modern slim-straight trousers with 4-way stretch twill.' },

    { sku: 'HOM-301', name: 'Ceramic Espresso Maker Set', category: 'Home & Living', price: 165, marginPercent: 40, rating: 4.8, stock: 58, description: 'Compact barista brewer paired with two matte stoneware cups.' },
    { sku: 'HOM-302', name: 'Weighted Cooling Cotton Blanket', category: 'Home & Living', price: 112, marginPercent: 44, rating: 4.6, stock: 92, description: 'Breathable glass-bead blanket for deeper restorative sleep.' },
    { sku: 'HOM-303', name: 'Smart HEPA Air Purifier', category: 'Home & Living', price: 210, marginPercent: 36, rating: 4.7, stock: 48, description: 'Whisper-quiet bedroom filtration covering up to 450 sq ft.' },
    { sku: 'HOM-304', name: 'Minimalist Linen Cushion Trio', category: 'Home & Living', price: 58, marginPercent: 54, rating: 4.4, stock: 160, description: 'Removable stonewashed linen covers with recycled inserts.' },

    { sku: 'BTY-401', name: 'Vitamin C Brightening Serum', category: 'Beauty & Care', price: 42, marginPercent: 62, rating: 4.8, stock: 195, description: 'Dermatologist-tested antioxidant daily radiance formula.' },
    { sku: 'BTY-402', name: 'Botanical Hydration Gift Box', category: 'Beauty & Care', price: 76, marginPercent: 58, rating: 4.7, stock: 110, description: 'Cleanser, mist, and barrier moisturizer in recyclable box.' },
    { sku: 'BTY-403', name: 'Ionic Hair Styling Dryer', category: 'Beauty & Care', price: 129, marginPercent: 38, rating: 4.6, stock: 68, description: 'Fast low-heat drying engineered to reduce frizz.' },
    { sku: 'BTY-404', name: 'Mineral SPF 50 Daily Fluid', category: 'Beauty & Care', price: 28, marginPercent: 60, rating: 4.5, stock: 260, description: 'Sheer, non-greasy broad-spectrum protection for all skin tones.' },

    { sku: 'SPT-501', name: 'Adjustable Kettlebell Pro', category: 'Sports & Fitness', price: 138, marginPercent: 39, rating: 4.7, stock: 54, description: 'Space-saving dial adjustment from 5 to 20 kg.' },
    { sku: 'SPT-502', name: 'High-Grip Cork Yoga Mat', category: 'Sports & Fitness', price: 64, marginPercent: 50, rating: 4.8, stock: 140, description: 'Antimicrobial natural cork surface with alignment guides.' },
    { sku: 'SPT-503', name: 'Carbon Cushion Running Shoes', category: 'Sports & Fitness', price: 155, marginPercent: 42, rating: 4.6, stock: 88, description: 'Lightweight responsive foam designed for daily distance runs.' },
    { sku: 'SPT-504', name: 'Insulated Steel Sports Flask', category: 'Sports & Fitness', price: 32, marginPercent: 56, rating: 4.7, stock: 280, description: '1-liter double-wall vacuum bottle keeping drinks cold 24 hrs.' },

    { sku: 'GRC-601', name: 'Artisan Single-Origin Coffee Beans', category: 'Groceries', price: 22, marginPercent: 48, rating: 4.8, stock: 320, description: 'Medium-roast whole beans with cocoa and citrus notes.' },
    { sku: 'GRC-602', name: 'Organic Family Pantry Bundle', category: 'Groceries', price: 65, marginPercent: 35, rating: 4.6, stock: 150, description: 'Monthly staple pack of grains, cold-pressed oil, and spices.' },
    { sku: 'GRC-603', name: 'Roasted Nut & Seed Protein Mix', category: 'Groceries', price: 18, marginPercent: 50, rating: 4.5, stock: 410, description: 'Low-sugar energy snack pouch pack (12 × 50g).' },
    { sku: 'GRC-604', name: 'Cold-Pressed Extra Virgin Olive Oil', category: 'Groceries', price: 29, marginPercent: 42, rating: 4.7, stock: 190, description: 'First-harvest estate olive oil in UV-protected glass.' },
  ];

  const stmt = db.prepare(
    `INSERT OR IGNORE INTO products (sku, name, category, price, margin_percent, rating, stock, description)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const p of catalog) {
    stmt.run(p.sku, p.name, p.category, p.price, p.marginPercent, p.rating, p.stock, p.description);
  }
}

export function seedDemoUserAndNotifications(): void {
  const demoEmail = 'demo@retailiq.in';
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(demoEmail);
  if (!existing) {
    const passHash = hashPassword('Demo@1234');
    db.prepare(
      "INSERT INTO users (name, email, password_hash, role, auth_provider, avatar_url, created_at) VALUES (?, ?, ?, 'admin', 'local', '', ?)"
    ).run('Demo Presenter (Admin)', demoEmail, passHash, new Date().toISOString());
  }

  const notifCount = (db.prepare('SELECT COUNT(*) as cnt FROM notifications').get() as { cnt: number }).cnt;
  if (notifCount === 0) {
    addNotification(
      'segmentation_completed',
      'K-Means++ Segmentation Complete',
      '520 retail customer profiles were clustered into 6 RFM segments.',
      'success'
    );
    addNotification(
      'high_churn',
      'Churn Risk Alert Detected',
      'Review At-Risk and Inactive segments in Churn Prediction to launch retention campaigns.',
      'warning'
    );
    addNotification(
      'high_value',
      'High-Value Segment Active',
      'Top-tier customers account for the largest revenue share. Consider VIP early access offers.',
      'info'
    );
  }
}

function upgradeLegacySeedIfNeeded(): void {
  const row = db.prepare("SELECT value FROM settings WHERE key = 'datasetVersion'").get() as
    | { value: string }
    | undefined;
  const custCount = (db.prepare('SELECT COUNT(*) as cnt FROM customers').get() as { cnt: number }).cnt;
  if (!row && (custCount === 0 || custCount === 180)) {
    seedSyntheticDataset(true);
    // Update default currency to INR if migrating from old default seed
    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('currency', ?)").run(
      JSON.stringify('INR')
    );
  }
}

export function getUserCount(): number {
  const row = db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number };
  return row.cnt;
}

export function getAdminCount(): number {
  const row = db.prepare("SELECT COUNT(*) as cnt FROM users WHERE role = 'admin'").get() as {
    cnt: number;
  };
  return row.cnt;
}

export function listAllUsers(): SafeUser[] {
  const rows = db
    .prepare(
      'SELECT id, name, email, role, auth_provider, avatar_url, phone, linked_customer_id, created_at FROM users ORDER BY id ASC'
    )
    .all() as Array<{
    id: number;
    name: string;
    email: string;
    role: 'admin' | 'analyst' | 'customer';
    auth_provider: 'local' | 'google';
    avatar_url: string;
    phone?: string;
    linked_customer_id?: string;
    created_at: string;
  }>;
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    email: r.email,
    role: r.role,
    authProvider: r.auth_provider || 'local',
    avatarUrl: r.avatar_url || '',
    phone: r.phone || '',
    linkedCustomerId: r.linked_customer_id || '',
    createdAt: r.created_at,
  }));
}

initSchema();
seedSyntheticDataset(false);
upgradeLegacySeedIfNeeded();
seedProductCatalog();
seedDemoUserAndNotifications();
