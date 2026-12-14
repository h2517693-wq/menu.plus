import { useCallback, useEffect, useState } from 'react';
import {
  acceptSupervisorInvite,
  authFirebase,
  backupWorkspaceToCloud,
  capturePayPalOrder,
  fetchMyWorkspace,
  fetchPublicConfig,
  registerFirebaseTokenGetter,
  registerSessionRecoveryHandler,
} from './lib/api';
import {
  cacheFirebaseConfig,
  getActiveFirebaseIdToken,
  initFirebaseRuntime,
  signOutFirebaseRuntime,
} from './lib/firebaseClient';
import type {
  BillingCycle,
  CustomerOrder,
  CustomerReview,
  FoodFaqItem,
  Language,
  MenuCategory,
  MenuItem,
  PaymentRecord,
  PlanId,
  PublicPlatformConfig,
  PublicUser,
  Restaurant,
  RestaurantNotification,
  RestaurantSupervisor,
  RestaurantTable,
  RestaurantWaiter,
  RestaurantDriver,
  SupervisorPermissions,
  TableReservation,
} from './types';
import { LandingPage } from './components/LandingPage';
import { AuthModal } from './components/AuthModal';
import { RestaurantDashboard } from './components/RestaurantDashboard';
import { PublicMenuView } from './components/PublicMenuView';
import { DriverPortalView } from './components/DriverPortalView';
import { PrinterBridgeView } from './components/PrinterBridgeView';
import { AdminIntegrationsModal } from './components/AdminIntegrationsModal';
import { LegalPoliciesModal } from './components/LegalPoliciesModal';
import { LegalPageView } from './components/LegalPageView';

const AUTH_TOKEN_KEY = 'menuplus_auth_token';
const SELECTED_REST_KEY = 'menuplus_rest_id';

const DEFAULT_CONFIG: PublicPlatformConfig = {
  whatsappChannelUrl: 'https://whatsapp.com/channel/0029VbE9SQk2UPBMTe418F46',
  supportWhatsAppNumber: '971551608801',
  instagramUrl: 'https://www.instagram.com/menp.lus?fqnt=Ym5obTdzN214cDU0&utm_source=qr',
  facebookUrl: '',
  tiktokUrl: '',
  paypalClientId: '',
  paypalMode: 'sandbox',
  paypalSecretConfigured: false,
  paypalDetached: false,
  googleClientId: '',
  firebaseConfigured: false,
  firebaseConfigPreview: null,
  needsAdminClaim: true,
  envPasscodeActive: false,
};

function isAdminPath(pathname: string): boolean {
  const lower = pathname.replace(/\/+$/, '').toLowerCase();
  return lower === '/platform-admin' || lower === '/admin';
}

function extractSinglePathMenuSlug(pathname: string): string | null {
  const clean = pathname.replace(/\/+$/, '');
  if (!clean || clean === '/' || clean === '') return null;
  const lower = clean.toLowerCase();
  if (
    lower === '/terms' ||
    lower === '/privacy' ||
    lower === '/platform-admin' ||
    lower === '/admin' ||
    lower === '/api' ||
    lower.startsWith('/api/')
  ) {
    return null;
  }
  const seg = clean.replace(/^\/+/, '');
  if (!seg || seg.includes('/') || seg.includes('.')) return null;
  try {
    return decodeURIComponent(seg);
  } catch {
    return seg;
  }
}

export default function App() {
  const [lang, setLang] = useState<Language>('ar');
  const [config, setConfig] = useState<PublicPlatformConfig>(DEFAULT_CONFIG);
  const [configLoaded, setConfigLoaded] = useState(false);

  const [token, setToken] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      return window.localStorage.getItem(AUTH_TOKEN_KEY) || null;
    } catch {
      return null;
    }
  });
  const [user, setUser] = useState<PublicUser | null>(null);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string | undefined>(() => {
    if (typeof window === 'undefined') return undefined;
    try {
      return window.localStorage.getItem(SELECTED_REST_KEY) || undefined;
    } catch {
      return undefined;
    }
  });
  const [sessionBooting, setSessionBooting] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return Boolean(window.localStorage.getItem(AUTH_TOKEN_KEY));
    } catch {
      return false;
    }
  });
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [reservations, setReservations] = useState<TableReservation[]>([]);
  const [notifications, setNotifications] = useState<RestaurantNotification[]>([]);
  const [reviews, setReviews] = useState<CustomerReview[]>([]);
  const [foodFaqs, setFoodFaqs] = useState<FoodFaqItem[]>([]);
  const [supervisors, setSupervisors] = useState<RestaurantSupervisor[]>([]);
  const [waiters, setWaiters] = useState<RestaurantWaiter[]>([]);
  const [drivers, setDrivers] = useState<RestaurantDriver[]>([]);
  const [isOwner, setIsOwner] = useState<boolean>(true);
  const [supervisorPermissions, setSupervisorPermissions] = useState<SupervisorPermissions | null>(null);
  const [trialDaysRemaining, setTrialDaysRemaining] = useState<number>(7);
  const [isSubscriptionExpired, setIsSubscriptionExpired] = useState<boolean>(false);

  // View routing state
  const [view, setView] = useState<
    | 'landing'
    | 'dashboard'
    | 'public_menu'
    | 'driver_portal'
    | 'printer_bridge'
    | 'legal_terms'
    | 'legal_privacy'
    | 'platform_admin'
  >(() => {
    if (typeof window !== 'undefined') {
      const p = window.location.pathname.replace(/\/+$/, '').toLowerCase();
      const params = new URLSearchParams(window.location.search);
      if (isAdminPath(p) || params.get('admin') === '1') return 'platform_admin';
      if (p === '/terms') return 'legal_terms';
      if (p === '/privacy') return 'legal_privacy';
      if (params.get('printer_bridge')) return 'printer_bridge';
      if (params.get('driver')) return 'driver_portal';
      if (params.get('menu') || extractSinglePathMenuSlug(window.location.pathname)) {
        return 'public_menu';
      }
      try {
        if (window.localStorage.getItem(AUTH_TOKEN_KEY)) return 'dashboard';
      } catch {
        // Ignore storage errors
      }
    }
    return 'landing';
  });
  const [publicMenuSlug, setPublicMenuSlug] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const qMenu = params.get('menu');
      if (qMenu) return qMenu;
      const pathSlug = extractSinglePathMenuSlug(window.location.pathname);
      if (pathSlug) return pathSlug;
    }
    return 'al-diwan-royal';
  });
  const [driverSlug, setDriverSlug] = useState<string>('');
  const [driverParamId, setDriverParamId] = useState<string>('');
  const [printerBridgeToken, setPrinterBridgeToken] = useState<string>('');
  const [tableParam, setTableParam] = useState<string>('');

  // Supervisor Invite URL params
  const [inviteCode, setInviteCode] = useState<string>('');
  const [inviteEmail, setInviteEmail] = useState<string>('');

  // Modals
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const [legalOpen, setLegalOpen] = useState(false);
  const [legalTab, setLegalTab] = useState<'terms' | 'privacy' | 'payment'>('terms');
  const [pendingPlan, setPendingPlan] = useState<{ planId: PlanId; cycle: BillingCycle } | null>(null);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [paypalActivationNotice, setPaypalActivationNotice] = useState<string>('');

  // Listen for Google Maps Demo Key quota errors (Tier 1 & Tier 2)
  useEffect(() => {
    const onQuota = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Sync document direction & language
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  // Parse initial ?menu=<slug>&table=XX, ?driver=<slug>, ?invite=<code>&email=<email>, or ?admin=1 URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const menuSlug = params.get('menu');
    const drvSlug = params.get('driver');
    const table = params.get('table') || '';
    const inv = params.get('invite') || '';
    const invMail = params.get('email') || '';
    const pBridge = params.get('printer_bridge') || '';

    const cleanPath = window.location.pathname.replace(/\/+$/, '').toLowerCase();
    const pathMenuSlug = extractSinglePathMenuSlug(window.location.pathname);

    if (isAdminPath(cleanPath) || params.get('admin') === '1') {
      setView('platform_admin');
    } else if (cleanPath === '/terms') {
      setView('legal_terms');
    } else if (cleanPath === '/privacy') {
      setView('legal_privacy');
    } else if (pBridge) {
      setPrinterBridgeToken(pBridge);
      setView('printer_bridge');
    } else if (drvSlug) {
      setDriverSlug(drvSlug);
      setDriverParamId(params.get('d') || params.get('driverId') || '');
      setView('driver_portal');
    } else if (menuSlug) {
      setPublicMenuSlug(menuSlug);
      setTableParam(table);
      setView('public_menu');
    } else if (pathMenuSlug) {
      setPublicMenuSlug(pathMenuSlug);
      setTableParam(table);
      setView('public_menu');
    } else if (inv) {
      setInviteCode(inv);
      if (invMail) setInviteEmail(invMail);
      setAuthMode('register');
      setAuthModalOpen(true);
    }

    const onPopState = () => {
      const p = window.location.pathname.replace(/\/+$/, '').toLowerCase();
      const qs = new URLSearchParams(window.location.search);
      const slugFromPath = extractSinglePathMenuSlug(window.location.pathname);
      const slugFromQs = qs.get('menu');
      if (isAdminPath(p) || qs.get('admin') === '1') {
        setView('platform_admin');
      } else if (p === '/terms') {
        setView('legal_terms');
      } else if (p === '/privacy') {
        setView('legal_privacy');
      } else if (slugFromQs || slugFromPath) {
        setPublicMenuSlug((slugFromQs || slugFromPath)!);
        setTableParam(qs.get('table') || '');
        setView('public_menu');
      } else {
        setView((cur) =>
          cur === 'legal_terms' ||
          cur === 'legal_privacy' ||
          cur === 'public_menu' ||
          cur === 'platform_admin'
            ? user && restaurant
              ? 'dashboard'
              : 'landing'
            : cur
        );
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [user, restaurant]);

  const refreshConfig = useCallback(async () => {
    try {
      const data = await fetchPublicConfig();
      setConfig(data);
      if (data.firebaseConfigPreview) {
        cacheFirebaseConfig(data.firebaseConfigPreview);
        void initFirebaseRuntime(data.firebaseConfigPreview);
      }
    } catch {
      // Keep default fallback config
    } finally {
      setConfigLoaded(true);
    }
  }, []);

  useEffect(() => {
    refreshConfig();
  }, [refreshConfig]);

  useEffect(() => {
    if (config.firebaseConfigPreview) {
      cacheFirebaseConfig(config.firebaseConfigPreview);
      void initFirebaseRuntime(config.firebaseConfigPreview);
    }
  }, [config.firebaseConfigPreview]);

  const recoverSessionWithFirebase = useCallback(async (): Promise<string | null> => {
    const fbIdToken = await getActiveFirebaseIdToken(true, config.firebaseConfigPreview);
    if (!fbIdToken) return null;
    try {
      const res = await authFirebase({
        idToken: fbIdToken,
        flow: 'login',
      });
      try {
        window.localStorage.setItem(AUTH_TOKEN_KEY, res.token);
      } catch {
        // Ignore storage errors
      }
      setToken(res.token);
      setUser(res.user);
      return res.token;
    } catch {
      return null;
    }
  }, [config.firebaseConfigPreview]);

  useEffect(() => {
    registerFirebaseTokenGetter(() =>
      getActiveFirebaseIdToken(false, config.firebaseConfigPreview)
    );
    registerSessionRecoveryHandler(recoverSessionWithFirebase);
    return () => {
      registerFirebaseTokenGetter(null);
      registerSessionRecoveryHandler(null);
    };
  }, [config.firebaseConfigPreview, recoverSessionWithFirebase]);

  const loadWorkspace = useCallback(
    async (authToken: string, restId?: string) => {
      const data = await fetchMyWorkspace(authToken, restId);
      setUser(data.user);
      setRestaurants(data.restaurants || []);
      setRestaurant(data.activeRestaurant);
      if (data.activeRestaurant) {
        setSelectedRestaurantId(data.activeRestaurant.id);
        try {
          window.localStorage.setItem(SELECTED_REST_KEY, data.activeRestaurant.id);
        } catch {
          // Ignore storage errors
        }
      }
      setCategories(data.categories);
      setItems(data.items);
      setPayments(data.payments);
      setTables(data.tables || []);
      setOrders(data.orders || []);
      setReservations(data.reservations || []);
      setNotifications(data.notifications || []);
      setReviews(data.reviews || []);
      setFoodFaqs(data.foodFaqs || []);
      setSupervisors(data.supervisors || []);
      setSupervisorPermissions(data.supervisorPermissions || null);
      setWaiters(data.waiters || []);
      setDrivers(data.drivers || []);
      setIsOwner(data.isOwner !== false);
      setTrialDaysRemaining(data.trialDaysRemaining ?? 7);
      setIsSubscriptionExpired(Boolean(data.isSubscriptionExpired));

      // Best-effort non-blocking cloud backup to Firebase Firestore when signed in via Firebase Auth
      void getActiveFirebaseIdToken(false, config.firebaseConfigPreview)
        .then(async (fbIdToken) => {
          if (fbIdToken) {
            await backupWorkspaceToCloud(authToken, fbIdToken).catch(() => undefined);
          }
        })
        .catch(() => undefined);
    },
    [config.firebaseConfigPreview]
  );

  // Restore saved session on browser reload (and recover seamlessly from Firebase Auth if server restarted)
  useEffect(() => {
    if (user) {
      setSessionBooting(false);
      return;
    }
    const p = window.location.pathname.replace(/\/+$/, '').toLowerCase();
    const qs = new URLSearchParams(window.location.search);
    const hasPublicRoute =
      isAdminPath(p) ||
      qs.get('admin') === '1' ||
      p === '/terms' ||
      p === '/privacy' ||
      Boolean(qs.get('menu')) ||
      Boolean(qs.get('driver')) ||
      Boolean(qs.get('printer_bridge')) ||
      Boolean(extractSinglePathMenuSlug(window.location.pathname));

    if (!token) {
      if (!configLoaded || hasPublicRoute) {
        setSessionBooting(false);
        return;
      }
      let cancelled = false;
      (async () => {
        try {
          const recovered = await recoverSessionWithFirebase();
          if (cancelled || !recovered) return;
          await loadWorkspace(recovered, selectedRestaurantId);
          if (!cancelled && !hasPublicRoute) {
            setView('dashboard');
          }
        } catch {
          // Stay on landing if silent restore is unavailable
        } finally {
          if (!cancelled) setSessionBooting(false);
        }
      })();
      return () => {
        cancelled = true;
      };
    }

    let active = true;
    setSessionBooting(true);
    (async () => {
      try {
        await loadWorkspace(token, selectedRestaurantId);
        if (!active) return;
        if (!hasPublicRoute) {
          setView('dashboard');
        }
      } catch {
        // Fallback: wait for config if needed and try explicit Firebase session recovery once
        const recoveredToken = await recoverSessionWithFirebase();
        if (recoveredToken && active) {
          try {
            await loadWorkspace(recoveredToken, selectedRestaurantId);
            if (!active) return;
            if (!hasPublicRoute) {
              setView('dashboard');
            }
            return;
          } catch {
            // Fall through to clean sign-out state if recovery also fails
          }
        }
        if (!active) return;
        setToken(null);
        setUser(null);
        setRestaurant(null);
        try {
          window.localStorage.removeItem(AUTH_TOKEN_KEY);
          window.localStorage.removeItem(SELECTED_REST_KEY);
        } catch {
          // Ignore storage errors
        }
        setView((cur) => (cur === 'dashboard' ? 'landing' : cur));
      } finally {
        if (active) setSessionBooting(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [
    token,
    user,
    configLoaded,
    selectedRestaurantId,
    loadWorkspace,
    recoverSessionWithFirebase,
  ]);

  // Automatically finalize PayPal capture if mobile/external browser returned to the app
  useEffect(() => {
    if (!token || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const isCancel = params.get('paypal_cancel') === '1';
    const isReturn = params.get('paypal_return') === '1' || Boolean(params.get('PayerID'));
    const urlOrderToken = params.get('token') || '';

    if (isCancel) {
      try {
        window.localStorage.removeItem('menuplus_pending_paypal');
      } catch {
        // Ignore storage errors
      }
      window.history.replaceState({}, '', '/');
      return;
    }

    if (!isReturn && !urlOrderToken) return;

    let pending: {
      orderId?: string;
      restaurantId?: string;
      planId?: PlanId;
      billingCycle?: BillingCycle;
      promoCode?: string;
      createdAt?: number;
    } | null = null;
    try {
      const raw = window.localStorage.getItem('menuplus_pending_paypal');
      if (raw) pending = JSON.parse(raw);
    } catch {
      pending = null;
    }

    const orderId = urlOrderToken || pending?.orderId || '';
    const targetRestId = pending?.restaurantId || selectedRestaurantId || restaurant?.id || '';
    const planId = pending?.planId;
    const billingCycle = pending?.billingCycle;

    if (!orderId || !targetRestId || !planId || !billingCycle) return;

    let cancelled = false;
    (async () => {
      try {
        const captured = await capturePayPalOrder(token, {
          orderId,
          restaurantId: targetRestId,
          planId,
          billingCycle,
          promoCode: pending?.promoCode,
        });
        if (cancelled) return;
        try {
          window.localStorage.removeItem('menuplus_pending_paypal');
        } catch {
          // Ignore storage errors
        }
        window.history.replaceState({}, '', '/');
        await loadWorkspace(token, captured.restaurant.id);
        setView('dashboard');
        setPaypalActivationNotice(
          lang === 'ar'
            ? `تم تأكيد الدفع وتفعيل باقة مطعم «${captured.restaurant.name}» تلقائياً بنجاح!`
            : `Payment verified and subscription activated automatically for ${captured.restaurant.nameEn}!`
        );
      } catch {
        // Keep pending item so manual verify or polling can still recover if needed
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token, selectedRestaurantId, restaurant?.id, lang, loadWorkspace]);

  const handleAuthSuccess = async (newToken: string, authedUser: PublicUser) => {
    try {
      window.localStorage.setItem(AUTH_TOKEN_KEY, newToken);
      window.localStorage.removeItem(SELECTED_REST_KEY);
    } catch {
      // Ignore storage errors
    }
    setSelectedRestaurantId(undefined);
    setToken(newToken);
    setUser(authedUser);
    if (inviteCode) {
      try {
        await acceptSupervisorInvite(newToken, inviteCode);
      } catch {
        // Auto-activation by email also handles valid invites
      }
      setInviteCode('');
      setInviteEmail('');
      if (window.location.search.includes('invite=')) {
        window.history.replaceState({}, '', '/');
      }
    }
    await loadWorkspace(newToken);
    setAuthModalOpen(false);
    setView('dashboard');
  };

  const handleLogout = async () => {
    const activeToken = token;
    if (activeToken) {
      const fbIdToken = await getActiveFirebaseIdToken(false, config.firebaseConfigPreview).catch(
        () => ''
      );
      if (fbIdToken) {
        await Promise.race([
          backupWorkspaceToCloud(activeToken, fbIdToken).catch(() => undefined),
          new Promise((r) => setTimeout(r, 4500)),
        ]);
      }
    }
    await signOutFirebaseRuntime(config.firebaseConfigPreview);
    try {
      window.localStorage.removeItem(AUTH_TOKEN_KEY);
      window.localStorage.removeItem(SELECTED_REST_KEY);
      window.localStorage.removeItem('menuplus_pending_paypal');
      window.sessionStorage.removeItem('menuplus_pending_google_draft');
    } catch {
      // Ignore storage errors
    }
    setToken(null);
    setUser(null);
    setRestaurants([]);
    setRestaurant(null);
    setSelectedRestaurantId(undefined);
    setCategories([]);
    setItems([]);
    setPayments([]);
    setTables([]);
    setOrders([]);
    setReservations([]);
    setNotifications([]);
    setReviews([]);
    setFoodFaqs([]);
    setSupervisors([]);
    setSupervisorPermissions(null);
    setWaiters([]);
    setDrivers([]);
    setIsOwner(true);
    setTrialDaysRemaining(7);
    setIsSubscriptionExpired(false);
    setPendingPlan(null);
    setView('landing');
  };

  const openPublicMenu = (slug: string) => {
    setPublicMenuSlug(slug);
    setTableParam('');
    window.history.pushState({}, '', `/${encodeURIComponent(slug)}`);
    setView('public_menu');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openAuth = (
    mode: 'login' | 'register',
    preselect?: { planId: PlanId; cycle: BillingCycle }
  ) => {
    setAuthMode(mode);
    setPendingPlan(preselect || null);
    setAuthModalOpen(true);
  };

  const navigateLegalRoute = (target: 'landing' | 'terms' | 'privacy') => {
    if (target === 'terms') {
      window.history.pushState({}, '', '/terms');
      setView('legal_terms');
    } else if (target === 'privacy') {
      window.history.pushState({}, '', '/privacy');
      setView('legal_privacy');
    } else {
      window.history.pushState({}, '', '/');
      setView(user && restaurant ? 'dashboard' : 'landing');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenLegal = (tab: 'terms' | 'privacy' | 'payment' = 'terms') => {
    if (tab === 'terms') {
      navigateLegalRoute('terms');
      return;
    }
    if (tab === 'privacy') {
      navigateLegalRoute('privacy');
      return;
    }
    setLegalTab(tab);
    setLegalOpen(true);
  };

  return (
    <>
      {gmpQuotaExceeded && (
        <div
          dir="ltr"
          className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm"
        >
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {paypalActivationNotice && (
        <div className="bg-emerald-950 border-b border-emerald-500/40 text-emerald-100 px-4 py-3 text-xs sm:text-sm font-bold flex items-center justify-between gap-3 sticky top-0 z-50 shadow-lg">
          <span>{paypalActivationNotice}</span>
          <button
            type="button"
            onClick={() => setPaypalActivationNotice('')}
            className="px-2.5 py-1 rounded-lg bg-emerald-800/70 hover:bg-emerald-700 text-xs"
          >
            {lang === 'ar' ? 'إغلاق' : 'Dismiss'}
          </button>
        </div>
      )}

      {view === 'platform_admin' ? (
        <AdminIntegrationsModal
          open={true}
          standalone={true}
          lang={lang}
          config={config}
          onClose={() => {
            window.history.pushState({}, '', '/');
            setView(user && restaurant ? 'dashboard' : 'landing');
          }}
          onConfigUpdated={refreshConfig}
        />
      ) : view === 'legal_terms' || view === 'legal_privacy' ? (
        <LegalPageView
          page={view === 'legal_privacy' ? 'privacy' : 'terms'}
          lang={lang}
          whatsappChannelUrl={config.whatsappChannelUrl}
          instagramUrl={config.instagramUrl}
          facebookUrl={config.facebookUrl}
          tiktokUrl={config.tiktokUrl}
          onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
          onNavigate={navigateLegalRoute}
        />
      ) : view === 'printer_bridge' && printerBridgeToken ? (
        <PrinterBridgeView
          pairingToken={printerBridgeToken}
          lang={lang}
          onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
          onBackHome={() => {
            if (window.location.search.includes('printer_bridge=')) {
              window.history.replaceState({}, '', '/');
            }
            setView(user && restaurant ? 'dashboard' : 'landing');
          }}
        />
      ) : view === 'driver_portal' && driverSlug ? (
        <DriverPortalView
          slug={driverSlug}
          driverId={driverParamId || undefined}
          lang={lang}
          onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
        />
      ) : view === 'public_menu' ? (
        <PublicMenuView
          slug={publicMenuSlug}
          tableParam={tableParam}
          lang={lang}
          googleMapsApiKey={config.googleMapsApiKey}
          onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
        />
      ) : view === 'dashboard' && sessionBooting ? (
        <div className="min-h-screen bg-[#090807] text-[#F5EFE6] flex flex-col items-center justify-center gap-4 p-6">
          <div className="w-10 h-10 rounded-full border-2 border-[#D4AF6A] border-t-transparent animate-spin" />
          <p className="text-sm text-[#D4AF6A] font-medium">
            {lang === 'ar' ? 'جاري استعادة لوحة التحكم...' : 'Restoring your dashboard...'}
          </p>
        </div>
      ) : view === 'dashboard' && token && user && restaurant ? (
        <RestaurantDashboard
          lang={lang}
          onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
          token={token}
          user={user}
          restaurants={restaurants}
          restaurant={restaurant}
          categories={categories}
          items={items}
          payments={payments}
          tables={tables}
          orders={orders}
          reservations={reservations}
          notifications={notifications}
          reviews={reviews}
          foodFaqs={foodFaqs}
          supervisors={supervisors}
          supervisorPermissions={supervisorPermissions}
          waiters={waiters}
          drivers={drivers}
          isOwner={isOwner}
          trialDaysRemaining={trialDaysRemaining}
          isSubscriptionExpired={isSubscriptionExpired}
          config={config}
          onRefresh={(restId?: string) => loadWorkspace(token, restId || selectedRestaurantId)}
          onSelectRestaurant={(restId: string) => loadWorkspace(token, restId)}
          onLogout={handleLogout}
          onBackHome={() => setView('landing')}
          onOpenPublicMenu={openPublicMenu}
          initialPlanSelection={pendingPlan}
          onClearInitialPlan={() => setPendingPlan(null)}
          onOpenLegal={handleOpenLegal}
        />
      ) : (
        <LandingPage
          lang={lang}
          onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
          user={user}
          config={config}
          onOpenAuth={openAuth}
          onOpenDashboard={() => setView('dashboard')}
          onOpenPublicMenu={openPublicMenu}
          onOpenLegal={handleOpenLegal}
        />
      )}

      <AuthModal
        open={authModalOpen}
        initialMode={authMode}
        lang={lang}
        googleClientId={config.googleClientId}
        firebaseConfigured={config.firebaseConfigured}
        firebaseConfig={config.firebaseConfigPreview}
        inviteCode={inviteCode}
        prefillEmail={inviteEmail}
        onClose={() => setAuthModalOpen(false)}
        onRequestOpen={() => setAuthModalOpen(true)}
        onSuccess={handleAuthSuccess}
      />

      <LegalPoliciesModal
        open={legalOpen}
        lang={lang}
        initialTab={legalTab}
        onClose={() => setLegalOpen(false)}
      />
    </>
  );
}
