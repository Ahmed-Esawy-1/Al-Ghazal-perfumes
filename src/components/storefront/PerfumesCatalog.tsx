import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { hasBeforeAfterDiscount } from '../../lib/store/perfumeHelpers';
import { smartSearchScore } from '../../lib/store/smartSearch';
import { useHorizontalScrollState } from '../../lib/utils/useHorizontalScrollState';
import {
  Category,
  Perfume,
  PerfumeVariant,
  ShippingRate,
  StoreSettings,
} from '../../types/store';
import { LoadingSpinner } from '../shared/LoadingSpinner';
import { PerfumeCard } from './PerfumeCard';
import { PerfumeDetailsModal } from './PerfumeDetailsModal';

interface PerfumesCatalogProps {
  perfumes: Perfume[];
  categories: Category[];
  shippingRates: ShippingRate[];
  settings: StoreSettings;
  loading: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: (activeCategory: string) => void;
  onCategorySelect?: (category: string) => void;
  onSearchActive?: () => void;
  onAddToCart: (perfume: Perfume, variantLabel: string, unitPrice: number) => void;
  onOpenCart: () => void;
}

const CARD_WIDTH_CLASSES =
  'w-[calc(50%-6px)] sm:w-[calc(33.333%-11px)] lg:w-[calc(25%-15px)] shrink-0';

export const PerfumesCatalog = memo(function PerfumesCatalog({
  perfumes,
  categories: categoryItems,
  shippingRates,
  settings,
  loading,
  hasMore,
  loadingMore,
  onLoadMore,
  onCategorySelect,
  onSearchActive,
  onAddToCart,
  onOpenCart,
}: PerfumesCatalogProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('الكل');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [activePerfume, setActivePerfume] = useState<Perfume | null>(null);
  const [selectedRateId, setSelectedRateId] = useState<string>('');
  const [selectedVariantByPerfume, setSelectedVariantByPerfume] = useState<
    Record<string, string>
  >({});
  const [justAddedKey, setJustAddedKey] = useState<string | null>(null);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const beforeLastCardRef = useRef<HTMLElement | null>(null);
  const dragStateRef = useRef<{
    isDown: boolean;
    startX: number;
    scrollLeft: number;
    moved: boolean;
  }>({ isDown: false, startX: 0, scrollLeft: 0, moved: false });

  const regularPerfumes = useMemo(
    () => perfumes.filter((p) => !hasBeforeAfterDiscount(p)),
    [perfumes]
  );

  const activeShippingRates = useMemo(
    () =>
      [...shippingRates]
        .filter((r) => r.isActive)
        .sort((a, b) => a.governorate.localeCompare(b.governorate, 'ar')),
    [shippingRates]
  );

  const categories = useMemo(() => {
    const dynamic = new Set<string>(['الكل']);
    categoryItems.forEach((c) => {
      if (c.name) dynamic.add(c.name);
    });
    regularPerfumes.forEach((p) => {
      if (p.category) dynamic.add(p.category);
    });
    return Array.from(dynamic);
  }, [categoryItems, regularPerfumes]);

  const effectiveCategory = categories.includes(selectedCategory)
    ? selectedCategory
    : 'الكل';

  const filteredPerfumes = useMemo(() => {
    const query = searchTerm.trim();
    const categoryFiltered = regularPerfumes.filter((perfume) => {
      return (
        effectiveCategory === 'الكل' || perfume.category === effectiveCategory
      );
    });

    if (!query) return categoryFiltered;

    return categoryFiltered
      .map((perfume) => ({
        perfume,
        score: smartSearchScore(query, [
          perfume.name,
          perfume.category,
          perfume.notes,
          perfume.description,
          perfume.concentration,
          perfume.size,
        ]),
      }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((item) => item.perfume);
  }, [regularPerfumes, effectiveCategory, searchTerm]);

  const { canPrev, canNext } = useHorizontalScrollState(
    trackRef,
    filteredPerfumes.length,
    hasMore
  );

  const triggerIndex = Math.max(0, filteredPerfumes.length - 2);

  const setBeforeLastRef = useCallback((el: HTMLElement | null) => {
    beforeLastCardRef.current = el;
  }, []);

  useEffect(() => {
    const rootEl = trackRef.current;
    const targetCard = beforeLastCardRef.current;
    if (
      !rootEl ||
      !targetCard ||
      !hasMore ||
      loadingMore ||
      loading ||
      searchTerm.trim().length > 0
    ) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          onLoadMore(effectiveCategory);
        }
      },
      { root: rootEl, rootMargin: '0px 80px 0px 80px', threshold: 0.15 }
    );

    observer.observe(targetCard);
    return () => observer.disconnect();
  }, [
    effectiveCategory,
    filteredPerfumes.length,
    hasMore,
    loading,
    loadingMore,
    onLoadMore,
    searchTerm,
  ]);

  const handleSelectVariant = useCallback(
    (perfumeId: string, variantLabel: string) => {
      setSelectedVariantByPerfume((prev) => ({
        ...prev,
        [perfumeId]: variantLabel,
      }));
    },
    []
  );

  const handleAddVariantToCart = useCallback(
    (perfume: Perfume, variant: PerfumeVariant) => {
      onAddToCart(perfume, variant.label, variant.price);
      const feedbackKey = `${perfume.id}::${variant.label}`;
      setJustAddedKey(feedbackKey);
      window.setTimeout(() => {
        setJustAddedKey((curr) => (curr === feedbackKey ? null : curr));
      }, 1500);
    },
    [onAddToCart]
  );

  const handleAddFromModal = useCallback(
    (perfume: Perfume, variant: PerfumeVariant) => {
      handleAddVariantToCart(perfume, variant);
      setActivePerfume(null);
      onOpenCart();
    },
    [handleAddVariantToCart, onOpenCart]
  );

  const handleOpenPerfume = useCallback((perfume: Perfume) => {
    if (dragStateRef.current.moved) return;
    setActivePerfume(perfume);
  }, []);

  const handleCloseModal = useCallback(() => {
    setActivePerfume(null);
  }, []);

  const handleResetFilters = useCallback(() => {
    setSelectedCategory('الكل');
    setSearchTerm('');
  }, []);

  const handleCategoryClick = useCallback(
    (category: string) => {
      setSelectedCategory(category);
      trackRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
      onCategorySelect?.(category);
    },
    [onCategorySelect]
  );

  const handleSearchChange = useCallback(
    (value: string) => {
      setSearchTerm(value);
      if (value.trim().length > 0) {
        onSearchActive?.();
      }
    },
    [onSearchActive]
  );

  const scrollSwiper = useCallback((direction: 'next' | 'prev') => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(260, Math.round(el.clientWidth * 0.78));
    el.scrollBy({
      left: direction === 'next' ? -step : step,
      behavior: 'smooth',
    });
  }, []);

  const handleMouseDown = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, select')) return;
    const el = trackRef.current;
    if (!el) return;
    dragStateRef.current = {
      isDown: true,
      startX: e.pageX,
      scrollLeft: el.scrollLeft,
      moved: false,
    };
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    const el = trackRef.current;
    if (!state.isDown || !el) return;
    const dx = e.pageX - state.startX;
    if (Math.abs(dx) > 5) state.moved = true;
    el.scrollLeft = state.scrollLeft - dx;
  }, []);

  const handleMouseEnd = useCallback(() => {
    dragStateRef.current.isDown = false;
    window.setTimeout(() => {
      dragStateRef.current.moved = false;
    }, 60);
  }, []);

  if (!loading && regularPerfumes.length === 0 && !loadingMore) {
    return null;
  }

  return (
    <section id="perfumes" className="py-14 lg:py-22 border-b border-border bg-canvas">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Section Heading & Controls */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium text-accent">
              مجموعة {settings.brandName} المختارة
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-ink">
              تشكيلة العطور الفاخرة
            </h2>
            <p className="text-sm sm:text-base text-ink-muted leading-relaxed">
              اضغط على أي عطر لفتح كافة التفاصيل والأحجام، واسحب أفقياً لتحميل باقي التشكيلة تلقائياً.
            </p>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 w-full lg:w-auto">
            <div className="relative flex-1 lg:w-72">
              <Search
                className="w-4 h-4 text-ink-muted absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="perfume-search" className="sr-only">
                ابحث عن عطر
              </label>
              <input
                id="perfume-search"
                type="search"
                value={searchTerm}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="ابحث باسم العطر أو النوتة..."
                className="w-full pr-10 pl-4 py-2.5 rounded-lg border border-border bg-surface text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent"
              />
            </div>

            <div
              className="flex items-center gap-1.5 shrink-0"
              role="group"
              aria-label="التنقل بين العطور"
            >
              <button
                type="button"
                onClick={() => scrollSwiper('prev')}
                disabled={!canPrev}
                aria-label="العطور السابقة"
                className="w-10 h-10 rounded-lg border border-border bg-surface text-ink hover:bg-surface-alt inline-flex items-center justify-center transition-colors disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-surface"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollSwiper('next')}
                disabled={!canNext}
                aria-label="العطور التالية"
                className="w-10 h-10 rounded-lg border border-border bg-surface text-ink hover:bg-surface-alt inline-flex items-center justify-center transition-colors disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-surface"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Category Filter Segmented Control */}
        <div
          role="tablist"
          aria-label="تصنيفات العطور"
          className="flex items-center gap-2 overflow-x-auto border-b border-border pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {categories.map((category) => {
            const isActive = effectiveCategory === category;
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleCategoryClick(category)}
                className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
                  isActive
                    ? 'bg-ink text-surface'
                    : 'bg-surface border border-border text-ink-muted hover:text-ink hover:bg-surface-alt'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>

        {/* Horizontal Swiper Products Carousel */}
        {loading ? (
          <LoadingSpinner label="جاري تحميل العطور..." minHeightClass="min-h-[260px]" />
        ) : filteredPerfumes.length === 0 && loadingMore ? (
          <LoadingSpinner label="جاري تحميل المزيد من العطور..." minHeightClass="min-h-[260px]" />
        ) : filteredPerfumes.length === 0 ? (
          <div className="rounded-xl border border-border bg-surface p-12 text-center space-y-3">
            <h3 className="font-display text-2xl font-bold text-ink">
              لا توجد عطور مطابقة لبحثك
            </h3>
            <p className="text-sm text-ink-muted">
              جرّب تغيير كلمة البحث أو اختيار تصنيف آخر لعرض جميع عطور {settings.brandName}.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-5 py-2.5 rounded-lg bg-accent text-accent-contrast text-sm font-medium hover:bg-accent-hover transition-colors"
            >
              عرض جميع العطور
            </button>
          </div>
        ) : (
          <div
            ref={trackRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseEnd}
            onMouseLeave={handleMouseEnd}
            role="region"
            aria-label="سويبر تشكيلة العطور"
            className="flex items-stretch gap-3 sm:gap-4 lg:gap-5 overflow-x-auto pb-2 cursor-grab active:cursor-grabbing select-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {filteredPerfumes.map((perfume, idx) => (
              <PerfumeCard
                key={perfume.id}
                perfume={perfume}
                settings={settings}
                cardRef={idx === triggerIndex ? setBeforeLastRef : undefined}
                selectedVariantLabel={selectedVariantByPerfume[perfume.id]}
                justAddedKey={justAddedKey}
                priority={idx < 4}
                className={CARD_WIDTH_CLASSES}
                onAddToCart={handleAddVariantToCart}
                onOpenDetails={handleOpenPerfume}
              />
            ))}
          </div>
        )}
      </div>

      <PerfumeDetailsModal
        perfume={activePerfume}
        settings={settings}
        activeShippingRates={activeShippingRates}
        selectedRateId={selectedRateId}
        selectedVariantLabel={
          activePerfume ? selectedVariantByPerfume[activePerfume.id] : undefined
        }
        onClose={handleCloseModal}
        onSelectRateId={setSelectedRateId}
        onSelectVariant={handleSelectVariant}
        onAddToCartAndOpenDrawer={handleAddFromModal}
      />
    </section>
  );
});
