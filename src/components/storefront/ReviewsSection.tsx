import { User } from 'firebase/auth';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Star,
} from 'lucide-react';
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_CUSTOMER_REVIEWS } from '../../data/defaultCatalog';
import { saveReview } from '../../lib/firebase/firestoreStore';
import { getAuthorInitials } from '../../lib/utils/getAuthorInitials';
import { useHorizontalScrollState } from '../../lib/utils/useHorizontalScrollState';
import { CustomerReview, Perfume, StoreSettings, UserRole } from '../../types/store';
import { LoadingSpinner } from '../shared/LoadingSpinner';
import { RequiredMark } from '../shared/RequiredMark';

interface ReviewsSectionProps {
  reviews: CustomerReview[];
  hasMoreReviews: boolean;
  loadingMoreReviews: boolean;
  onLoadMoreReviews: () => void;
  perfumes: Perfume[];
  settings: StoreSettings;
  user: User | null;
  userRole: UserRole;
  onReviewSubmitted?: (review: CustomerReview) => void;
}

export const ReviewsSection = memo(function ReviewsSection({
  reviews,
  hasMoreReviews,
  loadingMoreReviews,
  onLoadMoreReviews,
  perfumes,
  settings,
  user,
  userRole,
  onReviewSubmitted,
}: ReviewsSectionProps) {
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [authorName, setAuthorName] = useState('');
  const [city, setCity] = useState('');
  const [perfumeName, setPerfumeName] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const trackRef = useRef<HTMLDivElement | null>(null);
  const loadTriggerRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    isDown: boolean;
    startX: number;
    scrollLeft: number;
    moved: boolean;
  }>({ isDown: false, startX: 0, scrollLeft: 0, moved: false });

  const approvedFirestoreReviews = useMemo(
    () => reviews.filter((r) => r.isApproved),
    [reviews]
  );

  const visibleReviews = useMemo(
    () =>
      approvedFirestoreReviews.length > 0
        ? approvedFirestoreReviews
        : DEFAULT_CUSTOMER_REVIEWS,
    [approvedFirestoreReviews]
  );

  const avgRating = useMemo(() => {
    if (visibleReviews.length === 0) return '5.0';
    const sum = visibleReviews.reduce((acc, r) => acc + r.rating, 0);
    return (sum / visibleReviews.length).toFixed(1);
  }, [visibleReviews]);

  const { canPrev, canNext } = useHorizontalScrollState(
    trackRef,
    visibleReviews.length + (hasMoreReviews ? 1 : 0),
    hasMoreReviews
  );

  useEffect(() => {
    const rootEl = trackRef.current;
    const sentinel = loadTriggerRef.current;
    if (!rootEl || !sentinel || !hasMoreReviews || loadingMoreReviews) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          onLoadMoreReviews();
        }
      },
      { root: rootEl, rootMargin: '0px 140px 0px 140px', threshold: 0.1 }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMoreReviews, loadingMoreReviews, onLoadMoreReviews, visibleReviews.length]);

  const scrollSwiper = useCallback((direction: 'next' | 'prev') => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(280, Math.round(el.clientWidth * 0.78));
    el.scrollBy({
      left: direction === 'next' ? -step : step,
      behavior: 'smooth',
    });
  }, []);

  const handleMouseDown = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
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
    if (Math.abs(dx) > 4) state.moved = true;
    el.scrollLeft = state.scrollLeft - dx;
  }, []);

  const handleMouseEnd = useCallback(() => {
    dragStateRef.current.isDown = false;
  }, []);

  const isStaff = userRole === 'owner' || userRole === 'admin';
  const authorInitialsPreview = useMemo(() => getAuthorInitials(authorName), [authorName]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (authorName.trim().length < 2 || city.trim().length < 2 || comment.trim().length < 5) {
      setFeedback({
        type: 'error',
        text: 'يرجى كتابة الاسم والمحافظة وتجربتك مع العطر (5 أحرف على الأقل).',
      });
      return;
    }

    const actorUid = user?.uid || 'guest';
    setSubmitting(true);
    try {
      const newReview: CustomerReview = {
        id: `rev-${Date.now()}`,
        authorName: authorName.trim(),
        city: city.trim(),
        perfumeName: perfumeName.trim(),
        rating,
        comment: comment.trim(),
        isApproved: isStaff,
        userId: actorUid,
      };
      await saveReview(newReview, true, actorUid);
      if (isStaff && onReviewSubmitted) {
        onReviewSubmitted(newReview);
      }
      setAuthorName('');
      setCity('');
      setPerfumeName('');
      setRating(5);
      setComment('');
      setFeedback({
        type: 'success',
        text: isStaff
          ? 'تم نشر التقييم في المتجر بنجاح.'
          : 'شكراً لتقييمك! تم استلام رأيك بنجاح وسيظهر بعد مراجعة الإدارة.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'تعذر إرسال التقييم حالياً. يرجى المحاولة مرة أخرى.',
      });
    } finally {
      setSubmitting(false);
    }
  };



  return (
    <section id="reviews" className="py-16 lg:py-24 border-b border-border bg-surface-alt/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header + Controls */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-medium text-accent tabular-nums">
              <span>تجارب عملائنا</span>
              {visibleReviews.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    متوسط {avgRating} / 5 ({visibleReviews.length}
                    {hasMoreReviews ? '+' : ''} تقييم)
                  </span>
                </>
              )}
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-ink">
              آراء عملاء {settings.brandName}
            </h2>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {visibleReviews.length > 0 && (
              <div className="flex items-center gap-1.5" role="group" aria-label="التنقل بين التقييمات">
                <button
                  type="button"
                  onClick={() => scrollSwiper('prev')}
                  disabled={!canPrev}
                  aria-label="التقييمات السابقة"
                  className="w-10 h-10 rounded-lg border border-border bg-surface text-ink hover:bg-surface-alt inline-flex items-center justify-center transition-colors disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-surface"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollSwiper('next')}
                  disabled={!canNext}
                  aria-label="التقييمات التالية"
                  className="w-10 h-10 rounded-lg border border-border bg-surface text-ink hover:bg-surface-alt inline-flex items-center justify-center transition-colors disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-surface"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setShowReviewForm((prev) => !prev);
                setFeedback(null);
                if (!authorName && user?.displayName) {
                  setAuthorName(user.displayName);
                }
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-border bg-surface text-ink text-xs sm:text-sm font-medium hover:bg-surface-alt transition-colors whitespace-nowrap min-h-[40px]"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{showReviewForm ? 'إخفاء النموذج' : 'أضف تقييمك'}</span>
            </button>
          </div>
        </div>

        {/* Review Submission Form (open to everyone — no login required) */}
        {showReviewForm && (
          <div className="rounded-xl border border-border bg-surface p-6 sm:p-8 space-y-5">
            <form onSubmit={handleSubmitReview} className="space-y-5">
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <h3 className="font-display text-xl font-bold text-ink">شارك تجربتك</h3>
                  <p className="text-xs text-ink-muted">
                    يمكنك إضافة تقييمك مباشرة بدون تسجيل دخول — رأيك يساعد العملاء الآخرين.
                  </p>
                </div>
                <div
                  title="صورة الحروف التلقائية لتقييمك"
                  className="w-11 h-11 rounded-full bg-accent/12 border border-accent/30 text-accent flex items-center justify-center gap-0.5 text-sm font-bold shrink-0 select-none"
                  aria-hidden="true"
                >
                  {authorInitialsPreview.map((ch, idx) => (
                    <span key={idx}>{ch}</span>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="review-author" className="block text-xs font-medium text-ink">
                    الاسم الكامل <RequiredMark />
                  </label>
                  <input
                    id="review-author"
                    type="text"
                    required
                    maxLength={80}
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder="مثال: كريم محمد"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink focus:outline-none focus:border-accent"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="review-city" className="block text-xs font-medium text-ink">
                    المحافظة <RequiredMark />
                  </label>
                  <input
                    id="review-city"
                    type="text"
                    required
                    maxLength={60}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="مثال: القاهرة"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink focus:outline-none focus:border-accent"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="review-perfume" className="block text-xs font-medium text-ink">
                    العطر (اختياري)
                  </label>
                  <select
                    id="review-perfume"
                    value={perfumeName}
                    onChange={(e) => setPerfumeName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink focus:outline-none focus:border-accent"
                  >
                    <option value="">اختر العطر (اختياري)</option>
                    {perfumes.map((p) => (
                      <option key={p.id} value={p.name}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-ink">التقييم</span>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`${star} نجوم`}
                      className="p-1.5 rounded-md hover:bg-surface-alt transition-colors"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          star <= rating ? 'fill-accent text-accent' : 'text-border'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="review-comment" className="block text-xs font-medium text-ink">
                  تعليقك على الثبات والفوحان والتوصيل <RequiredMark />
                </label>
                <textarea
                  id="review-comment"
                  rows={3}
                  required
                  maxLength={600}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="اكتب رأيك بكل صراحة..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink focus:outline-none focus:border-accent"
                />
              </div>

              {feedback && (
                <p
                  role={feedback.type === 'error' ? 'alert' : 'status'}
                  className={`text-xs font-medium ${
                    feedback.type === 'error' ? 'text-danger' : 'text-whatsapp'
                  }`}
                >
                  {feedback.text}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 rounded-lg bg-ink text-surface text-sm font-medium hover:bg-ink/90 transition-colors disabled:opacity-50"
              >
                {submitting ? 'جاري الإرسال...' : 'إرسال التقييم'}
              </button>
            </form>
          </div>
        )}

        {/* Horizontal Touch/Drag Swiper Carousel or Empty State */}
        {visibleReviews.length === 0 ? (
          <div className="rounded-xl border border-border bg-surface p-8 sm:p-10 text-center">
            <p className="text-sm sm:text-base font-medium text-ink-muted">لا يوجد تقييمات بعد</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div
              ref={trackRef}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseEnd}
              onMouseLeave={handleMouseEnd}
              role="region"
              aria-label="تقييمات العملاء الأفقية"
              className="flex items-stretch gap-5 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-2 cursor-grab active:cursor-grabbing select-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {visibleReviews.map((review) => {
                const initials = getAuthorInitials(review.authorName);
                return (
                  <article
                    key={review.id}
                    className="w-[86%] sm:w-[48%] lg:w-[32%] shrink-0 snap-start rounded-xl border border-border bg-surface p-6 flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-3">
                      <div
                        className="flex items-center gap-1 text-accent"
                        aria-label={`تقييم ${review.rating} من 5`}
                      >
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`w-4 h-4 ${
                              star <= review.rating ? 'fill-accent text-accent' : 'text-border'
                            }`}
                            aria-hidden="true"
                          />
                        ))}
                      </div>

                      <p className="text-sm text-ink leading-relaxed">{review.comment}</p>
                    </div>

                    <div className="pt-3 border-t border-border flex items-center gap-3">
                      <div
                        className="w-9 h-9 rounded-full bg-accent/12 border border-accent/25 text-accent flex items-center justify-center gap-0.5 text-xs font-bold shrink-0 select-none"
                        aria-hidden="true"
                      >
                        {initials.map((ch, i) => (
                          <span key={i}>{ch}</span>
                        ))}
                      </div>
                      <div className="min-w-0 text-xs text-ink-muted flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span className="font-bold text-ink">{review.authorName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{review.city}</span>
                        {review.perfumeName && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-accent">{review.perfumeName}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}

              {/* Sentinel & Card-Shaped Skeleton Trigger for 5-by-5 Loading */}
              {hasMoreReviews && (
                <div
                  ref={loadTriggerRef}
                  className="w-[72%] sm:w-[38%] lg:w-[26%] shrink-0 snap-start rounded-xl border border-dashed border-accent/50 bg-surface p-6 flex flex-col items-center justify-center text-center space-y-3"
                >
                  {loadingMoreReviews ? (
                    <LoadingSpinner size="sm" label="جاري تحميل المزيد..." minHeightClass="min-h-[80px]" />
                  ) : (
                    <>
                      <p className="font-display text-lg font-bold text-ink">المزيد من الآراء</p>
                      <button
                        type="button"
                        onClick={onLoadMoreReviews}
                        className="px-4 py-2 rounded-lg bg-accent text-accent-contrast text-xs font-medium hover:bg-accent-hover transition-colors whitespace-nowrap"
                      >
                        عرض 5 تقييمات أخرى
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
});
