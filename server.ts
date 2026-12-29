import 'dotenv/config';
import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';

import { z } from 'zod';
import {
  addNotification,
  createSession,
  db,
  deleteSession,
  getAdminCount,
  getAllCampaigns,
  getAllCustomers,
  getAllNotifications,
  getAllProducts,
  getAllSavedMessages,
  getSettings,
  getUserByToken,
  getUserCount,
  hashPassword,
  listAllUsers,
  saveSettings,
  seedSyntheticDataset,
  verifyPassword,
} from './server/db.ts';
import {
  answerAnalyticsChatQuestion,
  generateBehaviorBrief,
  generateCampaignSuggestions,
  generateCustomPromoMessage,
} from './server/gemini.ts';
import {
  answerChatbotDeterministic,
  buildChatbotContext,
  buildSalesForecast,
  compareTwoCustomers,
  computeClvAnalysis,
  computeLoyaltyScores,
  generateTemplatePromoMessage,
  getRecommendationsForCustomer,
  runChurnPrediction,
  simulateMarketingWhatIf,
} from './server/analytics.ts';
import {
  buildBehaviorAnalytics,
  buildDashboardAnalytics,
  buildMarketingIntelligence,
  runKMeansSegmentation,
} from './server/ml.ts';
import { SEGMENT_ORDER, type SafeUser, type SegmentName } from './server/types.ts';
import { bootstrapStoreDatabase } from './server/storeDb.ts';
import { createStoreRouter } from './server/storeRoutes.ts';

// Ensure e-commerce schema, 15 categories, 225 products, coupons, demo shopper & sample orders exist
bootstrapStoreDatabase();

interface AuthRequest extends Request {
  user?: SafeUser;
  authToken?: string;
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '8mb' }));

// Security headers for API & SPA responses
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Authentication middleware using Bearer token held in memory on the client
function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token missing.' });
    return;
  }
  const user = getUserByToken(token);
  if (!user) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  req.user = user;
  req.authToken = token;
  next();
}

function requireAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({ error: 'Administrator access required.' });
    return;
  }
  next();
}

// Mount customer storefront & admin product/order management routes
app.use('/api', createStoreRouter(requireAuth, requireAdmin));

// Validation schemas
const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Please provide a valid email address').max(120),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  role: z.enum(['admin', 'analyst']).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address'),
  password: z.string().min(1, 'Password is required'),
  adminOnly: z.boolean().optional(),
});

const googleAuthSchema = z.object({
  accessToken: z.string().min(10, 'Google access token is required'),
  adminOnly: z.boolean().optional(),
});

const customerSchema = z.object({
  customerId: z.string().trim().min(2).max(40).optional(),
  name: z.string().trim().min(2, 'Customer name is required').max(100),
  email: z.string().trim().email('Invalid email').or(z.literal('')).optional(),
  age: z.coerce.number().int().min(16).max(110),
  gender: z.string().trim().max(30).optional(),
  city: z.string().trim().max(60).optional(),
  purchaseFrequency: z.coerce.number().int().min(1).max(1000),
  totalSpending: z.coerce.number().min(0).max(10000000),
  lastPurchaseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format'),
  firstPurchaseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format').optional(),
  productCategory: z.string().trim().min(2).max(60),
});

const campaignSchema = z.object({
  name: z.string().trim().min(3, 'Campaign name is required').max(120),
  targetSegment: z.enum(SEGMENT_ORDER as [SegmentName, ...SegmentName[]]),
  channel: z.enum(['Email', 'SMS', 'Push Notification', 'Omnichannel']),
  status: z.enum(['Draft', 'Active', 'Completed', 'Scheduled']).default('Draft'),
  budget: z.coerce.number().min(0).max(5000000),
  discountPercent: z.coerce.number().min(0).max(80).default(10),
  message: z.string().trim().min(10, 'Promotional message must be at least 10 characters').max(1500),
  launchDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format').optional(),
});

const settingsSchema = z.object({
  platformName: z.string().trim().min(2).max(80).optional(),
  organization: z.string().trim().min(2).max(100).optional(),
  currency: z.enum(['USD', 'INR', 'EUR', 'GBP']).optional(),
  activeThresholdDays: z.coerce.number().int().min(7).max(365).optional(),
  defaultClusters: z.coerce.number().int().min(2).max(8).optional(),
  notifyNewCustomer: z.boolean().optional(),
  notifyHighChurn: z.boolean().optional(),
  notifyHighValue: z.boolean().optional(),
  notifyDataset: z.boolean().optional(),
});

// Helper to estimate campaign metrics from live segment data
function estimateCampaignMetrics(
  targetSegment: SegmentName,
  channel: 'Email' | 'SMS' | 'Push Notification' | 'Omnichannel'
) {
  const customers = getAllCustomers().filter((c) => c.segment === targetSegment);
  const audienceSize = customers.length;
  const avgBasket =
    audienceSize > 0
      ? customers.reduce((s, c) => s + c.totalSpending / Math.max(c.purchaseFrequency, 1), 0) /
        audienceSize
      : 120;

  const channelFactor: Record<string, { open: number; conv: number }> = {
    Omnichannel: { open: 1.15, conv: 1.2 },
    SMS: { open: 1.28, conv: 1.05 },
    Email: { open: 1.0, conv: 1.0 },
    'Push Notification': { open: 0.92, conv: 0.85 },
  };
  const segBase: Record<SegmentName, { open: number; conv: number }> = {
    'High-Value Customers': { open: 55, conv: 16.0 },
    'Loyal Customers': { open: 48, conv: 13.0 },
    'New Customers': { open: 42, conv: 10.5 },
    'Budget Customers': { open: 34, conv: 8.5 },
    'At-Risk Customers': { open: 36, conv: 9.2 },
    'Inactive Customers': { open: 22, conv: 4.5 },
  };
  const f = channelFactor[channel] || { open: 1, conv: 1 };
  const b = segBase[targetSegment] || { open: 35, conv: 8 };
  const estimatedOpenRate = Math.min(95, Math.round(b.open * f.open * 10) / 10);
  const estimatedConversionRate = Math.min(45, Math.round(b.conv * f.conv * 10) / 10);
  const estimatedRevenue = Math.round(audienceSize * (estimatedConversionRate / 100) * avgBasket);
  return { audienceSize, estimatedOpenRate, estimatedConversionRate, estimatedRevenue };
}

function getLatestMlMeta() {
  const row = db
    .prepare('SELECT * FROM ml_runs ORDER BY id DESC LIMIT 1')
    .get() as
    | {
        k: number;
        silhouette_score: number;
        inertia_wcss: number;
        iterations: number;
        reference_date: string;
        run_at: string;
      }
    | undefined;
  return row || null;
}

function handleError(res: Response, err: unknown, fallback = 'Request failed') {
  const status = (err as { status?: number })?.status;
  if (err instanceof z.ZodError) {
    res.status(400).json({ error: err.issues[0]?.message || 'Validation failed', issues: err.issues });
    return;
  }
  const message = err instanceof Error ? err.message : fallback;
  res.status(status && status >= 400 && status < 600 ? status : 500).json({ error: message });
}

// ============================================================
// AUTH ROUTES
// ============================================================

app.get('/api/auth/status', (_req, res) => {
  const userCount = getUserCount();
  res.json({
    hasUsers: userCount > 0,
    totalCustomers: getAllCustomers().length,
  });
});

app.post('/api/auth/register', (req, res) => {
  try {
    const parsed = registerSchema.parse(req.body);
    const email = parsed.email.toLowerCase();
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    const isFirstUser = getUserCount() === 0;
    const role: 'admin' | 'analyst' = isFirstUser ? 'admin' : parsed.role || 'analyst';
    const passwordHash = hashPassword(parsed.password);
    const now = new Date().toISOString();

    const result = db
      .prepare(
        "INSERT INTO users (name, email, password_hash, role, auth_provider, avatar_url, created_at) VALUES (?, ?, ?, ?, 'local', '', ?)"
      )
      .run(parsed.name, email, passwordHash, role, now);

    const userId = Number(result.lastInsertRowid);
    const token = createSession(userId);
    res.status(201).json({
      token,
      user: {
        id: userId,
        name: parsed.name,
        email,
        role,
        authProvider: 'local',
        avatarUrl: '',
        createdAt: now,
      },
    });
  } catch (err) {
    handleError(res, err, 'Registration failed');
  }
});

app.post('/api/auth/login', (req, res) => {
  try {
    const parsed = loginSchema.parse(req.body);
    const email = parsed.email.toLowerCase();
    const row = db
      .prepare(
        'SELECT id, name, email, password_hash, role, auth_provider, avatar_url, created_at FROM users WHERE email = ?'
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
          created_at: string;
        }
      | undefined;

    if (!row || !verifyPassword(parsed.password, row.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (row.role === 'customer') {
      res.status(403).json({ error: 'This is a customer shopping account. Please sign in on the Storefront or use an Admin/Analyst account.' });
      return;
    }
    if (parsed.adminOnly && row.role !== 'admin') {
      res.status(403).json({ error: 'This account does not have Administrator access.' });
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
        createdAt: row.created_at,
      },
    });
  } catch (err) {
    handleError(res, err, 'Sign in failed');
  }
});

app.post('/api/auth/google', async (req, res) => {
  try {
    const parsed = googleAuthSchema.parse(req.body);
    // Verify the Google OAuth access token directly with Google's userinfo endpoint
    const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${parsed.accessToken}` },
    });
    if (!profileRes.ok) {
      res.status(401).json({ error: 'Could not verify your Google account. Please try again.' });
      return;
    }
    const profile = (await profileRes.json()) as {
      email?: string;
      email_verified?: boolean;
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
        'SELECT id, name, email, role, auth_provider, avatar_url, created_at FROM users WHERE email = ?'
      )
      .get(email) as
      | {
          id: number;
          name: string;
          email: string;
          role: 'admin' | 'analyst' | 'customer';
          auth_provider: 'local' | 'google';
          avatar_url: string;
          created_at: string;
        }
      | undefined;

    let userRecord: {
      id: number;
      name: string;
      email: string;
      role: 'admin' | 'analyst';
      authProvider: 'local' | 'google';
      avatarUrl: string;
      createdAt: string;
    };

    if (existing) {
      if (existing.role === 'customer') {
        res.status(403).json({ error: 'This is a customer shopping account. Please sign in on the Storefront or use an Admin/Analyst account.' });
        return;
      }
      if (parsed.adminOnly && existing.role !== 'admin') {
        res.status(403).json({ error: 'This Google account does not have Administrator access.' });
        return;
      }
      db.prepare('UPDATE users SET name = ?, avatar_url = ? WHERE id = ?').run(
        displayName,
        avatarUrl || existing.avatar_url || '',
        existing.id
      );
      userRecord = {
        id: existing.id,
        name: displayName,
        email: existing.email,
        role: existing.role,
        authProvider: existing.auth_provider || 'google',
        avatarUrl: avatarUrl || existing.avatar_url || '',
        createdAt: existing.created_at,
      };
    } else {
      const role: 'admin' | 'analyst' = getAdminCount() === 0 ? 'admin' : 'analyst';
      if (parsed.adminOnly && role !== 'admin') {
        res
          .status(403)
          .json({ error: 'New accounts default to Analyst access. Ask an existing Admin to promote you.' });
        return;
      }
      const unusablePass = hashPassword(crypto.randomBytes(32).toString('hex'));
      const now = new Date().toISOString();
      const inserted = db
        .prepare(
          "INSERT INTO users (name, email, password_hash, role, auth_provider, avatar_url, created_at) VALUES (?, ?, ?, ?, 'google', ?, ?)"
        )
        .run(displayName, email, unusablePass, role, avatarUrl, now);
      userRecord = {
        id: Number(inserted.lastInsertRowid),
        name: displayName,
        email,
        role,
        authProvider: 'google',
        avatarUrl,
        createdAt: now,
      };
    }

    const token = createSession(userRecord.id);
    res.json({ token, user: userRecord });
  } catch (err) {
    handleError(res, err, 'Google sign-in failed');
  }
});

app.post('/api/auth/clerk', (req, res) => {
  try {
    const clerkSchema = z.object({
      email: z.string().email(),
      name: z.string().optional(),
      avatarUrl: z.string().optional(),
      adminOnly: z.boolean().optional(),
    });
    const parsed = clerkSchema.parse(req.body);
    const email = parsed.email.toLowerCase();
    const displayName = (parsed.name || email.split('@')[0]).slice(0, 80);
    const avatarUrl =
      parsed.avatarUrl && parsed.avatarUrl.startsWith('https://') ? parsed.avatarUrl : '';

    const existing = db
      .prepare(
        'SELECT id, name, email, role, auth_provider, avatar_url, created_at FROM users WHERE email = ?'
      )
      .get(email) as
      | {
          id: number;
          name: string;
          email: string;
          role: 'admin' | 'analyst' | 'customer';
          auth_provider: 'local' | 'google';
          avatar_url: string;
          created_at: string;
        }
      | undefined;

    let userRecord: {
      id: number;
      name: string;
      email: string;
      role: 'admin' | 'analyst' | 'customer';
      authProvider: 'local' | 'google';
      avatarUrl: string;
      createdAt: string;
    };

    if (existing) {
      if (parsed.adminOnly && existing.role !== 'admin') {
        res.status(403).json({ error: 'This Google account does not have Administrator access.' });
        return;
      }
      db.prepare('UPDATE users SET name = ?, avatar_url = ? WHERE id = ?').run(
        displayName,
        avatarUrl || existing.avatar_url || '',
        existing.id
      );
      userRecord = {
        id: existing.id,
        name: displayName,
        email: existing.email,
        role: existing.role,
        authProvider: existing.auth_provider || 'google',
        avatarUrl: avatarUrl || existing.avatar_url || '',
        createdAt: existing.created_at,
      };
    } else {
      const role: 'admin' | 'analyst' = getAdminCount() === 0 ? 'admin' : 'analyst';
      if (parsed.adminOnly && role !== 'admin') {
        res.status(403).json({
          error: 'New accounts default to Analyst access. Ask an existing Admin to promote you.',
        });
        return;
      }
      const unusablePass = hashPassword(crypto.randomBytes(32).toString('hex'));
      const now = new Date().toISOString();
      const inserted = db
        .prepare(
          "INSERT INTO users (name, email, password_hash, role, auth_provider, avatar_url, created_at) VALUES (?, ?, ?, ?, 'google', ?, ?)"
        )
        .run(displayName, email, unusablePass, role, avatarUrl, now);
      userRecord = {
        id: Number(inserted.lastInsertRowid),
        name: displayName,
        email,
        role,
        authProvider: 'google',
        avatarUrl,
        createdAt: now,
      };
    }

    const token = createSession(userRecord.id);
    res.json({ token, user: userRecord });
  } catch (err) {
    handleError(res, err, 'Clerk sign-in failed');
  }
});

app.post('/api/auth/demo', (_req, res) => {
  try {
    const demoEmail = 'demo@retailiq.in';
    const row = db
      .prepare(
        'SELECT id, name, email, role, auth_provider, avatar_url, created_at FROM users WHERE email = ?'
      )
      .get(demoEmail) as
      | {
          id: number;
          name: string;
          email: string;
          role: 'admin' | 'analyst';
          auth_provider: 'local' | 'google';
          avatar_url: string;
          created_at: string;
        }
      | undefined;

    if (!row) {
      res.status(404).json({ error: 'Demo presentation account is not initialized.' });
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
        createdAt: row.created_at,
      },
    });
  } catch (err) {
    handleError(res, err, 'Demo sign-in failed');
  }
});

app.put('/api/auth/profile', requireAuth, (req: AuthRequest, res) => {
  try {
    const { name } = z.object({ name: z.string().trim().min(2).max(80) }).parse(req.body);
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, req.user.id);
    res.json({ user: { ...req.user, name } });
  } catch (err) {
    handleError(res, err, 'Failed to update profile');
  }
});

app.put('/api/auth/password', requireAuth, (req: AuthRequest, res) => {
  try {
    const parsed = z
      .object({
        currentPassword: z.string().min(1, 'Current password is required'),
        newPassword: z.string().min(6, 'New password must be at least 6 characters').max(128),
      })
      .parse(req.body);
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    const row = db
      .prepare('SELECT password_hash, auth_provider FROM users WHERE id = ?')
      .get(req.user.id) as { password_hash: string; auth_provider: string } | undefined;
    if (!row) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (row.auth_provider === 'google') {
      res.status(400).json({ error: 'Google-authenticated accounts manage passwords via Google.' });
      return;
    }
    if (!verifyPassword(parsed.currentPassword, row.password_hash)) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }
    const nextHash = hashPassword(parsed.newPassword);
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(nextHash, req.user.id);
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err, 'Failed to change password');
  }
});

app.post('/api/auth/logout', requireAuth, (req: AuthRequest, res) => {
  if (req.authToken) deleteSession(req.authToken);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
  res.json({ user: req.user });
});

// ============================================================
// ADMIN PANEL ROUTES
// ============================================================

app.get('/api/admin/overview', requireAuth, requireAdmin, (_req, res) => {
  try {
    const users = listAllUsers();
    const sessionsRow = db
      .prepare('SELECT COUNT(*) as cnt FROM sessions WHERE expires_at > ?')
      .get(new Date().toISOString()) as { cnt: number };
    const custRow = db.prepare('SELECT COUNT(*) as cnt FROM customers').get() as { cnt: number };
    const txRow = db.prepare('SELECT COUNT(*) as cnt FROM transactions').get() as { cnt: number };
    const campRow = db.prepare('SELECT COUNT(*) as cnt FROM campaigns').get() as { cnt: number };
    const mlRow = db.prepare('SELECT COUNT(*) as cnt FROM ml_runs').get() as { cnt: number };

    res.json({
      users: {
        total: users.length,
        admins: users.filter((u) => u.role === 'admin').length,
        analysts: users.filter((u) => u.role === 'analyst').length,
        googleUsers: users.filter((u) => u.authProvider === 'google').length,
        activeSessions: sessionsRow.cnt,
      },
      database: {
        customers: custRow.cnt,
        transactions: txRow.cnt,
        campaigns: campRow.cnt,
        mlRuns: mlRow.cnt,
      },
      latestMlRun: getLatestMlMeta(),
    });
  } catch (err) {
    handleError(res, err, 'Failed to load admin overview');
  }
});

app.get('/api/admin/users', requireAuth, requireAdmin, (_req, res) => {
  try {
    res.json({ users: listAllUsers() });
  } catch (err) {
    handleError(res, err, 'Failed to load users');
  }
});

app.patch('/api/admin/users/:id/role', requireAuth, requireAdmin, (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid user ID.' });
      return;
    }
    const { role } = z.object({ role: z.enum(['admin', 'analyst']) }).parse(req.body);
    const target = db.prepare('SELECT id, role FROM users WHERE id = ?').get(id) as
      | { id: number; role: 'admin' | 'analyst' }
      | undefined;
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (target.role === 'admin' && role === 'analyst' && getAdminCount() <= 1) {
      res.status(400).json({ error: 'Cannot demote the last remaining Administrator.' });
      return;
    }
    db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, id);
    res.json({ users: listAllUsers() });
  } catch (err) {
    handleError(res, err, 'Failed to update user role');
  }
});

app.delete('/api/admin/users/:id', requireAuth, requireAdmin, (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid user ID.' });
      return;
    }
    if (req.user?.id === id) {
      res.status(400).json({ error: 'You cannot delete your own active account.' });
      return;
    }
    const target = db.prepare('SELECT id, role FROM users WHERE id = ?').get(id) as
      | { id: number; role: 'admin' | 'analyst' }
      | undefined;
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (target.role === 'admin' && getAdminCount() <= 1) {
      res.status(400).json({ error: 'Cannot delete the last remaining Administrator.' });
      return;
    }
    db.prepare('DELETE FROM users WHERE id = ?').run(id);
    res.json({ ok: true, users: listAllUsers() });
  } catch (err) {
    handleError(res, err, 'Failed to delete user');
  }
});

// ============================================================
// DASHBOARD & ANALYTICS
// ============================================================

app.get('/api/dashboard', requireAuth, (_req, res) => {
  try {
    const analytics = buildDashboardAnalytics();
    const campaigns = getAllCampaigns();
    const activeCampaigns = campaigns.filter((c) => c.status === 'Active');
    const campaignSummary = {
      totalCampaigns: campaigns.length,
      activeCount: activeCampaigns.length,
      totalBudget: campaigns.reduce((s, c) => s + c.budget, 0),
      estimatedRevenue: campaigns.reduce((s, c) => s + c.estimatedRevenue, 0),
      avgOpenRate:
        campaigns.length > 0
          ? Math.round((campaigns.reduce((s, c) => s + c.estimatedOpenRate, 0) / campaigns.length) * 10) /
            10
          : 0,
      avgConversionRate:
        campaigns.length > 0
          ? Math.round(
              (campaigns.reduce((s, c) => s + c.estimatedConversionRate, 0) / campaigns.length) * 10
            ) / 10
          : 0,
      recentCampaigns: campaigns.slice(0, 5),
    };
    res.json({ ...analytics, campaignSummary, mlMeta: getLatestMlMeta() });
  } catch (err) {
    handleError(res, err, 'Failed to load dashboard analytics');
  }
});

// ============================================================
// CUSTOMERS CRUD & BULK UPLOAD
// ============================================================

app.get('/api/customers/sample-csv', (_req, res) => {
  const header =
    'Customer ID,Name,Email,Age,Gender,City,Purchase Frequency,Total Spending,Last Purchase Date,First Purchase Date,Product Category';
  const rows = [
    'RET-9001,Arjun Patel,arjun.patel@example.com,34,Male,Mumbai,24,6840.50,2026-12-18,2025-04-12,Electronics',
    'RET-9002,Maya Lin,maya.lin@example.com,29,Female,Bengaluru,16,3210.00,2026-12-10,2025-07-03,Apparel',
    'RET-9003,Liam Brooks,liam.brooks@example.com,24,Male,Delhi,2,420.75,2026-12-20,2026-11-28,Beauty & Care',
    'RET-9004,Sophia Carter,sophia.carter@example.com,41,Female,Pune,8,890.40,2026-11-15,2025-09-21,Groceries',
    'RET-9005,Daniel Reyes,daniel.reyes@example.com,46,Male,Chennai,12,2750.00,2026-08-22,2025-02-14,Sports & Fitness',
    'RET-9006,Priya Nair,priya.nair@example.com,52,Female,Hyderabad,3,310.20,2026-04-11,2025-03-05,Home & Living',
  ];
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="retail_sample_customers.csv"');
  res.send([header, ...rows].join('\n'));
});

app.get('/api/customers', requireAuth, (req, res) => {
  try {
    const search = String(req.query.search || '').trim().toLowerCase();
    const segment = String(req.query.segment || '').trim();
    const category = String(req.query.category || '').trim();
    let customers = getAllCustomers();

    if (search) {
      customers = customers.filter(
        (c) =>
          c.name.toLowerCase().includes(search) ||
          c.customerId.toLowerCase().includes(search) ||
          c.productCategory.toLowerCase().includes(search) ||
          c.city.toLowerCase().includes(search) ||
          c.email.toLowerCase().includes(search)
      );
    }
    if (segment && segment !== 'All') {
      customers = customers.filter((c) => c.segment === segment);
    }
    if (category && category !== 'All') {
      customers = customers.filter((c) => c.productCategory === category);
    }

    res.json({ customers, total: customers.length });
  } catch (err) {
    handleError(res, err, 'Failed to fetch customers');
  }
});

app.post('/api/customers', requireAuth, (req, res) => {
  try {
    const parsed = customerSchema.parse(req.body);
    const customerId =
      parsed.customerId && parsed.customerId.length >= 2
        ? parsed.customerId
        : `RET-${Math.floor(2000 + Math.random() * 7999)}`;

    const dup = db.prepare('SELECT id FROM customers WHERE customer_id = ?').get(customerId);
    if (dup) {
      res.status(409).json({ error: `Customer ID ${customerId} already exists.` });
      return;
    }

    const now = new Date().toISOString().slice(0, 10);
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
      parsed.email || '',
      parsed.age,
      parsed.gender || 'Unspecified',
      parsed.city || 'Mumbai',
      parsed.purchaseFrequency,
      parsed.totalSpending,
      parsed.lastPurchaseDate,
      firstPurchaseDate,
      parsed.productCategory,
      now
    );

    db.prepare(
      'INSERT INTO transactions (customer_id, amount, product_category, channel, transaction_date) VALUES (?, ?, ?, ?, ?)'
    ).run(
      customerId,
      Math.round((parsed.totalSpending / Math.max(parsed.purchaseFrequency, 1)) * 100) / 100,
      parsed.productCategory,
      'Web Store',
      parsed.lastPurchaseDate
    );

    // Re-run K-Means & churn predictions so segments and risk reflect the new customer
    runKMeansSegmentation(getSettings().defaultClusters, true);
    runChurnPrediction(true);
    const created = getAllCustomers().find((c) => c.customerId === customerId);
    const s = getSettings();
    if (s.notifyNewCustomer) {
      addNotification(
        'customer_added',
        'New Customer Added',
        `${parsed.name} (${customerId}) was added and assigned to ${created?.segment || 'a segment'}.`,
        'info'
      );
    }
    if (s.notifyHighValue && created?.segment === 'High-Value Customers') {
      addNotification(
        'high_value',
        'High-Value Customer Detected',
        `${parsed.name} qualifies as a High-Value Customer.`,
        'success'
      );
    }
    res.status(201).json({ customer: created });
  } catch (err) {
    handleError(res, err, 'Failed to add customer');
  }
});

app.put('/api/customers/:id', requireAuth, (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid customer ID.' });
      return;
    }
    const existing = db.prepare('SELECT id, customer_id FROM customers WHERE id = ?').get(id) as
      | { id: number; customer_id: string }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Customer not found.' });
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
      parsed.email || '',
      parsed.age,
      parsed.gender || 'Unspecified',
      parsed.city || 'Mumbai',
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
    handleError(res, err, 'Failed to update customer');
  }
});

app.delete('/api/customers/:id', requireAuth, (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid customer ID.' });
      return;
    }
    const row = db.prepare('SELECT customer_id FROM customers WHERE id = ?').get(id) as
      | { customer_id: string }
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Customer not found.' });
      return;
    }
    db.prepare('DELETE FROM transactions WHERE customer_id = ?').run(row.customer_id);
    db.prepare('DELETE FROM customers WHERE id = ?').run(id);
    runKMeansSegmentation(getSettings().defaultClusters, true);
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err, 'Failed to delete customer');
  }
});

app.post('/api/customers/bulk', requireAuth, (req, res) => {
  try {
    const bodySchema = z.object({
      mode: z.enum(['append', 'replace']).default('append'),
      records: z.array(customerSchema).min(1, 'Dataset must contain at least 1 valid row').max(5000),
    });
    const { mode, records } = bodySchema.parse(req.body);
    const now = new Date().toISOString().slice(0, 10);

    db.exec('BEGIN TRANSACTION;');
    let imported = 0;
    let updated = 0;
    try {
      if (mode === 'replace') {
        db.exec('DELETE FROM transactions; DELETE FROM customers;');
      }

      const checkStmt = db.prepare('SELECT id FROM customers WHERE customer_id = ?');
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
        'INSERT INTO transactions (customer_id, amount, product_category, channel, transaction_date) VALUES (?, ?, ?, ?, ?)'
      );

      for (let i = 0; i < records.length; i++) {
        const rec = records[i];
        const custId = rec.customerId || `IMP-${Date.now().toString(36).slice(-4)}-${i + 1}`;
        const existing = checkStmt.get(custId);
        const firstDate = rec.firstPurchaseDate || rec.lastPurchaseDate;
        if (existing) {
          updateStmt.run(
            rec.name,
            rec.email || '',
            rec.age,
            rec.gender || 'Unspecified',
            rec.city || 'Unknown',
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
            rec.email || '',
            rec.age,
            rec.gender || 'Unspecified',
            rec.city || 'Unknown',
            rec.purchaseFrequency,
            rec.totalSpending,
            rec.lastPurchaseDate,
            firstDate,
            rec.productCategory,
            now
          );
          insertTx.run(
            custId,
            Math.round((rec.totalSpending / Math.max(rec.purchaseFrequency, 1)) * 100) / 100,
            rec.productCategory,
            'Web Store',
            rec.lastPurchaseDate
          );
          imported++;
        }
      }
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }

    const segmentation = runKMeansSegmentation(getSettings().defaultClusters, true);
    const churn = runChurnPrediction(true);
    const s = getSettings();
    if (s.notifyDataset) {
      addNotification(
        'dataset_uploaded',
        'Dataset Imported & Re-clustered',
        `${imported} added and ${updated} updated (${mode} mode). Silhouette score: ${segmentation.silhouetteScore}.`,
        'success'
      );
    }
    if (s.notifyHighChurn && churn.summary.highRiskCount > 0) {
      addNotification(
        'high_churn',
        'Churn Risk Analysis Updated',
        `${churn.summary.highRiskCount} customers flagged as High Churn Risk after dataset update.`,
        'warning'
      );
    }
    res.json({ imported, updated, totalCustomers: getAllCustomers().length, segmentation });
  } catch (err) {
    handleError(res, err, 'Bulk upload failed');
  }
});

app.post('/api/customers/reset-sample', requireAuth, (_req, res) => {
  try {
    const result = seedSyntheticDataset(true);
    const segmentation = runKMeansSegmentation(getSettings().defaultClusters, true);
    res.json({ restored: result.inserted, segmentation });
  } catch (err) {
    handleError(res, err, 'Failed to reset sample dataset');
  }
});

// ============================================================
// MACHINE LEARNING SEGMENTATION
// ============================================================

app.get('/api/segmentation', requireAuth, (_req, res) => {
  try {
    const settings = getSettings();
    const result = runKMeansSegmentation(settings.defaultClusters, false);
    res.json(result);
  } catch (err) {
    handleError(res, err, 'Failed to load segmentation results');
  }
});

app.post('/api/segmentation/run', requireAuth, (req, res) => {
  try {
    const body = z
      .object({
        k: z.coerce.number().int().min(2).max(8).default(6),
      })
      .parse(req.body || {});
    saveSettings({ defaultClusters: body.k });
    const result = runKMeansSegmentation(body.k, true);
    runChurnPrediction(true);
    addNotification(
      'segmentation_completed',
      'K-Means++ Segmentation Completed',
      `Clustered into ${result.k} segments with Silhouette Score ${result.silhouetteScore}.`,
      'success'
    );
    res.json(result);
  } catch (err) {
    handleError(res, err, 'Failed to execute K-Means segmentation');
  }
});

// ============================================================
// BEHAVIOR ANALYSIS & MARKETING INTELLIGENCE
// ============================================================

app.get('/api/behavior', requireAuth, (_req, res) => {
  try {
    res.json(buildBehaviorAnalytics());
  } catch (err) {
    handleError(res, err, 'Failed to analyze customer behavior');
  }
});

app.get('/api/intelligence', requireAuth, (_req, res) => {
  try {
    res.json({
      recommendations: buildMarketingIntelligence(),
      currency: getSettings().currency,
    });
  } catch (err) {
    handleError(res, err, 'Failed to load marketing intelligence');
  }
});

// ============================================================
// AI ENDPOINTS (SERVER-SIDE @google/genai)
// ============================================================

app.post('/api/ai/campaign-copy', requireAuth, async (req, res) => {
  try {
    const body = z
      .object({
        targetSegment: z.enum(SEGMENT_ORDER as [SegmentName, ...SegmentName[]]),
        channel: z.enum(['Email', 'SMS', 'Push Notification', 'Omnichannel']),
        goal: z.string().trim().max(240).optional(),
      })
      .parse(req.body);

    const segResult = runKMeansSegmentation(getSettings().defaultClusters, false);
    const cluster = segResult.clusters.find((c) => c.segment === body.targetSegment);
    const result = await generateCampaignSuggestions({
      segment: body.targetSegment,
      channel: body.channel,
      topCategory: cluster?.topCategory || 'Retail Essentials',
      avgSpending: cluster?.avgSpending || 1200,
      avgRecencyDays: cluster?.avgRecencyDays || 30,
      avgFrequency: cluster?.avgFrequency || 8,
      customerCount: cluster?.count || 20,
      goal: body.goal,
    });
    res.json(result);
  } catch (err) {
    handleError(res, err, 'AI campaign message generation failed');
  }
});

app.post('/api/ai/behavior-brief', requireAuth, async (_req, res) => {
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
        topCategory: c.topCategory,
      })),
    });
    res.json(brief);
  } catch (err) {
    handleError(res, err, 'AI behavior brief generation failed');
  }
});

// ============================================================
// ADVANCED ML & ANALYTICS ENDPOINTS
// ============================================================

app.get('/api/churn', requireAuth, (_req, res) => {
  try {
    res.json({ ...runChurnPrediction(false), currency: getSettings().currency });
  } catch (err) {
    handleError(res, err, 'Failed to compute churn predictions');
  }
});

app.post('/api/churn/run', requireAuth, (_req, res) => {
  try {
    const result = runChurnPrediction(true);
    if (getSettings().notifyHighChurn && result.summary.highRiskCount > 0) {
      addNotification(
        'high_churn',
        'High Churn Risk Detected',
        `${result.summary.highRiskCount} customers flagged as High Risk (${result.metrics.accuracy}% holdout accuracy).`,
        'warning'
      );
    }
    res.json({ ...result, currency: getSettings().currency });
  } catch (err) {
    handleError(res, err, 'Failed to run churn prediction model');
  }
});

app.get('/api/products', requireAuth, (_req, res) => {
  try {
    res.json({ products: getAllProducts(), currency: getSettings().currency });
  } catch (err) {
    handleError(res, err, 'Failed to load products');
  }
});

app.get('/api/recommendations', requireAuth, (req, res) => {
  try {
    const customerId = req.query.customerId ? String(req.query.customerId) : undefined;
    const data = getRecommendationsForCustomer(customerId);
    res.json({ ...data, currency: getSettings().currency });
  } catch (err) {
    handleError(res, err, 'Failed to generate product recommendations');
  }
});

app.get('/api/forecast', requireAuth, (_req, res) => {
  try {
    res.json({ ...buildSalesForecast(), currency: getSettings().currency });
  } catch (err) {
    handleError(res, err, 'Failed to generate sales forecast');
  }
});

app.get('/api/clv', requireAuth, (_req, res) => {
  try {
    res.json({ ...computeClvAnalysis(), currency: getSettings().currency });
  } catch (err) {
    handleError(res, err, 'Failed to compute CLV predictions');
  }
});

app.get('/api/loyalty', requireAuth, (_req, res) => {
  try {
    const entries = computeLoyaltyScores();
    const avgScore = entries.length
      ? Math.round((entries.reduce((s, e) => s + e.loyaltyScore, 0) / entries.length) * 10) / 10
      : 0;
    const tiers = ['Platinum', 'Gold', 'Silver', 'Bronze'].map((tier) => ({
      tier,
      count: entries.filter((e) => e.tier === tier).length,
    }));
    res.json({ entries, avgScore, tiers, currency: getSettings().currency });
  } catch (err) {
    handleError(res, err, 'Failed to compute loyalty scores');
  }
});

app.post('/api/simulator', requireAuth, (req, res) => {
  try {
    const parsed = z
      .object({
        targetSegment: z.enum(SEGMENT_ORDER as [SegmentName, ...SegmentName[]]),
        discountPercent: z.coerce.number().min(0).max(75),
        budget: z.coerce.number().min(0).max(10000000),
        conversionRate: z.coerce.number().min(0.5).max(80),
      })
      .parse(req.body);
    res.json({ ...simulateMarketingWhatIf(parsed), currency: getSettings().currency });
  } catch (err) {
    handleError(res, err, 'Failed to run simulation');
  }
});

app.get('/api/compare', requireAuth, (req, res) => {
  try {
    const a = String(req.query.a || '');
    const b = String(req.query.b || '');
    const all = getAllCustomers();
    const idA = a || all[0]?.customerId || '';
    const idB = b || all[1]?.customerId || all[0]?.customerId || '';
    res.json({ ...compareTwoCustomers(idA, idB), currency: getSettings().currency });
  } catch (err) {
    handleError(res, err, 'Failed to compare customers');
  }
});

// ============================================================
// AI MESSAGE GENERATOR & ANALYTICS CHATBOT
// ============================================================

app.post('/api/ai/generate-message', requireAuth, async (req, res) => {
  try {
    const parsed = z
      .object({
        channel: z.enum(['Email', 'SMS', 'WhatsApp', 'Festival Offer', 'Birthday Offer', 'Retention']),
        targetSegment: z.enum(SEGMENT_ORDER as [SegmentName, ...SegmentName[]]),
        discountPercent: z.coerce.number().min(0).max(80).default(15),
        goal: z.string().trim().max(240).optional(),
      })
      .parse(req.body);

    const seg = runKMeansSegmentation(getSettings().defaultClusters, false);
    const cluster = seg.clusters.find((c) => c.segment === parsed.targetSegment);
    const topCategory = cluster?.topCategory || 'Electronics';
    const avgSpending = cluster?.avgSpending || 1500;

    try {
      const aiMsg = await generateCustomPromoMessage({
        channel: parsed.channel,
        targetSegment: parsed.targetSegment,
        discountPercent: parsed.discountPercent,
        topCategory,
        avgSpending,
        goal: parsed.goal,
      });
      res.json({ ...aiMsg, source: 'ai' });
    } catch {
      const tpl = generateTemplatePromoMessage({
        channel: parsed.channel,
        targetSegment: parsed.targetSegment,
        discountPercent: parsed.discountPercent,
        topCategory,
      });
      res.json(tpl);
    }
  } catch (err) {
    handleError(res, err, 'Message generation failed');
  }
});

app.get('/api/ai/messages', requireAuth, (_req, res) => {
  try {
    res.json({ messages: getAllSavedMessages() });
  } catch (err) {
    handleError(res, err, 'Failed to load saved messages');
  }
});

app.post('/api/ai/messages', requireAuth, (req, res) => {
  try {
    const parsed = z
      .object({
        title: z.string().trim().min(2).max(120),
        channel: z.enum(['Email', 'SMS', 'WhatsApp', 'Festival Offer', 'Birthday Offer', 'Retention']),
        targetSegment: z.enum(SEGMENT_ORDER as [SegmentName, ...SegmentName[]]),
        discountPercent: z.coerce.number().min(0).max(80).default(10),
        subject: z.string().trim().max(200).default(''),
        body: z.string().trim().min(5).max(3000),
        source: z.enum(['ai', 'template']).default('template'),
      })
      .parse(req.body);
    const now = new Date().toISOString();
    const result = db
      .prepare(
        `INSERT INTO saved_messages (title, channel, target_segment, discount_percent, subject, body, source, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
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
    handleError(res, err, 'Failed to save message');
  }
});

app.delete('/api/ai/messages/:id', requireAuth, (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid message ID.' });
      return;
    }
    db.prepare('DELETE FROM saved_messages WHERE id = ?').run(id);
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err, 'Failed to delete saved message');
  }
});

app.post('/api/ai/chatbot', requireAuth, async (req, res) => {
  try {
    const { question } = z
      .object({ question: z.string().trim().min(2).max(500) })
      .parse(req.body);
    const ctx = buildChatbotContext();
    try {
      const answer = await answerAnalyticsChatQuestion(question, ctx as unknown as Record<string, unknown>);
      res.json({ answer, source: 'ai', timestamp: new Date().toISOString() });
    } catch {
      const answer = answerChatbotDeterministic(question);
      res.json({ answer, source: 'database', timestamp: new Date().toISOString() });
    }
  } catch (err) {
    handleError(res, err, 'Chatbot failed to answer');
  }
});

// ============================================================
// NOTIFICATIONS API
// ============================================================

app.get('/api/notifications', requireAuth, (_req, res) => {
  try {
    const notifications = getAllNotifications(60);
    res.json({
      notifications,
      unreadCount: notifications.filter((n) => !n.isRead).length,
    });
  } catch (err) {
    handleError(res, err, 'Failed to load notifications');
  }
});

app.post('/api/notifications/read-all', requireAuth, (_req, res) => {
  try {
    db.prepare('UPDATE notifications SET is_read = 1').run();
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err, 'Failed to mark notifications read');
  }
});

app.patch('/api/notifications/:id/read', requireAuth, (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid notification ID.' });
      return;
    }
    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(id);
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err, 'Failed to update notification');
  }
});

app.delete('/api/notifications/:id', requireAuth, (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid notification ID.' });
      return;
    }
    db.prepare('DELETE FROM notifications WHERE id = ?').run(id);
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err, 'Failed to delete notification');
  }
});

app.post('/api/notifications/event', requireAuth, (req, res) => {
  try {
    const parsed = z
      .object({
        type: z.enum(['dataset_failed', 'dataset_uploaded']),
        title: z.string().trim().min(2).max(120),
        message: z.string().trim().min(2).max(400),
      })
      .parse(req.body);
    const notif = addNotification(
      parsed.type,
      parsed.title,
      parsed.message,
      parsed.type === 'dataset_failed' ? 'alert' : 'success'
    );
    res.status(201).json({ notification: notif });
  } catch (err) {
    handleError(res, err, 'Failed to record notification');
  }
});

// ============================================================
// MARKETING CAMPAIGNS CRUD
// ============================================================

app.get('/api/campaigns', requireAuth, (_req, res) => {
  try {
    const campaigns = getAllCampaigns();
    res.json({ campaigns, currency: getSettings().currency });
  } catch (err) {
    handleError(res, err, 'Failed to fetch campaigns');
  }
});

app.post('/api/campaigns', requireAuth, (req, res) => {
  try {
    const parsed = campaignSchema.parse(req.body);
    const est = estimateCampaignMetrics(parsed.targetSegment, parsed.channel);
    const now = new Date().toISOString();
    const endDate = parsed.endDate && parsed.endDate >= parsed.launchDate ? parsed.endDate : parsed.launchDate;

    const result = db
      .prepare(
        `INSERT INTO campaigns (
          name, target_segment, channel, status, budget, discount_percent, audience_size,
          estimated_open_rate, estimated_conversion_rate, estimated_revenue,
          message, created_at, launch_date, end_date
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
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

    if (parsed.status === 'Completed') {
      addNotification(
        'campaign_completed',
        'Campaign Completed',
        `Campaign "${parsed.name}" marked completed for ${parsed.targetSegment}.`,
        'success'
      );
    }
    const created = getAllCampaigns().find((c) => c.id === Number(result.lastInsertRowid));
    res.status(201).json({ campaign: created });
  } catch (err) {
    handleError(res, err, 'Failed to create campaign');
  }
});

app.put('/api/campaigns/:id', requireAuth, (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid campaign ID.' });
      return;
    }
    const existing = db.prepare('SELECT id, status FROM campaigns WHERE id = ?').get(id) as
      | { id: number; status: string }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Campaign not found.' });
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

    if (existing.status !== 'Completed' && parsed.status === 'Completed') {
      addNotification(
        'campaign_completed',
        'Campaign Completed',
        `Campaign "${parsed.name}" finished running for ${parsed.targetSegment}.`,
        'success'
      );
    }
    const updated = getAllCampaigns().find((c) => c.id === id);
    res.json({ campaign: updated });
  } catch (err) {
    handleError(res, err, 'Failed to update campaign');
  }
});

app.delete('/api/campaigns/:id', requireAuth, (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid campaign ID.' });
      return;
    }
    db.prepare('DELETE FROM campaigns WHERE id = ?').run(id);
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err, 'Failed to delete campaign');
  }
});

// ============================================================
// REPORTS
// ============================================================

app.get('/api/reports/:type', requireAuth, (req, res) => {
  try {
    const type = String(req.params.type);
    const settings = getSettings();
    const generatedAt = new Date().toISOString();

    if (type === 'segmentation') {
      const seg = runKMeansSegmentation(settings.defaultClusters, false);
      res.json({
        type,
        title: 'Customer Segmentation Report',
        generatedAt,
        currency: settings.currency,
        meta: {
          k: seg.k,
          silhouetteScore: seg.silhouetteScore,
          inertiaWcss: seg.inertiaWcss,
        },
        columns: [
          'Segment',
          'Customers',
          'Share (%)',
          'Avg Recency (Days)',
          'Avg Frequency',
          'Avg Spending',
          'Total Revenue',
          'Top Category',
        ],
        rows: seg.clusters.map((c) => [
          c.segment,
          c.count,
          c.sharePercent,
          c.avgRecencyDays,
          c.avgFrequency,
          c.avgSpending,
          c.totalRevenue,
          c.topCategory,
        ]),
      });
      return;
    }

    if (type === 'sales') {
      const dash = buildDashboardAnalytics();
      res.json({
        type,
        title: 'Sales and Revenue Report',
        generatedAt,
        currency: settings.currency,
        meta: dash.kpis,
        columns: ['Product Category', 'Customers', 'Total Orders', 'Total Revenue', 'Avg Spend / Customer'],
        rows: dash.categoryBreakdown.map((c) => [
          c.category,
          c.customers,
          c.orders,
          c.revenue,
          c.customers ? Math.round((c.revenue / c.customers) * 100) / 100 : 0,
        ]),
      });
      return;
    }

    if (type === 'behavior') {
      const customers = getAllCustomers();
      res.json({
        type,
        title: 'Customer Behavior & RFM Report',
        generatedAt,
        currency: settings.currency,
        meta: buildBehaviorAnalytics().summary,
        columns: [
          'Customer ID',
          'Name',
          'Age',
          'Category',
          'Frequency',
          'Total Spending',
          'Recency (Days)',
          'RFM Score',
          'Engagement',
          'Segment',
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
          c.segment,
        ]),
      });
      return;
    }

    if (type === 'marketing') {
      const campaigns = getAllCampaigns();
      res.json({
        type,
        title: 'Marketing Campaign Performance Report',
        generatedAt,
        currency: settings.currency,
        meta: {
          totalCampaigns: campaigns.length,
          totalBudget: campaigns.reduce((s, c) => s + c.budget, 0),
          estimatedRevenue: campaigns.reduce((s, c) => s + c.estimatedRevenue, 0),
        },
        columns: [
          'Campaign',
          'Target Segment',
          'Channel',
          'Status',
          'Audience',
          'Budget',
          'Est. Open Rate (%)',
          'Est. Conversion (%)',
          'Est. Revenue',
          'Start Date',
          'End Date',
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
          c.endDate || c.launchDate,
        ]),
      });
      return;
    }

    if (type === 'customers') {
      const customers = getAllCustomers();
      res.json({
        type,
        title: 'Complete Customer Report',
        generatedAt,
        currency: settings.currency,
        meta: { totalCustomers: customers.length },
        columns: [
          'Customer ID',
          'Name',
          'Email',
          'City',
          'Frequency',
          'Total Spending',
          'First Purchase',
          'Last Purchase',
          'Favorite Category',
          'Segment',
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
          c.segment,
        ]),
      });
      return;
    }

    if (type === 'churn') {
      const churn = runChurnPrediction(false);
      res.json({
        type,
        title: 'Customer Churn Prediction Report',
        generatedAt,
        currency: settings.currency,
        meta: {
          model: churn.modelType,
          accuracyPct: churn.metrics.accuracy,
          highRiskCount: churn.summary.highRiskCount,
          revenueAtRisk: churn.summary.revenueAtRisk,
        },
        columns: [
          'Customer ID',
          'Name',
          'Segment',
          'Recency (Days)',
          'Frequency',
          'Total Spending',
          'Churn Prob (%)',
          'Risk Level',
          'Recommended Action',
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
          c.recommendedStrategy,
        ]),
      });
      return;
    }

    if (type === 'clv') {
      const clv = computeClvAnalysis();
      res.json({
        type,
        title: 'Customer Lifetime Value (CLV) Report',
        generatedAt,
        currency: settings.currency,
        meta: clv.summary,
        columns: [
          'Rank',
          'Customer ID',
          'Name',
          'Segment',
          'Avg Order Value',
          'Annual Freq',
          'Retention (%)',
          'Est. Lifespan (Yrs)',
          'Total Spending',
          'Estimated CLV',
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
          c.estimatedClv,
        ]),
      });
      return;
    }

    if (type === 'forecast') {
      const fc = buildSalesForecast();
      res.json({
        type,
        title: 'Sales & Revenue Forecast Report',
        generatedAt,
        currency: settings.currency,
        meta: {
          model: fc.modelName,
          mae: fc.metrics.mae,
          rmse: fc.metrics.rmse,
          mapePct: fc.metrics.mape,
          r2: fc.metrics.r2,
        },
        columns: ['Period', 'Type', 'Actual Revenue', 'Predicted Revenue', 'Orders'],
        rows: fc.monthlySeries.map((m) => [
          m.period,
          m.type === 'actual' ? 'Historical' : 'Forecast',
          m.actualRevenue ?? '—',
          m.predictedRevenue,
          m.orders ?? '—',
        ]),
      });
      return;
    }

    res.status(404).json({ error: 'Unknown report type.' });
  } catch (err) {
    handleError(res, err, 'Failed to generate report');
  }
});

// ============================================================
// SETTINGS
// ============================================================

app.get('/api/settings', requireAuth, (_req, res) => {
  res.json({ settings: getSettings() });
});

app.put('/api/settings', requireAuth, (req, res) => {
  try {
    const parsed = settingsSchema.parse(req.body);
    const updated = saveSettings(parsed);
    if (parsed.defaultClusters !== undefined) {
      runKMeansSegmentation(updated.defaultClusters, true);
    }
    res.json({ settings: updated });
  } catch (err) {
    handleError(res, err, 'Failed to update settings');
  }
});

// Unknown API route guard
app.all('/api/{*splat}', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Global error handler
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  handleError(res, err, 'Internal server error');
});

// ============================================================
// VITE DEV / STATIC PROD BOOTSTRAP
// ============================================================

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('/{*splat}', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RetailIQ Intelligence Server listening on http://localhost:${PORT}`);
  });
}

if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error('Server failed to start:', err);
    process.exit(1);
  });
}

export default app;
