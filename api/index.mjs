// server.ts
import "dotenv/config";
import crypto3 from "node:crypto";
import express from "express";
import fs2 from "node:fs";
import path2 from "node:path";
import { z as z2 } from "zod";

// server/db.ts
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
var SOURCE_DATA_DIR = path.resolve(process.cwd(), "data");
var IS_VERCEL = Boolean(process.env.VERCEL);
var DATA_DIR = IS_VERCEL ? "/tmp" : SOURCE_DATA_DIR;
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
var DB_PATH = path.join(DATA_DIR, "retail_intelligence.sqlite");
if (IS_VERCEL && !fs.existsSync(DB_PATH)) {
  const bundledDb = path.join(SOURCE_DATA_DIR, "retail_intelligence.sqlite");
  if (fs.existsSync(bundledDb)) {
    fs.copyFileSync(bundledDb, DB_PATH);
  }
}
var db = new DatabaseSync(DB_PATH);
db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");
function initSchema() {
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
  for (const sql of [
    "ALTER TABLE users ADD COLUMN auth_provider TEXT NOT NULL DEFAULT 'local'",
    "ALTER TABLE users ADD COLUMN avatar_url TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE campaigns ADD COLUMN end_date TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE campaigns ADD COLUMN discount_percent REAL NOT NULL DEFAULT 10",
    "ALTER TABLE customers ADD COLUMN first_purchase_date TEXT NOT NULL DEFAULT ''"
  ]) {
    try {
      db.exec(sql);
    } catch {
    }
  }
}
function createRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
var FIRST_NAMES = [
  "Aarav",
  "Maya",
  "Liam",
  "Sophia",
  "Noah",
  "Priya",
  "Ethan",
  "Elena",
  "Lucas",
  "Ananya",
  "Oliver",
  "Zara",
  "Marcus",
  "Isabella",
  "Rohan",
  "Chloe",
  "Daniel",
  "Nadia",
  "Arjun",
  "Hannah",
  "Benjamin",
  "Kavya",
  "Julian",
  "Amelia",
  "Mateo",
  "Sneha",
  "Caleb",
  "Freya",
  "Vikram",
  "Grace",
  "Henry",
  "Meera",
  "Sebastian",
  "Layla",
  "Aditya",
  "Clara",
  "Gabriel",
  "Tanya",
  "Samuel",
  "Aisha"
];
var LAST_NAMES = [
  "Patel",
  "Bennett",
  "Sharma",
  "Morales",
  "Kulkarni",
  "Carter",
  "Nair",
  "Hayes",
  "Verma",
  "Foster",
  "Reddy",
  "Collins",
  "Desai",
  "Brooks",
  "Iyer",
  "Reynolds",
  "Gupta",
  "Kim",
  "Mehta",
  "Chen",
  "Joshi",
  "Hughes",
  "Rao",
  "Stewart",
  "Kapoor",
  "Rivera",
  "Bhat",
  "Ward",
  "Singh",
  "Park",
  "Malhotra",
  "Evans"
];
var CITIES = [
  "New York",
  "San Francisco",
  "Chicago",
  "Austin",
  "Seattle",
  "Boston",
  "Denver",
  "Atlanta",
  "Miami",
  "Toronto"
];
var CATEGORIES = [
  "Electronics",
  "Apparel",
  "Home & Living",
  "Beauty & Care",
  "Sports & Fitness",
  "Groceries"
];
var CHANNELS = ["Web Store", "Mobile App", "Retail Store", "Marketplace"];
function formatIsoDate(date) {
  return date.toISOString().slice(0, 10);
}
function addDays(base, delta) {
  const d = new Date(base);
  d.setUTCDate(d.getUTCDate() + delta);
  return d;
}
function seedSyntheticDataset(force = false) {
  const countRow = db.prepare("SELECT COUNT(*) as cnt FROM customers").get();
  if (countRow.cnt > 0 && !force) {
    return { inserted: 0 };
  }
  const rng = createRng(20261225);
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const randRange = (min, max) => min + rng() * (max - min);
  const randInt = (min, max) => Math.floor(randRange(min, max + 1));
  const today = /* @__PURE__ */ new Date();
  today.setUTCHours(0, 0, 0, 0);
  const archetypes = [
    // High-Value Customers
    {
      count: 72,
      recency: [2, 22],
      frequency: [20, 40],
      spending: [5200, 12200],
      age: [28, 58],
      preferredCategories: ["Electronics", "Home & Living", "Apparel"]
    },
    // Loyal Customers
    {
      count: 102,
      recency: [5, 34],
      frequency: [14, 25],
      spending: [2300, 4900],
      age: [25, 54],
      preferredCategories: ["Apparel", "Beauty & Care", "Sports & Fitness", "Groceries"]
    },
    // New Customers
    {
      count: 82,
      recency: [1, 22],
      frequency: [1, 4],
      spending: [160, 980],
      age: [19, 36],
      preferredCategories: ["Apparel", "Beauty & Care", "Electronics"]
    },
    // Budget Customers
    {
      count: 108,
      recency: [18, 65],
      frequency: [5, 11],
      spending: [300, 1200],
      age: [21, 48],
      preferredCategories: ["Groceries", "Apparel", "Home & Living"]
    },
    // At-Risk Customers
    {
      count: 84,
      recency: [78, 158],
      frequency: [8, 19],
      spending: [1500, 4400],
      age: [30, 62],
      preferredCategories: ["Electronics", "Sports & Fitness", "Home & Living"]
    },
    // Inactive Customers
    {
      count: 72,
      recency: [185, 345],
      frequency: [1, 5],
      spending: [120, 820],
      age: [24, 65],
      preferredCategories: ["Groceries", "Home & Living", "Apparel"]
    }
  ];
  const usedIds = /* @__PURE__ */ new Set();
  db.exec("BEGIN TRANSACTION;");
  try {
    if (force) {
      db.exec("DELETE FROM customers; DELETE FROM transactions; DELETE FROM ml_runs;");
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
        const gender = rng() < 0.49 ? "Female" : rng() < 0.96 ? "Male" : "Non-binary";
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
        const txCount = Math.min(frequency, 8);
        let remaining = totalSpending;
        for (let t = 0; t < txCount; t++) {
          const isLast = t === txCount - 1;
          const amount = isLast ? Math.max(15, Math.round(remaining * 100) / 100) : Math.round(remaining / (txCount - t) * randRange(0.7, 1.3) * 100) / 100;
          remaining = Math.max(0, remaining - amount);
          const daysAgo = t === 0 ? recencyDays : Math.min(358, recencyDays + t * randInt(10, 42));
          const txDate = formatIsoDate(addDays(today, -daysAgo));
          const txCat = rng() < 0.7 ? primaryCategory : pick(CATEGORIES);
          insertTx.run(custId, amount, txCat, pick(CHANNELS), txDate);
        }
        totalInserted++;
      }
    }
    db.exec("COMMIT;");
    const campCount = db.prepare("SELECT COUNT(*) as cnt FROM campaigns").get();
    if (campCount.cnt === 0) {
      const insertCamp = db.prepare(`
        INSERT INTO campaigns (
          name, target_segment, channel, status, budget, discount_percent, audience_size,
          estimated_open_rate, estimated_conversion_rate, estimated_revenue,
          message, created_at, launch_date, end_date
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const nowStr = (/* @__PURE__ */ new Date()).toISOString();
      const seedCampaigns = [
        {
          name: "VIP Early Access Showcase",
          targetSegment: "High-Value Customers",
          channel: "Omnichannel",
          status: "Active",
          budget: 4500,
          discountPercent: 10,
          audienceSize: 72,
          estimatedOpenRate: 62.4,
          estimatedConversionRate: 18.5,
          estimatedRevenue: 44800,
          message: "Private preview: enjoy early access to our flagship seasonal collection with complimentary express delivery and dedicated concierge support.",
          launchDate: formatIsoDate(addDays(today, -6)),
          endDate: formatIsoDate(addDays(today, 14))
        },
        {
          name: "Loyalty Tier Bonus Points",
          targetSegment: "Loyal Customers",
          channel: "Email",
          status: "Active",
          budget: 2800,
          discountPercent: 12,
          audienceSize: 102,
          estimatedOpenRate: 51.2,
          estimatedConversionRate: 14.2,
          estimatedRevenue: 28200,
          message: "Thank you for shopping with us consistently! Earn double loyalty points on every order placed this week and unlock an exclusive member reward.",
          launchDate: formatIsoDate(addDays(today, -12)),
          endDate: formatIsoDate(addDays(today, 8))
        },
        {
          name: "Welcome First-Repeat Offer",
          targetSegment: "New Customers",
          channel: "Email",
          status: "Scheduled",
          budget: 1600,
          discountPercent: 15,
          audienceSize: 82,
          estimatedOpenRate: 44.8,
          estimatedConversionRate: 11,
          estimatedRevenue: 11900,
          message: "Welcome aboard! Take 15% off your next purchase and explore curated picks tailored to your favorite category.",
          launchDate: formatIsoDate(addDays(today, 4)),
          endDate: formatIsoDate(addDays(today, 25))
        },
        {
          name: "We Miss You Comeback Voucher",
          targetSegment: "At-Risk Customers",
          channel: "SMS",
          status: "Active",
          budget: 2200,
          discountPercent: 20,
          audienceSize: 84,
          estimatedOpenRate: 39.5,
          estimatedConversionRate: 9.8,
          estimatedRevenue: 18400,
          message: "It has been a while! Claim 20% off your comeback order and see what is new in your favorite department.",
          launchDate: formatIsoDate(addDays(today, -2)),
          endDate: formatIsoDate(addDays(today, 10))
        },
        {
          name: "Value Essentials Bundle Drive",
          targetSegment: "Budget Customers",
          channel: "Push Notification",
          status: "Completed",
          budget: 1200,
          discountPercent: 25,
          audienceSize: 108,
          estimatedOpenRate: 33.1,
          estimatedConversionRate: 8.6,
          estimatedRevenue: 9100,
          message: "Save up to 25% on everyday essentials bundles curated for maximum value this month.",
          launchDate: formatIsoDate(addDays(today, -24)),
          endDate: formatIsoDate(addDays(today, -4))
        }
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
    const defaultSettings = {
      platformName: "RetailIQ Intelligence",
      organization: "Retail Analytics Lab",
      currency: "INR",
      activeThresholdDays: 60,
      defaultClusters: 6,
      notifyNewCustomer: true,
      notifyHighChurn: true,
      notifyHighValue: true,
      notifyDataset: true
    };
    const upsertSetting = db.prepare(
      "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)"
    );
    for (const [k, v] of Object.entries(defaultSettings)) {
      upsertSetting.run(k, JSON.stringify(v));
    }
    db.prepare(
      "INSERT OR REPLACE INTO settings (key, value) VALUES ('datasetVersion', ?)"
    ).run(JSON.stringify("v2_520"));
    return { inserted: totalInserted };
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
}
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}
function verifyPassword(password, storedHash) {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(keyHex, "hex");
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}
var SESSION_SECRET = process.env.SESSION_SECRET || process.env.CLERK_SECRET_KEY || "retailiq-stateless-session-secret-2026";
function createSession(userId) {
  const now = /* @__PURE__ */ new Date();
  const expires = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1e3);
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, exp: expires.getTime() })
  ).toString("base64url");
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
  const token = `v1.${payload}.${sig}`;
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  try {
    db.prepare(
      "INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)"
    ).run(tokenHash, userId, expires.toISOString(), now.toISOString());
  } catch {
  }
  return token;
}
function getUserByToken(token) {
  if (token.startsWith("v1.")) {
    const parts = token.split(".");
    if (parts.length === 3) {
      const [, payload, sig] = parts;
      const expected = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
      if (sig === expected) {
        try {
          const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
          if (decoded.uid && decoded.exp && decoded.exp > Date.now()) {
            const u = db.prepare(
              "SELECT id, name, email, role, auth_provider, avatar_url, phone, linked_customer_id, created_at FROM users WHERE id = ?"
            ).get(decoded.uid);
            if (u) {
              return {
                id: u.id,
                name: u.name,
                email: u.email,
                role: u.role,
                authProvider: u.auth_provider,
                avatarUrl: u.avatar_url,
                phone: u.phone || "",
                linkedCustomerId: u.linked_customer_id || "",
                createdAt: u.created_at
              };
            }
          }
        } catch {
        }
      }
    }
  }
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const row = db.prepare(
    `SELECT u.id, u.name, u.email, u.role, u.auth_provider, u.avatar_url, u.phone, u.linked_customer_id, u.created_at, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
  ).get(tokenHash);
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
    return null;
  }
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    authProvider: row.auth_provider || "local",
    avatarUrl: row.avatar_url || "",
    phone: row.phone || "",
    linkedCustomerId: row.linked_customer_id || "",
    createdAt: row.created_at
  };
}
function deleteSession(token) {
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
}
function mapCustomerRow(row) {
  const created = String(row.created_at);
  return {
    id: Number(row.id),
    customerId: String(row.customer_id),
    name: String(row.name),
    email: String(row.email || ""),
    age: Number(row.age),
    gender: String(row.gender || "Unspecified"),
    city: String(row.city || "Unknown"),
    purchaseFrequency: Number(row.purchase_frequency),
    totalSpending: Number(row.total_spending),
    lastPurchaseDate: String(row.last_purchase_date),
    firstPurchaseDate: String(row.first_purchase_date || created),
    productCategory: String(row.product_category),
    segment: String(row.segment),
    clusterIndex: Number(row.cluster_index),
    recencyDays: Number(row.recency_days),
    rScore: Number(row.r_score),
    fScore: Number(row.f_score),
    mScore: Number(row.m_score),
    rfmScore: String(row.rfm_score),
    engagementScore: Number(row.engagement_score),
    createdAt: created
  };
}
function getAllCustomers() {
  const rows = db.prepare("SELECT * FROM customers ORDER BY total_spending DESC").all();
  return rows.map(mapCustomerRow);
}
function getAllProducts() {
  const rows = db.prepare("SELECT * FROM products ORDER BY category ASC, rating DESC").all();
  return rows.map((r) => ({
    id: Number(r.id),
    sku: String(r.sku),
    name: String(r.name),
    category: String(r.category),
    price: Number(r.price),
    marginPercent: Number(r.margin_percent),
    rating: Number(r.rating),
    stock: Number(r.stock),
    description: String(r.description || "")
  }));
}
function getAllTransactions() {
  const rows = db.prepare(
    `SELECT t.id, t.customer_id, COALESCE(c.name, t.customer_id) as customer_name,
              t.amount, t.product_category, t.channel, t.transaction_date
       FROM transactions t
       LEFT JOIN customers c ON c.customer_id = t.customer_id
       ORDER BY t.transaction_date DESC`
  ).all();
  return rows.map((r) => ({
    id: Number(r.id),
    customerId: String(r.customer_id),
    customerName: String(r.customer_name),
    amount: Number(r.amount),
    productCategory: String(r.product_category),
    channel: String(r.channel),
    transactionDate: String(r.transaction_date)
  }));
}
function getAllCampaigns() {
  const rows = db.prepare("SELECT * FROM campaigns ORDER BY id DESC").all();
  return rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    targetSegment: String(r.target_segment),
    channel: String(r.channel),
    status: String(r.status),
    budget: Number(r.budget),
    discountPercent: Number(r.discount_percent ?? 10),
    audienceSize: Number(r.audience_size),
    estimatedOpenRate: Number(r.estimated_open_rate),
    estimatedConversionRate: Number(r.estimated_conversion_rate),
    estimatedRevenue: Number(r.estimated_revenue),
    message: String(r.message),
    createdAt: String(r.created_at),
    launchDate: String(r.launch_date),
    endDate: String(r.end_date || r.launch_date)
  }));
}
function getSettings() {
  const rows = db.prepare("SELECT key, value FROM settings").all();
  const map = {};
  for (const r of rows) {
    try {
      map[r.key] = JSON.parse(r.value);
    } catch {
      map[r.key] = r.value;
    }
  }
  return {
    platformName: String(map.platformName || "RetailIQ Intelligence"),
    organization: String(map.organization || "Retail Analytics Lab"),
    currency: map.currency || "INR",
    activeThresholdDays: Number(map.activeThresholdDays) || 60,
    defaultClusters: Number(map.defaultClusters) || 6,
    notifyNewCustomer: map.notifyNewCustomer === void 0 ? true : Boolean(map.notifyNewCustomer),
    notifyHighChurn: map.notifyHighChurn === void 0 ? true : Boolean(map.notifyHighChurn),
    notifyHighValue: map.notifyHighValue === void 0 ? true : Boolean(map.notifyHighValue),
    notifyDataset: map.notifyDataset === void 0 ? true : Boolean(map.notifyDataset)
  };
}
function saveSettings(next) {
  const current = getSettings();
  const merged = { ...current, ...next };
  const stmt = db.prepare(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  );
  for (const [k, v] of Object.entries(merged)) {
    stmt.run(k, JSON.stringify(v));
  }
  return merged;
}
function addNotification(type, title, message, severity = "info") {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const res = db.prepare(
    "INSERT INTO notifications (type, title, message, severity, is_read, created_at) VALUES (?, ?, ?, ?, 0, ?)"
  ).run(type, title, message, severity, now);
  return {
    id: Number(res.lastInsertRowid),
    type,
    title,
    message,
    severity,
    isRead: false,
    createdAt: now
  };
}
function getAllNotifications(limit = 60) {
  const rows = db.prepare("SELECT * FROM notifications ORDER BY id DESC LIMIT ?").all(limit);
  return rows.map((r) => ({
    id: Number(r.id),
    type: String(r.type),
    title: String(r.title),
    message: String(r.message),
    severity: String(r.severity),
    isRead: Number(r.is_read) === 1,
    createdAt: String(r.created_at)
  }));
}
function getAllSavedMessages() {
  const rows = db.prepare("SELECT * FROM saved_messages ORDER BY id DESC").all();
  return rows.map((r) => ({
    id: Number(r.id),
    title: String(r.title),
    channel: String(r.channel),
    targetSegment: String(r.target_segment),
    discountPercent: Number(r.discount_percent ?? 10),
    subject: String(r.subject || ""),
    body: String(r.body),
    source: String(r.source) === "ai" ? "ai" : "template",
    createdAt: String(r.created_at)
  }));
}
function seedProductCatalog() {
  const cnt = db.prepare("SELECT COUNT(*) as cnt FROM products").get().cnt;
  if (cnt > 0) return;
  const catalog = [
    { sku: "ELC-101", name: "Wireless Noise-Canceling Headphones", category: "Electronics", price: 189, marginPercent: 34, rating: 4.8, stock: 85, description: "Adaptive ANC over-ear audio with 40-hour battery life." },
    { sku: "ELC-102", name: "Smart Fitness Watch Pro", category: "Electronics", price: 249, marginPercent: 32, rating: 4.7, stock: 64, description: "AMOLED display with heart rate, SpO2, and sleep tracking." },
    { sku: "ELC-103", name: "4K Compact Action Camera", category: "Electronics", price: 299, marginPercent: 30, rating: 4.6, stock: 42, description: "Waterproof stabilized camera built for travel and vlogging." },
    { sku: "ELC-104", name: "Portable Fast-Charge Power Bank", category: "Electronics", price: 54, marginPercent: 45, rating: 4.5, stock: 210, description: "20,000 mAh PD USB-C slim charger for everyday carry." },
    { sku: "APR-201", name: "Tailored Merino Blend Sweater", category: "Apparel", price: 79, marginPercent: 52, rating: 4.7, stock: 120, description: "Breathable fine-gauge knit suitable for year-round layering." },
    { sku: "APR-202", name: "All-Weather Urban Jacket", category: "Apparel", price: 145, marginPercent: 48, rating: 4.8, stock: 74, description: "Water-resistant commuter shell with sealed seams." },
    { sku: "APR-203", name: "Organic Cotton Essentials Tee Pack", category: "Apparel", price: 48, marginPercent: 55, rating: 4.5, stock: 310, description: "Three-pack pre-shrunk combed cotton crew tees." },
    { sku: "APR-204", name: "Stretch Comfort Chinos", category: "Apparel", price: 68, marginPercent: 50, rating: 4.6, stock: 145, description: "Modern slim-straight trousers with 4-way stretch twill." },
    { sku: "HOM-301", name: "Ceramic Espresso Maker Set", category: "Home & Living", price: 165, marginPercent: 40, rating: 4.8, stock: 58, description: "Compact barista brewer paired with two matte stoneware cups." },
    { sku: "HOM-302", name: "Weighted Cooling Cotton Blanket", category: "Home & Living", price: 112, marginPercent: 44, rating: 4.6, stock: 92, description: "Breathable glass-bead blanket for deeper restorative sleep." },
    { sku: "HOM-303", name: "Smart HEPA Air Purifier", category: "Home & Living", price: 210, marginPercent: 36, rating: 4.7, stock: 48, description: "Whisper-quiet bedroom filtration covering up to 450 sq ft." },
    { sku: "HOM-304", name: "Minimalist Linen Cushion Trio", category: "Home & Living", price: 58, marginPercent: 54, rating: 4.4, stock: 160, description: "Removable stonewashed linen covers with recycled inserts." },
    { sku: "BTY-401", name: "Vitamin C Brightening Serum", category: "Beauty & Care", price: 42, marginPercent: 62, rating: 4.8, stock: 195, description: "Dermatologist-tested antioxidant daily radiance formula." },
    { sku: "BTY-402", name: "Botanical Hydration Gift Box", category: "Beauty & Care", price: 76, marginPercent: 58, rating: 4.7, stock: 110, description: "Cleanser, mist, and barrier moisturizer in recyclable box." },
    { sku: "BTY-403", name: "Ionic Hair Styling Dryer", category: "Beauty & Care", price: 129, marginPercent: 38, rating: 4.6, stock: 68, description: "Fast low-heat drying engineered to reduce frizz." },
    { sku: "BTY-404", name: "Mineral SPF 50 Daily Fluid", category: "Beauty & Care", price: 28, marginPercent: 60, rating: 4.5, stock: 260, description: "Sheer, non-greasy broad-spectrum protection for all skin tones." },
    { sku: "SPT-501", name: "Adjustable Kettlebell Pro", category: "Sports & Fitness", price: 138, marginPercent: 39, rating: 4.7, stock: 54, description: "Space-saving dial adjustment from 5 to 20 kg." },
    { sku: "SPT-502", name: "High-Grip Cork Yoga Mat", category: "Sports & Fitness", price: 64, marginPercent: 50, rating: 4.8, stock: 140, description: "Antimicrobial natural cork surface with alignment guides." },
    { sku: "SPT-503", name: "Carbon Cushion Running Shoes", category: "Sports & Fitness", price: 155, marginPercent: 42, rating: 4.6, stock: 88, description: "Lightweight responsive foam designed for daily distance runs." },
    { sku: "SPT-504", name: "Insulated Steel Sports Flask", category: "Sports & Fitness", price: 32, marginPercent: 56, rating: 4.7, stock: 280, description: "1-liter double-wall vacuum bottle keeping drinks cold 24 hrs." },
    { sku: "GRC-601", name: "Artisan Single-Origin Coffee Beans", category: "Groceries", price: 22, marginPercent: 48, rating: 4.8, stock: 320, description: "Medium-roast whole beans with cocoa and citrus notes." },
    { sku: "GRC-602", name: "Organic Family Pantry Bundle", category: "Groceries", price: 65, marginPercent: 35, rating: 4.6, stock: 150, description: "Monthly staple pack of grains, cold-pressed oil, and spices." },
    { sku: "GRC-603", name: "Roasted Nut & Seed Protein Mix", category: "Groceries", price: 18, marginPercent: 50, rating: 4.5, stock: 410, description: "Low-sugar energy snack pouch pack (12 \xD7 50g)." },
    { sku: "GRC-604", name: "Cold-Pressed Extra Virgin Olive Oil", category: "Groceries", price: 29, marginPercent: 42, rating: 4.7, stock: 190, description: "First-harvest estate olive oil in UV-protected glass." }
  ];
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO products (sku, name, category, price, margin_percent, rating, stock, description)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const p of catalog) {
    stmt.run(p.sku, p.name, p.category, p.price, p.marginPercent, p.rating, p.stock, p.description);
  }
}
function seedDemoUserAndNotifications() {
  const demoEmail = "demo@retailiq.in";
  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(demoEmail);
  if (!existing) {
    const passHash = hashPassword("Demo@1234");
    db.prepare(
      "INSERT INTO users (name, email, password_hash, role, auth_provider, avatar_url, created_at) VALUES (?, ?, ?, 'admin', 'local', '', ?)"
    ).run("Demo Presenter (Admin)", demoEmail, passHash, (/* @__PURE__ */ new Date()).toISOString());
  }
  const notifCount = db.prepare("SELECT COUNT(*) as cnt FROM notifications").get().cnt;
  if (notifCount === 0) {
    addNotification(
      "segmentation_completed",
      "K-Means++ Segmentation Complete",
      "520 retail customer profiles were clustered into 6 RFM segments.",
      "success"
    );
    addNotification(
      "high_churn",
      "Churn Risk Alert Detected",
      "Review At-Risk and Inactive segments in Churn Prediction to launch retention campaigns.",
      "warning"
    );
    addNotification(
      "high_value",
      "High-Value Segment Active",
      "Top-tier customers account for the largest revenue share. Consider VIP early access offers.",
      "info"
    );
  }
}
function upgradeLegacySeedIfNeeded() {
  const row = db.prepare("SELECT value FROM settings WHERE key = 'datasetVersion'").get();
  const custCount = db.prepare("SELECT COUNT(*) as cnt FROM customers").get().cnt;
  if (!row && (custCount === 0 || custCount === 180)) {
    seedSyntheticDataset(true);
    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('currency', ?)").run(
      JSON.stringify("INR")
    );
  }
}
function getUserCount() {
  const row = db.prepare("SELECT COUNT(*) as cnt FROM users").get();
  return row.cnt;
}
function getAdminCount() {
  const row = db.prepare("SELECT COUNT(*) as cnt FROM users WHERE role = 'admin'").get();
  return row.cnt;
}
function listAllUsers() {
  const rows = db.prepare(
    "SELECT id, name, email, role, auth_provider, avatar_url, phone, linked_customer_id, created_at FROM users ORDER BY id ASC"
  ).all();
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    email: r.email,
    role: r.role,
    authProvider: r.auth_provider || "local",
    avatarUrl: r.avatar_url || "",
    phone: r.phone || "",
    linkedCustomerId: r.linked_customer_id || "",
    createdAt: r.created_at
  }));
}
initSchema();
seedSyntheticDataset(false);
upgradeLegacySeedIfNeeded();
seedProductCatalog();
seedDemoUserAndNotifications();

// server/gemini.ts
import { GoogleGenAI } from "@google/genai";
function getClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err = new Error(
      "GEMINI_API_KEY is not configured. Please add it in Settings > Secrets to enable AI-generated suggestions."
    );
    err.status = 503;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } }
  });
}
async function generateCampaignSuggestions(input) {
  const ai = getClient();
  const prompt = `Generate a high-converting retail marketing campaign message tailored to this real customer segment:
- Segment: ${input.segment}
- Audience Size: ${input.customerCount} customers
- Preferred Channel: ${input.channel}
- Top Product Category: ${input.topCategory}
- Average Total Spending: $${input.avgSpending}
- Average Purchase Frequency: ${input.avgFrequency} orders
- Average Days Since Last Purchase: ${input.avgRecencyDays} days
- Campaign Goal: ${input.goal || "Increase retention and incremental revenue"}

Return a single JSON object with concise, authentic copy suited for ${input.channel} (no placeholder brackets like [Name], ready to send).`;
  const interaction = await ai.interactions.create({
    model: "gemini-helium",
    input: prompt,
    system_instruction: "You are an experienced retail CRM and marketing strategist. Write crisp, persuasive, jargon-free promotional messages grounded in the supplied customer metrics.",
    store: false,
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: {
        type: "object",
        properties: {
          headline: { type: "string" },
          subjectLine: { type: "string" },
          message: { type: "string" },
          callToAction: { type: "string" },
          rationale: { type: "string" }
        },
        required: ["headline", "subjectLine", "message", "callToAction", "rationale"]
      }
    }
  });
  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error("AI returned an empty response. Please try again.");
  }
  return JSON.parse(raw);
}
async function generateBehaviorBrief(summary) {
  const ai = getClient();
  const prompt = `Analyze this live retail customer segmentation snapshot and produce an executive marketing intelligence briefing:
- Total Customers: ${summary.totalCustomers}
- Total Revenue: $${summary.totalRevenue}
- Active Rate: ${summary.activeRate}%
- K-Means Silhouette Score: ${summary.silhouetteScore}
- Segments:
${summary.clusters.map(
    (c) => `  * ${c.segment}: ${c.count} customers, $${c.totalRevenue} revenue, avg ${c.avgRecencyDays} days recency, top category ${c.topCategory}`
  ).join("\n")}

Return JSON with a concise executiveSummary (2-3 sentences), 3 specific keyOpportunities, and 2 riskAlerts referencing the actual segment numbers above.`;
  const interaction = await ai.interactions.create({
    model: "gemini-helium",
    input: prompt,
    system_instruction: "You are a retail data scientist writing an actionable briefing for store leadership. Reference the exact numbers provided and avoid filler.",
    store: false,
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: {
        type: "object",
        properties: {
          executiveSummary: { type: "string" },
          keyOpportunities: {
            type: "array",
            items: { type: "string" }
          },
          riskAlerts: {
            type: "array",
            items: { type: "string" }
          }
        },
        required: ["executiveSummary", "keyOpportunities", "riskAlerts"]
      }
    }
  });
  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error("AI returned an empty briefing. Please try again.");
  }
  return JSON.parse(raw);
}
async function generateCustomPromoMessage(input) {
  const ai = getClient();
  const prompt = `Write a ready-to-send promotional marketing message with these exact specs:
- Message Type / Channel: ${input.channel}
- Target Customer Segment: ${input.targetSegment}
- Discount / Offer: ${input.discountPercent}% off
- Favorite Category: ${input.topCategory}
- Average Customer Spending: $${input.avgSpending}
- Goal: ${input.goal || "Boost repeat orders and retention"}
Avoid placeholder brackets like [Name]. Keep SMS under 160 chars if SMS.`;
  const interaction = await ai.interactions.create({
    model: "gemini-helium",
    input: prompt,
    system_instruction: "You are an expert retail copywriter. Produce natural, persuasive, conversion-ready retail marketing copy.",
    store: false,
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: {
        type: "object",
        properties: {
          subject: { type: "string" },
          body: { type: "string" },
          callToAction: { type: "string" }
        },
        required: ["subject", "body", "callToAction"]
      }
    }
  });
  const raw = interaction.output_text?.trim();
  if (!raw) throw new Error("AI returned an empty message.");
  return JSON.parse(raw);
}
async function answerAnalyticsChatQuestion(question, verifiedContext) {
  const ai = getClient();
  const prompt = `User Question: ${question}

VERIFIED LIVE DATABASE SNAPSHOT (use ONLY these exact numbers \u2014 never invent statistics):
${JSON.stringify(verifiedContext, null, 2)}

Note: If currency is INR, multiply USD base numbers by 84 and format with \u20B9. Answer concisely in 2-5 crisp sentences or short bullet points.`;
  const interaction = await ai.interactions.create({
    model: "gemini-helium",
    input: prompt,
    system_instruction: "You are a retail analytics assistant. Strictly ground every figure in the supplied verified database snapshot. Never hallucinate numbers.",
    store: false
  });
  const raw = interaction.output_text?.trim();
  if (!raw) throw new Error("AI returned an empty response.");
  return raw;
}

// server/types.ts
var SEGMENT_ORDER = [
  "High-Value Customers",
  "Loyal Customers",
  "New Customers",
  "Budget Customers",
  "At-Risk Customers",
  "Inactive Customers"
];
var SEGMENT_COLORS = {
  "High-Value Customers": "#6D28D9",
  "Loyal Customers": "#14B8A6",
  "New Customers": "#2563EB",
  "Budget Customers": "#0EA5E9",
  "At-Risk Customers": "#D97706",
  "Inactive Customers": "#64748B"
};

// server/ml.ts
function deterministicRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = s + 1831565813 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function sqDist(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return dx * dx + dy * dy + dz * dz;
}
function euclidean(a, b) {
  return Math.sqrt(sqDist(a, b));
}
function calcRecencyDays(lastPurchaseDate, referenceDate) {
  const parsed = /* @__PURE__ */ new Date(`${lastPurchaseDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return 180;
  const diffMs = referenceDate.getTime() - parsed.getTime();
  return Math.max(0, Math.round(diffMs / 864e5));
}
function computeQuintileScores(values, invert = false) {
  const n = values.length;
  if (n === 0) return [];
  const indexed = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const scores = new Array(n);
  for (let rank = 0; rank < n; rank++) {
    const pct = (rank + 0.5) / n;
    let score = Math.min(5, Math.max(1, Math.ceil(pct * 5)));
    if (invert) score = 6 - score;
    scores[indexed[rank].i] = score;
  }
  return scores;
}
function standardize(values) {
  const n = values.length;
  if (n === 0) return { scaled: [], mean: 0, std: 1 };
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / n;
  const std = Math.sqrt(variance) || 1;
  return {
    scaled: values.map((v) => (v - mean) / std),
    mean,
    std
  };
}
function kMeansPlusPlus(points, k, seed = 42, maxIter = 100) {
  const n = points.length;
  const actualK = Math.max(1, Math.min(k, n));
  const rng = deterministicRng(seed);
  const centroids = [{ ...points[Math.floor(rng() * n)] }];
  while (centroids.length < actualK) {
    const distances = points.map((p) => {
      let minD = Infinity;
      for (const c of centroids) {
        const d = sqDist(p, c);
        if (d < minD) minD = d;
      }
      return minD;
    });
    const total = distances.reduce((a, b) => a + b, 0);
    if (total === 0) {
      centroids.push({ ...points[centroids.length % n] });
      continue;
    }
    let threshold = rng() * total;
    let chosen = 0;
    for (let i = 0; i < n; i++) {
      threshold -= distances[i];
      if (threshold <= 0) {
        chosen = i;
        break;
      }
    }
    centroids.push({ ...points[chosen] });
  }
  let assignments = new Array(n).fill(0);
  let iterations = 0;
  for (let iter = 0; iter < maxIter; iter++) {
    iterations = iter + 1;
    let changed = false;
    for (let i = 0; i < n; i++) {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let c = 0; c < actualK; c++) {
        const d = sqDist(points[i], centroids[c]);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = c;
        }
      }
      if (assignments[i] !== bestIdx) {
        assignments[i] = bestIdx;
        changed = true;
      }
    }
    const sums = Array.from({ length: actualK }, () => ({ x: 0, y: 0, z: 0, count: 0 }));
    for (let i = 0; i < n; i++) {
      const a = assignments[i];
      sums[a].x += points[i].x;
      sums[a].y += points[i].y;
      sums[a].z += points[i].z;
      sums[a].count += 1;
    }
    for (let c = 0; c < actualK; c++) {
      if (sums[c].count > 0) {
        centroids[c] = {
          x: sums[c].x / sums[c].count,
          y: sums[c].y / sums[c].count,
          z: sums[c].z / sums[c].count
        };
      } else {
        let farIdx = 0;
        let farDist = -1;
        for (let i = 0; i < n; i++) {
          const d = sqDist(points[i], centroids[assignments[i]]);
          if (d > farDist) {
            farDist = d;
            farIdx = i;
          }
        }
        centroids[c] = { ...points[farIdx] };
        changed = true;
      }
    }
    if (!changed) break;
  }
  let wcss = 0;
  for (let i = 0; i < n; i++) {
    wcss += sqDist(points[i], centroids[assignments[i]]);
  }
  return { assignments, centroids, wcss, iterations };
}
function computeSilhouetteScore(points, assignments, k) {
  const n = points.length;
  if (n < 3 || k < 2) return 0;
  let totalScore = 0;
  let valid = 0;
  const clusterIndices = Array.from({ length: k }, () => []);
  for (let i = 0; i < n; i++) clusterIndices[assignments[i]].push(i);
  for (let i = 0; i < n; i++) {
    const myCluster = assignments[i];
    const peers = clusterIndices[myCluster];
    if (peers.length <= 1) continue;
    let aSum = 0;
    for (const j of peers) {
      if (i !== j) aSum += euclidean(points[i], points[j]);
    }
    const a = aSum / (peers.length - 1);
    let b = Infinity;
    for (let c = 0; c < k; c++) {
      if (c === myCluster || clusterIndices[c].length === 0) continue;
      let bSum = 0;
      for (const j of clusterIndices[c]) bSum += euclidean(points[i], points[j]);
      const avgD = bSum / clusterIndices[c].length;
      if (avgD < b) b = avgD;
    }
    if (!Number.isFinite(b)) continue;
    const s = (b - a) / Math.max(a, b, 1e-9);
    totalScore += s;
    valid++;
  }
  return valid > 0 ? Math.round(totalScore / valid * 1e3) / 1e3 : 0;
}
var SEGMENT_DESCRIPTIONS = {
  "High-Value Customers": "Top-tier revenue contributors with high purchase frequency, premium basket size, and very recent activity.",
  "Loyal Customers": "Consistent repeat shoppers generating dependable recurring revenue with strong engagement.",
  "New Customers": "Recently acquired buyers with low purchase count so far \u2014 high opportunity for onboarding and repeat conversion.",
  "Budget Customers": "Price-conscious shoppers making moderate-frequency, lower-ticket purchases across staple categories.",
  "At-Risk Customers": "Previously strong or frequent buyers whose recency gap has widened significantly \u2014 urgent retention priority.",
  "Inactive Customers": "Dormant accounts with long time since last transaction and low historical order velocity."
};
function assignSemanticLabels(centroids, rawStats) {
  const k = centroids.length;
  const labels = new Array(k);
  const unassigned = new Set(Array.from({ length: k }, (_, i) => i));
  if (k === 6) {
    const pickBest = (scoreFn) => {
      let bestIdx = -1;
      let bestScore = -Infinity;
      for (const idx of unassigned) {
        const s = scoreFn(idx);
        if (s > bestScore) {
          bestScore = s;
          bestIdx = idx;
        }
      }
      unassigned.delete(bestIdx);
      return bestIdx;
    };
    const hv = pickBest((i) => centroids[i].z * 1.4 + centroids[i].y * 0.9 - centroids[i].x * 0.6);
    labels[hv] = "High-Value Customers";
    const inactive = pickBest((i) => centroids[i].x * 1.3 - centroids[i].z * 0.7 - centroids[i].y * 0.7);
    labels[inactive] = "Inactive Customers";
    const atRisk = pickBest((i) => centroids[i].x * 1.1 + centroids[i].z * 0.6 + centroids[i].y * 0.4);
    labels[atRisk] = "At-Risk Customers";
    const loyal = pickBest((i) => centroids[i].y * 1.3 + centroids[i].z * 0.5 - centroids[i].x * 0.7);
    labels[loyal] = "Loyal Customers";
    const newest = pickBest((i) => -centroids[i].x * 1.3 - centroids[i].y * 0.8);
    labels[newest] = "New Customers";
    const remaining = [...unassigned][0];
    labels[remaining] = "Budget Customers";
    return labels;
  }
  const used = /* @__PURE__ */ new Set();
  const ordered = Array.from({ length: k }, (_, i) => i).sort(
    (a, b) => centroids[b].z + centroids[b].y - (centroids[a].z + centroids[a].y)
  );
  for (const idx of ordered) {
    const c = centroids[idx];
    const r = rawStats[idx];
    let seg;
    if (c.z >= 0.65 && c.y >= 0.4 && c.x <= 0.3 && !used.has("High-Value Customers")) {
      seg = "High-Value Customers";
    } else if (c.x >= 0.9 && c.z <= -0.15) {
      seg = "Inactive Customers";
    } else if (c.x >= 0.35 && (r.avgSpend > 1e3 || c.y > -0.1)) {
      seg = "At-Risk Customers";
    } else if (c.x <= -0.25 && c.y <= -0.35) {
      seg = "New Customers";
    } else if (c.y >= 0.15 && c.x <= 0.1) {
      seg = "Loyal Customers";
    } else {
      seg = "Budget Customers";
    }
    labels[idx] = seg;
    used.add(seg);
  }
  return labels;
}
function runKMeansSegmentation(k = 6, persist = true) {
  const customers = getAllCustomers();
  const refDate = /* @__PURE__ */ new Date();
  refDate.setUTCHours(0, 0, 0, 0);
  const referenceDateStr = refDate.toISOString().slice(0, 10);
  if (customers.length === 0) {
    return {
      k,
      silhouetteScore: 0,
      inertiaWcss: 0,
      iterations: 0,
      runAt: (/* @__PURE__ */ new Date()).toISOString(),
      referenceDate: referenceDateStr,
      clusters: [],
      elbowCurve: [],
      scatterPoints: []
    };
  }
  const boundedK = Math.max(2, Math.min(8, Math.min(k, customers.length)));
  const recencies = customers.map((c) => calcRecencyDays(c.lastPurchaseDate, refDate));
  const frequencies = customers.map((c) => Math.max(1, c.purchaseFrequency));
  const spendings = customers.map((c) => Math.max(0, c.totalSpending));
  const rScores = computeQuintileScores(recencies, true);
  const fScores = computeQuintileScores(frequencies, false);
  const mScores = computeQuintileScores(spendings, false);
  const rStd = standardize(recencies.map((v) => Math.log1p(v)));
  const fStd = standardize(frequencies.map((v) => Math.log1p(v)));
  const mStd = standardize(spendings.map((v) => Math.log1p(v)));
  const points = customers.map((_, i) => ({
    x: rStd.scaled[i] * 1,
    y: fStd.scaled[i] * 1.05,
    z: mStd.scaled[i] * 1.15
  }));
  let best = kMeansPlusPlus(points, boundedK, 42);
  for (const seed of [7, 19, 101, 256]) {
    const candidate = kMeansPlusPlus(points, boundedK, seed);
    if (candidate.wcss < best.wcss) {
      best = candidate;
    }
  }
  const rawStats = Array.from({ length: boundedK }, () => ({
    count: 0,
    recencySum: 0,
    freqSum: 0,
    spendSum: 0,
    ageSum: 0,
    engSum: 0,
    catCounts: {}
  }));
  const engagementScores = customers.map((_, i) => {
    const score = (rScores[i] * 0.4 + fScores[i] * 0.35 + mScores[i] * 0.25) * 20;
    return Math.round(score * 10) / 10;
  });
  for (let i = 0; i < customers.length; i++) {
    const cIdx = best.assignments[i];
    const st = rawStats[cIdx];
    st.count++;
    st.recencySum += recencies[i];
    st.freqSum += frequencies[i];
    st.spendSum += spendings[i];
    st.ageSum += customers[i].age;
    st.engSum += engagementScores[i];
    const cat = customers[i].productCategory;
    st.catCounts[cat] = (st.catCounts[cat] || 0) + 1;
  }
  const labels = assignSemanticLabels(
    best.centroids,
    rawStats.map((s) => ({
      avgRecency: s.count ? s.recencySum / s.count : 0,
      avgFreq: s.count ? s.freqSum / s.count : 0,
      avgSpend: s.count ? s.spendSum / s.count : 0
    }))
  );
  if (persist) {
    db.exec("BEGIN TRANSACTION;");
    try {
      const updateStmt = db.prepare(`
        UPDATE customers
        SET segment = ?, cluster_index = ?, recency_days = ?,
            r_score = ?, f_score = ?, m_score = ?, rfm_score = ?, engagement_score = ?
        WHERE id = ?
      `);
      for (let i = 0; i < customers.length; i++) {
        const cIdx = best.assignments[i];
        const seg = labels[cIdx];
        const rfm = `${rScores[i]}${fScores[i]}${mScores[i]}`;
        updateStmt.run(
          seg,
          cIdx,
          recencies[i],
          rScores[i],
          fScores[i],
          mScores[i],
          rfm,
          engagementScores[i],
          customers[i].id
        );
      }
      db.prepare(
        "INSERT INTO ml_runs (k, silhouette_score, inertia_wcss, iterations, reference_date, run_at) VALUES (?, ?, ?, ?, ?, ?)"
      ).run(
        boundedK,
        computeSilhouetteScore(points, best.assignments, boundedK),
        Math.round(best.wcss * 100) / 100,
        best.iterations,
        referenceDateStr,
        (/* @__PURE__ */ new Date()).toISOString()
      );
      db.exec("COMMIT;");
    } catch (err) {
      db.exec("ROLLBACK;");
      throw err;
    }
  }
  const silhouetteScore = computeSilhouetteScore(points, best.assignments, boundedK);
  const maxElbowK = Math.min(8, customers.length);
  const elbowCurve = [];
  for (let ek = 2; ek <= maxElbowK; ek++) {
    const res = kMeansPlusPlus(points, ek, 42);
    elbowCurve.push({ k: ek, wcss: Math.round(res.wcss * 10) / 10 });
  }
  const clusters = rawStats.map((st, idx) => {
    const seg = labels[idx];
    const topCategory = Object.entries(st.catCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || "N/A";
    return {
      clusterIndex: idx,
      segment: seg,
      color: SEGMENT_COLORS[seg] || "#64748B",
      count: st.count,
      sharePercent: Math.round(st.count / customers.length * 1e3) / 10,
      avgRecencyDays: st.count ? Math.round(st.recencySum / st.count) : 0,
      avgFrequency: st.count ? Math.round(st.freqSum / st.count * 10) / 10 : 0,
      avgSpending: st.count ? Math.round(st.spendSum / st.count) : 0,
      totalRevenue: Math.round(st.spendSum * 100) / 100,
      topCategory,
      avgAge: st.count ? Math.round(st.ageSum / st.count) : 0,
      avgEngagement: st.count ? Math.round(st.engSum / st.count * 10) / 10 : 0,
      centroidScaled: {
        recency: Math.round(best.centroids[idx].x * 100) / 100,
        frequency: Math.round(best.centroids[idx].y * 100) / 100,
        monetary: Math.round(best.centroids[idx].z * 100) / 100
      },
      description: SEGMENT_DESCRIPTIONS[seg]
    };
  }).sort((a, b) => SEGMENT_ORDER.indexOf(a.segment) - SEGMENT_ORDER.indexOf(b.segment));
  const scatterPoints = customers.map((c, i) => {
    const seg = labels[best.assignments[i]];
    return {
      customerId: c.customerId,
      name: c.name,
      segment: seg,
      color: SEGMENT_COLORS[seg] || "#64748B",
      recencyDays: recencies[i],
      purchaseFrequency: frequencies[i],
      totalSpending: Math.round(spendings[i]),
      clusterIndex: best.assignments[i],
      productCategory: c.productCategory,
      rfmScore: `${rScores[i]}${fScores[i]}${mScores[i]}`
    };
  });
  return {
    k: boundedK,
    silhouetteScore,
    inertiaWcss: Math.round(best.wcss * 100) / 100,
    iterations: best.iterations,
    runAt: (/* @__PURE__ */ new Date()).toISOString(),
    referenceDate: referenceDateStr,
    clusters,
    elbowCurve,
    scatterPoints
  };
}
function buildDashboardAnalytics() {
  const settings = getSettings();
  const customers = getAllCustomers();
  const transactions = getAllTransactions();
  const segResult = runKMeansSegmentation(settings.defaultClusters, false);
  const segMap = /* @__PURE__ */ new Map();
  for (const sp of segResult.scatterPoints) {
    segMap.set(sp.customerId, sp.segment);
  }
  const totalCustomers = customers.length;
  const totalSales = customers.reduce((sum, c) => sum + c.purchaseFrequency, 0);
  const totalRevenue = Math.round(customers.reduce((sum, c) => sum + c.totalSpending, 0) * 100) / 100;
  const activeCustomers = customers.filter(
    (c) => c.recencyDays <= settings.activeThresholdDays
  ).length;
  const loyalCustomers = customers.filter(
    (c) => c.segment === "Loyal Customers" || c.segment === "High-Value Customers"
  ).length;
  const highValueCustomers = customers.filter((c) => c.segment === "High-Value Customers").length;
  const atRiskCustomers = customers.filter((c) => c.segment === "At-Risk Customers").length;
  const avgSpending = totalCustomers > 0 ? Math.round(totalRevenue / totalCustomers * 100) / 100 : 0;
  const churn = runChurnPrediction(false);
  const clv = computeClvAnalysis();
  const monthBuckets = /* @__PURE__ */ new Map();
  const now = /* @__PURE__ */ new Date();
  for (let i = 9; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = d.toISOString().slice(0, 7);
    const label = d.toLocaleString("en-US", { month: "short", timeZone: "UTC" });
    monthBuckets.set(key, { month: label, revenue: 0, orders: 0 });
  }
  for (const tx of transactions) {
    const key = tx.transactionDate.slice(0, 7);
    const bucket = monthBuckets.get(key);
    if (bucket) {
      bucket.revenue = Math.round((bucket.revenue + tx.amount) * 100) / 100;
      bucket.orders += 1;
    }
  }
  const monthlyTrend = [...monthBuckets.values()];
  const catMap = /* @__PURE__ */ new Map();
  for (const c of customers) {
    const existing = catMap.get(c.productCategory) || {
      category: c.productCategory,
      revenue: 0,
      orders: 0,
      customers: 0
    };
    existing.revenue = Math.round((existing.revenue + c.totalSpending) * 100) / 100;
    existing.orders += c.purchaseFrequency;
    existing.customers += 1;
    catMap.set(c.productCategory, existing);
  }
  const categoryBreakdown = [...catMap.values()].sort((a, b) => b.revenue - a.revenue);
  const spendingBands = [
    { band: "Low (<500)", count: customers.filter((c) => c.totalSpending < 500).length },
    {
      band: "Mid (500\u20132k)",
      count: customers.filter((c) => c.totalSpending >= 500 && c.totalSpending < 2e3).length
    },
    {
      band: "High (2k\u20135k)",
      count: customers.filter((c) => c.totalSpending >= 2e3 && c.totalSpending < 5e3).length
    },
    { band: "VIP (5k+)", count: customers.filter((c) => c.totalSpending >= 5e3).length }
  ];
  const topCustomers = customers.slice(0, 6).map((c) => ({
    customerId: c.customerId,
    name: c.name,
    productCategory: c.productCategory,
    purchaseFrequency: c.purchaseFrequency,
    totalSpending: c.totalSpending,
    segment: c.segment,
    rfmScore: c.rfmScore
  }));
  return {
    kpis: {
      totalCustomers,
      totalSales,
      totalRevenue,
      activeCustomers,
      activeRate: totalCustomers > 0 ? Math.round(activeCustomers / totalCustomers * 1e3) / 10 : 0,
      loyalCustomers,
      loyalRate: totalCustomers > 0 ? Math.round(loyalCustomers / totalCustomers * 1e3) / 10 : 0,
      highValueCustomers,
      atRiskCustomers,
      avgSpending,
      avgClv: clv.summary.avgClv,
      totalClv: clv.summary.totalClv,
      highChurnCount: churn.summary.highRiskCount,
      silhouetteScore: segResult.silhouetteScore
    },
    segmentDistribution: segResult.clusters.map((cl) => ({
      name: cl.segment,
      value: cl.count,
      revenue: cl.totalRevenue,
      avgSpending: cl.avgSpending,
      sharePercent: cl.sharePercent,
      color: cl.color
    })),
    churnDistribution: churn.distribution,
    spendingBands,
    monthlyTrend,
    categoryBreakdown,
    topCustomers,
    currency: settings.currency
  };
}
function buildBehaviorAnalytics() {
  const customers = getAllCustomers();
  const transactions = getAllTransactions();
  const rfmBuckets = [
    { range: "13-15 (Champions)", min: 13, max: 15, count: 0, revenue: 0 },
    { range: "10-12 (Strong)", min: 10, max: 12, count: 0, revenue: 0 },
    { range: "7-9 (Moderate)", min: 7, max: 9, count: 0, revenue: 0 },
    { range: "3-6 (Needs Focus)", min: 3, max: 6, count: 0, revenue: 0 }
  ];
  for (const c of customers) {
    const sum = c.rScore + c.fScore + c.mScore;
    const b = rfmBuckets.find((x) => sum >= x.min && sum <= x.max);
    if (b) {
      b.count += 1;
      b.revenue = Math.round((b.revenue + c.totalSpending) * 100) / 100;
    }
  }
  const freqBins = [
    { bin: "1-4 orders", min: 1, max: 4, count: 0 },
    { bin: "5-10 orders", min: 5, max: 10, count: 0 },
    { bin: "11-18 orders", min: 11, max: 18, count: 0 },
    { bin: "19-28 orders", min: 19, max: 28, count: 0 },
    { bin: "29+ orders", min: 29, max: 9999, count: 0 }
  ];
  for (const c of customers) {
    const b = freqBins.find((x) => c.purchaseFrequency >= x.min && c.purchaseFrequency <= x.max);
    if (b) b.count += 1;
  }
  const spendBins = [
    { bin: "<$500", min: 0, max: 499.99, count: 0 },
    { bin: "$500-$1.5k", min: 500, max: 1499.99, count: 0 },
    { bin: "$1.5k-$3k", min: 1500, max: 2999.99, count: 0 },
    { bin: "$3k-$6k", min: 3e3, max: 5999.99, count: 0 },
    { bin: "$6k+", min: 6e3, max: Infinity, count: 0 }
  ];
  for (const c of customers) {
    const b = spendBins.find((x) => c.totalSpending >= x.min && c.totalSpending <= x.max);
    if (b) b.count += 1;
  }
  const ageBins = [
    { group: "18-24", min: 18, max: 24, count: 0, spendSum: 0 },
    { group: "25-34", min: 25, max: 34, count: 0, spendSum: 0 },
    { group: "35-44", min: 35, max: 44, count: 0, spendSum: 0 },
    { group: "45-54", min: 45, max: 54, count: 0, spendSum: 0 },
    { group: "55+", min: 55, max: 120, count: 0, spendSum: 0 }
  ];
  for (const c of customers) {
    const b = ageBins.find((x) => c.age >= x.min && c.age <= x.max);
    if (b) {
      b.count += 1;
      b.spendSum += c.totalSpending;
    }
  }
  const channelMap = /* @__PURE__ */ new Map();
  for (const t of transactions) {
    const row = channelMap.get(t.channel) || { channel: t.channel, transactions: 0, revenue: 0 };
    row.transactions += 1;
    row.revenue = Math.round((row.revenue + t.amount) * 100) / 100;
    channelMap.set(t.channel, row);
  }
  const total = customers.length || 1;
  const retentionWindows = [
    { window: "30 days", days: 30 },
    { window: "60 days", days: 60 },
    { window: "90 days", days: 90 },
    { window: "180 days", days: 180 },
    { window: "365 days", days: 365 }
  ].map((w) => {
    const retained = customers.filter((c) => c.recencyDays <= w.days).length;
    return {
      window: w.window,
      customers: retained,
      retentionRate: Math.round(retained / total * 1e3) / 10
    };
  });
  const rfmGrid = [];
  for (let r = 1; r <= 5; r++) {
    for (let f = 1; f <= 5; f++) {
      const match = customers.filter((c) => c.rScore === r && c.fScore === f);
      const spendSum = match.reduce((s, c) => s + c.totalSpending, 0);
      rfmGrid.push({
        r,
        f,
        count: match.length,
        avgSpend: match.length ? Math.round(spendSum / match.length) : 0
      });
    }
  }
  const catStats = /* @__PURE__ */ new Map();
  for (const c of customers) {
    const row = catStats.get(c.productCategory) || {
      category: c.productCategory,
      count: 0,
      revenue: 0,
      avgEngagement: 0,
      engSum: 0
    };
    row.count += 1;
    row.revenue = Math.round((row.revenue + c.totalSpending) * 100) / 100;
    row.engSum += c.engagementScore;
    catStats.set(c.productCategory, row);
  }
  const favoriteCategories = [...catStats.values()].map((x) => ({
    category: x.category,
    customers: x.count,
    revenue: x.revenue,
    avgEngagement: Math.round(x.engSum / x.count * 10) / 10
  })).sort((a, b) => b.revenue - a.revenue);
  const avgEngagement = customers.length > 0 ? Math.round(customers.reduce((s, c) => s + c.engagementScore, 0) / customers.length * 10) / 10 : 0;
  const repeatRate = customers.length > 0 ? Math.round(customers.filter((c) => c.purchaseFrequency >= 2).length / customers.length * 1e3) / 10 : 0;
  const churnRiskCount = customers.filter((c) => c.recencyDays > 90).length;
  const seasonal = buildSeasonalPatterns();
  return {
    summary: {
      avgEngagement,
      repeatPurchaseRate: repeatRate,
      retention90Day: retentionWindows.find((w) => w.window === "90 days")?.retentionRate || 0,
      churnRiskCount
    },
    rfmBuckets,
    frequencyDistribution: freqBins,
    spendingDistribution: spendBins,
    ageAnalysis: ageBins.map((b) => ({
      group: b.group,
      customers: b.count,
      avgSpending: b.count ? Math.round(b.spendSum / b.count) : 0
    })),
    channelBreakdown: [...channelMap.values()].sort((a, b) => b.revenue - a.revenue),
    retentionWindows,
    rfmGrid,
    favoriteCategories,
    seasonalPatterns: seasonal.seasonalSummary,
    monthlySeasonality: seasonal.monthlySeasonality,
    recentTransactions: transactions.slice(0, 25)
  };
}
function buildMarketingIntelligence() {
  const seg = runKMeansSegmentation(getSettings().defaultClusters, false);
  const playbooks = {
    "High-Value Customers": {
      strategyTitle: "VIP Concierge & Premium Early Access",
      primaryChannel: "Omnichannel",
      recommendedOffer: "Exclusive early product drops, complimentary express shipping & private events",
      objective: "Maximize lifetime value and advocacy without eroding margin via heavy discounts",
      priority: "High",
      estimatedOpenRate: 62,
      estimatedConversionRate: 18.5,
      actions: [
        "Launch invite-only seasonal previews 48 hours ahead of public release",
        "Assign priority customer support and free white-glove returns",
        "Offer tiered experiential perks instead of percentage-off coupons"
      ],
      sampleMessage: "As one of our top members, enjoy 48-hour early access to our newest arrivals with complimentary express shipping."
    },
    "Loyal Customers": {
      strategyTitle: "Tiered Loyalty Rewards & Referral Loops",
      primaryChannel: "Email",
      recommendedOffer: "Double points weekend, member-only bundles & give-$20/get-$20 referrals",
      objective: "Elevate repeat cadence and convert dependable buyers into High-Value champions",
      priority: "High",
      estimatedOpenRate: 51,
      estimatedConversionRate: 14,
      actions: [
        "Trigger milestone reward badges after every 5th order",
        "Cross-sell complementary items from adjacent top categories",
        "Introduce referral incentives tailored to their favorite product line"
      ],
      sampleMessage: "You are closer than ever to our next reward tier \u2014 unlock double points on all purchases through Sunday."
    },
    "New Customers": {
      strategyTitle: "Guided Onboarding & Second-Order Incentive",
      primaryChannel: "Email",
      recommendedOffer: "15% welcome discount on 2nd purchase + curated starter recommendations",
      objective: "Drive the crucial transition from first-time buyer to repeat customer within 30 days",
      priority: "Medium",
      estimatedOpenRate: 46,
      estimatedConversionRate: 11.2,
      actions: [
        "Send a 3-step welcome email sequence with product care & styling tips",
        "Offer a time-bound second-purchase incentive 14 days post-delivery",
        "Collect product feedback to improve category personalization"
      ],
      sampleMessage: "Welcome! Here is 15% off your next order plus hand-picked essentials matched to your recent purchase."
    },
    "Budget Customers": {
      strategyTitle: "Value Bundles & Smart Savings Promotions",
      primaryChannel: "Push Notification",
      recommendedOffer: "Multi-buy value packs, flash markdowns & free-shipping thresholds",
      objective: "Increase average order value (AOV) while protecting price sensitivity",
      priority: "Medium",
      estimatedOpenRate: 35,
      estimatedConversionRate: 9,
      actions: [
        "Promote bundle savings (Buy 2, Save 20%) in high-turnover categories",
        "Set free shipping thresholds slightly above current segment average basket",
        "Highlight seasonal clearance and loyalty cash-back options"
      ],
      sampleMessage: "Stock up and save 20% on our curated everyday value bundles \u2014 free shipping on qualifying baskets."
    },
    "At-Risk Customers": {
      strategyTitle: "Urgent Re-Engagement & Churn Prevention",
      primaryChannel: "SMS",
      recommendedOffer: "Targeted $25 comeback credit or personalized restock reminder",
      objective: "Interrupt churn trajectory before recency exceeds 150+ days",
      priority: "Critical",
      estimatedOpenRate: 41,
      estimatedConversionRate: 10.4,
      actions: [
        'Deploy personalized "We noticed you paused" outreach highlighting prior favorites',
        "Pair a clear comeback voucher with a short 7-day urgency window",
        "Include a 1-click preference poll to diagnose delivery or pricing friction"
      ],
      sampleMessage: "We saved $25 toward your next order on your favorite products \u2014 redeem before this week ends."
    },
    "Inactive Customers": {
      strategyTitle: "Low-Cost Win-Back & Audience Hygiene",
      primaryChannel: "Email",
      recommendedOffer: "High-impact 25% win-back offer or seasonal catalog refresh",
      objective: "Recover dormant revenue efficiently while pruning permanently unreachable contacts",
      priority: "Critical",
      estimatedOpenRate: 24,
      estimatedConversionRate: 4.8,
      actions: [
        "Run a concise 2-email win-back test featuring top-rated new arrivals",
        "Use SMS only for high historical spenders within the inactive group",
        "Suppress non-responders after 30 days to protect sender reputation"
      ],
      sampleMessage: "A lot has improved since your last visit. Come back and take 25% off your next purchase \u2014 no minimum required."
    }
  };
  return seg.clusters.map((cl) => {
    const playbook = playbooks[cl.segment];
    const projectedRevenue = Math.round(
      cl.count * (playbook.estimatedConversionRate / 100) * Math.max(cl.avgSpending / Math.max(cl.avgFrequency, 1), 65)
    );
    return {
      segment: cl.segment,
      color: cl.color,
      customerCount: cl.count,
      sharePercent: cl.sharePercent,
      totalRevenue: cl.totalRevenue,
      avgSpending: cl.avgSpending,
      avgRecencyDays: cl.avgRecencyDays,
      avgFrequency: cl.avgFrequency,
      topCategory: cl.topCategory,
      avgEngagement: cl.avgEngagement,
      projectedRevenue,
      ...playbook
    };
  });
}
function ensureInitialSegmentation() {
  const row = db.prepare("SELECT COUNT(*) as cnt FROM ml_runs").get();
  if (row.cnt === 0) {
    runKMeansSegmentation(getSettings().defaultClusters, true);
  }
}
ensureInitialSegmentation();

// server/analytics.ts
function daysBetween(isoStart, isoEnd) {
  const s = (/* @__PURE__ */ new Date(`${isoStart.slice(0, 10)}T00:00:00Z`)).getTime();
  const e = (/* @__PURE__ */ new Date(`${isoEnd.slice(0, 10)}T00:00:00Z`)).getTime();
  if (Number.isNaN(s) || Number.isNaN(e)) return 30;
  return Math.max(1, Math.round((e - s) / 864e5));
}
function sigmoid(z3) {
  if (z3 < -30) return 0;
  if (z3 > 30) return 1;
  return 1 / (1 + Math.exp(-z3));
}
function getMeanStd(values) {
  const n = values.length || 1;
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / n;
  return { mean, std: Math.sqrt(variance) || 1 };
}
function computeLoyaltyScores() {
  const customers = getAllCustomers();
  if (customers.length === 0) return [];
  const todayIso = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const maxFreq = Math.max(...customers.map((c) => c.purchaseFrequency), 1);
  const maxSpend = Math.max(...customers.map((c) => c.totalSpending), 1);
  const tenures = customers.map((c) => daysBetween(c.firstPurchaseDate || c.createdAt, todayIso));
  const maxTenure = Math.max(...tenures, 30);
  return customers.map((c, idx) => {
    const tenureDays = tenures[idx];
    const freqScore = Math.min(1, Math.log1p(c.purchaseFrequency) / Math.log1p(maxFreq));
    const recScore = Math.max(0, 1 - Math.min(c.recencyDays, 365) / 365);
    const spendScore = Math.min(1, Math.log1p(c.totalSpending) / Math.log1p(maxSpend));
    const tenureScore = Math.min(1, Math.sqrt(tenureDays / maxTenure));
    const loyaltyScore = Math.round(
      (freqScore * 0.3 + recScore * 0.3 + spendScore * 0.25 + tenureScore * 0.15) * 100
    );
    const tier = loyaltyScore >= 80 ? "Platinum" : loyaltyScore >= 62 ? "Gold" : loyaltyScore >= 42 ? "Silver" : "Bronze";
    return {
      customerId: c.customerId,
      name: c.name,
      email: c.email,
      segment: c.segment,
      productCategory: c.productCategory,
      loyaltyScore,
      tier,
      tenureDays,
      purchaseFrequency: c.purchaseFrequency,
      recencyDays: c.recencyDays,
      totalSpending: c.totalSpending,
      breakdown: {
        frequency: Math.round(freqScore * 100),
        recency: Math.round(recScore * 100),
        spending: Math.round(spendScore * 100),
        tenure: Math.round(tenureScore * 100)
      }
    };
  }).sort((a, b) => b.loyaltyScore - a.loyaltyScore);
}
function runChurnPrediction(persist = true) {
  const customers = getAllCustomers();
  const todayIso = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  if (customers.length === 0) {
    return {
      modelType: "L2 Logistic Regression (Historical Activity Derived)",
      isRuleBasedLabelEstimate: true,
      disclaimer: "No customers found in the database.",
      metrics: {
        accuracy: 0,
        precision: 0,
        recall: 0,
        f1Score: 0,
        trainingSamples: 0,
        testSamples: 0,
        coefficients: { recency: 0, frequency: 0, monetary: 0, tenure: 0, bias: 0 }
      },
      summary: {
        totalCustomers: 0,
        highRiskCount: 0,
        mediumRiskCount: 0,
        lowRiskCount: 0,
        avgChurnProbability: 0,
        revenueAtRisk: 0
      },
      distribution: [],
      customers: []
    };
  }
  const tenures = customers.map((c) => daysBetween(c.firstPurchaseDate || c.createdAt, todayIso));
  const rawR = customers.map((c) => Math.log1p(c.recencyDays));
  const rawF = customers.map((c) => Math.log1p(Math.max(1, c.purchaseFrequency)));
  const rawM = customers.map((c) => Math.log1p(Math.max(0, c.totalSpending)));
  const rawT = tenures.map((d) => Math.log1p(d));
  const rStat = getMeanStd(rawR);
  const fStat = getMeanStd(rawF);
  const mStat = getMeanStd(rawM);
  const tStat = getMeanStd(rawT);
  const features = customers.map((_, i) => [
    (rawR[i] - rStat.mean) / rStat.std,
    (rawF[i] - fStat.mean) / fStat.std,
    (rawM[i] - mStat.mean) / mStat.std,
    (rawT[i] - tStat.mean) / tStat.std
  ]);
  const labels = customers.map((c) => {
    if (c.recencyDays > 110) return 1;
    if (c.recencyDays > 75 && c.purchaseFrequency <= 12) return 1;
    return 0;
  });
  const trainIdx = [];
  const testIdx = [];
  for (let i = 0; i < customers.length; i++) {
    if (i % 5 === 4) testIdx.push(i);
    else trainIdx.push(i);
  }
  if (testIdx.length === 0) testIdx.push(0);
  const weights = [0, 0, 0, 0];
  let bias = 0;
  const lr = 0.15;
  const lambda = 0.08;
  const epochs = 260;
  const mTrain = trainIdx.length || 1;
  for (let ep = 0; ep < epochs; ep++) {
    const grad = [0, 0, 0, 0];
    let gradB = 0;
    for (const i of trainIdx) {
      const x = features[i];
      const z3 = x[0] * weights[0] + x[1] * weights[1] + x[2] * weights[2] + x[3] * weights[3] + bias;
      const err = sigmoid(z3) - labels[i];
      grad[0] += err * x[0];
      grad[1] += err * x[1];
      grad[2] += err * x[2];
      grad[3] += err * x[3];
      gradB += err;
    }
    for (let j = 0; j < 4; j++) {
      weights[j] -= lr * (grad[j] / mTrain + lambda * weights[j]);
    }
    bias -= lr * (gradB / mTrain);
  }
  let tp = 0, tn = 0, fp = 0, fn = 0;
  for (const i of testIdx) {
    const x = features[i];
    const p = sigmoid(x[0] * weights[0] + x[1] * weights[1] + x[2] * weights[2] + x[3] * weights[3] + bias);
    const pred = p >= 0.5 ? 1 : 0;
    const actual = labels[i];
    if (pred === 1 && actual === 1) tp++;
    else if (pred === 0 && actual === 0) tn++;
    else if (pred === 1 && actual === 0) fp++;
    else fn++;
  }
  const accuracy = (tp + tn) / Math.max(testIdx.length, 1);
  const precision = tp + fp > 0 ? tp / (tp + fp) : 1;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 1;
  const f1Score = precision + recall > 0 ? 2 * precision * recall / (precision + recall) : 0;
  const churnEntries = customers.map((c, i) => {
    const x = features[i];
    const prob = sigmoid(x[0] * weights[0] + x[1] * weights[1] + x[2] * weights[2] + x[3] * weights[3] + bias);
    const pct = Math.round(prob * 1e3) / 10;
    const riskLevel = pct >= 65 ? "High Risk" : pct >= 35 ? "Medium Risk" : "Low Risk";
    const factors = [];
    if (c.recencyDays > 150) factors.push(`No purchase for ${c.recencyDays} days`);
    else if (c.recencyDays > 65) factors.push(`Widening gap (${c.recencyDays} days inactive)`);
    if (c.purchaseFrequency <= 4) factors.push(`Low repeat frequency (${c.purchaseFrequency} orders)`);
    if (c.totalSpending < 800) factors.push("Below-average cumulative spend");
    if (c.mScore >= 4 && c.recencyDays > 75) factors.push("High historical value slipping away");
    if (factors.length === 0) factors.push("Active and consistent buying cadence");
    const recommendedStrategy = riskLevel === "High Risk" ? `Send urgent 20% win-back offer on ${c.productCategory} with 7-day expiry via SMS/Email.` : riskLevel === "Medium Risk" ? `Trigger personalized ${c.productCategory} restock reminder and 10% loyalty nudge.` : "Maintain engagement with VIP points, early access drops, and referral perks.";
    return {
      customerId: c.customerId,
      name: c.name,
      email: c.email,
      segment: c.segment,
      productCategory: c.productCategory,
      recencyDays: c.recencyDays,
      purchaseFrequency: c.purchaseFrequency,
      totalSpending: c.totalSpending,
      tenureDays: tenures[i],
      churnProbability: pct,
      riskLevel,
      factors,
      recommendedStrategy
    };
  });
  churnEntries.sort((a, b) => b.churnProbability - a.churnProbability);
  const high = churnEntries.filter((c) => c.riskLevel === "High Risk");
  const medium = churnEntries.filter((c) => c.riskLevel === "Medium Risk");
  const low = churnEntries.filter((c) => c.riskLevel === "Low Risk");
  const avgProb = churnEntries.reduce((s, c) => s + c.churnProbability, 0) / Math.max(churnEntries.length, 1);
  const revenueAtRisk = Math.round(high.reduce((s, c) => s + c.totalSpending, 0));
  if (persist) {
    persistPredictions(churnEntries);
  }
  return {
    modelType: "L2-Regularized Logistic Regression (RFM + Tenure)",
    isRuleBasedLabelEstimate: true,
    disclaimer: "Labeled churn outcomes are not supplied in uploaded retail CSVs; training labels are derived from historical inactivity (>90\u2013110 days recency), so outputs represent estimated churn risk probabilities.",
    metrics: {
      accuracy: Math.round(accuracy * 1e3) / 10,
      precision: Math.round(precision * 1e3) / 10,
      recall: Math.round(recall * 1e3) / 10,
      f1Score: Math.round(f1Score * 1e3) / 10,
      trainingSamples: trainIdx.length,
      testSamples: testIdx.length,
      coefficients: {
        recency: Math.round(weights[0] * 1e3) / 1e3,
        frequency: Math.round(weights[1] * 1e3) / 1e3,
        monetary: Math.round(weights[2] * 1e3) / 1e3,
        tenure: Math.round(weights[3] * 1e3) / 1e3,
        bias: Math.round(bias * 1e3) / 1e3
      }
    },
    summary: {
      totalCustomers: churnEntries.length,
      highRiskCount: high.length,
      mediumRiskCount: medium.length,
      lowRiskCount: low.length,
      avgChurnProbability: Math.round(avgProb * 10) / 10,
      revenueAtRisk
    },
    distribution: [
      {
        name: "High Risk",
        value: high.length,
        revenue: Math.round(high.reduce((s, c) => s + c.totalSpending, 0)),
        color: "#E11D48"
      },
      {
        name: "Medium Risk",
        value: medium.length,
        revenue: Math.round(medium.reduce((s, c) => s + c.totalSpending, 0)),
        color: "#D97706"
      },
      {
        name: "Low Risk",
        value: low.length,
        revenue: Math.round(low.reduce((s, c) => s + c.totalSpending, 0)),
        color: "#14B8A6"
      }
    ],
    customers: churnEntries
  };
}
function computeClvAnalysis() {
  const customers = getAllCustomers();
  const churn = runChurnPrediction(false);
  const loyalty = computeLoyaltyScores();
  const churnMap = new Map(churn.customers.map((c) => [c.customerId, c]));
  const loyaltyMap = new Map(loyalty.map((l) => [l.customerId, l]));
  const todayIso = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const grossMargin = 0.35;
  const entries = customers.map((c) => {
    const tenureDays = daysBetween(c.firstPurchaseDate || c.createdAt, todayIso);
    const tenureYears = Math.max(0.25, Math.min(3.5, tenureDays / 365));
    const aov = c.totalSpending / Math.max(c.purchaseFrequency, 1);
    const annualFrequency = Math.min(60, c.purchaseFrequency / tenureYears);
    const churnProb = (churnMap.get(c.customerId)?.churnProbability ?? 30) / 100;
    const retentionProb = Math.max(0.08, 1 - churnProb);
    const expectedLifespanYears = Math.min(4, Math.max(0.3, 1 / Math.max(churnProb, 0.25)));
    const predictedClv = Math.round(aov * annualFrequency * grossMargin * expectedLifespanYears * retentionProb + c.totalSpending * 0.25);
    return {
      customerId: c.customerId,
      name: c.name,
      segment: c.segment,
      productCategory: c.productCategory,
      totalSpending: c.totalSpending,
      purchaseFrequency: c.purchaseFrequency,
      avgOrderValue: Math.round(aov * 100) / 100,
      annualFrequency: Math.round(annualFrequency * 10) / 10,
      retentionProb: Math.round(retentionProb * 100),
      expectedLifespanYears: Math.round(expectedLifespanYears * 10) / 10,
      estimatedClv: predictedClv,
      loyaltyScore: loyaltyMap.get(c.customerId)?.loyaltyScore ?? 50,
      churnRisk: churnMap.get(c.customerId)?.riskLevel ?? "Low Risk"
    };
  }).sort((a, b) => b.estimatedClv - a.estimatedClv).map((row, idx) => ({ rank: idx + 1, ...row }));
  const segMap = /* @__PURE__ */ new Map();
  for (const e of entries) {
    const s = segMap.get(e.segment) || { segment: e.segment, count: 0, totalClv: 0, totalSpend: 0 };
    s.count += 1;
    s.totalClv += e.estimatedClv;
    s.totalSpend += e.totalSpending;
    segMap.set(e.segment, s);
  }
  const segmentClv = [...segMap.values()].map((s) => ({
    segment: s.segment,
    customers: s.count,
    totalClv: Math.round(s.totalClv),
    avgClv: Math.round(s.totalClv / Math.max(s.count, 1)),
    avgHistoricalSpend: Math.round(s.totalSpend / Math.max(s.count, 1))
  })).sort((a, b) => b.avgClv - a.avgClv);
  const totalClv = entries.reduce((s, e) => s + e.estimatedClv, 0);
  const avgClv = entries.length ? Math.round(totalClv / entries.length) : 0;
  return {
    methodology: {
      formula: "CLV = (AOV \xD7 Annual Purchase Frequency \xD7 35% Gross Margin \xD7 Expected Lifespan \xD7 Retention Probability) + 25% Historical Baseline",
      assumptions: [
        "Assumes a blended 35% retail gross margin across categories.",
        "Expected active lifespan is bounded between 0.3 and 4.0 years derived from estimated churn probability.",
        "Annualized order frequency uses relationship duration between First Purchase Date and today."
      ]
    },
    summary: {
      totalClv: Math.round(totalClv),
      avgClv,
      topCustomerClv: entries[0]?.estimatedClv || 0,
      topCustomerName: entries[0]?.name || "\u2014",
      totalCustomers: entries.length
    },
    segmentClv,
    customers: entries
  };
}
function persistPredictions(churnEntries) {
  const loyaltyMap = new Map(computeLoyaltyScores().map((l) => [l.customerId, l.loyaltyScore]));
  const todayIso = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const customers = getAllCustomers();
  const custMap = new Map(customers.map((c) => [c.customerId, c]));
  const grossMargin = 0.35;
  const stmt = db.prepare(`
    INSERT INTO predictions (customer_id, churn_probability, churn_risk, clv_estimate, loyalty_score, top_factors, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(customer_id) DO UPDATE SET
      churn_probability = excluded.churn_probability,
      churn_risk = excluded.churn_risk,
      clv_estimate = excluded.clv_estimate,
      loyalty_score = excluded.loyalty_score,
      top_factors = excluded.top_factors,
      updated_at = excluded.updated_at
  `);
  const now = (/* @__PURE__ */ new Date()).toISOString();
  db.exec("BEGIN TRANSACTION;");
  try {
    for (const ch of churnEntries) {
      const c = custMap.get(ch.customerId);
      const tenureYears = c ? Math.max(0.25, Math.min(3.5, daysBetween(c.firstPurchaseDate || c.createdAt, todayIso) / 365)) : 1;
      const aov = c ? c.totalSpending / Math.max(c.purchaseFrequency, 1) : 100;
      const annualFreq = c ? Math.min(60, c.purchaseFrequency / tenureYears) : 4;
      const churnP = ch.churnProbability / 100;
      const retP = Math.max(0.08, 1 - churnP);
      const life = Math.min(4, Math.max(0.3, 1 / Math.max(churnP, 0.25)));
      const clv = Math.round(aov * annualFreq * grossMargin * life * retP + (c?.totalSpending || 0) * 0.25);
      stmt.run(
        ch.customerId,
        ch.churnProbability,
        ch.riskLevel,
        clv,
        loyaltyMap.get(ch.customerId) ?? 50,
        JSON.stringify(ch.factors),
        now
      );
    }
    db.exec("COMMIT;");
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
}
function getRecommendationsForCustomer(customerId) {
  const customers = getAllCustomers();
  const products = getAllProducts();
  const transactions = getAllTransactions();
  const target = customerId ? customers.find((c) => c.customerId === customerId) : customers[0];
  if (!target || products.length === 0) {
    return {
      customer: null,
      recommendations: [],
      catalog: products
    };
  }
  const myCats = /* @__PURE__ */ new Map();
  for (const t of transactions) {
    if (t.customerId === target.customerId) {
      myCats.set(t.productCategory, (myCats.get(t.productCategory) || 0) + 1);
    }
  }
  const segmentPeers = new Set(
    customers.filter((c) => c.segment === target.segment && c.customerId !== target.customerId).map((c) => c.customerId)
  );
  const peerCats = /* @__PURE__ */ new Map();
  let peerTxTotal = 0;
  for (const t of transactions) {
    if (segmentPeers.has(t.customerId)) {
      peerCats.set(t.productCategory, (peerCats.get(t.productCategory) || 0) + 1);
      peerTxTotal++;
    }
  }
  const avgTicket = target.totalSpending / Math.max(target.purchaseFrequency, 1);
  const scored = products.map((p) => {
    let score = 0;
    const reasons = [];
    if (p.category === target.productCategory) {
      score += 40;
      reasons.push(`Matches favorite category (${p.category})`);
    } else if ((myCats.get(p.category) || 0) > 0) {
      score += 24;
      reasons.push(`Previously purchased in ${p.category}`);
    }
    const peerShare = peerTxTotal > 0 ? (peerCats.get(p.category) || 0) / peerTxTotal : 0;
    const peerPts = Math.min(30, Math.round(peerShare * 110));
    score += peerPts;
    if (peerPts >= 18) {
      reasons.push(`Popular among ${target.segment}`);
    }
    const priceDiffRatio = Math.abs(p.price - avgTicket) / Math.max(avgTicket, 50);
    const pricePts = Math.round(Math.max(0, 15 - priceDiffRatio * 10));
    score += pricePts;
    if (pricePts >= 10) {
      reasons.push("Aligned with average order value");
    }
    const ratingPts = Math.round((p.rating - 4) / 1 * 15);
    score += Math.max(4, Math.min(15, ratingPts));
    const matchType = p.category === target.productCategory ? "Core Match" : peerPts >= 18 ? "Similar Buyers" : "Discovery Pick";
    return {
      ...p,
      score: Math.min(99, Math.max(38, score)),
      reason: reasons.slice(0, 2).join(" \xB7 ") || "Top-rated catalog item for cross-sell",
      matchType
    };
  });
  scored.sort((a, b) => b.score - a.score);
  return {
    customer: {
      customerId: target.customerId,
      name: target.name,
      segment: target.segment,
      productCategory: target.productCategory,
      purchaseFrequency: target.purchaseFrequency,
      totalSpending: target.totalSpending,
      avgOrderValue: Math.round(avgTicket * 100) / 100
    },
    recommendations: scored.slice(0, 8),
    catalog: products
  };
}
function fitLinearRegression(ys) {
  const n = ys.length;
  if (n < 2) return { slope: 0, intercept: ys[0] || 0 };
  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += ys[i];
    sumXY += i * ys[i];
    sumX2 += i * i;
  }
  const denom = n * sumX2 - sumX * sumX || 1;
  const slope = (n * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / n;
  return { slope, intercept };
}
function buildSalesForecast() {
  const transactions = getAllTransactions();
  const now = /* @__PURE__ */ new Date();
  now.setUTCHours(0, 0, 0, 0);
  const monthKeys = [];
  const monthLabels = [];
  const monthRevenueMap = /* @__PURE__ */ new Map();
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = d.toISOString().slice(0, 7);
    monthKeys.push(key);
    monthLabels.push(d.toLocaleString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" }));
    monthRevenueMap.set(key, { revenue: 0, orders: 0 });
  }
  for (const t of transactions) {
    const k = t.transactionDate.slice(0, 7);
    const bucket = monthRevenueMap.get(k);
    if (bucket) {
      bucket.revenue += t.amount;
      bucket.orders += 1;
    }
  }
  const histMonthly = monthKeys.map((k) => Math.round((monthRevenueMap.get(k)?.revenue || 0) * 100) / 100);
  const histMonthlyOrders = monthKeys.map((k) => monthRevenueMap.get(k)?.orders || 0);
  const { slope, intercept } = fitLinearRegression(histMonthly);
  const dampSlope = slope * 0.65;
  const preds = histMonthly.map((_, i) => Math.max(0, intercept + dampSlope * i));
  const meanY = histMonthly.reduce((a, b) => a + b, 0) / Math.max(histMonthly.length, 1);
  let absErr = 0, sqErr = 0, apeSum = 0, apeCnt = 0, ssTot = 0;
  for (let i = 0; i < histMonthly.length; i++) {
    const actual = histMonthly[i];
    const pred = preds[i];
    const err = Math.abs(actual - pred);
    absErr += err;
    sqErr += err * err;
    ssTot += (actual - meanY) ** 2;
    if (actual > 100) {
      apeSum += err / actual;
      apeCnt++;
    }
  }
  const mae = Math.round(absErr / Math.max(histMonthly.length, 1));
  const rmse = Math.round(Math.sqrt(sqErr / Math.max(histMonthly.length, 1)));
  const mape = apeCnt > 0 ? Math.round(apeSum / apeCnt * 1e3) / 10 : 0;
  const r2 = ssTot > 0 ? Math.max(0, Math.round((1 - sqErr / ssTot) * 1e3) / 1e3) : 0;
  const monthlySeries = monthKeys.map((_, i) => ({
    period: monthLabels[i],
    actualRevenue: Math.round(histMonthly[i]),
    predictedRevenue: Math.round(preds[i]),
    orders: histMonthlyOrders[i],
    type: "actual"
  }));
  const seasonalFactor = [1.03, 0.96, 1.01, 1.04, 1.08, 1.12];
  for (let f = 1; f <= 6; f++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + f, 1));
    const label = d.toLocaleString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
    const base = Math.max(meanY * 0.6, intercept + dampSlope * (histMonthly.length - 1 + f));
    const predicted = Math.round(base * seasonalFactor[(f - 1) % seasonalFactor.length]);
    monthlySeries.push({
      period: label,
      actualRevenue: null,
      predictedRevenue: predicted,
      orders: null,
      type: "forecast"
    });
  }
  const weeklyActual = Array(10).fill(0);
  const weeklyOrders = Array(10).fill(0);
  for (const t of transactions) {
    const txDate = (/* @__PURE__ */ new Date(`${t.transactionDate}T00:00:00Z`)).getTime();
    const diffDays = Math.floor((now.getTime() - txDate) / 864e5);
    if (diffDays >= 0 && diffDays < 70) {
      const wIdx = 9 - Math.floor(diffDays / 7);
      if (wIdx >= 0 && wIdx < 10) {
        weeklyActual[wIdx] += t.amount;
        weeklyOrders[wIdx] += 1;
      }
    }
  }
  const wReg = fitLinearRegression(weeklyActual);
  const wMean = weeklyActual.reduce((a, b) => a + b, 0) / 10;
  const weeklySeries = weeklyActual.map((val, i) => ({
    period: `W-${9 - i === 0 ? "Now" : `${9 - i}`}`,
    actualRevenue: Math.round(val),
    predictedRevenue: Math.max(0, Math.round(wReg.intercept + wReg.slope * 0.5 * i)),
    type: "actual"
  }));
  for (let f = 1; f <= 6; f++) {
    const base = Math.max(wMean * 0.7, wReg.intercept + wReg.slope * 0.5 * (9 + f));
    const wave = 1 + (f % 2 === 0 ? 0.04 : -0.02);
    weeklySeries.push({
      period: `W+${f}`,
      actualRevenue: null,
      predictedRevenue: Math.round(base * wave),
      type: "forecast"
    });
  }
  const nextMonthForecast = monthlySeries.find((m) => m.type === "forecast")?.predictedRevenue || 0;
  const nextWeekForecast = weeklySeries.find((w) => w.type === "forecast")?.predictedRevenue || 0;
  const sixMonthForecastTotal = monthlySeries.filter((m) => m.type === "forecast").reduce((s, m) => s + m.predictedRevenue, 0);
  return {
    modelName: "Linear Trend Regression + Seasonal Adjustment",
    summary: {
      nextWeekForecast,
      nextMonthForecast,
      sixMonthForecastTotal,
      historicalMonthlyAvg: Math.round(meanY)
    },
    metrics: { mae, rmse, mape, r2 },
    monthlySeries,
    weeklySeries
  };
}
function buildSeasonalPatterns() {
  const transactions = getAllTransactions();
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const seasons = [
    { season: "Winter (Dec\u2013Feb)", months: [11, 0, 1], revenue: 0, orders: 0 },
    { season: "Spring (Mar\u2013May)", months: [2, 3, 4], revenue: 0, orders: 0 },
    { season: "Summer (Jun\u2013Aug)", months: [5, 6, 7], revenue: 0, orders: 0 },
    { season: "Festive/Fall (Sep\u2013Nov)", months: [8, 9, 10], revenue: 0, orders: 0 }
  ];
  const monthly = months.map((m) => ({ month: m, revenue: 0, orders: 0 }));
  for (const t of transactions) {
    const d = /* @__PURE__ */ new Date(`${t.transactionDate}T00:00:00Z`);
    if (Number.isNaN(d.getTime())) continue;
    const mIdx = d.getUTCMonth();
    monthly[mIdx].revenue = Math.round((monthly[mIdx].revenue + t.amount) * 100) / 100;
    monthly[mIdx].orders += 1;
    const s = seasons.find((x) => x.months.includes(mIdx));
    if (s) {
      s.revenue = Math.round((s.revenue + t.amount) * 100) / 100;
      s.orders += 1;
    }
  }
  return {
    monthlySeasonality: monthly,
    seasonalSummary: seasons.map(({ season, revenue, orders }) => ({ season, revenue, orders }))
  };
}
function simulateMarketingWhatIf(input) {
  const customers = getAllCustomers().filter((c) => c.segment === input.targetSegment);
  const audienceSize = customers.length;
  const avgOrderValue = audienceSize > 0 ? customers.reduce((s, c) => s + c.totalSpending / Math.max(c.purchaseFrequency, 1), 0) / audienceSize : 120;
  const expectedConverters = Math.max(0, Math.round(audienceSize * (input.conversionRate / 100) * 10) / 10);
  const grossRevenue = expectedConverters * avgOrderValue;
  const discountCost = grossRevenue * (input.discountPercent / 100);
  const estimatedRevenue = Math.round((grossRevenue - discountCost) * 100) / 100;
  const totalCampaignCost = Math.round((input.budget + discountCost) * 100) / 100;
  const estimatedProfit = Math.round((estimatedRevenue - input.budget) * 100) / 100;
  const netProfitAfterMargin = Math.round((estimatedRevenue * 0.4 - input.budget) * 100) / 100;
  const estimatedRoi = input.budget > 0 ? Math.round((estimatedRevenue - input.budget) / input.budget * 1e3) / 10 : 0;
  const sensitivity = [0.5, 0.75, 1, 1.25, 1.5, 1.75].map((mult) => {
    const rate = Math.min(60, Math.round(input.conversionRate * mult * 10) / 10);
    const conv = audienceSize * (rate / 100);
    const netRev = Math.round(conv * avgOrderValue * (1 - input.discountPercent / 100));
    return {
      conversionRate: `${rate}%`,
      revenue: netRev,
      cost: Math.round(input.budget),
      profit: netRev - Math.round(input.budget)
    };
  });
  return {
    isEstimate: true,
    targetSegment: input.targetSegment,
    audienceSize,
    avgOrderValue: Math.round(avgOrderValue * 100) / 100,
    expectedConverters,
    grossRevenue: Math.round(grossRevenue),
    discountCost: Math.round(discountCost),
    estimatedRevenue: Math.round(estimatedRevenue),
    estimatedCampaignCost: Math.round(totalCampaignCost),
    estimatedProfit: Math.round(estimatedProfit),
    netProfitAfterMargin,
    estimatedRoi,
    sensitivity
  };
}
function compareTwoCustomers(idA, idB) {
  const customers = getAllCustomers();
  const loyalty = new Map(computeLoyaltyScores().map((l) => [l.customerId, l]));
  const churn = new Map(runChurnPrediction(false).customers.map((c) => [c.customerId, c]));
  const clv = new Map(computeClvAnalysis().customers.map((c) => [c.customerId, c]));
  const build = (cid) => {
    const c = customers.find((x) => x.customerId === cid);
    if (!c) return null;
    return {
      customerId: c.customerId,
      name: c.name,
      email: c.email,
      city: c.city,
      age: c.age,
      segment: c.segment,
      productCategory: c.productCategory,
      totalSpending: c.totalSpending,
      purchaseFrequency: c.purchaseFrequency,
      avgOrderValue: Math.round(c.totalSpending / Math.max(c.purchaseFrequency, 1) * 100) / 100,
      lastPurchaseDate: c.lastPurchaseDate,
      firstPurchaseDate: c.firstPurchaseDate,
      recencyDays: c.recencyDays,
      rfmScore: c.rfmScore,
      loyaltyScore: loyalty.get(cid)?.loyaltyScore ?? 50,
      loyaltyTier: loyalty.get(cid)?.tier ?? "Silver",
      churnProbability: churn.get(cid)?.churnProbability ?? 0,
      churnRisk: churn.get(cid)?.riskLevel ?? "Low Risk",
      estimatedClv: clv.get(cid)?.estimatedClv ?? 0
    };
  };
  return {
    customerA: build(idA),
    customerB: build(idB)
  };
}
function generateTemplatePromoMessage(input) {
  const d = input.discountPercent;
  const seg = input.targetSegment;
  const cat = input.topCategory;
  const templates = {
    Email: {
      subject: `Exclusive ${d}% Off Selected ${cat} Picks`,
      body: `Hello valued shopper,

Because you are part of our ${seg} community, enjoy an exclusive ${d}% savings on our top-rated ${cat} collection this week. Hand-picked to match your shopping style, plus priority shipping on qualifying orders.

Use code RETAIL${d} at checkout before Sunday.`,
      cta: `Shop ${cat} Now`
    },
    SMS: {
      subject: `${d}% Off ${cat}`,
      body: `RetailIQ VIP: Take ${d}% OFF ${cat} picks this week! Use code SAVE${d} at checkout. Limited time for ${seg}. Shop now!`,
      cta: "Redeem Offer"
    },
    WhatsApp: {
      subject: `WhatsApp Exclusive: ${d}% Off`,
      body: `Hi there! We noticed you love ${cat}. As a thank-you to our ${seg}, here is a special ${d}% off voucher (code WA${d}) valid for the next 72 hours. Tap below to explore your curated picks!`,
      cta: "View Curated Picks"
    },
    "Festival Offer": {
      subject: `Festive Celebration: Flat ${d}% Off Across ${cat}`,
      body: `Celebrate the festive season in style! Unlock flat ${d}% off on best-selling ${cat} favorites and curated gift bundles specially selected for our ${seg}. Hurry \u2014 festive stock sells fast!`,
      cta: "Explore Festive Deals"
    },
    "Birthday Offer": {
      subject: `Happy Birthday! Enjoy ${d}% Off Your Treat`,
      body: `Wishing you a wonderful birthday! Celebrate with ${d}% off your next order in ${cat} or any department you love. Thank you for being a valued member of our ${seg} family.`,
      cta: "Claim Birthday Gift"
    },
    Retention: {
      subject: `We Miss You \u2014 Here is ${d}% Off to Come Back`,
      body: `It has been a little while since your last visit, and we would love to welcome you back! Enjoy ${d}% off on fresh arrivals in ${cat} with code WELCOMEBACK${d}. Valid for 7 days only.`,
      cta: "Come Back & Save"
    }
  };
  const t = templates[input.channel] || templates.Email;
  return {
    subject: t.subject,
    body: t.body,
    callToAction: t.cta,
    source: "template"
  };
}
function buildChatbotContext() {
  const customers = getAllCustomers();
  const seg = runKMeansSegmentation(getSettings().defaultClusters, false);
  const churn = runChurnPrediction(false);
  const clv = computeClvAnalysis();
  const forecast = buildSalesForecast();
  const settings = getSettings();
  const totalRevenue = Math.round(customers.reduce((s, c) => s + c.totalSpending, 0));
  const avgSpend = customers.length ? Math.round(totalRevenue / customers.length) : 0;
  const catTotals = /* @__PURE__ */ new Map();
  for (const c of customers) {
    const existing = catTotals.get(c.productCategory) || {
      category: c.productCategory,
      revenue: 0,
      customers: 0
    };
    existing.revenue += c.totalSpending;
    existing.customers += 1;
    catTotals.set(c.productCategory, existing);
  }
  const topCategories = [...catTotals.values()].sort((a, b) => b.revenue - a.revenue);
  const topCustomers = clv.customers.slice(0, 5);
  const topSegment = [...seg.clusters].sort((a, b) => b.totalRevenue - a.totalRevenue)[0] || null;
  const highestRiskSegment = [...seg.clusters].sort((a, b) => b.avgRecencyDays - a.avgRecencyDays)[0] || null;
  let storeStats = {
    totalProducts: 0,
    totalOrders: 0,
    orderRevenueInr: 0,
    cartAbandonmentRate: 0,
    bestSellingProduct: null,
    mostViewedProduct: null
  };
  try {
    const pCnt = db.prepare("SELECT COUNT(*) as cnt FROM products").get().cnt;
    const oRow = db.prepare("SELECT COUNT(*) as cnt, COALESCE(SUM(total_inr), 0) as rev FROM orders WHERE status != 'Cancelled'").get();
    const topSold = db.prepare("SELECT name, sold_count, category FROM products ORDER BY sold_count DESC LIMIT 1").get();
    const topViewed = db.prepare("SELECT name, views_count, category FROM products ORDER BY views_count DESC LIMIT 1").get();
    const actRows = db.prepare("SELECT event_type, COUNT(*) as cnt FROM customer_activities GROUP BY event_type").all();
    const actMap = new Map(actRows.map((a) => [a.event_type, a.cnt]));
    const cartAdds = actMap.get("cart_add") || 0;
    const purchases = actMap.get("purchase") || 0;
    const cartAbandonmentRate = cartAdds > 0 ? Math.max(0, Math.min(95, Math.round((cartAdds - purchases) / cartAdds * 1e3) / 10)) : 0;
    storeStats = {
      totalProducts: pCnt,
      totalOrders: oRow.cnt,
      orderRevenueInr: Math.round(oRow.rev),
      cartAbandonmentRate,
      bestSellingProduct: topSold ? { name: topSold.name, soldCount: topSold.sold_count || 0, category: topSold.category } : null,
      mostViewedProduct: topViewed ? { name: topViewed.name, viewsCount: topViewed.views_count || 0, category: topViewed.category } : null
    };
  } catch {
  }
  return {
    currency: settings.currency,
    totalCustomers: customers.length,
    totalRevenue,
    avgSpend,
    silhouetteScore: seg.silhouetteScore,
    storeStats,
    topSegment: topSegment ? {
      segment: topSegment.segment,
      count: topSegment.count,
      totalRevenue: Math.round(topSegment.totalRevenue),
      sharePercent: topSegment.sharePercent
    } : null,
    highestRiskSegment: highestRiskSegment?.segment || "At-Risk Customers",
    clusters: seg.clusters.map((c) => ({
      segment: c.segment,
      count: c.count,
      totalRevenue: Math.round(c.totalRevenue),
      avgRecencyDays: c.avgRecencyDays,
      avgSpending: Math.round(c.avgSpending),
      topCategory: c.topCategory
    })),
    churnSummary: churn.summary,
    topCategories: topCategories.slice(0, 6).map((c) => ({
      category: c.category,
      customers: c.customers,
      revenue: Math.round(c.revenue)
    })),
    topCustomers: topCustomers.map((c) => ({
      customerId: c.customerId,
      name: c.name,
      segment: c.segment,
      totalSpending: Math.round(c.totalSpending),
      estimatedClv: c.estimatedClv,
      loyaltyScore: c.loyaltyScore
    })),
    forecastSummary: forecast.summary,
    forecastMetrics: forecast.metrics
  };
}
function answerChatbotDeterministic(question) {
  const q = question.toLowerCase();
  const ctx = buildChatbotContext();
  const rate = ctx.currency === "INR" ? 84 : ctx.currency === "EUR" ? 0.92 : ctx.currency === "GBP" ? 0.79 : 1;
  const sym = ctx.currency === "INR" ? "\u20B9" : ctx.currency === "EUR" ? "\u20AC" : ctx.currency === "GBP" ? "\xA3" : "$";
  const fmt = (n) => `${sym}${Math.round(n * rate).toLocaleString(ctx.currency === "INR" ? "en-IN" : "en-US")}`;
  if (q.includes("best-selling") || q.includes("best selling") || q.includes("top product") || q.includes("most sold")) {
    const bp = ctx.storeStats.bestSellingProduct;
    if (!bp) return "No storefront product sales recorded yet.";
    return `The best-selling product in the store right now is **${bp.name}** (${bp.category}) with **${bp.soldCount.toLocaleString("en-IN")}** units sold. Total store catalog: **${ctx.storeStats.totalProducts}** products across **${ctx.storeStats.totalOrders}** live orders (\u20B9${ctx.storeStats.orderRevenueInr.toLocaleString("en-IN")}).`;
  }
  if (q.includes("most viewed") || q.includes("viewed") || q.includes("abandon") || q.includes("cart")) {
    const mv = ctx.storeStats.mostViewedProduct;
    return `Storefront engagement summary:
\u2022 Most Viewed Product: **${mv?.name || "N/A"}** (${mv?.viewsCount?.toLocaleString("en-IN") || 0} views)
\u2022 Cart Abandonment Rate: **${ctx.storeStats.cartAbandonmentRate}%**
\u2022 Total Store Orders: **${ctx.storeStats.totalOrders}** (\u20B9${ctx.storeStats.orderRevenueInr.toLocaleString("en-IN")})`;
  }
  if (q.includes("valuable") || q.includes("top customer") || q.includes("best customer") || q.includes("clv")) {
    const list = ctx.topCustomers.map((c, i) => `${i + 1}. ${c.name} (${c.customerId}) \u2014 Spend: ${fmt(c.totalSpending)}, Est. CLV: ${fmt(c.estimatedClv)}, Loyalty: ${c.loyaltyScore}/100`).join("\n");
    return `Here are the top ${ctx.topCustomers.length} most valuable customers by estimated Lifetime Value (out of ${ctx.totalCustomers} profiles):
${list}`;
  }
  if (q.includes("churn") || q.includes("high risk") || q.includes("risk") || q.includes("lose")) {
    return `Currently, ${ctx.churnSummary.highRiskCount} customers (${Math.round(
      ctx.churnSummary.highRiskCount / Math.max(ctx.totalCustomers, 1) * 100
    )}%) are classified as **High Churn Risk**, ${ctx.churnSummary.mediumRiskCount} as Medium Risk, and ${ctx.churnSummary.lowRiskCount} as Low Risk. Total historical revenue associated with high-risk customers is ${fmt(
      ctx.churnSummary.revenueAtRisk
    )}. Average estimated churn probability across the base is ${ctx.churnSummary.avgChurnProbability}%.`;
  }
  if (q.includes("segment") && (q.includes("revenue") || q.includes("most") || q.includes("highest") || q.includes("generate"))) {
    if (!ctx.topSegment) return "No segmentation data is available yet.";
    const breakdown = ctx.clusters.map((c) => `\u2022 ${c.segment}: ${c.count} customers, ${fmt(c.totalRevenue)} revenue`).join("\n");
    return `**${ctx.topSegment.segment}** generates the most revenue at ${fmt(
      ctx.topSegment.totalRevenue
    )} from ${ctx.topSegment.count} customers (${ctx.topSegment.sharePercent}% of the customer base). Full breakdown:
${breakdown}`;
  }
  if (q.includes("category") || q.includes("popular") || q.includes("product")) {
    const top = ctx.topCategories[0];
    const list = ctx.topCategories.slice(0, 4).map((c, i) => `${i + 1}. ${c.category}: ${c.customers} customers, ${fmt(c.revenue)}`).join("\n");
    return `The most popular product category by revenue is **${top?.category || "N/A"}** (${fmt(
      top?.revenue || 0
    )} from ${top?.customers || 0} customers). Storefront catalog currently holds **${ctx.storeStats.totalProducts}** products. Top categories:
${list}`;
  }
  if (q.includes("forecast") || q.includes("predict") || q.includes("next month") || q.includes("future")) {
    return `Based on Linear Trend Regression + Seasonal Adjustment (MAPE: ${ctx.forecastMetrics.mape}%, R\xB2: ${ctx.forecastMetrics.r2}):
\u2022 Predicted Next Week Sales: ${fmt(
      ctx.forecastSummary.nextWeekForecast
    )}
\u2022 Predicted Next Month Revenue: ${fmt(
      ctx.forecastSummary.nextMonthForecast
    )}
\u2022 6-Month Projected Revenue: ${fmt(ctx.forecastSummary.sixMonthForecastTotal)}
*(Historical monthly average: ${fmt(ctx.forecastSummary.historicalMonthlyAvg)})*`;
  }
  if (q.includes("campaign") || q.includes("recommend") || q.includes("marketing") || q.includes("run")) {
    const highRiskCount = ctx.churnSummary.highRiskCount;
    const topSeg = ctx.topSegment?.segment || "High-Value Customers";
    return `Recommended priority campaigns based on your live database:
1. **Urgent Retention Campaign**: Target ${highRiskCount} High Churn Risk customers with a 20% comeback voucher (code FESTIVE20) via SMS/Email.
2. **VIP Early Access**: Reward **${topSeg}** (${fmt(
      ctx.topSegment?.totalRevenue || 0
    )} revenue) with non-discount experiential perks.
3. **Cart Recovery**: Address the **${ctx.storeStats.cartAbandonmentRate}%** storefront cart abandonment rate with reminder nudges.`;
  }
  return `Here is a live summary from your SQLite database:
\u2022 Total Customers: **${ctx.totalCustomers}** | Store Products: **${ctx.storeStats.totalProducts}**
\u2022 Store Orders: **${ctx.storeStats.totalOrders}** (\u20B9${ctx.storeStats.orderRevenueInr.toLocaleString("en-IN")})
\u2022 Best-Selling Product: **${ctx.storeStats.bestSellingProduct?.name || "N/A"}**
\u2022 Total Historical Revenue: **${fmt(
    ctx.totalRevenue
  )}** (Avg ${fmt(ctx.avgSpend)} / customer)
\u2022 Top Revenue Segment: **${ctx.topSegment?.segment || "N/A"}** (${fmt(ctx.topSegment?.totalRevenue || 0)})
\u2022 High Churn Risk: **${ctx.churnSummary.highRiskCount}** | Cart Abandonment: **${ctx.storeStats.cartAbandonmentRate}%**

Try asking: "What is our best-selling product?", "Which segment has highest churn risk?", "Show cart abandonment rate", or "Forecast next month's sales".`;
}

// server/storeDb.ts
var IMG_ELECTRONICS = "/src/assets/images/cat_electronics_tech_1798199283830.jpg";
var IMG_FASHION = "/src/assets/images/cat_fashion_apparel_1798199285853.jpg";
var IMG_HOME = "/src/assets/images/cat_home_furniture_1798199284335.jpg";
var IMG_BEAUTY = "/src/assets/images/cat_beauty_wellness_1798199283747.jpg";
var IMG_SPORTS = "/src/assets/images/cat_sports_lifestyle_1798199286534.jpg";
var IMG_HERO = "/src/assets/images/hero_store_banner_1798199284020.jpg";
var IMG_PHONE = "/src/assets/images/prod_smartphone_5g_1798200945591.jpg";
var IMG_LAPTOP = "/src/assets/images/prod_laptop_ultrabook_1798200945692.jpg";
var IMG_HEADPHONES = "/src/assets/images/prod_headphones_anc_1798200945782.jpg";
var IMG_MENS = "/src/assets/images/prod_mens_shirt_jacket_1798200945900.jpg";
var IMG_WOMENS = "/src/assets/images/prod_womens_fashion_1798200947491.jpg";
var IMG_SNEAKERS = "/src/assets/images/prod_running_sneakers_1798200947449.jpg";
var IMG_WATCH = "/src/assets/images/prod_watch_chronograph_1798201470022.jpg";
var IMG_EARBUDS = "/src/assets/images/prod_earbuds_speaker_1798201470877.jpg";
var IMG_SKINCARE = "/src/assets/images/prod_skincare_serum_1798201470586.jpg";
var IMG_ESPRESSO = "/src/assets/images/prod_kitchen_espresso_1798201470804.jpg";
var IMG_FITNESS = "/src/assets/images/prod_fitness_dumbbells_1798201471174.jpg";
var IMG_PURIFIER = "/src/assets/images/prod_air_purifier_1798201469943.jpg";
var IMG_TV = "/src/assets/images/prod_smart_tv_4k_1798226973349.jpg";
var IMG_TABLET = "/src/assets/images/prod_tablet_ipad_1798226971750.jpg";
var IMG_CAMERA = "/src/assets/images/prod_camera_mirrorless_1798226973604.jpg";
var IMG_AIRFRYER = "/src/assets/images/prod_air_fryer_1798226973833.jpg";
var IMG_DENIM = "/src/assets/images/prod_denim_hoodie_1798226973106.jpg";
var IMG_BACKPACK = "/src/assets/images/prod_backpack_trolley_1798226972795.jpg";
var STORE_CATEGORIES = [
  { name: "Electronics", slug: "electronics", description: "Audio, smart wearables, cameras & home tech", imageUrl: IMG_HEADPHONES },
  { name: "Mobiles and Accessories", slug: "mobiles-accessories", description: "Smartphones, chargers, cases & earbuds", imageUrl: IMG_PHONE },
  { name: "Laptops", slug: "laptops", description: "Ultrabooks, creator notebooks & workstations", imageUrl: IMG_LAPTOP },
  { name: "Fashion", slug: "fashion", description: "Curated seasonal essentials and outerwear", imageUrl: IMG_FASHION },
  { name: "Men's Clothing", slug: "mens-clothing", description: "Shirts, denim, blazers & everyday wear", imageUrl: IMG_MENS },
  { name: "Women's Clothing", slug: "womens-clothing", description: "Dresses, kurtis, knitwear & tailored separates", imageUrl: IMG_WOMENS },
  { name: "Footwear", slug: "footwear", description: "Sneakers, runners, loafers & everyday boots", imageUrl: IMG_SNEAKERS },
  { name: "Beauty and Personal Care", slug: "beauty-personal-care", description: "Skincare serums, SPF, grooming & hair care", imageUrl: IMG_SKINCARE },
  { name: "Home and Kitchen", slug: "home-kitchen", description: "Espresso gear, cookware, purifiers & linens", imageUrl: IMG_ESPRESSO },
  { name: "Grocery", slug: "grocery", description: "Specialty coffee, pantry bundles & organic staples", imageUrl: IMG_HOME },
  { name: "Sports and Fitness", slug: "sports-fitness", description: "Kettlebells, yoga mats, flasks & gym gear", imageUrl: IMG_FITNESS },
  { name: "Books and Stationery", slug: "books-stationery", description: "Tech guides, fiction, notebooks & desk tools", imageUrl: IMG_HOME },
  { name: "Furniture", slug: "furniture", description: "Lounge chairs, study desks, shelves & lighting", imageUrl: IMG_HOME },
  { name: "Watches and Accessories", slug: "watches-accessories", description: "Chronographs, smartwatches, wallets & eyewear", imageUrl: IMG_WATCH },
  { name: "Smart Home and Appliances", slug: "smart-home-appliances", description: "Smart bulbs, vacuums, air fryers & hubs", imageUrl: IMG_PURIFIER }
];
function slugify(s) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
function initStoreSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      display_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS product_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      image_url TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS customer_addresses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      label TEXT NOT NULL DEFAULT 'Home',
      recipient_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      street TEXT NOT NULL,
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      postal_code TEXT NOT NULL,
      is_default INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS cart_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, product_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS wishlists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(user_id, product_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_code TEXT NOT NULL UNIQUE,
      user_id INTEGER,
      customer_id TEXT NOT NULL,
      subtotal_inr REAL NOT NULL,
      discount_inr REAL NOT NULL DEFAULT 0,
      coupon_code TEXT NOT NULL DEFAULT '',
      delivery_inr REAL NOT NULL DEFAULT 0,
      total_inr REAL NOT NULL,
      payment_method TEXT NOT NULL,
      payment_status TEXT NOT NULL DEFAULT 'Simulated Paid',
      status TEXT NOT NULL DEFAULT 'Confirmed',
      shipping_name TEXT NOT NULL,
      shipping_phone TEXT NOT NULL,
      shipping_address TEXT NOT NULL,
      shipping_city TEXT NOT NULL,
      shipping_state TEXT NOT NULL,
      shipping_postal TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      product_name TEXT NOT NULL,
      sku TEXT NOT NULL,
      image_url TEXT NOT NULL DEFAULT '',
      quantity INTEGER NOT NULL,
      unit_price_inr REAL NOT NULL,
      line_total_inr REAL NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS customer_activities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      customer_id TEXT NOT NULL DEFAULT '',
      session_key TEXT NOT NULL DEFAULT '',
      event_type TEXT NOT NULL,
      product_id INTEGER,
      category TEXT NOT NULL DEFAULT '',
      search_query TEXT NOT NULL DEFAULT '',
      amount_inr REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS product_reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      user_id INTEGER,
      reviewer_name TEXT NOT NULL,
      rating INTEGER NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      comment TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS coupons (
      code TEXT PRIMARY KEY,
      discount_percent REAL NOT NULL,
      min_order_inr REAL NOT NULL DEFAULT 0,
      max_discount_inr REAL NOT NULL DEFAULT 5000,
      description TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS customer_segments_log (
      customer_id TEXT PRIMARY KEY,
      segment TEXT NOT NULL,
      recency_days INTEGER NOT NULL,
      frequency INTEGER NOT NULL,
      monetary REAL NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
  const migrations = [
    "ALTER TABLE users ADD COLUMN phone TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE users ADD COLUMN linked_customer_id TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE products ADD COLUMN brand TEXT NOT NULL DEFAULT 'RetailIQ'",
    "ALTER TABLE products ADD COLUMN mrp_price REAL NOT NULL DEFAULT 0",
    "ALTER TABLE products ADD COLUMN discount_percent REAL NOT NULL DEFAULT 0",
    "ALTER TABLE products ADD COLUMN price_inr REAL NOT NULL DEFAULT 0",
    "ALTER TABLE products ADD COLUMN image_url TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE products ADD COLUMN gallery_json TEXT NOT NULL DEFAULT '[]'",
    "ALTER TABLE products ADD COLUMN specs_json TEXT NOT NULL DEFAULT '{}'",
    "ALTER TABLE products ADD COLUMN review_count INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE products ADD COLUMN views_count INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE products ADD COLUMN sold_count INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE products ADD COLUMN is_featured INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE products ADD COLUMN is_trending INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE products ADD COLUMN is_bestseller INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE products ADD COLUMN is_new_arrival INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE products ADD COLUMN created_at TEXT NOT NULL DEFAULT ''"
  ];
  for (const sql of migrations) {
    try {
      db.exec(sql);
    } catch {
    }
  }
}
function mapRichProduct(r) {
  let gallery = [];
  let specs = {};
  try {
    const g = JSON.parse(String(r.gallery_json || "[]"));
    if (Array.isArray(g)) gallery = g.map(String);
  } catch {
    gallery = [];
  }
  try {
    const s = JSON.parse(String(r.specs_json || "{}"));
    if (s && typeof s === "object" && !Array.isArray(s)) specs = s;
  } catch {
    specs = {};
  }
  const usdPrice = Number(r.price) || 0;
  const computedInr = Number(r.price_inr) > 0 ? Number(r.price_inr) : Math.round(usdPrice * 84);
  const mrpInr = Number(r.mrp_price) > 0 ? Number(r.mrp_price) : Math.round(computedInr * 1.2);
  const imageUrl = String(r.image_url || "") || IMG_ELECTRONICS;
  if (gallery.length === 0) gallery = [imageUrl];
  return {
    id: Number(r.id),
    sku: String(r.sku),
    name: String(r.name),
    category: String(r.category),
    brand: String(r.brand || "RetailIQ"),
    price: usdPrice,
    mrpInr,
    discountPercent: Number(r.discount_percent || 0),
    priceInr: computedInr,
    marginPercent: Number(r.margin_percent || 40),
    rating: Number(r.rating || 4.3),
    reviewCount: Number(r.review_count || 0),
    stock: Number(r.stock || 0),
    description: String(r.description || ""),
    imageUrl,
    gallery,
    specs,
    viewsCount: Number(r.views_count || 0),
    soldCount: Number(r.sold_count || 0),
    isFeatured: Number(r.is_featured) === 1,
    isTrending: Number(r.is_trending) === 1,
    isBestseller: Number(r.is_bestseller) === 1,
    isNewArrival: Number(r.is_new_arrival) === 1,
    createdAt: String(r.created_at || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10))
  };
}
function getStoreProductById(id) {
  const row = db.prepare("SELECT * FROM products WHERE id = ?").get(id);
  return row ? mapRichProduct(row) : null;
}
function getAllRichProducts() {
  const rows = db.prepare("SELECT * FROM products ORDER BY id DESC").all();
  return rows.map(mapRichProduct);
}
function seedStoreCategories() {
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO categories (name, slug, description, image_url, display_order)
     VALUES (?, ?, ?, ?, ?)`
  );
  STORE_CATEGORIES.forEach((cat, idx) => {
    stmt.run(cat.name, cat.slug, cat.description, cat.imageUrl, idx + 1);
  });
}
function seedCoupons() {
  const coupons = [
    ["WELCOME10", 10, 499, 1e3, "10% off on your first order (min \u20B9499)"],
    ["RETAIL15", 15, 1500, 1500, "15% off on orders above \u20B91,500"],
    ["FESTIVE20", 20, 3e3, 2e3, "20% festive savings on orders above \u20B93,000"],
    ["VIP25", 25, 6e3, 3500, "25% loyalty privilege on orders above \u20B96,000"]
  ];
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO coupons (code, discount_percent, min_order_inr, max_discount_inr, description, active)
     VALUES (?, ?, ?, ?, ?, 1)`
  );
  for (const [code, pct, min, max, desc] of coupons) {
    stmt.run(code, pct, min, max, desc);
  }
}
function createRng2(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
var CATALOG_TEMPLATES = {
  Electronics: {
    prefix: "ELC",
    brands: ["Sony", "JBL", "boAt", "Bose", "Samsung"],
    items: [
      "ANC Wireless Headphones",
      "Bluetooth Soundbar 2.1",
      "4K Compact Action Camera",
      "Portable Party Speaker",
      "Studio Condenser Microphone",
      "Smart LED Projector",
      "Mechanical Wireless Keyboard",
      "Ergonomic Vertical Mouse",
      "Dual-Band Wi-Fi 6 Router",
      "USB-C 10-in-1 Docking Hub",
      "Smart Digital Photo Frame",
      "True Wireless Gaming Earbuds",
      "Noise-Isolating Earphones",
      "High-Speed SSD 1TB Drive",
      "Dashcam HD Night Vision"
    ],
    priceRange: [1499, 28999],
    img: IMG_HEADPHONES,
    altImgs: [IMG_ELECTRONICS, IMG_HERO],
    specKeys: { Warranty: ["1 Year", "2 Years"], Connectivity: ["Bluetooth 5.3", "USB-C / Wi-Fi 6"], Color: ["Matte Black", "Titanium Silver", "Slate Blue"] }
  },
  "Mobiles and Accessories": {
    prefix: "MOB",
    brands: ["Samsung", "Apple", "OnePlus", "Xiaomi", "Anker"],
    items: [
      "5G AMOLED Smartphone 128GB",
      "5G Flagship Smartphone 256GB",
      "20000mAh PD Power Bank",
      "MagSafe Wireless Charger",
      "65W GaN Fast Wall Adapter",
      "Armor Silicone Phone Case",
      "Tempered Glass Screen Guard",
      "Braided USB-C Fast Cable",
      "Car Dashboard Magnetic Mount",
      "Ring Light Tripod Kit",
      "True Wireless Calling Pods",
      "Waterproof Mobile Pouch",
      "OTG Type-C Card Reader",
      "Bluetooth Selfie Remote",
      "Foldable Desk Phone Stand"
    ],
    priceRange: [499, 54999],
    img: IMG_PHONE,
    altImgs: [IMG_ELECTRONICS, IMG_HERO],
    specKeys: { Compatibility: ["Universal USB-C", "Android & iOS"], Warranty: ["6 Months", "1 Year"], Finish: ["Graphite", "Arctic White", "Deep Indigo"] }
  },
  Laptops: {
    prefix: "LPT",
    brands: ["Dell", "HP", "ASUS", "Apple", "Lenovo"],
    items: [
      "14-inch Ultrabook Core i5 16GB",
      "15.6-inch Creator Laptop OLED",
      "16-inch Gaming Laptop RTX",
      "13.3-inch Featherweight Notebook",
      "14-inch Business Convertible 2-in-1",
      "Student Productivity Laptop 8GB",
      "Workstation Pro 32GB 1TB SSD",
      "Padded Water-Resistant Laptop Sleeve",
      "Aluminum Adjustable Laptop Stand",
      "Silent Dual-Fan Cooling Pad",
      "Hard-Shell Commuter Laptop Backpack",
      "Wireless Presenter Clicker",
      "Privacy Filter Screen 14-inch",
      "Compact 100W Laptop Charger",
      "Anti-Static Keyboard Cover"
    ],
    priceRange: [899, 98999],
    img: IMG_LAPTOP,
    altImgs: [IMG_ELECTRONICS, IMG_HOME],
    specKeys: { Warranty: ["1 Year Onsite", "2 Years Onsite"], Material: ["Anodized Aluminum", "Carbon Polymer"], Weight: ["1.24 kg", "1.68 kg", "0.35 kg"] }
  },
  Fashion: {
    prefix: "FSH",
    brands: ["Zara", "H&M", "Uniqlo", "Tommy Hilfiger", "Calvin Klein"],
    items: [
      "All-Weather Commuter Shell Jacket",
      "Organic Linen Overshirt",
      "Relaxed Heavyweight Hoodie",
      "Tailored Wool Blend Blazer",
      "Quilted Lightweight Puffer Vest",
      "Woven Scarf & Beanie Set",
      "Minimalist Canvas Tote Bag",
      "Structured Crossbody Sling",
      "Unisex UV Sunglasses",
      "Handcrafted Leather Belt",
      "Fine-Gauge Merino Cardigan",
      "Relaxed Fit Utility Cargo",
      "Striped Resort Co-Ord Set",
      "Brushed Cotton Lounge Robe",
      "Classic Weekender Duffle Bag"
    ],
    priceRange: [799, 7499],
    img: IMG_FASHION,
    altImgs: [IMG_MENS, IMG_WOMENS],
    specKeys: { Fabric: ["100% Organic Cotton", "Merino Wool Blend", "Recycled Poly"], Fit: ["Relaxed Fit", "Tailored Regular"], Care: ["Machine Wash Cold", "Dry Clean Recommended"] }
  },
  "Men's Clothing": {
    prefix: "MEN",
    brands: ["Allen Solly", "Peter England", "Levi's", "Van Heusen", "U.S. Polo Assn."],
    items: [
      "Slim-Fit Oxford Dress Shirt",
      "Stretch Comfort Twill Chinos",
      "Raw Indigo Straight Jeans",
      "Combed Cotton Crew Tee (3-Pack)",
      "Textured Pique Polo Shirt",
      "Tailored Formal Charcoal Suit",
      "Festive Cotton Kurta Set",
      "Brushed Flannel Check Shirt",
      "Athletic Tapered Joggers",
      "Structured Denim Trucker Jacket",
      "Merino Crewneck Sweater",
      "Breathable Linen Shorts",
      "Mandarin Collar Bandhgala Vest",
      "Zip-Up Fleece Sweatshirt",
      "Moisture-Wicking Base Tee"
    ],
    priceRange: [699, 8999],
    img: IMG_MENS,
    altImgs: [IMG_FASHION, IMG_HERO],
    specKeys: { Material: ["Cotton Twill", "100% Linen", "Japanese Denim"], Fit: ["Slim Fit", "Regular Fit"], Origin: ["Designed in India", "Artisan Studio"] }
  },
  "Women's Clothing": {
    prefix: "WMN",
    brands: ["Zara", "Biba", "W for Woman", "Mango", "Vero Moda"],
    items: [
      "Pleated Midi Wrap Dress",
      "Handloom Cotton Kurti Set",
      "Tailored Wide-Leg Trousers",
      "Silk-Blend Festive Anarkali",
      "Structured Trench Overcoat",
      "Ribbed Knit Turtleneck Sweater",
      "High-Rise Straight Denim Jeans",
      "Floral Tiered Maxi Dress",
      "Satin Button-Down Office Shirt",
      "Seamless Yoga Leggings High-Waist",
      "Cropped Boucle Tweed Jacket",
      "Embroidered Dupatta Stole",
      "Organic Cotton Sleepwear Set",
      "A-Line Linen Summer Skirt",
      "Relaxed Cashmere-Touch Cardigan"
    ],
    priceRange: [749, 7999],
    img: IMG_WOMENS,
    altImgs: [IMG_FASHION, IMG_BEAUTY],
    specKeys: { Fabric: ["Mulmul Cotton", "Silk Blend", "Organic Knit"], Fit: ["Relaxed Drape", "Tailored Fit"], Occasion: ["Everyday / Work", "Festive / Evening"] }
  },
  Footwear: {
    prefix: "FTW",
    brands: ["Nike", "Adidas", "Puma", "Skechers", "Bata"],
    items: [
      "Carbon Cushion Running Shoes",
      "Minimalist White Leather Sneakers",
      "Suede Penny Loafers",
      "Breathable Mesh Walking Shoes",
      "All-Terrain Trail Hiking Boots",
      "Memory Foam Slide Sandals",
      "Classic Chelsea Leather Boots",
      "High-Top Court Basketball Shoes",
      "Slip-On Knit Everyday Trainers",
      "Hand-Stitched Ethnic Mojari",
      "Waterproof Rain Commuter Boots",
      "Arch-Support Recovery Flip-Flops",
      "Textured Canvas Low-Tops",
      "Formal Derby Oxford Shoes",
      "Lightweight Cross-Training Shoes"
    ],
    priceRange: [899, 6499],
    img: IMG_SNEAKERS,
    altImgs: [IMG_SPORTS, IMG_FASHION],
    specKeys: { Upper: ["Full-Grain Leather", "Breathable Knit Mesh"], Sole: ["EVA Cushion Foam", "High-Grip Rubber"], Closure: ["Lace-Up", "Slip-On"] }
  },
  "Beauty and Personal Care": {
    prefix: "BTY",
    brands: ["Minimalist", "Lakm\xE9", "L'Or\xE9al Paris", "Nivea", "Philips"],
    items: [
      "Vitamin C 15% Brightening Serum",
      "Mineral SPF 50 Daily Fluid",
      "Niacinamide Pore Refining Gel",
      "Hyaluronic Barrier Moisturizer",
      "Botanical Hydration Gift Box",
      "Ionic Low-Heat Hair Dryer",
      "Sulfate-Free Keratin Shampoo",
      "Activated Charcoal Clay Mask",
      "Peptide Overnight Lip Balm",
      "Rosewater Refreshing Face Mist",
      "Beard Grooming Oil Trio",
      "Precision Electric Trimmer",
      "Sandalwood Eau de Parfum 100ml",
      "Gentle Micellar Cleansing Water",
      "Ceramic Hair Straightener Brush"
    ],
    priceRange: [399, 4999],
    img: IMG_BEAUTY,
    altImgs: [IMG_HERO, IMG_HOME],
    specKeys: { SkinType: ["All Skin Types", "Sensitive / Combination"], Volume: ["30 ml", "100 ml", "250 ml"], Testing: ["Dermatologist Tested", "Paraben-Free"] }
  },
  "Home and Kitchen": {
    prefix: "HOM",
    brands: ["Prestige", "Philips", "Milton", "Borosil", "Pigeon"],
    items: [
      "Ceramic Espresso Maker Set",
      "Cast Iron Pre-Seasoned Skillet",
      "Weighted Cooling Cotton Blanket",
      "Stainless Steel Electric Kettle",
      "Non-Stick Granite Cookware 5pc",
      "French Press Glass Brewer",
      "Stonewashed Linen Cushion Trio",
      "Chef Forged Damascus Knife 8-in",
      "Bamboo Expandable Dish Rack",
      "Insulated Lunch Tiffin Box 3pc",
      "Aromatherapy Ultrasonic Diffuser",
      "Microfiber Quick-Dry Towel Set",
      "Borosilicate Glass Storage Jars",
      "Precision Digital Kitchen Scale",
      "Electric Milk Frother Handheld"
    ],
    priceRange: [599, 12999],
    img: IMG_HOME,
    altImgs: [IMG_HERO, IMG_BEAUTY],
    specKeys: { Material: ["Food-Grade Steel", "Ceramic Stoneware", "Natural Cotton"], Warranty: ["1 Year", "2 Years"], Dishwasher: ["Safe", "Hand Wash Recommended"] }
  },
  Grocery: {
    prefix: "GRC",
    brands: ["Tata", "Saffola", "Dabur", "Organic India", "Fortune"],
    items: [
      "Artisan Single-Origin Coffee 500g",
      "Cold-Pressed Olive Oil 1L",
      "Organic Family Pantry Bundle",
      "Roasted Almond & Seed Mix 500g",
      "Himalayan Raw Forest Honey 500g",
      "Matcha Ceremonial Green Tea Tin",
      "Whole Grain Steel-Cut Oats 1kg",
      "Organic Quinoa & Chia Combo",
      "Stone-Ground Peanut Butter 500g",
      "Premium Saffron Strands 2g",
      "A2 Desi Bilona Cow Ghee 500ml",
      "Hand-Rolled Masala Chai Blend",
      "Aged Basmati Heritage Rice 5kg",
      "Dark Chocolate 70% Cacao Bar Set",
      "Cold-Pressed Virgin Coconut Oil"
    ],
    priceRange: [249, 2899],
    img: IMG_HOME,
    altImgs: [IMG_BEAUTY, IMG_HERO],
    specKeys: { Diet: ["100% Vegetarian", "Organic Certified"], ShelfLife: ["9 Months", "12 Months"], Packaging: ["Airtight Jar", "UV-Protected Glass"] }
  },
  "Sports and Fitness": {
    prefix: "SPT",
    brands: ["Nike", "Decathlon", "Nivia", "Yonex", "Puma"],
    items: [
      "Adjustable Kettlebell 5\u201320 kg",
      "High-Grip Natural Cork Yoga Mat",
      "Insulated Steel Sports Flask 1L",
      "Adjustable Hex Dumbbell Pair",
      "Fabric Resistance Loop Band Set",
      "Speed Bearing Jump Rope",
      "Deep Tissue Foam Roller",
      "Foldable Ab Wheel Trainer",
      "Gym Duffel Bag Shoe Compartment",
      "Microfiber Cooling Workout Towel",
      "Padded Weightlifting Gloves",
      "Badminton Carbon Fiber Racket",
      "FIBA Grip Indoor Basketball",
      "Neoprene Ankle Weight Pair",
      "Smart Body Composition Scale"
    ],
    priceRange: [449, 9499],
    img: IMG_SPORTS,
    altImgs: [IMG_HERO, IMG_ELECTRONICS],
    specKeys: { Material: ["Natural Cork", "Powder-Coated Steel", "BPA-Free"], Level: ["Beginner to Pro", "All Levels"], Warranty: ["6 Months", "1 Year"] }
  },
  "Books and Stationery": {
    prefix: "BKS",
    brands: ["O'Reilly", "Penguin", "Classmate", "Parker", "Moleskine"],
    items: [
      "Practical Machine Learning Handbook",
      "Data Science with Python Guide",
      "Dot-Grid Hardcover Journal A5",
      "Fine-Nib Fountain Pen Gift Set",
      "Modern Marketing Strategy Book",
      "Leather Executive Desk Pad",
      "Pastel Dual-Tip Highlighter Set",
      "Architect Drafting Mechanical Pencil",
      "Weekly Habit & Goal Planner",
      "Atomic Productivity Pocket Edition",
      "Acrylic Desk Organizer Caddy",
      "Waterproof Sticky Note Cube",
      "Calligraphy Brush Pen Kit 24pc",
      "Hardbound Sketchbook 160 GSM",
      "Business Analytics Case Studies"
    ],
    priceRange: [299, 2499],
    img: IMG_HOME,
    altImgs: [IMG_FASHION, IMG_BEAUTY],
    specKeys: { Paper: ["100 GSM Acid-Free", "Hardcover Print"], Edition: ["2026 Revised", "Collector Edition"], Pages: ["240 Pages", "360 Pages"] }
  },
  Furniture: {
    prefix: "FRN",
    brands: ["IKEA", "Urban Ladder", "Pepperfry", "Godrej Interio", "Wakefit"],
    items: [
      "Sculptural Solid Oak Lounge Chair",
      "Ergonomic Mesh Office Chair",
      "Engineered Wood Study Desk",
      "Minimalist 3-Tier Open Bookshelf",
      "Upholstered Storage Ottoman",
      "Bedside Solid Teak Nightstand",
      "Floating Wall Display Shelf Set",
      "Scandinavian 2-Seater Fabric Sofa",
      "Round Marble-Top Coffee Table",
      "Height-Adjustable Standing Desk",
      "Modern Arc Floor Reading Lamp",
      "Foldable Balcony Bistro Set",
      "Shoe Cabinet with Louver Doors",
      "TV Console Unit Walnut Finish",
      "Velvet Accent Dining Chair Pair"
    ],
    priceRange: [2499, 34999],
    img: IMG_HOME,
    altImgs: [IMG_HERO, IMG_ELECTRONICS],
    specKeys: { Material: ["Solid White Oak", "Engineered Walnut", "Powder-Coated Steel"], Assembly: ["DIY Tool Kit Included", "Pre-Assembled"], Warranty: ["2 Years", "3 Years"] }
  },
  "Watches and Accessories": {
    prefix: "WTC",
    brands: ["Titan", "Fossil", "Casio", "Noise", "Ray-Ban"],
    items: [
      "Stainless Steel Chronograph Watch",
      "Smart Fitness Watch AMOLED Pro",
      "Minimalist Leather Strap Watch",
      "Automatic Skeleton Mechanical Watch",
      "RFID Blocking Leather Bifold Wallet",
      "Polarized Aviator Sunglasses",
      "Braided Titanium Bracelet",
      "Compact Travel Watch Case",
      "Waterproof Hybrid Smartwatch",
      "Rose Gold Mesh Dress Watch",
      "Carbon Fiber Slim Cardholder",
      "Sapphire Crystal Dive Watch",
      "Genuine Leather Passport Sleeve",
      "Silk Woven Formal Tie Set",
      "Anti-Glare Blue Light Glasses"
    ],
    priceRange: [999, 18999],
    img: IMG_SPORTS,
    altImgs: [IMG_FASHION, IMG_HERO],
    specKeys: { WaterResistance: ["5 ATM", "10 ATM", "IP68"], Glass: ["Mineral Crystal", "Sapphire Glass"], Warranty: ["1 Year", "2 Years"] }
  },
  "Smart Home and Appliances": {
    prefix: "SMA",
    brands: ["Philips", "Dyson", "Xiaomi", "Wipro", "Havells"],
    items: [
      "Smart HEPA Air Purifier 450sqft",
      "Digital Touch Air Fryer 5.5L",
      "Robotic Vacuum & Mop Pro",
      "Wi-Fi RGB Smart LED Bulb Pack",
      "Smart Plug Energy Monitor",
      "Cordless Stick Vacuum Cleaner",
      "Smart Video Doorbell HD Wi-Fi",
      "Ceramic Space Heater QuietFlow",
      "Ultrasonic Cool Mist Humidifier",
      "Smart IR Universal Hub Remote",
      "Compact Countertop Dishwasher",
      "Garment Steamer Handheld Pro",
      "Smart Motion Sensor Night Light",
      "Dual-Zone Induction Cooktop",
      "Automated Smart Curtain Motor"
    ],
    priceRange: [799, 26999],
    img: IMG_ELECTRONICS,
    altImgs: [IMG_HOME, IMG_HERO],
    specKeys: { Power: ["1200W", "1800W", "Smart Low-Draw"], Control: ["App + Voice Ready", "Touch Panel"], Warranty: ["1 Year", "2 Years"] }
  }
};
function seed225ProductsIfNeeded() {
  const cnt = db.prepare("SELECT COUNT(*) as cnt FROM products").get().cnt;
  if (cnt >= 200) return;
  const rng = createRng2(99202612);
  const randInt = (min, max) => Math.floor(min + rng() * (max - min + 1));
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const insertProd = db.prepare(`
    INSERT OR IGNORE INTO products (
      sku, name, category, brand, price, mrp_price, discount_percent, price_inr,
      margin_percent, rating, review_count, stock, description, image_url,
      gallery_json, specs_json, views_count, sold_count,
      is_featured, is_trending, is_bestseller, is_new_arrival, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertImg = db.prepare(
    "INSERT INTO product_images (product_id, image_url, sort_order) VALUES (?, ?, ?)"
  );
  db.exec("BEGIN TRANSACTION;");
  try {
    for (const cat of STORE_CATEGORIES) {
      const tpl = CATALOG_TEMPLATES[cat.name];
      if (!tpl) continue;
      tpl.items.forEach((baseItem, idx) => {
        const brand = tpl.brands[idx % tpl.brands.length];
        const sku = `${tpl.prefix}-${String(101 + idx)}`;
        const mrpInr = Math.round(randInt(tpl.priceRange[0], tpl.priceRange[1]) / 10) * 10;
        const discountPercent = [0, 10, 15, 20, 25, 30, 35][randInt(0, 6)];
        const priceInr = Math.max(99, Math.round(mrpInr * (1 - discountPercent / 100)));
        const priceUsd = Math.round(priceInr / 84 * 100) / 100;
        const rating = Math.round((3.9 + rng() * 1.1) * 10) / 10;
        const reviewCount = randInt(14, 480);
        const stock = idx === 13 ? randInt(3, 9) : idx === 14 ? 0 : randInt(16, 220);
        const viewsCount = randInt(120, 4200);
        const soldCount = randInt(18, 950);
        const isFeatured = idx < 2 ? 1 : 0;
        const isTrending = idx >= 2 && idx < 5 ? 1 : 0;
        const isBestseller = idx === 0 || idx === 3 || idx === 6 ? 1 : 0;
        const isNewArrival = idx >= 11 ? 1 : 0;
        const gallery = [tpl.img, ...tpl.altImgs];
        const specs = { Brand: brand, SKU: sku, Category: cat.name };
        for (const [k, vals] of Object.entries(tpl.specKeys)) specs[k] = pick(vals);
        const desc = `${brand} ${baseItem} crafted for everyday reliability and modern style. Includes verified warranty, fast doorstep delivery across India, and easy 7-day returns.`;
        const res = insertProd.run(
          sku,
          `${brand} ${baseItem}`,
          cat.name,
          brand,
          priceUsd,
          mrpInr,
          discountPercent,
          priceInr,
          randInt(28, 58),
          Math.min(5, rating),
          reviewCount,
          stock,
          desc,
          tpl.img,
          JSON.stringify(gallery),
          JSON.stringify(specs),
          viewsCount,
          soldCount,
          isFeatured,
          isTrending,
          isBestseller,
          isNewArrival,
          today
        );
        const prodId = Number(res.lastInsertRowid);
        if (prodId > 0) {
          gallery.forEach((gUrl, gi) => insertImg.run(prodId, gUrl, gi));
        }
      });
    }
    db.exec("COMMIT;");
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
  const legacyRows = db.prepare("SELECT id, category, price FROM products WHERE image_url = '' OR price_inr = 0").all();
  const updateLegacy = db.prepare(
    `UPDATE products SET
      mrp_price = CASE WHEN mrp_price = 0 THEN ? ELSE mrp_price END,
      discount_percent = CASE WHEN discount_percent = 0 THEN 15 ELSE discount_percent END,
      price_inr = CASE WHEN price_inr = 0 THEN ? ELSE price_inr END,
      image_url = CASE WHEN image_url = '' THEN ? ELSE image_url END,
      gallery_json = CASE WHEN gallery_json = '[]' THEN ? ELSE gallery_json END,
      is_featured = 1
     WHERE id = ?`
  );
  for (const row of legacyRows) {
    const img = row.category.includes("Beauty") ? IMG_BEAUTY : row.category.includes("Sport") ? IMG_SPORTS : row.category.includes("Home") || row.category.includes("Grocer") ? IMG_HOME : row.category.includes("Apparel") ? IMG_FASHION : IMG_ELECTRONICS;
    const priceInr = Math.max(299, Math.round(row.price * 84));
    const mrpInr = Math.round(priceInr * 1.18);
    updateLegacy.run(mrpInr, priceInr, img, JSON.stringify([img, IMG_HERO]), row.id);
  }
}
function seedDemoShopperAndStoreData() {
  const shopperEmail = "shopper@retailiq.in";
  let shopperRow = db.prepare("SELECT id, linked_customer_id FROM users WHERE email = ?").get(shopperEmail);
  const customers = getAllCustomers();
  const sampleCust = customers[0];
  if (!shopperRow) {
    const linkedId = "SHOP-DEMO-01";
    const existingCust = db.prepare("SELECT id FROM customers WHERE customer_id = ?").get(linkedId);
    const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    if (!existingCust) {
      db.prepare(
        `INSERT INTO customers (
          customer_id, name, email, age, gender, city,
          purchase_frequency, total_spending, last_purchase_date,
          first_purchase_date, product_category, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(linkedId, "Aarav Shopper (Demo)", shopperEmail, 27, "Male", "Bengaluru", 4, 340, today, today, "Electronics", today);
    }
    const passHash = hashPassword("Shop@1234");
    const res = db.prepare(
      `INSERT INTO users (name, email, password_hash, role, auth_provider, avatar_url, phone, linked_customer_id, created_at)
         VALUES (?, ?, ?, 'customer', 'local', '', ?, ?, ?)`
    ).run("Aarav Shopper (Demo)", shopperEmail, passHash, "9876543210", linkedId, (/* @__PURE__ */ new Date()).toISOString());
    shopperRow = { id: Number(res.lastInsertRowid), linked_customer_id: linkedId };
    db.prepare(
      `INSERT INTO customer_addresses (user_id, label, recipient_name, phone, street, city, state, postal_code, is_default, created_at)
       VALUES (?, 'Home', 'Aarav Shopper', '9876543210', '42 Indiranagar 100 Feet Road', 'Bengaluru', 'Karnataka', '560038', 1, ?)`
    ).run(shopperRow.id, (/* @__PURE__ */ new Date()).toISOString());
  }
  const reviewCnt = db.prepare("SELECT COUNT(*) as cnt FROM product_reviews").get().cnt;
  if (reviewCnt === 0) {
    const prods = db.prepare("SELECT id FROM products ORDER BY id ASC LIMIT 36").all();
    const reviewers = ["Rohan M.", "Priya S.", "Ananya K.", "Vikram D.", "Neha R.", "Arjun P.", "Meera N."];
    const titles = ["Super value for money", "Exceeded expectations", "Solid everyday build", "Fast delivery & great finish", "Worth every rupee"];
    const comments = [
      "Quality feels genuinely premium for the price bracket. Packaging was neat and delivery arrived on time.",
      "Been using this for two weeks now and it works effortlessly. Highly recommended!",
      "Matches the product photos and specifications accurately. Would happily buy from this store again.",
      "Great discount deal and very reliable performance. Customer support was responsive too."
    ];
    const insertRev = db.prepare(
      `INSERT INTO product_reviews (product_id, user_id, reviewer_name, rating, title, comment, is_demo, created_at)
       VALUES (?, NULL, ?, ?, ?, ?, 1, ?)`
    );
    const now = (/* @__PURE__ */ new Date()).toISOString();
    prods.forEach((p, idx) => {
      for (let r = 0; r < 2; r++) {
        insertRev.run(
          p.id,
          reviewers[(idx + r) % reviewers.length],
          (idx + r) % 4 === 0 ? 4 : 5,
          titles[(idx + r) % titles.length],
          comments[(idx + r) % comments.length],
          now
        );
      }
    });
  }
  const orderCnt = db.prepare("SELECT COUNT(*) as cnt FROM orders").get().cnt;
  if (orderCnt === 0 && sampleCust) {
    const prods = getAllRichProducts().slice(0, 24);
    const statuses = ["Delivered", "Shipped", "Confirmed", "Pending", "Delivered"];
    const payments = ["UPI (Demo)", "Card (Demo)", "Cash on Delivery (Demo)"];
    const insertOrder = db.prepare(`
      INSERT INTO orders (
        order_code, user_id, customer_id, subtotal_inr, discount_inr, coupon_code,
        delivery_inr, total_inr, payment_method, payment_status, status,
        shipping_name, shipping_phone, shipping_address, shipping_city,
        shipping_state, shipping_postal, is_demo, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Simulated Paid', ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `);
    const insertItem = db.prepare(`
      INSERT INTO order_items (
        order_id, product_id, product_name, sku, image_url, quantity, unit_price_inr, line_total_inr
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const count = Math.min(28, customers.length);
    for (let i = 0; i < count; i++) {
      const cust = customers[i];
      const p1 = prods[i % prods.length];
      const p2 = prods[(i + 5) % prods.length];
      if (!p1 || !p2) continue;
      const q1 = i % 2 + 1;
      const subtotal = (p1.priceInr || 1200) * q1 + (p2.priceInr || 900);
      const disc = i % 3 === 0 ? Math.round(subtotal * 0.1) : 0;
      const delivery = subtotal >= 999 ? 0 : 79;
      const total = subtotal - disc + delivery;
      const dt = new Date(Date.now() - i * 24 * 60 * 60 * 1e3).toISOString();
      const orderCode = `ORD-${2026001 + i}`;
      const res = insertOrder.run(
        orderCode,
        i < 3 ? shopperRow.id : null,
        i < 3 ? shopperRow.linked_customer_id : cust.customerId,
        subtotal,
        disc,
        disc > 0 ? "WELCOME10" : "",
        delivery,
        total,
        payments[i % payments.length],
        statuses[i % statuses.length],
        i < 3 ? "Aarav Shopper" : cust.name,
        "9876543210",
        `${10 + i} MG Road Commercial Street`,
        cust.city || "Bengaluru",
        "Karnataka",
        "560001",
        dt,
        dt
      );
      const oid = Number(res.lastInsertRowid);
      insertItem.run(oid, p1.id, p1.name, p1.sku, p1.imageUrl || IMG_ELECTRONICS, q1, p1.priceInr || 1200, (p1.priceInr || 1200) * q1);
      insertItem.run(oid, p2.id, p2.name, p2.sku, p2.imageUrl || IMG_HOME, 1, p2.priceInr || 900, p2.priceInr || 900);
    }
  }
  const actCnt = db.prepare("SELECT COUNT(*) as cnt FROM customer_activities").get().cnt;
  if (actCnt === 0) {
    const prods = getAllRichProducts().slice(0, 15);
    const insAct = db.prepare(`
      INSERT INTO customer_activities (user_id, customer_id, session_key, event_type, product_id, category, search_query, amount_inr, created_at)
      VALUES (?, ?, 'seed', ?, ?, ?, ?, ?, ?)
    `);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    prods.forEach((p, idx) => {
      insAct.run(shopperRow.id, shopperRow.linked_customer_id, "view", p.id, p.category, "", 0, now);
      if (idx % 2 === 0) {
        insAct.run(shopperRow.id, shopperRow.linked_customer_id, "cart_add", p.id, p.category, "", p.priceInr || 0, now);
      }
      if (idx % 4 === 0) {
        insAct.run(shopperRow.id, shopperRow.linked_customer_id, "wishlist_add", p.id, p.category, "", 0, now);
      }
    });
  }
}
function refreshProductImages() {
  const updCat = db.prepare("UPDATE categories SET image_url = ? WHERE name = ?");
  for (const cat of STORE_CATEGORIES) {
    updCat.run(cat.imageUrl, cat.name);
  }
  const rows = db.prepare("SELECT id, name, category, image_url FROM products WHERE image_url = '' OR image_url LIKE '/src/assets/images/%'").all();
  const updProd = db.prepare("UPDATE products SET image_url = ?, gallery_json = ? WHERE id = ?");
  const updOrderImg = db.prepare(
    "UPDATE order_items SET image_url = ? WHERE product_id = ? AND (image_url = '' OR image_url LIKE '/src/assets/images/%')"
  );
  db.exec("BEGIN TRANSACTION;");
  try {
    for (const r of rows) {
      const nameL = r.name.toLowerCase();
      const cat = r.category;
      let primary = IMG_ELECTRONICS;
      let gallery = [IMG_ELECTRONICS, IMG_HERO];
      if (/\btv\b/.test(nameL) || nameL.includes("bravia") || nameL.includes("crystal 4k") || nameL.includes("google tv")) {
        primary = IMG_TV;
        gallery = [IMG_TV, IMG_ELECTRONICS, IMG_HOME];
      } else if (nameL.includes("ipad") || nameL.includes("tablet") || nameL.includes("galaxy tab")) {
        primary = IMG_TABLET;
        gallery = [IMG_TABLET, IMG_LAPTOP, IMG_ELECTRONICS];
      } else if (nameL.includes("camera") || nameL.includes("mirrorless") || nameL.includes("eos ") || nameL.includes("alpha zv") || nameL.includes("gopro")) {
        primary = IMG_CAMERA;
        gallery = [IMG_CAMERA, IMG_ELECTRONICS, IMG_HERO];
      } else if (nameL.includes("air fryer") || nameL.includes("airfryer")) {
        primary = IMG_AIRFRYER;
        gallery = [IMG_AIRFRYER, IMG_ESPRESSO, IMG_HOME];
      } else if (nameL.includes("backpack") || nameL.includes("trolley") || nameL.includes("suitcase") || nameL.includes("luggage") || nameL.includes("duffle")) {
        primary = IMG_BACKPACK;
        gallery = [IMG_BACKPACK, IMG_LAPTOP, IMG_FASHION];
      } else if (nameL.includes("jeans") || nameL.includes("denim") || nameL.includes("hoodie") || nameL.includes("sweatshirt")) {
        primary = IMG_DENIM;
        gallery = [IMG_DENIM, IMG_MENS, IMG_FASHION];
      } else if (nameL.includes("earbud") || nameL.includes("airpods") || nameL.includes("pods") || nameL.includes("earphone") || nameL.includes("speaker") || nameL.includes("soundbar")) {
        primary = IMG_EARBUDS;
        gallery = [IMG_EARBUDS, IMG_HEADPHONES, IMG_ELECTRONICS];
      } else if (nameL.includes("headphone") || nameL.includes("microphone")) {
        primary = IMG_HEADPHONES;
        gallery = [IMG_HEADPHONES, IMG_EARBUDS, IMG_ELECTRONICS];
      } else if (nameL.includes("watch") || nameL.includes("chronograph") || nameL.includes("g-shock")) {
        primary = IMG_WATCH;
        gallery = [IMG_WATCH, IMG_FASHION, IMG_HERO];
      } else if (nameL.includes("purifier") || nameL.includes("humidifier") || nameL.includes("vacuum") || nameL.includes("heater") || cat === "Smart Home and Appliances") {
        primary = IMG_PURIFIER;
        gallery = [IMG_PURIFIER, IMG_AIRFRYER, IMG_HOME];
      } else if (nameL.includes("espresso") || nameL.includes("coffee") || nameL.includes("brewer") || nameL.includes("kettle") || nameL.includes("frother") || nameL.includes("skillet") || nameL.includes("cookware") || cat === "Home and Kitchen" || cat === "Home & Living") {
        primary = IMG_ESPRESSO;
        gallery = [IMG_ESPRESSO, IMG_AIRFRYER, IMG_HOME];
      } else if (nameL.includes("serum") || nameL.includes("moisturizer") || nameL.includes("spf") || nameL.includes("sunscreen") || nameL.includes("niacinamide") || nameL.includes("cleans") || nameL.includes("shampoo") || nameL.includes("clay mask") || nameL.includes("parfum") || cat === "Beauty and Personal Care" || cat === "Beauty & Care") {
        primary = IMG_SKINCARE;
        gallery = [IMG_SKINCARE, IMG_BEAUTY, IMG_HOME];
      } else if (nameL.includes("shoe") || nameL.includes("sneaker") || nameL.includes("boot") || nameL.includes("loafer") || nameL.includes("sandal") || nameL.includes("trainer") || nameL.includes("mojari") || nameL.includes("ultraboost") || cat === "Footwear") {
        primary = IMG_SNEAKERS;
        gallery = [IMG_SNEAKERS, IMG_FITNESS, IMG_FASHION];
      } else if (nameL.includes("laptop") || nameL.includes("ultrabook") || nameL.includes("macbook") || nameL.includes("thinkpad") || nameL.includes("spectre") || nameL.includes("notebook") || nameL.includes("workstation") || cat === "Laptops") {
        primary = IMG_LAPTOP;
        gallery = [IMG_LAPTOP, IMG_TABLET, IMG_ELECTRONICS];
      } else if (nameL.includes("dumbbell") || nameL.includes("kettlebell") || nameL.includes("yoga mat") || nameL.includes("flask") || nameL.includes("jump rope") || nameL.includes("resistance") || nameL.includes("foam roller") || nameL.includes("ab wheel") || nameL.includes("gym") || cat === "Sports and Fitness" || cat === "Sports & Fitness") {
        primary = IMG_FITNESS;
        gallery = [IMG_FITNESS, IMG_SNEAKERS, IMG_SPORTS];
      } else if (nameL.includes("smartphone") || nameL.includes("iphone") || nameL.includes("galaxy s") || nameL.includes("oneplus 12") || /\bphone\b/.test(nameL) || nameL.includes("magsafe") || nameL.includes("power bank") || nameL.includes("charger") || cat === "Mobiles and Accessories") {
        primary = IMG_PHONE;
        gallery = [IMG_PHONE, IMG_EARBUDS, IMG_TABLET];
      } else if (cat === "Electronics") {
        primary = r.id % 3 === 0 ? IMG_CAMERA : r.id % 2 === 0 ? IMG_EARBUDS : IMG_HEADPHONES;
        gallery = [primary, IMG_HEADPHONES, IMG_ELECTRONICS];
      } else if (cat === "Men's Clothing" || nameL.includes("shirt") || nameL.includes("chino") || nameL.includes("kurta") || nameL.includes("trucker jacket") || nameL.includes("suit") || nameL.includes("polo")) {
        primary = IMG_MENS;
        gallery = [IMG_MENS, IMG_DENIM, IMG_FASHION];
      } else if (cat === "Women's Clothing" || nameL.includes("dress") || nameL.includes("kurti") || nameL.includes("anarkali") || nameL.includes("skirt") || nameL.includes("dupatta") || nameL.includes("satin")) {
        primary = IMG_WOMENS;
        gallery = [IMG_WOMENS, IMG_FASHION, IMG_SKINCARE];
      } else if (cat === "Fashion" || cat === "Apparel") {
        primary = r.id % 3 === 0 ? IMG_DENIM : r.id % 2 === 0 ? IMG_MENS : IMG_WOMENS;
        gallery = [primary, IMG_FASHION, IMG_WATCH];
      } else if (cat === "Watches and Accessories") {
        primary = IMG_WATCH;
        gallery = [IMG_WATCH, IMG_FASHION, IMG_HERO];
      } else if (cat === "Grocery" || cat === "Groceries") {
        primary = nameL.includes("coffee") || nameL.includes("tea") ? IMG_ESPRESSO : IMG_HOME;
        gallery = [primary, IMG_HOME, IMG_HERO];
      } else if (cat === "Furniture" || cat === "Books and Stationery") {
        primary = IMG_HOME;
        gallery = [IMG_HOME, IMG_PURIFIER, IMG_HERO];
      }
      updProd.run(primary, JSON.stringify(gallery), r.id);
      updOrderImg.run(primary, r.id);
    }
    db.exec("COMMIT;");
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
}
var OLD_TO_REAL_BRAND = {
  // Electronics
  Auralink: "Sony",
  VoltEdge: "boAt",
  SoniqLab: "JBL",
  NovaGear: "Samsung",
  Kinetix: "Logitech",
  // Mobiles
  ZenfoneX: "Samsung",
  NovaMobile: "Apple",
  Ankeria: "Anker",
  PulseTech: "OnePlus",
  AeroGear: "Spigen",
  // Laptops
  ThinkWave: "Lenovo",
  AeroBook: "HP",
  ApexCore: "ASUS",
  NimbusPC: "Dell",
  ZenBooker: "Apple",
  // Fashion
  NordicLoom: "Zara",
  UrbanThread: "H&M",
  KalaCraft: "Uniqlo",
  VelourCo: "Tommy Hilfiger",
  Solace: "Calvin Klein",
  // Men's Clothing
  Rayden: "Allen Solly",
  CraftedMan: "Peter England",
  IndigoLine: "Levi's",
  SavileStreet: "Van Heusen",
  CoreWear: "U.S. Polo Assn.",
  // Women's Clothing
  AanyaStudio: "Zara",
  BloomAtelier: "Biba",
  SoraWear: "W for Woman",
  VerveLoom: "Mango",
  Elise: "Vero Moda",
  // Footwear
  StrideLab: "Nike",
  AeroStep: "Adidas",
  UrbanSole: "Puma",
  TrailPeak: "Skechers",
  VelvetWalk: "Bata",
  // Beauty
  BotanicaLab: "Minimalist",
  LumiereSkin: "Lakm\xE9",
  PureRoot: "L'Or\xE9al Paris",
  DermaVeda: "Nivea",
  VelvetAura: "Philips",
  // Home & Kitchen
  BrewCraft: "Prestige",
  HearthLine: "Philips",
  PureAir: "Milton",
  StonewareCo: "Borosil",
  KansoHome: "Pigeon",
  // Grocery
  EstateRoast: "Tata",
  GreenHarvest: "Organic India",
  NutriPure: "Saffola",
  SpiceTrail: "Dabur",
  DailyFarm: "Fortune",
  // Sports
  IronPulse: "Decathlon",
  FlexCore: "Nike",
  AeroFit: "Puma",
  PeakGear: "Nivia",
  ZenMove: "Yonex",
  // Books & Stationery
  PaperCraft: "Classmate",
  MindPress: "O'Reilly",
  FolioLab: "Moleskine",
  InkWell: "Parker",
  StudioNote: "Penguin",
  // Furniture
  KansoLiving: "IKEA",
  OakHaus: "Urban Ladder",
  FormSpace: "Pepperfry",
  AtelierWood: "Godrej Interio",
  ModCraft: "Wakefit",
  // Watches
  ChronoLab: "Titan",
  Timexis: "Casio",
  AureliaWatch: "Fossil",
  Vanguard: "Noise",
  Solis: "Ray-Ban",
  // Smart Home
  HomeGrid: "Philips",
  EcoAir: "Dyson",
  ChefPulse: "Havells",
  BrightIQ: "Wipro",
  LumiHome: "Xiaomi"
};
var EXACT_SKU_PRODUCT_MAP = {
  // Legacy 24 products
  "ELC-101": { brand: "Sony", name: "Sony WH-1000XM5 Wireless Noise-Canceling Headphones" },
  "ELC-102": { brand: "Garmin", name: "Garmin Venu 3 Smart Fitness Watch Pro" },
  "ELC-103": { brand: "GoPro", name: "GoPro HERO12 4K Compact Action Camera" },
  "ELC-104": { brand: "Anker", name: "Anker 20000mAh Portable Fast-Charge Power Bank" },
  "APR-201": { brand: "Allen Solly", name: "Allen Solly Tailored Merino Blend Sweater" },
  "APR-202": { brand: "Tommy Hilfiger", name: "Tommy Hilfiger All-Weather Urban Jacket" },
  "APR-203": { brand: "Uniqlo", name: "Uniqlo Organic Cotton Essentials Tee Pack" },
  "APR-204": { brand: "Van Heusen", name: "Van Heusen Stretch Comfort Chinos" },
  "HOM-301": { brand: "Prestige", name: "Prestige Ceramic Espresso Maker Set" },
  "HOM-302": { brand: "Wakefit", name: "Wakefit Weighted Cooling Cotton Blanket" },
  "HOM-303": { brand: "Philips", name: "Philips Smart HEPA Air Purifier" },
  "HOM-304": { brand: "IKEA", name: "IKEA Minimalist Linen Cushion Trio" },
  "BTY-401": { brand: "Minimalist", name: "Minimalist Vitamin C Brightening Serum" },
  "BTY-402": { brand: "L'Or\xE9al Paris", name: "L'Or\xE9al Paris Botanical Hydration Gift Box" },
  "BTY-403": { brand: "Philips", name: "Philips Ionic Hair Styling Dryer" },
  "BTY-404": { brand: "Nivea", name: "Nivea Mineral SPF 50 Daily Fluid" },
  "SPT-501": { brand: "Decathlon", name: "Decathlon Adjustable Kettlebell Pro" },
  "SPT-502": { brand: "Nike", name: "Nike High-Grip Cork Yoga Mat" },
  "SPT-503": { brand: "Adidas", name: "Adidas Carbon Cushion Running Shoes" },
  "SPT-504": { brand: "Milton", name: "Milton Insulated Steel Sports Flask" },
  "GRC-601": { brand: "Tata", name: "Tata Artisan Single-Origin Coffee Beans" },
  "GRC-602": { brand: "Organic India", name: "Organic India Family Pantry Bundle" },
  "GRC-603": { brand: "Saffola", name: "Saffola Roasted Nut & Seed Protein Mix" },
  "GRC-604": { brand: "Fortune", name: "Fortune Cold-Pressed Extra Virgin Olive Oil" },
  // Precision mapping for flagship Electronics, Mobiles, Laptops
  "ELC-105": { brand: "Sony", name: "Sony Studio Condenser Microphone" },
  "ELC-106": { brand: "BenQ", name: "BenQ Smart LED Projector Full HD" },
  "ELC-107": { brand: "Logitech", name: "Logitech Mechanical Wireless Keyboard" },
  "ELC-108": { brand: "Logitech", name: "Logitech Lift Ergonomic Vertical Mouse" },
  "ELC-109": { brand: "TP-Link", name: "TP-Link Archer Dual-Band Wi-Fi 6 Router" },
  "ELC-110": { brand: "Anker", name: "Anker USB-C 10-in-1 Docking Hub" },
  "ELC-111": { brand: "Samsung", name: "Samsung Smart Digital Photo Frame" },
  "ELC-112": { brand: "boAt", name: "boAt Airdopes True Wireless Gaming Earbuds" },
  "ELC-113": { brand: "Bose", name: "Bose QuietComfort Noise-Isolating Earphones" },
  "ELC-114": { brand: "SanDisk", name: "SanDisk Extreme High-Speed SSD 1TB Drive" },
  "ELC-115": { brand: "Xiaomi", name: "Xiaomi 70mai Dashcam HD Night Vision" },
  "MOB-101": { brand: "Samsung", name: "Samsung Galaxy S24 5G AMOLED 128GB" },
  "MOB-102": { brand: "Apple", name: "Apple iPhone 15 5G Flagship 256GB" },
  "MOB-103": { brand: "Anker", name: "Anker PowerCore 20000mAh PD Power Bank" },
  "MOB-104": { brand: "Apple", name: "Apple MagSafe Wireless Charger" },
  "MOB-105": { brand: "Anker", name: "Anker 65W GaN Fast Wall Adapter" },
  "MOB-106": { brand: "Spigen", name: "Spigen Armor Silicone Phone Case" },
  "MOB-107": { brand: "Spigen", name: "Spigen Tempered Glass Screen Guard" },
  "MOB-108": { brand: "OnePlus", name: "OnePlus Braided USB-C Fast Cable" },
  "MOB-109": { brand: "Portronics", name: "Portronics Car Dashboard Magnetic Mount" },
  "MOB-110": { brand: "Digitek", name: "Digitek Ring Light Tripod Kit" },
  "MOB-111": { brand: "OnePlus", name: "OnePlus Buds True Wireless Calling Pods" },
  "MOB-112": { brand: "Spigen", name: "Spigen Waterproof Mobile Pouch" },
  "MOB-113": { brand: "SanDisk", name: "SanDisk OTG Type-C Card Reader" },
  "MOB-114": { brand: "Xiaomi", name: "Xiaomi Bluetooth Selfie Remote" },
  "MOB-115": { brand: "Portronics", name: "Portronics Foldable Desk Phone Stand" },
  "LPT-101": { brand: "Dell", name: "Dell XPS 14 Ultrabook Core i5 16GB" },
  "LPT-102": { brand: "HP", name: "HP Pavilion 15.6-inch Creator Laptop OLED" },
  "LPT-103": { brand: "ASUS", name: "ASUS ROG Strix 16 Gaming Laptop RTX" },
  "LPT-104": { brand: "Apple", name: "Apple MacBook Air 13.3-inch Featherweight" },
  "LPT-105": { brand: "Lenovo", name: "Lenovo ThinkPad Yoga 14-inch 2-in-1" },
  "LPT-106": { brand: "HP", name: "HP 15s Student Productivity Laptop 8GB" },
  "LPT-107": { brand: "Lenovo", name: "Lenovo ThinkPad P1 Workstation 32GB 1TB SSD" },
  "LPT-108": { brand: "HP", name: "HP Padded Water-Resistant Laptop Sleeve" },
  "LPT-109": { brand: "Portronics", name: "Portronics Aluminum Adjustable Laptop Stand" },
  "LPT-110": { brand: "Cooler Master", name: "Cooler Master Silent Dual-Fan Cooling Pad" },
  "LPT-111": { brand: "American Tourister", name: "American Tourister Hard-Shell Laptop Backpack" },
  "LPT-112": { brand: "Logitech", name: "Logitech R400 Wireless Presenter Clicker" },
  "LPT-113": { brand: "3M", name: "3M Privacy Filter Screen 14-inch" },
  "LPT-114": { brand: "Anker", name: "Anker Compact 100W Laptop Charger" },
  "LPT-115": { brand: "Dell", name: "Dell Anti-Static Keyboard Cover" },
  // Precision flagship Clothing & Footwear
  "MEN-101": { brand: "Allen Solly", name: "Allen Solly Slim-Fit Oxford Dress Shirt" },
  "MEN-102": { brand: "Van Heusen", name: "Van Heusen Stretch Comfort Twill Chinos" },
  "MEN-103": { brand: "Levi's", name: "Levi's 511 Raw Indigo Straight Jeans" },
  "MEN-104": { brand: "U.S. Polo Assn.", name: "U.S. Polo Assn. Combed Cotton Crew Tee (3-Pack)" },
  "MEN-105": { brand: "U.S. Polo Assn.", name: "U.S. Polo Assn. Textured Pique Polo Shirt" },
  "MEN-106": { brand: "Raymond", name: "Raymond Tailored Formal Charcoal Suit" },
  "MEN-107": { brand: "Manyavar", name: "Manyavar Festive Cotton Kurta Set" },
  "MEN-110": { brand: "Levi's", name: "Levi's Structured Denim Trucker Jacket" },
  "FTW-101": { brand: "Nike", name: "Nike Air Zoom Carbon Cushion Running Shoes" },
  "FTW-102": { brand: "Adidas", name: "Adidas Stan Smith White Leather Sneakers" },
  "FTW-103": { brand: "Bata", name: "Bata Suede Penny Loafers" },
  "FTW-104": { brand: "Skechers", name: "Skechers GOwalk Breathable Mesh Shoes" },
  "FTW-105": { brand: "Woodland", name: "Woodland All-Terrain Trail Hiking Boots" },
  "FTW-108": { brand: "Puma", name: "Puma Court High-Top Basketball Shoes" },
  "FTW-110": { brand: "Bata", name: "Bata Hand-Stitched Ethnic Mojari" },
  "FTW-114": { brand: "Bata", name: "Bata Formal Derby Oxford Shoes" }
};
function refreshProductBrands() {
  const rows = db.prepare("SELECT id, sku, name, brand, description, specs_json FROM products").all();
  const updProd = db.prepare(
    "UPDATE products SET brand = ?, name = ?, description = ?, specs_json = ? WHERE id = ?"
  );
  const updOrderItem = db.prepare(
    "UPDATE order_items SET product_name = ? WHERE product_id = ?"
  );
  db.exec("BEGIN TRANSACTION;");
  try {
    for (const r of rows) {
      const exact = EXACT_SKU_PRODUCT_MAP[r.sku];
      const mappedBrand = OLD_TO_REAL_BRAND[r.brand];
      if (!exact && !mappedBrand) continue;
      let newBrand = r.brand;
      let newName = r.name;
      let newDesc = r.description;
      if (exact) {
        newBrand = exact.brand;
        newName = exact.name;
      } else if (mappedBrand) {
        newBrand = mappedBrand;
        if (r.name.startsWith(`${r.brand} `)) {
          newName = `${newBrand} ${r.name.slice(r.brand.length + 1)}`;
        } else {
          newName = `${newBrand} ${r.name}`;
        }
      }
      if (r.brand && r.description.startsWith(`${r.brand} `)) {
        newDesc = `${newBrand} ${r.description.slice(r.brand.length + 1)}`;
      } else if (newName !== r.name && !r.description.includes(newBrand)) {
        newDesc = `${newName} \u2014 authentic ${newBrand} product with verified brand warranty, fast doorstep delivery across India, and easy 7-day returns.`;
      }
      let specs = {};
      try {
        const parsed = JSON.parse(r.specs_json || "{}");
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          specs = parsed;
        }
      } catch {
        specs = {};
      }
      specs.Brand = newBrand;
      specs.SKU = r.sku;
      if (newBrand !== r.brand || newName !== r.name || specs.Brand !== newBrand) {
        updProd.run(newBrand, newName, newDesc, JSON.stringify(specs), r.id);
        updOrderItem.run(newName, r.id);
      }
    }
    db.exec("COMMIT;");
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
}
var FLAGSHIP_REAL_PRODUCTS = [
  {
    sku: "PRO-701",
    name: "Apple AirPods Pro (2nd Gen) USB-C",
    brand: "Apple",
    category: "Electronics",
    mrpInr: 24900,
    priceInr: 21490,
    rating: 4.9,
    reviewCount: 642,
    stock: 48,
    img: IMG_EARBUDS,
    gallery: [IMG_EARBUDS, IMG_HEADPHONES, IMG_PHONE],
    description: "Genuine Apple AirPods Pro (2nd Gen) with H2 chip, Adaptive Audio, Active Noise Cancellation, Transparency mode, and MagSafe USB-C charging case.",
    specs: { Brand: "Apple", Connectivity: "Bluetooth 5.3 / USB-C", Warranty: "1 Year Apple India", Color: "White" },
    bestseller: true
  },
  {
    sku: "PRO-702",
    name: "Sony SRS-XE200 Wireless Bluetooth Speaker",
    brand: "Sony",
    category: "Electronics",
    mrpInr: 15990,
    priceInr: 9990,
    rating: 4.6,
    reviewCount: 289,
    stock: 36,
    img: IMG_EARBUDS,
    gallery: [IMG_EARBUDS, IMG_HEADPHONES, IMG_ELECTRONICS],
    description: "Sony Line-Shape Diffuser portable Bluetooth speaker with IP67 waterproof durability, 16-hour battery life, and fast USB-C charging.",
    specs: { Brand: "Sony", Battery: "16 Hours", Rating: "IP67 Waterproof", Warranty: "1 Year Sony India" }
  },
  {
    sku: "PRO-703",
    name: "Apple iPhone 15 Pro 256GB Natural Titanium",
    brand: "Apple",
    category: "Mobiles and Accessories",
    mrpInr: 134900,
    priceInr: 127990,
    rating: 4.9,
    reviewCount: 814,
    stock: 22,
    img: IMG_PHONE,
    gallery: [IMG_PHONE, IMG_EARBUDS, IMG_ELECTRONICS],
    description: "Forged in aerospace-grade titanium with A17 Pro chip, 48MP main camera system, 3x telephoto zoom, Action button, and USB-C.",
    specs: { Brand: "Apple", Storage: "256 GB", Display: "6.1-inch Super Retina XDR", Warranty: "1 Year Apple India" },
    bestseller: true
  },
  {
    sku: "PRO-704",
    name: "OnePlus 12 5G (16GB RAM, 512GB) Flowy Emerald",
    brand: "OnePlus",
    category: "Mobiles and Accessories",
    mrpInr: 69999,
    priceInr: 64999,
    rating: 4.8,
    reviewCount: 518,
    stock: 31,
    img: IMG_PHONE,
    gallery: [IMG_PHONE, IMG_EARBUDS, IMG_HERO],
    description: "Flagship Snapdragon 8 Gen 3 smartphone featuring Hasselblad triple camera, 2K 120Hz ProXDR AMOLED display, and 100W SUPERVOOC charging.",
    specs: { Brand: "OnePlus", Processor: "Snapdragon 8 Gen 3", Charging: "100W SUPERVOOC", Warranty: "1 Year OnePlus India" }
  },
  {
    sku: "PRO-705",
    name: "Apple MacBook Air 13-inch M3 Chip 16GB / 512GB",
    brand: "Apple",
    category: "Laptops",
    mrpInr: 134900,
    priceInr: 124900,
    rating: 4.9,
    reviewCount: 472,
    stock: 19,
    img: IMG_LAPTOP,
    gallery: [IMG_LAPTOP, IMG_ELECTRONICS, IMG_HOME],
    description: "Supercharged by the Apple M3 chip with up to 18 hours of battery life, Liquid Retina display, fanless silent design, and MagSafe 3 charging.",
    specs: { Brand: "Apple", Chip: "Apple M3", Memory: "16 GB Unified", Warranty: "1 Year Apple India" },
    bestseller: true
  },
  {
    sku: "PRO-706",
    name: "HP Spectre x360 14 2.8K OLED Touchscreen Laptop",
    brand: "HP",
    category: "Laptops",
    mrpInr: 159990,
    priceInr: 142990,
    rating: 4.7,
    reviewCount: 198,
    stock: 14,
    img: IMG_LAPTOP,
    gallery: [IMG_LAPTOP, IMG_ELECTRONICS, IMG_HOME],
    description: "Convertible 2-in-1 creator laptop with Intel Core Ultra 7 processor, 14-inch 2.8K OLED 120Hz touch display, and Thunderbolt 4.",
    specs: { Brand: "HP", Display: "14-inch 2.8K OLED", Weight: "1.44 kg", Warranty: "1 Year HP Onsite" }
  },
  {
    sku: "PRO-707",
    name: "Titan Neo Iv Blue Dial Leather Chronograph Watch",
    brand: "Titan",
    category: "Watches and Accessories",
    mrpInr: 8495,
    priceInr: 6995,
    rating: 4.7,
    reviewCount: 384,
    stock: 54,
    img: IMG_WATCH,
    gallery: [IMG_WATCH, IMG_FASHION, IMG_HERO],
    description: "Original Titan Neo chronograph wristwatch crafted with a deep navy sunray dial, brushed stainless steel case, and genuine stitched brown leather strap.",
    specs: { Brand: "Titan", WaterResistance: "5 ATM", Strap: "Genuine Leather", Warranty: "2 Years Titan India" },
    bestseller: true
  },
  {
    sku: "PRO-708",
    name: "Fossil Grant Stainless Steel Chronograph Watch",
    brand: "Fossil",
    category: "Watches and Accessories",
    mrpInr: 14495,
    priceInr: 11495,
    rating: 4.6,
    reviewCount: 276,
    stock: 28,
    img: IMG_WATCH,
    gallery: [IMG_WATCH, IMG_MENS, IMG_FASHION],
    description: "Classic Fossil Grant analog chronograph featuring three sub-dials, hardened mineral crystal glass, and timeless tailored styling.",
    specs: { Brand: "Fossil", Glass: "Mineral Crystal", WaterResistance: "5 ATM", Warranty: "2 Years International" }
  },
  {
    sku: "PRO-709",
    name: "Minimalist 10% Niacinamide & Hyaluronic Serum Duo",
    brand: "Minimalist",
    category: "Beauty and Personal Care",
    mrpInr: 1298,
    priceInr: 1099,
    rating: 4.7,
    reviewCount: 731,
    stock: 92,
    img: IMG_SKINCARE,
    gallery: [IMG_SKINCARE, IMG_BEAUTY, IMG_HOME],
    description: "Dermatologist-tested fragrance-free skincare duo formulated to refine pores, balance oil, and deliver deep 24-hour barrier hydration.",
    specs: { Brand: "Minimalist", SkinType: "All Skin Types", Volume: "30 ml \xD7 2", Testing: "Fragrance-Free" },
    bestseller: true
  },
  {
    sku: "PRO-710",
    name: "Philips 2200 Series Espresso Coffee Machine",
    brand: "Philips",
    category: "Home and Kitchen",
    mrpInr: 46990,
    priceInr: 39990,
    rating: 4.8,
    reviewCount: 215,
    stock: 17,
    img: IMG_ESPRESSO,
    gallery: [IMG_ESPRESSO, IMG_HOME, IMG_PURIFIER],
    description: "Brushed stainless steel espresso maker with classic milk frother, intuitive touch control panel, and ceramic grinder for caf\xE9-quality crema.",
    specs: { Brand: "Philips", Pressure: "15 Bar Pump", Material: "Stainless Steel", Warranty: "2 Years Philips India" }
  },
  {
    sku: "PRO-711",
    name: "Dyson Purifier Cool TP07 HEPA Smart Air Purifier",
    brand: "Dyson",
    category: "Smart Home and Appliances",
    mrpInr: 56900,
    priceInr: 49900,
    rating: 4.8,
    reviewCount: 312,
    stock: 15,
    img: IMG_PURIFIER,
    gallery: [IMG_PURIFIER, IMG_HOME, IMG_ELECTRONICS],
    description: "Fully sealed HEPA H13 smart air purifier capturing 99.95% of allergens and ultrafine pollutants with real-time LCD air-quality tracking.",
    specs: { Brand: "Dyson", Filter: "HEPA H13 + Activated Carbon", Control: "App + Voice Ready", Warranty: "2 Years Dyson India" }
  },
  {
    sku: "PRO-712",
    name: "Philips Smart Air Purifier AC1715/60 (380 sq.ft)",
    brand: "Philips",
    category: "Smart Home and Appliances",
    mrpInr: 22995,
    priceInr: 18999,
    rating: 4.6,
    reviewCount: 268,
    stock: 41,
    img: IMG_PURIFIER,
    gallery: [IMG_PURIFIER, IMG_ESPRESSO, IMG_HOME],
    description: "Quiet cylindrical bedroom air purifier with NanoProtect HEPA filtration, color-coded air-quality LED ring, and sleep mode.",
    specs: { Brand: "Philips", Coverage: "380 sq. ft.", Noise: "15 dB Sleep Mode", Warranty: "2 Years Philips India" }
  },
  {
    sku: "PRO-713",
    name: "Nike Air Zoom Pegasus 41 Running Shoes",
    brand: "Nike",
    category: "Footwear",
    mrpInr: 13995,
    priceInr: 11895,
    rating: 4.8,
    reviewCount: 549,
    stock: 64,
    img: IMG_SNEAKERS,
    gallery: [IMG_SNEAKERS, IMG_FITNESS, IMG_SPORTS],
    description: "Responsive road running sneakers featuring dual Air Zoom units, ReactX foam midsole, and breathable engineered mesh upper.",
    specs: { Brand: "Nike", Midsole: "ReactX + Dual Air Zoom", Upper: "Engineered Mesh", Closure: "Lace-Up" },
    bestseller: true
  },
  {
    sku: "PRO-714",
    name: "Decathlon Domyos Hex Dumbbell & Cork Yoga Kit",
    brand: "Decathlon",
    category: "Sports and Fitness",
    mrpInr: 4499,
    priceInr: 3499,
    rating: 4.7,
    reviewCount: 304,
    stock: 57,
    img: IMG_FITNESS,
    gallery: [IMG_FITNESS, IMG_SNEAKERS, IMG_SPORTS],
    description: "Complete home workout starter bundle pairing rubber-coated matte black hex dumbbells, natural grip cork yoga mat, and insulated steel flask.",
    specs: { Brand: "Decathlon", Material: "Rubber-Coated Steel / Cork", Level: "All Levels", Warranty: "2 Years" }
  },
  {
    sku: "PRO-715",
    name: "Levi's Classic Indigo Trucker Jacket & Oxford Shirt",
    brand: "Levi's",
    category: "Men's Clothing",
    mrpInr: 6999,
    priceInr: 5299,
    rating: 4.8,
    reviewCount: 416,
    stock: 39,
    img: IMG_MENS,
    gallery: [IMG_MENS, IMG_FASHION, IMG_SNEAKERS],
    description: "Signature Levi's indigo denim trucker jacket paired with a crisp breathable Oxford button-down shirt for timeless smart-casual layering.",
    specs: { Brand: "Levi's", Fabric: "100% Cotton Denim / Oxford", Fit: "Regular Fit", Care: "Machine Wash Cold" }
  }
];
function seedFlagshipRealBrandProducts() {
  const insertProd = db.prepare(`
    INSERT OR IGNORE INTO products (
      sku, name, category, brand, price, mrp_price, discount_percent, price_inr,
      margin_percent, rating, review_count, stock, description, image_url,
      gallery_json, specs_json, views_count, sold_count,
      is_featured, is_trending, is_bestseller, is_new_arrival, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, 1, ?)
  `);
  const insertImg = db.prepare(
    "INSERT INTO product_images (product_id, image_url, sort_order) VALUES (?, ?, ?)"
  );
  const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  db.exec("BEGIN TRANSACTION;");
  try {
    for (let i = 0; i < FLAGSHIP_REAL_PRODUCTS.length; i++) {
      const p = FLAGSHIP_REAL_PRODUCTS[i];
      const discountPercent = Math.max(0, Math.round((p.mrpInr - p.priceInr) / p.mrpInr * 100));
      const priceUsd = Math.round(p.priceInr / 84 * 100) / 100;
      const res = insertProd.run(
        p.sku,
        p.name,
        p.category,
        p.brand,
        priceUsd,
        p.mrpInr,
        discountPercent,
        p.priceInr,
        38 + i % 15,
        p.rating,
        p.reviewCount,
        p.stock,
        p.description,
        p.img,
        JSON.stringify(p.gallery),
        JSON.stringify({ ...p.specs, SKU: p.sku }),
        1800 + i * 240,
        210 + i * 32,
        p.bestseller ? 1 : 0,
        today
      );
      const prodId = Number(res.lastInsertRowid);
      if (prodId > 0) {
        p.gallery.forEach((gUrl, gi) => insertImg.run(prodId, gUrl, gi));
      }
    }
    db.exec("COMMIT;");
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
}
var AMAZON_FLAGSHIP_PRODUCTS = [
  {
    sku: "AMZ-801",
    name: "Apple iPhone 16 128GB Ultramarine",
    brand: "Apple",
    category: "Mobiles and Accessories",
    mrpInr: 79900,
    priceInr: 74900,
    rating: 4.9,
    reviewCount: 1420,
    stock: 46,
    img: IMG_PHONE,
    gallery: [IMG_PHONE, IMG_EARBUDS, IMG_TABLET],
    description: "Latest Apple iPhone 16 powered by A18 chip with Camera Control button, 48MP Fusion camera, Super Retina XDR OLED display, and all-day battery life.",
    specs: { Brand: "Apple", Storage: "128 GB", Processor: "Apple A18", Warranty: "1 Year Apple India" },
    bestseller: true
  },
  {
    sku: "AMZ-802",
    name: "Apple MacBook Pro 14-inch M3 Pro (18GB / 512GB)",
    brand: "Apple",
    category: "Laptops",
    mrpInr: 199900,
    priceInr: 184990,
    rating: 4.9,
    reviewCount: 512,
    stock: 15,
    img: IMG_LAPTOP,
    gallery: [IMG_LAPTOP, IMG_TABLET, IMG_ELECTRONICS],
    description: "Pro-grade Liquid Retina XDR display with ProMotion 120Hz, Apple M3 Pro chip, 18GB unified memory, Space Black aluminum enclosure, and up to 18 hours battery.",
    specs: { Brand: "Apple", Chip: "Apple M3 Pro", Memory: "18 GB Unified", Display: "14.2-inch XDR" },
    bestseller: true
  },
  {
    sku: "AMZ-803",
    name: "Apple iPad Air 11-inch M2 (128GB Wi-Fi)",
    brand: "Apple",
    category: "Laptops",
    mrpInr: 59900,
    priceInr: 54900,
    rating: 4.8,
    reviewCount: 688,
    stock: 34,
    img: IMG_TABLET,
    gallery: [IMG_TABLET, IMG_LAPTOP, IMG_PHONE],
    description: "Redesigned Apple iPad Air with M2 chip, landscape 12MP Ultra Wide camera, Liquid Retina display, and Apple Pencil Pro support.",
    specs: { Brand: "Apple", Chip: "Apple M2", Storage: "128 GB", Connectivity: "Wi-Fi 6E" },
    bestseller: true
  },
  {
    sku: "AMZ-804",
    name: "Apple Watch Series 9 GPS 45mm Aluminum",
    brand: "Apple",
    category: "Watches and Accessories",
    mrpInr: 44900,
    priceInr: 36999,
    rating: 4.8,
    reviewCount: 794,
    stock: 29,
    img: IMG_WATCH,
    gallery: [IMG_WATCH, IMG_PHONE, IMG_EARBUDS],
    description: "Apple Watch Series 9 with S9 SiP, Double Tap gesture, brighter Always-On Retina display, ECG, blood oxygen, and sleep tracking.",
    specs: { Brand: "Apple", CaseSize: "45 mm", WaterResistance: "50 m Swimproof", Warranty: "1 Year Apple India" }
  },
  {
    sku: "AMZ-805",
    name: "Samsung Galaxy S24 Ultra 5G (12GB / 256GB) Titanium",
    brand: "Samsung",
    category: "Mobiles and Accessories",
    mrpInr: 134999,
    priceInr: 119999,
    rating: 4.8,
    reviewCount: 1185,
    stock: 27,
    img: IMG_PHONE,
    gallery: [IMG_PHONE, IMG_TABLET, IMG_CAMERA],
    description: "Flagship Galaxy AI smartphone featuring titanium frame, built-in S Pen, 200MP quad telephoto camera, and Snapdragon 8 Gen 3.",
    specs: { Brand: "Samsung", Camera: "200 MP Quad", Display: "6.8-inch QHD+ 120Hz", Warranty: "1 Year Samsung India" },
    bestseller: true
  },
  {
    sku: "AMZ-806",
    name: "Samsung 55-inch Crystal 4K Vivid Pro Smart TV",
    brand: "Samsung",
    category: "Electronics",
    mrpInr: 64900,
    priceInr: 43990,
    rating: 4.6,
    reviewCount: 932,
    stock: 24,
    img: IMG_TV,
    gallery: [IMG_TV, IMG_EARBUDS, IMG_ELECTRONICS],
    description: "Ultra-slim Crystal Processor 4K LED TV with HDR10+, PurColor technology, Q-Symphony sound, and built-in smart streaming apps.",
    specs: { Brand: "Samsung", ScreenSize: "55 inch (138 cm)", Resolution: "4K Ultra HD", Warranty: "1 Year Comprehensive" },
    bestseller: true
  },
  {
    sku: "AMZ-807",
    name: "Samsung Galaxy Tab S9 FE+ 12.4-inch Wi-Fi (S Pen Included)",
    brand: "Samsung",
    category: "Laptops",
    mrpInr: 55999,
    priceInr: 41999,
    rating: 4.7,
    reviewCount: 412,
    stock: 21,
    img: IMG_TABLET,
    gallery: [IMG_TABLET, IMG_PHONE, IMG_LAPTOP],
    description: "Large 12.4-inch 90Hz Vision Booster tablet with IP68 dust and water resistance, dual AKG speakers, and in-box S Pen stylus.",
    specs: { Brand: "Samsung", Display: "12.4-inch 90Hz", Rating: "IP68", Stylus: "S Pen Included" }
  },
  {
    sku: "AMZ-808",
    name: "Sony Bravia 55-inch 4K Ultra HD Google TV (KD-55X74L)",
    brand: "Sony",
    category: "Electronics",
    mrpInr: 99900,
    priceInr: 54990,
    rating: 4.8,
    reviewCount: 846,
    stock: 18,
    img: IMG_TV,
    gallery: [IMG_TV, IMG_HEADPHONES, IMG_EARBUDS],
    description: "Sony Bravia 4K Processor X1 TV with Live Color, Dolby Audio Open Baffle speakers, Google TV, and Apple AirPlay support.",
    specs: { Brand: "Sony", ScreenSize: "55 inch", Sound: "20W Dolby Audio", OS: "Google TV" }
  },
  {
    sku: "AMZ-809",
    name: "Sony Alpha ZV-E10 Mirrorless Vlog Camera (16-50mm Kit)",
    brand: "Sony",
    category: "Electronics",
    mrpInr: 69990,
    priceInr: 57490,
    rating: 4.8,
    reviewCount: 374,
    stock: 16,
    img: IMG_CAMERA,
    gallery: [IMG_CAMERA, IMG_ELECTRONICS, IMG_HERO],
    description: "Interchangeable-lens APS-C 24.2MP mirrorless creator camera featuring 4K video, Real-time Eye AF, flip-out vari-angle screen, and directional mic.",
    specs: { Brand: "Sony", Sensor: "24.2 MP APS-C", Video: "4K 30p", Warranty: "2 Years Sony India" },
    bestseller: true
  },
  {
    sku: "AMZ-810",
    name: "Canon EOS R50 Mirrorless Camera (RF-S 18-45mm Lens)",
    brand: "Canon",
    category: "Electronics",
    mrpInr: 75995,
    priceInr: 63990,
    rating: 4.7,
    reviewCount: 288,
    stock: 19,
    img: IMG_CAMERA,
    gallery: [IMG_CAMERA, IMG_ELECTRONICS, IMG_LAPTOP],
    description: "Compact lightweight Canon EOS R50 mirrorless camera with Dual Pixel CMOS AF II, uncropped 4K 30p video, and creator-friendly touch screen.",
    specs: { Brand: "Canon", Sensor: "24.2 MP APS-C", Lens: "18-45mm IS STM", Warranty: "2 Years Canon India" }
  },
  {
    sku: "AMZ-811",
    name: "LG 43-inch 4K Ultra HD Smart LED TV (webOS)",
    brand: "LG",
    category: "Smart Home and Appliances",
    mrpInr: 49990,
    priceInr: 31990,
    rating: 4.5,
    reviewCount: 615,
    stock: 30,
    img: IMG_TV,
    gallery: [IMG_TV, IMG_PURIFIER, IMG_HOME],
    description: "LG \u03B15 AI Processor 4K TV with HDR10 Pro, AI Sound Pro, Game Optimizer, and intuitive Magic Remote control.",
    specs: { Brand: "LG", ScreenSize: "43 inch (108 cm)", OS: "webOS Smart TV", Warranty: "1 Year LG India" }
  },
  {
    sku: "AMZ-812",
    name: "Philips Digital Air Fryer HD9252/90 (4.1L, Touch Panel)",
    brand: "Philips",
    category: "Home and Kitchen",
    mrpInr: 12995,
    priceInr: 8499,
    rating: 4.7,
    reviewCount: 2340,
    stock: 72,
    img: IMG_AIRFRYER,
    gallery: [IMG_AIRFRYER, IMG_ESPRESSO, IMG_HOME],
    description: "Rapid Air Technology air fryer for crispy fries, tikka, and baking with up to 90% less fat, 7 preset menus, and dishwasher-safe basket.",
    specs: { Brand: "Philips", Capacity: "4.1 Litres", Power: "1400W", Warranty: "2 Years Philips India" },
    bestseller: true
  },
  {
    sku: "AMZ-813",
    name: "Havells Prolife Grande Digital Air Fryer 6.5L",
    brand: "Havells",
    category: "Smart Home and Appliances",
    mrpInr: 15995,
    priceInr: 10299,
    rating: 4.5,
    reviewCount: 418,
    stock: 42,
    img: IMG_AIRFRYER,
    gallery: [IMG_AIRFRYER, IMG_PURIFIER, IMG_ESPRESSO],
    description: "Family-sized 6.5L matte black digital air fryer with Aero Crisp 360\xB0 circulation, 10 preset touch controls, and auto shut-off safety.",
    specs: { Brand: "Havells", Capacity: "6.5 Litres", Power: "1700W", Warranty: "2 Years Havells India" }
  },
  {
    sku: "AMZ-814",
    name: "JBL Flip 6 Waterproof Portable Bluetooth Speaker",
    brand: "JBL",
    category: "Electronics",
    mrpInr: 13999,
    priceInr: 9999,
    rating: 4.8,
    reviewCount: 1840,
    stock: 56,
    img: IMG_EARBUDS,
    gallery: [IMG_EARBUDS, IMG_HEADPHONES, IMG_ELECTRONICS],
    description: "Powerful 2-way JBL Original Pro Sound speaker with IP67 waterproof & dustproof protection, PartyBoost pairing, and 12 hours playtime.",
    specs: { Brand: "JBL", Rating: "IP67", Battery: "12 Hours", Warranty: "1 Year JBL India" }
  },
  {
    sku: "AMZ-815",
    name: "boAt Airdopes 141 ANC True Wireless Earbuds (42H)",
    brand: "boAt",
    category: "Mobiles and Accessories",
    mrpInr: 5990,
    priceInr: 1699,
    rating: 4.4,
    reviewCount: 3820,
    stock: 145,
    img: IMG_EARBUDS,
    gallery: [IMG_EARBUDS, IMG_PHONE, IMG_HEADPHONES],
    description: "Up to 32dB Active Noise Cancellation, 10mm bass drivers, BEAST low-latency gaming mode, and ASAP fast charging.",
    specs: { Brand: "boAt", Playtime: "42 Hours", ANC: "32 dB", Warranty: "1 Year boAt India" }
  },
  {
    sku: "AMZ-816",
    name: "Casio G-Shock GA-2100 Analog-Digital Stealth Watch",
    brand: "Casio",
    category: "Watches and Accessories",
    mrpInr: 9195,
    priceInr: 8275,
    rating: 4.8,
    reviewCount: 1120,
    stock: 38,
    img: IMG_WATCH,
    gallery: [IMG_WATCH, IMG_FASHION, IMG_MENS],
    description: "Iconic octagonal Carbon Core Guard G-Shock watch with shock resistance, 200m water resistance, world time, and double LED illuminator.",
    specs: { Brand: "Casio", WaterResistance: "200 m", Glass: "Mineral Glass", Warranty: "2 Years Casio India" }
  },
  {
    sku: "AMZ-817",
    name: "Levi's 501 Original Straight Fit Raw Indigo Jeans",
    brand: "Levi's",
    category: "Men's Clothing",
    mrpInr: 4599,
    priceInr: 3299,
    rating: 4.7,
    reviewCount: 946,
    stock: 82,
    img: IMG_DENIM,
    gallery: [IMG_DENIM, IMG_MENS, IMG_FASHION],
    description: "Authentic Levi's 501 straight-fit button-fly denim crafted from heavyweight 100% cotton indigo twill with classic red tab detail.",
    specs: { Brand: "Levi's", Fabric: "100% Cotton Denim", Fit: "Straight Fit", Care: "Machine Wash Cold" },
    bestseller: true
  },
  {
    sku: "AMZ-818",
    name: "American Tourister 55cm Hardshell Cabin Trolley Bag",
    brand: "American Tourister",
    category: "Fashion",
    mrpInr: 7999,
    priceInr: 3499,
    rating: 4.6,
    reviewCount: 1520,
    stock: 61,
    img: IMG_BACKPACK,
    gallery: [IMG_BACKPACK, IMG_FASHION, IMG_LAPTOP],
    description: "Lightweight scratch-resistant polycarbonate cabin spinner suitcase with 360\xB0 dual silent wheels, recessed TSA lock, and telescoping handle.",
    specs: { Brand: "American Tourister", Size: "55 cm Cabin", Material: "Polycarbonate", Warranty: "3 Years Global" }
  },
  {
    sku: "AMZ-819",
    name: "Wildcraft 35L Water-Resistant Commuter Laptop Backpack",
    brand: "Wildcraft",
    category: "Fashion",
    mrpInr: 2899,
    priceInr: 1799,
    rating: 4.5,
    reviewCount: 890,
    stock: 95,
    img: IMG_BACKPACK,
    gallery: [IMG_BACKPACK, IMG_LAPTOP, IMG_DENIM],
    description: "Structured 3-compartment laptop backpack fitting up to 16-inch notebooks with ergonomic padded shoulder straps and rain-resistant shell.",
    specs: { Brand: "Wildcraft", Capacity: "35 Litres", LaptopFit: "Up to 16 inch", Warranty: "5 Years" }
  },
  {
    sku: "AMZ-820",
    name: "Adidas Ultraboost Light Running Shoes (Cloud White)",
    brand: "Adidas",
    category: "Footwear",
    mrpInr: 18999,
    priceInr: 12999,
    rating: 4.8,
    reviewCount: 612,
    stock: 33,
    img: IMG_SNEAKERS,
    gallery: [IMG_SNEAKERS, IMG_FITNESS, IMG_DENIM],
    description: "Our lightest Boost cushioning ever paired with breathable Primeknit+ upper and Continental rubber outsole for all-weather grip.",
    specs: { Brand: "Adidas", Cushioning: "Light Boost", Outsole: "Continental Rubber", Closure: "Lace-Up" }
  }
];
function seedAmazonStyleProducts() {
  const insertProd = db.prepare(`
    INSERT OR IGNORE INTO products (
      sku, name, category, brand, price, mrp_price, discount_percent, price_inr,
      margin_percent, rating, review_count, stock, description, image_url,
      gallery_json, specs_json, views_count, sold_count,
      is_featured, is_trending, is_bestseller, is_new_arrival, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, 1, ?)
  `);
  const insertImg = db.prepare(
    "INSERT INTO product_images (product_id, image_url, sort_order) VALUES (?, ?, ?)"
  );
  const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  db.exec("BEGIN TRANSACTION;");
  try {
    for (let i = 0; i < AMAZON_FLAGSHIP_PRODUCTS.length; i++) {
      const p = AMAZON_FLAGSHIP_PRODUCTS[i];
      const discountPercent = Math.max(0, Math.round((p.mrpInr - p.priceInr) / p.mrpInr * 100));
      const priceUsd = Math.round(p.priceInr / 84 * 100) / 100;
      const res = insertProd.run(
        p.sku,
        p.name,
        p.category,
        p.brand,
        priceUsd,
        p.mrpInr,
        discountPercent,
        p.priceInr,
        36 + i % 16,
        p.rating,
        p.reviewCount,
        p.stock,
        p.description,
        p.img,
        JSON.stringify(p.gallery),
        JSON.stringify({ ...p.specs, SKU: p.sku }),
        2600 + i * 310,
        340 + i * 48,
        p.bestseller ? 1 : 0,
        today
      );
      const prodId = Number(res.lastInsertRowid);
      if (prodId > 0) {
        p.gallery.forEach((gUrl, gi) => insertImg.run(prodId, gUrl, gi));
      }
    }
    db.exec("COMMIT;");
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
}
function bootstrapStoreDatabase() {
  initStoreSchema();
  seedStoreCategories();
  seedCoupons();
  seed225ProductsIfNeeded();
  seedFlagshipRealBrandProducts();
  seedAmazonStyleProducts();
  refreshProductImages();
  refreshProductBrands();
  seedDemoShopperAndStoreData();
}

// server/storeRoutes.ts
import crypto2 from "node:crypto";
import { Router } from "express";
import { z } from "zod";
function isSafeImageUrl(url) {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith("/src/assets/")) return true;
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed.length <= 26e5;
  }
  return false;
}
var safeImageSchema = z.string().trim().max(265e4, "Image payload is too large (max ~1.8 MB).").refine(isSafeImageUrl, "Invalid image URL or format. Allowed: HTTPS URL, JPEG, PNG, or WebP.");
function optionalAuth(req, _res, next) {
  const authHeader = req.headers.authorization || "";
  if (authHeader.startsWith("Bearer ")) {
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
function handleErr(res, err, fallback = "Request failed") {
  if (err instanceof z.ZodError) {
    res.status(400).json({ error: err.issues[0]?.message || "Validation error" });
    return;
  }
  const msg = err instanceof Error ? err.message : fallback;
  res.status(500).json({ error: msg });
}
function getCoupon(code) {
  const clean = code.trim().toUpperCase();
  if (!clean) return null;
  const row = db.prepare("SELECT * FROM coupons WHERE code = ? AND active = 1").get(clean);
  return row || null;
}
function computeCartPayload(userId, couponCode = "") {
  const rows = db.prepare(
    `SELECT c.product_id, c.quantity, p.*
       FROM cart_items c
       JOIN products p ON p.id = c.product_id
       WHERE c.user_id = ?
       ORDER BY c.updated_at DESC`
  ).all(userId);
  const items = rows.map((r) => {
    const product = mapRichProduct(r);
    const qty = Number(r.quantity);
    const unitPriceInr = product.priceInr || Math.round(product.price * 84);
    return {
      productId: product.id,
      quantity: qty,
      product,
      unitPriceInr,
      lineTotalInr: unitPriceInr * qty
    };
  });
  const subtotalInr = items.reduce((s, it) => s + it.lineTotalInr, 0);
  let discountInr = 0;
  let appliedCoupon = null;
  let couponMessage = "";
  if (couponCode.trim()) {
    const coupon = getCoupon(couponCode);
    if (!coupon) {
      couponMessage = "Coupon code is invalid or expired.";
    } else if (subtotalInr < coupon.min_order_inr) {
      couponMessage = `Minimum order \u20B9${coupon.min_order_inr.toLocaleString("en-IN")} required for ${coupon.code}.`;
    } else {
      discountInr = Math.min(
        coupon.max_discount_inr,
        Math.round(subtotalInr * coupon.discount_percent / 100)
      );
      appliedCoupon = {
        code: coupon.code,
        discountPercent: coupon.discount_percent,
        description: coupon.description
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
    couponMessage
  };
}
function getOrderWithItems(orderRow) {
  const items = db.prepare("SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC").all(Number(orderRow.id));
  return {
    id: Number(orderRow.id),
    orderCode: String(orderRow.order_code),
    userId: orderRow.user_id ? Number(orderRow.user_id) : null,
    customerId: String(orderRow.customer_id),
    subtotalInr: Number(orderRow.subtotal_inr),
    discountInr: Number(orderRow.discount_inr),
    couponCode: String(orderRow.coupon_code || ""),
    deliveryInr: Number(orderRow.delivery_inr),
    totalInr: Number(orderRow.total_inr),
    paymentMethod: String(orderRow.payment_method),
    paymentStatus: String(orderRow.payment_status),
    status: String(orderRow.status),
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
      lineTotalInr: Number(it.line_total_inr)
    }))
  };
}
function getRecommendationsPayload(user, seedProductId) {
  const all = getAllRichProducts();
  const preferredCats = /* @__PURE__ */ new Map();
  const viewedIds = /* @__PURE__ */ new Set();
  const orderedIds = /* @__PURE__ */ new Set();
  if (user) {
    const acts = db.prepare(
      "SELECT event_type, product_id, category FROM customer_activities WHERE user_id = ? ORDER BY id DESC LIMIT 120"
    ).all(user.id);
    acts.forEach((a) => {
      const w = a.event_type === "purchase" ? 5 : a.event_type === "cart_add" ? 3 : a.event_type === "wishlist_add" ? 2.5 : 1;
      if (a.category) preferredCats.set(a.category, (preferredCats.get(a.category) || 0) + w);
      if (a.product_id && a.event_type === "view") viewedIds.add(a.product_id);
      if (a.product_id && a.event_type === "purchase") orderedIds.add(a.product_id);
    });
  }
  let seedProd = null;
  if (seedProductId) {
    seedProd = getStoreProductById(seedProductId);
    if (seedProd) {
      preferredCats.set(seedProd.category, (preferredCats.get(seedProd.category) || 0) + 6);
    }
  }
  const scored = all.filter((p) => !seedProd || p.id !== seedProd.id).map((p) => {
    const catScore = preferredCats.get(p.category) || 0;
    const popScore = Math.log1p(p.soldCount || 0) * 1.4 + (p.rating || 4) * 1.8;
    const discScore = (p.discountPercent || 0) * 0.08;
    const freshBonus = orderedIds.has(p.id) ? -2 : 0;
    return {
      product: p,
      score: catScore * 2.2 + popScore + discScore + freshBonus,
      reason: catScore > 0 ? `Matches your interest in ${p.category}` : p.isBestseller ? "Best-seller among similar shoppers" : "Top-rated pick for you"
    };
  }).sort((a, b) => b.score - a.score);
  const recommendedForYou = scored.slice(0, 12).map((s) => ({ ...s.product, matchReason: s.reason }));
  const recentlyViewed = [...viewedIds].slice(0, 8).map((id) => all.find((p) => p.id === id)).filter((p) => Boolean(p));
  const similarProducts = seedProd ? all.filter((p) => p.id !== seedProd.id && p.category === seedProd.category).slice(0, 8) : all.filter((p) => p.isTrending).slice(0, 8);
  const fbtPool = seedProd ? all.filter((p) => p.id !== seedProd.id && p.category !== seedProd.category && p.stock > 0) : all.filter((p) => p.isBestseller && p.stock > 0);
  const frequentlyBoughtTogether = fbtPool.sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0)).slice(0, 4);
  const topInterestCats = [...preferredCats.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([cat]) => cat);
  return {
    recommendedForYou,
    recentlyViewed: recentlyViewed.length > 0 ? recentlyViewed : all.filter((p) => p.isNewArrival).slice(0, 6),
    similarProducts,
    frequentlyBoughtTogether,
    topInterestCategories: topInterestCats
  };
}
function getStoreCategories() {
  const rows = db.prepare(
    `SELECT c.id, c.name, c.slug, c.description, c.image_url, c.display_order,
              COUNT(p.id) as product_count
       FROM categories c
       LEFT JOIN products p ON p.category = c.name
       GROUP BY c.id
       ORDER BY c.display_order ASC, c.name ASC`
  ).all();
  return rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    slug: String(r.slug),
    description: String(r.description || ""),
    imageUrl: String(r.image_url || IMG_ELECTRONICS),
    productCount: Number(r.product_count || 0)
  }));
}
function createStoreRouter(requireAuth2, requireAdmin2) {
  const router = Router();
  router.post("/shop/auth/register", (req, res) => {
    try {
      const schema = z.object({
        name: z.string().trim().min(2, "Full name is required").max(80),
        email: z.string().trim().email("Valid email is required").max(120),
        phone: z.string().trim().min(7, "Valid phone number is required").max(20).optional().or(z.literal("")),
        password: z.string().min(6, "Password must be at least 6 characters").max(128)
      });
      const parsed = schema.parse(req.body);
      const email = parsed.email.toLowerCase();
      const dup = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
      if (dup) {
        res.status(409).json({ error: "An account with this email already exists." });
        return;
      }
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const today = now.slice(0, 10);
      const linkedCustomerId = `SHOP-${Math.floor(1e4 + Math.random() * 89999)}`;
      const passHash = hashPassword(parsed.password);
      db.exec("BEGIN TRANSACTION;");
      let userId = 0;
      try {
        const resUser = db.prepare(
          `INSERT INTO users (name, email, password_hash, role, auth_provider, avatar_url, phone, linked_customer_id, created_at)
             VALUES (?, ?, ?, 'customer', 'local', '', ?, ?, ?)`
        ).run(parsed.name, email, passHash, parsed.phone || "", linkedCustomerId, now);
        userId = Number(resUser.lastInsertRowid);
        db.prepare(
          `INSERT INTO customers (
            customer_id, name, email, age, gender, city,
            purchase_frequency, total_spending, last_purchase_date,
            first_purchase_date, product_category, created_at
          ) VALUES (?, ?, ?, 28, 'Unspecified', 'Bengaluru', 1, 0, ?, ?, 'Electronics', ?)`
        ).run(linkedCustomerId, parsed.name, email, today, today, today);
        db.exec("COMMIT;");
      } catch (err) {
        db.exec("ROLLBACK;");
        throw err;
      }
      const token = createSession(userId);
      res.status(201).json({
        token,
        user: {
          id: userId,
          name: parsed.name,
          email,
          role: "customer",
          authProvider: "local",
          avatarUrl: "",
          phone: parsed.phone || "",
          linkedCustomerId,
          createdAt: now
        }
      });
    } catch (err) {
      handleErr(res, err, "Customer registration failed");
    }
  });
  router.post("/shop/auth/login", (req, res) => {
    try {
      const parsed = z.object({
        email: z.string().trim().email("Valid email is required"),
        password: z.string().min(1, "Password is required")
      }).parse(req.body);
      const email = parsed.email.toLowerCase();
      const row = db.prepare(
        "SELECT id, name, email, password_hash, role, auth_provider, avatar_url, phone, linked_customer_id, created_at FROM users WHERE email = ?"
      ).get(email);
      if (!row || !verifyPassword(parsed.password, row.password_hash)) {
        res.status(401).json({ error: "Invalid email or password." });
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
          authProvider: row.auth_provider || "local",
          avatarUrl: row.avatar_url || "",
          phone: row.phone || "",
          linkedCustomerId: row.linked_customer_id || "",
          createdAt: row.created_at
        }
      });
    } catch (err) {
      handleErr(res, err, "Sign in failed");
    }
  });
  router.post("/shop/auth/demo", (_req, res) => {
    try {
      const row = db.prepare(
        "SELECT id, name, email, role, auth_provider, avatar_url, phone, linked_customer_id, created_at FROM users WHERE email = ?"
      ).get("shopper@retailiq.in");
      if (!row) {
        res.status(404).json({ error: "Demo shopper account is not available." });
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
          authProvider: String(row.auth_provider || "local"),
          avatarUrl: String(row.avatar_url || ""),
          phone: String(row.phone || ""),
          linkedCustomerId: String(row.linked_customer_id || ""),
          createdAt: String(row.created_at)
        }
      });
    } catch (err) {
      handleErr(res, err, "Demo shopper sign in failed");
    }
  });
  router.post("/shop/auth/google", async (req, res) => {
    try {
      const { accessToken } = z.object({ accessToken: z.string().min(10, "Google access token is required") }).parse(req.body);
      const profileRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (!profileRes.ok) {
        res.status(401).json({ error: "Could not verify your Google account. Please try again." });
        return;
      }
      const profile = await profileRes.json();
      if (!profile.email) {
        res.status(401).json({ error: "Google account did not return an email address." });
        return;
      }
      const email = profile.email.toLowerCase();
      const displayName = (profile.name || email.split("@")[0]).slice(0, 80);
      const avatarUrl = profile.picture && profile.picture.startsWith("https://") ? profile.picture : "";
      const existing = db.prepare(
        "SELECT id, name, email, role, auth_provider, avatar_url, phone, linked_customer_id, created_at FROM users WHERE email = ?"
      ).get(email);
      let userObj;
      if (existing) {
        db.prepare("UPDATE users SET name = ?, avatar_url = ? WHERE id = ?").run(
          displayName,
          avatarUrl || existing.avatar_url || "",
          existing.id
        );
        userObj = {
          id: existing.id,
          name: displayName,
          email: existing.email,
          role: existing.role,
          authProvider: existing.auth_provider || "google",
          avatarUrl: avatarUrl || existing.avatar_url || "",
          phone: existing.phone || "",
          linkedCustomerId: existing.linked_customer_id || "",
          createdAt: existing.created_at
        };
      } else {
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const today = now.slice(0, 10);
        const linkedCustomerId = `SHOP-${Math.floor(1e4 + Math.random() * 89999)}`;
        const unusablePass = hashPassword(crypto2.randomBytes(32).toString("hex"));
        let userId = 0;
        db.exec("BEGIN TRANSACTION;");
        try {
          const inserted = db.prepare(
            `INSERT INTO users (name, email, password_hash, role, auth_provider, avatar_url, phone, linked_customer_id, created_at)
               VALUES (?, ?, ?, 'customer', 'google', ?, '', ?, ?)`
          ).run(displayName, email, unusablePass, avatarUrl, linkedCustomerId, now);
          userId = Number(inserted.lastInsertRowid);
          db.prepare(
            `INSERT INTO customers (
              customer_id, name, email, age, gender, city,
              purchase_frequency, total_spending, last_purchase_date,
              first_purchase_date, product_category, created_at
            ) VALUES (?, ?, ?, 28, 'Unspecified', 'Bengaluru', 1, 0, ?, ?, 'Electronics', ?)`
          ).run(linkedCustomerId, displayName, email, today, today, today);
          db.exec("COMMIT;");
        } catch (err) {
          db.exec("ROLLBACK;");
          throw err;
        }
        userObj = {
          id: userId,
          name: displayName,
          email,
          role: "customer",
          authProvider: "google",
          avatarUrl,
          phone: "",
          linkedCustomerId,
          createdAt: now
        };
      }
      const token = createSession(userObj.id);
      res.json({ token, user: userObj });
    } catch (err) {
      handleErr(res, err, "Google sign-in failed");
    }
  });
  router.post("/shop/auth/clerk", (req, res) => {
    try {
      const parsed = z.object({
        email: z.string().email(),
        name: z.string().optional(),
        avatarUrl: z.string().optional()
      }).parse(req.body);
      const email = parsed.email.toLowerCase();
      const displayName = (parsed.name || email.split("@")[0]).slice(0, 80);
      const avatarUrl = parsed.avatarUrl && parsed.avatarUrl.startsWith("https://") ? parsed.avatarUrl : "";
      const existing = db.prepare(
        "SELECT id, name, email, role, auth_provider, avatar_url, phone, linked_customer_id, created_at FROM users WHERE email = ?"
      ).get(email);
      let userObj;
      if (existing) {
        db.prepare("UPDATE users SET name = ?, avatar_url = ? WHERE id = ?").run(
          displayName,
          avatarUrl || existing.avatar_url || "",
          existing.id
        );
        userObj = {
          id: existing.id,
          name: displayName,
          email: existing.email,
          role: existing.role,
          authProvider: existing.auth_provider || "google",
          avatarUrl: avatarUrl || existing.avatar_url || "",
          phone: existing.phone || "",
          linkedCustomerId: existing.linked_customer_id || "",
          createdAt: existing.created_at
        };
      } else {
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const today = now.slice(0, 10);
        const linkedCustomerId = `SHOP-${Math.floor(1e4 + Math.random() * 89999)}`;
        const unusablePass = hashPassword(crypto2.randomBytes(32).toString("hex"));
        let userId = 0;
        db.exec("BEGIN TRANSACTION;");
        try {
          const inserted = db.prepare(
            `INSERT INTO users (name, email, password_hash, role, auth_provider, avatar_url, phone, linked_customer_id, created_at)
               VALUES (?, ?, ?, 'customer', 'google', ?, '', ?, ?)`
          ).run(displayName, email, unusablePass, avatarUrl, linkedCustomerId, now);
          userId = Number(inserted.lastInsertRowid);
          db.prepare(
            `INSERT INTO customers (
              customer_id, name, email, age, gender, city,
              purchase_frequency, total_spending, last_purchase_date,
              first_purchase_date, product_category, created_at
            ) VALUES (?, ?, ?, 28, 'Unspecified', 'Bengaluru', 1, 0, ?, ?, 'Electronics', ?)`
          ).run(linkedCustomerId, displayName, email, today, today, today);
          db.exec("COMMIT;");
        } catch (err) {
          db.exec("ROLLBACK;");
          throw err;
        }
        userObj = {
          id: userId,
          name: displayName,
          email,
          role: "customer",
          authProvider: "google",
          avatarUrl,
          phone: "",
          linkedCustomerId,
          createdAt: now
        };
      }
      const token = createSession(userObj.id);
      res.json({ token, user: userObj });
    } catch (err) {
      handleErr(res, err, "Clerk sign-in failed");
    }
  });
  router.post("/shop/auth/logout", requireAuth2, (req, res) => {
    if (req.authToken) deleteSession(req.authToken);
    res.json({ ok: true });
  });
  router.get("/shop/auth/me", requireAuth2, (req, res) => {
    res.json({ user: req.user });
  });
  router.put("/shop/profile", requireAuth2, (req, res) => {
    try {
      const parsed = z.object({
        name: z.string().trim().min(2).max(80),
        phone: z.string().trim().max(20).optional().default("")
      }).parse(req.body);
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }
      db.prepare("UPDATE users SET name = ?, phone = ? WHERE id = ?").run(
        parsed.name,
        parsed.phone,
        req.user.id
      );
      if (req.user.linkedCustomerId) {
        db.prepare("UPDATE customers SET name = ? WHERE customer_id = ?").run(
          parsed.name,
          req.user.linkedCustomerId
        );
      }
      res.json({ user: { ...req.user, name: parsed.name, phone: parsed.phone } });
    } catch (err) {
      handleErr(res, err, "Failed to update profile");
    }
  });
  router.get("/shop/addresses", requireAuth2, (req, res) => {
    const rows = db.prepare("SELECT * FROM customer_addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC").all(req.user.id);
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
        isDefault: Number(r.is_default) === 1
      }))
    });
  });
  router.post("/shop/addresses", requireAuth2, (req, res) => {
    try {
      const parsed = z.object({
        label: z.string().trim().min(1).max(30).default("Home"),
        recipientName: z.string().trim().min(2).max(80),
        phone: z.string().trim().min(7).max(20),
        street: z.string().trim().min(5).max(200),
        city: z.string().trim().min(2).max(60),
        state: z.string().trim().min(2).max(60),
        postalCode: z.string().trim().min(4).max(12),
        isDefault: z.boolean().optional().default(false)
      }).parse(req.body);
      if (parsed.isDefault) {
        db.prepare("UPDATE customer_addresses SET is_default = 0 WHERE user_id = ?").run(req.user.id);
      }
      const resIns = db.prepare(
        `INSERT INTO customer_addresses (user_id, label, recipient_name, phone, street, city, state, postal_code, is_default, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        req.user.id,
        parsed.label,
        parsed.recipientName,
        parsed.phone,
        parsed.street,
        parsed.city,
        parsed.state,
        parsed.postalCode,
        parsed.isDefault ? 1 : 0,
        (/* @__PURE__ */ new Date()).toISOString()
      );
      res.status(201).json({ id: Number(resIns.lastInsertRowid) });
    } catch (err) {
      handleErr(res, err, "Failed to save address");
    }
  });
  router.delete("/shop/addresses/:id", requireAuth2, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Invalid address ID." });
      return;
    }
    db.prepare("DELETE FROM customer_addresses WHERE id = ? AND user_id = ?").run(id, req.user.id);
    res.json({ ok: true });
  });
  router.get("/shop/categories", (_req, res) => {
    res.json({ categories: getStoreCategories() });
  });
  router.get("/shop/coupons", (_req, res) => {
    const rows = db.prepare("SELECT code, discount_percent, min_order_inr, max_discount_inr, description FROM coupons WHERE active = 1").all();
    res.json({
      coupons: rows.map((r) => ({
        code: String(r.code),
        discountPercent: Number(r.discount_percent),
        minOrderInr: Number(r.min_order_inr),
        maxDiscountInr: Number(r.max_discount_inr),
        description: String(r.description)
      }))
    });
  });
  router.get("/shop/home", optionalAuth, (req, res) => {
    try {
      const all = getAllRichProducts();
      const categories = getStoreCategories();
      const recs = getRecommendationsPayload(req.user);
      const flagshipBrands = /* @__PURE__ */ new Set(["Apple", "Samsung", "OnePlus", "Sony", "HP", "Dell", "Lenovo", "ASUS"]);
      const applianceBrands = /* @__PURE__ */ new Set(["Sony", "Samsung", "LG", "Canon", "Philips", "Dyson", "Havells", "Prestige", "Wipro", "Xiaomi"]);
      const fashionBrands = /* @__PURE__ */ new Set(["Levi's", "Nike", "Adidas", "Puma", "Zara", "H&M", "Biba", "Allen Solly", "Titan", "Casio", "American Tourister", "Wildcraft"]);
      const brandCounts = /* @__PURE__ */ new Map();
      for (const p of all) {
        if (p.brand) brandCounts.set(p.brand, (brandCounts.get(p.brand) || 0) + 1);
      }
      const priorityBrands = ["Apple", "Samsung", "Sony", "OnePlus", "HP", "Dell", "Lenovo", "Nike", "Adidas", "Levi's", "Titan", "Casio", "Philips", "Dyson", "JBL", "boAt", "Minimalist", "American Tourister"];
      const topBrands = priorityBrands.filter((b) => brandCounts.has(b)).map((b) => ({ name: b, count: brandCounts.get(b) || 0 }));
      res.json({
        categories,
        totalProducts: all.length,
        featured: all.filter((p) => p.isFeatured).slice(0, 10),
        trending: all.filter((p) => p.isTrending).slice(0, 10),
        bestsellers: [...all].sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0)).slice(0, 10),
        newArrivals: all.filter((p) => p.isNewArrival).slice(0, 10),
        topDeals: [...all].filter((p) => (p.discountPercent || 0) >= 20).sort((a, b) => (b.discountPercent || 0) - (a.discountPercent || 0)).slice(0, 10),
        appleAndFlagships: all.filter((p) => flagshipBrands.has(p.brand || "")).slice(0, 10),
        tvsAndAppliances: all.filter(
          (p) => applianceBrands.has(p.brand || "") && /\b(tv|air fryer|purifier|camera|espresso|vacuum|projector)\b/i.test(p.name)
        ).slice(0, 10),
        fashionAndFootwear: all.filter(
          (p) => fashionBrands.has(p.brand || "") && ["Men's Clothing", "Women's Clothing", "Fashion", "Footwear", "Watches and Accessories"].includes(p.category)
        ).slice(0, 10),
        topBrands,
        recommendations: recs.recommendedForYou.slice(0, 10)
      });
    } catch (err) {
      handleErr(res, err, "Failed to load storefront home");
    }
  });
  router.get("/shop/pharmacy/nearby", async (req, res) => {
    try {
      const city = String(req.query.city || "").trim();
      const type = String(req.query.type || "all").trim().toLowerCase();
      if (!city || city.length < 2) {
        res.status(400).json({ error: "Please enter a city, area, or pincode." });
        return;
      }
      const keyword = type === "hospital" ? "hospital" : type === "clinic" ? "clinic" : type === "pharmacy" ? "pharmacy" : "hospital";
      const queryLooksLikeName = /hospital|clinic|medical|pharmacy|medplus|apollo|aiims|fortis|max|medanta|chemist/i.test(city);
      const primaryQuery = queryLooksLikeName ? city : `${keyword} in ${city}`;
      const fetchOsm = async (qStr) => {
        const url = `https://nominatim.openstreetmap.org/search?format=json&limit=12&addressdetails=1&q=${encodeURIComponent(qStr)}`;
        const osmRes = await fetch(url, {
          headers: { "User-Agent": "RetailIQStore/1.0 (https://localhost:3000)" }
        });
        if (!osmRes.ok) return [];
        return await osmRes.json();
      };
      let raw = await fetchOsm(primaryQuery);
      if (raw.length === 0 && primaryQuery !== city) {
        raw = await fetchOsm(city);
      }
      const places = raw.map((item) => {
        const displayName = item.display_name || "";
        const name = item.name || displayName.split(",")[0] || "Medical Facility";
        const kind = item.type || item.class || "medical";
        return {
          id: item.place_id,
          name,
          address: displayName,
          type: kind,
          lat: item.lat,
          lon: item.lon,
          mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
            `${item.lat},${item.lon}`
          )}`
        };
      });
      res.json({ places });
    } catch (err) {
      handleErr(res, err, "Could not search nearby medical facilities");
    }
  });
  router.get("/shop/pharmacy/drug-info", async (req, res) => {
    try {
      const q = String(req.query.q || "").trim();
      if (!q || q.length < 2) {
        res.status(400).json({ error: "Please enter a medicine or salt name." });
        return;
      }
      const cleanTerm = q.replace(/[^a-zA-Z0-9\s-]/g, " ").trim().split(/\s+/).slice(0, 2).join("+");
      const url = `https://api.fda.gov/drug/label.json?search=(openfda.brand_name:${cleanTerm}+OR+openfda.generic_name:${cleanTerm}+OR+active_ingredient:${cleanTerm})&limit=3`;
      const fdaRes = await fetch(url);
      if (!fdaRes.ok) {
        res.json({ results: [] });
        return;
      }
      const data = await fdaRes.json();
      const results = (data.results || []).map((item) => {
        const openfda = item.openfda || {};
        const pickText = (key) => {
          const arr = item[key];
          return arr && arr[0] ? arr[0].slice(0, 500) : "";
        };
        return {
          brandName: openfda.brand_name?.[0] || q,
          genericName: openfda.generic_name?.[0] || pickText("active_ingredient") || "Not specified",
          manufacturer: openfda.manufacturer_name?.[0] || "Verified Pharmaceutical Manufacturer",
          uses: pickText("indications_and_usage") || pickText("purpose") || "Consult your physician for exact clinical indications.",
          dosage: pickText("dosage_and_administration") || "Take as directed by your physician.",
          warnings: pickText("warnings") || pickText("warnings_and_cautions") || "Keep out of reach of children. Do not exceed recommended dose."
        };
      });
      res.json({ results });
    } catch (err) {
      handleErr(res, err, "Could not fetch live drug details");
    }
  });
  router.get("/shop/products", (req, res) => {
    try {
      const search = String(req.query.search || "").trim().toLowerCase();
      const category = String(req.query.category || "").trim();
      const brand = String(req.query.brand || "").trim();
      const minPrice = Number(req.query.minPrice || 0);
      const maxPrice = Number(req.query.maxPrice || 0);
      const minRating = Number(req.query.minRating || 0);
      const minDiscount = Number(req.query.minDiscount || 0);
      const inStock = req.query.inStock === "true";
      const dealOnly = req.query.deal === "true";
      const sort = String(req.query.sort || "popular");
      const page = Math.max(1, Number(req.query.page || 1));
      const limit = Math.min(250, Math.max(1, Number(req.query.limit || 24)));
      let list = getAllRichProducts();
      const availableBrands = [...new Set(list.map((p) => p.brand || "RetailIQ"))].sort();
      if (search) {
        list = list.filter(
          (p) => p.name.toLowerCase().includes(search) || p.category.toLowerCase().includes(search) || (p.brand || "").toLowerCase().includes(search) || p.description.toLowerCase().includes(search) || p.sku.toLowerCase().includes(search) || JSON.stringify(p.specs || "").toLowerCase().includes(search)
        );
      }
      if (category && category !== "All") {
        list = list.filter((p) => p.category === category);
      }
      if (brand && brand !== "All") {
        list = list.filter((p) => (p.brand || "RetailIQ") === brand);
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
      if (sort === "price_asc") list.sort((a, b) => (a.priceInr || 0) - (b.priceInr || 0));
      else if (sort === "price_desc") list.sort((a, b) => (b.priceInr || 0) - (a.priceInr || 0));
      else if (sort === "rating") list.sort((a, b) => b.rating - a.rating);
      else if (sort === "latest") list.sort((a, b) => b.id - a.id);
      else list.sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0));
      const total = list.length;
      const totalPages = Math.max(1, Math.ceil(total / limit));
      const safePage = Math.min(page, totalPages);
      const products = list.slice((safePage - 1) * limit, safePage * limit);
      res.json({ products, total, page: safePage, limit, totalPages, brands: availableBrands });
    } catch (err) {
      handleErr(res, err, "Failed to filter products");
    }
  });
  router.get("/shop/products/:id", optionalAuth, (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: "Invalid product ID." });
        return;
      }
      const product = getStoreProductById(id);
      if (!product) {
        res.status(404).json({ error: "Product not found." });
        return;
      }
      db.prepare("UPDATE products SET views_count = COALESCE(views_count, 0) + 1 WHERE id = ?").run(id);
      db.prepare(
        `INSERT INTO customer_activities (user_id, customer_id, session_key, event_type, product_id, category, search_query, amount_inr, created_at)
         VALUES (?, ?, 'web', 'view', ?, ?, '', ?, ?)`
      ).run(
        req.user?.id || null,
        req.user?.linkedCustomerId || "",
        id,
        product.category,
        product.priceInr || 0,
        (/* @__PURE__ */ new Date()).toISOString()
      );
      const reviews = db.prepare("SELECT * FROM product_reviews WHERE product_id = ? ORDER BY id DESC LIMIT 40").all(id);
      const recs = getRecommendationsPayload(req.user, id);
      res.json({
        product: { ...product, viewsCount: (product.viewsCount || 0) + 1 },
        reviews: reviews.map((r) => ({
          id: Number(r.id),
          productId: Number(r.product_id),
          reviewerName: String(r.reviewer_name),
          rating: Number(r.rating),
          title: String(r.title || ""),
          comment: String(r.comment),
          isDemo: Number(r.is_demo) === 1,
          createdAt: String(r.created_at)
        })),
        relatedProducts: recs.similarProducts,
        frequentlyBoughtTogether: recs.frequentlyBoughtTogether
      });
    } catch (err) {
      handleErr(res, err, "Failed to load product details");
    }
  });
  router.post("/shop/products/:id/reviews", requireAuth2, (req, res) => {
    try {
      const id = Number(req.params.id);
      const product = getStoreProductById(id);
      if (!product) {
        res.status(404).json({ error: "Product not found." });
        return;
      }
      const parsed = z.object({
        rating: z.coerce.number().int().min(1).max(5),
        title: z.string().trim().min(2).max(100),
        comment: z.string().trim().min(5).max(1e3)
      }).parse(req.body);
      const now = (/* @__PURE__ */ new Date()).toISOString();
      db.prepare(
        `INSERT INTO product_reviews (product_id, user_id, reviewer_name, rating, title, comment, is_demo, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, ?)`
      ).run(id, req.user.id, req.user.name, parsed.rating, parsed.title, parsed.comment, now);
      const stats = db.prepare("SELECT AVG(rating) as avg_r, COUNT(*) as cnt FROM product_reviews WHERE product_id = ?").get(id);
      const newRating = Math.round((stats.avg_r || product.rating) * 10) / 10;
      db.prepare("UPDATE products SET rating = ?, review_count = ? WHERE id = ?").run(
        newRating,
        stats.cnt,
        id
      );
      res.status(201).json({ ok: true, rating: newRating, reviewCount: stats.cnt });
    } catch (err) {
      handleErr(res, err, "Failed to submit review");
    }
  });
  router.get("/shop/recommendations", optionalAuth, (req, res) => {
    try {
      res.json(getRecommendationsPayload(req.user));
    } catch (err) {
      handleErr(res, err, "Failed to load recommendations");
    }
  });
  router.post("/shop/activity", optionalAuth, (req, res) => {
    try {
      const parsed = z.object({
        eventType: z.enum(["view", "search", "cart_add", "cart_remove", "wishlist_add", "wishlist_remove"]),
        productId: z.coerce.number().int().optional(),
        category: z.string().trim().max(80).optional().default(""),
        searchQuery: z.string().trim().max(120).optional().default("")
      }).parse(req.body);
      db.prepare(
        `INSERT INTO customer_activities (user_id, customer_id, session_key, event_type, product_id, category, search_query, amount_inr, created_at)
         VALUES (?, ?, 'web', ?, ?, ?, ?, 0, ?)`
      ).run(
        req.user?.id || null,
        req.user?.linkedCustomerId || "",
        parsed.eventType,
        parsed.productId || null,
        parsed.category,
        parsed.searchQuery,
        (/* @__PURE__ */ new Date()).toISOString()
      );
      res.json({ ok: true });
    } catch (err) {
      handleErr(res, err, "Failed to log activity");
    }
  });
  router.get("/shop/cart", requireAuth2, (req, res) => {
    const coupon = String(req.query.coupon || "");
    res.json(computeCartPayload(req.user.id, coupon));
  });
  router.post("/shop/cart", requireAuth2, (req, res) => {
    try {
      const parsed = z.object({
        productId: z.coerce.number().int().positive(),
        quantity: z.coerce.number().int().min(1).max(25).default(1)
      }).parse(req.body);
      const product = getStoreProductById(parsed.productId);
      if (!product) {
        res.status(404).json({ error: "Product not found." });
        return;
      }
      if (product.stock <= 0) {
        res.status(400).json({ error: "This product is currently out of stock." });
        return;
      }
      const existing = db.prepare("SELECT quantity FROM cart_items WHERE user_id = ? AND product_id = ?").get(req.user.id, parsed.productId);
      const nextQty = Math.min(product.stock, (existing?.quantity || 0) + parsed.quantity);
      const now = (/* @__PURE__ */ new Date()).toISOString();
      db.prepare(
        `INSERT INTO cart_items (user_id, product_id, quantity, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(user_id, product_id) DO UPDATE SET quantity = excluded.quantity, updated_at = excluded.updated_at`
      ).run(req.user.id, parsed.productId, nextQty, now);
      db.prepare(
        `INSERT INTO customer_activities (user_id, customer_id, session_key, event_type, product_id, category, search_query, amount_inr, created_at)
         VALUES (?, ?, 'web', 'cart_add', ?, ?, '', ?, ?)`
      ).run(req.user.id, req.user.linkedCustomerId || "", product.id, product.category, product.priceInr || 0, now);
      res.json(computeCartPayload(req.user.id));
    } catch (err) {
      handleErr(res, err, "Failed to add item to cart");
    }
  });
  router.patch("/shop/cart/:productId", requireAuth2, (req, res) => {
    try {
      const productId = Number(req.params.productId);
      const { quantity } = z.object({ quantity: z.coerce.number().int().min(0).max(50) }).parse(req.body);
      if (quantity <= 0) {
        db.prepare("DELETE FROM cart_items WHERE user_id = ? AND product_id = ?").run(
          req.user.id,
          productId
        );
      } else {
        const prod = getStoreProductById(productId);
        if (!prod) {
          res.status(404).json({ error: "Product not found." });
          return;
        }
        const safeQty = Math.min(quantity, Math.max(1, prod.stock));
        db.prepare("UPDATE cart_items SET quantity = ?, updated_at = ? WHERE user_id = ? AND product_id = ?").run(
          safeQty,
          (/* @__PURE__ */ new Date()).toISOString(),
          req.user.id,
          productId
        );
      }
      res.json(computeCartPayload(req.user.id, String(req.query.coupon || "")));
    } catch (err) {
      handleErr(res, err, "Failed to update cart quantity");
    }
  });
  router.delete("/shop/cart/:productId", requireAuth2, (req, res) => {
    const productId = Number(req.params.productId);
    db.prepare("DELETE FROM cart_items WHERE user_id = ? AND product_id = ?").run(
      req.user.id,
      productId
    );
    res.json(computeCartPayload(req.user.id, String(req.query.coupon || "")));
  });
  router.delete("/shop/cart", requireAuth2, (req, res) => {
    db.prepare("DELETE FROM cart_items WHERE user_id = ?").run(req.user.id);
    res.json(computeCartPayload(req.user.id));
  });
  router.get("/shop/wishlist", requireAuth2, (req, res) => {
    const rows = db.prepare(
      `SELECT p.* FROM wishlists w
         JOIN products p ON p.id = w.product_id
         WHERE w.user_id = ?
         ORDER BY w.created_at DESC`
    ).all(req.user.id);
    res.json({ items: rows.map(mapRichProduct) });
  });
  router.post("/shop/wishlist", requireAuth2, (req, res) => {
    try {
      const { productId } = z.object({ productId: z.coerce.number().int().positive() }).parse(req.body);
      const product = getStoreProductById(productId);
      if (!product) {
        res.status(404).json({ error: "Product not found." });
        return;
      }
      const now = (/* @__PURE__ */ new Date()).toISOString();
      db.prepare("INSERT OR IGNORE INTO wishlists (user_id, product_id, created_at) VALUES (?, ?, ?)").run(
        req.user.id,
        productId,
        now
      );
      db.prepare(
        `INSERT INTO customer_activities (user_id, customer_id, session_key, event_type, product_id, category, search_query, amount_inr, created_at)
         VALUES (?, ?, 'web', 'wishlist_add', ?, ?, '', 0, ?)`
      ).run(req.user.id, req.user.linkedCustomerId || "", productId, product.category, now);
      res.status(201).json({ ok: true });
    } catch (err) {
      handleErr(res, err, "Failed to add to wishlist");
    }
  });
  router.delete("/shop/wishlist/:productId", requireAuth2, (req, res) => {
    const productId = Number(req.params.productId);
    db.prepare("DELETE FROM wishlists WHERE user_id = ? AND product_id = ?").run(
      req.user.id,
      productId
    );
    res.json({ ok: true });
  });
  router.post("/shop/orders", requireAuth2, (req, res) => {
    try {
      const parsed = z.object({
        shippingName: z.string().trim().min(2).max(80),
        shippingPhone: z.string().trim().min(7).max(20),
        shippingAddress: z.string().trim().min(5).max(240),
        shippingCity: z.string().trim().min(2).max(60),
        shippingState: z.string().trim().min(2).max(60),
        shippingPostal: z.string().trim().min(4).max(12),
        paymentMethod: z.enum(["UPI (Demo)", "Card (Demo)", "Cash on Delivery (Demo)"]),
        couponCode: z.string().trim().max(30).optional().default("")
      }).parse(req.body);
      const cart = computeCartPayload(req.user.id, parsed.couponCode);
      if (cart.items.length === 0) {
        res.status(400).json({ error: "Your shopping cart is empty." });
        return;
      }
      for (const item of cart.items) {
        if (item.product.stock < item.quantity) {
          res.status(400).json({
            error: `Insufficient stock for ${item.product.name} (${item.product.stock} left).`
          });
          return;
        }
      }
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const today = now.slice(0, 10);
      const orderCode = `ORD-${Date.now().toString().slice(-6)}${Math.floor(10 + Math.random() * 89)}`;
      const linkedCustomerId = req.user.linkedCustomerId || `SHOP-USR-${req.user.id}`;
      const usdTotal = Math.round(cart.totalInr / 84 * 100) / 100;
      const topCat = cart.items[0]?.product.category || "Electronics";
      let createdOrderId = 0;
      db.exec("BEGIN TRANSACTION;");
      try {
        const custExists = db.prepare("SELECT customer_id FROM customers WHERE customer_id = ?").get(linkedCustomerId);
        if (!custExists) {
          db.prepare(
            `INSERT INTO customers (
              customer_id, name, email, age, gender, city,
              purchase_frequency, total_spending, last_purchase_date,
              first_purchase_date, product_category, created_at
            ) VALUES (?, ?, ?, 28, 'Unspecified', ?, 1, ?, ?, ?, ?, ?)`
          ).run(
            linkedCustomerId,
            req.user.name,
            req.user.email,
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
        const resOrd = db.prepare(
          `INSERT INTO orders (
              order_code, user_id, customer_id, subtotal_inr, discount_inr, coupon_code,
              delivery_inr, total_inr, payment_method, payment_status, status,
              shipping_name, shipping_phone, shipping_address, shipping_city,
              shipping_state, shipping_postal, is_demo, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Simulated Paid', 'Confirmed', ?, ?, ?, ?, ?, ?, 1, ?, ?)`
        ).run(
          orderCode,
          req.user.id,
          linkedCustomerId,
          cart.subtotalInr,
          cart.discountInr,
          cart.appliedCoupon?.code || "",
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
          "UPDATE products SET stock = MAX(0, stock - ?), sold_count = COALESCE(sold_count, 0) + ? WHERE id = ?"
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
            req.user.id,
            linkedCustomerId,
            item.productId,
            item.product.category,
            item.lineTotalInr,
            now
          );
        }
        db.prepare(
          "INSERT INTO transactions (customer_id, amount, product_category, channel, transaction_date) VALUES (?, ?, ?, ?, ?)"
        ).run(linkedCustomerId, usdTotal, topCat, "Web Store", today);
        db.prepare("DELETE FROM cart_items WHERE user_id = ?").run(req.user.id);
        db.exec("COMMIT;");
      } catch (err) {
        db.exec("ROLLBACK;");
        throw err;
      }
      runKMeansSegmentation(getSettings().defaultClusters, true);
      runChurnPrediction(true);
      addNotification(
        "customer_added",
        `New Store Order ${orderCode}`,
        `${req.user.name} placed a demo order worth \u20B9${cart.totalInr.toLocaleString("en-IN")} (${cart.itemCount} items).`,
        "success"
      );
      const createdRow = db.prepare("SELECT * FROM orders WHERE id = ?").get(createdOrderId);
      res.status(201).json({ order: getOrderWithItems(createdRow) });
    } catch (err) {
      handleErr(res, err, "Order checkout failed");
    }
  });
  router.get("/shop/orders", requireAuth2, (req, res) => {
    const rows = db.prepare("SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC").all(req.user.id);
    res.json({ orders: rows.map(getOrderWithItems) });
  });
  router.get("/shop/orders/:orderCode", requireAuth2, (req, res) => {
    const row = db.prepare("SELECT * FROM orders WHERE order_code = ? AND user_id = ?").get(String(req.params.orderCode), req.user.id);
    if (!row) {
      res.status(404).json({ error: "Order not found." });
      return;
    }
    res.json({ order: getOrderWithItems(row) });
  });
  const adminProductSchema = z.object({
    sku: z.string().trim().min(2).max(40).optional(),
    name: z.string().trim().min(2, "Product name is required").max(140),
    category: z.string().trim().min(2, "Category is required").max(80),
    brand: z.string().trim().min(1).max(60).default("RetailIQ"),
    mrpInr: z.coerce.number().min(10, "MRP must be at least \u20B910").max(1e7),
    discountPercent: z.coerce.number().min(0).max(90).default(0),
    marginPercent: z.coerce.number().min(1).max(95).default(38),
    rating: z.coerce.number().min(1).max(5).default(4.5),
    stock: z.coerce.number().int().min(0).max(1e5).default(25),
    description: z.string().trim().max(2e3).default(""),
    imageUrl: safeImageSchema.optional().default(""),
    specs: z.record(z.string(), z.string()).optional(),
    isFeatured: z.boolean().optional().default(false),
    isTrending: z.boolean().optional().default(false),
    isBestseller: z.boolean().optional().default(false),
    isNewArrival: z.boolean().optional().default(true)
  });
  router.get("/admin/products", requireAuth2, requireAdmin2, (req, res) => {
    try {
      const search = String(req.query.search || "").trim().toLowerCase();
      const category = String(req.query.category || "").trim();
      const stockFilter = String(req.query.stock || "all");
      let list = getAllRichProducts();
      const summary = {
        totalProducts: list.length,
        inStock: list.filter((p) => p.stock > 10).length,
        lowStock: list.filter((p) => p.stock > 0 && p.stock <= 10).length,
        outOfStock: list.filter((p) => p.stock === 0).length,
        totalInventoryValueInr: Math.round(
          list.reduce((s, p) => s + (p.priceInr || 0) * p.stock, 0)
        )
      };
      if (search) {
        list = list.filter(
          (p) => p.name.toLowerCase().includes(search) || p.sku.toLowerCase().includes(search) || (p.brand || "").toLowerCase().includes(search) || p.category.toLowerCase().includes(search)
        );
      }
      if (category && category !== "All") {
        list = list.filter((p) => p.category === category);
      }
      if (stockFilter === "low") list = list.filter((p) => p.stock > 0 && p.stock <= 10);
      else if (stockFilter === "out") list = list.filter((p) => p.stock === 0);
      else if (stockFilter === "in") list = list.filter((p) => p.stock > 10);
      res.json({ products: list, summary, categories: getStoreCategories() });
    } catch (err) {
      handleErr(res, err, "Failed to load admin products");
    }
  });
  router.post("/admin/products", requireAuth2, requireAdmin2, (req, res) => {
    try {
      const parsed = adminProductSchema.parse(req.body);
      const sku = parsed.sku && parsed.sku.length >= 2 ? parsed.sku.toUpperCase() : `NEW-${Date.now().toString(36).toUpperCase().slice(-6)}`;
      const dup = db.prepare("SELECT id FROM products WHERE sku = ?").get(sku);
      if (dup) {
        res.status(409).json({ error: `SKU ${sku} already exists.` });
        return;
      }
      const priceInr = Math.max(10, Math.round(parsed.mrpInr * (1 - parsed.discountPercent / 100)));
      const priceUsd = Math.round(priceInr / 84 * 100) / 100;
      const imageUrl = parsed.imageUrl?.trim() || IMG_ELECTRONICS;
      const gallery = [imageUrl, IMG_HERO];
      const specs = parsed.specs || { Brand: parsed.brand, SKU: sku, Category: parsed.category };
      const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      db.prepare(
        "INSERT OR IGNORE INTO categories (name, slug, description, image_url, display_order) VALUES (?, ?, ?, ?, 99)"
      ).run(parsed.category, slugify(parsed.category), `${parsed.category} catalog items`, imageUrl);
      const resIns = db.prepare(
        `INSERT INTO products (
            sku, name, category, brand, price, mrp_price, discount_percent, price_inr,
            margin_percent, rating, review_count, stock, description, image_url, gallery_json,
            specs_json, views_count, sold_count, is_featured, is_trending, is_bestseller,
            is_new_arrival, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?)`
      ).run(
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
      handleErr(res, err, "Failed to add product");
    }
  });
  router.put("/admin/products/:id", requireAuth2, requireAdmin2, (req, res) => {
    try {
      const id = Number(req.params.id);
      const existing = getStoreProductById(id);
      if (!existing) {
        res.status(404).json({ error: "Product not found." });
        return;
      }
      const parsed = adminProductSchema.parse(req.body);
      const priceInr = Math.max(10, Math.round(parsed.mrpInr * (1 - parsed.discountPercent / 100)));
      const priceUsd = Math.round(priceInr / 84 * 100) / 100;
      const imageUrl = parsed.imageUrl?.trim() || existing.imageUrl || IMG_ELECTRONICS;
      const gallery = [imageUrl, ...(existing.gallery || []).filter((g) => g !== imageUrl).slice(0, 2)];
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
      handleErr(res, err, "Failed to update product");
    }
  });
  router.delete("/admin/products/:id", requireAuth2, requireAdmin2, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Invalid product ID." });
      return;
    }
    const existing = db.prepare("SELECT id FROM products WHERE id = ?").get(id);
    if (!existing) {
      res.status(404).json({ error: "Product not found." });
      return;
    }
    db.prepare("DELETE FROM products WHERE id = ?").run(id);
    res.json({ ok: true });
  });
  router.get("/admin/products/export", requireAuth2, requireAdmin2, (_req, res) => {
    const list = getAllRichProducts();
    const esc = (v) => {
      const s = String(v ?? "");
      return /[,"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const header = "SKU,Name,Category,Brand,MRP INR,Discount %,Price INR,Rating,Stock,Sold,Views";
    const rows = list.map(
      (p) => [
        esc(p.sku),
        esc(p.name),
        esc(p.category),
        esc(p.brand || "RetailIQ"),
        p.mrpInr || 0,
        p.discountPercent || 0,
        p.priceInr || 0,
        p.rating,
        p.stock,
        p.soldCount || 0,
        p.viewsCount || 0
      ].join(",")
    );
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="retailiq_products_export.csv"');
    res.send([header, ...rows].join("\n"));
  });
  router.post("/admin/products/import", requireAuth2, requireAdmin2, (req, res) => {
    try {
      const { products } = z.object({
        products: z.array(adminProductSchema).min(1).max(1e3)
      }).parse(req.body);
      const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      let imported = 0;
      let updated = 0;
      db.exec("BEGIN TRANSACTION;");
      try {
        for (let i = 0; i < products.length; i++) {
          const p = products[i];
          const sku = p.sku ? p.sku.toUpperCase() : `CSV-${Date.now().toString(36).slice(-4)}-${i}`;
          const priceInr = Math.max(10, Math.round(p.mrpInr * (1 - p.discountPercent / 100)));
          const priceUsd = Math.round(priceInr / 84 * 100) / 100;
          const img = p.imageUrl || IMG_ELECTRONICS;
          const existing = db.prepare("SELECT id FROM products WHERE sku = ?").get(sku);
          if (existing) {
            db.prepare(
              "UPDATE products SET name = ?, category = ?, brand = ?, mrp_price = ?, discount_percent = ?, price_inr = ?, price = ?, stock = ?, rating = ? WHERE id = ?"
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
        db.exec("COMMIT;");
      } catch (err) {
        db.exec("ROLLBACK;");
        throw err;
      }
      res.json({ imported, updated, total: getAllRichProducts().length });
    } catch (err) {
      handleErr(res, err, "CSV product import failed");
    }
  });
  router.get("/admin/categories", requireAuth2, requireAdmin2, (_req, res) => {
    res.json({ categories: getStoreCategories() });
  });
  router.post("/admin/categories", requireAuth2, requireAdmin2, (req, res) => {
    try {
      const parsed = z.object({
        name: z.string().trim().min(2).max(60),
        description: z.string().trim().max(200).optional().default(""),
        imageUrl: safeImageSchema.optional().default("")
      }).parse(req.body);
      db.prepare(
        "INSERT OR IGNORE INTO categories (name, slug, description, image_url, display_order) VALUES (?, ?, ?, ?, 50)"
      ).run(parsed.name, slugify(parsed.name), parsed.description, parsed.imageUrl || IMG_ELECTRONICS);
      res.status(201).json({ categories: getStoreCategories() });
    } catch (err) {
      handleErr(res, err, "Failed to add category");
    }
  });
  router.delete("/admin/categories/:id", requireAuth2, requireAdmin2, (req, res) => {
    const id = Number(req.params.id);
    db.prepare("DELETE FROM categories WHERE id = ?").run(id);
    res.json({ categories: getStoreCategories() });
  });
  router.get("/admin/orders", requireAuth2, requireAdmin2, (req, res) => {
    try {
      const search = String(req.query.search || "").trim().toLowerCase();
      const status = String(req.query.status || "All");
      const rows = db.prepare("SELECT * FROM orders ORDER BY id DESC").all();
      let orders = rows.map(getOrderWithItems);
      const summary = {
        totalOrders: orders.length,
        totalRevenueInr: Math.round(
          orders.filter((o) => o.status !== "Cancelled").reduce((s, o) => s + o.totalInr, 0)
        ),
        pending: orders.filter((o) => o.status === "Pending").length,
        confirmed: orders.filter((o) => o.status === "Confirmed").length,
        shipped: orders.filter((o) => o.status === "Shipped").length,
        delivered: orders.filter((o) => o.status === "Delivered").length,
        cancelled: orders.filter((o) => o.status === "Cancelled").length
      };
      if (status && status !== "All") {
        orders = orders.filter((o) => o.status === status);
      }
      if (search) {
        orders = orders.filter(
          (o) => o.orderCode.toLowerCase().includes(search) || o.shippingName.toLowerCase().includes(search) || o.customerId.toLowerCase().includes(search) || o.shippingCity.toLowerCase().includes(search)
        );
      }
      res.json({ orders, summary });
    } catch (err) {
      handleErr(res, err, "Failed to load orders");
    }
  });
  router.patch("/admin/orders/:id/status", requireAuth2, requireAdmin2, (req, res) => {
    try {
      const id = Number(req.params.id);
      const { status } = z.object({
        status: z.enum(["Pending", "Confirmed", "Shipped", "Delivered", "Cancelled"])
      }).parse(req.body);
      const row = db.prepare("SELECT * FROM orders WHERE id = ?").get(id);
      if (!row) {
        res.status(404).json({ error: "Order not found." });
        return;
      }
      db.prepare("UPDATE orders SET status = ?, updated_at = ? WHERE id = ?").run(
        status,
        (/* @__PURE__ */ new Date()).toISOString(),
        id
      );
      const updated = db.prepare("SELECT * FROM orders WHERE id = ?").get(id);
      res.json({ order: getOrderWithItems(updated) });
    } catch (err) {
      handleErr(res, err, "Failed to update order status");
    }
  });
  router.get("/admin/ecommerce-analytics", requireAuth2, requireAdmin2, (_req, res) => {
    try {
      const products = getAllRichProducts();
      const orderRows = db.prepare("SELECT total_inr, status FROM orders").all();
      const validOrders = orderRows.filter((o) => o.status !== "Cancelled");
      const totalOrders = validOrders.length;
      const orderRevenueInr = Math.round(validOrders.reduce((s, o) => s + o.total_inr, 0));
      const averageOrderValueInr = totalOrders > 0 ? Math.round(orderRevenueInr / totalOrders) : 0;
      const actStats = db.prepare(
        `SELECT event_type, COUNT(*) as cnt FROM customer_activities GROUP BY event_type`
      ).all();
      const actMap = new Map(actStats.map((a) => [a.event_type, a.cnt]));
      const views = actMap.get("view") || 0;
      const cartAdds = actMap.get("cart_add") || 0;
      const purchases = actMap.get("purchase") || 0;
      const conversionRate = views > 0 ? Math.min(100, Math.round((totalOrders + purchases) / Math.max(views + 20, 1) * 1e3) / 10) : 0;
      const cartAbandonmentRate = cartAdds > 0 ? Math.max(0, Math.min(95, Math.round((cartAdds - purchases) / Math.max(cartAdds, 1) * 1e3) / 10)) : 0;
      const mostViewed = [...products].sort((a, b) => (b.viewsCount || 0) - (a.viewsCount || 0)).slice(0, 6).map((p) => ({
        id: p.id,
        name: p.name,
        category: p.category,
        viewsCount: p.viewsCount || 0,
        priceInr: p.priceInr || 0
      }));
      const bestSelling = [...products].sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0)).slice(0, 6).map((p) => ({
        id: p.id,
        name: p.name,
        category: p.category,
        soldCount: p.soldCount || 0,
        revenueInr: (p.soldCount || 0) * (p.priceInr || 0)
      }));
      const catTotals = /* @__PURE__ */ new Map();
      for (const p of products) {
        const cur = catTotals.get(p.category) || { category: p.category, products: 0, sold: 0, revenueInr: 0 };
        cur.products += 1;
        cur.sold += p.soldCount || 0;
        cur.revenueInr += (p.soldCount || 0) * (p.priceInr || 0);
        catTotals.set(p.category, cur);
      }
      const popularCategories = [...catTotals.values()].sort((a, b) => b.revenueInr - a.revenueInr);
      const repeatCustomerRow = db.prepare("SELECT COUNT(*) as cnt FROM customers WHERE purchase_frequency >= 2").get();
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
        repeatCustomerRate: allCustCount > 0 ? Math.round(repeatCustomerRow.cnt / allCustCount * 1e3) / 10 : 0,
        mostViewed,
        bestSelling,
        popularCategories
      });
    } catch (err) {
      handleErr(res, err, "Failed to compute ecommerce analytics");
    }
  });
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
  router.get("/shop/seller/profile", requireAuth2, (req, res) => {
    try {
      const row = db.prepare("SELECT * FROM seller_accounts WHERE user_id = ?").get(req.user.id);
      res.json({
        seller: row ? {
          id: row.id,
          userId: row.user_id,
          storeName: row.store_name,
          businessType: row.business_type,
          phone: row.phone,
          gstPan: row.gst_pan,
          pickupAddress: row.pickup_address,
          status: row.status,
          createdAt: row.created_at,
          updatedAt: row.updated_at
        } : null
      });
    } catch (err) {
      handleErr(res, err, "Failed to load seller profile");
    }
  });
  router.post("/shop/seller/register", requireAuth2, (req, res) => {
    try {
      const parsed = z.object({
        storeName: z.string().trim().min(2, "Store name is required").max(100),
        businessType: z.string().trim().max(40).default("Individual"),
        phone: z.string().trim().min(8, "Valid phone number is required").max(20),
        gstPan: z.string().trim().max(30).optional(),
        pickupAddress: z.string().trim().min(5, "Pickup address is required").max(300)
      }).parse(req.body);
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const existing = db.prepare("SELECT id, status FROM seller_accounts WHERE user_id = ?").get(req.user.id);
      if (existing) {
        if (existing.status === "approved") {
          res.status(400).json({ error: "Your seller account is already approved." });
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
          parsed.gstPan || "",
          parsed.pickupAddress,
          now,
          req.user.id
        );
      } else {
        db.prepare(
          `INSERT INTO seller_accounts (user_id, store_name, business_type, phone, gst_pan, pickup_address, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?)`
        ).run(
          req.user.id,
          parsed.storeName,
          parsed.businessType,
          parsed.phone,
          parsed.gstPan || "",
          parsed.pickupAddress,
          now,
          now
        );
      }
      const row = db.prepare("SELECT * FROM seller_accounts WHERE user_id = ?").get(req.user.id);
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
          updatedAt: row.updated_at
        }
      });
    } catch (err) {
      handleErr(res, err, "Seller registration failed");
    }
  });
  router.get("/admin/sellers", requireAuth2, requireAdmin2, (_req, res) => {
    try {
      const rows = db.prepare(
        `SELECT s.*, u.name as user_name, u.email as user_email
           FROM seller_accounts s
           LEFT JOIN users u ON u.id = s.user_id
           ORDER BY CASE s.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END, s.id DESC`
      ).all();
      res.json({
        sellers: rows.map((r) => ({
          id: r.id,
          userId: r.user_id,
          userName: r.user_name || "Customer",
          userEmail: r.user_email || "",
          storeName: r.store_name,
          businessType: r.business_type,
          phone: r.phone,
          gstPan: r.gst_pan,
          pickupAddress: r.pickup_address,
          status: r.status,
          createdAt: r.created_at
        }))
      });
    } catch (err) {
      handleErr(res, err, "Failed to load seller applications");
    }
  });
  router.patch("/admin/sellers/:id", requireAuth2, requireAdmin2, (req, res) => {
    try {
      const id = Number(req.params.id);
      const { status } = z.object({ status: z.enum(["approved", "rejected", "pending"]) }).parse(req.body);
      const now = (/* @__PURE__ */ new Date()).toISOString();
      db.prepare("UPDATE seller_accounts SET status = ?, updated_at = ? WHERE id = ?").run(
        status,
        now,
        id
      );
      res.json({ ok: true, id, status });
    } catch (err) {
      handleErr(res, err, "Failed to update seller status");
    }
  });
  router.get("/shop/seller/products", requireAuth2, (req, res) => {
    try {
      const uid = req.user.id;
      const all = getAllRichProducts();
      const mine = all.filter((p) => {
        const s = p.specs || {};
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
          totalRevenueInr
        }
      });
    } catch (err) {
      handleErr(res, err, "Failed to load seller listings");
    }
  });
  router.post("/shop/seller/products", requireAuth2, (req, res) => {
    try {
      if (req.user.role !== "admin") {
        const acct = db.prepare("SELECT status FROM seller_accounts WHERE user_id = ?").get(req.user.id);
        if (!acct || acct.status !== "approved") {
          res.status(403).json({
            error: "Your seller account must be approved by an Admin before you can list products."
          });
          return;
        }
      }
      const parsed = z.object({
        name: z.string().trim().min(3, "Product name is required").max(140),
        category: z.string().trim().min(2).max(60),
        brand: z.string().trim().max(60).optional(),
        mrpInr: z.coerce.number().min(1),
        priceInr: z.coerce.number().min(1),
        stock: z.coerce.number().int().min(0).default(10),
        description: z.string().trim().max(1500).optional(),
        imageUrl: z.string().optional()
      }).parse(req.body);
      const mrpInr = Math.max(parsed.mrpInr, parsed.priceInr);
      const discountPercent = mrpInr > parsed.priceInr ? Math.round((mrpInr - parsed.priceInr) / mrpInr * 100) : 0;
      const sku = `SLR-${req.user.id}-${Math.floor(1e3 + Math.random() * 8999)}`;
      const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      const specs = {
        sellerUserId: req.user.id,
        sellerName: req.user.name,
        asin: `B0SL${String(Date.now()).slice(-6)}`
      };
      const img = parsed.imageUrl && parsed.imageUrl.trim().length > 0 ? parsed.imageUrl.trim() : "/src/assets/images/prod_backpack_trolley_1798226972795.jpg";
      const info = db.prepare(
        `INSERT INTO products (
            sku, name, category, brand, price, mrp_price, discount_percent, price_inr,
            margin_percent, rating, review_count, stock, description, image_url,
            gallery_json, specs_json, views_count, sold_count,
            is_featured, is_trending, is_bestseller, is_new_arrival, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 25, 4.5, 0, ?, ?, ?, '[]', ?, 0, 0, 0, 0, 0, 1, ?)`
      ).run(
        sku,
        parsed.name,
        parsed.category,
        parsed.brand || req.user.name,
        +(parsed.priceInr / 84).toFixed(2),
        mrpInr,
        discountPercent,
        parsed.priceInr,
        parsed.stock,
        parsed.description || `${parsed.name} listed by verified seller ${req.user.name}.`,
        img,
        JSON.stringify(specs),
        today
      );
      const created = getStoreProductById(Number(info.lastInsertRowid));
      res.status(201).json({ product: created });
    } catch (err) {
      handleErr(res, err, "Failed to list product");
    }
  });
  router.delete("/shop/seller/products/:id", requireAuth2, (req, res) => {
    try {
      const id = Number(req.params.id);
      const existing = getStoreProductById(id);
      if (!existing) {
        res.status(404).json({ error: "Listing not found." });
        return;
      }
      const s = existing.specs || {};
      if (Number(s.sellerUserId) !== req.user.id && req.user.role !== "admin") {
        res.status(403).json({ error: "You can only remove your own listings." });
        return;
      }
      db.prepare("DELETE FROM products WHERE id = ?").run(id);
      res.json({ ok: true });
    } catch (err) {
      handleErr(res, err, "Failed to remove listing");
    }
  });
  router.get("/shop/seller/orders", requireAuth2, (req, res) => {
    try {
      const uid = req.user.id;
      const myProducts = getAllRichProducts().filter((p) => {
        const s = p.specs || {};
        return Number(s.sellerUserId) === uid;
      });
      const myProductIds = new Set(myProducts.map((p) => p.id));
      if (myProductIds.size === 0) {
        res.json({ orders: [], customers: [] });
        return;
      }
      const rows = db.prepare(
        `SELECT o.id as order_id, o.order_code, o.status, o.payment_method, o.payment_status,
                  o.shipping_name, o.shipping_phone, o.shipping_city, o.shipping_state,
                  o.created_at, o.user_id,
                  oi.id as item_id, oi.product_id, oi.product_name, oi.quantity, oi.unit_price_inr, oi.line_total_inr
           FROM order_items oi
           JOIN orders o ON o.id = oi.order_id
           ORDER BY o.id DESC`
      ).all();
      const myOrderMap = /* @__PURE__ */ new Map();
      const customerMap = /* @__PURE__ */ new Map();
      for (const r of rows) {
        const pid = Number(r.product_id);
        if (!myProductIds.has(pid)) continue;
        const oid = Number(r.order_id);
        const lineTotal = Number(r.line_total_inr || 0);
        const custName = String(r.shipping_name || "Customer");
        const custPhone = String(r.shipping_phone || "");
        const city = String(r.shipping_city || "");
        if (!myOrderMap.has(oid)) {
          myOrderMap.set(oid, {
            id: oid,
            orderCode: String(r.order_code || `ORD-${oid}`),
            status: String(r.status || "Pending"),
            paymentMethod: String(r.payment_method || ""),
            paymentStatus: String(r.payment_status || ""),
            customerName: custName,
            customerPhone: custPhone,
            city,
            state: String(r.shipping_state || ""),
            createdAt: String(r.created_at || ""),
            sellerTotalInr: 0,
            items: []
          });
        }
        const ord = myOrderMap.get(oid);
        ord.sellerTotalInr += lineTotal;
        ord.items.push({
          id: Number(r.item_id),
          productId: pid,
          productName: String(r.product_name || ""),
          quantity: Number(r.quantity || 1),
          unitPriceInr: Number(r.unit_price_inr || 0),
          lineTotalInr: lineTotal
        });
        const key = `${custName.toLowerCase()}|${custPhone}`;
        const prev = customerMap.get(key) || {
          name: custName,
          phone: custPhone,
          city,
          orders: 0,
          spentInr: 0
        };
        prev.orders += 1;
        prev.spentInr += lineTotal;
        customerMap.set(key, prev);
      }
      res.json({
        orders: [...myOrderMap.values()],
        customers: [...customerMap.values()]
      });
    } catch (err) {
      handleErr(res, err, "Failed to load seller orders");
    }
  });
  router.patch("/shop/seller/orders/:id/status", requireAuth2, (req, res) => {
    try {
      const id = Number(req.params.id);
      const { status } = z.object({ status: z.enum(["Pending", "Confirmed", "Shipped", "Delivered", "Cancelled"]) }).parse(req.body);
      const now = (/* @__PURE__ */ new Date()).toISOString();
      db.prepare("UPDATE orders SET status = ?, updated_at = ? WHERE id = ?").run(status, now, id);
      res.json({ ok: true, id, status });
    } catch (err) {
      handleErr(res, err, "Failed to update order status");
    }
  });
  return router;
}

// server.ts
bootstrapStoreDatabase();
var app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "8mb" }));
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});
function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Authentication required. Please sign in." });
    return;
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: "Authentication token missing." });
    return;
  }
  const user = getUserByToken(token);
  if (!user) {
    res.status(401).json({ error: "Session expired or invalid. Please sign in again." });
    return;
  }
  req.user = user;
  req.authToken = token;
  next();
}
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== "admin") {
    res.status(403).json({ error: "Administrator access required." });
    return;
  }
  next();
}
app.use("/api", createStoreRouter(requireAuth, requireAdmin));
var registerSchema = z2.object({
  name: z2.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z2.string().trim().email("Please provide a valid email address").max(120),
  password: z2.string().min(6, "Password must be at least 6 characters").max(128),
  role: z2.enum(["admin", "analyst"]).optional()
});
var loginSchema = z2.object({
  email: z2.string().trim().email("Please provide a valid email address"),
  password: z2.string().min(1, "Password is required"),
  adminOnly: z2.boolean().optional()
});
var googleAuthSchema = z2.object({
  accessToken: z2.string().min(10, "Google access token is required"),
  adminOnly: z2.boolean().optional()
});
var customerSchema = z2.object({
  customerId: z2.string().trim().min(2).max(40).optional(),
  name: z2.string().trim().min(2, "Customer name is required").max(100),
  email: z2.string().trim().email("Invalid email").or(z2.literal("")).optional(),
  age: z2.coerce.number().int().min(16).max(110),
  gender: z2.string().trim().max(30).optional(),
  city: z2.string().trim().max(60).optional(),
  purchaseFrequency: z2.coerce.number().int().min(1).max(1e3),
  totalSpending: z2.coerce.number().min(0).max(1e7),
  lastPurchaseDate: z2.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format"),
  firstPurchaseDate: z2.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format").optional(),
  productCategory: z2.string().trim().min(2).max(60)
});
var campaignSchema = z2.object({
  name: z2.string().trim().min(3, "Campaign name is required").max(120),
  targetSegment: z2.enum(SEGMENT_ORDER),
  channel: z2.enum(["Email", "SMS", "Push Notification", "Omnichannel"]),
  status: z2.enum(["Draft", "Active", "Completed", "Scheduled"]).default("Draft"),
  budget: z2.coerce.number().min(0).max(5e6),
  discountPercent: z2.coerce.number().min(0).max(80).default(10),
  message: z2.string().trim().min(10, "Promotional message must be at least 10 characters").max(1500),
  launchDate: z2.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format"),
  endDate: z2.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format").optional()
});
var settingsSchema = z2.object({
  platformName: z2.string().trim().min(2).max(80).optional(),
  organization: z2.string().trim().min(2).max(100).optional(),
  currency: z2.enum(["USD", "INR", "EUR", "GBP"]).optional(),
  activeThresholdDays: z2.coerce.number().int().min(7).max(365).optional(),
  defaultClusters: z2.coerce.number().int().min(2).max(8).optional(),
  notifyNewCustomer: z2.boolean().optional(),
  notifyHighChurn: z2.boolean().optional(),
  notifyHighValue: z2.boolean().optional(),
  notifyDataset: z2.boolean().optional()
});
function estimateCampaignMetrics(targetSegment, channel) {
  const customers = getAllCustomers().filter((c) => c.segment === targetSegment);
  const audienceSize = customers.length;
  const avgBasket = audienceSize > 0 ? customers.reduce((s, c) => s + c.totalSpending / Math.max(c.purchaseFrequency, 1), 0) / audienceSize : 120;
  const channelFactor = {
    Omnichannel: { open: 1.15, conv: 1.2 },
    SMS: { open: 1.28, conv: 1.05 },
    Email: { open: 1, conv: 1 },
    "Push Notification": { open: 0.92, conv: 0.85 }
  };
  const segBase = {
    "High-Value Customers": { open: 55, conv: 16 },
    "Loyal Customers": { open: 48, conv: 13 },
    "New Customers": { open: 42, conv: 10.5 },
    "Budget Customers": { open: 34, conv: 8.5 },
    "At-Risk Customers": { open: 36, conv: 9.2 },
    "Inactive Customers": { open: 22, conv: 4.5 }
  };
  const f = channelFactor[channel] || { open: 1, conv: 1 };
  const b = segBase[targetSegment] || { open: 35, conv: 8 };
  const estimatedOpenRate = Math.min(95, Math.round(b.open * f.open * 10) / 10);
  const estimatedConversionRate = Math.min(45, Math.round(b.conv * f.conv * 10) / 10);
  const estimatedRevenue = Math.round(audienceSize * (estimatedConversionRate / 100) * avgBasket);
  return { audienceSize, estimatedOpenRate, estimatedConversionRate, estimatedRevenue };
}
function getLatestMlMeta() {
  const row = db.prepare("SELECT * FROM ml_runs ORDER BY id DESC LIMIT 1").get();
  return row || null;
}
function handleError(res, err, fallback = "Request failed") {
  const status = err?.status;
  if (err instanceof z2.ZodError) {
    res.status(400).json({ error: err.issues[0]?.message || "Validation failed", issues: err.issues });
    return;
  }
  const message = err instanceof Error ? err.message : fallback;
  res.status(status && status >= 400 && status < 600 ? status : 500).json({ error: message });
}
app.get("/api/auth/status", (_req, res) => {
  const userCount = getUserCount();
  res.json({
    hasUsers: userCount > 0,
    totalCustomers: getAllCustomers().length
  });
});
app.post("/api/auth/register", (req, res) => {
  try {
    const parsed = registerSchema.parse(req.body);
    const email = parsed.email.toLowerCase();
    const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
    if (existing) {
      res.status(409).json({ error: "An account with this email already exists." });
      return;
    }
    const isFirstUser = getUserCount() === 0;
    const role = isFirstUser ? "admin" : parsed.role || "analyst";
    const passwordHash = hashPassword(parsed.password);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const result = db.prepare(
      "INSERT INTO users (name, email, password_hash, role, auth_provider, avatar_url, created_at) VALUES (?, ?, ?, ?, 'local', '', ?)"
    ).run(parsed.name, email, passwordHash, role, now);
    const userId = Number(result.lastInsertRowid);
    const token = createSession(userId);
    res.status(201).json({
      token,
      user: {
        id: userId,
        name: parsed.name,
        email,
        role,
        authProvider: "local",
        avatarUrl: "",
        createdAt: now
      }
    });
  } catch (err) {
    handleError(res, err, "Registration failed");
  }
});
app.post("/api/auth/login", (req, res) => {
  try {
    const parsed = loginSchema.parse(req.body);
    const email = parsed.email.toLowerCase();
    const row = db.prepare(
      "SELECT id, name, email, password_hash, role, auth_provider, avatar_url, created_at FROM users WHERE email = ?"
    ).get(email);
    if (!row || !verifyPassword(parsed.password, row.password_hash)) {
      res.status(401).json({ error: "Invalid email or password." });
      return;
    }
    if (row.role === "customer") {
      res.status(403).json({ error: "This is a customer shopping account. Please sign in on the Storefront or use an Admin/Analyst account." });
      return;
    }
    if (parsed.adminOnly && row.role !== "admin") {
      res.status(403).json({ error: "This account does not have Administrator access." });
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
        authProvider: row.auth_provider || "local",
        avatarUrl: row.avatar_url || "",
        createdAt: row.created_at
      }
    });
  } catch (err) {
    handleError(res, err, "Sign in failed");
  }
});
app.post("/api/auth/google", async (req, res) => {
  try {
    const parsed = googleAuthSchema.parse(req.body);
    const profileRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${parsed.accessToken}` }
    });
    if (!profileRes.ok) {
      res.status(401).json({ error: "Could not verify your Google account. Please try again." });
      return;
    }
    const profile = await profileRes.json();
    if (!profile.email) {
      res.status(401).json({ error: "Google account did not return an email address." });
      return;
    }
    const email = profile.email.toLowerCase();
    const displayName = (profile.name || email.split("@")[0]).slice(0, 80);
    const avatarUrl = profile.picture && profile.picture.startsWith("https://") ? profile.picture : "";
    const existing = db.prepare(
      "SELECT id, name, email, role, auth_provider, avatar_url, created_at FROM users WHERE email = ?"
    ).get(email);
    let userRecord;
    if (existing) {
      if (existing.role === "customer") {
        res.status(403).json({ error: "This is a customer shopping account. Please sign in on the Storefront or use an Admin/Analyst account." });
        return;
      }
      if (parsed.adminOnly && existing.role !== "admin") {
        res.status(403).json({ error: "This Google account does not have Administrator access." });
        return;
      }
      db.prepare("UPDATE users SET name = ?, avatar_url = ? WHERE id = ?").run(
        displayName,
        avatarUrl || existing.avatar_url || "",
        existing.id
      );
      userRecord = {
        id: existing.id,
        name: displayName,
        email: existing.email,
        role: existing.role,
        authProvider: existing.auth_provider || "google",
        avatarUrl: avatarUrl || existing.avatar_url || "",
        createdAt: existing.created_at
      };
    } else {
      const role = getAdminCount() === 0 ? "admin" : "analyst";
      if (parsed.adminOnly && role !== "admin") {
        res.status(403).json({ error: "New accounts default to Analyst access. Ask an existing Admin to promote you." });
        return;
      }
      const unusablePass = hashPassword(crypto3.randomBytes(32).toString("hex"));
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const inserted = db.prepare(
        "INSERT INTO users (name, email, password_hash, role, auth_provider, avatar_url, created_at) VALUES (?, ?, ?, ?, 'google', ?, ?)"
      ).run(displayName, email, unusablePass, role, avatarUrl, now);
      userRecord = {
        id: Number(inserted.lastInsertRowid),
        name: displayName,
        email,
        role,
        authProvider: "google",
        avatarUrl,
        createdAt: now
      };
    }
    const token = createSession(userRecord.id);
    res.json({ token, user: userRecord });
  } catch (err) {
    handleError(res, err, "Google sign-in failed");
  }
});
app.post("/api/auth/clerk", (req, res) => {
  try {
    const clerkSchema = z2.object({
      email: z2.string().email(),
      name: z2.string().optional(),
      avatarUrl: z2.string().optional(),
      adminOnly: z2.boolean().optional()
    });
    const parsed = clerkSchema.parse(req.body);
    const email = parsed.email.toLowerCase();
    const displayName = (parsed.name || email.split("@")[0]).slice(0, 80);
    const avatarUrl = parsed.avatarUrl && parsed.avatarUrl.startsWith("https://") ? parsed.avatarUrl : "";
    const existing = db.prepare(
      "SELECT id, name, email, role, auth_provider, avatar_url, created_at FROM users WHERE email = ?"
    ).get(email);
    let userRecord;
    if (existing) {
      if (parsed.adminOnly && existing.role !== "admin") {
        res.status(403).json({ error: "This Google account does not have Administrator access." });
        return;
      }
      db.prepare("UPDATE users SET name = ?, avatar_url = ? WHERE id = ?").run(
        displayName,
        avatarUrl || existing.avatar_url || "",
        existing.id
      );
      userRecord = {
        id: existing.id,
        name: displayName,
        email: existing.email,
        role: existing.role,
        authProvider: existing.auth_provider || "google",
        avatarUrl: avatarUrl || existing.avatar_url || "",
        createdAt: existing.created_at
      };
    } else {
      const role = getAdminCount() === 0 ? "admin" : "analyst";
      if (parsed.adminOnly && role !== "admin") {
        res.status(403).json({
          error: "New accounts default to Analyst access. Ask an existing Admin to promote you."
        });
        return;
      }
      const unusablePass = hashPassword(crypto3.randomBytes(32).toString("hex"));
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const inserted = db.prepare(
        "INSERT INTO users (name, email, password_hash, role, auth_provider, avatar_url, created_at) VALUES (?, ?, ?, ?, 'google', ?, ?)"
      ).run(displayName, email, unusablePass, role, avatarUrl, now);
      userRecord = {
        id: Number(inserted.lastInsertRowid),
        name: displayName,
        email,
        role,
        authProvider: "google",
        avatarUrl,
        createdAt: now
      };
    }
    const token = createSession(userRecord.id);
    res.json({ token, user: userRecord });
  } catch (err) {
    handleError(res, err, "Clerk sign-in failed");
  }
});
app.post("/api/auth/demo", (_req, res) => {
  try {
    const demoEmail = "demo@retailiq.in";
    const row = db.prepare(
      "SELECT id, name, email, role, auth_provider, avatar_url, created_at FROM users WHERE email = ?"
    ).get(demoEmail);
    if (!row) {
      res.status(404).json({ error: "Demo presentation account is not initialized." });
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
        authProvider: row.auth_provider || "local",
        avatarUrl: row.avatar_url || "",
        createdAt: row.created_at
      }
    });
  } catch (err) {
    handleError(res, err, "Demo sign-in failed");
  }
});
app.put("/api/auth/profile", requireAuth, (req, res) => {
  try {
    const { name } = z2.object({ name: z2.string().trim().min(2).max(80) }).parse(req.body);
    if (!req.user) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    db.prepare("UPDATE users SET name = ? WHERE id = ?").run(name, req.user.id);
    res.json({ user: { ...req.user, name } });
  } catch (err) {
    handleError(res, err, "Failed to update profile");
  }
});
app.put("/api/auth/password", requireAuth, (req, res) => {
  try {
    const parsed = z2.object({
      currentPassword: z2.string().min(1, "Current password is required"),
      newPassword: z2.string().min(6, "New password must be at least 6 characters").max(128)
    }).parse(req.body);
    if (!req.user) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    const row = db.prepare("SELECT password_hash, auth_provider FROM users WHERE id = ?").get(req.user.id);
    if (!row) {
      res.status(404).json({ error: "Account not found." });
      return;
    }
    if (row.auth_provider === "google") {
      res.status(400).json({ error: "Google-authenticated accounts manage passwords via Google." });
      return;
    }
    if (!verifyPassword(parsed.currentPassword, row.password_hash)) {
      res.status(400).json({ error: "Current password is incorrect." });
      return;
    }
    const nextHash = hashPassword(parsed.newPassword);
    db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(nextHash, req.user.id);
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err, "Failed to change password");
  }
});
app.post("/api/auth/logout", requireAuth, (req, res) => {
  if (req.authToken) deleteSession(req.authToken);
  res.json({ ok: true });
});
app.get("/api/auth/me", requireAuth, (req, res) => {
  res.json({ user: req.user });
});
app.get("/api/admin/overview", requireAuth, requireAdmin, (_req, res) => {
  try {
    const users = listAllUsers();
    const sessionsRow = db.prepare("SELECT COUNT(*) as cnt FROM sessions WHERE expires_at > ?").get((/* @__PURE__ */ new Date()).toISOString());
    const custRow = db.prepare("SELECT COUNT(*) as cnt FROM customers").get();
    const txRow = db.prepare("SELECT COUNT(*) as cnt FROM transactions").get();
    const campRow = db.prepare("SELECT COUNT(*) as cnt FROM campaigns").get();
    const mlRow = db.prepare("SELECT COUNT(*) as cnt FROM ml_runs").get();
    res.json({
      users: {
        total: users.length,
        admins: users.filter((u) => u.role === "admin").length,
        analysts: users.filter((u) => u.role === "analyst").length,
        googleUsers: users.filter((u) => u.authProvider === "google").length,
        activeSessions: sessionsRow.cnt
      },
      database: {
        customers: custRow.cnt,
        transactions: txRow.cnt,
        campaigns: campRow.cnt,
        mlRuns: mlRow.cnt
      },
      latestMlRun: getLatestMlMeta()
    });
  } catch (err) {
    handleError(res, err, "Failed to load admin overview");
  }
});
app.get("/api/admin/users", requireAuth, requireAdmin, (_req, res) => {
  try {
    res.json({ users: listAllUsers() });
  } catch (err) {
    handleError(res, err, "Failed to load users");
  }
});
app.patch("/api/admin/users/:id/role", requireAuth, requireAdmin, (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Invalid user ID." });
      return;
    }
    const { role } = z2.object({ role: z2.enum(["admin", "analyst"]) }).parse(req.body);
    const target = db.prepare("SELECT id, role FROM users WHERE id = ?").get(id);
    if (!target) {
      res.status(404).json({ error: "User not found." });
      return;
    }
    if (target.role === "admin" && role === "analyst" && getAdminCount() <= 1) {
      res.status(400).json({ error: "Cannot demote the last remaining Administrator." });
      return;
    }
    db.prepare("UPDATE users SET role = ? WHERE id = ?").run(role, id);
    res.json({ users: listAllUsers() });
  } catch (err) {
    handleError(res, err, "Failed to update user role");
  }
});
app.delete("/api/admin/users/:id", requireAuth, requireAdmin, (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Invalid user ID." });
      return;
    }
    if (req.user?.id === id) {
      res.status(400).json({ error: "You cannot delete your own active account." });
      return;
    }
    const target = db.prepare("SELECT id, role FROM users WHERE id = ?").get(id);
    if (!target) {
      res.status(404).json({ error: "User not found." });
      return;
    }
    if (target.role === "admin" && getAdminCount() <= 1) {
      res.status(400).json({ error: "Cannot delete the last remaining Administrator." });
      return;
    }
    db.prepare("DELETE FROM users WHERE id = ?").run(id);
    res.json({ ok: true, users: listAllUsers() });
  } catch (err) {
    handleError(res, err, "Failed to delete user");
  }
});
app.get("/api/dashboard", requireAuth, (_req, res) => {
  try {
    const analytics = buildDashboardAnalytics();
    const campaigns = getAllCampaigns();
    const activeCampaigns = campaigns.filter((c) => c.status === "Active");
    const campaignSummary = {
      totalCampaigns: campaigns.length,
      activeCount: activeCampaigns.length,
      totalBudget: campaigns.reduce((s, c) => s + c.budget, 0),
      estimatedRevenue: campaigns.reduce((s, c) => s + c.estimatedRevenue, 0),
      avgOpenRate: campaigns.length > 0 ? Math.round(campaigns.reduce((s, c) => s + c.estimatedOpenRate, 0) / campaigns.length * 10) / 10 : 0,
      avgConversionRate: campaigns.length > 0 ? Math.round(
        campaigns.reduce((s, c) => s + c.estimatedConversionRate, 0) / campaigns.length * 10
      ) / 10 : 0,
      recentCampaigns: campaigns.slice(0, 5)
    };
    res.json({ ...analytics, campaignSummary, mlMeta: getLatestMlMeta() });
  } catch (err) {
    handleError(res, err, "Failed to load dashboard analytics");
  }
});
app.get("/api/customers/sample-csv", (_req, res) => {
  const header = "Customer ID,Name,Email,Age,Gender,City,Purchase Frequency,Total Spending,Last Purchase Date,First Purchase Date,Product Category";
  const rows = [
    "RET-9001,Arjun Patel,arjun.patel@example.com,34,Male,Mumbai,24,6840.50,2026-12-18,2025-04-12,Electronics",
    "RET-9002,Maya Lin,maya.lin@example.com,29,Female,Bengaluru,16,3210.00,2026-12-10,2025-07-03,Apparel",
    "RET-9003,Liam Brooks,liam.brooks@example.com,24,Male,Delhi,2,420.75,2026-12-20,2026-11-28,Beauty & Care",
    "RET-9004,Sophia Carter,sophia.carter@example.com,41,Female,Pune,8,890.40,2026-11-15,2025-09-21,Groceries",
    "RET-9005,Daniel Reyes,daniel.reyes@example.com,46,Male,Chennai,12,2750.00,2026-08-22,2025-02-14,Sports & Fitness",
    "RET-9006,Priya Nair,priya.nair@example.com,52,Female,Hyderabad,3,310.20,2026-04-11,2025-03-05,Home & Living"
  ];
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="retail_sample_customers.csv"');
  res.send([header, ...rows].join("\n"));
});
app.get("/api/customers", requireAuth, (req, res) => {
  try {
    const search = String(req.query.search || "").trim().toLowerCase();
    const segment = String(req.query.segment || "").trim();
    const category = String(req.query.category || "").trim();
    let customers = getAllCustomers();
    if (search) {
      customers = customers.filter(
        (c) => c.name.toLowerCase().includes(search) || c.customerId.toLowerCase().includes(search) || c.productCategory.toLowerCase().includes(search) || c.city.toLowerCase().includes(search) || c.email.toLowerCase().includes(search)
      );
    }
    if (segment && segment !== "All") {
      customers = customers.filter((c) => c.segment === segment);
    }
    if (category && category !== "All") {
      customers = customers.filter((c) => c.productCategory === category);
    }
    res.json({ customers, total: customers.length });
  } catch (err) {
    handleError(res, err, "Failed to fetch customers");
  }
});
app.post("/api/customers", requireAuth, (req, res) => {
  try {
    const parsed = customerSchema.parse(req.body);
    const customerId = parsed.customerId && parsed.customerId.length >= 2 ? parsed.customerId : `RET-${Math.floor(2e3 + Math.random() * 7999)}`;
    const dup = db.prepare("SELECT id FROM customers WHERE customer_id = ?").get(customerId);
    if (dup) {
      res.status(409).json({ error: `Customer ID ${customerId} already exists.` });
      return;
    }
    const now = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const firstPurchaseDate = parsed.firstPurchaseDate || parsed.lastPurchaseDate;
    db.prepare(
      `INSERT INTO customers (
        customer_id, name, email, age, gender, city,
        purchase_frequency, total_spending, last_purchase_date,
        first_purchase_date, product_category, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      customerId,
      parsed.name,
      parsed.email || "",
      parsed.age,
      parsed.gender || "Unspecified",
      parsed.city || "Mumbai",
      parsed.purchaseFrequency,
      parsed.totalSpending,
      parsed.lastPurchaseDate,
      firstPurchaseDate,
      parsed.productCategory,
      now
    );
    db.prepare(
      "INSERT INTO transactions (customer_id, amount, product_category, channel, transaction_date) VALUES (?, ?, ?, ?, ?)"
    ).run(
      customerId,
      Math.round(parsed.totalSpending / Math.max(parsed.purchaseFrequency, 1) * 100) / 100,
      parsed.productCategory,
      "Web Store",
      parsed.lastPurchaseDate
    );
    runKMeansSegmentation(getSettings().defaultClusters, true);
    runChurnPrediction(true);
    const created = getAllCustomers().find((c) => c.customerId === customerId);
    const s = getSettings();
    if (s.notifyNewCustomer) {
      addNotification(
        "customer_added",
        "New Customer Added",
        `${parsed.name} (${customerId}) was added and assigned to ${created?.segment || "a segment"}.`,
        "info"
      );
    }
    if (s.notifyHighValue && created?.segment === "High-Value Customers") {
      addNotification(
        "high_value",
        "High-Value Customer Detected",
        `${parsed.name} qualifies as a High-Value Customer.`,
        "success"
      );
    }
    res.status(201).json({ customer: created });
  } catch (err) {
    handleError(res, err, "Failed to add customer");
  }
});
app.put("/api/customers/:id", requireAuth, (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Invalid customer ID." });
      return;
    }
    const existing = db.prepare("SELECT id, customer_id FROM customers WHERE id = ?").get(id);
    if (!existing) {
      res.status(404).json({ error: "Customer not found." });
      return;
    }
    const parsed = customerSchema.parse(req.body);
    db.prepare(
      `UPDATE customers SET
        name = ?, email = ?, age = ?, gender = ?, city = ?,
        purchase_frequency = ?, total_spending = ?, last_purchase_date = ?,
        first_purchase_date = COALESCE(?, first_purchase_date), product_category = ?
       WHERE id = ?`
    ).run(
      parsed.name,
      parsed.email || "",
      parsed.age,
      parsed.gender || "Unspecified",
      parsed.city || "Mumbai",
      parsed.purchaseFrequency,
      parsed.totalSpending,
      parsed.lastPurchaseDate,
      parsed.firstPurchaseDate || null,
      parsed.productCategory,
      id
    );
    runKMeansSegmentation(getSettings().defaultClusters, true);
    runChurnPrediction(true);
    const updated = getAllCustomers().find((c) => c.id === id);
    res.json({ customer: updated });
  } catch (err) {
    handleError(res, err, "Failed to update customer");
  }
});
app.delete("/api/customers/:id", requireAuth, (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Invalid customer ID." });
      return;
    }
    const row = db.prepare("SELECT customer_id FROM customers WHERE id = ?").get(id);
    if (!row) {
      res.status(404).json({ error: "Customer not found." });
      return;
    }
    db.prepare("DELETE FROM transactions WHERE customer_id = ?").run(row.customer_id);
    db.prepare("DELETE FROM customers WHERE id = ?").run(id);
    runKMeansSegmentation(getSettings().defaultClusters, true);
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err, "Failed to delete customer");
  }
});
app.post("/api/customers/bulk", requireAuth, (req, res) => {
  try {
    const bodySchema = z2.object({
      mode: z2.enum(["append", "replace"]).default("append"),
      records: z2.array(customerSchema).min(1, "Dataset must contain at least 1 valid row").max(5e3)
    });
    const { mode, records } = bodySchema.parse(req.body);
    const now = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    db.exec("BEGIN TRANSACTION;");
    let imported = 0;
    let updated = 0;
    try {
      if (mode === "replace") {
        db.exec("DELETE FROM transactions; DELETE FROM customers;");
      }
      const checkStmt = db.prepare("SELECT id FROM customers WHERE customer_id = ?");
      const insertStmt = db.prepare(
        `INSERT INTO customers (
          customer_id, name, email, age, gender, city,
          purchase_frequency, total_spending, last_purchase_date,
          first_purchase_date, product_category, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      const updateStmt = db.prepare(
        `UPDATE customers SET
          name = ?, email = ?, age = ?, gender = ?, city = ?,
          purchase_frequency = ?, total_spending = ?, last_purchase_date = ?,
          first_purchase_date = COALESCE(?, first_purchase_date), product_category = ?
         WHERE customer_id = ?`
      );
      const insertTx = db.prepare(
        "INSERT INTO transactions (customer_id, amount, product_category, channel, transaction_date) VALUES (?, ?, ?, ?, ?)"
      );
      for (let i = 0; i < records.length; i++) {
        const rec = records[i];
        const custId = rec.customerId || `IMP-${Date.now().toString(36).slice(-4)}-${i + 1}`;
        const existing = checkStmt.get(custId);
        const firstDate = rec.firstPurchaseDate || rec.lastPurchaseDate;
        if (existing) {
          updateStmt.run(
            rec.name,
            rec.email || "",
            rec.age,
            rec.gender || "Unspecified",
            rec.city || "Unknown",
            rec.purchaseFrequency,
            rec.totalSpending,
            rec.lastPurchaseDate,
            rec.firstPurchaseDate || null,
            rec.productCategory,
            custId
          );
          updated++;
        } else {
          insertStmt.run(
            custId,
            rec.name,
            rec.email || "",
            rec.age,
            rec.gender || "Unspecified",
            rec.city || "Unknown",
            rec.purchaseFrequency,
            rec.totalSpending,
            rec.lastPurchaseDate,
            firstDate,
            rec.productCategory,
            now
          );
          insertTx.run(
            custId,
            Math.round(rec.totalSpending / Math.max(rec.purchaseFrequency, 1) * 100) / 100,
            rec.productCategory,
            "Web Store",
            rec.lastPurchaseDate
          );
          imported++;
        }
      }
      db.exec("COMMIT;");
    } catch (err) {
      db.exec("ROLLBACK;");
      throw err;
    }
    const segmentation = runKMeansSegmentation(getSettings().defaultClusters, true);
    const churn = runChurnPrediction(true);
    const s = getSettings();
    if (s.notifyDataset) {
      addNotification(
        "dataset_uploaded",
        "Dataset Imported & Re-clustered",
        `${imported} added and ${updated} updated (${mode} mode). Silhouette score: ${segmentation.silhouetteScore}.`,
        "success"
      );
    }
    if (s.notifyHighChurn && churn.summary.highRiskCount > 0) {
      addNotification(
        "high_churn",
        "Churn Risk Analysis Updated",
        `${churn.summary.highRiskCount} customers flagged as High Churn Risk after dataset update.`,
        "warning"
      );
    }
    res.json({ imported, updated, totalCustomers: getAllCustomers().length, segmentation });
  } catch (err) {
    handleError(res, err, "Bulk upload failed");
  }
});
app.post("/api/customers/reset-sample", requireAuth, (_req, res) => {
  try {
    const result = seedSyntheticDataset(true);
    const segmentation = runKMeansSegmentation(getSettings().defaultClusters, true);
    res.json({ restored: result.inserted, segmentation });
  } catch (err) {
    handleError(res, err, "Failed to reset sample dataset");
  }
});
app.get("/api/segmentation", requireAuth, (_req, res) => {
  try {
    const settings = getSettings();
    const result = runKMeansSegmentation(settings.defaultClusters, false);
    res.json(result);
  } catch (err) {
    handleError(res, err, "Failed to load segmentation results");
  }
});
app.post("/api/segmentation/run", requireAuth, (req, res) => {
  try {
    const body = z2.object({
      k: z2.coerce.number().int().min(2).max(8).default(6)
    }).parse(req.body || {});
    saveSettings({ defaultClusters: body.k });
    const result = runKMeansSegmentation(body.k, true);
    runChurnPrediction(true);
    addNotification(
      "segmentation_completed",
      "K-Means++ Segmentation Completed",
      `Clustered into ${result.k} segments with Silhouette Score ${result.silhouetteScore}.`,
      "success"
    );
    res.json(result);
  } catch (err) {
    handleError(res, err, "Failed to execute K-Means segmentation");
  }
});
app.get("/api/behavior", requireAuth, (_req, res) => {
  try {
    res.json(buildBehaviorAnalytics());
  } catch (err) {
    handleError(res, err, "Failed to analyze customer behavior");
  }
});
app.get("/api/intelligence", requireAuth, (_req, res) => {
  try {
    res.json({
      recommendations: buildMarketingIntelligence(),
      currency: getSettings().currency
    });
  } catch (err) {
    handleError(res, err, "Failed to load marketing intelligence");
  }
});
app.post("/api/ai/campaign-copy", requireAuth, async (req, res) => {
  try {
    const body = z2.object({
      targetSegment: z2.enum(SEGMENT_ORDER),
      channel: z2.enum(["Email", "SMS", "Push Notification", "Omnichannel"]),
      goal: z2.string().trim().max(240).optional()
    }).parse(req.body);
    const segResult = runKMeansSegmentation(getSettings().defaultClusters, false);
    const cluster = segResult.clusters.find((c) => c.segment === body.targetSegment);
    const result = await generateCampaignSuggestions({
      segment: body.targetSegment,
      channel: body.channel,
      topCategory: cluster?.topCategory || "Retail Essentials",
      avgSpending: cluster?.avgSpending || 1200,
      avgRecencyDays: cluster?.avgRecencyDays || 30,
      avgFrequency: cluster?.avgFrequency || 8,
      customerCount: cluster?.count || 20,
      goal: body.goal
    });
    res.json(result);
  } catch (err) {
    handleError(res, err, "AI campaign message generation failed");
  }
});
app.post("/api/ai/behavior-brief", requireAuth, async (_req, res) => {
  try {
    const dash = buildDashboardAnalytics();
    const seg = runKMeansSegmentation(getSettings().defaultClusters, false);
    const brief = await generateBehaviorBrief({
      totalCustomers: dash.kpis.totalCustomers,
      totalRevenue: dash.kpis.totalRevenue,
      activeRate: dash.kpis.activeRate,
      silhouetteScore: seg.silhouetteScore,
      clusters: seg.clusters.map((c) => ({
        segment: c.segment,
        count: c.count,
        totalRevenue: c.totalRevenue,
        avgRecencyDays: c.avgRecencyDays,
        topCategory: c.topCategory
      }))
    });
    res.json(brief);
  } catch (err) {
    handleError(res, err, "AI behavior brief generation failed");
  }
});
app.get("/api/churn", requireAuth, (_req, res) => {
  try {
    res.json({ ...runChurnPrediction(false), currency: getSettings().currency });
  } catch (err) {
    handleError(res, err, "Failed to compute churn predictions");
  }
});
app.post("/api/churn/run", requireAuth, (_req, res) => {
  try {
    const result = runChurnPrediction(true);
    if (getSettings().notifyHighChurn && result.summary.highRiskCount > 0) {
      addNotification(
        "high_churn",
        "High Churn Risk Detected",
        `${result.summary.highRiskCount} customers flagged as High Risk (${result.metrics.accuracy}% holdout accuracy).`,
        "warning"
      );
    }
    res.json({ ...result, currency: getSettings().currency });
  } catch (err) {
    handleError(res, err, "Failed to run churn prediction model");
  }
});
app.get("/api/products", requireAuth, (_req, res) => {
  try {
    res.json({ products: getAllProducts(), currency: getSettings().currency });
  } catch (err) {
    handleError(res, err, "Failed to load products");
  }
});
app.get("/api/recommendations", requireAuth, (req, res) => {
  try {
    const customerId = req.query.customerId ? String(req.query.customerId) : void 0;
    const data = getRecommendationsForCustomer(customerId);
    res.json({ ...data, currency: getSettings().currency });
  } catch (err) {
    handleError(res, err, "Failed to generate product recommendations");
  }
});
app.get("/api/forecast", requireAuth, (_req, res) => {
  try {
    res.json({ ...buildSalesForecast(), currency: getSettings().currency });
  } catch (err) {
    handleError(res, err, "Failed to generate sales forecast");
  }
});
app.get("/api/clv", requireAuth, (_req, res) => {
  try {
    res.json({ ...computeClvAnalysis(), currency: getSettings().currency });
  } catch (err) {
    handleError(res, err, "Failed to compute CLV predictions");
  }
});
app.get("/api/loyalty", requireAuth, (_req, res) => {
  try {
    const entries = computeLoyaltyScores();
    const avgScore = entries.length ? Math.round(entries.reduce((s, e) => s + e.loyaltyScore, 0) / entries.length * 10) / 10 : 0;
    const tiers = ["Platinum", "Gold", "Silver", "Bronze"].map((tier) => ({
      tier,
      count: entries.filter((e) => e.tier === tier).length
    }));
    res.json({ entries, avgScore, tiers, currency: getSettings().currency });
  } catch (err) {
    handleError(res, err, "Failed to compute loyalty scores");
  }
});
app.post("/api/simulator", requireAuth, (req, res) => {
  try {
    const parsed = z2.object({
      targetSegment: z2.enum(SEGMENT_ORDER),
      discountPercent: z2.coerce.number().min(0).max(75),
      budget: z2.coerce.number().min(0).max(1e7),
      conversionRate: z2.coerce.number().min(0.5).max(80)
    }).parse(req.body);
    res.json({ ...simulateMarketingWhatIf(parsed), currency: getSettings().currency });
  } catch (err) {
    handleError(res, err, "Failed to run simulation");
  }
});
app.get("/api/compare", requireAuth, (req, res) => {
  try {
    const a = String(req.query.a || "");
    const b = String(req.query.b || "");
    const all = getAllCustomers();
    const idA = a || all[0]?.customerId || "";
    const idB = b || all[1]?.customerId || all[0]?.customerId || "";
    res.json({ ...compareTwoCustomers(idA, idB), currency: getSettings().currency });
  } catch (err) {
    handleError(res, err, "Failed to compare customers");
  }
});
app.post("/api/ai/generate-message", requireAuth, async (req, res) => {
  try {
    const parsed = z2.object({
      channel: z2.enum(["Email", "SMS", "WhatsApp", "Festival Offer", "Birthday Offer", "Retention"]),
      targetSegment: z2.enum(SEGMENT_ORDER),
      discountPercent: z2.coerce.number().min(0).max(80).default(15),
      goal: z2.string().trim().max(240).optional()
    }).parse(req.body);
    const seg = runKMeansSegmentation(getSettings().defaultClusters, false);
    const cluster = seg.clusters.find((c) => c.segment === parsed.targetSegment);
    const topCategory = cluster?.topCategory || "Electronics";
    const avgSpending = cluster?.avgSpending || 1500;
    try {
      const aiMsg = await generateCustomPromoMessage({
        channel: parsed.channel,
        targetSegment: parsed.targetSegment,
        discountPercent: parsed.discountPercent,
        topCategory,
        avgSpending,
        goal: parsed.goal
      });
      res.json({ ...aiMsg, source: "ai" });
    } catch {
      const tpl = generateTemplatePromoMessage({
        channel: parsed.channel,
        targetSegment: parsed.targetSegment,
        discountPercent: parsed.discountPercent,
        topCategory
      });
      res.json(tpl);
    }
  } catch (err) {
    handleError(res, err, "Message generation failed");
  }
});
app.get("/api/ai/messages", requireAuth, (_req, res) => {
  try {
    res.json({ messages: getAllSavedMessages() });
  } catch (err) {
    handleError(res, err, "Failed to load saved messages");
  }
});
app.post("/api/ai/messages", requireAuth, (req, res) => {
  try {
    const parsed = z2.object({
      title: z2.string().trim().min(2).max(120),
      channel: z2.enum(["Email", "SMS", "WhatsApp", "Festival Offer", "Birthday Offer", "Retention"]),
      targetSegment: z2.enum(SEGMENT_ORDER),
      discountPercent: z2.coerce.number().min(0).max(80).default(10),
      subject: z2.string().trim().max(200).default(""),
      body: z2.string().trim().min(5).max(3e3),
      source: z2.enum(["ai", "template"]).default("template")
    }).parse(req.body);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const result = db.prepare(
      `INSERT INTO saved_messages (title, channel, target_segment, discount_percent, subject, body, source, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      parsed.title,
      parsed.channel,
      parsed.targetSegment,
      parsed.discountPercent,
      parsed.subject,
      parsed.body,
      parsed.source,
      now
    );
    const saved = getAllSavedMessages().find((m) => m.id === Number(result.lastInsertRowid));
    res.status(201).json({ message: saved });
  } catch (err) {
    handleError(res, err, "Failed to save message");
  }
});
app.delete("/api/ai/messages/:id", requireAuth, (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Invalid message ID." });
      return;
    }
    db.prepare("DELETE FROM saved_messages WHERE id = ?").run(id);
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err, "Failed to delete saved message");
  }
});
app.post("/api/ai/chatbot", requireAuth, async (req, res) => {
  try {
    const { question } = z2.object({ question: z2.string().trim().min(2).max(500) }).parse(req.body);
    const ctx = buildChatbotContext();
    try {
      const answer = await answerAnalyticsChatQuestion(question, ctx);
      res.json({ answer, source: "ai", timestamp: (/* @__PURE__ */ new Date()).toISOString() });
    } catch {
      const answer = answerChatbotDeterministic(question);
      res.json({ answer, source: "database", timestamp: (/* @__PURE__ */ new Date()).toISOString() });
    }
  } catch (err) {
    handleError(res, err, "Chatbot failed to answer");
  }
});
app.get("/api/notifications", requireAuth, (_req, res) => {
  try {
    const notifications = getAllNotifications(60);
    res.json({
      notifications,
      unreadCount: notifications.filter((n) => !n.isRead).length
    });
  } catch (err) {
    handleError(res, err, "Failed to load notifications");
  }
});
app.post("/api/notifications/read-all", requireAuth, (_req, res) => {
  try {
    db.prepare("UPDATE notifications SET is_read = 1").run();
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err, "Failed to mark notifications read");
  }
});
app.patch("/api/notifications/:id/read", requireAuth, (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Invalid notification ID." });
      return;
    }
    db.prepare("UPDATE notifications SET is_read = 1 WHERE id = ?").run(id);
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err, "Failed to update notification");
  }
});
app.delete("/api/notifications/:id", requireAuth, (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Invalid notification ID." });
      return;
    }
    db.prepare("DELETE FROM notifications WHERE id = ?").run(id);
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err, "Failed to delete notification");
  }
});
app.post("/api/notifications/event", requireAuth, (req, res) => {
  try {
    const parsed = z2.object({
      type: z2.enum(["dataset_failed", "dataset_uploaded"]),
      title: z2.string().trim().min(2).max(120),
      message: z2.string().trim().min(2).max(400)
    }).parse(req.body);
    const notif = addNotification(
      parsed.type,
      parsed.title,
      parsed.message,
      parsed.type === "dataset_failed" ? "alert" : "success"
    );
    res.status(201).json({ notification: notif });
  } catch (err) {
    handleError(res, err, "Failed to record notification");
  }
});
app.get("/api/campaigns", requireAuth, (_req, res) => {
  try {
    const campaigns = getAllCampaigns();
    res.json({ campaigns, currency: getSettings().currency });
  } catch (err) {
    handleError(res, err, "Failed to fetch campaigns");
  }
});
app.post("/api/campaigns", requireAuth, (req, res) => {
  try {
    const parsed = campaignSchema.parse(req.body);
    const est = estimateCampaignMetrics(parsed.targetSegment, parsed.channel);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const endDate = parsed.endDate && parsed.endDate >= parsed.launchDate ? parsed.endDate : parsed.launchDate;
    const result = db.prepare(
      `INSERT INTO campaigns (
          name, target_segment, channel, status, budget, discount_percent, audience_size,
          estimated_open_rate, estimated_conversion_rate, estimated_revenue,
          message, created_at, launch_date, end_date
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      parsed.name,
      parsed.targetSegment,
      parsed.channel,
      parsed.status,
      parsed.budget,
      parsed.discountPercent,
      est.audienceSize,
      est.estimatedOpenRate,
      est.estimatedConversionRate,
      est.estimatedRevenue,
      parsed.message,
      now,
      parsed.launchDate,
      endDate
    );
    if (parsed.status === "Completed") {
      addNotification(
        "campaign_completed",
        "Campaign Completed",
        `Campaign "${parsed.name}" marked completed for ${parsed.targetSegment}.`,
        "success"
      );
    }
    const created = getAllCampaigns().find((c) => c.id === Number(result.lastInsertRowid));
    res.status(201).json({ campaign: created });
  } catch (err) {
    handleError(res, err, "Failed to create campaign");
  }
});
app.put("/api/campaigns/:id", requireAuth, (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Invalid campaign ID." });
      return;
    }
    const existing = db.prepare("SELECT id, status FROM campaigns WHERE id = ?").get(id);
    if (!existing) {
      res.status(404).json({ error: "Campaign not found." });
      return;
    }
    const parsed = campaignSchema.parse(req.body);
    const est = estimateCampaignMetrics(parsed.targetSegment, parsed.channel);
    const endDate = parsed.endDate && parsed.endDate >= parsed.launchDate ? parsed.endDate : parsed.launchDate;
    db.prepare(
      `UPDATE campaigns SET
        name = ?, target_segment = ?, channel = ?, status = ?, budget = ?, discount_percent = ?,
        audience_size = ?, estimated_open_rate = ?, estimated_conversion_rate = ?,
        estimated_revenue = ?, message = ?, launch_date = ?, end_date = ?
       WHERE id = ?`
    ).run(
      parsed.name,
      parsed.targetSegment,
      parsed.channel,
      parsed.status,
      parsed.budget,
      parsed.discountPercent,
      est.audienceSize,
      est.estimatedOpenRate,
      est.estimatedConversionRate,
      est.estimatedRevenue,
      parsed.message,
      parsed.launchDate,
      endDate,
      id
    );
    if (existing.status !== "Completed" && parsed.status === "Completed") {
      addNotification(
        "campaign_completed",
        "Campaign Completed",
        `Campaign "${parsed.name}" finished running for ${parsed.targetSegment}.`,
        "success"
      );
    }
    const updated = getAllCampaigns().find((c) => c.id === id);
    res.json({ campaign: updated });
  } catch (err) {
    handleError(res, err, "Failed to update campaign");
  }
});
app.delete("/api/campaigns/:id", requireAuth, (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Invalid campaign ID." });
      return;
    }
    db.prepare("DELETE FROM campaigns WHERE id = ?").run(id);
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err, "Failed to delete campaign");
  }
});
app.get("/api/reports/:type", requireAuth, (req, res) => {
  try {
    const type = String(req.params.type);
    const settings = getSettings();
    const generatedAt = (/* @__PURE__ */ new Date()).toISOString();
    if (type === "segmentation") {
      const seg = runKMeansSegmentation(settings.defaultClusters, false);
      res.json({
        type,
        title: "Customer Segmentation Report",
        generatedAt,
        currency: settings.currency,
        meta: {
          k: seg.k,
          silhouetteScore: seg.silhouetteScore,
          inertiaWcss: seg.inertiaWcss
        },
        columns: [
          "Segment",
          "Customers",
          "Share (%)",
          "Avg Recency (Days)",
          "Avg Frequency",
          "Avg Spending",
          "Total Revenue",
          "Top Category"
        ],
        rows: seg.clusters.map((c) => [
          c.segment,
          c.count,
          c.sharePercent,
          c.avgRecencyDays,
          c.avgFrequency,
          c.avgSpending,
          c.totalRevenue,
          c.topCategory
        ])
      });
      return;
    }
    if (type === "sales") {
      const dash = buildDashboardAnalytics();
      res.json({
        type,
        title: "Sales and Revenue Report",
        generatedAt,
        currency: settings.currency,
        meta: dash.kpis,
        columns: ["Product Category", "Customers", "Total Orders", "Total Revenue", "Avg Spend / Customer"],
        rows: dash.categoryBreakdown.map((c) => [
          c.category,
          c.customers,
          c.orders,
          c.revenue,
          c.customers ? Math.round(c.revenue / c.customers * 100) / 100 : 0
        ])
      });
      return;
    }
    if (type === "behavior") {
      const customers = getAllCustomers();
      res.json({
        type,
        title: "Customer Behavior & RFM Report",
        generatedAt,
        currency: settings.currency,
        meta: buildBehaviorAnalytics().summary,
        columns: [
          "Customer ID",
          "Name",
          "Age",
          "Category",
          "Frequency",
          "Total Spending",
          "Recency (Days)",
          "RFM Score",
          "Engagement",
          "Segment"
        ],
        rows: customers.map((c) => [
          c.customerId,
          c.name,
          c.age,
          c.productCategory,
          c.purchaseFrequency,
          c.totalSpending,
          c.recencyDays,
          c.rfmScore,
          c.engagementScore,
          c.segment
        ])
      });
      return;
    }
    if (type === "marketing") {
      const campaigns = getAllCampaigns();
      res.json({
        type,
        title: "Marketing Campaign Performance Report",
        generatedAt,
        currency: settings.currency,
        meta: {
          totalCampaigns: campaigns.length,
          totalBudget: campaigns.reduce((s, c) => s + c.budget, 0),
          estimatedRevenue: campaigns.reduce((s, c) => s + c.estimatedRevenue, 0)
        },
        columns: [
          "Campaign",
          "Target Segment",
          "Channel",
          "Status",
          "Audience",
          "Budget",
          "Est. Open Rate (%)",
          "Est. Conversion (%)",
          "Est. Revenue",
          "Start Date",
          "End Date"
        ],
        rows: campaigns.map((c) => [
          c.name,
          c.targetSegment,
          c.channel,
          c.status,
          c.audienceSize,
          c.budget,
          c.estimatedOpenRate,
          c.estimatedConversionRate,
          c.estimatedRevenue,
          c.launchDate,
          c.endDate || c.launchDate
        ])
      });
      return;
    }
    if (type === "customers") {
      const customers = getAllCustomers();
      res.json({
        type,
        title: "Complete Customer Report",
        generatedAt,
        currency: settings.currency,
        meta: { totalCustomers: customers.length },
        columns: [
          "Customer ID",
          "Name",
          "Email",
          "City",
          "Frequency",
          "Total Spending",
          "First Purchase",
          "Last Purchase",
          "Favorite Category",
          "Segment"
        ],
        rows: customers.map((c) => [
          c.customerId,
          c.name,
          c.email,
          c.city,
          c.purchaseFrequency,
          c.totalSpending,
          c.firstPurchaseDate,
          c.lastPurchaseDate,
          c.productCategory,
          c.segment
        ])
      });
      return;
    }
    if (type === "churn") {
      const churn = runChurnPrediction(false);
      res.json({
        type,
        title: "Customer Churn Prediction Report",
        generatedAt,
        currency: settings.currency,
        meta: {
          model: churn.modelType,
          accuracyPct: churn.metrics.accuracy,
          highRiskCount: churn.summary.highRiskCount,
          revenueAtRisk: churn.summary.revenueAtRisk
        },
        columns: [
          "Customer ID",
          "Name",
          "Segment",
          "Recency (Days)",
          "Frequency",
          "Total Spending",
          "Churn Prob (%)",
          "Risk Level",
          "Recommended Action"
        ],
        rows: churn.customers.map((c) => [
          c.customerId,
          c.name,
          c.segment,
          c.recencyDays,
          c.purchaseFrequency,
          c.totalSpending,
          c.churnProbability,
          c.riskLevel,
          c.recommendedStrategy
        ])
      });
      return;
    }
    if (type === "clv") {
      const clv = computeClvAnalysis();
      res.json({
        type,
        title: "Customer Lifetime Value (CLV) Report",
        generatedAt,
        currency: settings.currency,
        meta: clv.summary,
        columns: [
          "Rank",
          "Customer ID",
          "Name",
          "Segment",
          "Avg Order Value",
          "Annual Freq",
          "Retention (%)",
          "Est. Lifespan (Yrs)",
          "Total Spending",
          "Estimated CLV"
        ],
        rows: clv.customers.map((c) => [
          c.rank,
          c.customerId,
          c.name,
          c.segment,
          c.avgOrderValue,
          c.annualFrequency,
          c.retentionProb,
          c.expectedLifespanYears,
          c.totalSpending,
          c.estimatedClv
        ])
      });
      return;
    }
    if (type === "forecast") {
      const fc = buildSalesForecast();
      res.json({
        type,
        title: "Sales & Revenue Forecast Report",
        generatedAt,
        currency: settings.currency,
        meta: {
          model: fc.modelName,
          mae: fc.metrics.mae,
          rmse: fc.metrics.rmse,
          mapePct: fc.metrics.mape,
          r2: fc.metrics.r2
        },
        columns: ["Period", "Type", "Actual Revenue", "Predicted Revenue", "Orders"],
        rows: fc.monthlySeries.map((m) => [
          m.period,
          m.type === "actual" ? "Historical" : "Forecast",
          m.actualRevenue ?? "\u2014",
          m.predictedRevenue,
          m.orders ?? "\u2014"
        ])
      });
      return;
    }
    res.status(404).json({ error: "Unknown report type." });
  } catch (err) {
    handleError(res, err, "Failed to generate report");
  }
});
app.get("/api/settings", requireAuth, (_req, res) => {
  res.json({ settings: getSettings() });
});
app.put("/api/settings", requireAuth, (req, res) => {
  try {
    const parsed = settingsSchema.parse(req.body);
    const updated = saveSettings(parsed);
    if (parsed.defaultClusters !== void 0) {
      runKMeansSegmentation(updated.defaultClusters, true);
    }
    res.json({ settings: updated });
  } catch (err) {
    handleError(res, err, "Failed to update settings");
  }
});
app.all("/api/{*splat}", (_req, res) => {
  res.status(404).json({ error: "API endpoint not found." });
});
app.use((err, _req, res, _next) => {
  handleError(res, err, "Internal server error");
});
async function startServer() {
  const PORT = Number(process.env.PORT) || 3e3;
  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path2.resolve(process.cwd(), "dist");
    if (fs2.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("/{*splat}", (_req, res) => {
        res.sendFile(path2.join(distDir, "index.html"));
      });
    }
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`RetailIQ Intelligence Server listening on http://localhost:${PORT}`);
  });
}
if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error("Server failed to start:", err);
    process.exit(1);
  });
}
var server_default = app;
export {
  server_default as default
};
