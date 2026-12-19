import { User } from 'firebase/auth';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import React, { useState } from 'react';
import { removeReview, saveReview } from '../../lib/firebase/firestoreStore';
import { getAuthorInitials } from '../../lib/utils/getAuthorInitials';
import { CustomerReview } from '../../types/store';
import { RequiredMark } from '../shared/RequiredMark';
import { ShowNoticeFn } from './types';

interface ReviewsTabProps {
  reviews: CustomerReview[];
  user: User | null;
  saving: boolean;
  setSaving: (saving: boolean) => void;
  showNotice: ShowNoticeFn;
}

const EMPTY_REVIEW: CustomerReview = {
  id: '',
  authorName: '',
  city: '',
  perfumeName: '',
  rating: 5,
  comment: '',
  isApproved: true,
  userId: '',
};

export function ReviewsTab({
  reviews,
  user,
  saving,
  setSaving,
  showNotice,
}: ReviewsTabProps) {
  const [editingReview, setEditingReview] = useState<CustomerReview | null>(null);
  const [isNewReview, setIsNewReview] = useState(false);

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingReview || !user) return;
    if (editingReview.authorName.trim().length < 2 || editingReview.comment.trim().length < 5) {
      showNotice('error', 'يرجى إدخال اسم العميل والتعليق (5 أحرف على الأقل).');
      return;
    }
    setSaving(true);
    try {
      const target: CustomerReview = {
        ...editingReview,
        id: editingReview.id || `rev-${Date.now()}`,
        userId: editingReview.userId || user.uid,
      };
      await saveReview(target, isNewReview, user.uid);
      setEditingReview(null);
      showNotice('success', isNewReview ? 'تمت إضافة التقييم بنجاح.' : 'تم تحديث التقييم بنجاح.');
    } catch {
      showNotice('error', 'تعذر حفظ التقييم.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleReviewApproval = async (review: CustomerReview) => {
    if (!user) return;
    setSaving(true);
    try {
      await saveReview({ ...review, isApproved: !review.isApproved }, false, user.uid);
      showNotice(
        'success',
        !review.isApproved ? 'تم اعتماد ونشر التقييم في المتجر.' : 'تم إخفاء التقييم مؤقتاً.'
      );
    } catch {
      showNotice('error', 'تعذر تحديث حالة التقييم.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteReview = async (id: string) => {
    setSaving(true);
    try {
      await removeReview(id);
      showNotice('success', 'تم حذف التقييم.');
    } catch {
      showNotice('error', 'تعذر حذف التقييم.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-bold text-ink">تقييمات وآراء العملاء</h2>
          <p className="text-sm text-ink-muted">
            أضف تقييمات العملاء أو اعتمد التقييمات المرسلة ليتم عرضها في الصفحة الرئيسية.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setIsNewReview(true);
            setEditingReview({ ...EMPTY_REVIEW, userId: user?.uid || '' });
          }}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-accent text-accent-contrast text-sm font-medium hover:bg-accent-hover transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>إضافة تقييم جديد</span>
        </button>
      </div>

      {editingReview && (
        <form
          onSubmit={handleSaveReview}
          className="bg-surface border border-border rounded-xl p-6 sm:p-8 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-border pb-4">
            <h3 className="font-display text-xl font-bold text-ink">
              {isNewReview ? 'إضافة تقييم عميل' : `تعديل تقييم: ${editingReview.authorName}`}
            </h3>
            <button
              type="button"
              onClick={() => setEditingReview(null)}
              className="text-xs text-ink-muted hover:text-ink"
            >
              إلغاء
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink">
                اسم العميل <RequiredMark />
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={editingReview.authorName}
                onChange={(e) =>
                  setEditingReview({ ...editingReview, authorName: e.target.value })
                }
                className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink">
                المحافظة <RequiredMark />
              </label>
              <input
                type="text"
                required
                maxLength={60}
                value={editingReview.city}
                onChange={(e) => setEditingReview({ ...editingReview, city: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink">العطر (اختياري)</label>
              <input
                type="text"
                maxLength={120}
                value={editingReview.perfumeName || ''}
                onChange={(e) =>
                  setEditingReview({ ...editingReview, perfumeName: e.target.value })
                }
                className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink">التقييم (من 5)</label>
              <select
                value={editingReview.rating}
                onChange={(e) =>
                  setEditingReview({ ...editingReview, rating: Number(e.target.value) })
                }
                className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} نجوم
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-ink">
              نص التقييم <RequiredMark />
            </label>
            <textarea
              rows={3}
              required
              maxLength={600}
              value={editingReview.comment}
              onChange={(e) => setEditingReview({ ...editingReview, comment: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={editingReview.isApproved}
              onChange={(e) =>
                setEditingReview({ ...editingReview, isApproved: e.target.checked })
              }
            />
            <span>معتمد ومنشور في المتجر</span>
          </label>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-lg bg-accent text-accent-contrast text-sm font-medium hover:bg-accent-hover transition-colors disabled:opacity-50"
            >
              {saving ? 'جاري الحفظ...' : 'حفظ التقييم'}
            </button>
            <button
              type="button"
              onClick={() => setEditingReview(null)}
              className="px-5 py-2.5 rounded-lg border border-border text-sm text-ink-muted hover:text-ink"
            >
              إلغاء
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {reviews.map((review) => {
          const initials = getAuthorInitials(review.authorName);
          return (
            <div
              key={review.id}
              className="bg-surface border border-border rounded-xl p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-9 h-9 rounded-full bg-accent/12 border border-accent/25 text-accent flex items-center justify-center gap-0.5 text-xs font-bold shrink-0 select-none"
                    aria-hidden="true"
                  >
                    {initials.map((ch, i) => (
                      <span key={i}>{ch}</span>
                    ))}
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-ink truncate">
                      {review.authorName} ·{' '}
                      <span className="text-ink-muted font-normal">{review.city}</span>
                    </div>
                    <div className="text-xs text-accent">
                      {review.rating}/5 {review.perfumeName ? `· ${review.perfumeName}` : ''} ·{' '}
                      <span className={review.isApproved ? 'text-whatsapp' : 'text-danger'}>
                        {review.isApproved ? 'منشور' : 'بانتظار المراجعة'}
                      </span>
                    </div>
                  </div>
                </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleToggleReviewApproval(review)}
                  className="px-2.5 py-1.5 rounded-lg border border-border text-xs font-medium text-ink hover:bg-surface-alt"
                >
                  {review.isApproved ? 'إخفاء' : 'اعتماد'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsNewReview(false);
                    setEditingReview(review);
                  }}
                  aria-label="تعديل التقييم"
                  className="p-2 rounded-lg border border-border text-ink hover:bg-surface-alt"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleDeleteReview(review.id)}
                  aria-label="حذف التقييم"
                  className="p-2 rounded-lg border border-border text-danger hover:bg-danger/5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">{review.comment}</p>
          </div>
          );
        })}
      </div>
    </div>
  );
}
