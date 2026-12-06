import { ChevronDown } from 'lucide-react';
import { memo, useCallback, useMemo, useState } from 'react';
import { FaqItem } from '../../types/store';

interface FaqSectionProps {
  faqs: FaqItem[];
}

export const FaqSection = memo(function FaqSection({ faqs }: FaqSectionProps) {
  const [openFaqId, setOpenFaqId] = useState<string | null>(() => faqs[0]?.id ?? null);

  const visibleFaqs = useMemo(
    () =>
      [...faqs]
        .filter((f) => f.isActive)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [faqs]
  );

  const toggleFaq = useCallback((id: string) => {
    setOpenFaqId((prev) => (prev === id ? null : id));
  }, []);

  if (visibleFaqs.length === 0) return null;

  return (
    <section id="faq" className="py-16 lg:py-24 border-b border-border bg-canvas">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        <div className="lg:col-span-4 space-y-2">
          <p className="text-xs font-medium text-accent">استفسارات متكررة</p>
          <h2 className="font-display text-3xl font-bold text-ink">الأسئلة الشائعة</h2>
          <p className="text-sm text-ink-muted leading-relaxed">
            إجابات واضحة حول ثبات العطور، العينات التجريبية، وسياسة الشحن والاستبدال.
          </p>
        </div>

        <div className="lg:col-span-8 divide-y divide-border border-y border-border">
          {visibleFaqs.map((faq) => {
            const isOpen = openFaqId === faq.id;
            return (
              <div key={faq.id}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggleFaq(faq.id)}
                  className="w-full py-4 sm:py-5 flex items-center justify-between gap-4 text-right hover:text-accent transition-colors"
                >
                  <span className="font-display text-lg sm:text-xl font-bold text-ink">
                    {faq.question}
                  </span>
                  <ChevronDown
                    className={`w-5 h-5 text-ink-muted shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-accent' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <div className="pb-5 text-sm text-ink-muted leading-relaxed">{faq.answer}</div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
});
