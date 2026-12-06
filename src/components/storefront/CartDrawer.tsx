import {
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { memo, useMemo, useState } from 'react';
import { buildCartCheckoutMessage, buildWhatsAppUrl, formatEgpPrice } from '../../lib/store/whatsapp';
import { CartItem, ShippingRate, StoreSettings } from '../../types/store';
import { ResilientImage } from '../shared/ResilientImage';
import { GovernorateCombobox } from './GovernorateCombobox';

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  shippingRates: ShippingRate[];
  settings: StoreSettings;
  onClose: () => void;
  onUpdateQuantity: (itemKey: string, nextQty: number) => void;
  onRemoveItem: (itemKey: string) => void;
  onClearCart: () => void;
  onBrowsePerfumes: () => void;
}

export const CartDrawer = memo(function CartDrawer({
  isOpen,
  items,
  shippingRates,
  settings,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onBrowsePerfumes,
}: CartDrawerProps) {
  const [selectedRateId, setSelectedRateId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');

  const activeShippingRates = useMemo(
    () =>
      [...shippingRates]
        .filter((r) => r.isActive)
        .sort((a, b) => a.governorate.localeCompare(b.governorate, 'ar')),
    [shippingRates]
  );

  const selectedRate = useMemo(
    () => activeShippingRates.find((r) => r.id === selectedRateId) || null,
    [activeShippingRates, selectedRateId]
  );

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [items]
  );

  const totalCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const grandTotal = subtotal + (selectedRate ? selectedRate.price : 0);

  const checkoutUrl = useMemo(() => {
    if (items.length === 0) return '#';
    const message = buildCartCheckoutMessage({
      brandName: settings.brandName,
      items,
      shippingRate: selectedRate,
      customerName,
      customerAddress,
    });
    return buildWhatsAppUrl(settings.whatsappNumber, message);
  }, [customerAddress, customerName, items, selectedRate, settings.brandName, settings.whatsappNumber]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-title"
      className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-xs flex justify-end"
      onClick={onClose}
    >
      <aside
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-surface h-full border-r border-border flex flex-col justify-between shadow-2xl"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-border flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-accent shrink-0" aria-hidden="true" />
            <h2 id="cart-drawer-title" className="font-display text-2xl font-bold text-ink">
              سلة المشتريات
            </h2>
            {totalCount > 0 && (
              <span className="text-xs text-ink-muted tabular-nums">({totalCount})</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {items.length > 0 && (
              <button
                type="button"
                onClick={onClearCart}
                className="text-xs text-ink-muted hover:text-danger transition-colors px-2 py-1"
              >
                إفراغ
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق سلة المشتريات"
              className="p-2 rounded-lg border border-border text-ink-muted hover:text-ink hover:bg-surface-alt transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        {items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-surface-alt border border-border flex items-center justify-center text-accent">
              <ShoppingBag className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display text-2xl font-bold text-ink">السلة فارغة حالياً</h3>
              <p className="text-sm text-ink-muted leading-relaxed">
                أضف عطورك أو العينات المفضلة إلى السلة لتجهيز طلب واحد شامل التوصيل عبر واتساب.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onBrowsePerfumes();
              }}
              className="px-6 py-2.5 rounded-lg bg-accent text-accent-contrast text-sm font-medium hover:bg-accent-hover transition-colors min-h-[44px]"
            >
              تصفح تشكيلة العطور
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {/* Items List */}
              <div className="space-y-4">
                {items.map((item) => (
                  <div
                    key={item.key}
                    className="flex gap-3.5 pb-4 border-b border-border last:border-b-0"
                  >
                    <div className="w-18 h-18 rounded-lg border border-border bg-surface-alt overflow-hidden shrink-0">
                      <ResilientImage
                        src={item.imageUrl}
                        alt={item.name}
                        fallbackLabel={item.name}
                        deferUntilVisible={false}
                        loading="eager"
                        targetWidth={200}
                        className="w-full h-full object-cover object-center"
                      />
                    </div>

                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-display text-lg font-bold text-ink leading-snug truncate">
                            {item.name}
                          </h3>
                          <p className="text-xs text-ink-muted">
                            {item.variantLabel}
                            {item.concentration ? ` · ${item.concentration}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.key)}
                          aria-label={`حذف ${item.name}`}
                          className="p-1.5 rounded-md text-ink-muted hover:text-danger hover:bg-danger/5 transition-colors shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <div className="inline-flex items-center border border-border rounded-lg bg-canvas">
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(item.key, item.quantity - 1)}
                            aria-label="تقليل الكمية"
                            className="w-9 h-9 inline-flex items-center justify-center text-ink hover:bg-surface-alt transition-colors rounded-r-lg"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-8 text-center text-xs font-bold text-ink tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(item.key, item.quantity + 1)}
                            aria-label="زيادة الكمية"
                            className="w-9 h-9 inline-flex items-center justify-center text-ink hover:bg-surface-alt transition-colors rounded-l-lg"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="text-sm font-bold text-ink tabular-nums">
                          {formatEgpPrice(item.unitPrice * item.quantity)}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Delivery Details */}
              <div className="pt-4 border-t border-border space-y-3.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-ink">
                  <MapPin className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
                  <span>بيانات التوصيل (اختياري قبل إرسال واتساب)</span>
                </div>

                {activeShippingRates.length > 0 && (
                  <div className="space-y-1">
                    <label htmlFor="cart-governorate" className="sr-only">
                      اختر المحافظة
                    </label>
                    <GovernorateCombobox
                      id="cart-governorate"
                      rates={activeShippingRates}
                      selectedRateId={selectedRateId}
                      onSelectRateId={setSelectedRateId}
                      placeholder="اختر المحافظة لحساب التوصيل..."
                      compact
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="الاسم (اختياري)"
                    className="w-full px-3 py-2 rounded-lg border border-border bg-canvas text-xs text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent"
                  />
                  <input
                    type="text"
                    value={customerAddress}
                    onChange={(e) => setCustomerAddress(e.target.value)}
                    placeholder="العنوان المختصر (اختياري)"
                    className="w-full px-3 py-2 rounded-lg border border-border bg-canvas text-xs text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent"
                  />
                </div>
              </div>
            </div>

            {/* Footer Totals & Checkout */}
            <div className="px-6 py-5 border-t border-border bg-surface-alt/40 space-y-4 shrink-0">
              <div className="space-y-1.5 text-xs sm:text-sm">
                <div className="flex items-center justify-between text-ink-muted">
                  <span>المجموع الفرعي ({totalCount} قطعة)</span>
                  <span className="font-medium text-ink tabular-nums">
                    {formatEgpPrice(subtotal)}
                  </span>
                </div>
                {selectedRate && (
                  <div className="flex items-center justify-between text-ink-muted">
                    <span>التوصيل ({selectedRate.governorate})</span>
                    <span className="font-medium text-ink tabular-nums">
                      {selectedRate.price === 0 ? 'مجاني' : formatEgpPrice(selectedRate.price)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between pt-2 border-t border-border text-base font-bold text-ink">
                  <span>الإجمالي</span>
                  <span className="text-lg text-accent tabular-nums">
                    {formatEgpPrice(grandTotal)}
                  </span>
                </div>
              </div>

              <a
                href={checkoutUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg bg-whatsapp text-white text-sm font-medium hover:bg-whatsapp-hover transition-colors min-h-[44px]"
              >
                <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>إتمام الطلب بالكامل عبر واتساب</span>
              </a>
            </div>
          </>
        )}
      </aside>
    </div>
  );
});
