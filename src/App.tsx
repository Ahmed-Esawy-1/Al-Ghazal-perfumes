import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ContactAndFooter } from './components/storefront/ContactAndFooter';
import { DeferredSection } from './components/storefront/DeferredSection';
import { ErrorBoundary } from './components/shared/ErrorBoundary';
import { FaqSection } from './components/storefront/FaqSection';
import { HeroSection } from './components/storefront/HeroSection';
import { Navbar } from './components/shared/Navbar';
import { PerfumeCardSkeleton } from './components/storefront/PerfumeCard';
import { SeoHeadSync } from './components/shared/SeoHeadSync';
import { ShippingRatesSection } from './components/storefront/ShippingRatesSection';
import { DEFAULT_STORE_SETTINGS } from './data/defaultCatalog';
import { readStoredCart, writeStoredCart } from './lib/store/cartStore';
import { auth, testFirestoreConnection } from './lib/firebase/firebase';
import {
  cleanupLegacyDemoDataOnce,
  fetchAllRegularPerfumesForSearch,
  fetchPerfumesPage,
  fetchPublicStorefrontData,
  fetchReviewsPage,
  PERFUMES_PAGE_SIZE,
  resolveUserRole,
  REVIEWS_PAGE_SIZE,
  subscribeCategories,
  subscribeFaqs,
  subscribeOffers,
  subscribePerfumes,
  subscribeReviews,
  subscribeSettings,
  subscribeShippingRates,
  syncUserProfile,
} from './lib/firebase/firestoreStore';
import { lazyWithRetry } from './lib/utils/lazyWithRetry';
import { hasBeforeAfterDiscount } from './lib/store/perfumeHelpers';
import { readStoreCache, writeStoreCache } from './lib/firebase/storeCache';
import {
  CartItem,
  Category,
  CustomerReview,
  FaqItem,
  Offer,
  Perfume,
  ShippingRate,
  StoreSettings,
  UserRole,
} from './types/store';

const DiscountsSwiperSection = lazyWithRetry(() =>
  import('./components/storefront/DiscountsSwiperSection').then((m) => ({
    default: m.DiscountsSwiperSection,
  }))
);
const PerfumesCatalog = lazyWithRetry(() =>
  import('./components/storefront/PerfumesCatalog').then((m) => ({ default: m.PerfumesCatalog }))
);
const OffersAndFeatures = lazyWithRetry(() =>
  import('./components/storefront/OffersAndFeatures').then((m) => ({ default: m.OffersAndFeatures }))
);
const ReviewsSection = lazyWithRetry(() =>
  import('./components/storefront/ReviewsSection').then((m) => ({
    default: m.ReviewsSection,
  }))
);
const AdminDashboard = lazyWithRetry(() =>
  import('./components/dashboard/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const AuthPage = lazyWithRetry(() =>
  import('./components/shared/AuthPage').then((m) => ({ default: m.AuthPage }))
);
const CartDrawer = lazyWithRetry(() =>
  import('./components/storefront/CartDrawer').then((m) => ({ default: m.CartDrawer }))
);

type AppRoute = 'home' | 'dashboard' | 'auth';

function getRouteFromPath(pathname: string): AppRoute {
  if (pathname.startsWith('/dashboard')) return 'dashboard';
  if (pathname.startsWith('/auth') || pathname.startsWith('/login')) return 'auth';
  return 'home';
}

function getAuthModeFromSearch(search: string): 'login' | 'signup' {
  const params = new URLSearchParams(search);
  return params.get('mode') === 'signup' ? 'signup' : 'login';
}

function SectionLoaderFallback() {
  return (
    <div className="py-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
        <PerfumeCardSkeleton />
        <PerfumeCardSkeleton />
        <PerfumeCardSkeleton className="hidden sm:flex" />
        <PerfumeCardSkeleton className="hidden lg:flex" />
      </div>
    </div>
  );
}

function mergeUniquePerfumes(base: Perfume[], incoming: Perfume[]): Perfume[] {
  const byId = new Map<string, Perfume>();
  base.forEach((p) => byId.set(p.id, p));
  incoming.forEach((p) => byId.set(p.id, p));
  return Array.from(byId.values()).sort((a, b) => a.sortOrder - b.sortOrder);
}

function ElGhazalApp() {
  const initialCache = useMemo(() => readStoreCache(), []);
  const migrationAttemptedRef = useRef(false);
  const loadedCategoryCursorsRef = useRef<
    Record<string, { lastId: string | null; hasMore: boolean }>
  >({});
  const allRegularLoadedForSearchRef = useRef(false);

  const [route, setRoute] = useState<AppRoute>(() =>
    getRouteFromPath(window.location.pathname)
  );
  const [authMode, setAuthMode] = useState<'login' | 'signup'>(() =>
    getAuthModeFromSearch(window.location.search)
  );
  const [forceUnlockSections, setForceUnlockSections] = useState<boolean>(() =>
    Boolean(window.location.hash)
  );

  const [user, setUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<UserRole>('guest');
  const [authLoading, setAuthLoading] = useState(true);

  const [firestorePerfumes, setFirestorePerfumes] = useState<Perfume[] | null>(
    () => initialCache?.perfumes ?? null
  );
  const [discountedPerfumes, setDiscountedPerfumes] = useState<Perfume[] | null>(
    () => initialCache?.discountedPerfumes ?? null
  );
  const [hasMoreDiscounts, setHasMoreDiscounts] = useState<boolean>(() =>
    Boolean(initialCache?.hasMoreDiscounts)
  );
  const [lastDiscountId, setLastDiscountId] = useState<string | null>(
    () => initialCache?.lastDiscountId ?? null
  );
  const [loadingMoreDiscounts, setLoadingMoreDiscounts] = useState(false);

  const [regularPerfumes, setRegularPerfumes] = useState<Perfume[] | null>(
    () => initialCache?.regularPerfumes ?? null
  );
  const [hasMoreRegularPerfumes, setHasMoreRegularPerfumes] = useState<boolean>(() =>
    Boolean(initialCache?.hasMoreRegularPerfumes)
  );
  const [lastRegularPerfumeId, setLastRegularPerfumeId] = useState<string | null>(
    () => initialCache?.lastRegularPerfumeId ?? null
  );
  const [loadingMoreRegular, setLoadingMoreRegular] = useState(false);

  const [heroPerfumes, setHeroPerfumes] = useState<Perfume[] | null>(
    () => initialCache?.heroPerfumes ?? null
  );
  const [firestoreCategories, setFirestoreCategories] = useState<Category[] | null>(
    () => initialCache?.categories ?? null
  );
  const [firestoreOffers, setFirestoreOffers] = useState<Offer[] | null>(
    () => initialCache?.offers ?? null
  );
  const [firestoreShippingRates, setFirestoreShippingRates] = useState<ShippingRate[] | null>(
    () => initialCache?.shippingRates ?? null
  );
  const [firestoreReviews, setFirestoreReviews] = useState<CustomerReview[] | null>(
    () => initialCache?.reviews ?? null
  );
  const [hasMoreReviews, setHasMoreReviews] = useState<boolean>(() =>
    Boolean(
      initialCache?.hasMoreReviews &&
        initialCache?.reviews &&
        initialCache.reviews.length > 0
    )
  );
  const [lastReviewId, setLastReviewId] = useState<string | null>(
    () => initialCache?.lastReviewId ?? null
  );
  const [loadingMoreReviews, setLoadingMoreReviews] = useState(false);
  const [firestoreFaqs, setFirestoreFaqs] = useState<FaqItem[] | null>(
    () => initialCache?.faqs ?? null
  );
  const [firestoreSettings, setFirestoreSettings] = useState<StoreSettings | null>(
    () => initialCache?.settings ?? null
  );
  const [loadingCatalog, setLoadingCatalog] = useState(
    () => !initialCache?.discountedPerfumes && !initialCache?.perfumes
  );

  const [cartItems, setCartItems] = useState<CartItem[]>(() => readStoredCart());
  const [isCartOpen, setIsCartOpen] = useState(false);

  useEffect(() => {
    writeStoredCart(cartItems);
  }, [cartItems]);

  // Auth listener & browser back/forward handler
  useEffect(() => {
    testFirestoreConnection();

    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setUserRole('guest');
        setAuthLoading(false);
        return;
      }

      try {
        const role = await resolveUserRole(firebaseUser);
        setUserRole(role);
        if (firebaseUser.email) {
          await syncUserProfile(
            firebaseUser.uid,
            firebaseUser.email,
            firebaseUser.displayName || firebaseUser.email.split('@')[0]
          );
        }
      } catch {
        // Profile sync errors are already logged via handleFirestoreError
      } finally {
        setAuthLoading(false);
      }
    });

    const onPopState = () => {
      setRoute(getRouteFromPath(window.location.pathname));
      setAuthMode(getAuthModeFromSearch(window.location.search));
    };
    window.addEventListener('popstate', onPopState);

    return () => {
      unsubAuth();
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  const applyStorefrontBundle = useCallback(
    (bundle: Awaited<ReturnType<typeof fetchPublicStorefrontData>>) => {
      setFirestorePerfumes(bundle.perfumes);
      setDiscountedPerfumes(bundle.discountedPerfumes);
      setHasMoreDiscounts(bundle.hasMoreDiscounts);
      setLastDiscountId(bundle.lastDiscountId);
      setRegularPerfumes(bundle.regularPerfumes);
      setHasMoreRegularPerfumes(bundle.hasMoreRegularPerfumes);
      setLastRegularPerfumeId(bundle.lastRegularPerfumeId);
      setHeroPerfumes(bundle.heroPerfumes);
      setFirestoreCategories(bundle.categories);
      setFirestoreOffers(bundle.offers);
      setFirestoreShippingRates(bundle.shippingRates);
      setFirestoreReviews(bundle.reviews);
      setHasMoreReviews(bundle.hasMoreReviews);
      setLastReviewId(bundle.lastReviewId);
      setFirestoreFaqs(bundle.faqs);
      setFirestoreSettings(bundle.settings);
      loadedCategoryCursorsRef.current = {};
      allRegularLoadedForSearchRef.current = !bundle.hasMoreRegularPerfumes;
      writeStoreCache(bundle);
    },
    []
  );

  // Automatic one-time cleanup for verified Store Owner to wipe legacy seeded demo records
  useEffect(() => {
    if (authLoading || userRole !== 'owner' || !user || migrationAttemptedRef.current) {
      return;
    }
    migrationAttemptedRef.current = true;

    let cancelled = false;
    cleanupLegacyDemoDataOnce()
      .then(async (didClean) => {
        if (!didClean || cancelled) return;
        const freshBundle = await fetchPublicStorefrontData();
        if (!cancelled) {
          applyStorefrontBundle(freshBundle);
        }
      })
      .catch(() => {
        // Ignore transient offline errors cleanly
      });

    return () => {
      cancelled = true;
    };
  }, [applyStorefrontBundle, authLoading, user, userRole]);

  // Public storefront uses 5-by-5 batch reads + 60 min cache; dashboard uses real-time listeners
  useEffect(() => {
    const canManage = userRole === 'owner' || userRole === 'admin';
    if (route === 'dashboard' && canManage) {
      const unsubPerfumes = subscribePerfumes(
        (items) => {
          setFirestorePerfumes(items);
          setDiscountedPerfumes(items.filter((p) => hasBeforeAfterDiscount(p)));
          setRegularPerfumes(items.filter((p) => !hasBeforeAfterDiscount(p)));
          setHeroPerfumes(items);
          setHasMoreDiscounts(false);
          setHasMoreRegularPerfumes(false);
          writeStoreCache({ perfumes: items });
          setLoadingCatalog(false);
        },
        () => setLoadingCatalog(false)
      );
      const unsubCategories = subscribeCategories((items) => {
        setFirestoreCategories(items);
        writeStoreCache({ categories: items });
      });
      const unsubOffers = subscribeOffers((items) => {
        setFirestoreOffers(items);
        writeStoreCache({ offers: items });
      });
      const unsubShipping = subscribeShippingRates((items) => {
        setFirestoreShippingRates(items);
        writeStoreCache({ shippingRates: items });
      });
      const unsubReviews = subscribeReviews(userRole === 'owner', (items) => {
        setFirestoreReviews(items);
      });
      const unsubFaqs = subscribeFaqs((items) => {
        setFirestoreFaqs(items);
        writeStoreCache({ faqs: items });
      });
      const unsubSettings = subscribeSettings((data) => {
        setFirestoreSettings(data);
        writeStoreCache({ settings: data });
      });

      return () => {
        unsubPerfumes();
        unsubCategories();
        unsubOffers();
        unsubShipping();
        unsubReviews();
        unsubFaqs();
        unsubSettings();
      };
    }

    const cached = readStoreCache();
    if (
      cached &&
      cached.discountedPerfumes &&
      cached.regularPerfumes &&
      cached.categories &&
      cached.offers &&
      cached.shippingRates &&
      cached.reviews &&
      cached.faqs
    ) {
      setFirestorePerfumes(cached.perfumes ?? null);
      setDiscountedPerfumes(cached.discountedPerfumes);
      setHasMoreDiscounts(Boolean(cached.hasMoreDiscounts));
      setLastDiscountId(cached.lastDiscountId ?? null);
      setRegularPerfumes(cached.regularPerfumes);
      setHasMoreRegularPerfumes(Boolean(cached.hasMoreRegularPerfumes));
      setLastRegularPerfumeId(cached.lastRegularPerfumeId ?? null);
      setHeroPerfumes(cached.heroPerfumes ?? null);
      setFirestoreCategories(cached.categories);
      setFirestoreOffers(cached.offers);
      setFirestoreShippingRates(cached.shippingRates);
      setFirestoreReviews(cached.reviews);
      setHasMoreReviews(Boolean(cached.hasMoreReviews && cached.reviews.length > 0));
      setLastReviewId(cached.lastReviewId ?? null);
      setFirestoreFaqs(cached.faqs);
      if (cached.settings !== undefined) {
        setFirestoreSettings(cached.settings);
      }
      setLoadingCatalog(false);
      return;
    }

    let cancelled = false;
    fetchPublicStorefrontData()
      .then((bundle) => {
        if (cancelled) return;
        applyStorefrontBundle(bundle);
      })
      .catch(() => {
        // Fallback to defaultCatalog safely if offline or empty
      })
      .finally(() => {
        if (!cancelled) setLoadingCatalog(false);
      });

    return () => {
      cancelled = true;
    };
  }, [applyStorefrontBundle, route, userRole]);

  const activePerfumes = useMemo(
    () =>
      mergeUniquePerfumes(
        firestorePerfumes || [],
        [...(discountedPerfumes || []), ...(regularPerfumes || []), ...(heroPerfumes || [])]
      ),
    [discountedPerfumes, firestorePerfumes, heroPerfumes, regularPerfumes]
  );

  const activeDiscountedPerfumes = useMemo(
    () => discountedPerfumes || [],
    [discountedPerfumes]
  );

  const activeRegularPerfumes = useMemo(
    () => regularPerfumes || [],
    [regularPerfumes]
  );

  const activeHeroPerfumes = useMemo(() => {
    if (heroPerfumes && heroPerfumes.length > 0) {
      return mergeUniquePerfumes(heroPerfumes, activePerfumes);
    }
    return activePerfumes;
  }, [activePerfumes, heroPerfumes]);

  const activeCategories = useMemo(
    () => firestoreCategories || [],
    [firestoreCategories]
  );

  const activeOffers = useMemo(() => firestoreOffers || [], [firestoreOffers]);

  const activeShippingRates = useMemo(
    () => firestoreShippingRates || [],
    [firestoreShippingRates]
  );

  const activeReviews = useMemo(() => firestoreReviews || [], [firestoreReviews]);

  const activeFaqs = useMemo(() => firestoreFaqs || [], [firestoreFaqs]);

  const activeSettings = useMemo(
    () => firestoreSettings || DEFAULT_STORE_SETTINGS,
    [firestoreSettings]
  );

  const canAccessDashboard = userRole === 'owner' || userRole === 'admin';

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  const handleAddToCart = useCallback(
    (perfume: Perfume, variantLabel: string, unitPrice: number) => {
      const itemKey = `${perfume.id}::${variantLabel}`;
      setCartItems((prev) => {
        const existingIndex = prev.findIndex((i) => i.key === itemKey);
        if (existingIndex >= 0) {
          const updated = [...prev];
          updated[existingIndex] = {
            ...updated[existingIndex],
            quantity: Math.min(20, updated[existingIndex].quantity + 1),
          };
          return updated;
        }
        return [
          ...prev,
          {
            key: itemKey,
            itemType: 'perfume',
            itemId: perfume.id,
            name: perfume.name,
            variantLabel,
            concentration: perfume.concentration,
            unitPrice,
            imageUrl: perfume.imageUrl,
            quantity: 1,
          },
        ];
      });
    },
    []
  );

  const handleUpdateCartQuantity = useCallback((itemKey: string, nextQty: number) => {
    if (nextQty <= 0) {
      setCartItems((prev) => prev.filter((item) => item.key !== itemKey));
      return;
    }
    setCartItems((prev) =>
      prev.map((item) =>
        item.key === itemKey ? { ...item, quantity: Math.min(20, nextQty) } : item
      )
    );
  }, []);

  const handleRemoveCartItem = useCallback((itemKey: string) => {
    setCartItems((prev) => prev.filter((item) => item.key !== itemKey));
  }, []);

  const handleClearCart = useCallback(() => {
    setCartItems([]);
  }, []);

  const navigate = useCallback((target: AppRoute, hashOrQuery?: string) => {
    const nextPath =
      target === 'dashboard' ? '/dashboard' : target === 'auth' ? '/auth' : '/';
    const suffix = hashOrQuery || '';
    if (window.location.pathname + window.location.search !== nextPath + suffix) {
      window.history.pushState({}, '', nextPath + suffix);
    }
    setRoute(target);
    if (target === 'auth') {
      setAuthMode(getAuthModeFromSearch(suffix.startsWith('?') ? suffix : ''));
    }

    if (target === 'home') {
      if (suffix.startsWith('#')) {
        setForceUnlockSections(true);
        setTimeout(() => {
          const el = document.querySelector(suffix);
          el?.scrollIntoView({ behavior: 'smooth' });
        }, 80);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleOpenDashboard = useCallback(() => navigate('dashboard'), [navigate]);
  const handleOpenAuth = useCallback(
    (mode: 'login' | 'signup' = 'login') => {
      setAuthMode(mode);
      navigate('auth', mode === 'signup' ? '?mode=signup' : '');
    },
    [navigate]
  );
  const handleSignOut = useCallback(async () => {
    await signOut(auth);
  }, []);
  const handleBackToStore = useCallback(() => navigate('home'), [navigate]);
  const handleOpenCart = useCallback(() => setIsCartOpen(true), []);
  const handleCloseCart = useCallback(() => setIsCartOpen(false), []);
  const handleBrowsePerfumes = useCallback(() => navigate('home', '#perfumes'), [navigate]);

  // Load next 5 discounted perfumes when user reaches card #4
  const handleLoadMoreDiscounts = useCallback(async () => {
    if (loadingMoreDiscounts || !hasMoreDiscounts || !lastDiscountId) return;
    setLoadingMoreDiscounts(true);
    try {
      const page = await fetchPerfumesPage({
        hasDiscount: true,
        afterId: lastDiscountId,
        pageSize: PERFUMES_PAGE_SIZE,
      });
      setDiscountedPerfumes((prev) => {
        const merged = mergeUniquePerfumes(prev || [], page.perfumes);
        writeStoreCache({
          discountedPerfumes: merged,
          hasMoreDiscounts: page.hasMore,
          lastDiscountId: page.lastId ?? lastDiscountId,
        });
        return merged;
      });
      setHasMoreDiscounts(page.hasMore);
      if (page.lastId) {
        setLastDiscountId(page.lastId);
      }
    } catch {
      // Keep loaded discounted perfumes cleanly
    } finally {
      setLoadingMoreDiscounts(false);
    }
  }, [hasMoreDiscounts, lastDiscountId, loadingMoreDiscounts]);

  // Load next 5 regular perfumes (for 'الكل' or active category) when user reaches card #4
  const handleLoadMoreRegular = useCallback(
    async (category: string) => {
      if (loadingMoreRegular) return;

      if (category === 'الكل') {
        if (!hasMoreRegularPerfumes || !lastRegularPerfumeId) return;
        setLoadingMoreRegular(true);
        try {
          const page = await fetchPerfumesPage({
            hasDiscount: false,
            afterId: lastRegularPerfumeId,
            pageSize: PERFUMES_PAGE_SIZE,
          });
          setRegularPerfumes((prev) => {
            const merged = mergeUniquePerfumes(prev || [], page.perfumes);
            writeStoreCache({
              regularPerfumes: merged,
              hasMoreRegularPerfumes: page.hasMore,
              lastRegularPerfumeId: page.lastId ?? lastRegularPerfumeId,
            });
            return merged;
          });
          setHasMoreRegularPerfumes(page.hasMore);
          if (page.lastId) {
            setLastRegularPerfumeId(page.lastId);
          }
        } catch {
          // Ignore transient fetch failure
        } finally {
          setLoadingMoreRegular(false);
        }
        return;
      }

      const catCursor = loadedCategoryCursorsRef.current[category];
      if (catCursor && !catCursor.hasMore) return;

      setLoadingMoreRegular(true);
      try {
        const page = await fetchPerfumesPage({
          hasDiscount: false,
          category,
          afterId: catCursor?.lastId ?? null,
          pageSize: PERFUMES_PAGE_SIZE,
        });
        loadedCategoryCursorsRef.current[category] = {
          lastId: page.lastId,
          hasMore: page.hasMore,
        };
        setRegularPerfumes((prev) => mergeUniquePerfumes(prev || [], page.perfumes));
      } catch {
        // Ignore transient fetch failure
      } finally {
        setLoadingMoreRegular(false);
      }
    },
    [hasMoreRegularPerfumes, lastRegularPerfumeId, loadingMoreRegular]
  );

  // When a category tab is clicked, load first 5 items of that category if not loaded yet
  const handleCategorySelect = useCallback(
    async (category: string) => {
      if (category === 'الكل' || loadedCategoryCursorsRef.current[category]) {
        return;
      }
      setLoadingMoreRegular(true);
      try {
        const page = await fetchPerfumesPage({
          hasDiscount: false,
          category,
          afterId: null,
          pageSize: PERFUMES_PAGE_SIZE,
        });
        loadedCategoryCursorsRef.current[category] = {
          lastId: page.lastId,
          hasMore: page.hasMore,
        };
        setRegularPerfumes((prev) => mergeUniquePerfumes(prev || [], page.perfumes));
      } catch {
        // Ignore transient fetch failure
      } finally {
        setLoadingMoreRegular(false);
      }
    },
    []
  );

  // When visitor searches inside regular catalog, hydrate remaining regular perfumes once
  const handleSearchActive = useCallback(async () => {
    if (allRegularLoadedForSearchRef.current || !hasMoreRegularPerfumes) return;
    allRegularLoadedForSearchRef.current = true;
    setLoadingMoreRegular(true);
    try {
      const allRegular = await fetchAllRegularPerfumesForSearch();
      setRegularPerfumes((prev) => mergeUniquePerfumes(prev || [], allRegular));
      setHasMoreRegularPerfumes(false);
    } catch {
      allRegularLoadedForSearchRef.current = false;
    } finally {
      setLoadingMoreRegular(false);
    }
  }, [hasMoreRegularPerfumes]);

  const handleLoadMoreReviews = useCallback(async () => {
    if (loadingMoreReviews || !hasMoreReviews || !lastReviewId) return;
    setLoadingMoreReviews(true);
    try {
      const page = await fetchReviewsPage(lastReviewId, REVIEWS_PAGE_SIZE);
      setFirestoreReviews((prev) => {
        const base = prev || [];
        const seen = new Set(base.map((r) => r.id));
        const appended = page.reviews.filter((r) => !seen.has(r.id));
        const nextList = [...base, ...appended];
        writeStoreCache({
          reviews: nextList,
          hasMoreReviews: page.hasMore,
          lastReviewId: page.lastReviewId ?? lastReviewId,
        });
        return nextList;
      });
      setHasMoreReviews(page.hasMore);
      if (page.lastReviewId) {
        setLastReviewId(page.lastReviewId);
      }
    } catch {
      // Preserve loaded reviews safely on transient failure
    } finally {
      setLoadingMoreReviews(false);
    }
  }, [hasMoreReviews, lastReviewId, loadingMoreReviews]);

  const handleReviewSubmitted = useCallback((newReview: CustomerReview) => {
    setFirestoreReviews((prev) => {
      const nextList = [newReview, ...(prev || []).filter((r) => r.id !== newReview.id)];
      writeStoreCache({ reviews: nextList });
      return nextList;
    });
  }, []);

  const handleRefreshAuth = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) {
      setUser(null);
      setUserRole('guest');
      return;
    }
    const role = await resolveUserRole(current);
    setUser(current);
    setUserRole(role);
  }, []);

  return (
    <div dir="rtl" className="min-h-screen bg-canvas text-ink flex flex-col">
      <SeoHeadSync
        settings={activeSettings}
        perfumes={activePerfumes}
        faqs={activeFaqs}
        route={route}
      />

      <Navbar
        settings={activeSettings}
        route={route}
        user={user}
        userRole={userRole}
        cartCount={cartCount}
        onOpenCart={handleOpenCart}
        onOpenAuth={handleOpenAuth}
        onSignOut={handleSignOut}
        onNavigate={navigate}
      />

      {route === 'auth' ? (
        <Suspense fallback={<SectionLoaderFallback />}>
          <AuthPage
            settings={activeSettings}
            user={user}
            userRole={userRole}
            authLoading={authLoading}
            initialMode={authMode}
            onNavigate={navigate}
            onRefreshAuth={handleRefreshAuth}
          />
        </Suspense>
      ) : route === 'dashboard' ? (
        <Suspense fallback={<SectionLoaderFallback />}>
          <AdminDashboard
            perfumes={activePerfumes}
            categories={activeCategories}
            offers={activeOffers}
            shippingRates={activeShippingRates}
            reviews={activeReviews}
            faqs={activeFaqs}
            settings={activeSettings}
            user={user}
            userRole={userRole}
            authLoading={authLoading}
            onBackToStore={handleBackToStore}
            onOpenAuth={() => handleOpenAuth('login')}
          />
        </Suspense>
      ) : (
        <main className="flex-1">
          <HeroSection
            settings={activeSettings}
            perfumes={activeHeroPerfumes}
            shippingRates={activeShippingRates}
            onAddToCart={handleAddToCart}
            onOpenCart={handleOpenCart}
          />

          <DeferredSection
            anchorId="discounts"
            minHeight={360}
            scrollThresholdPx={100}
            forceLoad={forceUnlockSections}
          >
            <Suspense fallback={<SectionLoaderFallback />}>
              <DiscountsSwiperSection
                perfumes={activeDiscountedPerfumes}
                shippingRates={activeShippingRates}
                settings={activeSettings}
                loading={loadingCatalog && discountedPerfumes === null}
                hasMore={hasMoreDiscounts}
                loadingMore={loadingMoreDiscounts}
                onLoadMore={handleLoadMoreDiscounts}
                onAddToCart={handleAddToCart}
                onOpenCart={handleOpenCart}
              />
            </Suspense>
          </DeferredSection>

          <DeferredSection
            anchorId="perfumes"
            minHeight={420}
            scrollThresholdPx={100}
            forceLoad={forceUnlockSections}
          >
            <Suspense fallback={<SectionLoaderFallback />}>
              <PerfumesCatalog
                perfumes={activeRegularPerfumes}
                categories={activeCategories}
                shippingRates={activeShippingRates}
                settings={activeSettings}
                loading={loadingCatalog && regularPerfumes === null}
                hasMore={hasMoreRegularPerfumes}
                loadingMore={loadingMoreRegular}
                onLoadMore={handleLoadMoreRegular}
                onCategorySelect={handleCategorySelect}
                onSearchActive={handleSearchActive}
                onAddToCart={handleAddToCart}
                onOpenCart={handleOpenCart}
              />
            </Suspense>
          </DeferredSection>

          <DeferredSection
            anchorId="offers"
            minHeight={360}
            scrollThresholdPx={100}
            forceLoad={forceUnlockSections}
          >
            <Suspense fallback={<SectionLoaderFallback />}>
              <OffersAndFeatures
                offers={activeOffers}
                settings={activeSettings}
                loading={loadingCatalog && firestoreOffers === null}
              />
            </Suspense>
          </DeferredSection>

          <DeferredSection
            anchorId="reviews"
            minHeight={360}
            scrollThresholdPx={100}
            forceLoad={forceUnlockSections}
          >
            <Suspense fallback={<SectionLoaderFallback />}>
              <ReviewsSection
                reviews={activeReviews}
                hasMoreReviews={hasMoreReviews}
                loadingMoreReviews={loadingMoreReviews}
                onLoadMoreReviews={handleLoadMoreReviews}
                perfumes={activePerfumes}
                settings={activeSettings}
                user={user}
                userRole={userRole}
                onOpenAuth={() => handleOpenAuth('login')}
                onReviewSubmitted={handleReviewSubmitted}
              />
            </Suspense>
          </DeferredSection>

          <DeferredSection
            anchorId="shipping"
            minHeight={320}
            scrollThresholdPx={100}
            forceLoad={forceUnlockSections}
          >
            <Suspense fallback={<SectionLoaderFallback />}>
              <ShippingRatesSection
                shippingRates={activeShippingRates}
                settings={activeSettings}
              />
            </Suspense>
          </DeferredSection>

          <DeferredSection
            anchorId="faq"
            minHeight={320}
            scrollThresholdPx={100}
            forceLoad={forceUnlockSections}
          >
            <Suspense fallback={<SectionLoaderFallback />}>
              <FaqSection faqs={activeFaqs} />
            </Suspense>
          </DeferredSection>

          <DeferredSection
            anchorId="contact"
            minHeight={360}
            scrollThresholdPx={100}
            forceLoad={forceUnlockSections}
          >
            <Suspense fallback={<SectionLoaderFallback />}>
              <ContactAndFooter
                settings={activeSettings}
                categories={activeCategories}
                shippingRates={activeShippingRates}
                canAccessDashboard={canAccessDashboard}
                isSignedIn={Boolean(user)}
                onOpenDashboard={handleOpenDashboard}
                onOpenAuth={() => handleOpenAuth('login')}
              />
            </Suspense>
          </DeferredSection>
        </main>
      )}

      {isCartOpen && (
        <Suspense fallback={null}>
          <CartDrawer
            isOpen={isCartOpen}
            items={cartItems}
            shippingRates={activeShippingRates}
            settings={activeSettings}
            onClose={handleCloseCart}
            onUpdateQuantity={handleUpdateCartQuantity}
            onRemoveItem={handleRemoveCartItem}
            onClearCart={handleClearCart}
            onBrowsePerfumes={handleBrowsePerfumes}
          />
        </Suspense>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ElGhazalApp />
    </ErrorBoundary>
  );
}
