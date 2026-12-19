import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  MailCheck,
  Phone,
  RefreshCw,
  ShieldCheck,
  Store,
  User,
  X,
} from 'lucide-react';
import {
  authFirebase,
  authGoogle,
  authSupervisorLogin,
  checkAuthEmail,
  completeAuthOnboarding,
} from '../lib/api';
import { getFirebaseAuthRuntime } from '../lib/firebaseClient';
import { CountryCodePicker } from './CountryCodePicker';
import {
  BUSINESS_ACTIVITIES,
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
  onRequestOpen?: () => void;
  onSuccess: (token: string, user: PublicUser) => void;
}

const GOOGLE_REDIRECT_DRAFT_KEY = 'menuplus_pending_google_draft';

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

function cleanEnvStr(val?: string): string {
  return (val || '').trim().replace(/^['"]|['"]$/g, '').trim();
}

const getFirebaseClientAuth = getFirebaseAuthRuntime;

function buildFullPhone(dialCode: string, localNumber: string): string {
  const digits = localNumber.trim().replace(/^0+/, '');
  if (!digits) return '';
  return `${dialCode} ${digits}`;
}

function isPlausiblePhoneLocal(localNumber: string): boolean {
  const digits = localNumber.replace(/\D+/g, '').replace(/^0+/, '');
  if (digits.length < 7 || digits.length > 13) return false;
  if (/^(\d)\1+$/.test(digits)) return false;
  if (digits === '1234567' || digits === '12345678' || digits === '123456789' || digits === '7654321') {
    return false;
  }
  return true;
}

function isPlausibleName(val: string): boolean {
  const trimmed = val.trim();
  if (trimmed.length < 2) return false;
  if (/^[\d\s\-_.]+$/.test(trimmed)) return false;
  return true;
}

interface PendingVerificationState {
  email: string;
  name?: string;
  restaurantName?: string;
  businessType?: BusinessActivityType;
  phone?: string;
}

const PENDING_REG_PREFIX = 'menuplus_pending_reg_';

function savePendingRegDraft(draft: PendingVerificationState) {
  if (typeof window === 'undefined' || !draft.email) return;
  try {
    window.localStorage.setItem(
      `${PENDING_REG_PREFIX}${draft.email.trim().toLowerCase()}`,
      JSON.stringify(draft)
    );
  } catch {
    // Ignore storage errors
  }
}

function readPendingRegDraft(email: string): PendingVerificationState | null {
  if (typeof window === 'undefined' || !email) return null;
  try {
    const raw = window.localStorage.getItem(`${PENDING_REG_PREFIX}${email.trim().toLowerCase()}`);
    if (!raw) return null;
    return JSON.parse(raw) as PendingVerificationState;
  } catch {
    return null;
  }
}

function clearPendingRegDraft(email?: string) {
  if (typeof window === 'undefined' || !email) return;
  try {
    window.localStorage.removeItem(`${PENDING_REG_PREFIX}${email.trim().toLowerCase()}`);
  } catch {
    // Ignore storage errors
  }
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
  onRequestOpen,
  onSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'supervisor'>(initialMode);
  const [name, setName] = useState('');
  const [restaurantName, setRestaurantName] = useState('');
  const [businessType, setBusinessType] = useState<BusinessActivityType>('restaurant');
  const [countryDial, setCountryDial] = useState<string>('+971');
  const [phoneLocal, setPhoneLocal] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [forgotPasswordMode, setForgotPasswordMode] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [verificationPending, setVerificationPending] = useState<PendingVerificationState | null>(null);
  const [onboardingSession, setOnboardingSession] = useState<{
    token: string;
    user: PublicUser;
  } | null>(null);
  const googleBtnRef = useRef<HTMLDivElement | null>(null);
  const redirectCheckedRef = useRef(false);
  const registerDraftRef = useRef({
    mode: initialMode as 'login' | 'register' | 'supervisor',
    businessType: 'restaurant' as BusinessActivityType,
    restaurantName: '',
    countryDial: '+971',
    phoneLocal: '',
  });

  useEffect(() => {
    registerDraftRef.current = {
      mode,
      businessType,
      restaurantName,
      countryDial,
      phoneLocal,
    };
  }, [mode, businessType, restaurantName, countryDial, phoneLocal]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const envFbApiKey = cleanEnvStr(
    (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined) ||
      (import.meta.env.VITE_FIREBASE_WEB_API_KEY as string | undefined)
  );
  const envFbProjectId = cleanEnvStr(import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined);
  const resolvedFirebaseConfig: PublicPlatformConfig['firebaseConfigPreview'] =
    firebaseConfig?.apiKey && firebaseConfig?.projectId
      ? {
          ...firebaseConfig,
          authDomain:
            firebaseConfig.authDomain || `${firebaseConfig.projectId}.firebaseapp.com`,
        }
      : envFbApiKey && envFbProjectId
      ? {
          apiKey: envFbApiKey,
          authDomain:
            cleanEnvStr(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined) ||
            `${envFbProjectId}.firebaseapp.com`,
          projectId: envFbProjectId,
          storageBucket: cleanEnvStr(
            import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined
          ),
          messagingSenderId: cleanEnvStr(
            import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined
          ),
          appId: cleanEnvStr(import.meta.env.VITE_FIREBASE_APP_ID as string | undefined),
          measurementId: cleanEnvStr(
            import.meta.env.VITE_FIREBASE_MEASUREMENT_ID as string | undefined
          ),
        }
      : null;

  const hasFirebase = Boolean(
    (firebaseConfigured && firebaseConfig?.apiKey && firebaseConfig?.projectId) ||
      (resolvedFirebaseConfig?.apiKey && resolvedFirebaseConfig?.projectId)
  );

  useEffect(() => {
    setMode(initialMode);
    setError('');
    setInfoMessage('');
    setShowPassword(false);
    setForgotPasswordMode(false);
    setVerificationPending(null);
    setOnboardingSession(null);
    if (open && prefillEmail) {
      setEmail(prefillEmail);
    }
    if (!open) {
      setPassword('');
      setResetEmail('');
      if (!prefillEmail) setEmail('');
      setName('');
      setRestaurantName('');
      setPhoneLocal('');
    }
  }, [initialMode, open, prefillEmail]);

  // Complete mobile Google Redirect flow if returning from signInWithRedirect
  useEffect(() => {
    if (!hasFirebase || !resolvedFirebaseConfig || redirectCheckedRef.current) return;
    redirectCheckedRef.current = true;
    let cancelled = false;
    (async () => {
      try {
        const { getRedirectResult } = await import('firebase/auth');
        const auth = await getFirebaseClientAuth(resolvedFirebaseConfig);
        const cred = await getRedirectResult(auth);
        if (!cred || cancelled) return;
        let storedDraft: {
          mode?: string;
          businessType?: BusinessActivityType;
          restaurantName?: string;
          countryDial?: string;
          phoneLocal?: string;
        } | null = null;
        try {
          const raw = window.sessionStorage.getItem(GOOGLE_REDIRECT_DRAFT_KEY);
          if (raw) {
            storedDraft = JSON.parse(raw);
            window.sessionStorage.removeItem(GOOGLE_REDIRECT_DRAFT_KEY);
          }
        } catch {
          // Ignore storage errors
        }
        setLoading(true);
        const idToken = await cred.user.getIdToken();
        const activeDraft = storedDraft || registerDraftRef.current;
        const isRegisterFlow = activeDraft.mode === 'register';
        const dial = activeDraft.countryDial || '+971';
        const localNum = activeDraft.phoneLocal || '';
        const fullPhone =
          isRegisterFlow && isPlausiblePhoneLocal(localNum) ? buildFullPhone(dial, localNum) : '';
        const restNameVal = (activeDraft.restaurantName || '').trim();
        const res = await authFirebase({
          idToken,
          flow: isRegisterFlow ? 'register' : 'login',
          name: cred.user.displayName || undefined,
          restaurantName:
            isRegisterFlow && isPlausibleName(restNameVal) ? restNameVal : undefined,
          businessType:
            isRegisterFlow && fullPhone && activeDraft.businessType
              ? activeDraft.businessType
              : undefined,
          phone: fullPhone || undefined,
        });
        if (cancelled) return;
        if (res.needsOnboarding) {
          setRestaurantName(
            (prev) => prev || (lang === 'ar' ? `مطعم ${res.user.name}` : `${res.user.name}'s Place`)
          );
          setOnboardingSession({ token: res.token, user: res.user });
          onRequestOpen?.();
        } else {
          onSuccess(res.token, res.user);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'تعذر إتمام تسجيل الدخول عبر Google.');
          onRequestOpen?.();
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hasFirebase, resolvedFirebaseConfig, lang, onSuccess, onRequestOpen]);

  useEffect(() => {
    if (!open || onboardingSession || verificationPending || hasFirebase || !googleClientId || !googleBtnRef.current) {
      return;
    }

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
            const isRegisterFlow = draft.mode === 'register';
            const fullPhone =
              isRegisterFlow && isPlausiblePhoneLocal(draft.phoneLocal)
                ? buildFullPhone(draft.countryDial, draft.phoneLocal)
                : '';
            const data = await authGoogle(response.credential, {
              businessType: isRegisterFlow && fullPhone ? draft.businessType : undefined,
              restaurantName:
                isRegisterFlow && isPlausibleName(draft.restaurantName)
                  ? draft.restaurantName.trim()
                  : undefined,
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
      const btnWidth =
        typeof window !== 'undefined' ? Math.min(340, Math.max(220, window.innerWidth - 76)) : 320;
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'filled_black',
        size: 'large',
        width: btnWidth,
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
  }, [open, onboardingSession, verificationPending, hasFirebase, googleClientId, onSuccess]);

  if (!open) return null;

  const isAr = lang === 'ar';
  const activeActivityLabel =
    BUSINESS_ACTIVITIES.find((b) => b.id === businessType)?.[isAr ? 'labelAr' : 'labelEn'] ||
    (isAr ? 'مطعم' : 'Restaurant');

  const formatAuthError = (err: unknown): string => {
    const raw = err instanceof Error ? err.message : String(err || '');
    if (raw.includes('auth/unauthorized-domain')) {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'menuplus.online';
      return isAr
        ? `النطاق (${host}) غير مضاف بعد في Firebase Authentication → Settings → Authorized domains.`
        : `Domain (${host}) is not listed under Firebase Authorized Domains.`;
    }
    if (raw.includes('auth/popup-blocked')) {
      return isAr
        ? 'حظر المتصفح النافذة المنبثقة؛ اسمح بالنوافذ المنبثقة وأعد المحاولة.'
        : 'Browser blocked the sign-in popup; please allow popups and retry.';
    }
    if (raw.includes('auth/popup-closed-by-user') || raw.includes('auth/cancelled-popup-request')) {
      return isAr ? 'تم إغلاق نافذة تسجيل الدخول قبل الإتمام.' : 'Sign-in window was closed before completion.';
    }
    if (raw.includes('auth/email-already-in-use')) {
      return isAr
        ? 'هذا البريد الإلكتروني مستخدم بالفعل. يرجى تسجيل الدخول إلى حسابك أو استخدام بريد إلكتروني آخر'
        : 'This email is already in use. Please sign in to your account or use another email.';
    }
    if (raw.includes('auth/invalid-email')) {
      return isAr ? 'صيغة البريد الإلكتروني غير صحيحة.' : 'Invalid email address format.';
    }
    if (raw.includes('auth/weak-password')) {
      return isAr ? 'كلمة المرور ضعيفة، يجب أن لا تقل عن 6 أحرف.' : 'Password must be at least 6 characters.';
    }
    if (
      raw.includes('auth/invalid-credential') ||
      raw.includes('auth/wrong-password') ||
      raw.includes('auth/user-not-found')
    ) {
      return isAr ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة.' : 'Invalid email or password.';
    }
    if (raw.includes('auth/operation-not-allowed')) {
      return isAr
        ? 'يرجى تفعيل طريقة الدخول (Email/Password و Google) من لوحة Firebase Authentication → Sign-in method.'
        : 'Please enable Email/Password and Google sign-in providers in Firebase Console.';
    }
    if (raw.includes('auth/too-many-requests')) {
      return isAr
        ? 'تم إرسال عدة محاولات متتالية؛ انتظر قليلاً ثم أعد المحاولة.'
        : 'Too many attempts; please wait a moment and try again.';
    }
    if (raw.includes('auth/network-request-failed')) {
      return isAr
        ? 'تعذر الاتصال بخادم Firebase؛ تحقق من اتصال الإنترنت وأعد المحاولة.'
        : 'Network error connecting to Firebase; please try again.';
    }
    if (raw.includes('auth/account-exists-with-different-credential')) {
      return isAr
        ? 'هذا البريد الإلكتروني مستخدم بالفعل. يرجى تسجيل الدخول إلى حسابك أو استخدام بريد إلكتروني آخر'
        : 'This email is already in use with a different sign-in method. Please sign in to your account.';
    }
    if (
      raw.includes('auth/unauthorized-continue-uri') ||
      raw.includes('auth/invalid-continue-uri')
    ) {
      return isAr
        ? 'النطاق الحالي غير مصرح به لروابط إعادة التعيين في Firebase Authorized Domains.'
        : 'Current domain is not authorized for reset redirect URLs in Firebase Console.';
    }
    if (raw.startsWith('Firebase:')) {
      return isAr
        ? 'تعذر إتمام العملية عبر Firebase. يرجى التحقق من البيانات والمحاولة مجدداً.'
        : 'Could not complete the Firebase request. Please verify your details and try again.';
    }
    return raw || (isAr ? 'حدث خطأ أثناء المصادقة.' : 'Authentication error.');
  };

  const handleFirebaseGoogle = async () => {
    setError('');
    setInfoMessage('');
    if (!hasFirebase || !resolvedFirebaseConfig) {
      setError(
        isAr
          ? 'مصادقة Firebase غير مفعّلة على هذه النسخة بعد. ارفع آخر تحديث إلى GitHub/Render وتأكد من إضافة متغيرات VITE_FIREBASE_* السبعة.'
          : 'Firebase Authentication is not active on this build yet. Push the latest update to GitHub/Render and confirm all 7 VITE_FIREBASE_* environment variables.'
      );
      return;
    }

    setLoading(true);
    try {
      const { GoogleAuthProvider, signInWithPopup, signInWithRedirect } = await import('firebase/auth');
      const auth = await getFirebaseClientAuth(resolvedFirebaseConfig);
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });

      let cred;
      try {
        cred = await signInWithPopup(auth, provider);
      } catch (popupErr) {
        const msg = popupErr instanceof Error ? popupErr.message : '';
        if (
          msg.includes('auth/popup-blocked') ||
          msg.includes('auth/operation-not-supported-in-this-environment')
        ) {
          try {
            window.sessionStorage.setItem(
              GOOGLE_REDIRECT_DRAFT_KEY,
              JSON.stringify(registerDraftRef.current)
            );
          } catch {
            // Ignore storage errors
          }
          await signInWithRedirect(auth, provider);
          return;
        }
        throw popupErr;
      }

      const idToken = await cred.user.getIdToken();
      const fullPhone =
        mode === 'register' && isPlausiblePhoneLocal(phoneLocal)
          ? buildFullPhone(countryDial, phoneLocal)
          : '';
      const res = await authFirebase({
        idToken,
        flow: mode === 'register' ? 'register' : 'login',
        name: cred.user.displayName || undefined,
        restaurantName:
          mode === 'register' && isPlausibleName(restaurantName) ? restaurantName.trim() : undefined,
        businessType: mode === 'register' && fullPhone ? businessType : undefined,
        phone: fullPhone || undefined,
      });
      if (res.needsOnboarding) {
        setRestaurantName((prev) =>
          prev || (isAr ? `مطعم ${res.user.name}` : `${res.user.name}'s Place`)
        );
        setOnboardingSession({ token: res.token, user: res.user });
      } else {
        onSuccess(res.token, res.user);
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleCheckEmailVerified = async () => {
    if (!verificationPending || !resolvedFirebaseConfig) return;
    setError('');
    setInfoMessage('');
    setLoading(true);
    try {
      const auth = await getFirebaseClientAuth(resolvedFirebaseConfig);
      const currentUser = auth.currentUser;
      if (!currentUser) {
        setError(
          isAr
            ? 'انتهت الجلسة المؤقتة؛ يرجى تسجيل الدخول ببريدك الإلكتروني وكلمة المرور.'
            : 'Session expired; please sign in with your email and password.'
        );
        setVerificationPending(null);
        setMode('login');
        return;
      }
      await currentUser.reload();
      if (!currentUser.emailVerified) {
        setError(
          isAr
            ? 'لم يتم تأكيد البريد الإلكتروني بعد. افتح رسالة التفعيل في بريدك (وتحقق أيضاً من مجلد الرسائل غير المرغوب فيها Spam) واضغط على الرابط ثم أعد المحاولة.'
            : 'Email is not verified yet. Open the verification email (check Spam too), click the link, then try again.'
        );
        return;
      }

      const idToken = await currentUser.getIdToken(true);
      const savedDraft = readPendingRegDraft(verificationPending.email);
      const res = await authFirebase({
        idToken,
        flow: 'register',
        name: verificationPending.name || savedDraft?.name || currentUser.displayName || undefined,
        restaurantName: verificationPending.restaurantName || savedDraft?.restaurantName || undefined,
        businessType: verificationPending.businessType || savedDraft?.businessType,
        phone: verificationPending.phone || savedDraft?.phone || undefined,
      });
      clearPendingRegDraft(verificationPending.email);
      if (res.needsOnboarding) {
        setRestaurantName((prev) =>
          prev || (isAr ? `مطعم ${res.user.name}` : `${res.user.name}'s Place`)
        );
        setVerificationPending(null);
        setOnboardingSession({ token: res.token, user: res.user });
      } else {
        onSuccess(res.token, res.user);
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerificationEmail = async () => {
    if (!verificationPending || !resolvedFirebaseConfig || resendCooldown > 0) return;
    setError('');
    setInfoMessage('');
    setLoading(true);
    try {
      const { sendEmailVerification } = await import('firebase/auth');
      const auth = await getFirebaseClientAuth(resolvedFirebaseConfig);
      if (!auth.currentUser) {
        setError(isAr ? 'يرجى تسجيل الدخول مجدداً لإرسال الرابط.' : 'Please sign in again to resend.');
        return;
      }
      await sendEmailVerification(auth.currentUser);
      setResendCooldown(45);
      setInfoMessage(
        isAr
          ? `تمت إعادة إرسال رابط التفعيل إلى ${verificationPending.email}.`
          : `Verification link resent to ${verificationPending.email}.`
      );
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const openForgotPasswordView = () => {
    setError('');
    setInfoMessage('');
    setResetEmail(email.trim());
    setForgotPasswordMode(true);
  };

  const handleSendPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    if (!hasFirebase || !resolvedFirebaseConfig) {
      setError(
        isAr
          ? 'مصادقة Firebase غير مفعّلة على هذه النسخة بعد.'
          : 'Firebase Authentication is not active on this build yet.'
      );
      return;
    }
    const cleanEmail = resetEmail.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError(
        isAr
          ? 'يرجى إدخال بريد إلكتروني صحيح لإرسال رابط إعادة تعيين كلمة المرور.'
          : 'Please enter a valid email address to receive the password reset link.'
      );
      return;
    }
    setLoading(true);
    try {
      // Do not offer Firebase password reset for Google-only sign-in accounts
      try {
        const emailCheck = await checkAuthEmail(cleanEmail);
        if (
          emailCheck.exists &&
          emailCheck.providers.includes('google') &&
          !emailCheck.providers.includes('email')
        ) {
          setError(
            isAr
              ? 'هذا الحساب مسجّل عبر Google ولا يستخدم كلمة مرور تقليدية. يرجى العودة والضغط على «المتابعة عبر Google» لتسجيل الدخول.'
              : 'This account uses Google Sign-In and does not have a Firebase password. Please go back and click Continue with Google.'
          );
          return;
        }
      } catch {
        // Proceed cleanly with Firebase Auth reset if pre-check is unavailable
      }

      const { sendPasswordResetEmail } = await import('firebase/auth');
      const auth = await getFirebaseClientAuth(resolvedFirebaseConfig);
      const continueUrl =
        typeof window !== 'undefined' && window.location.origin
          ? window.location.origin
          : 'https://menuplus.online';
      try {
        await sendPasswordResetEmail(auth, cleanEmail, {
          url: continueUrl,
          handleCodeInApp: false,
        });
      } catch (resetErr) {
        const msg = resetErr instanceof Error ? resetErr.message : String(resetErr || '');
        if (
          msg.includes('auth/unauthorized-continue-uri') ||
          msg.includes('auth/invalid-continue-uri')
        ) {
          await sendPasswordResetEmail(auth, cleanEmail);
        } else {
          throw resetErr;
        }
      }
      setInfoMessage(
        isAr
          ? 'تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني. يرجى تفقد صندوق الوارد والبريد غير المرغوب فيه'
          : 'A password reset link has been sent to your email. Please check your inbox and spam folder.'
      );
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onboardingSession) return;
    if (!isPlausibleName(restaurantName)) {
      setError(
        isAr
          ? 'يرجى إدخال اسم حقيقي للمطعم أو النشاط التجاري (حرفين على الأقل).'
          : 'Please enter a real business name (at least 2 characters).'
      );
      return;
    }
    if (!isPlausiblePhoneLocal(phoneLocal)) {
      setError(
        isAr
          ? 'يرجى اختيار كود الدولة وإدخال رقم هاتف حقيقي وصحيح.'
          : 'Please select a country code and enter a valid real phone number.'
      );
      return;
    }
    const fullPhone = buildFullPhone(countryDial, phoneLocal);
    setError('');
    setLoading(true);
    try {
      const res = await completeAuthOnboarding(onboardingSession.token, {
        businessType,
        restaurantName: restaurantName.trim(),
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
    setInfoMessage('');

    const fullPhone = buildFullPhone(countryDial, phoneLocal);

    if (mode === 'supervisor') {
      if (!fullPhone || fullPhone.replace(/\D+/g, '').length < 6) {
        setError(
          isAr
            ? 'يرجى اختيار كود الدولة وإدخال رقم هاتف صحيح للمشرف.'
            : 'Please select a country code and enter a valid supervisor phone number.'
        );
        return;
      }
      setLoading(true);
      try {
        const res = await authSupervisorLogin({
          email,
          password,
          phone: fullPhone,
        });
        onSuccess(res.token, res.user);
      } catch (err) {
        setError(formatAuthError(err));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!hasFirebase || !resolvedFirebaseConfig) {
      setError(
        isAr
          ? 'مصادقة Firebase غير مفعّلة على هذه النسخة بعد. يجب رفع التحديث إلى GitHub/Render وتفعيل متغيرات VITE_FIREBASE_* حتى يعمل إنشاء الحساب وتسجيل الدخول الحقيقي.'
          : 'Firebase Authentication is not active on this build yet. Push the latest code to GitHub/Render with your VITE_FIREBASE_* keys.'
      );
      return;
    }

    if (mode === 'register') {
      if (!isPlausibleName(name)) {
        setError(
          isAr
            ? 'يرجى إدخال الاسم الكامل الحقيقي (لا يقبل أرقاماً أو حقلاً وهمياً).'
            : 'Please enter your real full name.'
        );
        return;
      }
      if (!inviteCode && !isPlausibleName(restaurantName)) {
        setError(
          isAr
            ? 'يرجى إدخال اسم حقيقي للنشاط التجاري.'
            : 'Please enter a real business name.'
        );
        return;
      }
      if (!isPlausiblePhoneLocal(phoneLocal)) {
        setError(
          isAr
            ? 'يرجى إدخال رقم هاتف حقيقي وصحيح مع كود الدولة.'
            : 'Please enter a valid real phone number with country code.'
        );
        return;
      }
    }

    setLoading(true);
    try {
      const {
        createUserWithEmailAndPassword,
        sendEmailVerification,
        signInWithEmailAndPassword,
        updateProfile,
      } = await import('firebase/auth');
      const auth = await getFirebaseClientAuth(resolvedFirebaseConfig);

      if (mode === 'register') {
        const cleanEmail = email.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
          setError(isAr ? 'صيغة البريد الإلكتروني غير صحيحة.' : 'Invalid email address format.');
          return;
        }
        try {
          const emailCheck = await checkAuthEmail(cleanEmail);
          if (emailCheck.exists) {
            setError(
              isAr
                ? 'هذا البريد الإلكتروني مستخدم بالفعل. يرجى تسجيل الدخول إلى حسابك أو استخدام بريد إلكتروني آخر'
                : 'This email is already in use. Please sign in to your account or use another email.'
            );
            return;
          }
        } catch {
          // Continue to Firebase email-already-in-use enforcement
        }

        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        if (name.trim()) {
          await updateProfile(cred.user, { displayName: name.trim() }).catch(() => undefined);
        }
        await sendEmailVerification(cred.user);
        setResendCooldown(45);
        const draftObj: PendingVerificationState = {
          email: cleanEmail,
          name: name.trim(),
          restaurantName: restaurantName.trim(),
          businessType,
          phone: fullPhone,
        };
        savePendingRegDraft(draftObj);
        setVerificationPending(draftObj);
        setInfoMessage(
          isAr
            ? `أرسلنا رابط تفعيل حقيقي إلى ${cleanEmail} عبر Firebase.`
            : `We sent a real verification link to ${cleanEmail} via Firebase.`
        );
      } else {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        if (!cred.user.emailVerified) {
          await sendEmailVerification(cred.user).catch(() => undefined);
          setResendCooldown(45);
          const savedDraft = readPendingRegDraft(cred.user.email || email.trim());
          setVerificationPending({
            email: cred.user.email || email.trim(),
            name: savedDraft?.name || cred.user.displayName || undefined,
            restaurantName: savedDraft?.restaurantName,
            businessType: savedDraft?.businessType,
            phone: savedDraft?.phone,
          });
          setInfoMessage(
            isAr
              ? 'حسابك مسجل في Firebase لكنه بانتظار تأكيد البريد الإلكتروني. أرسلنا رابط التفعيل إلى بريدك.'
              : 'Your Firebase account needs email verification. We sent a verification link to your inbox.'
          );
          return;
        }
        const idToken = await cred.user.getIdToken();
        const savedDraft = readPendingRegDraft(cred.user.email || email.trim());
        const res = await authFirebase({
          idToken,
          flow: 'login',
          name: savedDraft?.name || cred.user.displayName || undefined,
          restaurantName: savedDraft?.restaurantName || undefined,
          businessType: savedDraft?.businessType,
          phone: savedDraft?.phone || undefined,
        });
        clearPendingRegDraft(cred.user.email || email.trim());
        if (res.needsOnboarding) {
          setRestaurantName((prev) =>
            prev || (isAr ? `مطعم ${res.user.name}` : `${res.user.name}'s Place`)
          );
          setOnboardingSession({ token: res.token, user: res.user });
        } else {
          onSuccess(res.token, res.user);
        }
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const renderActivitySelector = () => {
    const groups = Array.from(
      BUSINESS_ACTIVITIES.reduce((acc, act) => {
        const key = isAr ? act.groupAr : act.groupEn;
        if (!acc.has(key)) acc.set(key, []);
        acc.get(key)!.push(act);
        return acc;
      }, new Map<string, Array<(typeof BUSINESS_ACTIVITIES)[number]>>())
    );
    return (
      <div>
        <label className="block text-xs font-medium text-[#E6DCCB] mb-1.5 flex items-center gap-1.5">
          <Briefcase className="w-3.5 h-3.5 text-[#D4AF6A]" />
          <span>
            {isAr ? 'نوع النشاط التجاري' : 'Business Activity'}{' '}
            <span className="text-[#D4AF6A]">*</span>
          </span>
        </label>
        <div className="relative">
          <select
            required
            aria-label={isAr ? 'نوع النشاط التجاري' : 'Business Activity'}
            value={businessType}
            onChange={(e) => setBusinessType(e.target.value as BusinessActivityType)}
            className={`w-full appearance-none bg-[#090807] border border-[#2D261E] rounded-lg py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A] cursor-pointer ${
              isAr ? 'pr-3.5 pl-10' : 'pl-3.5 pr-10'
            }`}
          >
            {groups.map(([groupLabel, acts]) => (
              <optgroup key={groupLabel} label={groupLabel} className="bg-[#12100E] text-[#D4AF6A]">
                {acts.map((act) => (
                  <option key={act.id} value={act.id} className="bg-[#090807] text-[#F5EFE6]">
                    {isAr ? act.labelAr : act.labelEn}
                  </option>
                ))}
              </optgroup>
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
  };

  const renderPhoneWithCountryCode = () => (
    <div>
      <label className="block text-xs font-medium text-[#E6DCCB] mb-1.5">
        {isAr
          ? 'رقم الهاتف / الجوال (اختر كود الدولة مع العلم)'
          : 'Phone Number (Select Country Flag & Code)'}
      </label>
      <div className="flex items-stretch gap-2" dir="ltr">
        <CountryCodePicker
          value={countryDial}
          onChange={setCountryDial}
          lang={lang}
          ariaLabel={isAr ? 'كود الدولة' : 'Country Dial Code'}
        />
        <div className="relative flex-1 min-w-0">
          <Phone className="w-4 h-4 text-[#A89D8D] absolute top-3 left-3" />
          <input
            type="tel"
            required
            dir="ltr"
            inputMode="tel"
            value={phoneLocal}
            onChange={(e) => setPhoneLocal(e.target.value.replace(/[^\d\s-]/g, ''))}
            placeholder="50 123 4567"
            className="w-full bg-[#090807] border border-[#2D261E] rounded-lg pl-9 pr-3 py-2.5 text-sm font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
          />
        </div>
      </div>
    </div>
  );

  if (verificationPending) {
    return (
      <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/80 p-3 sm:p-4 overflow-y-auto">
        <div className="w-full max-w-md bg-[#12100E] border border-[#2D261E] rounded-2xl p-5 sm:p-8 relative my-auto max-h-[92vh] overflow-y-auto">
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="absolute top-4 left-4 p-2 rounded-lg text-[#A89D8D] hover:text-[#F5EFE6] hover:bg-[#191612] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="w-12 h-12 rounded-2xl bg-[#D4AF6A]/15 border border-[#D4AF6A]/40 flex items-center justify-center mb-4">
            <MailCheck className="w-6 h-6 text-[#D4AF6A]" />
          </div>

          <h2 className="text-xl font-bold text-[#F5EFE6]">
            {isAr ? 'تأكيد البريد الإلكتروني عبر Firebase' : 'Verify Your Email via Firebase'}
          </h2>
          <p className="mt-2 text-xs text-[#A89D8D] leading-relaxed">
            {isAr
              ? 'لضمان عدم استخدام بيانات أو بريد وهمي، أرسلنا رابط تفعيل حقيقي إلى:'
              : 'To prevent fake emails, we sent a real verification link to:'}
          </p>
          <div
            dir="ltr"
            className="mt-2 px-3 py-2 rounded-lg bg-[#090807] border border-[#2D261E] text-sm font-mono-tabular text-[#D4AF6A] text-center break-all"
          >
            {verificationPending.email}
          </div>
          <p className="mt-2.5 text-xs text-[#E6DCCB] leading-relaxed">
            {isAr
              ? 'افتح رسالة التفعيل في بريدك (وتفقد أيضاً مجلد الرسائل غير المرغوب فيها Spam)، اضغط على رابط التفعيل، ثم عد واضغط على الزر أدناه.'
              : 'Open the email (check Spam folder too), click the verification link, then return and tap the button below.'}
          </p>

          {infoMessage && (
            <div className="mt-3 p-3 rounded-lg bg-emerald-950/50 border border-emerald-700/50 text-xs text-emerald-200 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
              <span>{infoMessage}</span>
            </div>
          )}

          {error && (
            <div className="mt-3 p-3 rounded-lg bg-red-950/60 border border-red-800/60 text-xs text-red-200">
              {error}
            </div>
          )}

          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={handleCheckEmailVerified}
              className="w-full py-3 px-4 rounded-lg bg-[#D4AF6A] text-[#090807] text-sm font-bold hover:bg-[#E2C285] disabled:opacity-60 transition-colors"
            >
              {loading
                ? isAr
                  ? 'جاري التحقق من التفعيل...'
                  : 'Checking verification...'
                : isAr
                ? 'تحققت من البريد — دخول للوحة التحكم'
                : 'I Verified My Email — Continue'}
            </button>

            <button
              type="button"
              disabled={loading || resendCooldown > 0}
              onClick={handleResendVerificationEmail}
              className="w-full py-2.5 px-4 rounded-lg border border-[#2D261E] bg-[#191612] hover:border-[#D4AF6A] text-xs font-semibold text-[#E6DCCB] disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>
                {resendCooldown > 0
                  ? isAr
                    ? `إعادة الإرسال بعد ${resendCooldown} ثانية`
                    : `Resend available in ${resendCooldown}s`
                  : isAr
                  ? 'إعادة إرسال رابط التفعيل'
                  : 'Resend Verification Link'}
              </span>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={async () => {
                if (resolvedFirebaseConfig) {
                  try {
                    const { signOut } = await import('firebase/auth');
                    const auth = await getFirebaseClientAuth(resolvedFirebaseConfig);
                    await signOut(auth);
                  } catch {
                    // Ignore signOut errors
                  }
                }
                setVerificationPending(null);
                setError('');
                setInfoMessage('');
              }}
              className="w-full py-2 text-xs text-[#A89D8D] hover:text-[#F5EFE6] transition-colors"
            >
              {isAr ? 'العودة وتغيير البريد الإلكتروني' : 'Back & Use Another Email'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (onboardingSession) {
    return (
      <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/80 p-3 sm:p-4 overflow-y-auto">
        <div className="w-full max-w-md bg-[#12100E] border border-[#2D261E] rounded-2xl p-5 sm:p-8 relative my-auto max-h-[92vh] overflow-y-auto">
          <div className="mb-5">
            <div className="text-xs font-bold text-[#D4AF6A] mb-1">
              {isAr ? 'مرحباً بك عبر Google' : 'Welcome via Google'} · {onboardingSession.user.email}
            </div>
            <h2 className="text-xl font-bold text-[#F5EFE6]">
              {isAr ? 'أكمل بيانات نشاطك التجاري' : 'Complete Your Business Details'}
            </h2>
            <p className="mt-1 text-xs text-[#A89D8D]">
              {isAr
                ? 'اختر نوع النشاط (مطعم، كافيه، إلخ) وأدخل اسم نشاطك ورقم هاتفك الحقيقي مع كود الدولة للدخول إلى لوحتك.'
                : 'Select your business activity and enter your real business name and phone number.'}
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

  if (forgotPasswordMode) {
    return (
      <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/80 p-3 sm:p-4 overflow-y-auto">
        <div className="w-full max-w-md bg-[#12100E] border border-[#2D261E] rounded-2xl p-5 sm:p-8 relative my-auto max-h-[92vh] overflow-y-auto">
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="absolute top-4 left-4 p-2 rounded-lg text-[#A89D8D] hover:text-[#F5EFE6] hover:bg-[#191612] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="w-12 h-12 rounded-2xl bg-[#D4AF6A]/15 border border-[#D4AF6A]/40 flex items-center justify-center mb-4">
            <KeyRound className="w-6 h-6 text-[#D4AF6A]" />
          </div>

          <h2 className="text-xl font-bold text-[#F5EFE6]">
            {isAr ? 'إعادة تعيين كلمة المرور' : 'Reset Your Password'}
          </h2>
          <p className="mt-2 text-xs text-[#A89D8D] leading-relaxed">
            {isAr
              ? 'أدخل بريدك الإلكتروني المسجل بالبريد وكلمة المرور وسنرسل لك رابطاً آمناً لإعادة تعيين كلمة المرور عبر Firebase.'
              : 'Enter the email address registered with email & password, and we will send you a secure Firebase password reset link.'}
          </p>

          <form onSubmit={handleSendPasswordReset} className="mt-5 space-y-4">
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
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="owner@restaurant.com"
                  className="w-full bg-[#090807] border border-[#2D261E] rounded-lg pr-10 pl-3 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                />
              </div>
            </div>

            {infoMessage && (
              <div className="p-3 rounded-lg bg-emerald-950/50 border border-emerald-700/50 text-xs text-emerald-200 flex items-start gap-2 leading-relaxed">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                <span>{infoMessage}</span>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-lg bg-red-950/60 border border-red-800/60 text-xs text-red-200 leading-relaxed">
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
                  ? 'جاري الإرسال...'
                  : 'Sending...'
                : isAr
                ? 'إرسال رابط إعادة تعيين كلمة المرور'
                : 'Send Password Reset Link'}
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setForgotPasswordMode(false);
                setError('');
                setInfoMessage('');
              }}
              className="w-full py-2.5 px-4 rounded-lg border border-[#2D261E] bg-[#191612] hover:border-[#D4AF6A] text-xs font-semibold text-[#E6DCCB] transition-colors inline-flex items-center justify-center gap-2"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>{isAr ? 'العودة إلى تسجيل الدخول' : 'Back to Sign In'}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/80 p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-md bg-[#12100E] border border-[#2D261E] rounded-2xl p-5 sm:p-8 relative my-auto max-h-[92vh] overflow-y-auto">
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
              ? 'أنشئ المنيو الرقمي والباركود لمطعمك مع تجربة مجانية 7 أيام عبر مصادقة Firebase الموثّقة.'
              : 'Launch your digital QR menu with a 7-day free trial via verified Firebase Auth.'}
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
              setInfoMessage('');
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
              setInfoMessage('');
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
              setInfoMessage('');
            }}
            className={`py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap inline-flex items-center justify-center gap-1 ${
              mode === 'supervisor' ? 'bg-[#D4AF6A] text-[#090807]' : 'text-[#A89D8D] hover:text-[#F5EFE6]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{isAr ? 'دخول المشرفين' : 'Supervisor'}</span>
          </button>
        </div>

        {mode !== 'supervisor' && !hasFirebase && !googleClientId && (
          <div className="mb-4 p-3 rounded-xl bg-amber-950/40 border border-amber-700/50 text-xs text-amber-200 leading-relaxed">
            {isAr
              ? 'تنبيه: مفاتيح Firebase (VITE_FIREBASE_*) غير ظاهرة في هذه النسخة بعد. ارفع التحديث الأخير إلى GitHub ثم أعد النشر على Render لتفعيل التسجيل عبر Google والبريد الموثّق.'
              : 'Notice: Firebase keys (VITE_FIREBASE_*) are not active on this build yet. Push the latest code to GitHub and deploy on Render.'}
          </div>
        )}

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
              </div>
            )}

            <div className="relative flex items-center justify-center my-4">
              <div className="border-t border-[#29231B] w-full" />
              <span className="px-3 bg-[#12100E] text-xs text-[#A89D8D] whitespace-nowrap">
                {isAr ? 'أو بالبريد الإلكتروني عبر Firebase' : 'or with Firebase email'}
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
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-medium text-[#E6DCCB]">
                {isAr ? 'كلمة المرور' : 'Password'}
              </label>
              {mode === 'login' && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={openForgotPasswordView}
                  className="text-[11px] font-medium text-[#D4AF6A] hover:underline disabled:opacity-50"
                >
                  {isAr ? 'هل نسيت كلمة المرور؟' : 'Forgot password?'}
                </button>
              )}
            </div>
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

          {infoMessage && (
            <div className="p-3 rounded-lg bg-emerald-950/50 border border-emerald-700/50 text-xs text-emerald-200 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
              <span>{infoMessage}</span>
            </div>
          )}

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
                ? 'إنشاء الحساب وتأكيد البريد عبر Firebase'
                : 'Create Account & Verify Email'
              : mode === 'supervisor'
              ? isAr
                ? 'دخول كمشرف للمنيو'
                : 'Sign In as Supervisor'
              : isAr
              ? 'تسجيل الدخول'
              : 'Sign In'}
          </button>

          <p className="text-[11px] text-center text-[#A89D8D] leading-relaxed pt-1">
            {isAr ? 'بالمتابعة فإنك توافق على ' : 'By continuing, you agree to our '}
            <a
              href="/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#D4AF6A] underline hover:text-[#E2C285]"
            >
              {isAr ? 'الشروط والأحكام' : 'Terms of Service'}
            </a>
            {isAr ? ' و' : ' and '}
            <a
              href="/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#D4AF6A] underline hover:text-[#E2C285]"
            >
              {isAr ? 'سياسة الخصوصية' : 'Privacy Policy'}
            </a>
            .
          </p>
        </form>
      </div>
    </div>
  );
}
