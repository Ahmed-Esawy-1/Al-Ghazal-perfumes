import { MessageCircle, X } from 'lucide-react';
import { memo, useCallback, useMemo, useState } from 'react';
import { BRAND_FEATURES } from '../../data/defaultCatalog';
import { buildWhatsAppUrl } from '../../lib/store/whatsapp';
import { Offer, StoreSettings } from '../../types/store';
import { FormattedText } from '../shared/FormattedText';
import { ResilientImage } from '../shared/ResilientImage';

interface OffersAndFeaturesProps {
  offers: Offer[];
  settings: StoreSettings;
  loading?: boolean;
}

export const OffersAndFeatures = memo(function OffersAndFeatures({
  offers,
  settings,
  loading = false,
}: OffersAndFeaturesProps) {
  const [activeOffer, setActiveOffer] = useState<Offer | null>(null);
  const activeOffers = useMemo(() => offers.filter((o) => o.isActive), [offers]);

  const handleCloseModal = useCallback(() => {
    setActiveOffer(null);
  }, []);

  return (
    <>
      {/* Vertical Offers Stack Section */}
      <section id="offers" className="py-16 lg:py-24 border-b border-border bg-surface-alt/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium text-accent">باقات وعروض حصرية</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-ink">
              عروض الباقات من {settings.brandName}
            </h2>
            <p className="text-sm sm:text-base text-ink-muted leading-relaxed">
              باقات التوفير والعائلات مرتبة تحت بعضها لتقارن بينها بسهولة مع تغليف فاخر وشحن سريع لجميع المحافظات.
            </p>
          </div>

          {loading ? (
            <div className="flex flex-col gap-5">
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  aria-hidden="true"
                  className="grid grid-cols-1 sm:grid-cols-12 rounded-xl border border-border bg-surface overflow-hidden animate-pulse"
                >
                  <div className="sm:col-span-4 aspect-[4/3] sm:aspect-auto sm:min-h-[190px] bg-surface-alt" />
                  <div className="sm:col-span-8 p-6 space-y-3">
                    <div className="h-3 w-36 bg-surface-alt rounded" />
                    <div className="h-6 w-2/3 bg-surface-alt rounded" />
                    <div className="h-4 w-full bg-surface-alt rounded" />
                    <div className="h-10 w-44 bg-surface-alt rounded-lg" />
                  </div>
                </div>
              ))}
            </div>
          ) : activeOffers.length === 0 ? (
            <div className="rounded-xl border border-border bg-surface p-10 text-center text-sm text-ink-muted">
              لا توجد عروض مفعّلة حالياً، يمكنك تصفح التشكيلة الكاملة أعلاه أو مراسلتنا عبر واتساب.
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {activeOffers.map((offer, idx) => {
                const offerUrl = buildWhatsAppUrl(
                  settings.whatsappNumber,
                  offer.whatsappMessage
                );
                return (
                  <article
                    key={offer.id}
                    className="grid grid-cols-1 sm:grid-cols-12 rounded-xl border border-border bg-surface overflow-hidden transition-colors hover:border-accent/50"
                  >
                    <button
                      type="button"
                      onClick={() => setActiveOffer(offer)}
                      aria-label={`عرض تفاصيل ${offer.title}`}
                      className="sm:col-span-4 lg:col-span-3 h-[200px] sm:h-[220px] max-h-[220px] w-full bg-surface-alt/40 p-2 flex items-center justify-center overflow-hidden focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      <ResilientImage
                        src={offer.imageUrl}
                        alt={offer.title}
                        fallbackLabel={offer.discountLabel}
                        priority={idx < 2}
                        deferUntilVisible={false}
                        loading={idx < 2 ? 'eager' : 'lazy'}
                        targetWidth={480}
                        className="w-full h-full max-h-[204px] object-contain object-center"
                      />
                    </button>

                    <div className="sm:col-span-8 lg:col-span-9 p-5 sm:p-7 flex flex-col justify-between space-y-4">
                      <div className="space-y-2">
                        <div className="text-xs font-bold text-accent">
                          {offer.discountLabel} · عرض باقة حصري
                        </div>
                        <h3 className="font-display text-2xl sm:text-3xl font-bold text-ink leading-snug">
                          <button
                            type="button"
                            onClick={() => setActiveOffer(offer)}
                            className="text-right hover:text-accent transition-colors"
                          >
                            {offer.title}
                          </button>
                        </h3>
                        <p className="text-xs sm:text-sm font-medium text-ink">
                          {offer.subtitle}
                        </p>
                        <FormattedText
                          text={offer.description}
                          compact
                          onReadMore={() => setActiveOffer(offer)}
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-3 pt-2">
                        <a
                          href={offerUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-whatsapp text-white text-sm font-medium hover:bg-whatsapp-hover transition-colors whitespace-nowrap min-h-[44px]"
                        >
                          <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>احجز الباقة عبر واتساب</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => setActiveOffer(offer)}
                          className="inline-flex items-center justify-center px-4 py-2.5 rounded-lg border border-border text-ink text-xs sm:text-sm font-medium hover:bg-surface-alt transition-colors min-h-[44px]"
                        >
                          تفاصيل الباقة
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Offer Quick Details Modal */}
        {activeOffer && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-offer-title"
            className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-xs flex items-center justify-center p-4 pt-14"
            onClick={handleCloseModal}
          >
            <div
              className="relative max-w-2xl w-full"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={handleCloseModal}
                aria-label="إغلاق نافذة تفاصيل العرض"
                className="absolute -top-12 right-0 z-20 w-10 h-10 rounded-lg bg-surface border border-border text-ink hover:bg-surface-alt shadow-sm inline-flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="bg-surface border border-border rounded-xl w-full overflow-hidden grid grid-cols-1 md:grid-cols-2 max-h-[84vh] overflow-y-auto">
                <div className="aspect-[4/3] md:aspect-auto md:min-h-[300px] bg-surface-alt/40 p-3 flex items-center justify-center overflow-hidden">
                  <ResilientImage
                    src={activeOffer.imageUrl}
                    alt={activeOffer.title}
                    fallbackLabel={activeOffer.discountLabel}
                    priority
                    deferUntilVisible={false}
                    targetWidth={720}
                    className="w-full h-full max-h-[280px] object-contain object-center"
                  />
                </div>
                <div className="p-6 sm:p-8 flex flex-col justify-between space-y-5">
                  <div className="space-y-3">
                    <span className="block text-xs font-bold text-accent">
                      {activeOffer.discountLabel}
                    </span>
                    <h3
                      id="modal-offer-title"
                      className="font-display text-2xl sm:text-3xl font-bold text-ink"
                    >
                      {activeOffer.title}
                    </h3>
                    <p className="text-xs font-medium text-ink">{activeOffer.subtitle}</p>
                    <FormattedText text={activeOffer.description} />
                  </div>

                  <a
                    href={buildWhatsAppUrl(
                      settings.whatsappNumber,
                      activeOffer.whatsappMessage
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-whatsapp text-white text-sm font-medium hover:bg-whatsapp-hover transition-colors min-h-[44px]"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>احجز العرض عبر واتساب</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Brand Features Section */}
      <section id="features" className="py-16 lg:py-24 border-b border-border bg-canvas">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium text-accent">
              لماذا تختار {settings.brandName}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-ink">
              مميزات تضمن لك تجربة عطرية متكاملة
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {BRAND_FEATURES.map((feature) => (
              <div key={feature.index} className="pt-6 border-t border-border space-y-3">
                <span className="font-brand text-sm font-semibold text-accent tabular-nums">
                  {feature.index}.
                </span>
                <h3 className="font-display text-xl font-bold text-ink">
                  {feature.title}
                </h3>
                <p className="text-sm text-ink-muted leading-relaxed">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
});
