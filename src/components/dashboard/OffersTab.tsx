import { User } from 'firebase/auth';
import { Pencil, Tag, Trash2, Upload } from 'lucide-react';
import React, { useState } from 'react';
import { removeOffer, saveOffer } from '../../lib/firebase/firestoreStore';
import { uploadCompressedWithFallback } from '../../lib/media/cloudflareMedia';
import { compressImageToWebp } from '../../lib/media/imageCompressor';
import { isSafeHttpOrAssetUrl } from '../../lib/store/whatsapp';
import { Offer } from '../../types/store';
import { RequiredMark } from '../shared/RequiredMark';
import { ResilientImage } from '../shared/ResilientImage';
import { RichTextEditor } from '../shared/RichTextEditor';
import { ShowNoticeFn } from './types';

interface OffersTabProps {
  offers: Offer[];
  user: User | null;
  saving: boolean;
  setSaving: (saving: boolean) => void;
  showNotice: ShowNoticeFn;
}

const EMPTY_OFFER: Offer = {
  id: '',
  title: '',
  subtitle: '',
  discountLabel: 'خصم خاص',
  description: '',
  whatsappMessage: '',
  imageUrl: '',
  isActive: true,
};

export function OffersTab({
  offers,
  user,
  saving,
  setSaving,
  showNotice,
}: OffersTabProps) {
  const [editingOffer, setEditingOffer] = useState<Offer | null>(null);
  const [isNewOffer, setIsNewOffer] = useState(false);

  const handleOfferImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingOffer) return;
    setSaving(true);
    try {
      const { dataUrl, fileName } = await compressImageToWebp(file, 1000);
      const idToken = user ? await user.getIdToken() : null;
      const { imageUrl, storageProvider } = await uploadCompressedWithFallback(
        dataUrl,
        'offers',
        idToken,
        fileName
      );
      setEditingOffer({ ...editingOffer, imageUrl });
      showNotice(
        'success',
        storageProvider === 'cloudinary'
          ? 'تم ضغط صورة العرض وتحويلها إلى WebP ورفعها إلى Cloudinary بنجاح.'
          : 'تم ضغط صورة العرض وتحويلها إلى WebP بنجاح.'
      );
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'تعذر رفع الصورة.');
    } finally {
      setSaving(false);
      e.target.value = '';
    }
  };

  const handleSaveOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOffer) return;
    if (editingOffer.title.trim().length < 2 || editingOffer.description.trim().length < 5) {
      showNotice('error', 'يرجى إدخال عنوان ووصف صالح للعرض.');
      return;
    }
    if (!isSafeHttpOrAssetUrl(editingOffer.imageUrl)) {
      showNotice('error', 'يرجى رفع صورة صالحة للعرض أو إدخال رابط يبدأ بـ https://.');
      return;
    }

    setSaving(true);
    try {
      const target: Offer = {
        ...editingOffer,
        id: editingOffer.id || `offer-${Date.now()}`,
      };
      await saveOffer(target, isNewOffer);
      setEditingOffer(null);
      showNotice('success', isNewOffer ? 'تمت إضافة العرض الجديد بنجاح.' : 'تم تحديث العرض بنجاح.');
    } catch {
      showNotice('error', 'تعذر حفظ العرض.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteOffer = async (id: string) => {
    setSaving(true);
    try {
      await removeOffer(id);
      showNotice('success', 'تم حذف العرض وتحديث الكاش.');
    } catch {
      showNotice('error', 'تعذر حذف العرض.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-display text-2xl font-bold text-ink">العروض والباقات الترويجية</h2>
        <button
          type="button"
          onClick={() => {
            setIsNewOffer(true);
            setEditingOffer({ ...EMPTY_OFFER });
          }}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-accent text-accent-contrast text-sm font-medium hover:bg-accent-hover transition-colors whitespace-nowrap"
        >
          <Tag className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>إضافة عرض جديد</span>
        </button>
      </div>

      {editingOffer && (
        <form
          onSubmit={handleSaveOffer}
          className="bg-surface border border-border rounded-xl p-6 sm:p-8 space-y-5"
        >
          <h3 className="font-display text-xl font-bold text-ink">
            {isNewOffer ? 'إضافة عرض جديد' : `تعديل العرض: ${editingOffer.title}`}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink">
                عنوان العرض <RequiredMark />
              </label>
              <input
                type="text"
                required
                value={editingOffer.title}
                onChange={(e) => setEditingOffer({ ...editingOffer, title: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink">
                نسبة أو قيمة الخصم <RequiredMark />
              </label>
              <input
                type="text"
                required
                value={editingOffer.discountLabel}
                onChange={(e) => setEditingOffer({ ...editingOffer, discountLabel: e.target.value })}
                placeholder="وفر 600 ج.م"
                className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-ink">
              العنوان الفرعي <RequiredMark />
            </label>
            <input
              type="text"
              required
              value={editingOffer.subtitle}
              onChange={(e) => setEditingOffer({ ...editingOffer, subtitle: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-ink">
              وصف العرض (يدعم السطور والقوائم والتنسيق) <RequiredMark />
            </label>
            <RichTextEditor
              value={editingOffer.description}
              onChange={(nextDesc) => setEditingOffer({ ...editingOffer, description: nextDesc })}
              maxLength={500}
              minHeightClass="min-h-[120px]"
              placeholder="اكتب تفاصيل العرض ومميزاته..."
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-ink">
              رسالة واتساب التلقائية للعرض <RequiredMark />
            </label>
            <input
              type="text"
              required
              value={editingOffer.whatsappMessage}
              onChange={(e) =>
                setEditingOffer({ ...editingOffer, whatsappMessage: e.target.value })
              }
              placeholder="مرحباً El Ghazal، أرغب في حجز هذا العرض..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink"
            />
          </div>

          {/* Offer Image Upload / Direct URL */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center border-t border-border pt-4">
            <div className="md:col-span-3 aspect-[4/3] rounded-lg overflow-hidden border border-border bg-surface-alt/60 p-2 flex items-center justify-center">
              <ResilientImage
                src={editingOffer.imageUrl}
                alt="معاينة صورة العرض"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="md:col-span-9 space-y-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-ink">
                  رفع صورة العرض من جهازك (ضغط وتحويل تلقائي إلى WebP)
                </label>
                <label className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-4 py-2.5 rounded-lg border border-border bg-canvas text-xs font-medium text-ink cursor-pointer hover:bg-surface-alt transition-colors">
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>اختر صورة (تحويل تلقائي إلى WebP)</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleOfferImageUpload}
                    className="sr-only"
                  />
                </label>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-ink">أو رابط الصورة المباشر</label>
                <input
                  type="text"
                  dir="ltr"
                  value={editingOffer.imageUrl}
                  onChange={(e) => setEditingOffer({ ...editingOffer, imageUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full px-3.5 py-2 rounded-lg border border-border bg-canvas text-xs text-ink focus:outline-none focus:border-accent"
                />
              </div>
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-sm text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={editingOffer.isActive}
              onChange={(e) => setEditingOffer({ ...editingOffer, isActive: e.target.checked })}
            />
            <span>العرض نشط حالياً في الصفحة الرئيسية</span>
          </label>
          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-lg bg-accent text-accent-contrast text-sm font-medium hover:bg-accent-hover transition-colors"
            >
              حفظ العرض
            </button>
            <button
              type="button"
              onClick={() => setEditingOffer(null)}
              className="px-5 py-2.5 rounded-lg border border-border text-sm text-ink-muted"
            >
              إلغاء
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {offers.map((offer) => (
          <div
            key={offer.id}
            className="bg-surface border border-border rounded-xl p-5 flex items-start justify-between gap-4"
          >
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-accent">
                {offer.discountLabel} · {offer.isActive ? 'نشط' : 'متوقف'}
              </div>
              <h3 className="font-display text-xl font-bold text-ink">{offer.title}</h3>
              <p className="text-xs text-ink-muted leading-relaxed">{offer.description}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsNewOffer(false);
                  setEditingOffer(offer);
                }}
                className="p-2 rounded-lg border border-border text-ink hover:bg-surface-alt"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleDeleteOffer(offer.id)}
                className="p-2 rounded-lg border border-border text-danger hover:bg-danger/5"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
