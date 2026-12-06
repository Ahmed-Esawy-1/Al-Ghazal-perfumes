import { User } from 'firebase/auth';
import {
  LogIn,
  LogOut,
  Menu,
  ShieldCheck,
  ShoppingBag,
  User as UserIcon,
  UserPlus,
  X,
} from 'lucide-react';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { StoreSettings, UserRole } from '../../types/store';
import { BrandMark } from './BrandMark';

interface NavbarProps {
  settings: StoreSettings;
  route: 'home' | 'dashboard' | 'auth';
  user: User | null;
  userRole: UserRole;
  cartCount: number;
  onOpenCart: () => void;
  onOpenAuth: (mode?: 'login' | 'signup') => void;
  onSignOut: () => void;
  onNavigate: (target: 'home' | 'dashboard' | 'auth', hash?: string) => void;
}

function getRoleArabicLabel(role: UserRole): string {
  if (role === 'owner') return 'المالك';
  if (role === 'admin') return 'أدمن';
  return 'مستخدم';
}

export const Navbar = memo(function Navbar({
  settings,
  route,
  user,
  userRole,
  cartCount,
  onOpenCart,
  onOpenAuth,
  onSignOut,
  onNavigate,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [avatarImgFailed, setAvatarImgFailed] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  const canAccessDashboard = userRole === 'owner' || userRole === 'admin';

  useEffect(() => {
    setAvatarImgFailed(false);
  }, [user?.photoURL]);

  useEffect(() => {
    if (!accountMenuOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        accountMenuRef.current &&
        !accountMenuRef.current.contains(event.target as Node)
      ) {
        setAccountMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAccountMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [accountMenuOpen]);

  const handleLinkClick = useCallback(
    (target: 'home' | 'dashboard' | 'auth', hash?: string) => {
      setMobileOpen(false);
      setAccountMenuOpen(false);
      onNavigate(target, hash);
    },
    [onNavigate]
  );

  const toggleMobile = useCallback(() => {
    setMobileOpen((prev) => !prev);
  }, []);

  const userInitial =
    user?.displayName?.trim().charAt(0).toUpperCase() ||
    user?.email?.trim().charAt(0).toUpperCase() ||
    '';

  return (
    <header className="sticky top-0 z-40 bg-canvas/95 backdrop-blur-sm border-b border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand Logo + Wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('home');
          }}
          className="inline-flex items-center gap-2.5 font-brand text-2xl font-bold tracking-tight text-ink whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        >
          <BrandMark logoUrl={settings.logoUrl} brandName={settings.brandName} sizeClass="w-16 h-10" />
          <span>{settings.brandName}</span>
        </a>

        {/* Zone 2: Page section links ONLY */}
        <nav
          aria-label="أقسام الصفحة"
          className="hidden md:flex items-center gap-4 lg:gap-6 text-sm font-medium text-ink-muted"
        >
          <a
            href="/#discounts"
            onClick={(e) => {
              e.preventDefault();
              handleLinkClick('home', '#discounts');
            }}
            className="hover:text-ink hover:underline underline-offset-8 decoration-accent transition-colors whitespace-nowrap shrink-0 py-1"
          >
            الخصومات
          </a>
          <a
            href="/#perfumes"
            onClick={(e) => {
              e.preventDefault();
              handleLinkClick('home', '#perfumes');
            }}
            className="hover:text-ink hover:underline underline-offset-8 decoration-accent transition-colors whitespace-nowrap shrink-0 py-1"
          >
            العطور
          </a>
          <a
            href="/#offers"
            onClick={(e) => {
              e.preventDefault();
              handleLinkClick('home', '#offers');
            }}
            className="hover:text-ink hover:underline underline-offset-8 decoration-accent transition-colors whitespace-nowrap shrink-0 py-1"
          >
            العروض
          </a>
          <a
            href="/#reviews"
            onClick={(e) => {
              e.preventDefault();
              handleLinkClick('home', '#reviews');
            }}
            className="hover:text-ink hover:underline underline-offset-8 decoration-accent transition-colors whitespace-nowrap shrink-0 py-1"
          >
            التقييمات
          </a>
          <a
            href="/#shipping"
            onClick={(e) => {
              e.preventDefault();
              handleLinkClick('home', '#shipping');
            }}
            className="hover:text-ink hover:underline underline-offset-8 decoration-accent transition-colors whitespace-nowrap shrink-0 py-1"
          >
            التوصيل
          </a>
          <a
            href="/#contact"
            onClick={(e) => {
              e.preventDefault();
              handleLinkClick('home', '#contact');
            }}
            className="hover:text-ink hover:underline underline-offset-8 decoration-accent transition-colors whitespace-nowrap shrink-0 py-1"
          >
            تواصل معنا
          </a>
        </nav>

        {/* Zone 3: Compact Cart Badge + User Avatar Dropdown + Mobile Menu */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Compact Cart Button with corner numeric badge */}
          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`فتح سلة المشتريات (${cartCount})`}
            className="relative inline-flex items-center justify-center w-10 h-10 rounded-lg border border-border bg-surface text-ink hover:border-accent/60 hover:bg-surface-alt transition-colors shrink-0"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span
              aria-hidden="true"
              className="absolute -top-1.5 -left-1.5 min-w-[20px] h-5 px-1 rounded-full bg-accent text-accent-contrast text-[11px] font-bold tabular-nums flex items-center justify-center leading-none border border-surface"
            >
              {cartCount}
            </span>
          </button>

          {/* Profile Avatar + Account Dropdown */}
          <div ref={accountMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setAccountMenuOpen((prev) => !prev)}
              aria-label={user ? 'قائمة الحساب الشخصي' : 'تسجيل الدخول أو إنشاء حساب'}
              aria-expanded={accountMenuOpen}
              aria-haspopup="menu"
              className={`inline-flex items-center justify-center w-10 h-10 rounded-full border transition-colors overflow-hidden shrink-0 ${
                accountMenuOpen || route === 'auth' || route === 'dashboard'
                  ? 'border-accent bg-surface-alt text-accent'
                  : 'border-border bg-surface text-ink hover:border-accent/60'
              }`}
            >
              {user?.photoURL && !avatarImgFailed ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'صورة الحساب'}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : user && userInitial ? (
                <span className="text-xs font-bold text-ink">{userInitial}</span>
              ) : (
                <UserIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
            </button>

            {accountMenuOpen && (
              <div
                role="menu"
                aria-label="خيارات الحساب"
                className="absolute left-0 top-12 w-60 rounded-xl border border-border bg-surface shadow-xl p-1.5 z-50 space-y-1"
              >
                {user ? (
                  <>
                    <div className="px-3 py-2 border-b border-border/80 space-y-0.5">
                      <p className="text-xs font-bold text-ink truncate">
                        {user.displayName || user.email?.split('@')[0] || 'حسابي'}
                      </p>
                      <p dir="ltr" className="text-[11px] text-ink-muted truncate text-right">
                        {user.email}
                      </p>
                      <p className="text-[11px] font-semibold text-accent">
                        الصلاحية: {getRoleArabicLabel(userRole)}
                      </p>
                    </div>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleLinkClick('auth')}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs sm:text-sm text-ink hover:bg-surface-alt transition-colors text-right"
                    >
                      <UserIcon className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
                      <span>عرض الحساب</span>
                    </button>

                    {canAccessDashboard && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleLinkClick('dashboard')}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium text-accent hover:bg-surface-alt transition-colors text-right"
                      >
                        <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>لوحة التحكم</span>
                      </button>
                    )}

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        onSignOut();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs sm:text-sm text-danger hover:bg-danger/5 transition-colors text-right"
                    >
                      <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>تسجيل الخروج</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        onOpenAuth('login');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs sm:text-sm font-medium text-ink hover:bg-surface-alt transition-colors text-right"
                    >
                      <LogIn className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
                      <span>تسجيل الدخول</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        onOpenAuth('signup');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs sm:text-sm font-medium text-ink hover:bg-surface-alt transition-colors text-right"
                    >
                      <UserPlus className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
                      <span>إنشاء حساب جديد</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={toggleMobile}
            aria-label={mobileOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-border bg-surface text-ink hover:bg-surface-alt transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer — Page Sections Only */}
      {mobileOpen && (
        <div className="md:hidden border-t border-border bg-surface px-4 py-4">
          <nav aria-label="أقسام الصفحة للجوال" className="flex flex-col gap-1">
            <a
              href="/#discounts"
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick('home', '#discounts');
              }}
              className="px-3 py-3 rounded-lg text-sm font-medium text-ink hover:bg-surface-alt transition-colors"
            >
              الخصومات وأسعار التوفير
            </a>
            <a
              href="/#perfumes"
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick('home', '#perfumes');
              }}
              className="px-3 py-3 rounded-lg text-sm font-medium text-ink hover:bg-surface-alt transition-colors"
            >
              العطور
            </a>
            <a
              href="/#offers"
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick('home', '#offers');
              }}
              className="px-3 py-3 rounded-lg text-sm font-medium text-ink hover:bg-surface-alt transition-colors"
            >
              العروض
            </a>
            <a
              href="/#reviews"
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick('home', '#reviews');
              }}
              className="px-3 py-3 rounded-lg text-sm font-medium text-ink hover:bg-surface-alt transition-colors"
            >
              آراء العملاء
            </a>
            <a
              href="/#shipping"
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick('home', '#shipping');
              }}
              className="px-3 py-3 rounded-lg text-sm font-medium text-ink hover:bg-surface-alt transition-colors"
            >
              أسعار التوصيل للمحافظات
            </a>
            <a
              href="/#faq"
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick('home', '#faq');
              }}
              className="px-3 py-3 rounded-lg text-sm font-medium text-ink hover:bg-surface-alt transition-colors"
            >
              الأسئلة الشائعة
            </a>
            <a
              href="/#contact"
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick('home', '#contact');
              }}
              className="px-3 py-3 rounded-lg text-sm font-medium text-ink hover:bg-surface-alt transition-colors"
            >
              تواصل معنا
            </a>
          </nav>
        </div>
      )}
    </header>
  );
});
