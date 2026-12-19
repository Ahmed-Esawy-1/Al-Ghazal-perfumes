import { ArrowDownLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  getDiscountSummary,
  getPreferredDefaultVariant,
  hasBeforeAfterDiscount,
} from '../../lib/store/perfumeHelpers';
import { formatEgpPrice } from '../../lib/store/whatsapp';
import {
  Perfume,
  PerfumeVariant,
  ShippingRate,
  StoreSettings,
} from '../../types/store';
import { preloadImageUrl, ResilientImage } from '../shared/ResilientImage';
import { PerfumeDetailsModal } from './PerfumeDetailsModal';

interface HeroSectionProps {
  settings: StoreSettings;
  perfumes: Perfume[];
  shippingRates: ShippingRate[];
  onAddToCart: (perfume: Perfume, variantLabel: string, unitPrice: number) => void;
  onOpenCart: () => void;
}

export const HeroSection = memo(function HeroSection({
  settings,
  perfumes,
  shippingRates,
  onAddToCart,
  onOpenCart,
}: HeroSectionProps) {
  const reduceMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [modalPerfume, setModalPerfume] = useState<Perfume | null>(null);
  const [selectedRateId, setSelectedRateId] = useState('');
  const [selectedVariantByPerfume, setSelectedVariantByPerfume] = useState<
    Record<string, string>
  >({});

  const heroPerfumes = useMemo(() => {
    const selectedIds = settings.heroPerfumeIds || [];
    if (selectedIds.length > 0) {
      const byId = new Map(perfumes.map((p) => [p.id, p]));
      const ordered = selectedIds
        .map((id) => byId.get(id))
        .filter((p): p is Perfume => Boolean(p));
      if (ordered.length > 0) return ordered;
    }
    const featured = perfumes.filter((p) => p.isFeatured).slice(0, 6);
    if (featured.length > 0) return featured;
    return perfumes.slice(0, 4);
  }, [perfumes, settings.heroPerfumeIds]);

  const safeIndex = heroPerfumes.length > 0 ? activeIndex % heroPerfumes.length : 0;
  const activeItem = heroPerfumes[safeIndex] || null;

  useEffect(() => {
    heroPerfumes.forEach((item) => {
      if (item.imageUrl) {
        preloadImageUrl(item.imageUrl, 720);
      }
    });
  }, [heroPerfumes]);

  useEffect(() => {
    if (reduceMotion || paused || heroPerfumes.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % heroPerfumes.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [heroPerfumes.length, paused, reduceMotion]);

  const activeShippingRates = useMemo(
    () =>
      [...shippingRates]
        .filter((r) => r.isActive)
        .sort((a, b) => a.governorate.localeCompare(b.governorate, 'ar')),
    [shippingRates]
  );

  const prevSlide = useCallback(() => {
    if (heroPerfumes.length <= 1) return;
    setActiveIndex(
      (prev) => (prev - 1 + heroPerfumes.length) % heroPerfumes.length
    );
  }, [heroPerfumes.length]);

  const nextSlide = useCallback(() => {
    if (heroPerfumes.length <= 1) return;
    setActiveIndex((prev) => (prev + 1) % heroPerfumes.length);
  }, [heroPerfumes.length]);

  const handleSelectVariant = useCallback(
    (perfumeId: string, variantLabel: string) => {
      setSelectedVariantByPerfume((prev) => ({
        ...prev,
        [perfumeId]: variantLabel,
      }));
    },
    []
  );

  const handleAddFromModal = useCallback(
    (perfume: Perfume, variant: PerfumeVariant) => {
      onAddToCart(perfume, variant.label, variant.price);
      setModalPerfume(null);
      onOpenCart();
    },
    [onAddToCart, onOpenCart]
  );

  const activeVariant = activeItem
    ? getPreferredDefaultVariant(
        activeItem,
        selectedVariantByPerfume[activeItem.id],
        hasBeforeAfterDiscount(activeItem)
      )
    : null;
  const activeDiscount = activeVariant
    ? getDiscountSummary(activeVariant.price, activeVariant.originalPrice)
    : null;

  return (
    <>
      <section className="border-b border-border bg-canvas overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Minimal Editorial Copy */}
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="lg:col-span-6 space-y-6"
            >
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-bold leading-[1.2] text-ink">
                {settings.heroTitle}
              </h1>

              <p className="text-base sm:text-lg text-ink-muted leading-relaxed max-w-xl">
                {settings.heroSubtitle}
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <a
                  href="#perfumes"
                  className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-lg bg-accent text-accent-contrast text-sm sm:text-base font-medium hover:bg-accent-hover transition-colors whitespace-nowrap shrink-0 min-h-[48px]"
                >
                  <span>تصفح التشكيلة</span>
                  <ArrowDownLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                </a>
                <a
                  href="#discounts"
                  className="inline-flex items-center justify-center px-6 py-3.5 rounded-lg border border-border bg-surface text-ink text-sm sm:text-base font-medium hover:border-accent/60 transition-colors whitespace-nowrap shrink-0 min-h-[48px]"
                >
                  <span>الخصومات الحالية</span>
                </a>
              </div>
            </motion.div>

            {/* Interactive Perfume Carousel Card */}
            <div
              className="lg:col-span-6"
              onMouseEnter={() => setPaused(true)}
              onMouseLeave={() => setPaused(false)}
            >
              {activeItem && activeVariant ? (
                <div className="rounded-xl border border-border bg-surface p-3 sm:p-4">
                  <button
                    type="button"
                    onClick={() => setModalPerfume(activeItem)}
                    aria-label={`عرض تفاصيل عطر ${activeItem.name}`}
                    className="group w-full text-right block focus-visible:outline-2 focus-visible:outline-accent rounded-lg"
                  >
                    <div className="relative aspect-[4/3] sm:aspect-[5/4] w-full overflow-hidden rounded-lg bg-white border border-border/60 p-4 sm:p-6 flex items-center justify-center">
                      <motion.div
                        key={activeItem.id}
                        initial={reduceMotion ? false : { opacity: 0.45 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.2 }}
                        className="w-full h-full flex items-center justify-center"
                      >
                        <ResilientImage
                          src={activeItem.imageUrl}
                          alt={activeItem.name}
                          fallbackLabel={activeItem.name}
                          priority
                          deferUntilVisible={false}
                          targetWidth={720}
                          className="w-full h-full object-contain object-center transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      </motion.div>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-3 min-h-[48px]">
                      <div className="min-w-0 flex-1">
                        <h2 className="text-base sm:text-lg font-bold text-ink truncate leading-6 h-6 group-hover:text-accent transition-colors">
                          {activeItem.name}
                        </h2>
                        <div className="mt-1 flex items-center gap-x-2 text-xs text-ink-muted tabular-nums whitespace-nowrap overflow-hidden h-4 leading-4">
                          <span className="truncate">{activeItem.category}</span>
                          <span aria-hidden="true" className="shrink-0">·</span>
                          <span className="truncate">{activeVariant.label}</span>
                          {activeDiscount && (
                            <>
                              <span aria-hidden="true" className="shrink-0">·</span>
                              <span className="text-accent font-bold shrink-0">
                                خصم {activeDiscount.percent}%
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="text-left shrink-0 tabular-nums min-h-[44px] flex flex-col justify-center">
                        <div className="text-sm sm:text-base font-bold text-ink leading-5">
                          {formatEgpPrice(activeVariant.price)}
                        </div>
                        <div className="text-[11px] leading-4 h-4 text-ink-muted line-through">
                          {activeVariant.originalPrice != null &&
                          activeVariant.originalPrice > activeVariant.price ? (
                            formatEgpPrice(activeVariant.originalPrice)
                          ) : (
                            <span aria-hidden="true" className="invisible select-none">
                              0
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </button>

                  {heroPerfumes.length > 1 && (
                    <div className="mt-3 pt-3 border-t border-border/70 flex items-center justify-between gap-3">
                      <div className="flex-1 flex items-center gap-1.5" aria-label="اختيار شريحة العطر">
                        {heroPerfumes.map((item, idx) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setActiveIndex(idx)}
                            aria-label={`عرض ${item.name}`}
                            className={`h-1.5 flex-1 rounded-full transition-colors ${
                              idx === safeIndex
                                ? 'bg-accent'
                                : 'bg-border hover:bg-ink-muted/40'
                            }`}
                          />
                        ))}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={prevSlide}
                          aria-label="العطر السابق"
                          className="w-9 h-9 rounded-lg border border-border flex items-center justify-center text-ink hover:bg-surface-alt transition-colors"
                        >
                          <ChevronRight className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={nextSlide}
                          aria-label="العطر التالي"
                          className="w-9 h-9 rounded-lg border border-border flex items-center justify-center text-ink hover:bg-surface-alt transition-colors"
                        >
                          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-border bg-surface p-3 sm:p-4">
                  <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-[#FAF8F5] p-6 flex items-center justify-center">
                    <ResilientImage
                      src={settings.logoUrl?.trim() || settings.heroImageUrl || '/elghazal-logo.webp'}
                      alt={settings.brandName}
                      fallbackLabel={settings.brandName}
                      priority
                      targetWidth={720}
                      className="w-full h-full object-contain object-center"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <PerfumeDetailsModal
        perfume={modalPerfume}
        settings={settings}
        activeShippingRates={activeShippingRates}
        selectedRateId={selectedRateId}
        selectedVariantLabel={
          modalPerfume ? selectedVariantByPerfume[modalPerfume.id] : undefined
        }
        preferDiscountedDefault={
          modalPerfume ? hasBeforeAfterDiscount(modalPerfume) : false
        }
        onClose={() => setModalPerfume(null)}
        onSelectRateId={setSelectedRateId}
        onSelectVariant={handleSelectVariant}
        onAddToCartAndOpenDrawer={handleAddFromModal}
      />
    </>
  );
});
