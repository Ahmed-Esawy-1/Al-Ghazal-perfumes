import { signOut, User } from 'firebase/auth';
import {
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  ShieldCheck,
  Star,
  Truck,
  Users,
  X,
} from 'lucide-react';
import React, { memo, useCallback, useEffect, useState } from 'react';
import { auth } from '../../lib/firebase/firebase';
import {
  BOOTSTRAPPED_OWNER_EMAIL,
  DASHBOARD_PERFUMES_PAGE_SIZE,
  fetchAllPerfumesForDashboardSearch,
  fetchDashboardPerfumesCount,
  fetchDashboardPerfumesPage,
  saveStoreSettings,
  subscribeRegisteredUsers,
} from '../../lib/firebase/firestoreStore';
import {
  Category,
  CustomerReview,
  FaqItem,
  Offer,
  Perfume,
  ShippingRate,
  StoreSettings,
  UserAccount,
  UserRole,
} from '../../types/store';
import { BrandMark } from '../shared/BrandMark';
import { LoadingSpinner } from '../shared/LoadingSpinner';
import { AdminsTab } from './AdminsTab';
import { BrandHeroTab } from './BrandHeroTab';
import { CategoriesTab } from './CategoriesTab';
import { FaqsTab } from './FaqsTab';
import { OffersTab } from './OffersTab';
import { PerfumesTab } from './PerfumesTab';
import { ReviewsTab } from './ReviewsTab';
import { ShippingTab } from './ShippingTab';
import { DashboardNotice, DashboardTab } from './types';

interface AdminDashboardProps {
  categories: Category[];
  offers: Offer[];
  shippingRates: ShippingRate[];
  reviews: CustomerReview[];
  faqs: FaqItem[];
  settings: StoreSettings;
  user: User | null;
  userRole: UserRole;
  authLoading: boolean;
  onBackToStore: () => void;
  onOpenAuth: () => void;
}

export const AdminDashboard = memo(function AdminDashboard({
  categories,
  offers,
  shippingRates,
  reviews,
  faqs,
  settings,
  user,
  userRole,
  authLoading,
  onBackToStore,
  onOpenAuth,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<DashboardTab>('perfumes');
  const [statusMessage, setStatusMessage] = useState<DashboardNotice | null>(null);
  const [saving, setSaving] = useState(false);

  // Brand & Hero settings form state
  const [settingsForm, setSettingsForm] = useState<StoreSettings>(settings);

  // Owner-only Users/Admins list
  const [registeredUsers, setRegisteredUsers] = useState<UserAccount[]>([]);

  const showNotice = useCallback((type: 'success' | 'error', text: string) => {
    setStatusMessage({ type, text });
  }, []);

  // Paginated perfumes inside dashboard (10 by 10)
  const [dashboardPerfumes, setDashboardPerfumes] = useState<Perfume[]>([]);
  const [totalPerfumesCount, setTotalPerfumesCount] = useState<number | null>(null);
  const [lastPerfumeId, setLastPerfumeId] = useState<string | null>(null);
  const [hasMorePerfumes, setHasMorePerfumes] = useState(false);
  const [loadingPerfumes, setLoadingPerfumes] = useState(true);
  const [loadingMorePerfumes, setLoadingMorePerfumes] = useState(false);
  const [allPerfumesLoaded, setAllPerfumesLoaded] = useState(false);



  useEffect(() => {
    if (authLoading || (userRole !== 'owner' && userRole !== 'admin')) return;
    let active = true;
    setLoadingPerfumes(true);
    Promise.all([
      fetchDashboardPerfumesPage({ pageSize: DASHBOARD_PERFUMES_PAGE_SIZE }),
      fetchDashboardPerfumesCount(),
    ])
      .then(([page, count]) => {
        if (!active) return;
        setDashboardPerfumes(page.perfumes);
        setLastPerfumeId(page.lastId);
        setHasMorePerfumes(page.hasMore);
        setTotalPerfumesCount(count);
        setAllPerfumesLoaded(!page.hasMore);
      })
      .catch(() => {
        if (!active) return;
        setHasMorePerfumes(false);
      })
      .finally(() => {
        if (active) setLoadingPerfumes(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, userRole]);

  const handleLoadMorePerfumes = useCallback(async () => {
    if (loadingMorePerfumes || !hasMorePerfumes || !lastPerfumeId) return;
    setLoadingMorePerfumes(true);
    try {
      const page = await fetchDashboardPerfumesPage({
        afterId: lastPerfumeId,
        pageSize: DASHBOARD_PERFUMES_PAGE_SIZE,
      });
      setDashboardPerfumes((prev) => {
        const byId = new Map(prev.map((p) => [p.id, p]));
        page.perfumes.forEach((p) => byId.set(p.id, p));
        return Array.from(byId.values()).sort((a, b) => a.sortOrder - b.sortOrder);
      });
      setLastPerfumeId(page.lastId);
      setHasMorePerfumes(page.hasMore);
      if (!page.hasMore) setAllPerfumesLoaded(true);
    } catch {
      showNotice('error', 'تعذر تحميل المزيد من العطور.');
    } finally {
      setLoadingMorePerfumes(false);
    }
  }, [hasMorePerfumes, lastPerfumeId, loadingMorePerfumes, showNotice]);

  const handlePerfumeSearchActive = useCallback(async () => {
    if (allPerfumesLoaded || !hasMorePerfumes || loadingMorePerfumes) return;
    setLoadingMorePerfumes(true);
    try {
      const allItems = await fetchAllPerfumesForDashboardSearch();
      setDashboardPerfumes(allItems);
      setHasMorePerfumes(false);
      setAllPerfumesLoaded(true);
      setTotalPerfumesCount(allItems.length);
    } catch {
      // Keep already loaded perfumes cleanly
    } finally {
      setLoadingMorePerfumes(false);
    }
  }, [allPerfumesLoaded, hasMorePerfumes, loadingMorePerfumes]);

  const handlePerfumeSaved = useCallback((saved: Perfume, isNew: boolean) => {
    setDashboardPerfumes((prev) => {
      const byId = new Map(prev.map((p) => [p.id, p]));
      byId.set(saved.id, saved);
      return Array.from(byId.values()).sort((a, b) => a.sortOrder - b.sortOrder);
    });
    if (isNew) {
      setTotalPerfumesCount((prev) => (prev !== null ? prev + 1 : prev));
    }
  }, []);

  const handlePerfumeDeleted = useCallback((id: string) => {
    setDashboardPerfumes((prev) => prev.filter((p) => p.id !== id));
    setTotalPerfumesCount((prev) => (prev !== null ? Math.max(0, prev - 1) : prev));
  }, []);

  useEffect(() => {
    setSettingsForm(settings);
  }, [settings]);

  useEffect(() => {
    if (!statusMessage) return;
    const timeoutId = window.setTimeout(
      () => setStatusMessage(null),
      statusMessage.type === 'error' ? 6000 : 4200
    );
    return () => window.clearTimeout(timeoutId);
  }, [statusMessage]);

  useEffect(() => {
    if (userRole !== 'owner') {
      setRegisteredUsers([]);
      if (activeTab === 'admins') {
        setActiveTab('perfumes');
      }
      return;
    }

    const unsub = subscribeRegisteredUsers((list) => {
      setRegisteredUsers(list);
    });
    return () => unsub();
  }, [userRole, activeTab]);



  const handleLogout = useCallback(async () => {
    await signOut(auth);
  }, []);

  const handleSaveSettingsForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const isOwner = userRole === 'owner';
    setSaving(true);
    try {
      await saveStoreSettings(settingsForm, isOwner);
      showNotice('success', 'تم حفظ إعدادات البراند والهيرو بنجاح.');
    } catch {
      showNotice('error', 'تعذر حفظ الإعدادات. يرجى التحقق من المدخلات والصلاحيات.');
    } finally {
      setSaving(false);
    }
  };

  if (authLoading) {
    return (
      <main className="min-h-[75vh] flex items-center justify-center p-6 bg-canvas">
        <LoadingSpinner label="جاري التحقق من صلاحيات الإدارة..." minHeightClass="min-h-[200px]" />
      </main>
    );
  }

  if (!user) {
    return (
      <main className="min-h-[80vh] flex items-center justify-center p-6 bg-canvas">
        <div className="max-w-md w-full bg-surface border border-border rounded-xl p-8 space-y-6 text-center">
          <div className="w-12 h-12 rounded-full bg-surface-alt border border-border flex items-center justify-center mx-auto text-accent">
            <ShieldCheck className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-3xl font-bold text-ink">
              لوحة تحكم {settings.brandName}
            </h1>
            <p className="text-sm text-ink-muted leading-relaxed">
              يرجى تسجيل الدخول بحساب المالك أو الأدمن للوصول إلى لوحة التحكم.
            </p>
          </div>
          <div className="space-y-3">
            <button
              type="button"
              onClick={onOpenAuth}
              className="w-full px-5 py-3 rounded-lg bg-ink text-surface text-sm font-medium hover:bg-ink/90 transition-colors min-h-[44px]"
            >
              الانتقال إلى صفحة تسجيل الدخول
            </button>
            <button
              type="button"
              onClick={onBackToStore}
              className="w-full px-5 py-2.5 rounded-lg border border-border bg-surface text-ink-muted text-sm hover:text-ink transition-colors"
            >
              العودة إلى صفحة المتجر
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (userRole !== 'owner' && userRole !== 'admin') {
    const isUnverifiedOwner =
      !user.emailVerified &&
      (user.email || '').toLowerCase() === BOOTSTRAPPED_OWNER_EMAIL.toLowerCase();

    return (
      <main className="min-h-[80vh] flex items-center justify-center p-6 bg-canvas">
        <div className="max-w-md w-full bg-surface border border-border rounded-xl p-8 space-y-5 text-center">
          <h1 className="font-display text-2xl font-bold text-ink">
            {isUnverifiedOwner ? 'يلزم تأكيد بريد المالك للدخول' : 'صفحة مخصصة للمالك والأدمن فقط'}
          </h1>
          <p className="text-sm text-ink-muted leading-relaxed">
            {isUnverifiedOwner ? (
              <>
                حساب المالك (
                <span dir="ltr" className="font-medium text-ink">
                  {user.email}
                </span>
                ) مسجل حالياً دون تأكيد البريد الإلكتروني. افتح صفحة الحساب لإرسال رابط التأكيد أو سجّل الدخول عبر Google للدخول الفوري إلى لوحة التحكم.
              </>
            ) : (
              <>
                أنت مسجل حالياً كحساب مستخدم (
                <span dir="ltr" className="font-medium text-ink">
                  {user.email}
                </span>
                ). لا يمكنك الدخول إلى لوحة التحكم إلا بعد ترقية حسابك إلى أدمن من قِبل المالك.
              </>
            )}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {isUnverifiedOwner && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-5 py-2.5 rounded-lg bg-accent text-accent-contrast text-sm font-medium hover:bg-accent-hover transition-colors"
              >
                تأكيد الحساب / الدخول عبر Google
              </button>
            )}
            <button
              type="button"
              onClick={onBackToStore}
              className="px-5 py-2.5 rounded-lg bg-ink text-surface text-sm font-medium hover:bg-ink/90 transition-colors"
            >
              العودة للمتجر
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="px-5 py-2.5 rounded-lg border border-border text-sm text-ink hover:bg-surface-alt transition-colors"
            >
              تسجيل الخروج
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-canvas py-8 lg:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Dashboard Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-ink-muted">
              <button
                type="button"
                onClick={onBackToStore}
                className="inline-flex items-center gap-1 hover:text-ink transition-colors"
              >
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                <span>العودة للمتجر</span>
              </button>
              <span aria-hidden="true">/</span>
              <span>لوحة التحكم</span>
              <span aria-hidden="true">·</span>
              <span className="text-accent font-medium">
                {userRole === 'owner' ? 'صلاحية المالك' : 'صلاحية أدمن'}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <BrandMark
                logoUrl={settings.logoUrl}
                brandName={settings.brandName}
                sizeClass="w-16 h-10"
              />
              <h1 className="font-display text-3xl font-bold text-ink">
                إدارة متجر {settings.brandName}
              </h1>
            </div>
          </div>
        </div>

        {/* Top Floating Notification Modal */}
        {statusMessage && (
          <div
            role={statusMessage.type === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            className="fixed top-5 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-md pointer-events-auto"
          >
            <div
              className={`rounded-2xl border bg-surface px-5 py-4 shadow-2xl flex items-start justify-between gap-3.5 transition-all duration-200 ${
                statusMessage.type === 'error' ? 'border-danger/40' : 'border-whatsapp/40'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                    statusMessage.type === 'error'
                      ? 'bg-danger/10 text-danger'
                      : 'bg-whatsapp/10 text-whatsapp'
                  }`}
                >
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="space-y-0.5 pt-0.5">
                  <p className="text-xs font-bold text-ink">
                    {statusMessage.type === 'error' ? 'تعذر إتمام الإجراء' : 'تم الحفظ بنجاح'}
                  </p>
                  <p className="text-sm text-ink-muted leading-snug">{statusMessage.text}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStatusMessage(null)}
                aria-label="إغلاق الإشعار"
                className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-alt transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-border pb-4">
          <button
            type="button"
            onClick={() => setActiveTab('perfumes')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              activeTab === 'perfumes'
                ? 'bg-ink text-surface'
                : 'bg-surface border border-border text-ink-muted hover:text-ink'
            }`}
          >
            العطور ({totalPerfumesCount ?? dashboardPerfumes.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('categories')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              activeTab === 'categories'
                ? 'bg-ink text-surface'
                : 'bg-surface border border-border text-ink-muted hover:text-ink'
            }`}
          >
            التصنيفات ({categories.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('offers')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              activeTab === 'offers'
                ? 'bg-ink text-surface'
                : 'bg-surface border border-border text-ink-muted hover:text-ink'
            }`}
          >
            العروض ({offers.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('shipping')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              activeTab === 'shipping'
                ? 'bg-ink text-surface'
                : 'bg-surface border border-border text-ink-muted hover:text-ink'
            }`}
          >
            <Truck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>أسعار التوصيل ({shippingRates.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('reviews')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              activeTab === 'reviews'
                ? 'bg-ink text-surface'
                : 'bg-surface border border-border text-ink-muted hover:text-ink'
            }`}
          >
            <Star className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>التقييمات ({reviews.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('faqs')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              activeTab === 'faqs'
                ? 'bg-ink text-surface'
                : 'bg-surface border border-border text-ink-muted hover:text-ink'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>الأسئلة الشائعة ({faqs.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('brand')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              activeTab === 'brand'
                ? 'bg-ink text-surface'
                : 'bg-surface border border-border text-ink-muted hover:text-ink'
            }`}
          >
            البراند والهيرو
          </button>

          {userRole === 'owner' && (
            <button
              type="button"
              onClick={() => setActiveTab('admins')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                activeTab === 'admins'
                  ? 'bg-accent text-accent-contrast'
                  : 'bg-surface border border-accent/40 text-accent hover:bg-surface-alt'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>إدارة المشرفين</span>
            </button>
          )}
        </div>

        {/* Active Tab Content */}
        {activeTab === 'perfumes' && (
          <PerfumesTab
            perfumes={dashboardPerfumes}
            totalCount={totalPerfumesCount}
            loading={loadingPerfumes}
            hasMore={hasMorePerfumes}
            loadingMore={loadingMorePerfumes}
            categories={categories}
            user={user}
            saving={saving}
            setSaving={setSaving}
            showNotice={showNotice}
            onManageCategories={() => setActiveTab('categories')}
            onLoadMore={handleLoadMorePerfumes}
            onSearchActive={handlePerfumeSearchActive}
            onPerfumeSaved={handlePerfumeSaved}
            onPerfumeDeleted={handlePerfumeDeleted}
          />
        )}

        {activeTab === 'categories' && (
          <CategoriesTab
            categories={categories}
            saving={saving}
            setSaving={setSaving}
            showNotice={showNotice}
          />
        )}

        {activeTab === 'offers' && (
          <OffersTab
            offers={offers}
            user={user}
            saving={saving}
            setSaving={setSaving}
            showNotice={showNotice}
          />
        )}

        {activeTab === 'shipping' && (
          <ShippingTab
            shippingRates={shippingRates}
            saving={saving}
            setSaving={setSaving}
            showNotice={showNotice}
          />
        )}

        {activeTab === 'reviews' && (
          <ReviewsTab
            reviews={reviews}
            user={user}
            saving={saving}
            setSaving={setSaving}
            showNotice={showNotice}
          />
        )}

        {activeTab === 'faqs' && (
          <FaqsTab
            faqs={faqs}
            saving={saving}
            setSaving={setSaving}
            showNotice={showNotice}
          />
        )}

        {activeTab === 'brand' && (
          <BrandHeroTab
            perfumes={dashboardPerfumes}
            hasMorePerfumes={hasMorePerfumes}
            loadingMorePerfumes={loadingMorePerfumes}
            onLoadMorePerfumes={handleLoadMorePerfumes}
            settingsForm={settingsForm}
            setSettingsForm={setSettingsForm}
            user={user}
            userRole={userRole}
            saving={saving}
            setSaving={setSaving}
            showNotice={showNotice}
            onSaveSettings={handleSaveSettingsForm}
          />
        )}

        {activeTab === 'admins' && userRole === 'owner' && (
          <AdminsTab
            registeredUsers={registeredUsers}
            userRole={userRole}
            saving={saving}
            setSaving={setSaving}
            showNotice={showNotice}
          />
        )}
      </div>
    </main>
  );
});
