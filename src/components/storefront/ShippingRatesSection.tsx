import { Clock, MapPin, Truck } from 'lucide-react';
import { memo, useMemo, useState } from 'react';
import { formatEgpPrice } from '../../lib/store/whatsapp';
import { ShippingRate, StoreSettings } from '../../types/store';
import { GovernorateCombobox } from './GovernorateCombobox';

interface ShippingRatesSectionProps {
  shippingRates: ShippingRate[];
  settings: StoreSettings;
}

export const ShippingRatesSection = memo(function ShippingRatesSection({
  shippingRates,
  settings,
}: ShippingRatesSectionProps) {
  const [selectedRateId, setSelectedRateId] = useState('');

  const alphabeticallySortedRates = useMemo(
    () =>
      [...shippingRates]
        .filter((r) => r.isActive)
        .sort((a, b) => a.governorate.localeCompare(b.governorate, 'ar')),
    [shippingRates]
  );

  const selectedRate = useMemo(
    () => alphabeticallySortedRates.find((r) => r.id === selectedRateId) || null,
    [alphabeticallySortedRates, selectedRateId]
  );

  return (
    <section id="shipping" className="py-16 lg:py-24 border-b border-border bg-surface-alt/35">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-accent">
              <Truck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>الشحن والتوصيل في مصر</span>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-ink">
              أسعار التوصيل للمحافظات
            </h2>
            <p className="text-sm sm:text-base text-ink-muted leading-relaxed">
              توصيل سريع وآمن من {settings.brandName} حتى باب منزلك. اضغط أو اكتب اسم محافظتك لمعرفة سعر ومدة التوصيل فوراً.
            </p>
          </div>

          <div className="w-full lg:w-80">
            <label htmlFor="shipping-combobox" className="sr-only">
              اختر أو اكتب اسم محافظتك
            </label>
            <GovernorateCombobox
              id="shipping-combobox"
              rates={alphabeticallySortedRates}
              selectedRateId={selectedRateId}
              onSelectRateId={setSelectedRateId}
              placeholder="اضغط لاختيار المحافظة أو اكتب اسمها..."
            />
          </div>
        </div>

        {selectedRate && (
          <div className="rounded-xl border border-accent/40 bg-surface p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
                <h3 className="font-display text-xl font-bold text-ink">
                  {selectedRate.governorate}
                </h3>
              </div>
              <div className="flex items-center gap-1.5 text-xs sm:text-sm text-ink-muted pr-6">
                <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>مدة التوصيل المتوقعة: {selectedRate.estimatedDays}</span>
              </div>
            </div>

            <div className="flex items-baseline gap-2 sm:text-left pr-6 sm:pr-0">
              <span className="text-xs text-ink-muted">تكلفة الشحن:</span>
              <span className="text-2xl font-bold text-ink tabular-nums">
                {selectedRate.price === 0 ? 'شحن مجاني' : formatEgpPrice(selectedRate.price)}
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
});
