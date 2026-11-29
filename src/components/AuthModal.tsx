import { useEffect, useRef, useState } from 'react';
import { Briefcase, ChevronDown, Eye, EyeOff, Lock, Mail, Phone, ShieldCheck, Store, User, X } from 'lucide-react';
import {
  authFirebase,
  authGoogle,
  authLogin,
  authRegister,
  authSupervisorLogin,
  completeAuthOnboarding,
} from '../lib/api';
import {
  BUSINESS_ACTIVITIES,
  COUNTRY_DIAL_CODES,
  type BusinessActivityType,
  type Language,
  type PublicPlatformConfig,
  type PublicUser,
} from '../types';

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

function buildFullPhone(dialCode: string, localNumber: string): string {
  const digits = localNumber.trim().replace(/^0+/, '');
  if (!digits) return '';
  return `${dialCode} ${digits}`;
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
  const [mode, setMode] = useState<'login' | 'register' | 'supervisor'>(initialMode);
  const [name, setName] = useState('');
  const [restaurantName, setRestaurantName] = useState('');
  const [businessType, setBusinessType] = useState<BusinessActivityType>('restaurant');
  const [countryDial, setCountryDial] = useState<string>('+966');
  const [phoneLocal, setPhoneLocal] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [googleNotice, setGoogleNotice] = useState(false);
  const [onboardingSession, setOnboardingSession] = useState<{
    token: string;
    user: PublicUser;
  } | null>(null);
  const googleBtnRef = useRef<HTMLDivElement | null>(null);
  const registerDraftRef = useRef({
    businessType: 'restaurant' as BusinessActivityType,
    restaurantName: '',
    countryDial: '+966',
    phoneLocal: '',
  });

  useEffect(() => {
    registerDraftRef.current = {
      businessType,
      restaurantName,
      countryDial,
      phoneLocal,
    };
  }, [businessType, restaurantName, countryDial, phoneLocal]);

  const hasFirebase = Boolean(firebaseConfigured && firebaseConfig?.apiKey && firebaseConfig?.projectId);

  useEffect(() => {
    setMode(initialMode);
    setError('');
    setGoogleNotice(false);
    setShowPassword(false);
    setOnboardingSession(null);
    if (open && prefillEmail) {
      setEmail(prefillEmail);
    }
  }, [initialMode, open, prefillEmail]);

  useEffect(() => {
    if (!open || onboardingSession || hasFirebase || !googleClientId || !googleBtnRef.current) return;

    const initGoogle = () => {
      if (!window.google || !googleBtnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response) => {
          if (!response.credential) return;
          setLoading(true);
          setError('');
          try {
            const draft = registerDraftRef.current;
            const fullPhone = buildFullPhone(draft.countryDial, draft.phoneLocal);
            const data = await authGoogle(response.credential, {
              businessType: draft.businessType,
              restaurantName: draft.restaurantName.trim() || undefined,
              phone: fullPhone || undefined,
            });
            if (data.needsOnboarding) {
              setRestaurantName((prev) => prev || `مطعم ${data.user.name}`);
              setOnboardingSession({ token: data.token, user: data.user });
            } else {
              onSuccess(data.token, data.user);
            }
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
  }, [open, onboardingSession, hasFirebase, googleClientId, onSuccess]);

  if (!open) return null;

  const isAr = lang === 'ar';
  const activeActivityLabel =
    BUSINESS_ACTIVITIES.find((b) => b.id === businessType)?.[isAr ? 'labelAr' : 'labelEn'] ||
    (isAr ? 'مطعم' : 'Restaurant');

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
      const fullPhone = buildFullPhone(countryDial, phoneLocal);
      const res = await authFirebase({
        idToken,
        name: cred.user.displayName || undefined,
        restaurantName: restaurantName.trim() || undefined,
        businessType: mode === 'register' ? businessType : undefined,
        phone: fullPhone || undefined,
      });
      if (res.needsOnboarding) {
        setRestaurantName((prev) => prev || `مطعم ${res.user.name}`);
        setOnboardingSession({ token: res.token, user: res.user });
      } else {
        onSuccess(res.token, res.user);
      }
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

  const handleCompleteOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onboardingSession) return;
    const fullPhone = buildFullPhone(countryDial, phoneLocal);
    if (!fullPhone || fullPhone.replace(/\D+/g, '').length < 6) {
      setError(
        isAr
          ? 'يرجى اختيار كود الدولة وإدخال رقم هاتف صحيح.'
          : 'Please select a country code and enter a valid phone number.'
      );
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await completeAuthOnboarding(onboardingSession.token, {
        businessType,
        restaurantName: restaurantName.trim() || undefined,
        phone: fullPhone,
      });
      onSuccess(onboardingSession.token, res.user);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر حفظ بيانات النشاط التجاري.'
          : 'Could not save business profile.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const fullPhone = buildFullPhone(countryDial, phoneLocal);
    if ((mode === 'register' || mode === 'supervisor') && (!fullPhone || fullPhone.replace(/\D+/g, '').length < 6)) {
      setError(
        isAr
          ? 'يرجى اختيار كود الدولة وإدخال رقم هاتف صحيح.'
          : 'Please select a country code and enter a valid phone number.'
      );
      return;
    }

    setLoading(true);
    try {
      if (mode === 'supervisor') {
        const res = await authSupervisorLogin({
          email,
          password,
          phone: fullPhone,
        });
        onSuccess(res.token, res.user);
      } else if (hasFirebase && firebaseConfig) {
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
            businessType,
            phone: fullPhone,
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
          businessType,
          phone: fullPhone,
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

  const renderActivitySelector = () => (
    <div>
      <label className="block text-xs font-medium text-[#E6DCCB] mb-1.5 flex items-center gap-1.5">
        <Briefcase className="w-3.5 h-3.5 text-[#D4AF6A]" />
        <span>{isAr ? 'نوع النشاط التجاري' : 'Business Activity'}</span>
      </label>
      <div className="relative">
        <select
          aria-label={isAr ? 'نوع النشاط التجاري' : 'Business Activity'}
          value={businessType}
          onChange={(e) => setBusinessType(e.target.value as BusinessActivityType)}
          className={`w-full appearance-none bg-[#090807] border border-[#2D261E] rounded-lg py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A] cursor-pointer ${
            isAr ? 'pr-3.5 pl-10' : 'pl-3.5 pr-10'
          }`}
        >
          {BUSINESS_ACTIVITIES.map((act) => (
            <option key={act.id} value={act.id}>
              {isAr ? act.labelAr : act.labelEn}
            </option>
          ))}
        </select>
        <ChevronDown
          className={`w-4 h-4 text-[#D4AF6A] pointer-events-none absolute top-3 ${
            isAr ? 'left-3' : 'right-3'
          }`}
        />
      </div>
    </div>
  );

  const renderPhoneWithCountryCode = () => (
    <div>
      <label className="block text-xs font-medium text-[#E6DCCB] mb-1.5">
        {isAr
          ? 'رقم الهاتف / الجوال (اختر كود الدولة مع العلم)'
          : 'Phone Number (Select Country Flag & Code)'}
      </label>
      <div className="flex items-stretch gap-2" dir="ltr">
        <select
          aria-label={isAr ? 'كود الدولة' : 'Country Dial Code'}
          value={countryDial}
          onChange={(e) => setCountryDial(e.target.value)}
          className="w-[155px] shrink-0 bg-[#090807] border border-[#2D261E] rounded-lg px-2.5 py-2.5 text-xs font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
        >
          {COUNTRY_DIAL_CODES.map((c) => (
            <option key={c.code} value={c.dial}>
              {c.flag} {c.dial} · {isAr ? c.nameAr : c.nameEn}
            </option>
          ))}
        </select>
        <div className="relative flex-1 min-w-0">
          <Phone className="w-4 h-4 text-[#A89D8D] absolute top-3 left-3" />
          <input
            type="tel"
            required
            dir="ltr"
            inputMode="tel"
            value={phoneLocal}
            onChange={(e) => setPhoneLocal(e.target.value.replace(/[^\d\s-]/g, ''))}
            placeholder="5X XXX XXXX"
            className="w-full bg-[#090807] border border-[#2D261E] rounded-lg pl-9 pr-3 py-2.5 text-sm font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
          />
        </div>
      </div>
    </div>
  );

  if (onboardingSession) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
        <div className="w-full max-w-md bg-[#12100E] border border-[#2D261E] rounded-2xl p-6 sm:p-8 relative max-h-[92vh] overflow-y-auto">
          <div className="mb-5">
            <div className="text-xs font-bold text-[#D4AF6A] mb-1">
              {isAr ? 'مرحباً بك عبر Google' : 'Welcome via Google'} · {onboardingSession.user.email}
            </div>
            <h2 className="text-xl font-bold text-[#F5EFE6]">
              {isAr ? 'أكمل بيانات نشاطك التجاري' : 'Complete Your Business Details'}
            </h2>
            <p className="mt-1 text-xs text-[#A89D8D]">
              {isAr
                ? 'اختر نوع النشاط (مطعم، كافيه، إلخ) وأضف رقم هاتفك مع كود الدولة للدخول إلى لوحتك.'
                : 'Select your business activity and enter your phone number with country code.'}
            </p>
          </div>

          <form onSubmit={handleCompleteOnboarding} className="space-y-4">
            {renderActivitySelector()}

            <div>
              <label className="block text-xs font-medium text-[#E6DCCB] mb-1.5">
                {isAr ? `اسم الـ${activeActivityLabel}` : `${activeActivityLabel} Name`}
              </label>
              <div className="relative">
                <Store className="w-4 h-4 text-[#A89D8D] absolute top-3 right-3" />
                <input
                  type="text"
                  required
                  value={restaurantName}
                  onChange={(e) => setRestaurantName(e.target.value)}
                  placeholder={isAr ? 'مطعم أو كافيه قصر الضيافة' : 'Royal Lounge & Café'}
                  className="w-full bg-[#090807] border border-[#2D261E] rounded-lg pr-10 pl-3 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                />
              </div>
            </div>

            {renderPhoneWithCountryCode()}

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
                  ? 'جاري الحفظ...'
                  : 'Saving...'
                : isAr
                ? 'حفظ ودخول للوحة التحكم'
                : 'Save & Open Dashboard'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-md bg-[#12100E] border border-[#2D261E] rounded-2xl p-6 sm:p-8 relative max-h-[92vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label={isAr ? 'إغلاق' : 'Close'}
          className="absolute top-4 left-4 p-2 rounded-lg text-[#A89D8D] hover:text-[#F5EFE6] hover:bg-[#191612] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-5">
          <h2 className="text-2xl font-bold text-[#F5EFE6]">
            {mode === 'register'
              ? isAr
                ? 'إنشاء حساب مطعم جديد'
                : 'Create Restaurant Account'
              : mode === 'supervisor'
              ? isAr
                ? 'دخول مشرفي المنيو'
                : 'Menu Supervisor Sign In'
              : isAr
              ? 'تسجيل الدخول إلى Menu Plus'
              : 'Sign In to Menu Plus'}
          </h2>
          <p className="mt-1.5 text-sm text-[#A89D8D]">
            {mode === 'supervisor'
              ? isAr
                ? 'أدخل البريد الإلكتروني وكلمة المرور ورقم الهاتف المسجل من قبل مالك المطعم.'
                : 'Enter the email, password, and phone number registered by the restaurant owner.'
              : isAr
              ? 'أنشئ المنيو الرقمي والباركود لمطعمك مع تجربة مجانية 7 أيام.'
              : 'Launch your digital QR menu with a 7-day free trial.'}
          </p>
          {inviteCode && (
            <div className="mt-3 p-3 rounded-xl bg-[#D4AF6A]/10 border border-[#D4AF6A]/40 text-xs text-[#E6DCCB] leading-relaxed">
              {isAr
                ? 'تمت دعوتك كمشرف إدارة منيو على المنصة. أنشئ حسابك أو سجّل الدخول بالبريد المدعو للانضمام فوراً.'
                : 'You have been invited as a Menu Supervisor. Sign up or sign in with your invited email to join.'}
            </div>
          )}
        </div>

        <div className="grid grid-cols-3 gap-1 p-1 bg-[#090807] border border-[#29231B] rounded-lg mb-5">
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
          <button
            type="button"
            onClick={() => {
              setMode('supervisor');
              setError('');
            }}
            className={`py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap inline-flex items-center justify-center gap-1 ${
              mode === 'supervisor' ? 'bg-[#D4AF6A] text-[#090807]' : 'text-[#A89D8D] hover:text-[#F5EFE6]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{isAr ? 'دخول المشرفين' : 'Supervisor'}</span>
          </button>
        </div>

        {mode !== 'supervisor' && (
          <>
            {!hasFirebase && googleClientId ? (
              <div className="mb-4 flex justify-center">
                <div ref={googleBtnRef} />
              </div>
            ) : (
              <div className="mb-4">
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
          </>
        )}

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

              {!inviteCode && renderActivitySelector()}

              {!inviteCode && (
                <div>
                  <label className="block text-xs font-medium text-[#E6DCCB] mb-1.5">
                    {isAr ? `اسم الـ${activeActivityLabel}` : `${activeActivityLabel} Name`}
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

              {renderPhoneWithCountryCode()}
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
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                className="w-full bg-[#090807] border border-[#2D261E] rounded-lg pr-10 pl-10 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={
                  showPassword
                    ? isAr
                      ? 'إخفاء كلمة المرور'
                      : 'Hide password'
                    : isAr
                    ? 'إظهار كلمة المرور'
                    : 'Show password'
                }
                className="absolute top-2 left-2 p-1.5 rounded-md text-[#A89D8D] hover:text-[#D4AF6A] transition-colors"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {mode === 'supervisor' && renderPhoneWithCountryCode()}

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
              : mode === 'supervisor'
              ? isAr
                ? 'دخول كمشرف للمنيو'
                : 'Sign In as Supervisor'
              : isAr
              ? 'تسجيل الدخول'
              : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
