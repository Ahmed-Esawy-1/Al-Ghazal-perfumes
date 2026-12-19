import { MessageCircle, ShoppingBag, Truck, X } from 'lucide-react';
import { memo, useEffect, useMemo, useState } from 'react';
import {
  getDiscountSummary,
  getPerfumeVariants,
  getPreferredDefaultVariant,
} from '../../lib/store/perfumeHelpers';
import { formatEgpPrice } from '../../lib/store/whatsapp';
import { Perfume, PerfumeVariant, ShippingRate, StoreSettings } from '../../types/store';
import { FormattedText } from '../shared/FormattedText';
import { ResilientImage } from '../shared/ResilientImage';
import { GovernorateCombobox } from './GovernorateCombobox';

interface PerfumeDetailsModalProps {
  perfume: Perfume | null;
  settings: StoreSettings;
  activeShippingRates: ShippingRate[];
  selectedRateId: string;
  selectedVariantLabel?: string;
  preferDiscountedDefault?: boolean;
  onClose: () => void;
  onSelectRateId: (rateId: string) => void;
  onSelectVariant: (perfumeId: string, variantLabel: string) => void;
  onAddToCartAndOpenDrawer: (perfume: Perfume, variant: PerfumeVariant) => void;
}

export const PerfumeDetailsModal = memo(function PerfumeDetailsModal({
  perfume,
  settings,
  activeShippingRates,
  selectedRateId,
  selectedVariantLabel,
  preferDiscountedDefault = false,
  onClose,
  onSelectRateId,
  onSelectVariant,
  onAddToCartAndOpenDrawer,
}: PerfumeDetailsModalProps) {
  const selectedRate = useMemo(
    () => activeShippingRates.find((r) => r.id === selectedRateId) || null,
    [activeShippingRates, selectedRateId]
  );

  const activeVariant = useMemo(
    () =>
      perfume
        ? getPreferredDefaultVariant(perfume, selectedVariantLabel, preferDiscountedDefault)
        : null,
    [perfume, preferDiscountedDefault, selectedVariantLabel]
  );

  const [orderNotice, setOrderNotice] = useState('');

  useEffect(() => {
    setOrderNotice('');
  }, [perfume?.id]);

  if (!perfume || !activeVariant) return null;

  const variants = getPerfumeVariants(perfume);
  const discountInfo = getDiscountSummary(activeVariant.price, activeVariant.originalPrice);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-perfume-title"
      className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-xs flex items-center justify-center p-4 pt-14"
      onClick={onClose}
    >
      <div
        className="relative max-w-2xl w-full"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق نافذة التفاصيل"
          className="absolute -top-12 right-0 z-20 w-10 h-10 rounded-lg bg-surface border border-border text-ink hover:bg-surface-alt shadow-sm inline-flex items-center justify-center transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="bg-surface border border-border rounded-xl w-full overflow-hidden grid grid-cols-1 md:grid-cols-2 max-h-[84vh] overflow-y-auto">
          <div className="aspect-[4/3] md:aspect-auto md:min-h-[340px] bg-white p-4 sm:p-6 flex items-center justify-center overflow-hidden border-b md:border-b-0 md:border-l border-border/60">
            <ResilientImage
              src={perfume.imageUrl}
              alt={perfume.name}
              fallbackLabel={perfume.name}
              priority
              deferUntilVisible={false}
              targetWidth={720}
              className="w-full h-full max-h-[340px] md:max-h-[420px] object-contain object-center"
            />
          </div>
          <div className="p-6 sm:p-8 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="text-xs text-ink-muted tabular-nums">
                {perfume.category} · {activeVariant.label} · {perfume.concentration}
                {discountInfo && (
                  <span className="text-accent font-bold"> · خصم {discountInfo.percent}%</span>
                )}
              </div>

              <h3 id="modal-perfume-title" className="font-display text-3xl font-bold text-ink">
                {perfume.name}
              </h3>

              <FormattedText text={perfume.description} />

              <div className="pt-2 border-t border-border text-sm">
                <span className="font-medium text-ink">الهرم العطري: </span>
                <span className="text-ink-muted">{perfume.notes}</span>
              </div>

              {variants.length > 1 && (
                <div className="space-y-2 pt-2 border-t border-border">
                  <span className="block text-xs font-medium text-ink">
                    اختر الحجم أو العينة المطلوبة:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {variants.map((variant) => {
                      const selected = variant.label === activeVariant.label;
                      return (
                        <button
                          key={variant.label}
                          type="button"
                          onClick={() => onSelectVariant(perfume.id, variant.label)}
                          className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                            selected
                              ? 'bg-ink text-surface'
                              : 'bg-canvas border border-border text-ink-muted hover:text-ink hover:bg-surface-alt'
                          }`}
                        >
                          {variant.label} · {formatEgpPrice(variant.price)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeShippingRates.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-border">
                  <label
                    htmlFor="modal-shipping-rate"
                    className="flex items-center gap-1.5 text-xs font-medium text-ink"
                  >
                    <Truck className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                    <span>ابحث أو اختر محافظتك لحساب التوصيل (اختياري)</span>
                  </label>
                  <GovernorateCombobox
                    id="modal-shipping-rate"
                    rates={activeShippingRates}
                    selectedRateId={selectedRateId}
                    onSelectRateId={onSelectRateId}
                    placeholder="اكتب اسم المحافظة أو اسكرول..."
                    compact
                  />
                </div>
              )}
            </div>

            <div className="space-y-3 pt-4 border-t border-border">
              <div className="space-y-1">
                <div className="flex items-baseline gap-3 tabular-nums">
                  <span className="text-2xl font-bold text-ink">
                    {formatEgpPrice(activeVariant.price)}
                  </span>
                  {activeVariant.originalPrice != null &&
                    activeVariant.originalPrice > activeVariant.price && (
                      <span className="text-sm text-ink-muted line-through">
                        {formatEgpPrice(activeVariant.originalPrice)}
                      </span>
                    )}
                </div>
                {selectedRate && (
                  <p className="text-xs text-ink-muted tabular-nums">
                    + التوصيل إلى {selectedRate.governorate}:{' '}
                    <span className="font-medium text-ink">
                      {selectedRate.price === 0 ? 'مجاني' : formatEgpPrice(selectedRate.price)}
                    </span>{' '}
                    · الإجمالي:{' '}
                    <span className="font-bold text-accent">
                      {formatEgpPrice(activeVariant.price + selectedRate.price)}
                    </span>
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={!perfume.inStock || activeVariant.inStock === false}
                  onClick={() => onAddToCartAndOpenDrawer(perfume, activeVariant)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-ink text-surface text-sm font-medium hover:bg-ink/90 transition-colors min-h-[44px] disabled:opacity-50"
                >
                  <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>أضف للسلة</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setOrderNotice('تم إيقاف التحويل الخارجي إلى واتساب حالياً (وضع عرض فقط).')
                  }
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-whatsapp text-white text-sm font-medium hover:bg-whatsapp-hover transition-colors min-h-[44px]"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>اطلب عبر واتساب</span>
                </button>
              </div>
              {orderNotice && (
                <p role="status" className="text-xs text-ink-muted text-center">
                  {orderNotice}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
