import { User } from 'firebase/auth';
import { Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { removePerfume, savePerfume } from '../../lib/firebase/firestoreStore';
import { saveCompressedImage } from '../../lib/media/imageStorage';
import { compressImageToWebp } from '../../lib/media/imageCompressor';
import { smartSearchScore } from '../../lib/store/smartSearch';
import { formatEgpPrice, isSafeHttpOrAssetUrl } from '../../lib/store/whatsapp';
import { Category, Perfume, PerfumeVariant } from '../../types/store';
import { LoadingSpinner } from '../shared/LoadingSpinner';
import { RequiredMark } from '../shared/RequiredMark';
import { ResilientImage } from '../shared/ResilientImage';
import { RichTextEditor } from '../shared/RichTextEditor';
import { ShowNoticeFn } from './types';

interface PerfumesTabProps {
  perfumes: Perfume[];
  totalCount: number | null;
  loading: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  categories: Category[];
  user: User | null;
  saving: boolean;
  setSaving: (saving: boolean) => void;
  showNotice: ShowNoticeFn;
  onManageCategories: () => void;
  onLoadMore: () => void;
  onSearchActive: () => void;
  onPerfumeSaved: (perfume: Perfume, isNew: boolean) => void;
  onPerfumeDeleted: (id: string) => void;
}

const EMPTY_PERFUME: Perfume = {
  id: '',
  name: '',
  category: 'شرقي',
  size: '100 مل',
  concentration: 'أو دو بارفان',
  price: 1500,
  originalPrice: null,
  description: '',
  notes: '',
  imageUrl: '',
  isFeatured: true,
  isOffer: false,
  inStock: true,
  sortOrder: 10,
};

export function PerfumesTab({
  perfumes,
  totalCount,
  loading,
  hasMore,
  loadingMore,
  categories,
  saving,
  setSaving,
  showNotice,
  onManageCategories,
  onLoadMore,
  onSearchActive,
  onPerfumeSaved,
  onPerfumeDeleted,
}: PerfumesTabProps) {
  const [editingPerfume, setEditingPerfume] = useState<Perfume | null>(null);
  const [isNewPerfume, setIsNewPerfume] = useState(false);
  const [perfumeSearch, setPerfumeSearch] = useState('');

  const filteredPerfumes = useMemo(() => {
    const q = perfumeSearch.trim();
    if (!q) return perfumes;
    return perfumes
      .map((p) => ({
        perfume: p,
        score: smartSearchScore(q, [p.name, p.category, p.notes, p.description, p.concentration]),
      }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((item) => item.perfume);
  }, [perfumes, perfumeSearch]);

  const handlePerfumeImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingPerfume) return;
    setSaving(true);
    try {
      const { dataUrl, fileName } = await compressImageToWebp(file, 1000);
      const { imageUrl } = await saveCompressedImage(dataUrl, 'perfumes', fileName);
      setEditingPerfume({ ...editingPerfume, imageUrl });
      showNotice('success', 'تم ضغط الصورة وتحويلها إلى WebP بنجاح.');
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'تعذر رفع الصورة.');
    } finally {
      setSaving(false);
      e.target.value = '';
    }
  };

  const handleSavePerfume = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPerfume) return;
    if (editingPerfume.name.trim().length < 2) {
      showNotice('error', 'يرجى إدخال اسم العطر.');
      return;
    }
    if (!editingPerfume.category.trim()) {
      showNotice('error', 'يرجى اختيار تصنيف للعطر.');
      return;
    }
    if (editingPerfume.description.trim().length < 5) {
      showNotice('error', 'يرجى كتابة وصف مختصر للعطر (5 أحرف على الأقل).');
      return;
    }
    if (!isSafeHttpOrAssetUrl(editingPerfume.imageUrl)) {
      showNotice('error', 'يرجى رفع صورة صالحة أو إدخال رابط يبدأ بـ https://.');
      return;
    }

    setSaving(true);
    try {
      const target: Perfume = {
        ...editingPerfume,
        id: editingPerfume.id || `perfume-${Date.now()}`,
      };
      await savePerfume(target, isNewPerfume);
      onPerfumeSaved(target, isNewPerfume);
      setEditingPerfume(null);
      showNotice(
        'success',
        isNewPerfume ? 'تمت إضافة العطر الجديد بنجاح.' : 'تم تحديث بيانات العطر بنجاح.'
      );
    } catch {
      showNotice('error', 'تعذر حفظ العطر. تأكد من اكتمال الحقول وصلاحيات الإدارة.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePerfume = async (id: string, name: string) => {
    setSaving(true);
    try {
      await removePerfume(id);
      onPerfumeDeleted(id);
      showNotice('success', `تم حذف العطر "${name}".`);
    } catch {
      showNotice('error', 'تعذر حذف العطر.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="font-display text-2xl font-bold text-ink">قائمة منتجات العطور</h2>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search
              className="w-4 h-4 text-ink-muted absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={perfumeSearch}
              onChange={(e) => {
                const next = e.target.value;
                setPerfumeSearch(next);
                if (next.trim().length > 0) {
                  onSearchActive();
                }
              }}
              placeholder="بحث ذكي عن عطر..."
              className="w-full pr-9 pl-3 py-2 rounded-lg border border-border bg-surface text-xs sm:text-sm text-ink focus:outline-none focus:border-accent"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setIsNewPerfume(true);
              setEditingPerfume({
                ...EMPTY_PERFUME,
                category: categories[0]?.name || 'شرقي',
                sortOrder: (totalCount ?? perfumes.length) + 1,
              });
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-accent text-accent-contrast text-sm font-medium hover:bg-accent-hover transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>إضافة عطر جديد</span>
          </button>
        </div>
      </div>

      {/* Perfume Add/Edit Form */}
      {editingPerfume && (
        <form
          onSubmit={handleSavePerfume}
          className="bg-surface border border-border rounded-xl p-6 sm:p-8 space-y-6"
        >
          <div className="flex items-center justify-between border-b border-border pb-4">
            <h3 className="font-display text-xl font-bold text-ink">
              {isNewPerfume ? 'إضافة عطر جديد' : `تعديل: ${editingPerfume.name}`}
            </h3>
            <button
              type="button"
              onClick={() => setEditingPerfume(null)}
              className="text-xs text-ink-muted hover:text-ink"
            >
              إلغاء
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink">
                اسم العطر <RequiredMark />
              </label>
              <input
                type="text"
                required
                value={editingPerfume.name}
                onChange={(e) => setEditingPerfume({ ...editingPerfume, name: e.target.value })}
                placeholder="مثال: لطافة خمرة (Lattafa Khamrah)"
                className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink focus:outline-none focus:border-accent"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-medium text-ink">
                  التصنيف <RequiredMark />
                </label>
                <button
                  type="button"
                  onClick={onManageCategories}
                  className="text-[11px] text-accent hover:underline"
                >
                  إدارة التصنيفات
                </button>
              </div>
              <select
                required
                value={editingPerfume.category}
                onChange={(e) => setEditingPerfume({ ...editingPerfume, category: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink focus:outline-none focus:border-accent"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
                {editingPerfume.category &&
                  !categories.some((c) => c.name === editingPerfume.category) && (
                    <option value={editingPerfume.category}>{editingPerfume.category}</option>
                  )}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink">
                الحجم <RequiredMark />
              </label>
              <input
                type="text"
                required
                value={editingPerfume.size}
                onChange={(e) => setEditingPerfume({ ...editingPerfume, size: e.target.value })}
                placeholder="100 مل"
                className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink focus:outline-none focus:border-accent"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink">
                التركيز <RequiredMark />
              </label>
              <input
                type="text"
                required
                value={editingPerfume.concentration}
                onChange={(e) =>
                  setEditingPerfume({ ...editingPerfume, concentration: e.target.value })
                }
                placeholder="أو دو بارفان"
                className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink focus:outline-none focus:border-accent"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink">
                السعر الحالي (ج.م) <RequiredMark />
              </label>
              <input
                type="number"
                min={1}
                max={1000000}
                required
                value={editingPerfume.price}
                onChange={(e) =>
                  setEditingPerfume({ ...editingPerfume, price: Number(e.target.value) })
                }
                className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink tabular-nums focus:outline-none focus:border-accent"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink">
                السعر قبل الخصم (اختياري)
              </label>
              <input
                type="number"
                min={0}
                max={1000000}
                value={editingPerfume.originalPrice ?? ''}
                onChange={(e) =>
                  setEditingPerfume({
                    ...editingPerfume,
                    originalPrice: e.target.value ? Number(e.target.value) : null,
                  })
                }
                placeholder="اتركه فارغاً بدون خصم"
                className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink tabular-nums focus:outline-none focus:border-accent"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink">
                النوتات العطرية <RequiredMark />
              </label>
              <input
                type="text"
                required
                value={editingPerfume.notes}
                onChange={(e) => setEditingPerfume({ ...editingPerfume, notes: e.target.value })}
                placeholder="العود الكمبودي · الزعفران · العنبر"
                className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink focus:outline-none focus:border-accent"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink">ترتيب الظهور</label>
              <input
                type="number"
                min={0}
                max={10000}
                value={editingPerfume.sortOrder}
                onChange={(e) =>
                  setEditingPerfume({ ...editingPerfume, sortOrder: Number(e.target.value) })
                }
                className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink tabular-nums focus:outline-none focus:border-accent"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-ink">
              وصف العطر (يدعم السطور والقوائم والتنسيق) <RequiredMark />
            </label>
            <RichTextEditor
              value={editingPerfume.description}
              onChange={(nextDesc) =>
                setEditingPerfume({ ...editingPerfume, description: nextDesc })
              }
              maxLength={600}
              placeholder="اكتب وصف العطر... يمكنك استخدام السطور والقوائم النقطية والمرقمة."
            />
          </div>

          {/* Multi-size / Sample Variants Editor */}
          <div className="border-t border-border pt-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs sm:text-sm font-bold text-ink">
                  الأحجام والأسعار المتعددة (اختياري — مثل 50 مل وعينة 10 مل)
                </h4>
                <p className="text-[11px] text-ink-muted">
                  أضف أكثر من حجم أو عينة ليختار العميل منها داخل بطاقة العطر.
                </p>
              </div>
              <button
                type="button"
                disabled={(editingPerfume.variants?.length || 0) >= 8}
                onClick={() => {
                  const existing =
                    editingPerfume.variants && editingPerfume.variants.length > 0
                      ? editingPerfume.variants
                      : [
                          {
                            label: editingPerfume.size || '100 مل',
                            price: editingPerfume.price || 1500,
                            originalPrice: editingPerfume.originalPrice ?? null,
                            inStock: editingPerfume.inStock,
                          },
                        ];
                  const nextVariant: PerfumeVariant = {
                    label: 'عينة 10 مل',
                    price: 250,
                    originalPrice: null,
                    inStock: true,
                  };
                  setEditingPerfume({
                    ...editingPerfume,
                    variants: [...existing, nextVariant],
                  });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-canvas text-xs font-medium text-ink hover:bg-surface-alt transition-colors disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>إضافة حجم / عينة</span>
              </button>
            </div>

            {editingPerfume.variants && editingPerfume.variants.length > 0 && (
              <div className="space-y-2.5">
                {editingPerfume.variants.map((variant, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center bg-canvas border border-border rounded-lg p-3"
                  >
                    <div className="sm:col-span-4">
                      <input
                        type="text"
                        required
                        maxLength={40}
                        value={variant.label}
                        onChange={(e) => {
                          const updated = [...(editingPerfume.variants || [])];
                          updated[idx] = { ...variant, label: e.target.value };
                          setEditingPerfume({ ...editingPerfume, variants: updated });
                        }}
                        placeholder="الحجم (مثال: 50 مل)"
                        className="w-full px-3 py-2 rounded-md border border-border bg-surface text-xs text-ink"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <input
                        type="number"
                        required
                        min={1}
                        max={1000000}
                        value={variant.price}
                        onChange={(e) => {
                          const updated = [...(editingPerfume.variants || [])];
                          updated[idx] = { ...variant, price: Number(e.target.value) };
                          setEditingPerfume({ ...editingPerfume, variants: updated });
                        }}
                        placeholder="السعر (ج.م)"
                        className="w-full px-3 py-2 rounded-md border border-border bg-surface text-xs text-ink tabular-nums"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <input
                        type="number"
                        min={0}
                        max={1000000}
                        value={variant.originalPrice ?? ''}
                        onChange={(e) => {
                          const updated = [...(editingPerfume.variants || [])];
                          updated[idx] = {
                            ...variant,
                            originalPrice: e.target.value ? Number(e.target.value) : null,
                          };
                          setEditingPerfume({ ...editingPerfume, variants: updated });
                        }}
                        placeholder="قبل الخصم (اختياري)"
                        className="w-full px-3 py-2 rounded-md border border-border bg-surface text-xs text-ink tabular-nums"
                      />
                    </div>
                    <div className="sm:col-span-2 flex items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-1 text-[11px] text-ink cursor-pointer">
                        <input
                          type="checkbox"
                          checked={variant.inStock !== false}
                          onChange={(e) => {
                            const updated = [...(editingPerfume.variants || [])];
                            updated[idx] = { ...variant, inStock: e.target.checked };
                            setEditingPerfume({ ...editingPerfume, variants: updated });
                          }}
                        />
                        <span>متوفر</span>
                      </label>
                      <button
                        type="button"
                        aria-label="حذف هذا الحجم"
                        onClick={() => {
                          const updated = (editingPerfume.variants || []).filter(
                            (_, i) => i !== idx
                          );
                          setEditingPerfume({
                            ...editingPerfume,
                            variants: updated.length > 0 ? updated : undefined,
                          });
                        }}
                        className="p-1.5 rounded-md text-danger hover:bg-danger/10 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Image Upload / Direct URL */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center border-t border-border pt-5">
            <div className="md:col-span-3 aspect-[4/3] rounded-lg overflow-hidden border border-border bg-surface-alt/60 p-2 flex items-center justify-center">
              <ResilientImage
                src={editingPerfume.imageUrl}
                alt="معاينة صورة العطر"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="md:col-span-9 space-y-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-ink">
                  رفع صورة من جهازك (يتم ضغطها وتحويلها تلقائياً إلى WebP)
                </label>
                <label className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-4 py-2.5 rounded-lg border border-border bg-canvas text-xs font-medium text-ink cursor-pointer hover:bg-surface-alt transition-colors">
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>اختر صورة (تحويل تلقائي إلى WebP)</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePerfumeImageUpload}
                    className="sr-only"
                  />
                </label>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-ink">أو رابط الصورة المباشر</label>
                <input
                  type="text"
                  dir="ltr"
                  value={editingPerfume.imageUrl}
                  onChange={(e) =>
                    setEditingPerfume({ ...editingPerfume, imageUrl: e.target.value })
                  }
                  placeholder="https://..."
                  className="w-full px-3.5 py-2 rounded-lg border border-border bg-canvas text-xs text-ink focus:outline-none focus:border-accent"
                />
              </div>
            </div>
          </div>

          {/* Flags */}
          <div className="flex flex-wrap items-center gap-6 pt-2">
            <label className="inline-flex items-center gap-2 text-sm text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={editingPerfume.inStock}
                onChange={(e) =>
                  setEditingPerfume({ ...editingPerfume, inStock: e.target.checked })
                }
                className="rounded border-border text-accent"
              />
              <span>متوفر للطلب</span>
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={editingPerfume.isOffer}
                onChange={(e) =>
                  setEditingPerfume({ ...editingPerfume, isOffer: e.target.checked })
                }
                className="rounded border-border text-accent"
              />
              <span>ضمن قسم العروض</span>
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={editingPerfume.isFeatured}
                onChange={(e) =>
                  setEditingPerfume({ ...editingPerfume, isFeatured: e.target.checked })
                }
                className="rounded border-border text-accent"
              />
              <span>عطر مميز</span>
            </label>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-lg bg-accent text-accent-contrast text-sm font-medium hover:bg-accent-hover transition-colors disabled:opacity-50"
            >
              {saving ? 'جاري الحفظ...' : 'حفظ العطر'}
            </button>
            <button
              type="button"
              onClick={() => setEditingPerfume(null)}
              className="px-5 py-2.5 rounded-lg border border-border text-sm text-ink-muted hover:text-ink transition-colors"
            >
              إلغاء
            </button>
          </div>
        </form>
      )}

      {/* Perfumes Table */}
      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        {loading ? (
          <LoadingSpinner label="جاري تحميل العطور..." minHeightClass="min-h-[240px]" />
        ) : filteredPerfumes.length === 0 ? (
          <div className="p-10 text-center text-sm text-ink-muted">
            {perfumeSearch.trim()
              ? 'لا توجد عطور مطابقة لبحثك حالياً.'
              : 'لا توجد عطور مضافة بعد. اضغط على "إضافة عطر جديد" للبدء.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="bg-surface-alt/70 border-b border-border text-xs text-ink-muted">
                <tr>
                  <th className="py-3.5 px-4 font-medium">العطر</th>
                  <th className="py-3.5 px-4 font-medium">التصنيف والحجم</th>
                  <th className="py-3.5 px-4 font-medium">السعر</th>
                  <th className="py-3.5 px-4 font-medium">الحالة</th>
                  <th className="py-3.5 px-4 font-medium">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredPerfumes.map((perfume) => (
                  <tr key={perfume.id} className="hover:bg-surface-alt/40 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-14 h-12 rounded-md overflow-hidden bg-white border border-border p-0.5 shrink-0 flex items-center justify-center">
                          <ResilientImage
                            src={perfume.imageUrl}
                            alt={perfume.name}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div>
                          <div className="font-bold text-ink">{perfume.name}</div>
                          <div className="text-xs text-ink-muted line-clamp-1">{perfume.notes}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-ink-muted whitespace-nowrap">
                      {perfume.category} · {perfume.size}
                    </td>
                    <td className="py-3 px-4 font-bold text-ink tabular-nums whitespace-nowrap">
                      {formatEgpPrice(perfume.price)}
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      <span
                        className={
                          perfume.inStock ? 'text-whatsapp font-medium' : 'text-danger font-medium'
                        }
                      >
                        {perfume.inStock ? 'متوفر' : 'غير متوفر'}
                      </span>
                      {perfume.isOffer && <span className="text-accent mr-2">· عرض</span>}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setIsNewPerfume(false);
                            setEditingPerfume(perfume);
                          }}
                          aria-label={`تعديل ${perfume.name}`}
                          className="p-2 rounded-lg border border-border text-ink hover:bg-surface-alt transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleDeletePerfume(perfume.id, perfume.name)}
                          aria-label={`حذف ${perfume.name}`}
                          className="p-2 rounded-lg border border-border text-danger hover:bg-danger/5 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination footer: load 10 by 10 */}
        {!loading && perfumes.length > 0 && (
          <div className="px-4 py-3.5 border-t border-border bg-surface-alt/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-ink-muted tabular-nums">
              {totalCount !== null
                ? `عرض ${perfumes.length} من إجمالي ${totalCount} عطر`
                : `تم تحميل ${perfumes.length} عطر${hasMore ? '+' : ''}`}
            </p>
            {hasMore && !perfumeSearch.trim() && (
              <button
                type="button"
                disabled={loadingMore}
                onClick={onLoadMore}
                className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-lg border border-border bg-surface text-xs sm:text-sm font-medium text-ink hover:bg-surface-alt transition-colors disabled:opacity-50"
              >
                {loadingMore ? (
                  <LoadingSpinner size="sm" label="جاري تحميل 10 عطور أخرى..." minHeightClass="min-h-0 py-0.5" />
                ) : (
                  <span>تحميل 10 عطور أخرى</span>
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
