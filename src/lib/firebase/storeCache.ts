import {
  Category,
  CustomerReview,
  FaqItem,
  Offer,
  Perfume,
  ShippingRate,
  StoreSettings,
} from '../../types/store';

export interface StoreCachePayload {
  perfumes?: Perfume[];
  discountedPerfumes?: Perfume[];
  hasMoreDiscounts?: boolean;
  lastDiscountId?: string | null;
  regularPerfumes?: Perfume[];
  hasMoreRegularPerfumes?: boolean;
  lastRegularPerfumeId?: string | null;
  heroPerfumes?: Perfume[];
  categories?: Category[];
  offers?: Offer[];
  shippingRates?: ShippingRate[];
  reviews?: CustomerReview[];
  hasMoreReviews?: boolean;
  lastReviewId?: string | null;
  faqs?: FaqItem[];
  settings?: StoreSettings | null;
  cachedAt: number;
}

const CACHE_KEY = 'elghazal_store_cache_v4';
const CACHE_TTL_MS = 1000 * 60 * 60; // 60 minutes — keeps Firebase Spark free tier usage minimal

let memoryCache: StoreCachePayload | null = null;

function isExpired(cachedAt: number): boolean {
  return Date.now() - cachedAt > CACHE_TTL_MS;
}

export function readStoreCache(): StoreCachePayload | null {
  if (memoryCache) {
    if (!isExpired(memoryCache.cachedAt)) {
      return memoryCache;
    }
    memoryCache = null;
  }

  if (typeof window === 'undefined') return null;

  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoreCachePayload;
    if (!parsed || typeof parsed.cachedAt !== 'number' || isExpired(parsed.cachedAt)) {
      window.localStorage.removeItem(CACHE_KEY);
      return null;
    }
    memoryCache = parsed;
    return parsed;
  } catch {
    return null;
  }
}

export function writeStoreCache(partial: Omit<StoreCachePayload, 'cachedAt'>): void {
  const existing = readStoreCache();
  const next: StoreCachePayload = {
    ...(existing || {}),
    ...partial,
    cachedAt: Date.now(),
  };
  memoryCache = next;

  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or private-mode restrictions safely
  }
}

export function clearStoreCache(): void {
  memoryCache = null;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(CACHE_KEY);
  } catch {
    // Ignore storage access errors safely
  }
}
