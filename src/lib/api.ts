import type { AppSettings } from '../types';

let authToken: string | null = (() => {
  try {
    return localStorage.getItem('riq_auth_token');
  } catch {
    return null;
  }
})();
let shopAuthToken: string | null = (() => {
  try {
    return localStorage.getItem('riq_shop_auth_token');
  } catch {
    return null;
  }
})();
let onUnauthorized: (() => void) | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
  try {
    if (token) localStorage.setItem('riq_auth_token', token);
    else localStorage.removeItem('riq_auth_token');
  } catch {
    // ignore storage errors
  }
}

export function getAuthToken(): string | null {
  return authToken;
}

export function setShopAuthToken(token: string | null) {
  shopAuthToken = token;
  try {
    if (token) localStorage.setItem('riq_shop_auth_token', token);
    else localStorage.removeItem('riq_shop_auth_token');
  } catch {
    // ignore storage errors
  }
}

export function getShopAuthToken(): string | null {
  return shopAuthToken;
}

export function setUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorized = fn;
}

export async function apiRequest<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body && typeof options.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }

  const res = await fetch(url, { ...options, headers });

  if (res.status === 401 && !url.includes('/api/auth/login') && !url.includes('/api/auth/register')) {
    if (onUnauthorized) onUnauthorized();
  }

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const msg =
      typeof data === 'object' && data && 'error' in data
        ? String((data as { error: string }).error)
        : `Request failed with status ${res.status}`;
    throw new Error(msg);
  }
  return data as T;
}

export async function shopRequest<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body && typeof options.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }
  if (shopAuthToken) {
    headers.set('Authorization', `Bearer ${shopAuthToken}`);
  }

  const res = await fetch(url, { ...options, headers });
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const msg =
      typeof data === 'object' && data && 'error' in data
        ? String((data as { error: string }).error)
        : `Request failed with status ${res.status}`;
    throw new Error(msg);
  }
  return data as T;
}

const CURRENCY_CONFIG: Record<AppSettings['currency'], { locale: string; code: string; rate: number }> = {
  USD: { locale: 'en-US', code: 'USD', rate: 1 },
  INR: { locale: 'en-IN', code: 'INR', rate: 84 },
  EUR: { locale: 'de-DE', code: 'EUR', rate: 0.92 },
  GBP: { locale: 'en-GB', code: 'GBP', rate: 0.79 },
};

export function formatCurrency(
  amount: number,
  currency: AppSettings['currency'] = 'USD',
  compact = false
): string {
  const cfg = CURRENCY_CONFIG[currency] || CURRENCY_CONFIG.USD;
  const converted = amount * cfg.rate;
  return new Intl.NumberFormat(cfg.locale, {
    style: 'currency',
    currency: cfg.code,
    notation: compact ? 'compact' : 'standard',
    maximumFractionDigits: compact ? 1 : converted >= 1000 ? 0 : 2,
  }).format(converted);
}

export function formatINR(amountInr: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amountInr));
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(value);
}

export function formatDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
