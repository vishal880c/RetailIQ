export type PageKey =
  | 'dashboard'
  | 'customers'
  | 'upload'
  | 'segmentation'
  | 'behavior'
  | 'churn'
  | 'recommendations'
  | 'forecast'
  | 'clv'
  | 'loyalty'
  | 'intelligence'
  | 'chatbot'
  | 'campaigns'
  | 'simulator'
  | 'compare'
  | 'reports'
  | 'notifications'
  | 'settings'
  | 'admin'
  | 'products'
  | 'orders';

export type SegmentName =
  | 'High-Value Customers'
  | 'Loyal Customers'
  | 'New Customers'
  | 'Budget Customers'
  | 'At-Risk Customers'
  | 'Inactive Customers';

export const SEGMENT_LIST: SegmentName[] = [
  'High-Value Customers',
  'Loyal Customers',
  'New Customers',
  'Budget Customers',
  'At-Risk Customers',
  'Inactive Customers',
];

export const SEGMENT_COLORS: Record<SegmentName, string> = {
  'High-Value Customers': '#6D28D9',
  'Loyal Customers': '#14B8A6',
  'New Customers': '#2563EB',
  'Budget Customers': '#0EA5E9',
  'At-Risk Customers': '#D97706',
  'Inactive Customers': '#64748B',
};

export interface User {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'analyst' | 'customer';
  authProvider?: 'local' | 'google';
  avatarUrl?: string;
  phone?: string;
  linkedCustomerId?: string;
  createdAt: string;
}

export interface AdminOverview {
  users: {
    total: number;
    admins: number;
    analysts: number;
    googleUsers: number;
    activeSessions: number;
  };
  database: {
    customers: number;
    transactions: number;
    campaigns: number;
    mlRuns: number;
  };
  latestMlRun: {
    k: number;
    silhouette_score: number;
    inertia_wcss: number;
    iterations: number;
    run_at: string;
  } | null;
}

export interface Customer {
  id: number;
  customerId: string;
  name: string;
  email: string;
  age: number;
  gender: string;
  city: string;
  purchaseFrequency: number;
  totalSpending: number;
  lastPurchaseDate: string;
  firstPurchaseDate: string;
  productCategory: string;
  segment: SegmentName;
  clusterIndex: number;
  recencyDays: number;
  rScore: number;
  fScore: number;
  mScore: number;
  rfmScore: string;
  engagementScore: number;
  createdAt: string;
}

export interface Product {
  id: number;
  sku: string;
  name: string;
  category: string;
  price: number;
  marginPercent: number;
  rating: number;
  stock: number;
  description: string;
}

export interface AppNotification {
  id: number;
  type:
    | 'customer_added'
    | 'dataset_uploaded'
    | 'dataset_failed'
    | 'high_value'
    | 'high_churn'
    | 'campaign_completed'
    | 'segmentation_completed';
  title: string;
  message: string;
  severity: 'info' | 'success' | 'warning' | 'alert';
  isRead: boolean;
  createdAt: string;
}

export interface SavedMessage {
  id: number;
  title: string;
  channel: 'Email' | 'SMS' | 'WhatsApp' | 'Festival Offer' | 'Birthday Offer' | 'Retention';
  targetSegment: SegmentName;
  discountPercent: number;
  subject: string;
  body: string;
  source: 'ai' | 'template';
  createdAt: string;
}

export interface Campaign {
  id: number;
  name: string;
  targetSegment: SegmentName;
  channel: 'Email' | 'SMS' | 'Push Notification' | 'Omnichannel';
  status: 'Draft' | 'Active' | 'Completed' | 'Scheduled';
  budget: number;
  discountPercent: number;
  audienceSize: number;
  estimatedOpenRate: number;
  estimatedConversionRate: number;
  estimatedRevenue: number;
  message: string;
  createdAt: string;
  launchDate: string;
  endDate: string;
}

export interface AppSettings {
  platformName: string;
  organization: string;
  currency: 'USD' | 'INR' | 'EUR' | 'GBP';
  activeThresholdDays: number;
  defaultClusters: number;
  notifyNewCustomer: boolean;
  notifyHighChurn: boolean;
  notifyHighValue: boolean;
  notifyDataset: boolean;
}

export interface DashboardData {
  kpis: {
    totalCustomers: number;
    totalSales: number;
    totalRevenue: number;
    activeCustomers: number;
    activeRate: number;
    loyalCustomers: number;
    loyalRate: number;
    highValueCustomers: number;
    atRiskCustomers: number;
    avgSpending: number;
    avgClv: number;
    totalClv: number;
    highChurnCount: number;
    silhouetteScore: number;
  };
  segmentDistribution: Array<{
    name: SegmentName;
    value: number;
    revenue: number;
    avgSpending: number;
    sharePercent: number;
    color: string;
  }>;
  churnDistribution: Array<{ name: string; value: number; revenue: number; color: string }>;
  spendingBands: Array<{ band: string; count: number }>;
  monthlyTrend: Array<{ month: string; revenue: number; orders: number }>;
  categoryBreakdown: Array<{
    category: string;
    revenue: number;
    orders: number;
    customers: number;
  }>;
  topCustomers: Array<{
    customerId: string;
    name: string;
    productCategory: string;
    purchaseFrequency: number;
    totalSpending: number;
    segment: SegmentName;
    rfmScore: string;
  }>;
  campaignSummary: {
    totalCampaigns: number;
    activeCount: number;
    totalBudget: number;
    estimatedRevenue: number;
    avgOpenRate: number;
    avgConversionRate: number;
    recentCampaigns: Campaign[];
  };
  mlMeta: {
    k: number;
    silhouette_score: number;
    inertia_wcss: number;
    iterations: number;
    reference_date: string;
    run_at: string;
  } | null;
  currency: AppSettings['currency'];
}

export interface ClusterSummary {
  clusterIndex: number;
  segment: SegmentName;
  color: string;
  count: number;
  sharePercent: number;
  avgRecencyDays: number;
  avgFrequency: number;
  avgSpending: number;
  totalRevenue: number;
  topCategory: string;
  avgAge: number;
  avgEngagement: number;
  centroidScaled: { recency: number; frequency: number; monetary: number };
  description: string;
}

export interface SegmentationData {
  k: number;
  silhouetteScore: number;
  inertiaWcss: number;
  iterations: number;
  runAt: string;
  referenceDate: string;
  clusters: ClusterSummary[];
  elbowCurve: Array<{ k: number; wcss: number }>;
  scatterPoints: Array<{
    customerId: string;
    name: string;
    segment: SegmentName;
    color: string;
    recencyDays: number;
    purchaseFrequency: number;
    totalSpending: number;
    clusterIndex: number;
    productCategory: string;
    rfmScore: string;
  }>;
}

export interface BehaviorData {
  summary: {
    avgEngagement: number;
    repeatPurchaseRate: number;
    retention90Day: number;
    churnRiskCount: number;
  };
  rfmBuckets: Array<{ range: string; count: number; revenue: number }>;
  frequencyDistribution: Array<{ bin: string; count: number }>;
  spendingDistribution: Array<{ bin: string; count: number }>;
  ageAnalysis: Array<{ group: string; customers: number; avgSpending: number }>;
  channelBreakdown: Array<{ channel: string; transactions: number; revenue: number }>;
  retentionWindows: Array<{ window: string; customers: number; retentionRate: number }>;
  rfmGrid: Array<{ r: number; f: number; count: number; avgSpend: number }>;
  favoriteCategories: Array<{
    category: string;
    customers: number;
    revenue: number;
    avgEngagement: number;
  }>;
  seasonalPatterns?: Array<{ season: string; revenue: number; orders: number }>;
  monthlySeasonality?: Array<{ month: string; revenue: number; orders: number }>;
  recentTransactions: Array<{
    id: number;
    customerId: string;
    customerName: string;
    amount: number;
    productCategory: string;
    channel: string;
    transactionDate: string;
  }>;
}

export interface IntelligenceItem {
  segment: SegmentName;
  color: string;
  customerCount: number;
  sharePercent: number;
  totalRevenue: number;
  avgSpending: number;
  avgRecencyDays: number;
  avgFrequency: number;
  topCategory: string;
  avgEngagement: number;
  projectedRevenue: number;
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

export interface ChurnData {
  modelType: string;
  isRuleBasedLabelEstimate: boolean;
  disclaimer: string;
  currency: AppSettings['currency'];
  metrics: {
    accuracy: number;
    precision: number;
    recall: number;
    f1Score: number;
    trainingSamples: number;
    testSamples: number;
    coefficients: {
      recency: number;
      frequency: number;
      monetary: number;
      tenure: number;
      bias: number;
    };
  };
  summary: {
    totalCustomers: number;
    highRiskCount: number;
    mediumRiskCount: number;
    lowRiskCount: number;
    avgChurnProbability: number;
    revenueAtRisk: number;
  };
  distribution: Array<{ name: string; value: number; revenue: number; color: string }>;
  customers: Array<{
    customerId: string;
    name: string;
    email: string;
    segment: SegmentName;
    productCategory: string;
    recencyDays: number;
    purchaseFrequency: number;
    totalSpending: number;
    tenureDays: number;
    churnProbability: number;
    riskLevel: 'Low Risk' | 'Medium Risk' | 'High Risk';
    factors: string[];
    recommendedStrategy: string;
  }>;
}

export interface RecommendationsData {
  currency: AppSettings['currency'];
  customer: {
    customerId: string;
    name: string;
    segment: SegmentName;
    productCategory: string;
    purchaseFrequency: number;
    totalSpending: number;
    avgOrderValue: number;
  } | null;
  recommendations: Array<Product & { score: number; reason: string; matchType: string }>;
  catalog: Product[];
}

export interface ForecastData {
  modelName: string;
  currency: AppSettings['currency'];
  summary: {
    nextWeekForecast: number;
    nextMonthForecast: number;
    sixMonthForecastTotal: number;
    historicalMonthlyAvg: number;
  };
  metrics: { mae: number; rmse: number; mape: number; r2: number };
  monthlySeries: Array<{
    period: string;
    actualRevenue: number | null;
    predictedRevenue: number;
    orders: number | null;
    type: 'actual' | 'forecast';
  }>;
  weeklySeries: Array<{
    period: string;
    actualRevenue: number | null;
    predictedRevenue: number;
    type: 'actual' | 'forecast';
  }>;
}

export interface ClvData {
  currency: AppSettings['currency'];
  methodology: {
    formula: string;
    assumptions: string[];
  };
  summary: {
    totalClv: number;
    avgClv: number;
    topCustomerClv: number;
    topCustomerName: string;
    totalCustomers: number;
  };
  segmentClv: Array<{
    segment: SegmentName;
    customers: number;
    totalClv: number;
    avgClv: number;
    avgHistoricalSpend: number;
  }>;
  customers: Array<{
    rank: number;
    customerId: string;
    name: string;
    segment: SegmentName;
    productCategory: string;
    totalSpending: number;
    purchaseFrequency: number;
    avgOrderValue: number;
    annualFrequency: number;
    retentionProb: number;
    expectedLifespanYears: number;
    estimatedClv: number;
    loyaltyScore: number;
    churnRisk: string;
  }>;
}

export interface LoyaltyData {
  currency: AppSettings['currency'];
  avgScore: number;
  tiers: Array<{ tier: string; count: number }>;
  entries: Array<{
    customerId: string;
    name: string;
    email: string;
    segment: SegmentName;
    productCategory: string;
    loyaltyScore: number;
    tier: 'Platinum' | 'Gold' | 'Silver' | 'Bronze';
    tenureDays: number;
    purchaseFrequency: number;
    recencyDays: number;
    totalSpending: number;
    breakdown: {
      frequency: number;
      recency: number;
      spending: number;
      tenure: number;
    };
  }>;
}

export interface SimulatorResult {
  isEstimate: boolean;
  currency: AppSettings['currency'];
  targetSegment: SegmentName;
  audienceSize: number;
  avgOrderValue: number;
  expectedConverters: number;
  grossRevenue: number;
  discountCost: number;
  estimatedRevenue: number;
  estimatedCampaignCost: number;
  estimatedProfit: number;
  netProfitAfterMargin: number;
  estimatedRoi: number;
  sensitivity: Array<{
    conversionRate: string;
    revenue: number;
    cost: number;
    profit: number;
  }>;
}

export interface ComparisonResult {
  currency: AppSettings['currency'];
  customerA: {
    customerId: string;
    name: string;
    email: string;
    city: string;
    age: number;
    segment: SegmentName;
    productCategory: string;
    totalSpending: number;
    purchaseFrequency: number;
    avgOrderValue: number;
    lastPurchaseDate: string;
    firstPurchaseDate: string;
    recencyDays: number;
    rfmScore: string;
    loyaltyScore: number;
    loyaltyTier: string;
    churnProbability: number;
    churnRisk: string;
    estimatedClv: number;
  } | null;
  customerB: ComparisonResult['customerA'];
}

export interface ReportPayload {
  type:
    | 'customers'
    | 'segmentation'
    | 'sales'
    | 'behavior'
    | 'churn'
    | 'clv'
    | 'marketing'
    | 'forecast';
  title: string;
  generatedAt: string;
  currency: AppSettings['currency'];
  meta: Record<string, number | string>;
  columns: string[];
  rows: Array<Array<string | number>>;
}

// ============================================================
// E-COMMERCE STOREFRONT TYPES
// ============================================================

export interface StoreCategory {
  id: number;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  productCount: number;
}

export interface StoreProduct extends Product {
  brand?: string;
  mrpInr: number;
  discountPercent: number;
  priceInr: number;
  reviewCount: number;
  imageUrl: string;
  gallery: string[];
  specs: Record<string, string>;
  viewsCount: number;
  soldCount: number;
  isFeatured: boolean;
  isTrending: boolean;
  isBestseller: boolean;
  isNewArrival: boolean;
  createdAt: string;
  matchReason?: string;
}

export interface ProductReview {
  id: number;
  productId: number;
  reviewerName: string;
  rating: number;
  title: string;
  comment: string;
  isDemo: boolean;
  createdAt: string;
}

export interface CustomerAddress {
  id: number;
  label: string;
  recipientName: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  isDefault: boolean;
}

export interface Coupon {
  code: string;
  discountPercent: number;
  minOrderInr: number;
  maxDiscountInr: number;
  description: string;
}

export interface CartItem {
  productId: number;
  quantity: number;
  product: StoreProduct;
  unitPriceInr: number;
  lineTotalInr: number;
}

export interface CartSummary {
  items: CartItem[];
  itemCount: number;
  subtotalInr: number;
  discountInr: number;
  deliveryInr: number;
  totalInr: number;
  freeDeliveryThreshold: number;
  appliedCoupon: { code: string; discountPercent: number; description: string } | null;
  couponMessage: string;
}

export interface OrderItem {
  id: number;
  productId: number;
  productName: string;
  sku: string;
  imageUrl: string;
  quantity: number;
  unitPriceInr: number;
  lineTotalInr: number;
}

export type OrderStatus = 'Pending' | 'Confirmed' | 'Shipped' | 'Delivered' | 'Cancelled';

export interface StoreOrder {
  id: number;
  orderCode: string;
  userId: number | null;
  customerId: string;
  subtotalInr: number;
  discountInr: number;
  couponCode: string;
  deliveryInr: number;
  totalInr: number;
  paymentMethod: string;
  paymentStatus: string;
  status: OrderStatus;
  shippingName: string;
  shippingPhone: string;
  shippingAddress: string;
  shippingCity: string;
  shippingState: string;
  shippingPostal: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
}

export interface EcommerceAnalytics {
  totalProducts: number;
  totalCategories: number;
  lowStockCount: number;
  outOfStockCount: number;
  totalOrders: number;
  orderRevenueInr: number;
  averageOrderValueInr: number;
  conversionRate: number;
  cartAbandonmentRate: number;
  repeatCustomerRate: number;
  mostViewed: Array<{ id: number; name: string; category: string; viewsCount: number; priceInr: number }>;
  bestSelling: Array<{ id: number; name: string; category: string; soldCount: number; revenueInr: number }>;
  popularCategories: Array<{ category: string; products: number; sold: number; revenueInr: number }>;
}
