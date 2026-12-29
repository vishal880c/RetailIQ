import { db, getAllCustomers, getAllTransactions, getSettings } from './db.ts';
import {
  SEGMENT_COLORS,
  SEGMENT_ORDER,
  type ClusterSummary,
  type CustomerRecord,
  type SegmentationResult,
  type SegmentName,
} from './types.ts';
import { buildSeasonalPatterns, computeClvAnalysis, runChurnPrediction } from './analytics.ts';

interface Point3D {
  x: number; // standardized recency (inverted: higher = more recent? No, keep raw z-score of recencyDays)
  y: number; // standardized frequency
  z: number; // standardized monetary
}

function deterministicRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sqDist(a: Point3D, b: Point3D): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return dx * dx + dy * dy + dz * dz;
}

function euclidean(a: Point3D, b: Point3D): number {
  return Math.sqrt(sqDist(a, b));
}

function calcRecencyDays(lastPurchaseDate: string, referenceDate: Date): number {
  const parsed = new Date(`${lastPurchaseDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return 180;
  const diffMs = referenceDate.getTime() - parsed.getTime();
  return Math.max(0, Math.round(diffMs / 86400000));
}

function computeQuintileScores(values: number[], invert = false): number[] {
  const n = values.length;
  if (n === 0) return [];
  const indexed = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const scores = new Array<number>(n);
  for (let rank = 0; rank < n; rank++) {
    const pct = (rank + 0.5) / n;
    let score = Math.min(5, Math.max(1, Math.ceil(pct * 5)));
    if (invert) score = 6 - score;
    scores[indexed[rank].i] = score;
  }
  return scores;
}

function standardize(values: number[]): { scaled: number[]; mean: number; std: number } {
  const n = values.length;
  if (n === 0) return { scaled: [], mean: 0, std: 1 };
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / n;
  const std = Math.sqrt(variance) || 1;
  return {
    scaled: values.map((v) => (v - mean) / std),
    mean,
    std,
  };
}

function kMeansPlusPlus(points: Point3D[], k: number, seed = 42, maxIter = 100) {
  const n = points.length;
  const actualK = Math.max(1, Math.min(k, n));
  const rng = deterministicRng(seed);

  // K-Means++ initialization
  const centroids: Point3D[] = [{ ...points[Math.floor(rng() * n)] }];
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

  let assignments = new Array<number>(n).fill(0);
  let iterations = 0;

  for (let iter = 0; iter < maxIter; iter++) {
    iterations = iter + 1;
    let changed = false;

    // Assignment step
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

    // Update step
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
          z: sums[c].z / sums[c].count,
        };
      } else {
        // Re-seed empty cluster to farthest point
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

  // WCSS (inertia)
  let wcss = 0;
  for (let i = 0; i < n; i++) {
    wcss += sqDist(points[i], centroids[assignments[i]]);
  }

  return { assignments, centroids, wcss, iterations };
}

function computeSilhouetteScore(points: Point3D[], assignments: number[], k: number): number {
  const n = points.length;
  if (n < 3 || k < 2) return 0;

  let totalScore = 0;
  let valid = 0;

  // Group indices by cluster
  const clusterIndices: number[][] = Array.from({ length: k }, () => []);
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

  return valid > 0 ? Math.round((totalScore / valid) * 1000) / 1000 : 0;
}

const SEGMENT_DESCRIPTIONS: Record<SegmentName, string> = {
  'High-Value Customers':
    'Top-tier revenue contributors with high purchase frequency, premium basket size, and very recent activity.',
  'Loyal Customers':
    'Consistent repeat shoppers generating dependable recurring revenue with strong engagement.',
  'New Customers':
    'Recently acquired buyers with low purchase count so far — high opportunity for onboarding and repeat conversion.',
  'Budget Customers':
    'Price-conscious shoppers making moderate-frequency, lower-ticket purchases across staple categories.',
  'At-Risk Customers':
    'Previously strong or frequent buyers whose recency gap has widened significantly — urgent retention priority.',
  'Inactive Customers':
    'Dormant accounts with long time since last transaction and low historical order velocity.',
};

/**
 * Automatically maps K-Means cluster indices to semantic retail segments
 * strictly from actual centroid characteristics (Recency, Frequency, Monetary).
 */
function assignSemanticLabels(
  centroids: Point3D[],
  rawStats: Array<{ avgRecency: number; avgFreq: number; avgSpend: number }>
): SegmentName[] {
  const k = centroids.length;
  const labels = new Array<SegmentName>(k);
  const unassigned = new Set<number>(Array.from({ length: k }, (_, i) => i));

  if (k === 6) {
    // 1. High-Value Customers: highest combined Monetary + Frequency - Recency score
    const pickBest = (scoreFn: (i: number) => number): number => {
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

    // High-Value: highest monetary + frequency, low recency
    const hv = pickBest((i) => centroids[i].z * 1.4 + centroids[i].y * 0.9 - centroids[i].x * 0.6);
    labels[hv] = 'High-Value Customers';

    // Inactive: highest recency (most days since last purchase) + lowest spending/frequency
    const inactive = pickBest((i) => centroids[i].x * 1.3 - centroids[i].z * 0.7 - centroids[i].y * 0.7);
    labels[inactive] = 'Inactive Customers';

    // At-Risk: high recency (lapsing), previously higher value/frequency
    const atRisk = pickBest((i) => centroids[i].x * 1.1 + centroids[i].z * 0.6 + centroids[i].y * 0.4);
    labels[atRisk] = 'At-Risk Customers';

    // Loyal: high frequency, recent activity among remaining
    const loyal = pickBest((i) => centroids[i].y * 1.3 + centroids[i].z * 0.5 - centroids[i].x * 0.7);
    labels[loyal] = 'Loyal Customers';

    // New: lowest recency (most recent) and lower frequency among remaining two
    const newest = pickBest((i) => -centroids[i].x * 1.3 - centroids[i].y * 0.8);
    labels[newest] = 'New Customers';

    // Remaining cluster is Budget Customers
    const remaining = [...unassigned][0];
    labels[remaining] = 'Budget Customers';
    return labels;
  }

  // General case for K != 6: classify each cluster from its actual z-scored centroid
  const used = new Set<SegmentName>();
  const ordered = Array.from({ length: k }, (_, i) => i).sort(
    (a, b) => centroids[b].z + centroids[b].y - (centroids[a].z + centroids[a].y)
  );
  for (const idx of ordered) {
    const c = centroids[idx];
    const r = rawStats[idx];
    let seg: SegmentName;
    if (c.z >= 0.65 && c.y >= 0.4 && c.x <= 0.3 && !used.has('High-Value Customers')) {
      seg = 'High-Value Customers';
    } else if (c.x >= 0.9 && c.z <= -0.15) {
      seg = 'Inactive Customers';
    } else if (c.x >= 0.35 && (r.avgSpend > 1000 || c.y > -0.1)) {
      seg = 'At-Risk Customers';
    } else if (c.x <= -0.25 && c.y <= -0.35) {
      seg = 'New Customers';
    } else if (c.y >= 0.15 && c.x <= 0.1) {
      seg = 'Loyal Customers';
    } else {
      seg = 'Budget Customers';
    }
    labels[idx] = seg;
    used.add(seg);
  }
  return labels;
}

export function runKMeansSegmentation(k = 6, persist = true): SegmentationResult {
  const customers = getAllCustomers();
  const refDate = new Date();
  refDate.setUTCHours(0, 0, 0, 0);
  const referenceDateStr = refDate.toISOString().slice(0, 10);

  if (customers.length === 0) {
    return {
      k,
      silhouetteScore: 0,
      inertiaWcss: 0,
      iterations: 0,
      runAt: new Date().toISOString(),
      referenceDate: referenceDateStr,
      clusters: [],
      elbowCurve: [],
      scatterPoints: [],
    };
  }

  const boundedK = Math.max(2, Math.min(8, Math.min(k, customers.length)));

  const recencies = customers.map((c) => calcRecencyDays(c.lastPurchaseDate, refDate));
  const frequencies = customers.map((c) => Math.max(1, c.purchaseFrequency));
  const spendings = customers.map((c) => Math.max(0, c.totalSpending));

  // RFM quintiles (1-5)
  const rScores = computeQuintileScores(recencies, true); // lower days = higher R score
  const fScores = computeQuintileScores(frequencies, false);
  const mScores = computeQuintileScores(spendings, false);

  // Standardize log-transformed R, F, and M (standard RFM preprocessing prevents long recency tails from dominating)
  const rStd = standardize(recencies.map((v) => Math.log1p(v)));
  const fStd = standardize(frequencies.map((v) => Math.log1p(v)));
  const mStd = standardize(spendings.map((v) => Math.log1p(v)));

  const points: Point3D[] = customers.map((_, i) => ({
    x: rStd.scaled[i] * 1.0,
    y: fStd.scaled[i] * 1.05,
    z: mStd.scaled[i] * 1.15,
  }));

  // Pick best clustering across 5 deterministic restarts by lowest WCSS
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
    catCounts: {} as Record<string, number>,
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
      avgSpend: s.count ? s.spendSum / s.count : 0,
    }))
  );

  // Persist assignments back into SQLite
  if (persist) {
    db.exec('BEGIN TRANSACTION;');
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
        'INSERT INTO ml_runs (k, silhouette_score, inertia_wcss, iterations, reference_date, run_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(
        boundedK,
        computeSilhouetteScore(points, best.assignments, boundedK),
        Math.round(best.wcss * 100) / 100,
        best.iterations,
        referenceDateStr,
        new Date().toISOString()
      );
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  }

  const silhouetteScore = computeSilhouetteScore(points, best.assignments, boundedK);

  // Elbow curve for k = 2..8
  const maxElbowK = Math.min(8, customers.length);
  const elbowCurve: Array<{ k: number; wcss: number }> = [];
  for (let ek = 2; ek <= maxElbowK; ek++) {
    const res = kMeansPlusPlus(points, ek, 42);
    elbowCurve.push({ k: ek, wcss: Math.round(res.wcss * 10) / 10 });
  }

  const clusters: ClusterSummary[] = rawStats
    .map((st, idx) => {
      const seg = labels[idx];
      const topCategory =
        Object.entries(st.catCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'N/A';
      return {
        clusterIndex: idx,
        segment: seg,
        color: SEGMENT_COLORS[seg] || '#64748B',
        count: st.count,
        sharePercent: Math.round((st.count / customers.length) * 1000) / 10,
        avgRecencyDays: st.count ? Math.round(st.recencySum / st.count) : 0,
        avgFrequency: st.count ? Math.round((st.freqSum / st.count) * 10) / 10 : 0,
        avgSpending: st.count ? Math.round(st.spendSum / st.count) : 0,
        totalRevenue: Math.round(st.spendSum * 100) / 100,
        topCategory,
        avgAge: st.count ? Math.round(st.ageSum / st.count) : 0,
        avgEngagement: st.count ? Math.round((st.engSum / st.count) * 10) / 10 : 0,
        centroidScaled: {
          recency: Math.round(best.centroids[idx].x * 100) / 100,
          frequency: Math.round(best.centroids[idx].y * 100) / 100,
          monetary: Math.round(best.centroids[idx].z * 100) / 100,
        },
        description: SEGMENT_DESCRIPTIONS[seg],
      };
    })
    .sort((a, b) => SEGMENT_ORDER.indexOf(a.segment) - SEGMENT_ORDER.indexOf(b.segment));

  const scatterPoints = customers.map((c, i) => {
    const seg = labels[best.assignments[i]];
    return {
      customerId: c.customerId,
      name: c.name,
      segment: seg,
      color: SEGMENT_COLORS[seg] || '#64748B',
      recencyDays: recencies[i],
      purchaseFrequency: frequencies[i],
      totalSpending: Math.round(spendings[i]),
      clusterIndex: best.assignments[i],
      productCategory: c.productCategory,
      rfmScore: `${rScores[i]}${fScores[i]}${mScores[i]}`,
    };
  });

  return {
    k: boundedK,
    silhouetteScore,
    inertiaWcss: Math.round(best.wcss * 100) / 100,
    iterations: best.iterations,
    runAt: new Date().toISOString(),
    referenceDate: referenceDateStr,
    clusters,
    elbowCurve,
    scatterPoints,
  };
}

export function buildDashboardAnalytics() {
  const settings = getSettings();
  const customers = getAllCustomers();
  const transactions = getAllTransactions();

  // Ensure segmentation is up to date if segments have not been assigned yet
  const segResult = runKMeansSegmentation(settings.defaultClusters, false);
  const segMap = new Map<string, SegmentName>();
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
    (c) => c.segment === 'Loyal Customers' || c.segment === 'High-Value Customers'
  ).length;
  const highValueCustomers = customers.filter((c) => c.segment === 'High-Value Customers').length;
  const atRiskCustomers = customers.filter((c) => c.segment === 'At-Risk Customers').length;
  const avgSpending = totalCustomers > 0 ? Math.round((totalRevenue / totalCustomers) * 100) / 100 : 0;

  const churn = runChurnPrediction(false);
  const clv = computeClvAnalysis();

  // Monthly revenue & orders trend from transactions (last 10 months)
  const monthBuckets = new Map<string, { month: string; revenue: number; orders: number }>();
  const now = new Date();
  for (let i = 9; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = d.toISOString().slice(0, 7);
    const label = d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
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

  // Category revenue bar breakdown
  const catMap = new Map<string, { category: string; revenue: number; orders: number; customers: number }>();
  for (const c of customers) {
    const existing = catMap.get(c.productCategory) || {
      category: c.productCategory,
      revenue: 0,
      orders: 0,
      customers: 0,
    };
    existing.revenue = Math.round((existing.revenue + c.totalSpending) * 100) / 100;
    existing.orders += c.purchaseFrequency;
    existing.customers += 1;
    catMap.set(c.productCategory, existing);
  }
  const categoryBreakdown = [...catMap.values()].sort((a, b) => b.revenue - a.revenue);

  // Spending distribution bands for dashboard
  const spendingBands = [
    { band: 'Low (<500)', count: customers.filter((c) => c.totalSpending < 500).length },
    {
      band: 'Mid (500–2k)',
      count: customers.filter((c) => c.totalSpending >= 500 && c.totalSpending < 2000).length,
    },
    {
      band: 'High (2k–5k)',
      count: customers.filter((c) => c.totalSpending >= 2000 && c.totalSpending < 5000).length,
    },
    { band: 'VIP (5k+)', count: customers.filter((c) => c.totalSpending >= 5000).length },
  ];

  // Top customers
  const topCustomers = customers.slice(0, 6).map((c) => ({
    customerId: c.customerId,
    name: c.name,
    productCategory: c.productCategory,
    purchaseFrequency: c.purchaseFrequency,
    totalSpending: c.totalSpending,
    segment: c.segment,
    rfmScore: c.rfmScore,
  }));

  return {
    kpis: {
      totalCustomers,
      totalSales,
      totalRevenue,
      activeCustomers,
      activeRate: totalCustomers > 0 ? Math.round((activeCustomers / totalCustomers) * 1000) / 10 : 0,
      loyalCustomers,
      loyalRate: totalCustomers > 0 ? Math.round((loyalCustomers / totalCustomers) * 1000) / 10 : 0,
      highValueCustomers,
      atRiskCustomers,
      avgSpending,
      avgClv: clv.summary.avgClv,
      totalClv: clv.summary.totalClv,
      highChurnCount: churn.summary.highRiskCount,
      silhouetteScore: segResult.silhouetteScore,
    },
    segmentDistribution: segResult.clusters.map((cl) => ({
      name: cl.segment,
      value: cl.count,
      revenue: cl.totalRevenue,
      avgSpending: cl.avgSpending,
      sharePercent: cl.sharePercent,
      color: cl.color,
    })),
    churnDistribution: churn.distribution,
    spendingBands,
    monthlyTrend,
    categoryBreakdown,
    topCustomers,
    currency: settings.currency,
  };
}

export function buildBehaviorAnalytics() {
  const customers = getAllCustomers();
  const transactions = getAllTransactions();

  // RFM score distribution (sum 3..15)
  const rfmBuckets = [
    { range: '13-15 (Champions)', min: 13, max: 15, count: 0, revenue: 0 },
    { range: '10-12 (Strong)', min: 10, max: 12, count: 0, revenue: 0 },
    { range: '7-9 (Moderate)', min: 7, max: 9, count: 0, revenue: 0 },
    { range: '3-6 (Needs Focus)', min: 3, max: 6, count: 0, revenue: 0 },
  ];
  for (const c of customers) {
    const sum = c.rScore + c.fScore + c.mScore;
    const b = rfmBuckets.find((x) => sum >= x.min && sum <= x.max);
    if (b) {
      b.count += 1;
      b.revenue = Math.round((b.revenue + c.totalSpending) * 100) / 100;
    }
  }

  // Frequency distribution
  const freqBins = [
    { bin: '1-4 orders', min: 1, max: 4, count: 0 },
    { bin: '5-10 orders', min: 5, max: 10, count: 0 },
    { bin: '11-18 orders', min: 11, max: 18, count: 0 },
    { bin: '19-28 orders', min: 19, max: 28, count: 0 },
    { bin: '29+ orders', min: 29, max: 9999, count: 0 },
  ];
  for (const c of customers) {
    const b = freqBins.find((x) => c.purchaseFrequency >= x.min && c.purchaseFrequency <= x.max);
    if (b) b.count += 1;
  }

  // Spending distribution
  const spendBins = [
    { bin: '<$500', min: 0, max: 499.99, count: 0 },
    { bin: '$500-$1.5k', min: 500, max: 1499.99, count: 0 },
    { bin: '$1.5k-$3k', min: 1500, max: 2999.99, count: 0 },
    { bin: '$3k-$6k', min: 3000, max: 5999.99, count: 0 },
    { bin: '$6k+', min: 6000, max: Infinity, count: 0 },
  ];
  for (const c of customers) {
    const b = spendBins.find((x) => c.totalSpending >= x.min && c.totalSpending <= x.max);
    if (b) b.count += 1;
  }

  // Age vs avg spending
  const ageBins = [
    { group: '18-24', min: 18, max: 24, count: 0, spendSum: 0 },
    { group: '25-34', min: 25, max: 34, count: 0, spendSum: 0 },
    { group: '35-44', min: 35, max: 44, count: 0, spendSum: 0 },
    { group: '45-54', min: 45, max: 54, count: 0, spendSum: 0 },
    { group: '55+', min: 55, max: 120, count: 0, spendSum: 0 },
  ];
  for (const c of customers) {
    const b = ageBins.find((x) => c.age >= x.min && c.age <= x.max);
    if (b) {
      b.count += 1;
      b.spendSum += c.totalSpending;
    }
  }

  // Category affinity by channel from transactions
  const channelMap = new Map<string, { channel: string; transactions: number; revenue: number }>();
  for (const t of transactions) {
    const row = channelMap.get(t.channel) || { channel: t.channel, transactions: 0, revenue: 0 };
    row.transactions += 1;
    row.revenue = Math.round((row.revenue + t.amount) * 100) / 100;
    channelMap.set(t.channel, row);
  }

  // Retention curve by recency buckets
  const total = customers.length || 1;
  const retentionWindows = [
    { window: '30 days', days: 30 },
    { window: '60 days', days: 60 },
    { window: '90 days', days: 90 },
    { window: '180 days', days: 180 },
    { window: '365 days', days: 365 },
  ].map((w) => {
    const retained = customers.filter((c) => c.recencyDays <= w.days).length;
    return {
      window: w.window,
      customers: retained,
      retentionRate: Math.round((retained / total) * 1000) / 10,
    };
  });

  // RFM Matrix 5x5 (Recency vs Frequency average monetary & count)
  const rfmGrid: Array<{ r: number; f: number; count: number; avgSpend: number }> = [];
  for (let r = 1; r <= 5; r++) {
    for (let f = 1; f <= 5; f++) {
      const match = customers.filter((c) => c.rScore === r && c.fScore === f);
      const spendSum = match.reduce((s, c) => s + c.totalSpending, 0);
      rfmGrid.push({
        r,
        f,
        count: match.length,
        avgSpend: match.length ? Math.round(spendSum / match.length) : 0,
      });
    }
  }

  // Favorite categories
  const catStats = new Map<string, { category: string; count: number; revenue: number; avgEngagement: number; engSum: number }>();
  for (const c of customers) {
    const row = catStats.get(c.productCategory) || {
      category: c.productCategory,
      count: 0,
      revenue: 0,
      avgEngagement: 0,
      engSum: 0,
    };
    row.count += 1;
    row.revenue = Math.round((row.revenue + c.totalSpending) * 100) / 100;
    row.engSum += c.engagementScore;
    catStats.set(c.productCategory, row);
  }
  const favoriteCategories = [...catStats.values()]
    .map((x) => ({
      category: x.category,
      customers: x.count,
      revenue: x.revenue,
      avgEngagement: Math.round((x.engSum / x.count) * 10) / 10,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const avgEngagement =
    customers.length > 0
      ? Math.round((customers.reduce((s, c) => s + c.engagementScore, 0) / customers.length) * 10) / 10
      : 0;
  const repeatRate =
    customers.length > 0
      ? Math.round((customers.filter((c) => c.purchaseFrequency >= 2).length / customers.length) * 1000) / 10
      : 0;
  const churnRiskCount = customers.filter((c) => c.recencyDays > 90).length;

  const seasonal = buildSeasonalPatterns();

  return {
    summary: {
      avgEngagement,
      repeatPurchaseRate: repeatRate,
      retention90Day: retentionWindows.find((w) => w.window === '90 days')?.retentionRate || 0,
      churnRiskCount,
    },
    rfmBuckets,
    frequencyDistribution: freqBins,
    spendingDistribution: spendBins,
    ageAnalysis: ageBins.map((b) => ({
      group: b.group,
      customers: b.count,
      avgSpending: b.count ? Math.round(b.spendSum / b.count) : 0,
    })),
    channelBreakdown: [...channelMap.values()].sort((a, b) => b.revenue - a.revenue),
    retentionWindows,
    rfmGrid,
    favoriteCategories,
    seasonalPatterns: seasonal.seasonalSummary,
    monthlySeasonality: seasonal.monthlySeasonality,
    recentTransactions: transactions.slice(0, 25),
  };
}

export function buildMarketingIntelligence() {
  const seg = runKMeansSegmentation(getSettings().defaultClusters, false);

  const playbooks: Record<
    SegmentName,
    {
      strategyTitle: string;
      primaryChannel: 'Email' | 'SMS' | 'Push Notification' | 'Omnichannel';
      recommendedOffer: string;
      objective: string;
      priority: 'Critical' | 'High' | 'Medium';
      estimatedOpenRate: number;
      estimatedConversionRate: number;
      actions: string[];
      sampleMessage: string;
    }
  > = {
    'High-Value Customers': {
      strategyTitle: 'VIP Concierge & Premium Early Access',
      primaryChannel: 'Omnichannel',
      recommendedOffer: 'Exclusive early product drops, complimentary express shipping & private events',
      objective: 'Maximize lifetime value and advocacy without eroding margin via heavy discounts',
      priority: 'High',
      estimatedOpenRate: 62,
      estimatedConversionRate: 18.5,
      actions: [
        'Launch invite-only seasonal previews 48 hours ahead of public release',
        'Assign priority customer support and free white-glove returns',
        'Offer tiered experiential perks instead of percentage-off coupons',
      ],
      sampleMessage:
        'As one of our top members, enjoy 48-hour early access to our newest arrivals with complimentary express shipping.',
    },
    'Loyal Customers': {
      strategyTitle: 'Tiered Loyalty Rewards & Referral Loops',
      primaryChannel: 'Email',
      recommendedOffer: 'Double points weekend, member-only bundles & give-$20/get-$20 referrals',
      objective: 'Elevate repeat cadence and convert dependable buyers into High-Value champions',
      priority: 'High',
      estimatedOpenRate: 51,
      estimatedConversionRate: 14.0,
      actions: [
        'Trigger milestone reward badges after every 5th order',
        'Cross-sell complementary items from adjacent top categories',
        'Introduce referral incentives tailored to their favorite product line',
      ],
      sampleMessage:
        'You are closer than ever to our next reward tier — unlock double points on all purchases through Sunday.',
    },
    'New Customers': {
      strategyTitle: 'Guided Onboarding & Second-Order Incentive',
      primaryChannel: 'Email',
      recommendedOffer: '15% welcome discount on 2nd purchase + curated starter recommendations',
      objective: 'Drive the crucial transition from first-time buyer to repeat customer within 30 days',
      priority: 'Medium',
      estimatedOpenRate: 46,
      estimatedConversionRate: 11.2,
      actions: [
        'Send a 3-step welcome email sequence with product care & styling tips',
        'Offer a time-bound second-purchase incentive 14 days post-delivery',
        'Collect product feedback to improve category personalization',
      ],
      sampleMessage:
        'Welcome! Here is 15% off your next order plus hand-picked essentials matched to your recent purchase.',
    },
    'Budget Customers': {
      strategyTitle: 'Value Bundles & Smart Savings Promotions',
      primaryChannel: 'Push Notification',
      recommendedOffer: 'Multi-buy value packs, flash markdowns & free-shipping thresholds',
      objective: 'Increase average order value (AOV) while protecting price sensitivity',
      priority: 'Medium',
      estimatedOpenRate: 35,
      estimatedConversionRate: 9.0,
      actions: [
        'Promote bundle savings (Buy 2, Save 20%) in high-turnover categories',
        'Set free shipping thresholds slightly above current segment average basket',
        'Highlight seasonal clearance and loyalty cash-back options',
      ],
      sampleMessage:
        'Stock up and save 20% on our curated everyday value bundles — free shipping on qualifying baskets.',
    },
    'At-Risk Customers': {
      strategyTitle: 'Urgent Re-Engagement & Churn Prevention',
      primaryChannel: 'SMS',
      recommendedOffer: 'Targeted $25 comeback credit or personalized restock reminder',
      objective: 'Interrupt churn trajectory before recency exceeds 150+ days',
      priority: 'Critical',
      estimatedOpenRate: 41,
      estimatedConversionRate: 10.4,
      actions: [
        'Deploy personalized "We noticed you paused" outreach highlighting prior favorites',
        'Pair a clear comeback voucher with a short 7-day urgency window',
        'Include a 1-click preference poll to diagnose delivery or pricing friction',
      ],
      sampleMessage:
        'We saved $25 toward your next order on your favorite products — redeem before this week ends.',
    },
    'Inactive Customers': {
      strategyTitle: 'Low-Cost Win-Back & Audience Hygiene',
      primaryChannel: 'Email',
      recommendedOffer: 'High-impact 25% win-back offer or seasonal catalog refresh',
      objective: 'Recover dormant revenue efficiently while pruning permanently unreachable contacts',
      priority: 'Critical',
      estimatedOpenRate: 24,
      estimatedConversionRate: 4.8,
      actions: [
        'Run a concise 2-email win-back test featuring top-rated new arrivals',
        'Use SMS only for high historical spenders within the inactive group',
        'Suppress non-responders after 30 days to protect sender reputation',
      ],
      sampleMessage:
        'A lot has improved since your last visit. Come back and take 25% off your next purchase — no minimum required.',
    },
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
      ...playbook,
    };
  });
}

// Run initial persisted clustering if customers exist without computed scores
export function ensureInitialSegmentation(): void {
  const row = db.prepare('SELECT COUNT(*) as cnt FROM ml_runs').get() as { cnt: number };
  if (row.cnt === 0) {
    runKMeansSegmentation(getSettings().defaultClusters, true);
  }
}

export function getLatestCustomerLookup(): Map<string, CustomerRecord> {
  const map = new Map<string, CustomerRecord>();
  for (const c of getAllCustomers()) {
    map.set(c.customerId, c);
  }
  return map;
}

ensureInitialSegmentation();
