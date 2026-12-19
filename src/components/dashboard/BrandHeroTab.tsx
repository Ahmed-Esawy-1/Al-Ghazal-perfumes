import { User } from 'firebase/auth';
import { Search, Trash2, Upload } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { saveStoreSettings } from '../../lib/firebase/firestoreStore';
import { saveCompressedImage } from '../../lib/media/imageStorage';
import { compressImageToWebp } from '../../lib/media/imageCompressor';
import { hasBeforeAfterDiscount } from '../../lib/store/perfumeHelpers';
import { smartSearchScore } from '../../lib/store/smartSearch';
import { formatEgpPrice } from '../../lib/store/whatsapp';
import { Perfume, StoreSettings, UserRole } from '../../types/store';
import { BrandMark } from '../shared/BrandMark';
import { RequiredMark } from '../shared/RequiredMark';
import { ResilientImage } from '../shared/ResilientImage';
import { ShowNoticeFn } from './types';

interface BrandHeroTabProps {
  perfumes: Perfume[];
  hasMorePerfumes?: boolean;
  loadingMorePerfumes?: boolean;
  onLoadMorePerfumes?: () => void;
  settingsForm: StoreSettings;
  setSettingsForm: React.Dispatch<React.SetStateAction<StoreSettings>>;
  user: User | null;
  userRole: UserRole;
  saving: boolean;
  setSaving: (saving: boolean) => void;
  showNotice: ShowNoticeFn;
  onSaveSettings: (e: React.FormEvent) => void;
}

export function BrandHeroTab({
  perfumes,
  hasMorePerfumes = false,
  loadingMorePerfumes = false,
  onLoadMorePerfumes,
  settingsForm,
  setSettingsForm,
  userRole,
  saving,
  setSaving,
  showNotice,
  onSaveSettings,
}: BrandHeroTabProps) {
  const [heroSearch, setHeroSearch] = useState('');

  const filteredHeroPerfumes = useMemo(() => {
    const q = heroSearch.trim();
    if (!q) return perfumes;
    return perfumes
      .map((p) => ({
        perfume: p,
        score: smartSearchScore(q, [p.name, p.category, p.notes]),
      }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((item) => item.perfume);
  }, [heroSearch, perfumes]);

  const handleToggleHeroPerfume = (perfumeId: string) => {
    setSettingsForm((prev) => {
      const current = prev.heroPerfumeIds || [];
      if (current.includes(perfumeId)) {
        return {
          ...prev,
          heroPerfumeIds: current.filter((id) => id !== perfumeId),
        };
      }
      if (current.length >= 12) {
        showNotice('error', 'يمكن اختيار ١٢ عطر كحد أقصى للعرض في الهيرو.');
        return prev;
      }
      return {
        ...prev,
        heroPerfumeIds: [...current, perfumeId],
      };
    });
  };

  const handleSaveHeroSelection = async () => {
    const isOwner = userRole === 'owner';
    setSaving(true);
    try {
      await saveStoreSettings(settingsForm, isOwner);
      showNotice('success', 'تم حفظ قائمة عطور قسم الهيرو بنجاح.');
    } catch {
      showNotice('error', 'تعذر حفظ اختيارات الهيرو.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogoImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isOwner = userRole === 'owner';
    setSaving(true);
    try {
      const { dataUrl, fileName } = await compressImageToWebp(file, 400);
      const { imageUrl } = await saveCompressedImage(dataUrl, 'logos', fileName);
      const nextSettings: StoreSettings = {
        ...settingsForm,
        logoUrl: imageUrl,
      };
      setSettingsForm(nextSettings);
      await saveStoreSettings(nextSettings, isOwner);
      showNotice('success', 'تم ضغط وحفظ شعار المتجر بصيغة WebP بنجاح.');
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'تعذر رفع صورة الشعار.');
    } finally {
      setSaving(false);
      e.target.value = '';
    }
  };

  const handleClearLogo = async () => {
    const isOwner = userRole === 'owner';
    setSaving(true);
    try {
      const nextSettings: StoreSettings = {
        ...settingsForm,
        logoUrl: '',
      };
      setSettingsForm(nextSettings);
      await saveStoreSettings(nextSettings, isOwner);
      showNotice('success', 'تمت إزالة الشعار المخصص والعودة إلى الشعار الافتراضي.');
    } catch {
      showNotice('error', 'تعذر تحديث الشعار.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Hero Perfume Selection Table */}
      <div className="bg-surface border border-border rounded-xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-bold text-ink">
              جدول اختيار عطور قسم الهيرو
            </h2>
            <p className="text-sm text-ink-muted">
              حدد العطور التي تظهر في السلايدر الرئيسي بالصفحة الأولى (حد أقصى ١٢ عطر). المختار حالياً:{' '}
              <span className="font-bold text-accent tabular-nums">
                {(settingsForm.heroPerfumeIds || []).length} / 12
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-60">
              <Search
                className="w-4 h-4 text-ink-muted absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={heroSearch}
                onChange={(e) => setHeroSearch(e.target.value)}
                placeholder="ابحث لاختيار عطر..."
                className="w-full pr-9 pl-3 py-2 rounded-lg border border-border bg-canvas text-xs sm:text-sm text-ink focus:outline-none focus:border-accent"
              />
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveHeroSelection}
              className="px-5 py-2.5 rounded-lg bg-accent text-accent-contrast text-xs sm:text-sm font-medium hover:bg-accent-hover transition-colors whitespace-nowrap disabled:opacity-50"
            >
              {saving ? 'جاري الحفظ...' : 'حفظ عطور الهيرو'}
            </button>
          </div>
        </div>

        <div className="border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
            <table className="w-full text-right text-sm">
              <thead className="bg-surface-alt/90 border-b border-border text-xs text-ink-muted sticky top-0 z-10">
                <tr>
                  <th className="py-3 px-4 font-medium">اختيار للهيرو</th>
                  <th className="py-3 px-4 font-medium">العطر</th>
                  <th className="py-3 px-4 font-medium">التصنيف</th>
                  <th className="py-3 px-4 font-medium">السعر</th>
                  <th className="py-3 px-4 font-medium">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredHeroPerfumes.map((perfume) => {
                  const selectedOrder = (settingsForm.heroPerfumeIds || []).indexOf(perfume.id);
                  const isSelected = selectedOrder !== -1;
                  const isDiscounted = hasBeforeAfterDiscount(perfume);

                  return (
                    <tr
                      key={perfume.id}
                      className={`transition-colors ${
                        isSelected ? 'bg-accent/5' : 'hover:bg-surface-alt/40'
                      }`}
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleHeroPerfume(perfume.id)}
                            className="w-4 h-4 rounded border-border text-accent accent-accent"
                          />
                          <span className="text-xs font-medium text-ink tabular-nums">
                            {isSelected ? `شريحة #${selectedOrder + 1}` : 'تحديد'}
                          </span>
                        </label>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-9 rounded-md overflow-hidden bg-surface-alt/60 border border-border p-0.5 shrink-0 flex items-center justify-center">
                            <ResilientImage
                              src={perfume.imageUrl}
                              alt={perfume.name}
                              className="w-full h-full object-contain"
                            />
                          </div>
                          <span className="font-bold text-ink text-xs sm:text-sm">
                            {perfume.name}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-ink-muted whitespace-nowrap">
                        {perfume.category}
                      </td>
                      <td className="py-3 px-4 text-xs sm:text-sm font-bold text-ink tabular-nums whitespace-nowrap">
                        {formatEgpPrice(perfume.price)}
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        {isDiscounted ? (
                          <span className="text-accent font-medium">عرض خصم</span>
                        ) : (
                          <span className="text-ink-muted">سعر عادي</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {hasMorePerfumes && onLoadMorePerfumes && (
            <div className="px-4 py-3 border-t border-border bg-surface-alt/40 flex items-center justify-between gap-3">
              <span className="text-xs text-ink-muted tabular-nums">
                تم عرض {perfumes.length} عطر
              </span>
              <button
                type="button"
                disabled={loadingMorePerfumes}
                onClick={onLoadMorePerfumes}
                className="px-4 py-1.5 rounded-lg border border-border bg-surface text-xs font-medium text-ink hover:bg-surface-alt transition-colors disabled:opacity-50"
              >
                {loadingMorePerfumes ? 'جاري التحميل...' : 'تحميل 10 عطور أخرى'}
              </button>
            </div>
          )}
        </div>
      </div>

      <form
        onSubmit={onSaveSettings}
        className="bg-surface border border-border rounded-xl p-6 sm:p-8 space-y-6"
      >
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-bold text-ink">
            إعدادات البراند والتواصل عبر واتساب
          </h2>
          <p className="text-sm text-ink-muted">
            تتحكم هذه الإعدادات في شعار المتجر، ورقم واتساب الذي تصله الطلبات، وعناوين القسم الرئيسي.
          </p>
        </div>

        {/* Brand Logo Upload & Preview */}
        <div className="rounded-xl border border-border bg-canvas p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <BrandMark
                logoUrl={settingsForm.logoUrl}
                brandName={settingsForm.brandName}
                sizeClass="w-24 h-14"
              />
              <div className="space-y-1">
                <div className="text-sm font-bold text-ink">
                  شعار المتجر (اللوجو بجوار الاسم)
                </div>
                <div className="flex items-center gap-2 text-xs text-ink-muted">
                  <span>المعاينة بجوار الاسم:</span>
                  <span className="inline-flex items-center gap-1.5 font-brand font-bold text-ink bg-surface border border-border rounded-md px-2 py-0.5">
                    <BrandMark
                      logoUrl={settingsForm.logoUrl}
                      brandName={settingsForm.brandName}
                      sizeClass="w-8 h-5"
                    />
                    <span>{settingsForm.brandName}</span>
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-accent text-accent-contrast text-xs font-medium cursor-pointer hover:bg-accent-hover transition-colors min-h-[40px]">
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>رفع صورة اللوجو</span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={saving}
                  onChange={handleLogoImageUpload}
                  className="sr-only"
                />
              </label>
              {settingsForm.logoUrl?.trim() && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleClearLogo}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-border bg-surface text-xs font-medium text-danger hover:bg-danger/5 transition-colors min-h-[40px] disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>إزالة الشعار</span>
                </button>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-ink-muted">
              أو أدخل رابط مباشر لصورة الشعار (اختياري)
            </label>
            <input
              type="text"
              dir="ltr"
              value={settingsForm.logoUrl || ''}
              onChange={(e) => setSettingsForm({ ...settingsForm, logoUrl: e.target.value })}
              placeholder="https://... أو ارفع صورة من جهازك أعلاه"
              className="w-full px-3.5 py-2 rounded-lg border border-border bg-surface text-xs text-ink focus:outline-none focus:border-accent"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-ink">
              اسم البراند <RequiredMark />
            </label>
            <input
              type="text"
              required
              value={settingsForm.brandName}
              onChange={(e) => setSettingsForm({ ...settingsForm, brandName: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-ink">
              رقم واتساب تجريبي (12 رقم، مثال: 000000000000) <RequiredMark />
            </label>
            <input
              type="text"
              dir="ltr"
              required
              value={settingsForm.whatsappNumber}
              onChange={(e) =>
                setSettingsForm({ ...settingsForm, whatsappNumber: e.target.value })
              }
              className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink tabular-nums"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-ink">
              رقم الهاتف الظاهر للعملاء <RequiredMark />
            </label>
            <input
              type="text"
              dir="ltr"
              required
              value={settingsForm.phoneDisplay}
              onChange={(e) =>
                setSettingsForm({ ...settingsForm, phoneDisplay: e.target.value })
              }
              className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink tabular-nums"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-ink">
              البريد الإلكتروني <RequiredMark />
            </label>
            <input
              type="email"
              dir="ltr"
              required
              value={settingsForm.email}
              onChange={(e) => setSettingsForm({ ...settingsForm, email: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-ink">
              العنوان والتوصيل <RequiredMark />
            </label>
            <input
              type="text"
              required
              value={settingsForm.address}
              onChange={(e) => setSettingsForm({ ...settingsForm, address: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-ink">
              ساعات العمل <RequiredMark />
            </label>
            <input
              type="text"
              required
              value={settingsForm.workingHours}
              onChange={(e) => setSettingsForm({ ...settingsForm, workingHours: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink"
            />
          </div>
        </div>

        <div className="space-y-4 pt-4 border-t border-border">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-ink">
              العنوان التسويقي الرئيسي (Hero Headline) <RequiredMark />
            </label>
            <input
              type="text"
              required
              value={settingsForm.heroTitle}
              onChange={(e) => setSettingsForm({ ...settingsForm, heroTitle: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-ink">
              النص التعريفي تحت العنوان الرئيسي <RequiredMark />
            </label>
            <textarea
              rows={2}
              required
              value={settingsForm.heroSubtitle}
              onChange={(e) => setSettingsForm({ ...settingsForm, heroSubtitle: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-lg bg-accent text-accent-contrast text-sm font-medium hover:bg-accent-hover transition-colors disabled:opacity-50"
          >
            {saving ? 'جاري الحفظ...' : 'حفظ إعدادات البراند والهيرو'}
          </button>

          <button
            type="button"
            onClick={() =>
              showNotice('success', 'تم إيقاف التحويل الخارجي إلى واتساب حالياً.')
            }
            className="text-xs font-medium text-whatsapp underline underline-offset-4"
          >
            التحويل إلى واتساب متوقف حالياً
          </button>
        </div>
      </form>
    </div>
  );
}
