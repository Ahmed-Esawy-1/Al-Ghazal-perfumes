import { ChevronLeft, ChevronRight } from 'lucide-react';
import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { hasBeforeAfterDiscount } from '../../lib/store/perfumeHelpers';
import { useHorizontalScrollState } from '../../lib/utils/useHorizontalScrollState';
import {
  Perfume,
  PerfumeVariant,
  ShippingRate,
  StoreSettings,
} from '../../types/store';
import { LoadingSpinner } from '../shared/LoadingSpinner';
import { PerfumeCard } from './PerfumeCard';
import { PerfumeDetailsModal } from './PerfumeDetailsModal';

interface DiscountsSwiperSectionProps {
  perfumes: Perfume[];
  shippingRates: ShippingRate[];
  settings: StoreSettings;
  loading: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  onAddToCart: (perfume: Perfume, variantLabel: string, unitPrice: number) => void;
  onOpenCart: () => void;
}

const CARD_WIDTH_CLASSES =
  'w-[calc(50%-6px)] sm:w-[calc(33.333%-11px)] lg:w-[calc(25%-15px)] shrink-0';

export const DiscountsSwiperSection = memo(function DiscountsSwiperSection({
  perfumes,
  shippingRates,
  settings,
  loading,
  hasMore,
  loadingMore,
  onLoadMore,
  onAddToCart,
  onOpenCart,
}: DiscountsSwiperSectionProps) {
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

  const discountedPerfumes = useMemo(
    () => perfumes.filter((p) => hasBeforeAfterDiscount(p)),
    [perfumes]
  );

  const { canPrev, canNext } = useHorizontalScrollState(
    trackRef,
    discountedPerfumes.length,
    hasMore
  );

  const triggerIndex = Math.max(0, discountedPerfumes.length - 2);

  const setBeforeLastRef = useCallback((el: HTMLElement | null) => {
    beforeLastCardRef.current = el;
  }, []);

  useEffect(() => {
    const rootEl = trackRef.current;
    const targetCard = beforeLastCardRef.current;
    if (!rootEl || !targetCard || !hasMore || loadingMore || loading) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          onLoadMore();
        }
      },
      { root: rootEl, rootMargin: '0px 80px 0px 80px', threshold: 0.15 }
    );

    observer.observe(targetCard);
    return () => observer.disconnect();
  }, [discountedPerfumes.length, hasMore, loading, loadingMore, onLoadMore]);

  const activeShippingRates = useMemo(
    () =>
      [...shippingRates]
        .filter((r) => r.isActive)
        .sort((a, b) => a.governorate.localeCompare(b.governorate, 'ar')),
    [shippingRates]
  );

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

  const handleOpenDetails = useCallback((perfume: Perfume) => {
    if (dragStateRef.current.moved) return;
    setActivePerfume(perfume);
  }, []);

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

  if (!loading && discountedPerfumes.length === 0) {
    return null;
  }

  return (
    <section
      id="discounts"
      className="py-14 lg:py-20 border-b border-border bg-surface-alt/35"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 sm:space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-medium text-accent tabular-nums">
              <span>تخفيضات حصرية</span>
              {discountedPerfumes.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {discountedPerfumes.length}
                    {hasMore ? '+' : ''} عطور بخصم مباشر
                  </span>
                </>
              )}
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-ink">
              الخصومات وأسعار التوفير
            </h2>
            <p className="text-sm sm:text-base text-ink-muted leading-relaxed">
              اضغط على أي عطر لعرض كامل التفاصيل والأحجام، واسحب أفقياً لعرض باقي العطور تلقائياً.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div
              className="flex items-center gap-1.5"
              role="group"
              aria-label="التنقل بين الخصومات"
            >
              <button
                type="button"
                onClick={() => scrollSwiper('prev')}
                disabled={!canPrev}
                aria-label="الخصومات السابقة"
                className="w-10 h-10 rounded-lg border border-border bg-surface text-ink hover:bg-surface-alt inline-flex items-center justify-center transition-colors disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-surface"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollSwiper('next')}
                disabled={!canNext}
                aria-label="الخصومات التالية"
                className="w-10 h-10 rounded-lg border border-border bg-surface text-ink hover:bg-surface-alt inline-flex items-center justify-center transition-colors disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-surface"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <LoadingSpinner label="جاري تحميل الخصومات..." minHeightClass="min-h-[260px]" />
        ) : (
          <div
            ref={trackRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseEnd}
            onMouseLeave={handleMouseEnd}
            role="region"
            aria-label="سويبر العطور المخفضة"
            className="flex items-stretch gap-3 sm:gap-4 lg:gap-5 overflow-x-auto pb-2 cursor-grab active:cursor-grabbing select-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {discountedPerfumes.map((perfume, idx) => (
              <PerfumeCard
                key={perfume.id}
                perfume={perfume}
                settings={settings}
                cardRef={idx === triggerIndex ? setBeforeLastRef : undefined}
                selectedVariantLabel={selectedVariantByPerfume[perfume.id]}
                justAddedKey={justAddedKey}
                preferDiscountedDefault
                priority={idx < 4}
                className={CARD_WIDTH_CLASSES}
                onAddToCart={handleAddVariantToCart}
                onOpenDetails={handleOpenDetails}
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
        preferDiscountedDefault
        onClose={() => setActivePerfume(null)}
        onSelectRateId={setSelectedRateId}
        onSelectVariant={handleSelectVariant}
        onAddToCartAndOpenDrawer={handleAddFromModal}
      />
    </section>
  );
});
