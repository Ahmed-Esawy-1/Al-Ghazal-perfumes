import { Check, ShoppingBag } from 'lucide-react';
import React, { memo } from 'react';
import {
  getDiscountSummary,
  getPreferredDefaultVariant,
} from '../../lib/store/perfumeHelpers';
import { formatEgpPrice } from '../../lib/store/whatsapp';
import { Perfume, PerfumeVariant, StoreSettings } from '../../types/store';
import { ResilientImage } from '../shared/ResilientImage';

interface PerfumeCardProps {
  perfume: Perfume;
  settings: StoreSettings;
  selectedVariantLabel?: string;
  justAddedKey: string | null;
  preferDiscountedDefault?: boolean;
  priority?: boolean;
  className?: string;
  cardRef?: (el: HTMLElement | null) => void;
  onAddToCart: (perfume: Perfume, variant: PerfumeVariant) => void;
  onOpenDetails: (perfume: Perfume) => void;
}

export const PerfumeCard = memo(function PerfumeCard({
  perfume,
  settings,
  selectedVariantLabel,
  justAddedKey,
  preferDiscountedDefault = false,
  priority = false,
  className = '',
  cardRef,
  onAddToCart,
  onOpenDetails,
}: PerfumeCardProps) {
  const activeVariant = getPreferredDefaultVariant(
    perfume,
    selectedVariantLabel,
    preferDiscountedDefault
  );
  const variantInStock = perfume.inStock && activeVariant.inStock !== false;
  const discountInfo = getDiscountSummary(
    activeVariant.price,
    activeVariant.originalPrice
  );

  const feedbackKey = `${perfume.id}::${activeVariant.label}`;
  const wasJustAdded = justAddedKey === feedbackKey;

  const handleCardKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onOpenDetails(perfume);
    }
  };

  return (
    <article
      ref={cardRef}
      role="button"
      tabIndex={0}
      aria-label={`عرض تفاصيل ${perfume.name}`}
      onClick={() => onOpenDetails(perfume)}
      onKeyDown={handleCardKeyDown}
      className={`group flex flex-col justify-between rounded-xl border border-border bg-surface overflow-hidden cursor-pointer transition-transform duration-200 hover:-translate-y-0.5 hover:border-accent/50 focus-visible:outline-2 focus-visible:outline-accent ${className}`}
    >
      {/* Full-Width Product Image Frame */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-alt">
        <ResilientImage
          src={perfume.imageUrl}
          alt={`${perfume.name} - ${settings.brandName}`}
          fallbackLabel={perfume.name}
          priority={priority}
          deferUntilVisible={false}
          loading={priority ? 'eager' : 'lazy'}
          targetWidth={480}
          className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>

      {/* Compact Card Body */}
      <div className="flex-1 p-3 sm:p-4 flex flex-col justify-between space-y-2.5 sm:space-y-3">
        <div className="space-y-1">
          <div className="flex items-center gap-1 text-[10px] sm:text-xs text-ink-muted tabular-nums whitespace-nowrap overflow-hidden">
            <span className="truncate">{perfume.category}</span>
            <span aria-hidden="true" className="shrink-0">·</span>
            <span className="truncate">{activeVariant.label}</span>
            {discountInfo && (
              <>
                <span aria-hidden="true" className="shrink-0">·</span>
                <span className="text-accent font-bold shrink-0">
                  خصم {discountInfo.percent}%
                </span>
              </>
            )}
          </div>

          <h3 className="font-display text-base sm:text-lg font-bold text-ink leading-snug line-clamp-1 group-hover:text-accent transition-colors">
            {perfume.name}
          </h3>
        </div>

        {/* Price & Compact Action */}
        <div className="pt-2 border-t border-border/80 space-y-2.5">
          <div className="flex items-baseline justify-between gap-1.5 tabular-nums min-h-[24px]">
            <div className="flex items-baseline flex-wrap gap-x-1.5 gap-y-0.5">
              <span className="text-sm sm:text-base font-bold text-ink">
                {formatEgpPrice(activeVariant.price)}
              </span>
              {activeVariant.originalPrice != null &&
                activeVariant.originalPrice > activeVariant.price && (
                  <span className="text-[11px] sm:text-xs text-ink-muted line-through">
                    {formatEgpPrice(activeVariant.originalPrice)}
                  </span>
                )}
            </div>
            <span
              className={`text-[10px] sm:text-[11px] font-medium shrink-0 ${
                variantInStock ? 'text-whatsapp' : 'text-danger'
              }`}
            >
              {variantInStock ? 'متوفر' : 'نفذت'}
            </span>
          </div>

          <button
            type="button"
            disabled={!variantInStock}
            onClick={(e) => {
              e.stopPropagation();
              onAddToCart(perfume, activeVariant);
            }}
            className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-ink text-surface text-xs sm:text-sm font-medium hover:bg-ink/90 transition-colors whitespace-nowrap min-h-[38px] sm:min-h-[42px] disabled:opacity-50"
          >
            {wasJustAdded ? (
              <>
                <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>تمت الإضافة</span>
              </>
            ) : (
              <>
                <ShoppingBag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>أضف للسلة</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
});

export const PerfumeCardSkeleton = memo(function PerfumeCardSkeleton({
  className = '',
}: {
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`flex flex-col rounded-xl border border-border bg-surface overflow-hidden animate-pulse ${className}`}
    >
      <div className="aspect-[4/3] w-full bg-surface-alt" />
      <div className="p-3 sm:p-4 space-y-2.5">
        <div className="h-3 w-2/3 bg-surface-alt rounded" />
        <div className="h-4 w-5/6 bg-surface-alt rounded" />
        <div className="pt-2 border-t border-border/60 space-y-2">
          <div className="h-4 w-1/2 bg-surface-alt rounded" />
          <div className="h-9 sm:h-10 w-full bg-surface-alt rounded-lg" />
        </div>
      </div>
    </div>
  );
});
