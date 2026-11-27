import { useCallback, useEffect, useState } from 'react';
import { fetchMyWorkspace, fetchPublicConfig } from './lib/api';
import type {
  BillingCycle,
  CustomerOrder,
  Language,
  MenuCategory,
  MenuItem,
  PaymentRecord,
  PlanId,
  PublicPlatformConfig,
  PublicUser,
  Restaurant,
  RestaurantNotification,
  RestaurantTable,
  TableReservation,
} from './types';
import { LandingPage } from './components/LandingPage';
import { AuthModal } from './components/AuthModal';
import { RestaurantDashboard } from './components/RestaurantDashboard';
import { PublicMenuView } from './components/PublicMenuView';
import { AdminIntegrationsModal } from './components/AdminIntegrationsModal';
import { LegalPoliciesModal } from './components/LegalPoliciesModal';

const DEFAULT_CONFIG: PublicPlatformConfig = {
  whatsappChannelUrl: 'https://whatsapp.com/channel/0029VbE9SQk2UPBMTe418F46',
  instagramUrl: 'https://www.instagram.com/menp.lus?fqnt=Ym5obTdzN214cDU0&utm_source=qr',
  paypalClientId: '',
  paypalMode: 'sandbox',
  paypalSecretConfigured: false,
  googleClientId: '',
  firebaseConfigured: false,
  firebaseConfigPreview: null,
  needsAdminClaim: true,
  envPasscodeActive: false,
};

export default function App() {
  const [lang, setLang] = useState<Language>('ar');
  const [config, setConfig] = useState<PublicPlatformConfig>(DEFAULT_CONFIG);

  // In-memory auth token only (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string | undefined>(undefined);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [reservations, setReservations] = useState<TableReservation[]>([]);
  const [notifications, setNotifications] = useState<RestaurantNotification[]>([]);
  const [trialDaysRemaining, setTrialDaysRemaining] = useState<number>(7);
  const [isSubscriptionExpired, setIsSubscriptionExpired] = useState<boolean>(false);

  // View routing state
  const [view, setView] = useState<'landing' | 'dashboard' | 'public_menu'>('landing');
  const [publicMenuSlug, setPublicMenuSlug] = useState<string>('al-diwan-royal');
  const [tableParam, setTableParam] = useState<string>('');

  // Modals
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const [integrationsOpen, setIntegrationsOpen] = useState(false);
  const [legalOpen, setLegalOpen] = useState(false);
  const [pendingPlan, setPendingPlan] = useState<{ planId: PlanId; cycle: BillingCycle } | null>(null);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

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

  // Parse initial ?menu=<slug>&table=XX or ?admin=1 URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const menuSlug = params.get('menu');
    const table = params.get('table') || '';
    if (menuSlug) {
      setPublicMenuSlug(menuSlug);
      setTableParam(table);
      setView('public_menu');
    } else if (params.get('admin') === '1') {
      setIntegrationsOpen(true);
    }
  }, []);

  const refreshConfig = useCallback(async () => {
    try {
      const data = await fetchPublicConfig();
      setConfig(data);
    } catch {
      // Keep default fallback config
    }
  }, []);

  useEffect(() => {
    refreshConfig();
  }, [refreshConfig]);

  const loadWorkspace = useCallback(async (authToken: string, restId?: string) => {
    const data = await fetchMyWorkspace(authToken, restId);
    setUser(data.user);
    setRestaurants(data.restaurants || []);
    setRestaurant(data.activeRestaurant);
    if (data.activeRestaurant) {
      setSelectedRestaurantId(data.activeRestaurant.id);
    }
    setCategories(data.categories);
    setItems(data.items);
    setPayments(data.payments);
    setTables(data.tables || []);
    setOrders(data.orders || []);
    setReservations(data.reservations || []);
    setNotifications(data.notifications || []);
    setTrialDaysRemaining(data.trialDaysRemaining ?? 7);
    setIsSubscriptionExpired(Boolean(data.isSubscriptionExpired));
  }, []);

  const handleAuthSuccess = async (newToken: string, authedUser: PublicUser) => {
    setToken(newToken);
    setUser(authedUser);
    await loadWorkspace(newToken);
    setAuthModalOpen(false);
    setView('dashboard');
  };

  const handleLogout = () => {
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
    setTrialDaysRemaining(7);
    setIsSubscriptionExpired(false);
    setPendingPlan(null);
    setView('landing');
  };

  const openPublicMenu = (slug: string) => {
    setPublicMenuSlug(slug);
    setTableParam('');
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

      {view === 'public_menu' ? (
        <PublicMenuView
          slug={publicMenuSlug}
          tableParam={tableParam}
          lang={lang}
          googleMapsApiKey={config.googleMapsApiKey}
          onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
          onBackHome={() => {
            if (window.location.search.includes('menu=')) {
              window.history.replaceState({}, '', '/');
            }
            setView(user && restaurant ? 'dashboard' : 'landing');
          }}
        />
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
          onOpenLegal={() => setLegalOpen(true)}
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
          onOpenLegal={() => setLegalOpen(true)}
          onOpenAdmin={() => setIntegrationsOpen(true)}
        />
      )}

      <AuthModal
        open={authModalOpen}
        initialMode={authMode}
        lang={lang}
        googleClientId={config.googleClientId}
        firebaseConfigured={config.firebaseConfigured}
        firebaseConfig={config.firebaseConfigPreview}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
      />

      <AdminIntegrationsModal
        open={integrationsOpen}
        lang={lang}
        config={config}
        onClose={() => setIntegrationsOpen(false)}
        onConfigUpdated={refreshConfig}
      />

      <LegalPoliciesModal
        open={legalOpen}
        lang={lang}
        onClose={() => setLegalOpen(false)}
      />
    </>
  );
}
