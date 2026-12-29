export type SegmentName =
  | 'High-Value Customers'
  | 'Loyal Customers'
  | 'New Customers'
  | 'Budget Customers'
  | 'At-Risk Customers'
  | 'Inactive Customers';

export const SEGMENT_ORDER: SegmentName[] = [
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

export interface CustomerRecord {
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

export interface ProductRecord {
  id: number;
  sku: string;
  name: string;
  category: string;
  brand?: string;
  price: number; // USD base for existing ML analytics compatibility
  mrpInr?: number;
  discountPercent?: number;
  priceInr?: number;
  marginPercent: number;
  rating: number;
  reviewCount?: number;
  stock: number;
  description: string;
  imageUrl?: string;
  gallery?: string[];
  specs?: Record<string, string>;
  viewsCount?: number;
  soldCount?: number;
  isFeatured?: boolean;
  isTrending?: boolean;
  isBestseller?: boolean;
  isNewArrival?: boolean;
  createdAt?: string;
}

export interface NotificationRecord {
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

export interface SavedMessageRecord {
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

export interface TransactionRecord {
  id: number;
  customerId: string;
  customerName: string;
  amount: number;
  productCategory: string;
  channel: string;
  transactionDate: string;
}

export interface CampaignRecord {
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

export interface SafeUser {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'analyst' | 'customer';
  authProvider: 'local' | 'google';
  avatarUrl: string;
  phone?: string;
  linkedCustomerId?: string;
  createdAt: string;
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

export interface SegmentationResult {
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
