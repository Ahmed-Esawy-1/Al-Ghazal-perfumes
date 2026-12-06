import { Check, Copy, ExternalLink, Globe, Search } from 'lucide-react';
import React, { useState } from 'react';
import { StoreSettings } from '../../types/store';
import { RequiredMark } from '../shared/RequiredMark';

interface SeoTabProps {
  settingsForm: StoreSettings;
  setSettingsForm: React.Dispatch<React.SetStateAction<StoreSettings>>;
  saving: boolean;
  onSaveSettings: (e: React.FormEvent) => void;
}

export function SeoTab({
  settingsForm,
  setSettingsForm,
  saving,
  onSaveSettings,
}: SeoTabProps) {
  const [copiedSitemap, setCopiedSitemap] = useState(false);
  const sitemapUrl = `${window.location.origin}/sitemap.xml`;

  const handleCopySitemap = async () => {
    try {
      await navigator.clipboard.writeText(sitemapUrl);
      setCopiedSitemap(true);
      window.setTimeout(() => setCopiedSitemap(false), 2500);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  return (
    <form
      onSubmit={onSaveSettings}
      className="bg-surface border border-border rounded-xl p-6 sm:p-8 space-y-6"
    >
      <div className="space-y-1">
        <div className="flex items-center gap-2 text-accent text-xs font-medium">
          <Globe className="w-4 h-4" aria-hidden="true" />
          <span>Schema.org JSON-LD · OpenGraph · Sitemap.xml · Robots.txt</span>
        </div>
        <h2 className="font-display text-2xl font-bold text-ink">
          إعدادات تحسين محركات البحث (SEO)
        </h2>
      </div>

      <div className="space-y-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <label className="font-medium text-ink">
              عنوان الصفحة لمحركات البحث (Meta Title) <RequiredMark />
            </label>
            <span className="text-ink-muted tabular-nums">
              {settingsForm.seoTitle.length} / 60 حرف مثالي
            </span>
          </div>
          <input
            type="text"
            required
            value={settingsForm.seoTitle}
            onChange={(e) => setSettingsForm({ ...settingsForm, seoTitle: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <label className="font-medium text-ink">
              الوصف لمحركات البحث (Meta Description) <RequiredMark />
            </label>
            <span className="text-ink-muted tabular-nums">
              {settingsForm.seoDescription.length} / 160 حرف مثالي
            </span>
          </div>
          <textarea
            rows={3}
            required
            value={settingsForm.seoDescription}
            onChange={(e) =>
              setSettingsForm({ ...settingsForm, seoDescription: e.target.value })
            }
            className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-ink">الكلمات المفتاحية (Keywords)</label>
          <input
            type="text"
            value={settingsForm.seoKeywords || ''}
            onChange={(e) => setSettingsForm({ ...settingsForm, seoKeywords: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-ink">
            كود إثبات ملكية Google Search Console (اختياري — يعمل حتى بدون دومين)
          </label>
          <input
            type="text"
            dir="ltr"
            placeholder="مثال: abcdef123456... من خيار HTML tag"
            value={settingsForm.googleVerificationCode || ''}
            onChange={(e) =>
              setSettingsForm({ ...settingsForm, googleVerificationCode: e.target.value })
            }
            className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink text-left"
          />
          <p className="text-[11px] text-ink-muted">
            في Google Search Console أضف رابط موقعك (مثل رابط pages.dev) واختر طريقة HTML tag ثم الصق قيمة content هنا.
          </p>
        </div>
      </div>

      {/* Live Google Search Snippet Preview */}
      <div className="rounded-xl border border-border bg-canvas p-5 space-y-2">
        <div className="flex items-center gap-1.5 text-xs text-ink-muted">
          <Search className="w-3.5 h-3.5" aria-hidden="true" />
          <span>معاينة الظهور في نتائج بحث Google</span>
        </div>
        <div className="text-xs text-whatsapp" dir="ltr">
          {window.location.origin}/
        </div>
        <div className="text-lg font-bold text-ink">{settingsForm.seoTitle}</div>
        <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
          {settingsForm.seoDescription}
        </p>
      </div>

      {/* Search Engine Indexing Checklist & Sitemap Link */}
      <div className="rounded-xl border border-border bg-surface-alt/50 p-5 space-y-3">
        <h3 className="text-sm font-bold text-ink">
          تفعيل الأرشفة والظهور في Google و Bing
        </h3>
        <ol className="list-decimal list-inside space-y-1.5 text-xs text-ink-muted leading-relaxed">
          <li>بعد رفع الموقع على Cloudflare Pages، افتح Google Search Console وسجّل رابط موقعك الفعلي.</li>
          <li>اختر التحقق عبر <strong className="text-ink">HTML tag</strong> وانسخ قيمة <code dir="ltr" className="text-ink">content</code> في الخانة أعلاه ثم اضغط حفظ.</li>
          <li>بعد نجاح التحقق، أضف خريطة الموقع التالية في قسم <strong className="text-ink">Sitemaps</strong>:</li>
        </ol>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <code
            dir="ltr"
            className="px-3 py-1.5 rounded-lg border border-border bg-canvas text-xs text-ink break-all"
          >
            {sitemapUrl}
          </code>
          <button
            type="button"
            onClick={handleCopySitemap}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-surface text-xs font-medium text-ink hover:bg-surface-alt transition-colors"
          >
            {copiedSitemap ? (
              <>
                <Check className="w-3.5 h-3.5 text-whatsapp" aria-hidden="true" />
                <span>تم النسخ</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>نسخ رابط Sitemap</span>
              </>
            )}
          </button>
          <a
            href={sitemapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-accent hover:underline"
          >
            <span>معاينة الملف</span>
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="px-6 py-2.5 rounded-lg bg-accent text-accent-contrast text-sm font-medium hover:bg-accent-hover transition-colors disabled:opacity-50"
      >
        {saving ? 'جاري الحفظ...' : 'حفظ إعدادات SEO'}
      </button>
    </form>
  );
}
