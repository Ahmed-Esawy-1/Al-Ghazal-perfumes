import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  DocumentData,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  QueryDocumentSnapshot,
  serverTimestamp,
  setDoc,
  startAfter,
  Unsubscribe,
  updateDoc,
  where,
  WriteBatch,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_STORE_SETTINGS } from '../../data/defaultCatalog';
import {
  Category,
  CustomerReview,
  FaqItem,
  Offer,
  Perfume,
  PerfumeVariant,
  ShippingRate,
  StoreSettings,
  UserAccount,
  UserRole,
} from '../../types/store';
import { purgeEdgeStorefrontCache } from '../media/cloudflareMedia';
import { hasBeforeAfterDiscount } from '../store/perfumeHelpers';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { clearStoreCache } from './storeCache';

export const BOOTSTRAPPED_OWNER_EMAIL = 'aesawy995@gmail.com';
export const PERFUMES_PAGE_SIZE = 5;
export const REVIEWS_PAGE_SIZE = 5;

function invalidateAllStoreCaches(): void {
  clearStoreCache();
  const currentUser = auth.currentUser;
  if (currentUser) {
    currentUser
      .getIdToken()
      .then((token) => purgeEdgeStorefrontCache(token))
      .catch(() => undefined);
  }
}

function sanitizeId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned || `item-${Date.now()}`;
}

export function isStoreOwnerUser(user: User | null): boolean {
  if (!user || !user.email) return false;
  return (
    user.email.toLowerCase() === BOOTSTRAPPED_OWNER_EMAIL.toLowerCase() &&
    user.emailVerified === true
  );
}

const pendingProfileSyncs = new Map<string, Promise<void>>();

export async function syncUserProfile(
  uid: string,
  email: string,
  displayName: string
): Promise<void> {
  const safeId = sanitizeId(uid);
  const existingPromise = pendingProfileSyncs.get(safeId);
  if (existingPromise) {
    await existingPromise;
  }

  const runSync = async () => {
    const path = `users/${safeId}`;
    const userRef = doc(db, 'users', safeId);
    const cleanName = (displayName || email.split('@')[0] || 'عميل El Ghazal')
      .trim()
      .slice(0, 100);
    const cleanEmail = email.trim().slice(0, 120);

    try {
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        await setDoc(userRef, {
          email: cleanEmail,
          displayName: cleanName,
          role: 'user',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else if (snap.data()?.displayName !== cleanName && cleanName.length > 0) {
        await updateDoc(userRef, {
          displayName: cleanName,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const promise = runSync().finally(() => {
    if (pendingProfileSyncs.get(safeId) === promise) {
      pendingProfileSyncs.delete(safeId);
    }
  });

  pendingProfileSyncs.set(safeId, promise);
  await promise;
}

export async function resolveUserRole(user: User | null): Promise<UserRole> {
  if (!user) return 'guest';
  if (isStoreOwnerUser(user)) return 'owner';

  const safeId = sanitizeId(user.uid);
  const path = `admins/${safeId}`;
  try {
    const adminSnap = await getDoc(doc(db, 'admins', safeId));
    if (adminSnap.exists() && adminSnap.data()?.role === 'admin') {
      return 'admin';
    }
    return 'user';
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.GET, path);
    } catch {
      return 'user';
    }
    return 'user';
  }
}

function parseVariants(raw: unknown): PerfumeVariant[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const cleaned = raw
    .slice(0, 8)
    .map((item): PerfumeVariant | null => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Record<string, unknown>;
      const label = String(obj.label || '').trim().slice(0, 40);
      const price = Number(obj.price || 0);
      if (!label || !Number.isFinite(price) || price <= 0) return null;
      const orig =
        obj.originalPrice != null && Number(obj.originalPrice) > 0
          ? Math.min(1000000, Number(obj.originalPrice))
          : null;
      return {
        label,
        price: Math.min(1000000, price),
        originalPrice: orig,
        inStock: obj.inStock !== false,
      };
    })
    .filter((v): v is PerfumeVariant => v !== null);
  return cleaned.length > 0 ? cleaned : undefined;
}

function serializeVariants(variants?: PerfumeVariant[]): PerfumeVariant[] | undefined {
  if (!variants || variants.length === 0) return undefined;
  const cleaned = variants
    .slice(0, 8)
    .map((v) => ({
      label: v.label.trim().slice(0, 40),
      price: Math.max(1, Math.min(1000000, Number(v.price))),
      originalPrice:
        v.originalPrice && Number(v.originalPrice) > 0
          ? Math.min(1000000, Number(v.originalPrice))
          : null,
      inStock: v.inStock !== false,
    }))
    .filter((v) => v.label.length >= 1);
  return cleaned.length > 0 ? cleaned : undefined;
}

function mapPerfumeDoc(id: string, data: DocumentData): Perfume {
  const variants = parseVariants(data.variants);
  const basePerfume: Perfume = {
    id,
    name: String(data.name || ''),
    category: String(data.category || 'شرقي'),
    size: String(data.size || '100 مل'),
    concentration: String(data.concentration || 'أو دو بارفان'),
    price: Number(data.price || 0),
    originalPrice: data.originalPrice != null ? Number(data.originalPrice) : null,
    variants,
    description: String(data.description || ''),
    notes: String(data.notes || ''),
    imageUrl: String(data.imageUrl || ''),
    isFeatured: Boolean(data.isFeatured),
    isOffer: Boolean(data.isOffer),
    inStock: data.inStock !== false,
    sortOrder: Number(data.sortOrder || 0),
  };
  basePerfume.hasDiscount =
    typeof data.hasDiscount === 'boolean'
      ? data.hasDiscount
      : hasBeforeAfterDiscount(basePerfume);
  return basePerfume;
}

function mapCategoryDoc(id: string, data: DocumentData): Category {
  return {
    id,
    name: String(data.name || ''),
    sortOrder: Number(data.sortOrder || 0),
  };
}

function mapOfferDoc(id: string, data: DocumentData): Offer {
  return {
    id,
    title: String(data.title || ''),
    subtitle: String(data.subtitle || ''),
    discountLabel: String(data.discountLabel || ''),
    description: String(data.description || ''),
    whatsappMessage: String(data.whatsappMessage || ''),
    imageUrl: String(data.imageUrl || ''),
    isActive: data.isActive !== false,
  };
}

function mapShippingRateDoc(id: string, data: DocumentData): ShippingRate {
  return {
    id,
    governorate: String(data.governorate || ''),
    price: Number(data.price ?? 0),
    estimatedDays: String(data.estimatedDays || 'خلال 48 ساعة'),
    isActive: data.isActive !== false,
    sortOrder: Number(data.sortOrder || 0),
  };
}

function mapReviewDoc(id: string, data: DocumentData): CustomerReview {
  return {
    id,
    authorName: String(data.authorName || ''),
    city: String(data.city || ''),
    perfumeName: data.perfumeName ? String(data.perfumeName) : '',
    rating: Math.max(1, Math.min(5, Number(data.rating || 5))),
    comment: String(data.comment || ''),
    isApproved: Boolean(data.isApproved),
    userId: String(data.userId || ''),
  };
}

function mapFaqDoc(id: string, data: DocumentData): FaqItem {
  return {
    id,
    question: String(data.question || ''),
    answer: String(data.answer || ''),
    sortOrder: Number(data.sortOrder || 0),
    isActive: data.isActive !== false,
  };
}

function mapSettingsDoc(data: DocumentData): StoreSettings {
  const rawHeroIds = Array.isArray(data.heroPerfumeIds)
    ? data.heroPerfumeIds
        .map((id) => sanitizeId(String(id)))
        .filter(Boolean)
        .slice(0, 12)
    : DEFAULT_STORE_SETTINGS.heroPerfumeIds;

  const rawWhatsapp = String(data.whatsappNumber || '').trim();
  const rawPhone = String(data.phoneDisplay || '').trim();
  const rawEmail = String(data.email || '').trim();

  return {
    brandName: String(data.brandName || DEFAULT_STORE_SETTINGS.brandName),
    logoUrl: data.logoUrl ? String(data.logoUrl) : '',
    heroTitle: String(data.heroTitle || DEFAULT_STORE_SETTINGS.heroTitle),
    heroSubtitle: String(data.heroSubtitle || DEFAULT_STORE_SETTINGS.heroSubtitle),
    heroImageUrl: String(data.heroImageUrl || DEFAULT_STORE_SETTINGS.heroImageUrl),
    heroPerfumeIds: rawHeroIds,
    whatsappNumber:
      !rawWhatsapp || rawWhatsapp === '201000000000'
        ? DEFAULT_STORE_SETTINGS.whatsappNumber
        : rawWhatsapp,
    phoneDisplay:
      !rawPhone || rawPhone === '0100 000 0000'
        ? DEFAULT_STORE_SETTINGS.phoneDisplay
        : rawPhone,
    email:
      !rawEmail ||
      rawEmail === 'contact@elghazal-perfumes.com' ||
      rawEmail === 'aesawey995@gmail.com'
        ? DEFAULT_STORE_SETTINGS.email
        : rawEmail,
    address: String(data.address || DEFAULT_STORE_SETTINGS.address),
    workingHours: String(data.workingHours || DEFAULT_STORE_SETTINGS.workingHours),
    instagramUrl: data.instagramUrl ? String(data.instagramUrl) : '',
    facebookUrl: data.facebookUrl ? String(data.facebookUrl) : '',
    seoTitle: String(data.seoTitle || DEFAULT_STORE_SETTINGS.seoTitle),
    seoDescription: String(data.seoDescription || DEFAULT_STORE_SETTINGS.seoDescription),
    seoKeywords: data.seoKeywords ? String(data.seoKeywords) : '',
    googleVerificationCode: data.googleVerificationCode ? String(data.googleVerificationCode) : '',
  };
}

const perfumeCursorCache = new Map<string, QueryDocumentSnapshot<DocumentData>>();
const reviewCursorCache = new Map<string, QueryDocumentSnapshot<DocumentData>>();
let perfumesCompositeIndexAvailable = true;
let perfumesCategoryIndexAvailable = true;
let reviewsCompositeIndexAvailable = true;

export interface PerfumesPageOptions {
  hasDiscount: boolean;
  category?: string;
  afterId?: string | null;
  pageSize?: number;
}

export interface PerfumesPageResult {
  perfumes: Perfume[];
  lastId: string | null;
  hasMore: boolean;
}

/**
 * Fetches perfumes 5-by-5 (or custom pageSize) with automatic fallback when
 * composite indexes are not yet provisioned on Firestore.
 */
export async function fetchPerfumesPage({
  hasDiscount,
  category,
  afterId = null,
  pageSize = PERFUMES_PAGE_SIZE,
}: PerfumesPageOptions): Promise<PerfumesPageResult> {
  const cleanCategory = category && category !== 'الكل' ? category.trim() : '';
  let cursorSnap: QueryDocumentSnapshot<DocumentData> | null = null;

  if (afterId) {
    const cached = perfumeCursorCache.get(afterId);
    if (cached) {
      cursorSnap = cached;
    } else {
      const docSnap = await getDoc(doc(db, 'perfumes', sanitizeId(afterId)));
      if (docSnap.exists()) {
        cursorSnap = docSnap as QueryDocumentSnapshot<DocumentData>;
      }
    }
  }

  let snap;
  if (cleanCategory) {
    if (perfumesCategoryIndexAvailable) {
      try {
        const orderedCatQuery = cursorSnap
          ? query(
              collection(db, 'perfumes'),
              where('hasDiscount', '==', hasDiscount),
              where('category', '==', cleanCategory),
              orderBy('sortOrder', 'asc'),
              startAfter(cursorSnap),
              limit(pageSize)
            )
          : query(
              collection(db, 'perfumes'),
              where('hasDiscount', '==', hasDiscount),
              where('category', '==', cleanCategory),
              orderBy('sortOrder', 'asc'),
              limit(pageSize)
            );
        snap = await getDocs(orderedCatQuery);
      } catch (err) {
        const code = (err as { code?: string })?.code || '';
        if (code === 'failed-precondition') {
          perfumesCategoryIndexAvailable = false;
        } else {
          throw err;
        }
      }
    }

    if (!snap) {
      const fallbackCatQuery = cursorSnap
        ? query(
            collection(db, 'perfumes'),
            where('category', '==', cleanCategory),
            startAfter(cursorSnap),
            limit(pageSize * 2)
          )
        : query(
            collection(db, 'perfumes'),
            where('category', '==', cleanCategory),
            limit(pageSize * 2)
          );
      snap = await getDocs(fallbackCatQuery);
    }

    snap.docs.forEach((d) => perfumeCursorCache.set(d.id, d));
    const allMapped = snap.docs.map((d) => mapPerfumeDoc(d.id, d.data()));
    const matched = allMapped.filter((p) => hasBeforeAfterDiscount(p) === hasDiscount);
    const lastDoc = snap.docs[snap.docs.length - 1] || null;
    const expectedRawLimit = perfumesCategoryIndexAvailable ? pageSize : pageSize * 2;
    return {
      perfumes: matched,
      lastId: lastDoc ? lastDoc.id : null,
      hasMore: snap.docs.length === expectedRawLimit,
    };
  }

  if (perfumesCompositeIndexAvailable) {
    try {
      const orderedQuery = cursorSnap
        ? query(
            collection(db, 'perfumes'),
            where('hasDiscount', '==', hasDiscount),
            orderBy('sortOrder', 'asc'),
            startAfter(cursorSnap),
            limit(pageSize)
          )
        : query(
            collection(db, 'perfumes'),
            where('hasDiscount', '==', hasDiscount),
            orderBy('sortOrder', 'asc'),
            limit(pageSize)
          );
      snap = await getDocs(orderedQuery);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'failed-precondition') {
        perfumesCompositeIndexAvailable = false;
      } else {
        throw err;
      }
    }
  }

  if (!snap) {
    const fallbackQuery = cursorSnap
      ? query(
          collection(db, 'perfumes'),
          where('hasDiscount', '==', hasDiscount),
          startAfter(cursorSnap),
          limit(pageSize)
        )
      : query(
          collection(db, 'perfumes'),
          where('hasDiscount', '==', hasDiscount),
          limit(pageSize)
        );
    snap = await getDocs(fallbackQuery);
  }

  snap.docs.forEach((d) => perfumeCursorCache.set(d.id, d));
  const perfumes = snap.docs
    .map((d) => mapPerfumeDoc(d.id, d.data()))
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const lastDoc = snap.docs[snap.docs.length - 1] || null;

  return {
    perfumes,
    lastId: lastDoc ? lastDoc.id : null,
    hasMore: snap.docs.length === pageSize,
  };
}

export async function fetchPerfumesByIds(ids: string[]): Promise<Perfume[]> {
  const uniqueIds = Array.from(
    new Set(ids.map((id) => sanitizeId(id)).filter(Boolean))
  ).slice(0, 12);
  if (uniqueIds.length === 0) return [];

  const snaps = await Promise.all(
    uniqueIds.map((id) => getDoc(doc(db, 'perfumes', id)).catch(() => null))
  );
  return snaps
    .filter((snap): snap is NonNullable<typeof snap> => Boolean(snap && snap.exists()))
    .map((snap) => mapPerfumeDoc(snap.id, snap.data()!));
}

export async function fetchAllRegularPerfumesForSearch(): Promise<Perfume[]> {
  const snap = await getDocs(
    query(collection(db, 'perfumes'), where('hasDiscount', '==', false))
  );
  snap.docs.forEach((d) => perfumeCursorCache.set(d.id, d));
  return snap.docs
    .map((d) => mapPerfumeDoc(d.id, d.data()))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export interface ReviewsPageResult {
  reviews: CustomerReview[];
  lastReviewId: string | null;
  hasMore: boolean;
}

/**
 * Fetches approved customer reviews in fixed batches of 5 using Firestore cursors
 * so stores with thousands of reviews only read 5 documents at a time.
 */
export async function fetchReviewsPage(
  afterReviewId?: string | null,
  pageSize: number = REVIEWS_PAGE_SIZE
): Promise<ReviewsPageResult> {
  let cursorSnap: QueryDocumentSnapshot<DocumentData> | null = null;

  if (afterReviewId) {
    const cachedSnap = reviewCursorCache.get(afterReviewId);
    if (cachedSnap) {
      cursorSnap = cachedSnap;
    } else {
      const docSnap = await getDoc(doc(db, 'reviews', sanitizeId(afterReviewId)));
      if (docSnap.exists()) {
        cursorSnap = docSnap as QueryDocumentSnapshot<DocumentData>;
      }
    }
  }

  let snap;
  if (reviewsCompositeIndexAvailable) {
    try {
      const orderedQuery = cursorSnap
        ? query(
            collection(db, 'reviews'),
            where('isApproved', '==', true),
            orderBy('createdAt', 'desc'),
            startAfter(cursorSnap),
            limit(pageSize)
          )
        : query(
            collection(db, 'reviews'),
            where('isApproved', '==', true),
            orderBy('createdAt', 'desc'),
            limit(pageSize)
          );
      snap = await getDocs(orderedQuery);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'failed-precondition') {
        reviewsCompositeIndexAvailable = false;
      } else {
        throw err;
      }
    }
  }

  if (!snap) {
    const fallbackQuery = cursorSnap
      ? query(
          collection(db, 'reviews'),
          where('isApproved', '==', true),
          startAfter(cursorSnap),
          limit(pageSize)
        )
      : query(collection(db, 'reviews'), where('isApproved', '==', true), limit(pageSize));
    snap = await getDocs(fallbackQuery);
  }

  snap.docs.forEach((d) => {
    reviewCursorCache.set(d.id, d);
  });

  const reviews = snap.docs.map((d) => mapReviewDoc(d.id, d.data()));
  const lastDoc = snap.docs[snap.docs.length - 1] || null;

  return {
    reviews,
    lastReviewId: lastDoc ? lastDoc.id : null,
    hasMore: snap.docs.length === pageSize,
  };
}

export interface PublicStorefrontBundle {
  perfumes: Perfume[];
  discountedPerfumes: Perfume[];
  hasMoreDiscounts: boolean;
  lastDiscountId: string | null;
  regularPerfumes: Perfume[];
  hasMoreRegularPerfumes: boolean;
  lastRegularPerfumeId: string | null;
  heroPerfumes: Perfume[];
  categories: Category[];
  offers: Offer[];
  shippingRates: ShippingRate[];
  reviews: CustomerReview[];
  hasMoreReviews: boolean;
  lastReviewId: string | null;
  faqs: FaqItem[];
  settings: StoreSettings | null;
}

/**
 * Fetches storefront bundle from Cloudflare Edge Cache (/api/storefront) first
 * to drastically cut Firestore read operations, with automatic fallback to Firestore SDK.
 */
export async function fetchPublicStorefrontData(): Promise<PublicStorefrontBundle> {
  if (typeof window !== 'undefined') {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 3500);
    try {
      const res = await fetch('/api/storefront', { signal: controller.signal });
      if (res.ok) {
        const payload = (await res.json()) as Partial<PublicStorefrontBundle>;
        if (
          payload &&
          Array.isArray(payload.perfumes) &&
          Array.isArray(payload.discountedPerfumes) &&
          Array.isArray(payload.regularPerfumes) &&
          Array.isArray(payload.categories)
        ) {
          return {
            perfumes: payload.perfumes,
            discountedPerfumes: payload.discountedPerfumes,
            hasMoreDiscounts: Boolean(payload.hasMoreDiscounts),
            lastDiscountId: payload.lastDiscountId ?? null,
            regularPerfumes: payload.regularPerfumes,
            hasMoreRegularPerfumes: Boolean(payload.hasMoreRegularPerfumes),
            lastRegularPerfumeId: payload.lastRegularPerfumeId ?? null,
            heroPerfumes: Array.isArray(payload.heroPerfumes) ? payload.heroPerfumes : [],
            categories: payload.categories,
            offers: Array.isArray(payload.offers) ? payload.offers : [],
            shippingRates: Array.isArray(payload.shippingRates) ? payload.shippingRates : [],
            reviews: Array.isArray(payload.reviews) ? payload.reviews : [],
            hasMoreReviews: Boolean(payload.hasMoreReviews),
            lastReviewId: payload.lastReviewId ?? null,
            faqs: Array.isArray(payload.faqs) ? payload.faqs : [],
            settings: payload.settings ?? null,
          };
        }
      }
    } catch {
      // Fallback to direct Firestore SDK cleanly
    } finally {
      window.clearTimeout(timeoutId);
    }
  }

  return fetchPublicStorefrontDataDirect();
}

async function fetchPublicStorefrontDataDirect(): Promise<PublicStorefrontBundle> {
  const [
    discountsPage,
    regularPage,
    categoriesSnap,
    offersSnap,
    shippingSnap,
    reviewsPage,
    faqsSnap,
    settingsSnap,
  ] = await Promise.all([
    fetchPerfumesPage({ hasDiscount: true, pageSize: PERFUMES_PAGE_SIZE }),
    fetchPerfumesPage({ hasDiscount: false, pageSize: PERFUMES_PAGE_SIZE }),
    getDocs(query(collection(db, 'categories'), orderBy('sortOrder', 'asc'))),
    getDocs(query(collection(db, 'offers'))),
    getDocs(query(collection(db, 'shippingRates'), orderBy('sortOrder', 'asc'))),
    fetchReviewsPage(null, REVIEWS_PAGE_SIZE),
    getDocs(query(collection(db, 'faqs'), orderBy('sortOrder', 'asc'))),
    getDoc(doc(db, 'settings', 'main')),
  ]);

  let discountedPerfumes = discountsPage.perfumes;
  const hasMoreDiscounts = discountsPage.hasMore;
  let lastDiscountId = discountsPage.lastId;

  let regularPerfumes = regularPage.perfumes;
  const hasMoreRegularPerfumes = regularPage.hasMore;
  let lastRegularPerfumeId = regularPage.lastId;

  let fallbackHasMoreDiscounts = hasMoreDiscounts;
  let fallbackHasMoreRegular = hasMoreRegularPerfumes;

  // Backward-compatibility: if existing pre-v2 Firestore docs lacked `hasDiscount`,
  // read a small fallback batch so storefront isn't empty before auto-migration runs.
  if (discountedPerfumes.length === 0 && regularPerfumes.length === 0) {
    const legacySnap = await getDocs(
      query(collection(db, 'perfumes'), orderBy('sortOrder', 'asc'), limit(12))
    );
    if (!legacySnap.empty) {
      const mapped = legacySnap.docs.map((d) => mapPerfumeDoc(d.id, d.data()));
      discountedPerfumes = mapped.filter((p) => hasBeforeAfterDiscount(p)).slice(0, PERFUMES_PAGE_SIZE);
      regularPerfumes = mapped.filter((p) => !hasBeforeAfterDiscount(p)).slice(0, PERFUMES_PAGE_SIZE);
      fallbackHasMoreDiscounts = false;
      fallbackHasMoreRegular = false;
      lastDiscountId = null;
      lastRegularPerfumeId = null;
    }
  }

  const settings = settingsSnap.exists() ? mapSettingsDoc(settingsSnap.data()) : null;

  const initialById = new Map<string, Perfume>();
  [...discountedPerfumes, ...regularPerfumes].forEach((p) => initialById.set(p.id, p));

  const targetHeroIds =
    settings?.heroPerfumeIds !== undefined ? settings.heroPerfumeIds : [];
  const missingHeroIds = targetHeroIds.filter((id) => !initialById.has(id));
  const fetchedHeroPerfumes =
    missingHeroIds.length > 0 ? await fetchPerfumesByIds(missingHeroIds) : [];
  fetchedHeroPerfumes.forEach((p) => initialById.set(p.id, p));

  const heroPerfumes = targetHeroIds
    .map((id) => initialById.get(id))
    .filter((p): p is Perfume => Boolean(p));

  const mergedPerfumes = Array.from(initialById.values());

  return {
    perfumes: mergedPerfumes,
    discountedPerfumes,
    hasMoreDiscounts: fallbackHasMoreDiscounts,
    lastDiscountId,
    regularPerfumes,
    hasMoreRegularPerfumes: fallbackHasMoreRegular,
    lastRegularPerfumeId,
    heroPerfumes,
    categories: categoriesSnap.docs.map((d) => mapCategoryDoc(d.id, d.data())),
    offers: offersSnap.docs.map((d) => mapOfferDoc(d.id, d.data())),
    shippingRates: shippingSnap.docs.map((d) => mapShippingRateDoc(d.id, d.data())),
    reviews: reviewsPage.reviews,
    hasMoreReviews: reviewsPage.hasMore,
    lastReviewId: reviewsPage.lastReviewId,
    faqs: faqsSnap.docs.map((d) => mapFaqDoc(d.id, d.data())),
    settings,
  };
}

export function subscribeRegisteredUsers(
  onData: (users: UserAccount[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'users';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: UserAccount[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          uid: d.id,
          email: String(data.email || ''),
          displayName: String(data.displayName || ''),
          role: data.role === 'admin' ? 'admin' : 'user',
        };
      });
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Logged cleanly
      }
    }
  );
}

export async function setUserAdminRole(
  targetUid: string,
  targetEmail: string,
  makeAdmin: boolean
): Promise<void> {
  const safeId = sanitizeId(targetUid);
  const adminRef = doc(db, 'admins', safeId);
  const userRef = doc(db, 'users', safeId);

  try {
    if (makeAdmin) {
      await setDoc(adminRef, {
        email: targetEmail.trim().slice(0, 120),
        role: 'admin',
        createdAt: serverTimestamp(),
      });
      await updateDoc(userRef, {
        role: 'admin',
        updatedAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(adminRef);
      await updateDoc(userRef, {
        role: 'user',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `admins/${safeId}`);
  }
}

export function subscribeCategories(
  onData: (categories: Category[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'categories';
  const q = query(collection(db, path), orderBy('sortOrder', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => mapCategoryDoc(d.id, d.data())));
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Error already logged cleanly
      }
    }
  );
}

export async function saveCategory(category: Category, isNew: boolean): Promise<void> {
  const id = sanitizeId(category.id || `cat-${Date.now()}`);
  const path = `categories/${id}`;
  const docRef = doc(db, 'categories', id);

  const payload = {
    name: category.name.trim().slice(0, 60),
    sortOrder: Math.max(0, Math.min(1000, Number(category.sortOrder || 0))),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      await setDoc(docRef, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      const existingSnap = await getDoc(docRef);
      if (!existingSnap.exists()) {
        await setDoc(docRef, {
          ...payload,
          createdAt: serverTimestamp(),
        });
      } else {
        await updateDoc(docRef, payload);
      }
    }
    invalidateAllStoreCaches();
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function removeCategory(categoryId: string): Promise<void> {
  const id = sanitizeId(categoryId);
  const path = `categories/${id}`;
  try {
    await deleteDoc(doc(db, 'categories', id));
    invalidateAllStoreCaches();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribePerfumes(
  onData: (perfumes: Perfume[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'perfumes';
  const q = query(collection(db, path), orderBy('sortOrder', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => mapPerfumeDoc(d.id, d.data())));
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Error already logged cleanly
      }
    }
  );
}

export function subscribeOffers(
  onData: (offers: Offer[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'offers';
  const q = query(collection(db, path));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => mapOfferDoc(d.id, d.data())));
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Error already logged cleanly
      }
    }
  );
}

export function subscribeSettings(
  onData: (settings: StoreSettings | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'settings/main';
  return onSnapshot(
    doc(db, 'settings', 'main'),
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      onData(mapSettingsDoc(snapshot.data()));
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch {
        // Error already logged cleanly
      }
    }
  );
}

function buildPerfumeDocData(perfume: Perfume): Record<string, unknown> {
  const cleanedVariants = serializeVariants(perfume.variants);
  const price =
    cleanedVariants?.[0]?.price ??
    Math.max(1, Math.min(1000000, Number(perfume.price)));
  const originalPrice =
    cleanedVariants?.[0] !== undefined
      ? cleanedVariants[0].originalPrice ?? null
      : perfume.originalPrice && Number(perfume.originalPrice) > 0
        ? Math.min(1000000, Number(perfume.originalPrice))
        : null;

  const computedPerfume: Perfume = {
    ...perfume,
    price,
    originalPrice,
    variants: cleanedVariants,
  };

  const payload: Record<string, unknown> = {
    name: perfume.name.trim().slice(0, 120),
    category: perfume.category.trim().slice(0, 60),
    size: (cleanedVariants?.[0]?.label || perfume.size).trim().slice(0, 40),
    concentration: perfume.concentration.trim().slice(0, 60),
    price,
    originalPrice,
    hasDiscount: hasBeforeAfterDiscount(computedPerfume),
    description: perfume.description.trim().slice(0, 600),
    notes: perfume.notes.trim().slice(0, 240),
    imageUrl: perfume.imageUrl.trim().slice(0, 350000),
    isFeatured: Boolean(perfume.isFeatured),
    isOffer: Boolean(perfume.isOffer),
    inStock: Boolean(perfume.inStock),
    sortOrder: Math.max(0, Math.min(10000, Number(perfume.sortOrder || 0))),
    updatedAt: serverTimestamp(),
  };

  if (cleanedVariants) {
    payload.variants = cleanedVariants;
  }

  return payload;
}

export async function savePerfume(perfume: Perfume, isNew: boolean): Promise<void> {
  const id = sanitizeId(perfume.id || `perfume-${Date.now()}`);
  const path = `perfumes/${id}`;
  const docRef = doc(db, 'perfumes', id);
  const payload = buildPerfumeDocData(perfume);

  try {
    if (isNew) {
      await setDoc(docRef, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      const existingSnap = await getDoc(docRef);
      if (!existingSnap.exists()) {
        await setDoc(docRef, {
          ...payload,
          createdAt: serverTimestamp(),
        });
      } else {
        await setDoc(
          docRef,
          {
            ...payload,
            createdAt: existingSnap.data().createdAt || serverTimestamp(),
          },
          { merge: false }
        );
      }
    }
    perfumeCursorCache.clear();
    invalidateAllStoreCaches();
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function removePerfume(perfumeId: string): Promise<void> {
  const id = sanitizeId(perfumeId);
  const path = `perfumes/${id}`;
  try {
    await deleteDoc(doc(db, 'perfumes', id));
    perfumeCursorCache.clear();
    invalidateAllStoreCaches();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveOffer(offer: Offer, isNew: boolean): Promise<void> {
  const id = sanitizeId(offer.id || `offer-${Date.now()}`);
  const path = `offers/${id}`;
  const docRef = doc(db, 'offers', id);

  const payload = {
    title: offer.title.trim().slice(0, 140),
    subtitle: offer.subtitle.trim().slice(0, 160),
    discountLabel: offer.discountLabel.trim().slice(0, 60),
    description: offer.description.trim().slice(0, 500),
    whatsappMessage: offer.whatsappMessage.trim().slice(0, 300),
    imageUrl: offer.imageUrl.trim().slice(0, 350000),
    isActive: Boolean(offer.isActive),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      await setDoc(docRef, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      const existingSnap = await getDoc(docRef);
      await setDoc(docRef, {
        ...payload,
        createdAt: existingSnap.exists() ? existingSnap.data().createdAt : serverTimestamp(),
      });
    }
    invalidateAllStoreCaches();
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function removeOffer(offerId: string): Promise<void> {
  const id = sanitizeId(offerId);
  const path = `offers/${id}`;
  try {
    await deleteDoc(doc(db, 'offers', id));
    invalidateAllStoreCaches();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeShippingRates(
  onData: (rates: ShippingRate[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'shippingRates';
  const q = query(collection(db, path), orderBy('sortOrder', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => mapShippingRateDoc(d.id, d.data())));
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Error already logged cleanly
      }
    }
  );
}

export async function saveShippingRate(rate: ShippingRate, isNew: boolean): Promise<void> {
  const id = sanitizeId(rate.id || `ship-${Date.now()}`);
  const path = `shippingRates/${id}`;
  const docRef = doc(db, 'shippingRates', id);

  const payload = {
    governorate: rate.governorate.trim().slice(0, 80),
    price: Math.max(0, Math.min(50000, Number(rate.price || 0))),
    estimatedDays: rate.estimatedDays.trim().slice(0, 60),
    isActive: Boolean(rate.isActive),
    sortOrder: Math.max(0, Math.min(1000, Number(rate.sortOrder || 0))),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      await setDoc(docRef, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      const existingSnap = await getDoc(docRef);
      if (!existingSnap.exists()) {
        await setDoc(docRef, {
          ...payload,
          createdAt: serverTimestamp(),
        });
      } else {
        await updateDoc(docRef, payload);
      }
    }
    invalidateAllStoreCaches();
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function removeShippingRate(rateId: string): Promise<void> {
  const id = sanitizeId(rateId);
  const path = `shippingRates/${id}`;
  try {
    await deleteDoc(doc(db, 'shippingRates', id));
    invalidateAllStoreCaches();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeReviews(
  isOwner: boolean,
  onData: (reviews: CustomerReview[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'reviews';
  const q = isOwner
    ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(50))
    : query(collection(db, path), where('isApproved', '==', true), limit(50));

  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => mapReviewDoc(d.id, d.data())));
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Error already logged cleanly
      }
    }
  );
}

export async function saveReview(
  review: CustomerReview,
  isNew: boolean,
  actorUid: string
): Promise<void> {
  const id = sanitizeId(review.id || `rev-${Date.now()}`);
  const path = `reviews/${id}`;
  const docRef = doc(db, 'reviews', id);

  const payload = {
    authorName: review.authorName.trim().slice(0, 80),
    city: review.city.trim().slice(0, 60),
    perfumeName: (review.perfumeName || '').trim().slice(0, 120),
    rating: Math.max(1, Math.min(5, Math.round(Number(review.rating || 5)))),
    comment: review.comment.trim().slice(0, 600),
    isApproved: Boolean(review.isApproved),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      await setDoc(docRef, {
        ...payload,
        userId: sanitizeId(actorUid || review.userId),
        createdAt: serverTimestamp(),
      });
    } else {
      const existingSnap = await getDoc(docRef);
      if (!existingSnap.exists()) {
        await setDoc(docRef, {
          ...payload,
          userId: sanitizeId(actorUid || review.userId),
          createdAt: serverTimestamp(),
        });
      } else {
        await updateDoc(docRef, payload);
      }
    }
    reviewCursorCache.clear();
    invalidateAllStoreCaches();
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function removeReview(reviewId: string): Promise<void> {
  const id = sanitizeId(reviewId);
  const path = `reviews/${id}`;
  try {
    await deleteDoc(doc(db, 'reviews', id));
    reviewCursorCache.clear();
    invalidateAllStoreCaches();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeFaqs(
  onData: (faqs: FaqItem[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'faqs';
  const q = query(collection(db, path), orderBy('sortOrder', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => mapFaqDoc(d.id, d.data())));
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Error already logged cleanly
      }
    }
  );
}

export async function saveFaq(faq: FaqItem, isNew: boolean): Promise<void> {
  const id = sanitizeId(faq.id || `faq-${Date.now()}`);
  const path = `faqs/${id}`;
  const docRef = doc(db, 'faqs', id);

  const payload = {
    question: faq.question.trim().slice(0, 220),
    answer: faq.answer.trim().slice(0, 1000),
    sortOrder: Math.max(0, Math.min(1000, Number(faq.sortOrder || 0))),
    isActive: Boolean(faq.isActive),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      await setDoc(docRef, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      const existingSnap = await getDoc(docRef);
      if (!existingSnap.exists()) {
        await setDoc(docRef, {
          ...payload,
          createdAt: serverTimestamp(),
        });
      } else {
        await updateDoc(docRef, payload);
      }
    }
    invalidateAllStoreCaches();
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function removeFaq(faqId: string): Promise<void> {
  const id = sanitizeId(faqId);
  const path = `faqs/${id}`;
  try {
    await deleteDoc(doc(db, 'faqs', id));
    invalidateAllStoreCaches();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveStoreSettings(
  settings: StoreSettings,
  isOwner: boolean
): Promise<void> {
  const path = 'settings/main';
  const docRef = doc(db, 'settings', 'main');
  const cleanHeroIds = Array.from(
    new Set(
      (settings.heroPerfumeIds || [])
        .map((id) => sanitizeId(id))
        .filter(Boolean)
    )
  ).slice(0, 12);

  const brandFields = {
    brandName: settings.brandName.trim().slice(0, 80),
    logoUrl: (settings.logoUrl || '').trim().slice(0, 350000),
    heroTitle: settings.heroTitle.trim().slice(0, 180),
    heroSubtitle: settings.heroSubtitle.trim().slice(0, 400),
    heroImageUrl: settings.heroImageUrl.trim().slice(0, 350000),
    heroPerfumeIds: cleanHeroIds,
    whatsappNumber: settings.whatsappNumber.replace(/[^\d+]/g, '').slice(0, 24),
    phoneDisplay: settings.phoneDisplay.trim().slice(0, 30),
    email: settings.email.trim().slice(0, 120),
    address: settings.address.trim().slice(0, 240),
    workingHours: settings.workingHours.trim().slice(0, 120),
    instagramUrl: (settings.instagramUrl || '').trim().slice(0, 240),
    facebookUrl: (settings.facebookUrl || '').trim().slice(0, 240),
    updatedAt: serverTimestamp(),
  };

  try {
    const cleanGoogleVerification = (settings.googleVerificationCode || '')
      .replace(/^.*content=["']([^"']+)["'].*$/i, '$1')
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 120);

    const existingSnap = await getDoc(docRef);
    if (!existingSnap.exists()) {
      await setDoc(docRef, {
        ...brandFields,
        seoTitle: settings.seoTitle.trim().slice(0, 120),
        seoDescription: settings.seoDescription.trim().slice(0, 320),
        seoKeywords: (settings.seoKeywords || '').trim().slice(0, 320),
        googleVerificationCode: cleanGoogleVerification,
      });
    } else if (isOwner) {
      await updateDoc(docRef, {
        ...brandFields,
        seoTitle: settings.seoTitle.trim().slice(0, 120),
        seoDescription: settings.seoDescription.trim().slice(0, 320),
        seoKeywords: (settings.seoKeywords || '').trim().slice(0, 320),
        googleVerificationCode: cleanGoogleVerification,
      });
    } else {
      await updateDoc(docRef, brandFields);
    }
    invalidateAllStoreCaches();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

async function commitBatchOperations(
  operations: Array<(batch: WriteBatch) => void>
): Promise<void> {
  const CHUNK_SIZE = 250;
  for (let i = 0; i < operations.length; i += CHUNK_SIZE) {
    const chunk = operations.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    chunk.forEach((op) => op(batch));
    await batch.commit();
  }
}

const LEGACY_DEMO_CLEANED_KEY = 'elghazal_legacy_demo_cleaned_v3';

const LEGACY_DEMO_CATEGORY_IDS = new Set([
  'cat-oud',
  'cat-oriental',
  'cat-french',
  'cat-men',
  'cat-women',
  'cat-unisex',
  'cat-musk',
  'cat-gifts',
]);

const LEGACY_DEMO_PERFUME_IDS = new Set([
  'eg-disc-1',
  'eg-disc-2',
  'eg-disc-3',
  'eg-disc-4',
  'eg-disc-5',
  'eg-disc-6',
  'eg-disc-7',
  'eg-disc-8',
  'eg-disc-9',
  'eg-disc-10',
  'eg-disc-11',
  'eg-disc-12',
  'eg-disc-13',
  'eg-disc-14',
  'eg-disc-15',
  'eg-reg-1',
  'eg-reg-2',
  'eg-reg-3',
  'eg-reg-4',
  'eg-reg-5',
  'eg-reg-6',
  'eg-reg-7',
  'eg-reg-8',
  'eg-reg-9',
  'eg-reg-10',
  'eg-reg-11',
  'eg-reg-12',
  'eg-reg-13',
  'eg-reg-14',
  'eg-reg-15',
  'eg-reg-16',
  'eg-reg-17',
  'eg-reg-18',
  'eg-reg-19',
  'eg-reg-20',
]);

const LEGACY_DEMO_OFFER_IDS = new Set([
  'eg-offer-1',
  'eg-offer-2',
  'eg-offer-3',
  'eg-offer-4',
  'eg-offer-5',
  'eg-offer-6',
  'eg-offer-7',
  'eg-offer-8',
  'eg-offer-9',
  'eg-offer-10',
]);

const LEGACY_DEMO_SHIPPING_IDS = new Set([
  'ship-cairo',
  'ship-giza',
  'ship-alexandria',
  'ship-qalyubia',
  'ship-delta',
  'ship-canal',
  'ship-upper-egypt',
  'ship-redsea-sinai',
]);

const LEGACY_DEMO_REVIEW_IDS = new Set([
  'rev-kareem-cairo',
  'rev-salma-alex',
  'rev-omar-mansoura',
]);

const LEGACY_DEMO_FAQ_IDS = new Set([
  'faq-authentic',
  'faq-shipping-cod',
  'faq-samples',
  'faq-exchange',
]);

/**
 * One-time cleanup executed automatically when the verified Store Owner loads the app:
 * removes any seeded legacy demo records from live Firestore by exact ID without touching user-created data.
 */
export async function cleanupLegacyDemoDataOnce(): Promise<boolean> {
  if (
    typeof window !== 'undefined' &&
    window.localStorage.getItem(LEGACY_DEMO_CLEANED_KEY) === 'true'
  ) {
    return false;
  }

  try {
    const [
      perfumesSnap,
      categoriesSnap,
      offersSnap,
      shippingSnap,
      reviewsSnap,
      faqsSnap,
      settingsSnap,
    ] = await Promise.all([
      getDocs(collection(db, 'perfumes')),
      getDocs(collection(db, 'categories')),
      getDocs(collection(db, 'offers')),
      getDocs(collection(db, 'shippingRates')),
      getDocs(collection(db, 'reviews')),
      getDocs(collection(db, 'faqs')),
      getDoc(doc(db, 'settings', 'main')),
    ]);

    const ops: Array<(batch: WriteBatch) => void> = [];

    perfumesSnap.docs.forEach((d) => {
      if (LEGACY_DEMO_PERFUME_IDS.has(d.id)) {
        ops.push((batch) => batch.delete(d.ref));
      }
    });
    categoriesSnap.docs.forEach((d) => {
      if (LEGACY_DEMO_CATEGORY_IDS.has(d.id)) {
        ops.push((batch) => batch.delete(d.ref));
      }
    });
    offersSnap.docs.forEach((d) => {
      if (LEGACY_DEMO_OFFER_IDS.has(d.id)) {
        ops.push((batch) => batch.delete(d.ref));
      }
    });
    shippingSnap.docs.forEach((d) => {
      if (LEGACY_DEMO_SHIPPING_IDS.has(d.id)) {
        ops.push((batch) => batch.delete(d.ref));
      }
    });
    reviewsSnap.docs.forEach((d) => {
      if (LEGACY_DEMO_REVIEW_IDS.has(d.id)) {
        ops.push((batch) => batch.delete(d.ref));
      }
    });
    faqsSnap.docs.forEach((d) => {
      if (LEGACY_DEMO_FAQ_IDS.has(d.id)) {
        ops.push((batch) => batch.delete(d.ref));
      }
    });

    if (settingsSnap.exists()) {
      const data = settingsSnap.data();
      const patch: Record<string, unknown> = {};
      if (Array.isArray(data.heroPerfumeIds)) {
        const filteredHero = data.heroPerfumeIds.filter(
          (id) => !LEGACY_DEMO_PERFUME_IDS.has(String(id))
        );
        if (filteredHero.length !== data.heroPerfumeIds.length) {
          patch.heroPerfumeIds = filteredHero;
        }
      }
      if (
        typeof data.heroImageUrl === 'string' &&
        (data.heroImageUrl.includes('images.unsplash.com') ||
          data.heroImageUrl.includes('images.pexels.com'))
      ) {
        patch.heroImageUrl = '/elghazal-logo.webp';
      }
      if (!data.whatsappNumber || data.whatsappNumber === '201000000000') {
        patch.whatsappNumber = DEFAULT_STORE_SETTINGS.whatsappNumber;
      }
      if (!data.phoneDisplay || data.phoneDisplay === '0100 000 0000') {
        patch.phoneDisplay = DEFAULT_STORE_SETTINGS.phoneDisplay;
      }
      if (
        !data.email ||
        data.email === 'contact@elghazal-perfumes.com' ||
        data.email === 'aesawey995@gmail.com'
      ) {
        patch.email = DEFAULT_STORE_SETTINGS.email;
      }
      if (Object.keys(patch).length > 0) {
        patch.updatedAt = serverTimestamp();
        ops.push((batch) => batch.update(doc(db, 'settings', 'main'), patch));
      }
    }

    if (ops.length > 0) {
      await commitBatchOperations(ops);
      perfumeCursorCache.clear();
      reviewCursorCache.clear();
      invalidateAllStoreCaches();
    }

    if (typeof window !== 'undefined') {
      window.localStorage.setItem(LEGACY_DEMO_CLEANED_KEY, 'true');
    }

    return ops.length > 0;
  } catch {
    return false;
  }
}
