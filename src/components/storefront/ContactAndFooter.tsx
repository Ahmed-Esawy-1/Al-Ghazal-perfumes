import { Clock, Mail, MapPin, MessageCircle, Phone, Truck } from 'lucide-react';
import React, { memo, useCallback, useMemo, useState } from 'react';
import { formatEgpPrice } from '../../lib/store/whatsapp';
import { Category, ShippingRate, StoreSettings } from '../../types/store';
import { BrandMark } from '../shared/BrandMark';
import { RequiredMark } from '../shared/RequiredMark';
import { RichTextEditor } from '../shared/RichTextEditor';
import { GovernorateCombobox } from './GovernorateCombobox';

interface ContactAndFooterProps {
  settings: StoreSettings;
  categories: Category[];
  shippingRates: ShippingRate[];
  canAccessDashboard: boolean;
  isSignedIn: boolean;
  onOpenDashboard: () => void;
  onOpenAuth: () => void;
}

export const ContactAndFooter = memo(function ContactAndFooter({
  settings,
  categories,
  shippingRates,
  canAccessDashboard,
  isSignedIn,
  onOpenDashboard,
  onOpenAuth,
}: ContactAndFooterProps) {
  const [customerName, setCustomerName] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedRateId, setSelectedRateId] = useState('');
  const [city, setCity] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [formNotice, setFormNotice] = useState('');

  const sortedCategories = useMemo(
    () => [...categories].sort((a, b) => a.sortOrder - b.sortOrder),
    [categories]
  );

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

  const handleQuickOrderClick = useCallback(() => {
    if (!customerName.trim()) {
      setFormError('يرجى إدخال اسمك الكريم قبل إرسال الطلب.');
      setFormNotice('');
      return;
    }
    setFormError('');
    setFormNotice('تم إيقاف التحويل الخارجي إلى واتساب حالياً (وضع عرض فقط).');
  }, [customerName]);

  return (
    <>
      <section id="contact" className="py-16 lg:py-24 bg-surface-alt/40 border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Brand Contact Details */}
            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-2">
                <p className="text-xs font-medium text-accent">بيانات التواصل المباشر</p>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-ink">
                  تواصل مع فريق {settings.brandName}
                </h2>
                <p className="text-sm sm:text-base text-ink-muted leading-relaxed">
                  نسعد بالإجابة على استفساراتكم وتلقي طلباتكم طوال أيام الأسبوع عبر واتساب أو الهاتف.
                </p>
              </div>

              <div className="space-y-4 pt-2 border-t border-border">
                <div className="flex items-start gap-3.5">
                  <Phone className="w-5 h-5 text-accent shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="text-xs text-ink-muted">الهاتف والواتساب</div>
                    <span
                      dir="ltr"
                      className="text-base font-medium text-ink tabular-nums inline-block select-text"
                    >
                      {settings.phoneDisplay}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <Mail className="w-5 h-5 text-accent shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="text-xs text-ink-muted">البريد الإلكتروني</div>
                    <span className="text-base font-medium text-ink select-text">
                      {settings.email}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <MapPin className="w-5 h-5 text-accent shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="text-xs text-ink-muted">المقر والتوصيل</div>
                    <div className="text-base text-ink">{settings.address}</div>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <Clock className="w-5 h-5 text-accent shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="text-xs text-ink-muted">ساعات العمل</div>
                    <div className="text-base text-ink">{settings.workingHours}</div>
                  </div>
                </div>
              </div>

              {(settings.instagramUrl || settings.facebookUrl) && (
                <div className="flex items-center gap-4 pt-2 text-sm font-medium text-ink-muted">
                  {settings.instagramUrl && (
                    <span
                      aria-disabled="true"
                      className="cursor-not-allowed select-none opacity-70"
                    >
                      إنستغرام
                    </span>
                  )}
                  {settings.facebookUrl && (
                    <span
                      aria-disabled="true"
                      className="cursor-not-allowed select-none opacity-70"
                    >
                      فيسبوك
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Quick WhatsApp Consultation Form */}
            <div className="lg:col-span-7 bg-surface border border-border rounded-xl p-6 sm:p-8 space-y-6">
              <div className="space-y-1.5">
                <h3 className="font-display text-2xl font-bold text-ink">
                  اطلب استشارة عطرية أو احجز طلبك
                </h3>
                <p className="text-sm text-ink-muted">
                  أدخل بياناتك واختر محافظتك ليتم تجهيز رسالة واتساب شاملة بسعر التوصيل.
                </p>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="contact-name" className="block text-xs font-medium text-ink">
                      الاسم بالكامل <RequiredMark />
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      value={customerName}
                      onChange={(e) => {
                        setCustomerName(e.target.value);
                        if (formError) setFormError('');
                      }}
                      placeholder="مثال: كريم محمود"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink focus:outline-none focus:border-accent"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="contact-category" className="block text-xs font-medium text-ink">
                      التصنيف
                    </label>
                    <select
                      id="contact-category"
                      value={selectedCategory}
                      onChange={(e) => setSelectedCategory(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink focus:outline-none focus:border-accent"
                    >
                      <option value="">
                        {sortedCategories.length > 0
                          ? 'اختر التصنيف (اختياري)'
                          : 'لا توجد تصنيفات مضافة حالياً'}
                      </option>
                      {sortedCategories.map((cat) => (
                        <option key={cat.id} value={cat.name}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="contact-governorate" className="block text-xs font-medium text-ink">
                      المحافظة (اكتب الاسم أو اسكرول للاختيار)
                    </label>
                    <GovernorateCombobox
                      id="contact-governorate"
                      rates={activeShippingRates}
                      selectedRateId={selectedRateId}
                      onSelectRateId={setSelectedRateId}
                      placeholder="اكتب اسم المحافظة أو اخترها..."
                    />
                    {selectedRate && (
                      <p className="text-xs text-accent flex items-center gap-1 pt-0.5 tabular-nums">
                        <Truck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          التوصيل: {selectedRate.price === 0 ? 'مجاني' : formatEgpPrice(selectedRate.price)} ·{' '}
                          {selectedRate.estimatedDays}
                        </span>
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="contact-city" className="block text-xs font-medium text-ink">
                      المنطقة أو العنوان التفصيلي (اختياري)
                    </label>
                    <input
                      id="contact-city"
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="مثال: مدينة نصر - شارع عباس العقاد"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink focus:outline-none focus:border-accent"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-ink">
                    ملاحظات أو تعليق إضافي (اختياري)
                  </label>
                  <RichTextEditor
                    value={notes}
                    onChange={setNotes}
                    maxLength={500}
                    minHeightClass="min-h-[110px]"
                    placeholder="اكتب اسم العطر المطلوب أو قائمة باحتياجاتك..."
                  />
                </div>

                {formError && (
                  <p role="alert" className="text-xs font-medium text-danger">
                    {formError}
                  </p>
                )}

                {formNotice && (
                  <p role="status" className="text-xs font-medium text-ink-muted">
                    {formNotice}
                  </p>
                )}

                <button
                  type="button"
                  onClick={handleQuickOrderClick}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 rounded-lg bg-whatsapp text-white text-sm font-medium hover:bg-whatsapp-hover transition-colors min-h-[44px]"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>إرسال الرسالة عبر واتساب</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Editorial Footer */}
      <footer className="bg-canvas py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-ink-muted">
          <div className="flex items-center gap-2.5">
            <BrandMark logoUrl={settings.logoUrl} brandName={settings.brandName} sizeClass="w-14 h-9" />
            <span className="font-brand text-lg font-bold text-ink">{settings.brandName}</span>
            <span aria-hidden="true">·</span>
            <span>جميع الحقوق محفوظة © {new Date().getFullYear()}</span>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <a href="#discounts" className="hover:text-ink transition-colors">
              الخصومات
            </a>
            <a href="#perfumes" className="hover:text-ink transition-colors">
              العطور
            </a>
            <a href="#offers" className="hover:text-ink transition-colors">
              العروض
            </a>
            <a href="#reviews" className="hover:text-ink transition-colors">
              آراء العملاء
            </a>
            <a href="#shipping" className="hover:text-ink transition-colors">
              التوصيل
            </a>
            <a href="#faq" className="hover:text-ink transition-colors">
              الأسئلة الشائعة
            </a>
            <a href="#contact" className="hover:text-ink transition-colors">
              التواصل
            </a>
            {canAccessDashboard ? (
              <button
                type="button"
                onClick={onOpenDashboard}
                className="hover:text-accent transition-colors"
              >
                لوحة الإدارة
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="hover:text-accent transition-colors"
              >
                {isSignedIn ? 'حسابي' : 'تسجيل الدخول'}
              </button>
            )}
          </div>
        </div>
      </footer>
    </>
  );
});
