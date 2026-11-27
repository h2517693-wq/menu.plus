import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowUpRight,
  Check,
  ExternalLink,
  Instagram,
  MessageCircle,
  QrCode,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { MinePlusAssistant, openMinePlusAssistantDrawer } from './MinePlusAssistant';
import { fetchPublicMenu } from '../lib/api';
import heroRoyalDining from '../assets/images/hero_royal_dining_1795740416255.jpg';
import heroChefPlating from '../assets/images/hero_chef_plating_1795740414255.jpg';
import showcaseQrTable from '../assets/images/showcase_qr_table_1795740415057.jpg';
import dishWagyuSteak from '../assets/images/dish_wagyu_steak_1795615468930.jpg';
import dishSaffronLamb from '../assets/images/dish_saffron_lamb_1795615468550.jpg';
import dishTrufflePasta from '../assets/images/dish_truffle_pasta_1795615469452.jpg';
import dishPistachioKunafa from '../assets/images/dish_pistachio_kunafa_1795615469624.jpg';
import {
  SUBSCRIPTION_PLANS,
  type BillingCycle,
  type Language,
  type MenuCategory,
  type MenuItem,
  type PlanId,
  type PublicPlatformConfig,
  type PublicUser,
  type Restaurant,
} from '../types';

interface LandingPageProps {
  lang: Language;
  onToggleLang: () => void;
  user: PublicUser | null;
  config: PublicPlatformConfig;
  onOpenAuth: (mode: 'login' | 'register', preselectPlan?: { planId: PlanId; cycle: BillingCycle }) => void;
  onOpenDashboard: () => void;
  onOpenPublicMenu: (slug: string) => void;
  onOpenLegal?: () => void;
  onOpenAdmin?: () => void;
}

const LIVE_LUXURY_PHRASES = [
  {
    ar: 'فخامة الضيافة تبدأ من أول نظرة على قائمة طعامك...',
    en: 'True hospitality begins the very moment guests see your menu...',
  },
  {
    ar: 'حوّل كل طاولة إلى نافذة طلبات حية تضاعف مبيعاتك...',
    en: 'Turn every table into a live ordering experience that lifts revenue...',
  },
  {
    ar: 'صور أطباق تنبض بالحياة، باركود من ذهب، وطلبات تصلك في ثانية...',
    en: 'Living dish photography, gilded QR stands, and instant kitchen dispatch...',
  },
  {
    ar: 'اجعل ضيوفك يتذوّقون فخامة مطعمك قبل أن يصل الطبق إلى المائدة...',
    en: 'Let guests savor the elegance of your cuisine before the plate arrives...',
  },
];

const HERO_SCENES = [
  {
    id: 'royal-dining',
    src: heroRoyalDining,
    titleAr: 'قاعات ضيافة راقية بهوية رقمية متكاملة',
    titleEn: 'Fine-Dining Ambience Meets Digital Precision',
    tagAr: 'تجربة ضيف استثنائية',
    tagEn: 'SIGNATURE HOSPITALITY',
  },
  {
    id: 'chef-plating',
    src: heroChefPlating,
    titleAr: 'عدسة حية تُبرز إبداع الشيف وتفتح شهية الزبون',
    titleEn: 'Living Culinary Visuals That Showcase Chef Craftsmanship',
    tagAr: 'تقديم الشيف',
    tagEn: 'CULINARY ARTISTRY',
  },
  {
    id: 'qr-table',
    src: showcaseQrTable,
    titleAr: 'باركود طاولة فاخر من الذهب المصقول يفتح المنيو فوراً',
    titleEn: 'Brushed Gold Table QR Stand — Scan & Order in Seconds',
    tagAr: 'استوديو الباركود',
    tagEn: 'INSTANT TABLE QR',
  },
  {
    id: 'wagyu-dish',
    src: dishWagyuSteak,
    titleAr: 'عرض حي للأطباق والأسعار مع طلب مباشر للوحة تحكم المطعم',
    titleEn: 'Dynamic Pricing & Instant Orders Straight to Your Dashboard',
    tagAr: 'قوائم ذكية تبيع عنك',
    tagEn: 'HIGH-CONVERSION MENU',
  },
];

const MOVING_SHOWCASE_GALLERY = [
  {
    id: 'gal_1',
    src: heroRoyalDining,
    titleAr: 'أجواء مطاعم فاخرة',
    titleEn: 'Royal Dining Halls',
    subtitleAr: 'منيو يعكس فخامة المكان',
    subtitleEn: 'Menus worthy of your dining room',
    stat: '4K LIVE',
  },
  {
    id: 'gal_2',
    src: dishWagyuSteak,
    titleAr: 'واغيو ستيك مشوي',
    titleEn: 'Chargrilled Wagyu',
    subtitleAr: 'صور متحركة تفتح الشهية',
    subtitleEn: 'Living culinary showcase',
    stat: '$42.00',
  },
  {
    id: 'gal_3',
    src: showcaseQrTable,
    titleAr: 'مسح فوري من الطاولة',
    titleEn: 'Gold QR Table Card',
    subtitleAr: 'طلب مباشر للمطبخ ولوحة التحكم',
    subtitleEn: 'Direct kitchen & dashboard sync',
    stat: 'QR STUDIO',
  },
  {
    id: 'gal_4',
    src: dishSaffronLamb,
    titleAr: 'موزات لحم بالزعفران',
    titleEn: 'Saffron Lamb Shank',
    subtitleAr: 'سعرات حرارية وخصومات حية',
    subtitleEn: 'Calories & instant discounts',
    stat: '$34.00',
  },
  {
    id: 'gal_5',
    src: heroChefPlating,
    titleAr: 'توقيع الشيف التنفيذي',
    titleEn: 'Executive Chef Craft',
    subtitleAr: 'واجهة ترفع قيمة العلامة التجارية',
    subtitleEn: 'Elevate brand prestige',
    stat: 'SIGNATURE',
  },
  {
    id: 'gal_6',
    src: dishTrufflePasta,
    titleAr: 'باستا الترفل الأسود',
    titleEn: 'Black Truffle Pasta',
    subtitleAr: 'تبديل متعدد الصور تلقائياً',
    subtitleEn: 'Multi-photo auto rotation',
    stat: '$28.00',
  },
  {
    id: 'gal_7',
    src: dishPistachioKunafa,
    titleAr: 'كنافة بالفستق الحلبي',
    titleEn: 'Pistachio Royal Kunafa',
    subtitleAr: 'طلب، توصيل بالخريطة، أو حجز طاولة',
    subtitleEn: 'Order, GPS delivery, or reserve',
    stat: '$14.50',
  },
];

export function LandingPage({
  lang,
  onToggleLang,
  user,
  config,
  onOpenAuth,
  onOpenDashboard,
  onOpenPublicMenu,
  onOpenLegal,
  onOpenAdmin,
}: LandingPageProps) {
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [demoRestaurant, setDemoRestaurant] = useState<Restaurant | null>(null);
  const [demoCategories, setDemoCategories] = useState<MenuCategory[]>([]);
  const [demoItems, setDemoItems] = useState<MenuItem[]>([]);
  const [selectedDemoCat, setSelectedDemoCat] = useState<string>('all');
  const [demoQrUrl, setDemoQrUrl] = useState<string>('');
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [sceneIdx, setSceneIdx] = useState(0);

  const isAr = lang === 'ar';

  useEffect(() => {
    const phraseTimer = setInterval(() => {
      setPhraseIdx((prev) => (prev + 1) % LIVE_LUXURY_PHRASES.length);
    }, 3400);
    const sceneTimer = setInterval(() => {
      setSceneIdx((prev) => (prev + 1) % HERO_SCENES.length);
    }, 4800);
    return () => {
      clearInterval(phraseTimer);
      clearInterval(sceneTimer);
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetchPublicMenu('al-diwan-royal')
      .then((res) => {
        if (!active) return;
        setDemoRestaurant(res.restaurant);
        setDemoCategories(res.categories);
        setDemoItems(res.items);
      })
      .catch(() => undefined);

    const targetUrl = `${window.location.origin}/?menu=al-diwan-royal`;
    QRCode.toDataURL(
      targetUrl,
      {
        width: 240,
        margin: 1,
        color: { dark: '#D4AF6A', light: '#12100E' },
      },
      (err, url) => {
        if (!err && active) setDemoQrUrl(url);
      }
    );

    return () => {
      active = false;
    };
  }, []);

  const visibleDemoItems = demoItems.filter(
    (i) => selectedDemoCat === 'all' || i.categoryId === selectedDemoCat
  );

  const activePhrase = LIVE_LUXURY_PHRASES[phraseIdx];
  const activeScene = HERO_SCENES[sceneIdx];

  return (
    <div className="min-h-screen bg-[#090807] text-[#F5EFE6]">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="border-b border-[#29231B] bg-[#090807]/95 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-xl font-bold tracking-tight text-[#D4AF6A] font-display-serif whitespace-nowrap shrink-0"
          >
            Menu Plus
          </a>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-[#A89D8D]">
            <a
              href="#capabilities"
              className="hover:text-[#F5EFE6] transition-colors whitespace-nowrap shrink-0"
            >
              {isAr ? 'المميزات' : 'Capabilities'}
            </a>
            <a
              href="#live-preview"
              className="hover:text-[#F5EFE6] transition-colors whitespace-nowrap shrink-0"
            >
              {isAr ? 'معاينة المنيو' : 'Live Menu'}
            </a>
            <a
              href="#pricing"
              className="hover:text-[#F5EFE6] transition-colors whitespace-nowrap shrink-0"
            >
              {isAr ? 'الباقات' : 'Pricing'}
            </a>
            <a
              href="#channels"
              className="hover:text-[#F5EFE6] transition-colors whitespace-nowrap shrink-0"
            >
              {isAr ? 'القنوات والربط' : 'Channels'}
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={openMinePlusAssistantDrawer}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D4AF6A]/45 bg-[#12100E] text-[#D4AF6A] hover:bg-[#D4AF6A]/15 text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isAr ? 'المساعد الذكي' : 'AI Guide'}</span>
            </button>
            {user ? (
              <button
                type="button"
                onClick={onOpenDashboard}
                className="px-5 py-2 rounded-lg bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285] transition-colors whitespace-nowrap shrink-0"
              >
                {isAr ? 'لوحة المطعم' : 'Dashboard'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="px-5 py-2 rounded-lg bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285] transition-colors whitespace-nowrap shrink-0"
              >
                {isAr ? 'ابدأ الآن' : 'Get Started'}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section with Live Rotating Luxury Copy & Animated Multi-Scene Visual */}
      <section id="top" className="max-w-7xl mx-auto px-6 pt-12 pb-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between space-y-8 py-2">
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-4">
                <span className="inline-flex items-center gap-1.5 text-xs tracking-wide text-[#D4AF6A] font-medium">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {isAr
                      ? 'منصة القوائم الرقمية الفاخرة للمطاعم والمقاهي'
                      : 'Luxury Digital Menu Architecture for Hospitality'}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={onToggleLang}
                  className="text-xs text-[#A89D8D] hover:text-[#D4AF6A] transition-colors whitespace-nowrap"
                >
                  {isAr ? 'English' : 'العربية'}
                </button>
              </div>

              <h1
                className="font-bold text-[#F5EFE6] leading-[1.15] [text-wrap:balance]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.75rem)' }}
              >
                {isAr
                  ? 'كل ما تشتهي... بلمسة رقمية ترفع هيبة مطعمك'
                  : 'Elevate Your Dining with Living Digital Menus'}
              </h1>

              {/* Live Kinetic Hospitality Phrase Box */}
              <div className="min-h-[3.5rem] px-4 py-3 rounded-xl bg-[#12100E] border-s-2 border-[#D4AF6A] flex items-center">
                <p
                  key={phraseIdx}
                  className="animate-phrase-reveal text-sm sm:text-base font-semibold text-[#F5EFE6] leading-relaxed"
                >
                  <span>{isAr ? activePhrase.ar : activePhrase.en}</span>
                  <span
                    aria-hidden="true"
                    className="inline-block w-0.5 h-4 bg-[#D4AF6A] ms-1.5 align-middle animate-caret-blink"
                  />
                </p>
              </div>

              <p className="text-sm sm:text-base text-[#A89D8D] leading-relaxed max-w-xl">
                {isAr
                  ? 'امنح ضيوفك تجربة طلب فاخرة بصور أطباق حيّة، وباركود QR مصمم للطاولات، وطلبات تصل فوراً إلى لوحة تحكم مطعمك والطابعة الحرارية مع متابعة لحظية للتوصيل.'
                  : 'Deliver a signature guest journey with living dish visuals, custom table QR stands, and instant orders straight to your restaurant dashboard & thermal printer with live delivery tracking.'}
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => (user ? onOpenDashboard() : onOpenAuth('register'))}
                  className="px-6 py-3.5 rounded-lg bg-[#D4AF6A] text-[#090807] text-sm font-bold hover:bg-[#E2C285] transition-colors whitespace-nowrap shadow-lg shadow-[#D4AF6A]/10"
                >
                  {user
                    ? isAr
                      ? 'الدخول إلى لوحة المطعم'
                      : 'Open Restaurant Dashboard'
                    : isAr
                    ? 'سجّل مطعمك مجاناً — 7 أيام'
                    : 'Register Your Restaurant Free'}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPublicMenu('al-diwan-royal')}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#D4AF6A] hover:underline whitespace-nowrap"
                >
                  <span>{isAr ? 'تصفح المنيو المباشر' : 'Explore Live Demo Menu'}</span>
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="pt-6 border-t border-[#29231B] flex flex-wrap items-center gap-4 text-xs text-[#A89D8D]">
              <span>
                {isAr ? 'تجربة مجانية 7 أيام بكامل الصلاحيات' : '7-Day Full-Access Free Trial'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {isAr
                  ? 'طلبات فورية للوحة المطعم + تتبع التوصيل'
                  : 'Direct Dashboard Orders + Live Tracking'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{isAr ? 'باقات تبدأ من $9.99 شهرياً' : 'Plans from $9.99/mo'}</span>
            </div>
          </div>

          {/* Animated Multi-Scene Fine Dining Cinema Card */}
          <div className="lg:col-span-6">
            <div className="h-full rounded-2xl overflow-hidden border border-[#D4AF6A]/35 bg-[#12100E] relative min-h-[360px] lg:min-h-[440px]">
              {HERO_SCENES.map((scene, idx) => (
                <img
                  key={scene.id}
                  src={scene.src}
                  alt={isAr ? scene.titleAr : scene.titleEn}
                  className={`absolute inset-0 w-full h-full object-cover animate-hero-kenburns transition-opacity duration-1000 ${
                    idx === sceneIdx ? 'opacity-100' : 'opacity-0 pointer-events-none'
                  }`}
                />
              ))}
              <div className="absolute inset-0 bg-gradient-to-t from-[#090807] via-[#090807]/45 to-transparent" />

              <div className="absolute inset-x-0 bottom-0 p-6 space-y-4">
                <div key={`caption_${sceneIdx}`} className="animate-phrase-reveal space-y-1.5">
                  <div className="text-[11px] font-mono-tabular uppercase tracking-widest text-[#D4AF6A]">
                    {isAr ? activeScene.tagAr : activeScene.tagEn}
                  </div>
                  <p className="text-lg sm:text-xl font-bold text-[#F5EFE6] leading-snug max-w-lg">
                    {isAr ? activeScene.titleAr : activeScene.titleEn}
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  {HERO_SCENES.map((scene, idx) => (
                    <button
                      key={scene.id}
                      type="button"
                      onClick={() => setSceneIdx(idx)}
                      aria-label={isAr ? scene.titleAr : scene.titleEn}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        idx === sceneIdx
                          ? 'w-10 bg-[#D4AF6A]'
                          : 'w-4 bg-[#F5EFE6]/30 hover:bg-[#F5EFE6]/60'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Continuous Moving Luxury Visual Gallery */}
        <div className="mt-12 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <span className="text-xs font-semibold text-[#D4AF6A]">
              {isAr
                ? 'لقطات حيّة لما يظهر لضيوف مطعمك'
                : 'Living Visuals Designed to Inspire Every Guest'}
            </span>
            <span className="text-xs text-[#A89D8D]">
              {isAr ? 'صور متحركة تنبض بالشهية' : 'Continuous Luxury Gallery'}
            </span>
          </div>

          <div
            dir="ltr"
            className="marquee-wrapper relative overflow-hidden rounded-2xl border border-[#29231B] bg-[#0E0C0A] py-5"
          >
            <div className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-[#090807] to-transparent z-10" />
            <div className="pointer-events-none absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-[#090807] to-transparent z-10" />

            <div className="animate-marquee-track gap-5 px-2.5">
              {[...MOVING_SHOWCASE_GALLERY, ...MOVING_SHOWCASE_GALLERY].map((card, i) => (
                <div
                  key={`${card.id}_${i}`}
                  dir={isAr ? 'rtl' : 'ltr'}
                  className="w-64 sm:w-72 shrink-0 rounded-xl bg-[#12100E] border border-[#29231B] hover:border-[#D4AF6A]/60 transition-colors overflow-hidden"
                >
                  <div className="aspect-[16/10] overflow-hidden relative bg-[#191612]">
                    <img
                      src={card.src}
                      alt={isAr ? card.titleAr : card.titleEn}
                      className="w-full h-full object-cover animate-dish-alive"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#090807]/85 via-transparent to-transparent" />
                    <span className="absolute bottom-2.5 left-3 font-mono-tabular text-xs font-bold text-[#D4AF6A]">
                      {card.stat}
                    </span>
                  </div>
                  <div className="p-4 space-y-1">
                    <h3 className="text-sm font-bold text-[#F5EFE6] truncate">
                      {isAr ? card.titleAr : card.titleEn}
                    </h3>
                    <p className="text-xs text-[#A89D8D] truncate">
                      {isAr ? card.subtitleAr : card.subtitleEn}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 4-column capability summary strip */}
        <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 border border-[#29231B] rounded-xl bg-[#12100E] divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[#29231B]">
          <div className="p-5">
            <div className="text-xs font-mono-tabular text-[#D4AF6A]">01</div>
            <div className="mt-1.5 text-sm font-bold text-[#F5EFE6]">
              {isAr ? 'باركود QR فوري' : 'Instant Table QR'}
            </div>
            <div className="mt-1 text-xs text-[#A89D8D]">
              {isAr ? 'تحميل PNG وطباعة بطاقات الطاولات' : 'High-res PNG & table tent printing'}
            </div>
          </div>
          <div className="p-5">
            <div className="text-xs font-mono-tabular text-[#D4AF6A]">02</div>
            <div className="mt-1.5 text-sm font-bold text-[#F5EFE6]">
              {isAr ? 'صور حيّة وخصومات' : 'Living Visuals & Offers'}
            </div>
            <div className="mt-1 text-xs text-[#A89D8D]">
              {isAr ? 'تقليب تلقائي للصور وسعرات حرارية' : 'Auto-rotating photos & calorie tags'}
            </div>
          </div>
          <div className="p-5">
            <div className="text-xs font-mono-tabular text-[#D4AF6A]">03</div>
            <div className="mt-1.5 text-sm font-bold text-[#F5EFE6]">
              {isAr ? 'خرائط توصيل ذكية' : 'Interactive GPS Maps'}
            </div>
            <div className="mt-1 text-xs text-[#A89D8D]">
              {isAr ? 'تحديد عنوان العميل على خرائط Google' : 'Pin exact delivery spot on Google Maps'}
            </div>
          </div>
          <div className="p-5">
            <div className="text-xs font-mono-tabular text-[#D4AF6A]">04</div>
            <div className="mt-1.5 text-sm font-bold text-[#F5EFE6]">
              {isAr ? 'هوية وألوان مطعمك' : 'Your Brand & Colors'}
            </div>
            <div className="mt-1 text-xs text-[#A89D8D]">
              {isAr
                ? 'خصص ألوان المنيو، قنوات التواصل، والفواتير'
                : 'Custom palette, thermal receipts & socials'}
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Asymmetric Bento */}
      <section id="capabilities" className="max-w-7xl mx-auto px-6 py-16 border-t border-[#29231B]">
        <div className="max-w-2xl mb-10">
          <h2 className="text-3xl font-bold text-[#F5EFE6] [text-wrap:balance]">
            {isAr
              ? 'لماذا يختار أصحاب المطاعم الراقية منصة Menu Plus؟'
              : 'Why Distinguished Restaurants Choose Menu Plus'}
          </h2>
          <p className="mt-2 text-sm text-[#A89D8D]">
            {isAr
              ? 'انطباع أول لا يُنسى، أتمتة كاملة للطلبات من الطاولة أو التوصيل، وتحكم لحظي بالأسعار دون طباعة ورقية.'
              : 'Launch in minutes with unforgettable guest presentation, automated order flow, and zero reprinting.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 p-7 rounded-xl bg-[#12100E] border border-[#29231B] flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="text-xs font-mono-tabular text-[#D4AF6A]">01. HIGH-CONVERSION HOSPITALITY</div>
              <h3 className="text-xl font-bold text-[#F5EFE6]">
                {isAr
                  ? 'قائمة طعام حيّة تزيد متوسط فاتورة الطاولة تلقائياً'
                  : 'Living Visual Catalog That Elevates Every Order'}
              </h3>
              <p className="text-sm text-[#A89D8D] leading-relaxed max-w-2xl">
                {isAr
                  ? 'أضف أكثر من صورة لكل طبق لتتقلب تلقائياً بحركة ناعمة، ميّز أطباقك الجديدة بختم NEW فاخر، اعرض السعرات الحرارية ونسبة الخصم، واستقبل الطلبات مباشرة في لوحة تحكم المطعم والطابعة الحرارية.'
                  : 'Upload multiple photos per dish with automatic crossfade motion, highlight fresh releases with custom seals, display calories & savings, and receive orders directly in your Dashboard & thermal printers.'}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[#29231B] text-xs font-mono-tabular">
              <div>
                <div className="text-[#A89D8D]">{isAr ? 'تحديث الأسعار' : 'Price Sync'}</div>
                <div className="mt-1 text-base font-bold text-[#F5EFE6]">{isAr ? 'فوري' : 'Instant'}</div>
              </div>
              <div>
                <div className="text-[#A89D8D]">{isAr ? 'خصومات مرنة' : 'Discounts'}</div>
                <div className="mt-1 text-base font-bold text-[#D4AF6A]">0% – 95%</div>
              </div>
              <div>
                <div className="text-[#A89D8D]">{isAr ? 'التوصيل والطلبات' : 'Fulfillment'}</div>
                <div className="mt-1 text-base font-bold text-[#F5EFE6]">Dashboard · POS</div>
              </div>
            </div>
          </div>

          <div className="p-7 rounded-xl bg-[#12100E] border border-[#29231B] flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="text-xs font-mono-tabular text-[#D4AF6A]">02. QR TABLE STUDIO</div>
              <h3 className="text-xl font-bold text-[#F5EFE6]">
                {isAr ? 'باركود خاص لكل طاولة' : 'Custom Scannable QR Studio'}
              </h3>
              <p className="text-sm text-[#A89D8D] leading-relaxed">
                {isAr
                  ? 'أنشئ رمز QR مخصصاً برقم الطاولة وبألوان فاخرة (أسود وذهبي أو أبيض كلاسيكي) جاهزاً للطباعة المباشرة.'
                  : 'Generate high-contrast table QR tent cards in Obsidian Gold or Classic Ivory ready for immediate printing.'}
              </p>
            </div>
            <div className="flex items-center justify-between pt-4 border-t border-[#29231B]">
              <span className="text-xs text-[#A89D8D]">{isAr ? 'صيغة التصدير' : 'Export Format'}</span>
              <span className="text-xs font-mono-tabular text-[#D4AF6A]">PNG · PRINT</span>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Live Menu Preview */}
      <section id="live-preview" className="max-w-7xl mx-auto px-6 py-16 border-t border-[#29231B]">
        <div className="flex flex-wrap items-end justify-between gap-6 mb-10">
          <div>
            <h2 className="text-3xl font-bold text-[#F5EFE6]">
              {isAr ? 'معاينة حية لمنيو مطعم مسجل' : 'Live Interactive Menu Showcase'}
            </h2>
            <p className="mt-2 text-sm text-[#A89D8D]">
              {isAr
                ? 'جرّب تصفح التصنيفات والخصومات، أو امسح الباركود لفتح المنيو الكامل وتجربة الطلب والتوصيل.'
                : 'Filter categories, inspect discounted pricing, or scan the live QR code.'}
            </p>
          </div>
          {demoRestaurant && (
            <button
              type="button"
              onClick={() => onOpenPublicMenu(demoRestaurant.slug)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#D4AF6A]/40 text-xs font-semibold text-[#D4AF6A] hover:bg-[#D4AF6A]/10 transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              <span>{isAr ? 'فتح صفحة المنيو الكاملة' : 'Open Full Menu Page'}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Menu Items Showcase */}
          <div className="lg:col-span-8 space-y-5">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedDemoCat('all')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
                  selectedDemoCat === 'all'
                    ? 'bg-[#D4AF6A] text-[#090807]'
                    : 'bg-[#12100E] border border-[#29231B] text-[#A89D8D] hover:text-[#F5EFE6]'
                }`}
              >
                {isAr ? 'جميع الأطباق' : 'All Dishes'}
              </button>
              {demoCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedDemoCat(cat.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
                    selectedDemoCat === cat.id
                      ? 'bg-[#D4AF6A] text-[#090807]'
                      : 'bg-[#12100E] border border-[#29231B] text-[#A89D8D] hover:text-[#F5EFE6]'
                  }`}
                >
                  {isAr ? cat.name : cat.nameEn}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {visibleDemoItems.map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl bg-[#12100E] border border-[#29231B] hover:border-[#D4AF6A]/50 transition-colors overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="aspect-[4/3] bg-[#191612] overflow-hidden">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={isAr ? item.name : item.nameEn}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover animate-dish-alive"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#A89D8D]">
                          <UtensilsCrossed className="w-8 h-8" />
                        </div>
                      )}
                    </div>
                    <div className="p-5 space-y-2">
                      <div className="text-xs text-[#D4AF6A]">
                        {item.featured ? (isAr ? 'اختيار الشيف' : 'Chef Signature') : 'Menu Plus'}
                        {item.discountPercent > 0 && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span>
                              {isAr ? `خصم ${item.discountPercent}%` : `${item.discountPercent}% Off`}
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="text-base font-bold text-[#F5EFE6]">
                        {isAr ? item.name : item.nameEn}
                      </h3>
                      <p className="text-xs text-[#A89D8D] leading-relaxed">{item.description}</p>
                    </div>
                  </div>

                  <div className="px-5 py-3.5 border-t border-[#29231B] flex items-center justify-between font-mono-tabular">
                    <div className="flex items-baseline gap-2">
                      <span className="text-base font-bold text-[#D4AF6A]">
                        ${item.discountedPrice.toFixed(2)}
                      </span>
                      {item.discountPercent > 0 && (
                        <span className="text-xs text-[#A89D8D] line-through">
                          ${item.price.toFixed(2)}
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-[#A89D8D]">
                      {item.vegetarian ? (isAr ? 'نباتي' : 'Veg') : isAr ? 'محضر طازجاً' : 'Fresh'}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </div>

          {/* Live Scannable QR Preview Card */}
          <div className="lg:col-span-4 p-7 rounded-2xl bg-[#12100E] border border-[#D4AF6A]/40 text-center space-y-5">
            <div className="flex items-center justify-center gap-2 text-xs text-[#D4AF6A] font-semibold">
              <QrCode className="w-4 h-4" />
              <span>{isAr ? 'امسح الباركود للتجربة الحية' : 'Scan for Live Mobile Menu'}</span>
            </div>
            <div>
              <h3 className="text-xl font-bold text-[#F5EFE6]">
                {demoRestaurant ? (isAr ? demoRestaurant.name : demoRestaurant.nameEn) : 'Al Diwan Royal'}
              </h3>
              <p className="text-xs text-[#A89D8D] mt-1">
                {isAr ? 'باركود فعلي مرتبط بالمنيو التجريبي' : 'Real QR code linked to showcase menu'}
              </p>
            </div>
            {demoQrUrl && (
              <div className="inline-block p-3 rounded-xl border border-[#D4AF6A]/30 bg-[#12100E]">
                <img
                  src={demoQrUrl}
                  alt="Demo Menu QR Code"
                  className="w-44 h-44 block rounded-lg"
                />
              </div>
            )}
            <button
              type="button"
              onClick={() => onOpenPublicMenu('al-diwan-royal')}
              className="w-full py-2.5 px-4 rounded-lg bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285] transition-colors"
            >
              {isAr ? 'معاينة كما يراها الزبون' : 'Preview Customer View'}
            </button>
          </div>
        </div>
      </section>

      {/* Pricing Plans Section */}
      <section id="pricing" className="max-w-7xl mx-auto px-6 py-16 border-t border-[#29231B]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div className="max-w-xl">
            <h2 className="text-3xl font-bold text-[#F5EFE6]">
              {isAr ? 'باقات اشتراك مرنة تناسب حجم مطعمك' : 'Transparent Monthly & Annual Plans'}
            </h2>
            <p className="mt-2 text-sm text-[#A89D8D]">
              {isAr
                ? 'ابدأ بتجربة مجانية 7 أيام بكامل صلاحيات جميع الباقات، وعند الاشتراك تختفي عبارة «طُوّر بواسطة Menu Plus» من أسفل قائمة مطعمك.'
                : 'Start with a 7-day full-access trial. Subscribing removes "Powered by Menu Plus" from your restaurant menu footer.'}
            </p>
          </div>

          <div className="inline-flex p-1 bg-[#12100E] border border-[#29231B] rounded-lg self-start">
            <button
              type="button"
              onClick={() => setBillingCycle('monthly')}
              className={`px-4 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                billingCycle === 'monthly'
                  ? 'bg-[#D4AF6A] text-[#090807]'
                  : 'text-[#A89D8D] hover:text-[#F5EFE6]'
              }`}
            >
              {isAr ? 'اشتراك شهري' : 'Monthly'}
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('annual')}
              className={`px-4 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                billingCycle === 'annual'
                  ? 'bg-[#D4AF6A] text-[#090807]'
                  : 'text-[#A89D8D] hover:text-[#F5EFE6]'
              }`}
            >
              {isAr ? 'اشتراك سنوي' : 'Annual'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {SUBSCRIPTION_PLANS.map((plan) => {
            const price = billingCycle === 'annual' ? plan.annualPrice : plan.monthlyPrice;
            return (
              <div
                key={plan.id}
                className={`p-7 rounded-2xl bg-[#12100E] border flex flex-col justify-between ${
                  plan.featured ? 'border-[#D4AF6A]' : 'border-[#29231B]'
                }`}
              >
                <div className="space-y-5">
                  <div>
                    <div className="text-xs text-[#D4AF6A]">
                      {isAr ? plan.audienceAr : plan.audienceEn}
                    </div>
                    <h3 className="text-2xl font-bold text-[#F5EFE6] mt-1">
                      {isAr ? plan.nameAr : plan.nameEn}
                    </h3>
                  </div>

                  <div className="flex items-baseline gap-2 font-mono-tabular">
                    <span className="text-4xl font-bold text-[#F5EFE6]">${price.toFixed(2)}</span>
                    <span className="text-xs text-[#A89D8D]">
                      / {billingCycle === 'annual' ? (isAr ? 'سنة' : 'year') : isAr ? 'شهر' : 'month'}
                    </span>
                  </div>

                  <ul className="space-y-3 pt-5 border-t border-[#29231B] text-sm text-[#E6DCCB]">
                    {(isAr ? plan.featuresAr : plan.featuresEn).map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-[#D4AF6A] shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    user
                      ? onOpenDashboard()
                      : onOpenAuth('register', { planId: plan.id, cycle: billingCycle })
                  }
                  className={`mt-8 w-full py-3 px-4 rounded-lg text-sm font-bold transition-colors ${
                    plan.featured
                      ? 'bg-[#D4AF6A] text-[#090807] hover:bg-[#E2C285]'
                      : 'bg-[#191612] text-[#F5EFE6] border border-[#D4AF6A]/40 hover:bg-[#D4AF6A] hover:text-[#090807]'
                  }`}
                >
                  {isAr ? 'اشترك في هذه الباقة' : 'Choose Plan'}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Social Channels & Platform Updates Hub */}
      <section id="channels" className="max-w-7xl mx-auto px-6 py-16 border-t border-[#29231B]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center bg-[#12100E] border border-[#29231B] rounded-2xl p-8">
          <div className="lg:col-span-7 space-y-3">
            <div className="text-xs font-semibold text-[#D4AF6A]">
              {isAr ? 'آخر تحديثات منصة Menu Plus' : 'Menu Plus Updates & Community'}
            </div>
            <h2 className="text-2xl font-bold text-[#F5EFE6]">
              {isAr ? 'تابع التحديثات عبر القنوات الرسمية للمنصة' : 'Follow Official Menu Plus Channels'}
            </h2>
            <p className="text-sm text-[#A89D8D] max-w-xl leading-relaxed">
              {isAr
                ? 'سواء كنت مشتركاً في المنصة أو تتصفح الآن، انضم لقناة التحديثات الرسمية وتابع حسابنا على إنستغرام ليصلك كل جديد من تحديثات ومزايا Menu Plus أولاً بأول.'
                : 'Whether you are already subscribed or exploring, join our official updates channel and follow us on Instagram for the latest Menu Plus releases.'}
            </p>
          </div>

          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
            <a
              href={config.whatsappChannelUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between px-4 py-3.5 rounded-xl bg-[#090807] border border-[#29231B] hover:border-[#D4AF6A] transition-colors"
            >
              <div className="flex items-center gap-3">
                <MessageCircle className="w-5 h-5 text-emerald-400" />
                <div>
                  <span className="block text-sm font-semibold text-[#F5EFE6]">
                    {isAr ? 'قناة التحديثات الرسمية' : 'Official Updates Channel'}
                  </span>
                  <span className="block text-[11px] text-[#A89D8D]">
                    {isAr ? 'شاهد آخر التحديثات فور صدورها' : 'Follow platform news & releases'}
                  </span>
                </div>
              </div>
              <ArrowUpRight className="w-4 h-4 text-[#A89D8D]" />
            </a>

            <a
              href={config.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between px-4 py-3.5 rounded-xl bg-[#090807] border border-[#29231B] hover:border-[#D4AF6A] transition-colors"
            >
              <div className="flex items-center gap-3">
                <Instagram className="w-5 h-5 text-[#D4AF6A]" />
                <div>
                  <span className="block text-sm font-semibold text-[#F5EFE6]">
                    {isAr ? 'حساب إنستغرام الرسمي' : 'Official Instagram'}
                  </span>
                  <span className="block text-[11px] text-[#A89D8D]">
                    {isAr ? 'اشترك وتابع عروض وتصاميم المنيو' : 'Follow our official Instagram'}
                  </span>
                </div>
              </div>
              <ArrowUpRight className="w-4 h-4 text-[#A89D8D]" />
            </a>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-[#29231B] bg-[#090807]">
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#A89D8D]">
          <div className="flex items-center gap-3">
            <span className="font-display-serif text-base font-bold text-[#D4AF6A]">Menu Plus</span>
            <span aria-hidden="true">·</span>
            <span>{isAr ? 'كل ما تشتهي... بلمسة' : 'Elevate Your Dining'}</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href={config.whatsappChannelUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#D4AF6A] transition-colors"
            >
              {isAr ? 'قناة التحديثات' : 'Updates Channel'}
            </a>
            <a
              href={config.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#D4AF6A] transition-colors"
            >
              {isAr ? 'إنستغرام' : 'Instagram'}
            </a>
            {onOpenLegal && (
              <button
                type="button"
                onClick={onOpenLegal}
                className="hover:text-[#D4AF6A] transition-colors"
              >
                {isAr ? 'الشروط والخصوصية والدفع' : 'Terms, Privacy & Payments'}
              </button>
            )}
            {onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="hover:text-[#D4AF6A] transition-colors opacity-75 hover:opacity-100"
              >
                {isAr ? 'إدارة المنصة' : 'Platform Admin'}
              </button>
            )}
            <span>© {new Date().getFullYear()} Menu Plus</span>
          </div>
        </div>
      </footer>

      <MinePlusAssistant
        lang={lang}
        surface="landing"
        onOpenAuth={(mode) => onOpenAuth(mode)}
      />
    </div>
  );
}
