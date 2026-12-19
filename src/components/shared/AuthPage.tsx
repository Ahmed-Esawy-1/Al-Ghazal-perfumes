import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { auth, googleAuthProvider } from '../../lib/firebase/firebase';
import { BOOTSTRAPPED_OWNER_EMAIL, syncUserProfile } from '../../lib/firebase/firestoreStore';
import { StoreSettings, UserRole } from '../../types/store';
import { BrandMark } from './BrandMark';
import { LoadingSpinner } from './LoadingSpinner';
import { RequiredMark } from './RequiredMark';

interface AuthPageProps {
  settings: StoreSettings;
  user: User | null;
  userRole: UserRole;
  authLoading: boolean;
  initialMode?: 'login' | 'signup';
  onNavigate: (target: 'home' | 'dashboard' | 'auth') => void;
  onRefreshAuth?: () => Promise<void>;
}

type AuthMode = 'login' | 'signup';

function mapFirebaseAuthError(error: unknown, method: 'google' | 'email' = 'email'): string {
  const code = (error as { code?: string })?.code || '';
  const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'هذا البريد الإلكتروني مسجل بالفعل. يمكنك تسجيل الدخول بدلاً من ذلك.';
    case 'auth/invalid-email':
      return 'صيغة البريد الإلكتروني غير صحيحة.';
    case 'auth/weak-password':
      return 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.';
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
      return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
    case 'auth/too-many-requests':
      return 'تم تنفيذ محاولات كثيرة متتالية. يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.';
    case 'auth/popup-closed-by-user':
      return 'تم إغلاق نافذة تسجيل الدخول عبر Google قبل إتمام العملية.';
    case 'auth/cancelled-popup-request':
      return 'تم إلغاء طلب تسجيل الدخول السابق. يرجى المحاولة مرة أخرى.';
    case 'auth/popup-blocked':
      return 'المتصفح منع نافذة تسجيل الدخول المنبثقة. اسمح بالنوافذ المنبثقة لهذا الموقع أو افتح التطبيق في تبويب مستقل ثم أعد المحاولة.';
    case 'auth/unauthorized-domain':
      return currentHost
        ? `هذا النطاق (${currentHost}) غير مضاف ضمن النطاقات المصرّح بها (Authorized domains) في إعدادات Firebase Authentication لمشروع al-ghazal-perfumes.`
        : 'هذا النطاق غير مضاف ضمن النطاقات المصرّح بها في إعدادات Firebase Authentication.';
    case 'auth/account-exists-with-different-credential':
      return 'هذا البريد مسجل بالفعل بطريقة دخول أخرى (مثل البريد وكلمة المرور).';
    case 'auth/network-request-failed':
      return 'تعذر الاتصال بخدمة المصادقة. تحقق من اتصال الإنترنت وحاول مرة أخرى.';
    case 'auth/operation-not-allowed':
      return method === 'google'
        ? 'تسجيل الدخول بحساب Google غير مفعّل حالياً في Firebase Console. افتح Authentication → Sign-in method ثم فعّل مزوّد Google.'
        : 'تسجيل الدخول بالبريد وكلمة المرور غير مفعّل حالياً. يمكنك تسجيل الدخول مباشرة عبر حساب Google أو تفعيل الدخول بالبريد من إعدادات المصادقة.';
    default:
      return code
        ? `تعذر إتمام العملية حالياً (${code}). يرجى المحاولة مرة أخرى.`
        : 'تعذر إتمام العملية حالياً. يرجى المحاولة مرة أخرى.';
  }
}

function getRoleArabicLabel(role: UserRole): string {
  if (role === 'owner') return 'المالك';
  if (role === 'admin') return 'أدمن';
  return 'مستخدم';
}

export function AuthPage({
  settings,
  user,
  userRole,
  authLoading,
  initialMode = 'login',
  onNavigate,
  onRefreshAuth,
}: AuthPageProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  useEffect(() => {
    setMode(initialMode);
    setFeedback(null);
  }, [initialMode]);

  const handleGoogleAuth = async () => {
    setFeedback(null);
    setSubmitting(true);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code || 'unknown';
      console.error('Google Auth Error:', code, err);
      setFeedback({ type: 'error', text: mapFirebaseAuthError(err, 'google') });
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!email.trim() || !password) {
      setFeedback({ type: 'error', text: 'يرجى إدخال البريد الإلكتروني وكلمة المرور.' });
      return;
    }

    if (mode === 'signup') {
      if (displayName.trim().length < 2) {
        setFeedback({ type: 'error', text: 'يرجى إدخال الاسم بالكامل (حرفان على الأقل).' });
        return;
      }
      if (password.length < 6) {
        setFeedback({ type: 'error', text: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.' });
        return;
      }
      if (password !== confirmPassword) {
        setFeedback({ type: 'error', text: 'كلمتا المرور غير متطابقتين.' });
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: displayName.trim() });
        await syncUserProfile(cred.user.uid, email.trim(), displayName.trim());
        await sendEmailVerification(cred.user).catch(() => undefined);
        const isBootstrappedOwner =
          email.trim().toLowerCase() === BOOTSTRAPPED_OWNER_EMAIL.toLowerCase();
        setFeedback({
          type: 'success',
          text: isBootstrappedOwner
            ? 'تم إنشاء الحساب وإرسال رابط تأكيد البريد الإلكتروني. افتح بريدك لتأكيد الحساب وتفعيل صلاحية المالك، أو سجّل الدخول مباشرة عبر Google.'
            : 'تم إنشاء الحساب وإرسال رابط تأكيد لبريدك الإلكتروني. يمكنك تأكيد بريدك أو تسجيل الدخول عبر Google.',
        });
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
    } catch (err) {
      setFeedback({ type: 'error', text: mapFirebaseAuthError(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async () => {
    setFeedback(null);
    if (!email.trim()) {
      setFeedback({
        type: 'error',
        text: 'أدخل بريدك الإلكتروني أولاً لنرسل لك رابط استعادة كلمة المرور.',
      });
      return;
    }
    setSubmitting(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setFeedback({
        type: 'success',
        text: 'تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني.',
      });
    } catch (err) {
      setFeedback({ type: 'error', text: mapFirebaseAuthError(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    if (!user) return;
    setFeedback(null);
    setSubmitting(true);
    try {
      await sendEmailVerification(user);
      setFeedback({
        type: 'success',
        text: 'تم إرسال رابط تأكيد البريد الإلكتروني إلى بريدك. افتح الرابط ثم اضغط "تحديث حالة الحساب".',
      });
    } catch (err) {
      setFeedback({ type: 'error', text: mapFirebaseAuthError(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefreshVerification = async () => {
    if (!user) return;
    setFeedback(null);
    setSubmitting(true);
    try {
      await user.reload();
      await user.getIdToken(true);
      if (onRefreshAuth) {
        await onRefreshAuth();
      }
      if (auth.currentUser?.emailVerified) {
        setFeedback({
          type: 'success',
          text: 'تم تأكيد البريد الإلكتروني وتحديث صلاحيات حسابك بنجاح.',
        });
      } else {
        setFeedback({
          type: 'error',
          text: 'لم يتم تأكيد البريد الإلكتروني بعد. تحقق من صندوق الوارد أو سجّل الدخول عبر Google.',
        });
      }
    } catch (err) {
      setFeedback({ type: 'error', text: mapFirebaseAuthError(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    setFeedback(null);
    await signOut(auth);
  };

  if (authLoading) {
    return (
      <main className="min-h-[75vh] flex items-center justify-center p-6 bg-canvas">
        <LoadingSpinner label="جاري التحقق من حالة الحساب..." minHeightClass="min-h-[200px]" />
      </main>
    );
  }

  // Signed-in Profile View
  if (user) {
    const canAccessDashboard = userRole === 'owner' || userRole === 'admin';
    const isUnverifiedOwnerEmail =
      !user.emailVerified &&
      (user.email || '').toLowerCase() === BOOTSTRAPPED_OWNER_EMAIL.toLowerCase();

    return (
      <main className="min-h-[80vh] flex items-center justify-center p-4 sm:p-6 bg-canvas">
        <div className="max-w-lg w-full bg-surface border border-border rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex items-start justify-between gap-4 border-b border-border pb-5">
            <div className="space-y-1">
              <div className="text-xs text-ink-muted">
                حساب {settings.brandName} · الصلاحية: <span className="font-bold text-accent">{getRoleArabicLabel(userRole)}</span>
              </div>
              <h1 className="font-display text-3xl font-bold text-ink">
                {user.displayName || user.email?.split('@')[0] || 'مرحباً بك'}
              </h1>
              <p dir="ltr" className="text-sm text-ink-muted text-right">
                {user.email}
              </p>
            </div>
            <div className="w-12 h-12 rounded-full bg-surface-alt border border-border overflow-hidden flex items-center justify-center text-accent shrink-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'صورة الحساب'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : canAccessDashboard ? (
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              ) : (
                <UserIcon className="w-5 h-5" aria-hidden="true" />
              )}
            </div>
          </div>

          {!user.emailVerified && (
            <div className="rounded-lg border border-accent/40 bg-accent/5 p-4 space-y-3">
              <div className="flex items-start gap-2.5 text-xs sm:text-sm text-ink">
                <AlertTriangle className="w-4 h-4 text-accent shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="font-bold">
                    {isUnverifiedOwnerEmail
                      ? 'بريدك هو حساب المالك، لكنه يحتاج لتأكيد البريد الإلكتروني أولاً'
                      : 'البريد الإلكتروني غير مؤكَّد بعد'}
                  </p>
                  <p className="text-xs text-ink-muted leading-relaxed">
                    {isUnverifiedOwnerEmail
                      ? 'للدخول إلى لوحة التحكم بصلاحية المالك فوراً، اضغط "تسجيل الدخول عبر Google" بنفس البريد أو أكّد بريدك من الرسالة المرسلة إليك.'
                      : 'تأكيد البريد الإلكتروني مطلوب لإضافة التقييمات وحماية الحساب.'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleResendVerification}
                  className="px-3 py-2 rounded-lg border border-border bg-surface text-xs font-medium text-ink hover:bg-surface-alt transition-colors disabled:opacity-50"
                >
                  إعادة إرسال رابط التأكيد
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleRefreshVerification}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-accent text-accent-contrast text-xs font-medium hover:bg-accent-hover transition-colors disabled:opacity-50"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>تحديث حالة الحساب</span>
                </button>
                {isUnverifiedOwnerEmail && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleGoogleAuth}
                    className="px-3 py-2 rounded-lg border border-border bg-canvas text-xs font-medium text-ink hover:bg-surface-alt transition-colors disabled:opacity-50"
                  >
                    تسجيل الدخول عبر Google
                  </button>
                )}
              </div>
            </div>
          )}

          {feedback && (
            <div
              role={feedback.type === 'error' ? 'alert' : 'status'}
              className={`rounded-lg border px-4 py-3 text-xs sm:text-sm flex items-center gap-2 ${
                feedback.type === 'error'
                  ? 'border-danger/40 bg-danger/5 text-danger'
                  : 'border-whatsapp/30 bg-whatsapp/5 text-whatsapp'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{feedback.text}</span>
            </div>
          )}

          <p className="text-sm text-ink-muted leading-relaxed">
            {userRole === 'owner'
              ? 'أنت مسجل بصلاحية المالك. يمكنك إدارة العطور والعروض والإعدادات، بالإضافة إلى ترقية أو إزالة المشرفين (Admins).'
              : userRole === 'admin'
              ? 'أنت مسجل بصلاحية أدمن. يمكنك الدخول إلى لوحة التحكم لإدارة العطور والعروض وإعدادات المتجر.'
              : 'أنت مسجل كحساب مستخدم. يمكنك تصفح تشكيلة عطور El Ghazal والطلب مباشرة عبر واتساب.'}
          </p>

          <div className="flex flex-col sm:flex-row flex-wrap gap-3 pt-2">
            {canAccessDashboard && (
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-accent text-accent-contrast text-sm font-medium hover:bg-accent-hover transition-colors min-h-[44px]"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>الانتقال إلى لوحة التحكم</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg border border-border bg-canvas text-ink text-sm font-medium hover:bg-surface-alt transition-colors min-h-[44px]"
            >
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>العودة إلى المتجر</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg border border-border bg-surface text-danger text-sm font-medium hover:bg-danger/5 transition-colors min-h-[44px]"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>تسجيل الخروج</span>
            </button>
          </div>
        </div>
      </main>
    );
  }

  // Signed-out Login & Sign Up View
  return (
    <main className="min-h-[82vh] flex items-center justify-center p-4 sm:p-6 bg-canvas">
      <div className="max-w-md w-full bg-surface border border-border rounded-xl p-6 sm:p-8 space-y-6">
        <div className="space-y-2.5 text-center">
          <div className="flex justify-center">
            <BrandMark
              logoUrl={settings.logoUrl}
              brandName={settings.brandName}
              sizeClass="w-24 h-14"
            />
          </div>
          <p className="text-xs font-medium text-accent">{settings.brandName}</p>
          <h1 className="font-display text-3xl font-bold text-ink">
            {mode === 'login' ? 'تسجيل الدخول' : 'إنشاء حساب مستخدم'}
          </h1>
          <p className="text-xs sm:text-sm text-ink-muted">
            {mode === 'login'
              ? 'سجّل الدخول بحساب Google أو بالبريد الإلكتروني وكلمة المرور.'
              : 'أنشئ حساب مستخدم جديد بالبريد الإلكتروني أو عبر Google.'}
          </p>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-surface-alt border border-border">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setFeedback(null);
            }}
            className={`py-2 rounded-md text-xs sm:text-sm font-medium transition-colors ${
              mode === 'login'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            تسجيل الدخول
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setFeedback(null);
            }}
            className={`py-2 rounded-md text-xs sm:text-sm font-medium transition-colors ${
              mode === 'signup'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            إنشاء حساب جديد
          </button>
        </div>

        {/* Google Auth Button */}
        <button
          type="button"
          disabled={submitting}
          onClick={handleGoogleAuth}
          className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-3 rounded-lg border border-border bg-canvas text-ink text-sm font-medium hover:bg-surface-alt transition-colors min-h-[44px] disabled:opacity-50"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z"
            />
          </svg>
          <span>{mode === 'login' ? 'تسجيل الدخول عبر Google' : 'إنشاء حساب عبر Google'}</span>
        </button>

        <div className="relative flex items-center">
          <div className="flex-1 border-t border-border" />
          <span className="px-3 text-xs text-ink-muted">أو بالبريد الإلكتروني</span>
          <div className="flex-1 border-t border-border" />
        </div>

        {/* Email & Password Form */}
        <form onSubmit={handleEmailAuth} className="space-y-4">
          {mode === 'signup' && (
            <div className="space-y-1.5">
              <label htmlFor="auth-name" className="block text-xs font-medium text-ink">
                الاسم بالكامل <RequiredMark />
              </label>
              <div className="relative">
                <UserIcon
                  className="w-4 h-4 text-ink-muted absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="مثال: أحمد محمد"
                  className="w-full pr-10 pl-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink focus:outline-none focus:border-accent"
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="auth-email" className="block text-xs font-medium text-ink">
              البريد الإلكتروني <RequiredMark />
            </label>
            <div className="relative">
              <Mail
                className="w-4 h-4 text-ink-muted absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="auth-email"
                type="email"
                dir="ltr"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full pr-10 pl-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink text-right focus:outline-none focus:border-accent"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="auth-password" className="block text-xs font-medium text-ink">
                كلمة المرور <RequiredMark />
              </label>
              {mode === 'login' && (
                <button
                  type="button"
                  onClick={handleResetPassword}
                  className="text-xs text-accent hover:underline"
                >
                  نسيت كلمة المرور؟
                </button>
              )}
            </div>
            <div className="relative">
              <Lock
                className="w-4 h-4 text-ink-muted absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="auth-password"
                type="password"
                dir="ltr"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pr-10 pl-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink text-right focus:outline-none focus:border-accent"
              />
            </div>
          </div>

          {mode === 'signup' && (
            <div className="space-y-1.5">
              <label htmlFor="auth-confirm-password" className="block text-xs font-medium text-ink">
                تأكيد كلمة المرور <RequiredMark />
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-ink-muted absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="auth-confirm-password"
                  type="password"
                  dir="ltr"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pr-10 pl-3.5 py-2.5 rounded-lg border border-border bg-canvas text-sm text-ink text-right focus:outline-none focus:border-accent"
                />
              </div>
              <p className="text-xs text-ink-muted">
                إنشاء الحساب يمنحك صلاحية مستخدم عادي فقط.
              </p>
            </div>
          )}

          {feedback && (
            <p
              role={feedback.type === 'error' ? 'alert' : 'status'}
              className={`text-xs font-medium leading-relaxed ${
                feedback.type === 'error' ? 'text-danger' : 'text-whatsapp'
              }`}
            >
              {feedback.text}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full px-5 py-3 rounded-lg bg-ink text-surface text-sm font-medium hover:bg-ink/90 transition-colors min-h-[44px] disabled:opacity-50"
          >
            {submitting
              ? 'جاري التنفيذ...'
              : mode === 'login'
              ? 'دخول بالبريد الإلكتروني'
              : 'إنشاء حساب مستخدم'}
          </button>
        </form>

        <div className="text-center pt-1">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="text-xs text-ink-muted hover:text-ink transition-colors"
          >
            العودة إلى صفحة المتجر
          </button>
        </div>
      </div>
    </main>
  );
}
