import { useEffect, useRef, useState } from 'react';
import { Lock, Mail, Phone, Store, User, X } from 'lucide-react';
import { authFirebase, authGoogle, authLogin, authRegister } from '../lib/api';
import type { Language, PublicPlatformConfig, PublicUser } from '../types';

interface AuthModalProps {
  open: boolean;
  initialMode?: 'login' | 'register';
  lang: Language;
  googleClientId: string;
  firebaseConfigured?: boolean;
  firebaseConfig?: PublicPlatformConfig['firebaseConfigPreview'];
  inviteCode?: string;
  prefillEmail?: string;
  onClose: () => void;
  onSuccess: (token: string, user: PublicUser) => void;
}

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (cfg: {
            client_id: string;
            callback: (res: { credential?: string }) => void;
          }) => void;
          renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
        };
      };
    };
  }
}

async function getFirebaseClientAuth(cfg: NonNullable<PublicPlatformConfig['firebaseConfigPreview']>) {
  const { getApps, initializeApp } = await import('firebase/app');
  const { getAuth } = await import('firebase/auth');
  const existing = getApps().find((a) => a.name === 'menuplus-runtime');
  const app = existing || initializeApp(cfg, 'menuplus-runtime');
  return getAuth(app);
}

export function AuthModal({
  open,
  initialMode = 'register',
  lang,
  googleClientId,
  firebaseConfigured = false,
  firebaseConfig = null,
  inviteCode,
  prefillEmail,
  onClose,
  onSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [restaurantName, setRestaurantName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [googleNotice, setGoogleNotice] = useState(false);
  const googleBtnRef = useRef<HTMLDivElement | null>(null);

  const hasFirebase = Boolean(firebaseConfigured && firebaseConfig?.apiKey && firebaseConfig?.projectId);

  useEffect(() => {
    setMode(initialMode);
    setError('');
    setGoogleNotice(false);
    if (open && prefillEmail) {
      setEmail(prefillEmail);
    }
  }, [initialMode, open, prefillEmail]);

  useEffect(() => {
    if (!open || hasFirebase || !googleClientId || !googleBtnRef.current) return;

    const initGoogle = () => {
      if (!window.google || !googleBtnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response) => {
          if (!response.credential) return;
          setLoading(true);
          setError('');
          try {
            const data = await authGoogle(response.credential);
            onSuccess(data.token, data.user);
          } catch (err) {
            setError(err instanceof Error ? err.message : 'تعذر تسجيل الدخول عبر Google.');
          } finally {
            setLoading(false);
          }
        },
      });
      googleBtnRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'filled_black',
        size: 'large',
        width: 340,
        text: 'continue_with',
      });
    };

    if (window.google) {
      initGoogle();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initGoogle;
    document.head.appendChild(script);
  }, [open, hasFirebase, googleClientId, onSuccess]);

  if (!open) return null;

  const isAr = lang === 'ar';

  const handleFirebaseGoogle = async () => {
    if (!hasFirebase || !firebaseConfig) {
      setGoogleNotice(true);
      return;
    }
    setError('');
    setLoading(true);
    try {
      const { GoogleAuthProvider, signInWithPopup } = await import('firebase/auth');
      const auth = await getFirebaseClientAuth(firebaseConfig);
      const provider = new GoogleAuthProvider();
      const cred = await signInWithPopup(auth, provider);
      const idToken = await cred.user.getIdToken();
      const res = await authFirebase({
        idToken,
        name: cred.user.displayName || undefined,
      });
      onSuccess(res.token, res.user);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر المتابعة عبر Google Firebase.'
          : 'Firebase Google sign-in failed.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (hasFirebase && firebaseConfig) {
        const {
          createUserWithEmailAndPassword,
          signInWithEmailAndPassword,
          updateProfile,
        } = await import('firebase/auth');
        const auth = await getFirebaseClientAuth(firebaseConfig);
        if (mode === 'register') {
          const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
          if (name.trim()) {
            await updateProfile(cred.user, { displayName: name.trim() }).catch(() => undefined);
          }
          const idToken = await cred.user.getIdToken();
          const res = await authFirebase({
            idToken,
            name: name.trim(),
            restaurantName: restaurantName.trim(),
            phone: phone.trim(),
          });
          onSuccess(res.token, res.user);
        } else {
          const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
          const idToken = await cred.user.getIdToken();
          const res = await authFirebase({ idToken });
          onSuccess(res.token, res.user);
        }
      } else if (mode === 'register') {
        const res = await authRegister({
          name,
          email,
          password,
          restaurantName,
          phone: phone.trim(),
        });
        onSuccess(res.token, res.user);
      } else {
        const res = await authLogin({ email, password });
        onSuccess(res.token, res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ أثناء المصادقة.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-md bg-[#12100E] border border-[#2D261E] rounded-2xl p-6 sm:p-8 relative">
        <button
          type="button"
          onClick={onClose}
          aria-label={isAr ? 'إغلاق' : 'Close'}
          className="absolute top-4 left-4 p-2 rounded-lg text-[#A89D8D] hover:text-[#F5EFE6] hover:bg-[#191612] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-6">
          <h2 className="text-2xl font-bold text-[#F5EFE6]">
            {mode === 'register'
              ? isAr
                ? 'إنشاء حساب مطعم جديد'
                : 'Create Restaurant Account'
              : isAr
              ? 'تسجيل الدخول إلى Menu Plus'
              : 'Sign In to Menu Plus'}
          </h2>
          <p className="mt-1.5 text-sm text-[#A89D8D]">
            {isAr
              ? 'أنشئ المنيو الرقمي والباركود لمطعمك مع تجربة مجانية 7 أيام.'
              : 'Launch your digital QR menu with a 7-day full-access free trial.'}
          </p>
          {inviteCode && (
            <div className="mt-3 p-3 rounded-xl bg-[#D4AF6A]/10 border border-[#D4AF6A]/40 text-xs text-[#E6DCCB] leading-relaxed">
              {isAr
                ? 'تمت دعوتك كمشرف إدارة منيو على المنصة. أنشئ حسابك أو سجّل الدخول بالبريد المدعو للانضمام فوراً.'
                : 'You have been invited as a Menu Supervisor. Sign up or sign in with your invited email to join.'}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 bg-[#090807] border border-[#29231B] rounded-lg mb-6">
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              mode === 'register' ? 'bg-[#D4AF6A] text-[#090807]' : 'text-[#A89D8D] hover:text-[#F5EFE6]'
            }`}
          >
            {isAr ? 'إنشاء حساب' : 'Sign Up'}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              mode === 'login' ? 'bg-[#D4AF6A] text-[#090807]' : 'text-[#A89D8D] hover:text-[#F5EFE6]'
            }`}
          >
            {isAr ? 'تسجيل الدخول' : 'Sign In'}
          </button>
        </div>

        {!hasFirebase && googleClientId ? (
          <div className="mb-5 flex justify-center">
            <div ref={googleBtnRef} />
          </div>
        ) : (
          <div className="mb-5">
            <button
              type="button"
              disabled={loading}
              onClick={handleFirebaseGoogle}
              className="w-full py-2.5 px-4 rounded-lg border border-[#2D261E] bg-[#191612] hover:border-[#D4AF6A] text-sm font-medium text-[#F5EFE6] flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
                />
              </svg>
              <span>{isAr ? 'المتابعة عبر Google' : 'Continue with Google'}</span>
            </button>
            {googleNotice && (
              <div className="mt-2 p-3 rounded-lg bg-[#191612] border border-[#D4AF6A]/30 text-xs text-[#E6DCCB]">
                <p>
                  {isAr
                    ? 'تسجيل الدخول السريع عبر Google قيد التفعيل؛ يمكنك إنشاء حسابك أو الدخول بالبريد الإلكتروني مباشرة أدناه.'
                    : 'Google Sign-In is being finalized. You can sign up or sign in directly with email below.'}
                </p>
              </div>
            )}
          </div>
        )}

        <div className="relative flex items-center justify-center my-4">
          <div className="border-t border-[#29231B] w-full" />
          <span className="px-3 bg-[#12100E] text-xs text-[#A89D8D] whitespace-nowrap">
            {isAr ? 'أو بالبريد الإلكتروني' : 'or with email'}
          </span>
          <div className="border-t border-[#29231B] w-full" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-medium text-[#E6DCCB] mb-1.5">
                  {isAr ? 'الاسم الكامل' : 'Full Name'}
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#A89D8D] absolute top-3 right-3" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={isAr ? 'أحمد السالم' : 'John Smith'}
                    className="w-full bg-[#090807] border border-[#2D261E] rounded-lg pr-10 pl-3 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                  />
                </div>
              </div>
              {!inviteCode && (
                <div>
                  <label className="block text-xs font-medium text-[#E6DCCB] mb-1.5">
                    {isAr ? 'اسم المطعم أو المقهى' : 'Restaurant / Café Name'}
                  </label>
                  <div className="relative">
                    <Store className="w-4 h-4 text-[#A89D8D] absolute top-3 right-3" />
                    <input
                      type="text"
                      required={!inviteCode}
                      value={restaurantName}
                      onChange={(e) => setRestaurantName(e.target.value)}
                      placeholder={isAr ? 'مطعم قصر الضيافة' : 'Royal Terrace'}
                      className="w-full bg-[#090807] border border-[#2D261E] rounded-lg pr-10 pl-3 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                    />
                  </div>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-[#E6DCCB] mb-1.5">
                  {isAr ? 'رقم الهاتف / الجوال (للتواصل وتنبيهات الحساب)' : 'Phone Number (Account & Contact)'}
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#A89D8D] absolute top-3 right-3" />
                  <input
                    type="tel"
                    required
                    dir="ltr"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+966 5X XXX XXXX"
                    className="w-full bg-[#090807] border border-[#2D261E] rounded-lg pr-10 pl-3 py-2.5 text-sm font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-[#E6DCCB] mb-1.5">
              {isAr ? 'البريد الإلكتروني' : 'Email Address'}
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#A89D8D] absolute top-3 right-3" />
              <input
                type="email"
                required
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@restaurant.com"
                className="w-full bg-[#090807] border border-[#2D261E] rounded-lg pr-10 pl-3 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#E6DCCB] mb-1.5">
              {isAr ? 'كلمة المرور' : 'Password'}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#A89D8D] absolute top-3 right-3" />
              <input
                type="password"
                required
                minLength={6}
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                className="w-full bg-[#090807] border border-[#2D261E] rounded-lg pr-10 pl-3 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
              />
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-950/60 border border-red-800/60 text-xs text-red-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 rounded-lg bg-[#D4AF6A] text-[#090807] text-sm font-bold hover:bg-[#E2C285] disabled:opacity-60 transition-colors"
          >
            {loading
              ? isAr
                ? 'جاري المعالجة...'
                : 'Processing...'
              : mode === 'register'
              ? isAr
                ? 'إنشاء الحساب والدخول للوحة المطعم'
                : 'Create Account & Open Dashboard'
              : isAr
              ? 'تسجيل الدخول'
              : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
