import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowUpRight,
  Building2,
  Calculator,
  CalendarClock,
  Car,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  CreditCard,
  Crown,
  Download,
  ExternalLink,
  FileCheck2,
  Film,
  Globe2,
  Hotel,
  Instagram,
  Loader2,
  Lock,
  MapPin,
  MessageCircle,
  MoonStar,
  Navigation,
  Plane,
  PlayCircle,
  Printer,
  QrCode,
  Radar,
  ShieldCheck,
  Ship,
  Sparkles,
  TrainFront,
  Trophy,
  UtensilsCrossed,
  Wifi,
} from 'lucide-react';
import { fetchPublicMenu } from '../lib/api';
import heroDubaiHospitality from '../assets/images/hero_dubai_hospitality_1795882058577.jpg';
import showcaseTabletControl from '../assets/images/showcase_tablet_control_1795882878194.jpg';
import showcaseRoyalFeast from '../assets/images/showcase_royal_feast_1795882878553.jpg';
import showcasePosPrinter from '../assets/images/showcase_pos_printer_1795882057918.jpg';
import showcaseLiveDelivery from '../assets/images/showcase_live_delivery_1795882058228.jpg';
import heroRoyalDining from '../assets/images/hero_royal_dining_1795740416255.jpg';
import heroChefPlating from '../assets/images/hero_chef_plating_1795740414255.jpg';
import showcaseQrTable from '../assets/images/showcase_qr_table_1795740415057.jpg';
import tableVipRoyal from '../assets/images/table_vip_royal_1795740924586.jpg';
import tableOutdoorTerrace from '../assets/images/table_outdoor_terrace_1795740924377.jpg';
import dishWagyuSteak from '../assets/images/dish_wagyu_steak_1795615468930.jpg';
import dishSaffronLamb from '../assets/images/dish_saffron_lamb_1795615468550.jpg';
import dishTrufflePasta from '../assets/images/dish_truffle_pasta_1795615469452.jpg';
import dishPistachioKunafa from '../assets/images/dish_pistachio_kunafa_1795615469624.jpg';
import travioFlightsAirlines from '../assets/images/travio_flights_airlines_1796592023563.jpg';
import travioLuxuryHotels from '../assets/images/travio_luxury_hotels_1796592023866.jpg';
import travioUmrahMakkah from '../assets/images/travio_umrah_makkah_1796592023572.jpg';
import travioLuxuryCruise from '../assets/images/travio_luxury_cruise_1796592024718.jpg';
import travioVipLounge from '../assets/images/travio_vip_lounge_1796592024341.jpg';
import travioCarRental from '../assets/images/travio_car_rental_1796592024620.jpg';
import travioIntercityTrains from '../assets/images/travio_intercity_trains_1796592340293.jpg';
import travioWorldStadiums from '../assets/images/travio_world_stadiums_1796592340773.jpg';
import travioGlobalCinema from '../assets/images/travio_global_cinema_1796592340816.jpg';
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
  onOpenLegal?: (tab?: 'terms' | 'privacy' | 'payment') => void;
}

type SimulatorMode = 'menu' | 'printer' | 'tables' | 'delivery';

const LIVE_LUXURY_PHRASES = [
  {
    ar: 'فخامة الضيافة تبدأ من أول نظرة على قائمة طعامك...',
    en: 'True hospitality begins the very moment guests see your menu...',
  },
  {
    ar: 'حوّل كل طاولة إلى نافذة طلبات حية تطبع تلقائياً في المطبخ...',
    en: 'Turn every table into a live ordering point wired straight to kitchen POS...',
  },
  {
    ar: 'حجوزات طاولات مؤقتة بالصور، وتوصيل GPS مباشر حتى باب العميل...',
    en: 'Timed photo table reservations and real-time GPS courier tracking...',
  },
  {
    ar: 'مصمم للمطاعم الراقية في دبي والعالم العربي وأوروبا...',
    en: 'Engineered for flagship restaurants across Dubai, the Gulf, and Europe...',
  },
];

const HERO_SCENES = [
  {
    id: 'dubai-hospitality',
    src: heroDubaiHospitality,
    titleAr: 'فخامة الضيافة الرقمية في قلب دبي — من التراس حتى الطاولة الملكية',
    titleEn: 'Luxury Digital Hospitality in Dubai — From Skyline Terrace to Every Table',
    tagAr: 'إصدار دبي الفاخر',
    tagEn: 'DUBAI FLAGSHIP EDITION',
  },
  {
    id: 'tablet-control',
    src: showcaseTabletControl,
    titleAr: 'إدارة ذكية فورية للطلبات والخرائط من جهاز واحد داخل الصالة',
    titleEn: 'Real-Time Tablet Operations Hub Inside Your Dining Room',
    tagAr: 'لوحة تحكم حية',
    tagEn: 'LIVE OPERATIONS HUB',
  },
  {
    id: 'royal-feast',
    src: showcaseRoyalFeast,
    titleAr: 'عرض مبهر للأطباق بالصور المتحركة والسعرات الحرارية والخصومات',
    titleEn: 'Irresistible Culinary Presentation with Motion, Calories & Deals',
    tagAr: 'تقديم يفتح الشهية',
    tagEn: 'HIGH-APPETITE MENU',
  },
  {
    id: 'royal-dining',
    src: heroRoyalDining,
    titleAr: 'قاعات ضيافة راقية بهوية رقمية متكاملة',
    titleEn: 'Fine-Dining Ambience Meets Digital Precision',
    tagAr: 'تجربة ضيف استثنائية',
    tagEn: 'SIGNATURE HOSPITALITY',
  },
  {
    id: 'qr-table',
    src: showcaseQrTable,
    titleAr: 'باركود طاولة فاخر من الذهب المصقول يفتح المنيو فوراً',
    titleEn: 'Brushed Gold Table QR Stand — Scan & Order in Seconds',
    tagAr: 'استوديو الباركود',
    tagEn: 'INSTANT TABLE QR',
  },
];

const MOVING_SHOWCASE_GALLERY = [
  {
    id: 'gal_dubai',
    src: heroDubaiHospitality,
    titleAr: 'إطلالة ضيافة دبي',
    titleEn: 'Dubai Terrace Dining',
    subtitleAr: 'منيو رقمي يليق بأفخم القاعات',
    subtitleEn: 'Menus built for flagship venues',
    stat: 'DUBAI HQ',
  },
  {
    id: 'gal_tablet',
    src: showcaseTabletControl,
    titleAr: 'تحكم مركزي من التابلت',
    titleEn: 'Live Tablet Hub',
    subtitleAr: 'قبول الطلبات ومراقبة المندوبين',
    subtitleEn: 'Orders & fleet from one desk',
    stat: 'DASHBOARD',
  },
  {
    id: 'gal_feast',
    src: showcaseRoyalFeast,
    titleAr: 'مائدة الشيف المميزة',
    titleEn: 'Signature Chef Spread',
    subtitleAr: 'صور ترفع متوسط الفاتورة فوراً',
    subtitleEn: 'Visuals that drive upsells',
    stat: 'CHEF PICK',
  },
  {
    id: 'gal_pos',
    src: showcasePosPrinter,
    titleAr: 'طباعة حرارية 80mm / 58mm',
    titleEn: '80mm Thermal POS Sync',
    subtitleAr: 'ربط شبكة IP وجسر طباعة محلي',
    subtitleEn: 'LAN IP + Local Print Bridge',
    stat: 'PORT 9100',
  },
  {
    id: 'gal_gps',
    src: showcaseLiveDelivery,
    titleAr: 'خرائط توصيل وتتبّع حي',
    titleEn: 'Live GPS Delivery Map',
    subtitleAr: 'مسار المندوب والوقت المتبقي',
    subtitleEn: 'Real-time driver beacon & ETA',
    stat: 'LIVE GPS',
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
    id: 'gal_7',
    src: dishPistachioKunafa,
    titleAr: 'كنافة بالفستق الحلبي',
    titleEn: 'Pistachio Royal Kunafa',
    subtitleAr: 'طلب، توصيل بالخريطة، أو حجز طاولة',
    subtitleEn: 'Order, GPS delivery, or reserve',
    stat: '$14.50',
  },
];

const VISUAL_ATTRACTION_MOSAIC = [
  {
    src: showcaseTabletControl,
    tagAr: 'مركز التشغيل والطلبات',
    tagEn: 'Live Operations',
    titleAr: 'لوحة تحكم أنيقة تجمع الطلبات والطاولات في شاشة واحدة',
    titleEn: 'One Elegant Command Desk for Orders & Floor Management',
  },
  {
    src: showcaseRoyalFeast,
    tagAr: 'تصوير وتقديم حي',
    tagEn: 'Appetite Appeal',
    titleAr: 'كل طبق يُعرض بحركة حية وسعرات واضحة تفتح شهية الضيف',
    titleEn: 'Living Dish Motion & Calorie Clarity That Boost Orders',
  },
  {
    src: showcasePosPrinter,
    tagAr: 'طباعة POS فورية',
    tagEn: 'Thermal POS',
    titleAr: 'طابعات مطبخ وكاشير عبر IP (9100) وأداة الربط المحلية',
    titleEn: 'Instant IP:9100 & Local Bridge Kitchen Receipt Printing',
  },
  {
    src: tableOutdoorTerrace,
    tagAr: 'حجز الطاولات بالصور',
    tagEn: 'Photo Tables',
    titleAr: 'اختيار الطاولة بالصورة مع تحديد الوقت من الساعة ← إلى الساعة',
    titleEn: 'Visual Table Grids with Start-to-End Time Windows',
  },
  {
    src: heroChefPlating,
    tagAr: 'توقيع الشيف',
    tagEn: 'Culinary Craft',
    titleAr: 'أقسام منظمة وشارات NEW واختيار الشيف لأكثر الأطباق ربحاً',
    titleEn: 'Highlight Signature Dishes & New Launches Automatically',
  },
  {
    src: showcaseLiveDelivery,
    tagAr: 'توصيل بالخريطة',
    tagEn: 'GPS Courier',
    titleAr: 'تحديد موقع العميل بنقرة وتتبّع المندوب حتى الوصول',
    titleEn: 'One-Tap Location Pin & Live Driver Tracking Portal',
  },
];

// Trusted international hospitality brands (clean cards, zero QR codes or outbound links)
const TRUSTED_HOSPITALITY_PARTNERS = [
  {
    nameAr: 'ذا بالم لاونج — برج خليفة',
    nameEn: 'The Palm Lounge — Downtown',
    cityAr: 'دبي · الإمارات العربية المتحدة',
    cityEn: 'Dubai, UAE',
    cuisineAr: 'مطبخ عالمي وضـيافة فاخرة',
    cuisineEn: 'Contemporary Fine Dining',
  },
  {
    nameAr: 'الديوان الملكي للمأكولات',
    nameEn: 'Al Diwan Royal Kitchen',
    cityAr: 'الرياض · المملكة العربية السعودية',
    cityEn: 'Riyadh, Saudi Arabia',
    cuisineAr: 'مشاوي فاخرة ومأكولات شرقية',
    cuisineEn: 'Signature Grills & Levant',
  },
  {
    nameAr: 'لو بـاسـتـرو مـيـرافـل',
    nameEn: 'Le Bistro Miravel',
    cityAr: 'باريس · فرنسا',
    cityEn: 'Paris, France',
    cuisineAr: 'بيسترو فرنسي وحلويات موسمية',
    cuisineEn: 'French Bistro & Patisserie',
  },
  {
    nameAr: 'مـرسى الـلؤلؤة سـتـيـك هـاوس',
    nameEn: 'Pearl Marina Steakhouse',
    cityAr: 'الدوحة · قطر',
    cityEn: 'Doha, Qatar',
    cuisineAr: 'لحوم معتّقة ومأكولات بحرية',
    cuisineEn: 'Dry-Aged Cuts & Seafood',
  },
  {
    nameAr: 'أوريـيـنـتـال كـورت مـايـفـيـر',
    nameEn: 'Oriental Court Mayfair',
    cityAr: 'لندن · المملكة المتحدة',
    cityEn: 'London, United Kingdom',
    cuisineAr: 'تجربة تذوّق عصرية ولاونج',
    cuisineEn: 'Modern Tasting & Lounge',
  },
  {
    nameAr: 'بـوسـفـور تـيـراس كـافـيه',
    nameEn: 'Bosphorus Terrace Café',
    cityAr: 'إسطنبول · تركيا',
    cityEn: 'Istanbul, Turkey',
    cuisineAr: 'قهوة مختصة وفطور فاخر',
    cuisineEn: 'Artisan Coffee & Gastronomy',
  },
];

const MENU_SUCCESS_TIPS = [
  {
    num: '01',
    titleAr: 'قدّم أطباقك الأكثر ربحاً في أول 3 خانات',
    titleEn: 'Anchor High-Margin Dishes at the Top',
    descAr:
      'يقرأ 74% من الزبائن أول ثلاث بطاقات في كل قسم بتركيز عالٍ. ضع أطباق الشيف المميزة أو الأكثر مبيعاً في المقدمة مع ختم NEW أو اختيار الشيف.',
    descEn:
      'Guests pay closest attention to the first three items in every category. Lead with signature chef dishes and mark seasonal launches.',
  },
  {
    num: '02',
    titleAr: 'أضف صورتين على الأقل لكل طبق رئيسي',
    titleEn: 'Use Multi-Angle Dish Photography',
    descAr:
      'تقوم Menu Plus بتحريك وتبديل صور الطبق تلقائياً بنعومة، مما يبرز القوام والتفاصيل ويرفع قرار الطلب بنسبة تتجاوز 30%.',
    descEn:
      'Menu Plus automatically crossfades multiple photos per dish, highlighting texture and presentation to elevate table conversion.',
  },
  {
    num: '03',
    titleAr: 'حدّد أوقات حجز الطاولات من ساعة إلى ساعة بدقة',
    titleEn: 'Manage Table Turnaround with Precision Windows',
    descAr:
      'تتيح المنصة للضيف اختيار وقت البداية والانتهاء للحجز، وتُفرغ الطاولة تلقائياً عند انتهاء الموعد أو بضغطة زر عند مغادرة الضيف مبكراً.',
    descEn:
      'Let guests pick exact start and end times while your team tracks countdowns and releases vacated tables in one tap.',
  },
  {
    num: '04',
    titleAr: 'اربط كل قسم بطابعته الحرارية عبر IP أو جسر الطباعة',
    titleEn: 'Route Kitchen & Bar Printers by IP or Bridge',
    descAr:
      'وجّه طلبات المشروبات لطابعة البار والمأكولات لطابعة المطبخ عبر عنوان IP (منفذ 9100) أو جسر الطباعة المحلي، مع تفويض المشرفين.',
    descEn:
      'Route drinks to the bar printer and entrees to the hot kitchen over LAN IP (9100) or the Local Print Bridge.',
  },
];

const PLATFORM_FAQS = [
  {
    qAr: 'كيف تصلني طلبات العملاء في مطعمي؟',
    qEn: 'How do customer orders reach my restaurant?',
    aAr: 'تصل جميع الطلبات (طاولة، استلام من المطعم، أو توصيل) مباشرة وفوراً إلى مركز قبول الطلبات الموحد داخل لوحة تحكم مطعمك مع تنبيه صوتي وجرس إشعارات، وإمكانية الطباعة التلقائية عبر الطابعات الحرارية دون أي اعتماد على واتساب.',
    aEn: 'Every dine-in, pickup, and delivery order lands instantaneously in your unified Order Acceptance Hub inside the restaurant dashboard with audio chime alerts and thermal receipt printing.',
  },
  {
    qAr: 'كيف تعمل الطابعة الحرارية عبر الشبكة (IP) وجسر الطباعة المحلي؟',
    qEn: 'How do IP thermal printers and the Local Print Bridge work?',
    aAr: 'من داخل لوحة المطعم أدخل عنوان IP الخاص بطابعة المطبخ أو الكاشير (مثل 192.168.1.100 ومنفذ 9100) واضغط اختبار الاتصال. كما نوفر لك ملف تشغيل فوري لويندوز (.bat) ولماك/لينكس (.sh) يعمل كجسر محلي للطباعة الصامتة بأوامر ESC/POS.',
    aEn: 'Enter your thermal printer LAN IP and port 9100 directly in the dashboard, or run our one-click Windows (.bat) / macOS & Linux (.sh) Local Print Bridge script for silent ESC/POS printing.',
  },
  {
    qAr: 'كيف يعمل حجز الطاولات بالصور والمؤقت؟',
    qEn: 'How do timed table reservations and early release work?',
    aAr: 'يرى الضيف صور الطاولات المتاحة والمحجوزة بوضوح، ويختار وقت الحضور والمغادرة (من الساعة ← إلى الساعة). تتحول الطاولة لمتاحة تلقائياً عند انتهاء الموعد، كما يملك المطعم زر «مغادرة مبكرة» لإتاحتها فوراً بضغطة واحدة.',
    aEn: 'Guests browse real table photos and select exact start-to-end hours. Tables auto-release when the booking window ends, and staff can tap "Early Release" anytime to free them immediately.',
  },
  {
    qAr: 'متى يظهر المساعد الذكي لمنيو مطعمي وماذا يفعل؟',
    qEn: 'When does the Smart Assistant activate and how does it help?',
    aAr: 'المساعد الذكي مخصّص ومجاني حصراً لأصحاب المطاعم داخل لوحة التحكم فور إنشاء حساب المطعم! يرد بأسلوب ودي على كل استفسار وحوار (من التحية والسؤال حتى صياغة أوصاف الأطباق، التسعير، الطابعات، والطاولات) مع الحفاظ التام على خصوصية بياناتك.',
    aEn: 'The built-in AI Smart Assistant unlocks automatically the moment you create your restaurant inside the dashboard—helping with friendly conversation, dish copy, pricing, printers, and daily operations.',
  },
  {
    qAr: 'كيف يحدد العميل موقعه على الخريطة ويتابع طلب التوصيل؟',
    qEn: 'How do delivery map pinning and GPS tracking work?',
    aAr: 'يعمل اختيار الموقع عبر خريطة تفاعلية كاملة تدعم النقر المباشر والبحث وتحديد الموقع التلقائي (GPS + تحديد الشبكة الاحتياطي)، وبعد قبول الطلب يتابع العميل شاشة التوصيل المباشر التي تعرض المندوب والوقت المتبقي.',
    aEn: 'Customers click anywhere on the interactive map, search addresses, or tap Detect My Location (with cascading GPS & IP fallback), then monitor a live ETA tracker once accepted.',
  },
  {
    qAr: 'هل يمكنني إضافة أكثر من مشرف وتفعيل رمز إلغاء الطلبات؟',
    qEn: 'Can I invite supervisors and enforce an Order Cancellation PIN?',
    aAr: 'نعم، يدعم النظام دعوة مشرفين عبر البريد الإلكتروني وسجل نشاط متكامل وإضافة الويتر، مع بقاء حذف المشرفين محصوراً بمالك المطعم فقط وفرض رمز إلغاء الطلبات المعتمد لمنع أي إلغاء غير مصرح به.',
    aEn: 'Yes. Invite supervisors via email, view your team Activity Log, add waiters with staff codes, keep supervisor removal owner-only, and protect every order cancellation with an enforced PIN.',
  },
  {
    qAr: 'ما الفرق بين الباقات الشهرية والسنوية وهل توجد فترة مجانية؟',
    qEn: 'What are the plan limits and trial details?',
    aAr: 'تبدأ بتجربة مجانية 7 أيام (حتى 15 صنفاً و 5 أقسام و 5 طاولات تبقى محفوظة دائماً بدون حذف). وعند الاشتراك: الأساسية ($9.99 شهرياً / $99.99 سنوياً: حتى 30 صنفاً و 7 أقسام وطابعة واحدة)، الاحترافية ($14.99 شهرياً / $149.99 سنوياً: حتى 75 صنفاً و 9 أقسام و 20 طاولة + تعدد الطابعات + ربط POS)، وباقة الأعمال ($19.99 شهرياً / $199.99 سنوياً: أقسام وأصناف وطاولات بلا حدود + ربط POS كامل + 15 فرعاً).',
    aEn: 'Start with a 7-day free trial (up to 15 dishes, 5 categories, 5 tables — always preserved). Paid plans: Starter ($9.99/mo or $99.99/yr: 30 dishes, 7 categories, 1 printer), Pro ($14.99/mo or $149.99/yr: 75 dishes, 9 categories, 20 tables + POS hub), and Enterprise ($19.99/mo or $199.99/yr: unlimited dishes, categories & tables + 15 branches).',
  },
  {
    qAr: 'أين يقع المقر الرئيسي للمنصة وهل تدعم العملات المتعددة والنطاق الخاص؟',
    qEn: 'Where is Menu Plus headquartered and does it support global currencies?',
    aAr: 'يقع المقر الرئيسي في دبي، الإمارات العربية المتحدة. المنصة جاهزة للعمل عالمياً بأي عملة يختارها مطعمك وباللغتين العربية والإنجليزية، ومهيأة للنشر السحابي مع مفاتيح إنتاج منفصلة على Render وربط النطاق الخاص.',
    aEn: 'Headquartered in Dubai, UAE, Menu Plus supports bilingual Arabic/English menus, custom currencies worldwide, and clean cloud deployment with custom domains on Render.',
  },
];

const TRAVIO_SHOWCASE_SLIDES = [
  {
    id: 'flights',
    icon: Plane,
    imageSrc: travioFlightsAirlines,
    shortAr: 'الطيران (+950)',
    shortEn: '950+ Airlines',
    titleAr: 'حجوزات الطيران — أكثر من 950 شركة طيران عالمية',
    titleEn: 'Global Flights Across 950+ Airlines',
    subtitleAr:
      'قارن واحجز تذاكر السفر على أكثر من 950 شركة طيران دولية واقتصادية مع إصدار فوري للتذاكر وخيارات تعديل مرنة.',
    subtitleEn:
      'Search and book instant e-tickets across more than 950 international and regional airlines with flexible fare options.',
    metricAr: 'أكثر من 950 شركة طيران',
    metricEn: '950+ Global Airlines',
  },
  {
    id: 'hotels',
    icon: Hotel,
    imageSrc: travioLuxuryHotels,
    shortAr: 'الفنادق (+3M)',
    shortEn: '3M+ Hotels',
    titleAr: 'الفنادق والمنتجعات — أكثر من 3 مليون فندق ومنتجع',
    titleEn: 'More Than 3M+ Hotels & Luxury Resorts',
    subtitleAr:
      'اختر إقامتك المثالية من بين أكثر من 3,000,000 فندق وشقة فندقية ومنتجع فاخر في أبرز العواصم والوجهات السياحية.',
    subtitleEn:
      'Choose from 3M+ verified hotels, beachfront resorts, and executive suites in top destinations worldwide.',
    metricAr: 'أكثر من 3M فندق حول العالم',
    metricEn: '3M+ Properties Worldwide',
  },
  {
    id: 'umrah',
    icon: MoonStar,
    imageSrc: travioUmrahMakkah,
    shortAr: 'باقات العمرة',
    shortEn: 'Umrah Packages',
    titleAr: 'باقات العمرة المتكاملة — مكة المكرمة والمدينة المنورة',
    titleEn: 'Curated Umrah & Haramain Packages',
    subtitleAr:
      'برامج عمرة ميسرة تشمل تذاكر الطيران، فنادق مطلة على الحرم المكي والنبوي، النقل المكيّف، وخدمة استقبال على مدار الساعة.',
    subtitleEn:
      'Complete Umrah journeys pairing flights, Haram-view luxury hotels in Makkah & Madinah, private transfers & 24/7 care.',
    metricAr: 'فنادق مطلة على الحرم',
    metricEn: 'Makkah & Madinah Suites',
  },
  {
    id: 'cruises',
    icon: Ship,
    imageSrc: travioLuxuryCruise,
    shortAr: 'رحلات بحرية',
    shortEn: 'Luxury Cruises',
    titleAr: 'الرحلات البحرية الفاخرة (كروز)',
    titleEn: 'Luxury Sea Voyages & Cruises',
    subtitleAr:
      'أبحر عبر البحر الأحمر، الخليج العربي، والبحر المتوسط على متن أفخم البواخر السياحية مع إقامة وكافة الوجبات والأنشطة.',
    subtitleEn:
      'Sail the Red Sea, Arabian Gulf, and Mediterranean aboard premier cruise liners with full-board dining and entertainment.',
    metricAr: 'رحلات كروز متكاملة',
    metricEn: 'All-Inclusive Voyages',
  },
  {
    id: 'sim',
    icon: Wifi,
    imageSrc: showcaseTabletControl,
    shortAr: 'TRAVIO SIM',
    shortEn: 'TRAVIO eSIM',
    titleAr: 'إنترنت السفر الفوري — TRAVIO SIM (eSIM 5G)',
    titleEn: 'TRAVIO SIM — Instant 5G Travel Internet',
    subtitleAr:
      'تفعيل شريحة إلكترونية eSIM فورية بالباركود قبل سفرك دون تغيير شريحتك الأساسية، بتغطية إنترنت عالية السرعة في 190+ دولة.',
    subtitleEn:
      'Activate digital eSIM 5G data via QR code in seconds—stay connected seamlessly across 190+ countries with zero roaming shock.',
    metricAr: 'تفعيل فوري · 190+ دولة',
    metricEn: 'Instant QR eSIM · 190+ Nations',
  },
  {
    id: 'tracking',
    icon: Radar,
    imageSrc: travioFlightsAirlines,
    shortAr: 'تتبع الرحلات',
    shortEn: 'Live Tracker',
    titleAr: 'تتبع الرحلات الجوية مباشرة لحظة بلحظة',
    titleEn: 'Real-Time Live Flight Tracking & Alerts',
    subtitleAr:
      'راقب مسار رحلتك الجوية على الخريطة، رقم بوابة الصعود، مواعيد الإقلاع والهبوط الفعلية، وتنبيهات أي تغيير فوري.',
    subtitleEn:
      'Monitor live flight paths, terminal & boarding gate assignments, actual arrival estimates, and instant schedule notifications.',
    metricAr: 'بث مباشر لحالة الطيران',
    metricEn: 'Live Gate & Radar Status',
  },
  {
    id: 'vip_lounge',
    icon: Crown,
    imageSrc: travioVipLounge,
    shortAr: 'صالات VIP',
    shortEn: 'VIP Lounges',
    titleAr: 'صالات المطار الفاخرة VIP في جميع المطارات الدولية',
    titleEn: 'VIP Executive Airport Lounge Access',
    subtitleAr:
      'استمتع بالراحة قبل الإقلاع داخل أرقى صالات الدرجة الأولى ورجال الأعمال مع ضيافة مفتوحة وإنترنت سريع ومسار مريح.',
    subtitleEn:
      'Unwind before takeoff in premier international executive lounges featuring chef dining, quiet suites, and high-speed Wi-Fi.',
    metricAr: 'دخول فوري لصالات VIP',
    metricEn: '1,300+ Airport Lounges',
  },
  {
    id: 'cars',
    icon: Car,
    imageSrc: travioCarRental,
    shortAr: 'تأجير سيارات',
    shortEn: 'Car Rentals',
    titleAr: 'تأجير السيارات الفاخرة والاقتصادية في المطار',
    titleEn: 'Seamless Global Car Rentals',
    subtitleAr:
      'سيارات حديثة، عائلية، وVIP جاهزة للاستلام فور وصولك إلى صالة المطار أو أمام فندقك بأسعار شفافة وتأمين شامل.',
    subtitleEn:
      'Pick up executive sedans, SUVs, and family vehicles straight from arrival terminals with clear pricing and full coverage.',
    metricAr: 'استلام فوري من المطار',
    metricEn: 'Airport & Hotel Delivery',
  },
  {
    id: 'activities',
    icon: Compass,
    imageSrc: heroDubaiHospitality,
    shortAr: 'جولات سياحية',
    shortEn: 'City Tours',
    titleAr: 'الأنشطة والتجارب والجولات السياحية المختارة',
    titleEn: 'Curated Tours & Tourist Activities',
    subtitleAr:
      'احجز رحلات السفاري، اليخوت الخاصة، تذاكر المعالم الشهيرة دون انتظار، وتجارب العشاء والمغامرات في كل مدينة تزورها.',
    subtitleEn:
      'Book private yacht charters, desert safaris, skip-the-line landmark passes, and unforgettable local adventures.',
    metricAr: 'تجارب وجولات مضمونة',
    metricEn: 'Skip-the-Line Tickets',
  },
  {
    id: 'trains',
    icon: TrainFront,
    imageSrc: travioIntercityTrains,
    shortAr: 'قطارات وتنقلات',
    shortEn: 'Trains & Transfers',
    titleAr: 'القطارات السريعة والتنقلات بين المدن',
    titleEn: 'High-Speed Trains & Intercity Transfers',
    subtitleAr:
      'تذاكر القطارات السريعة ووسائل النقل المريحة بين المدن الأوروبية والعربية والعالمية مع حجز مقاعد فوري وتنقلات خاصة.',
    subtitleEn:
      'Book express rail passes, intercity coach routes, and private city-to-city transfers across Europe and global hubs.',
    metricAr: 'رحلات سكك حديدية وتنقلات',
    metricEn: 'Express Rail & City Transfers',
  },
  {
    id: 'stadiums',
    icon: Trophy,
    imageSrc: travioWorldStadiums,
    shortAr: 'تذاكر الملاعب',
    shortEn: 'World Stadiums',
    titleAr: 'تذاكر الملاعب العالمية وأقوى البطولات الرياضية',
    titleEn: 'World Stadiums & Major Sports Tickets',
    subtitleAr:
      'احجز مقاعدك المضمونة لأقوى مباريات كرة القدم الأوروبية والدولية والبطولات الكبرى مع خيارات الضيافة الرياضية VIP.',
    subtitleEn:
      'Secure verified seats and VIP hospitality boxes for global football matches, European leagues, and flagship tournaments.',
    metricAr: 'مباريات وبطولات عالمية',
    metricEn: 'Verified Stadium Seating',
  },
  {
    id: 'cinema',
    icon: Film,
    imageSrc: travioGlobalCinema,
    shortAr: 'تذاكر السينما',
    shortEn: 'Global Cinema',
    titleAr: 'تذاكر السينما العالمية وصالات IMAX و VIP',
    titleEn: 'Global Cinema & VIP IMAX Premieres',
    subtitleAr:
      'اختر فيلمك ومقعدك مسبقاً في أرقى دور العرض وصالات IMAX والسينما الفاخرة حول العالم دون انتظار عند شباك التذاكر.',
    subtitleEn:
      'Reserve luxury recliner seats in IMAX and VIP cinema theaters worldwide for latest premieres with zero box-office queue.',
    metricAr: 'دور العرض وصالات VIP',
    metricEn: 'IMAX & VIP Cinema Access',
  },
] as const;

const TRAVIO_LIVE_PHRASES = [
  {
    ar: 'TRAVIO رفيق سفرك الشامل — من باب بيتك وحتى عودتك بكل راحة وأمان...',
    en: 'TRAVIO is your complete travel companion—from departure gate to safe return...',
  },
  {
    ar: 'اكثر من 950 شركة طيران عالمية و3 مليون فندق ومنتجع بضغطة زر واحدة...',
    en: 'Over 950 global airlines and 3 million+ hotels unified in a single booking desk...',
  },
  {
    ar: 'باقات العمرة، الرحلات البحرية، القطارات السريعة، وتنقلات المدن بتأكيد فوري...',
    en: 'Umrah suites, luxury cruises, express trains, and intercity transfers confirmed instantly...',
  },
  {
    ar: 'استمتع بإنترنت TRAVIO SIM، صالات المطار VIP، تذاكر الملاعب والسينما العالمية...',
    en: 'Enjoy TRAVIO eSIM internet, VIP airport lounges, world stadiums & IMAX cinema passes...',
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
}: LandingPageProps) {
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [demoRestaurant, setDemoRestaurant] = useState<Restaurant | null>(null);
  const [demoCategories, setDemoCategories] = useState<MenuCategory[]>([]);
  const [demoItems, setDemoItems] = useState<MenuItem[]>([]);
  const [selectedDemoCat, setSelectedDemoCat] = useState<string>('all');
  const [demoQrUrl, setDemoQrUrl] = useState<string>('');
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [sceneIdx, setSceneIdx] = useState(0);
  const [openFaqIdx, setOpenFaqIdx] = useState<number>(0);

  // Interactive 4-Mode Platform Simulator & Monthly ROI Calculator
  const [simMode, setSimMode] = useState<SimulatorMode>('menu');
  const [roiTables, setRoiTables] = useState<number>(16);
  const [roiDailyOrders, setRoiDailyOrders] = useState<number>(45);
  const [travioSlideIdx, setTravioSlideIdx] = useState(0);
  const [travioPhraseIdx, setTravioPhraseIdx] = useState(0);
  const [travioVideoOpen, setTravioVideoOpen] = useState(false);
  const [travioVideoDownloading, setTravioVideoDownloading] = useState(false);

  const handleDownloadTravioVideo = async () => {
    if (travioVideoDownloading) return;
    setTravioVideoDownloading(true);
    try {
      const resp = await fetch('/api/travio-logo-video/download');
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const blob = await resp.blob();
      const objUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objUrl;
      link.download = 'TRAVIO-Logo-Animated-5s.mp4';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
    } catch {
      const fallback = document.createElement('a');
      fallback.href = '/api/travio-logo-video/download';
      fallback.download = 'TRAVIO-Logo-Animated-5s.mp4';
      document.body.appendChild(fallback);
      fallback.click();
      document.body.removeChild(fallback);
    } finally {
      setTravioVideoDownloading(false);
    }
  };

  const isAr = lang === 'ar';

  useEffect(() => {
    const phraseTimer = setInterval(() => {
      setPhraseIdx((prev) => (prev + 1) % LIVE_LUXURY_PHRASES.length);
    }, 3400);
    const sceneTimer = setInterval(() => {
      setSceneIdx((prev) => (prev + 1) % HERO_SCENES.length);
    }, 4800);
    const travioPhraseTimer = setInterval(() => {
      setTravioPhraseIdx((prev) => (prev + 1) % TRAVIO_LIVE_PHRASES.length);
    }, 3200);
    const travioTimer = setInterval(() => {
      setTravioSlideIdx((prev) => (prev + 1) % TRAVIO_SHOWCASE_SLIDES.length);
    }, 2800);
    return () => {
      clearInterval(phraseTimer);
      clearInterval(sceneTimer);
      clearInterval(travioPhraseTimer);
      clearInterval(travioTimer);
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

    const targetUrl = `${window.location.origin}/al-diwan-royal`;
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

  // ROI Calculations
  const estimatedReprintSavings = Math.round(roiTables * 14 + 60);
  const estimatedUpsellLift = Math.round(roiDailyOrders * 30 * 2.4);
  const totalMonthlyImpact = estimatedReprintSavings + estimatedUpsellLift;

  return (
    <div className="min-h-screen bg-[#090807] text-[#F5EFE6] overflow-x-hidden">
      {/* Strict 3-Zone Top Bar Contract separated by gap-8 */}
      <header className="border-b border-[#29231B] bg-[#090807]/95 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-5 py-3 flex items-center justify-between gap-3 sm:gap-8">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-[#D4AF6A] font-display-serif whitespace-nowrap shrink-0"
          >
            Menu Plus
          </a>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-[#A89D8D]">
            <a href="#about-platform" className="hover:text-[#F5EFE6] transition-colors whitespace-nowrap shrink-0">
              {isAr ? 'نبذة عنا' : 'About'}
            </a>
            <a href="#visual-gallery" className="hover:text-[#F5EFE6] transition-colors whitespace-nowrap shrink-0">
              {isAr ? 'معرض الصور' : 'Showcase'}
            </a>
            <a href="#simulator" className="hover:text-[#F5EFE6] transition-colors whitespace-nowrap shrink-0">
              {isAr ? 'محاكي المنصة' : 'Simulator'}
            </a>
            <a href="#pricing" className="hover:text-[#F5EFE6] transition-colors whitespace-nowrap shrink-0">
              {isAr ? 'الباقات' : 'Pricing'}
            </a>
            <a href="#faq" className="hover:text-[#F5EFE6] transition-colors whitespace-nowrap shrink-0">
              {isAr ? 'الأسئلة الشائعة' : 'FAQ'}
            </a>
          </nav>

          <div className="shrink-0">
            {user ? (
              <button
                type="button"
                onClick={onOpenDashboard}
                className="px-4 py-2 rounded-lg bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285] transition-colors whitespace-nowrap shrink-0"
              >
                {isAr ? 'لوحة المطعم' : 'Dashboard'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="px-4 py-2 rounded-lg bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285] transition-colors whitespace-nowrap shrink-0"
              >
                {isAr ? 'ابدأ الآن' : 'Get Started'}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Compact Desktop-Fit Luxury Hero Section */}
      <section id="top" className="max-w-7xl mx-auto px-5 pt-7 pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between space-y-5 py-1">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <span className="inline-flex items-center gap-1.5 text-xs tracking-wide text-[#D4AF6A] font-medium">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {isAr
                      ? 'دبي، الإمارات · منصة القوائم الرقمية الفاخرة'
                      : 'Dubai, UAE · Luxury Digital Dining Platform'}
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
                className="font-bold text-[#F5EFE6] leading-[1.18] [text-wrap:balance]"
                style={{ fontSize: 'clamp(1.85rem, 3vw, 2.85rem)' }}
              >
                {isAr
                  ? 'كل ما تشتهي... بلمسة رقمية ترفع هيبة مطعمك'
                  : 'Elevate Your Dining with Living Digital Menus'}
              </h1>

              {/* Live Kinetic Hospitality Phrase Box */}
              <div className="min-h-[2.75rem] px-3.5 py-2.5 rounded-xl bg-[#12100E] border border-[#29231B] flex items-center">
                <p
                  key={phraseIdx}
                  className="animate-phrase-reveal text-xs sm:text-sm font-semibold text-[#F5EFE6] leading-relaxed"
                >
                  <span>{isAr ? activePhrase.ar : activePhrase.en}</span>
                  <span
                    aria-hidden="true"
                    className="inline-block w-0.5 h-4 bg-[#D4AF6A] ms-1.5 align-middle animate-caret-blink"
                  />
                </p>
              </div>

              <p className="text-xs sm:text-sm text-[#A89D8D] leading-relaxed max-w-xl">
                {isAr
                  ? 'امنح ضيوفك تجربة طلب فاخرة بصور أطباق حيّة متحركة، وحجز طاولات بالساعة، وطلبات تطبع تلقائياً عبر عنوان IP الطابعة أو جسر الطباعة المحلي مع تتبع GPS حي للمندوب.'
                  : 'Deliver a signature guest journey with kinetic dish visuals, timed table reservations, LAN IP & bridge thermal printing, and live GPS courier tracking.'}
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => (user ? onOpenDashboard() : onOpenAuth('register'))}
                  className="px-5 py-2.5 rounded-lg bg-[#D4AF6A] text-[#090807] text-xs sm:text-sm font-bold hover:bg-[#E2C285] transition-colors whitespace-nowrap shadow-lg shadow-[#D4AF6A]/10"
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
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#D4AF6A] hover:underline whitespace-nowrap"
                >
                  <span>{isAr ? 'تصفح المنيو المباشر' : 'Explore Live Demo Menu'}</span>
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-[#29231B] flex flex-wrap items-center gap-3 text-[11px] sm:text-xs text-[#A89D8D]">
              <span>{isAr ? 'تجربة مجانية 7 أيام بكامل الصلاحيات' : '7-Day Full-Access Trial'}</span>
              <span aria-hidden="true">·</span>
              <span>{isAr ? 'طابعات IP حرارية + تتبع GPS' : 'IP Thermal POS + Live GPS'}</span>
              <span aria-hidden="true">·</span>
              <span>{isAr ? 'باقات تبدأ من $9.99 شهرياً' : 'Plans from $9.99/mo'}</span>
            </div>
          </div>

          {/* Animated Multi-Scene Fine Dining Cinema Card */}
          <div className="lg:col-span-6">
            <div className="h-full rounded-2xl overflow-hidden border border-[#D4AF6A]/35 bg-[#12100E] relative min-h-[290px] lg:min-h-[370px]">
              {HERO_SCENES.map((scene, idx) => (
                <img
                  key={scene.id}
                  src={scene.src}
                  alt={isAr ? scene.titleAr : scene.titleEn}
                  referrerPolicy="no-referrer"
                  className={`absolute inset-0 w-full h-full object-cover animate-hero-kenburns transition-opacity duration-1000 ${
                    idx === sceneIdx ? 'opacity-100' : 'opacity-0 pointer-events-none'
                  }`}
                />
              ))}
              <div className="absolute inset-0 bg-gradient-to-t from-[#090807] via-[#090807]/45 to-transparent" />

              <div className="absolute inset-x-0 bottom-0 p-5 space-y-3">
                <div key={`caption_${sceneIdx}`} className="animate-phrase-reveal space-y-1">
                  <div className="text-[11px] font-mono-tabular uppercase tracking-widest text-[#D4AF6A]">
                    {isAr ? activeScene.tagAr : activeScene.tagEn}
                  </div>
                  <p className="text-base sm:text-lg font-bold text-[#F5EFE6] leading-snug max-w-lg">
                    {isAr ? activeScene.titleAr : activeScene.titleEn}
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-0.5">
                  {HERO_SCENES.map((scene, idx) => (
                    <button
                      key={scene.id}
                      type="button"
                      onClick={() => setSceneIdx(idx)}
                      aria-label={isAr ? scene.titleAr : scene.titleEn}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        idx === sceneIdx
                          ? 'w-9 bg-[#D4AF6A]'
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
        <div className="mt-9 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <span className="text-xs font-semibold text-[#D4AF6A]">
              {isAr
                ? 'لقطات حيّة لما يظهر لضيوف مطعمك ولوحة التشغيل'
                : 'Living Visuals Across Guest Dining & Kitchen POS'}
            </span>
            <span className="text-xs text-[#A89D8D]">
              {isAr ? 'صور متحركة تنبض بالشهية' : 'Continuous Luxury Gallery'}
            </span>
          </div>

          <div
            dir="ltr"
            className="marquee-wrapper relative overflow-hidden rounded-2xl border border-[#29231B] bg-[#0E0C0A] py-4"
          >
            <div className="pointer-events-none absolute inset-y-0 left-0 w-14 bg-gradient-to-r from-[#090807] to-transparent z-10" />
            <div className="pointer-events-none absolute inset-y-0 right-0 w-14 bg-gradient-to-l from-[#090807] to-transparent z-10" />

            <div className="animate-marquee-track gap-4 px-2">
              {[...MOVING_SHOWCASE_GALLERY, ...MOVING_SHOWCASE_GALLERY].map((card, i) => (
                <div
                  key={`${card.id}_${i}`}
                  dir={isAr ? 'rtl' : 'ltr'}
                  className="w-56 sm:w-64 shrink-0 rounded-xl bg-[#12100E] border border-[#29231B] hover:border-[#D4AF6A]/60 transition-colors overflow-hidden"
                >
                  <div className="aspect-[16/10] overflow-hidden relative bg-[#191612]">
                    <img
                      src={card.src}
                      alt={isAr ? card.titleAr : card.titleEn}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover animate-dish-alive"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#090807]/85 via-transparent to-transparent" />
                    <span className="absolute bottom-2 left-3 font-mono-tabular text-[11px] font-bold text-[#D4AF6A]">
                      {card.stat}
                    </span>
                  </div>
                  <div className="p-3.5 space-y-1">
                    <h3 className="text-xs sm:text-sm font-bold text-[#F5EFE6] truncate">
                      {isAr ? card.titleAr : card.titleEn}
                    </h3>
                    <p className="text-[11px] text-[#A89D8D] truncate">
                      {isAr ? card.subtitleAr : card.subtitleEn}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 4-column capability summary strip */}
        <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 border border-[#29231B] rounded-xl bg-[#12100E] divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[#29231B]">
          <div className="p-4">
            <div className="text-xs font-mono-tabular text-[#D4AF6A]">01</div>
            <div className="mt-1 text-sm font-bold text-[#F5EFE6]">
              {isAr ? 'باركود QR فوري' : 'Instant Table QR'}
            </div>
            <div className="mt-0.5 text-xs text-[#A89D8D]">
              {isAr ? 'تحميل PNG وطباعة بطاقات الطاولات' : 'High-res PNG & table tent printing'}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs font-mono-tabular text-[#D4AF6A]">02</div>
            <div className="mt-1 text-sm font-bold text-[#F5EFE6]">
              {isAr ? 'صور حيّة وحجز بالساعة' : 'Kinetic Menu & Timed Tables'}
            </div>
            <div className="mt-0.5 text-xs text-[#A89D8D]">
              {isAr ? 'حركة تلقائية للأطباق الجديدة وحجز من-إلى' : 'Auto-animated dishes & from/to booking'}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs font-mono-tabular text-[#D4AF6A]">03</div>
            <div className="mt-1 text-sm font-bold text-[#F5EFE6]">
              {isAr ? 'خرائط وتتبّع GPS حي' : 'Interactive GPS Delivery Map'}
            </div>
            <div className="mt-0.5 text-xs text-[#A89D8D]">
              {isAr ? 'تحديد موقع العميل وتتبّع المندوب مباشرة' : 'Pin customer location & live courier ETA'}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs font-mono-tabular text-[#D4AF6A]">04</div>
            <div className="mt-1 text-sm font-bold text-[#F5EFE6]">
              {isAr ? 'طابعات IP وجسر الطباعة' : 'IP Thermal POS & Print Bridge'}
            </div>
            <div className="mt-0.5 text-xs text-[#A89D8D]">
              {isAr
                ? 'منفذ 9100 وتوجيه الأقسام مع سكربت Win/Mac'
                : 'Port 9100 routing with Win & Mac scripts'}
            </div>
          </div>
        </div>
      </section>

      {/* About Menu Plus Platform Section (نبذة عن المنصة) */}
      <section id="about-platform" className="max-w-7xl mx-auto px-5 py-12 border-t border-[#29231B]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-5">
            <div className="text-xs font-semibold text-[#D4AF6A]">
              {isAr ? 'نبذة عن منصة Menu Plus' : 'About the Menu Plus Platform'}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#F5EFE6] [text-wrap:balance]">
              {isAr
                ? 'منظومة تشغيل ضيافة سحابية وُلدت في دبي لترتقي بمطعمك'
                : 'A Cloud Hospitality OS Born in Dubai to Elevate Your Restaurant'}
            </h2>
            <p className="text-xs sm:text-sm text-[#A89D8D] leading-relaxed">
              {isAr
                ? 'تأسست Menu Plus لتنهي زمن القوائم الورقية الجامدة والطلبات المتناثرة في الرسائل. نمنح المطاعم، المقاهي، والفنادق منصة متكاملة تجمع بين الجمال البصري الفاخر للقائمة الرقمية وبين القوة التشغيلية الفعلية في المطبخ والصالة.'
                : 'Menu Plus replaces static PDFs and scattered messaging orders with a single luxury operating platform—pairing living digital menu aesthetics with kitchen thermal printing, floor table scheduling, and GPS delivery precision.'}
            </p>
            <p className="text-xs sm:text-sm text-[#A89D8D] leading-relaxed">
              {isAr
                ? 'كل طلب يرسله ضيفك يصل فوراً إلى لوحة تحكمك الموحدة وإلى طابعة الكاشير أو المطبخ المخصصة، بينما يدير مشرفوك وطاقم الويتر الصالة تحت حمايتك الكاملة وبمساعدة ذكية مدمجة بمجرد إنشاء مطعمك.'
                : 'Every guest order lands immediately inside your unified dashboard and assigned kitchen printer, while supervisors, waiters, and our built-in Smart Assistant work seamlessly under your owner controls.'}
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 font-mono-tabular">
              <div className="p-3.5 rounded-xl bg-[#12100E] border border-[#29231B]">
                <div className="text-lg font-bold text-[#D4AF6A]">7 Days</div>
                <div className="text-[11px] text-[#A89D8D] mt-0.5">{isAr ? 'تجربة مجانية' : 'Free Trial'}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#12100E] border border-[#29231B]">
                <div className="text-lg font-bold text-[#F5EFE6]">9100</div>
                <div className="text-[11px] text-[#A89D8D] mt-0.5">{isAr ? 'ربط طابعات IP' : 'Direct POS IP'}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#12100E] border border-[#29231B]">
                <div className="text-lg font-bold text-[#F5EFE6]">GPS</div>
                <div className="text-[11px] text-[#A89D8D] mt-0.5">{isAr ? 'تتبع مباشر' : 'Live Courier'}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#12100E] border border-[#29231B]">
                <div className="text-lg font-bold text-[#D4AF6A]">Dubai</div>
                <div className="text-[11px] text-[#A89D8D] mt-0.5">{isAr ? 'المقر الرئيسي' : 'Global HQ'}</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl overflow-hidden border border-[#D4AF6A]/40 bg-[#12100E]">
              <div className="aspect-[16/10] overflow-hidden">
                <img
                  src={showcaseTabletControl}
                  alt={isAr ? 'إدارة الطلبات من التابلت' : 'Live Tablet Control'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover animate-dish-alive"
                />
              </div>
              <div className="p-4 space-y-1">
                <div className="text-xs font-bold text-[#D4AF6A]">
                  {isAr ? 'تشغيل مركزي من الصالة' : 'Floor & Kitchen Command'}
                </div>
                <p className="text-xs text-[#A89D8D] leading-relaxed">
                  {isAr
                    ? 'اقبل الطلبات، تابع أوقات التحضير، وحرّر الطاولات بلمسة واحدة.'
                    : 'Approve orders, track prep timers, and manage tables effortlessly.'}
                </p>
              </div>
            </div>

            <div className="rounded-2xl overflow-hidden border border-[#29231B] bg-[#12100E]">
              <div className="aspect-[16/10] overflow-hidden">
                <img
                  src={showcaseRoyalFeast}
                  alt={isAr ? 'مائدة أطباق فاخرة' : 'Luxury Culinary Feast'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover animate-dish-alive"
                />
              </div>
              <div className="p-4 space-y-1">
                <div className="text-xs font-bold text-[#D4AF6A]">
                  {isAr ? 'صور تحفّز الطلب الفوري' : 'Irresistible Menu Visuals'}
                </div>
                <p className="text-xs text-[#A89D8D] leading-relaxed">
                  {isAr
                    ? 'تصوير حي للأطباق والمشروبات يرفع متوسط الفاتورة من الزيارة الأولى.'
                    : 'Motion-enabled dish cards designed to raise average ticket value.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Luxury Multi-Photo Visual Attraction Gallery (صور جذابة على الصفحة الرئيسية) */}
      <section id="visual-gallery" className="max-w-7xl mx-auto px-5 py-12 border-t border-[#29231B]">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div className="max-w-2xl">
            <div className="text-xs font-semibold text-[#D4AF6A]">
              {isAr ? 'تجربة بصرية متكاملة تجذب ضيوفك' : 'Built to Captivate Every Dining Guest'}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#F5EFE6] mt-1 [text-wrap:balance]">
              {isAr
                ? 'من المطبخ حتى طاولة الضيف — كل تفصيلة تعبر عن فخامتك'
                : 'Every Detail Crafted for Restaurant Prestige & Conversion'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => (user ? onOpenDashboard() : onOpenAuth('register'))}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285] transition-colors"
          >
            <span>{isAr ? 'أنشئ منيو مطعمك الآن' : 'Launch Your Menu Now'}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {VISUAL_ATTRACTION_MOSAIC.map((card) => (
            <div
              key={card.tagEn}
              className="group rounded-2xl overflow-hidden bg-[#12100E] border border-[#29231B] hover:border-[#D4AF6A]/60 transition-colors"
            >
              <div className="aspect-[16/10] overflow-hidden relative bg-[#191612]">
                <img
                  src={card.src}
                  alt={isAr ? card.titleAr : card.titleEn}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#090807]/90 via-[#090807]/20 to-transparent" />
                <span className="absolute top-3 right-3 px-2.5 py-1 rounded-md bg-[#090807]/85 border border-[#D4AF6A]/45 text-[10px] font-bold text-[#D4AF6A]">
                  {isAr ? card.tagAr : card.tagEn}
                </span>
              </div>
              <div className="p-4">
                <h3 className="text-sm font-bold text-[#F5EFE6] leading-snug">
                  {isAr ? card.titleAr : card.titleEn}
                </h3>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive 4-Mode Platform Simulator */}
      <section id="simulator" className="max-w-7xl mx-auto px-5 py-12 border-t border-[#29231B]">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-7">
          <div className="max-w-2xl">
            <div className="text-xs font-semibold text-[#D4AF6A]">
              {isAr ? 'تجربة تشغيل حقيقية أمام عينيك' : 'Interactive Platform Simulator'}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#F5EFE6] mt-1 [text-wrap:balance]">
              {isAr ? 'جرّب قدرات المنصة التفاعلية من الداخل' : 'Inspect Every Core Workflow Live'}
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                {
                  id: 'menu' as SimulatorMode,
                  labelAr: 'منيو حيّ تفاعلي',
                  labelEn: 'Kinetic Menu',
                  Icon: UtensilsCrossed,
                },
                {
                  id: 'printer' as SimulatorMode,
                  labelAr: 'طابعة الكاشير POS',
                  labelEn: 'Thermal POS',
                  Icon: Printer,
                },
                {
                  id: 'tables' as SimulatorMode,
                  labelAr: 'حجز الطاولات بالساعة',
                  labelEn: 'Timed Tables',
                  Icon: CalendarClock,
                },
                {
                  id: 'delivery' as SimulatorMode,
                  labelAr: 'توصيل GPS مباشر',
                  labelEn: 'Live GPS Delivery',
                  Icon: Navigation,
                },
              ] as const
            ).map(({ id, labelAr, labelEn, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setSimMode(id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors ${
                  simMode === id
                    ? 'bg-[#D4AF6A] text-[#090807]'
                    : 'bg-[#12100E] border border-[#29231B] text-[#A89D8D] hover:text-[#F5EFE6]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{isAr ? labelAr : labelEn}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-[#12100E] border border-[#29231B] overflow-hidden p-5 sm:p-7">
          {simMode === 'menu' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5 space-y-4">
                <div className="text-xs font-mono-tabular text-[#D4AF6A]">01 · KINETIC DISH ENGINE</div>
                <h3 className="text-xl font-bold text-[#F5EFE6]">
                  {isAr
                    ? 'كل طبق وصورة تضيفها تتحرك تلقائياً لتلفت انتباه الضيف'
                    : 'Every New Dish & Photo Animates Automatically'}
                </h3>
                <p className="text-xs sm:text-sm text-[#A89D8D] leading-relaxed">
                  {isAr
                    ? 'بمجرد رفع صور الصنف من لوحة المطعم، تتحرك اللقطات بنعومة سينمائية مع عرض السعرات الحرارية والخصم، وتصعد الأطباق الجديدة لشريط العرض الأعلى لزيادة معدل الطلب.'
                    : 'Upload one or multiple photos per dish and Menu Plus brings them to life with gentle cinematic motion, calorie details, and a top kinetic spotlight.'}
                </p>
                <div className="grid grid-cols-2 gap-3 pt-2 text-xs">
                  <div className="p-3 rounded-xl bg-[#090807] border border-[#29231B]">
                    <div className="text-[#A89D8D]">{isAr ? 'دعم الصور المتعددة' : 'Multi-Photo'}</div>
                    <div className="font-bold text-[#F5EFE6] mt-0.5">
                      {isAr ? 'تقليب تلقائي سلس' : 'Auto Crossfade'}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#090807] border border-[#29231B]">
                    <div className="text-[#A89D8D]">{isAr ? 'توجيه الطلب' : 'Dispatch'}</div>
                    <div className="font-bold text-[#D4AF6A] mt-0.5">
                      {isAr ? 'فوراً للوحة المطعم' : 'Direct to Dashboard'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl bg-[#090807] border border-[#D4AF6A]/40 overflow-hidden">
                  <div className="aspect-[16/10] overflow-hidden relative">
                    <img
                      src={dishWagyuSteak}
                      alt={isAr ? 'واغيو ستيك مشوي' : 'Chargrilled Wagyu'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover animate-dish-alive"
                    />
                    <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded bg-[#D4AF6A] text-[#090807] text-[10px] font-bold">
                      NEW
                    </span>
                  </div>
                  <div className="p-3.5 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-[#F5EFE6]">
                        {isAr ? 'واغيو ريب آي مشوي' : 'Wagyu Ribeye'}
                      </span>
                      <span className="font-mono-tabular text-sm font-bold text-[#D4AF6A]">$42.00</span>
                    </div>
                    <p className="text-[11px] text-[#A89D8D]">
                      {isAr ? '640 سعرة · تقليب 3 صور تلقائي' : '640 kcal · 3 photos rotating'}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-[#090807] border border-[#29231B] overflow-hidden">
                  <div className="aspect-[16/10] overflow-hidden relative">
                    <img
                      src={dishSaffronLamb}
                      alt={isAr ? 'موزات لحم بالزعفران' : 'Saffron Lamb Shank'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover animate-dish-alive"
                    />
                    <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold font-mono-tabular">
                      -15%
                    </span>
                  </div>
                  <div className="p-3.5 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-[#F5EFE6]">
                        {isAr ? 'موزات لحم بالزعفران' : 'Saffron Lamb Shank'}
                      </span>
                      <span className="font-mono-tabular text-sm font-bold text-[#D4AF6A]">$34.00</span>
                    </div>
                    <p className="text-[11px] text-[#A89D8D]">
                      {isAr ? 'توقيع الشيف · جاهز للطلب الفوري' : 'Chef Signature · Instant Order'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {simMode === 'printer' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5 space-y-4">
                <div className="text-xs font-mono-tabular text-[#D4AF6A]">02 · REAL THERMAL POS HUB</div>
                <h3 className="text-xl font-bold text-[#F5EFE6]">
                  {isAr
                    ? 'ربط فعلي بطابعات IP (منفذ 9100) + جسر الطباعة المحلي'
                    : 'Direct LAN IP (9100) & Local Print Bridge Scripts'}
                </h3>
                <p className="text-xs sm:text-sm text-[#A89D8D] leading-relaxed">
                  {isAr
                    ? 'سجّل عنوان IP الخاص بطابعة المطبخ أو الكاشير أو البار واختبر الاتصال لحظياً. وللشبكات المحلية نوفر لك ملفاً جاهزاً للتحميل يعمل على Windows (.bat) و Mac/Linux (.sh) للطباعة الصامتة المباشرة بأوامر ESC/POS.'
                    : 'Configure printer LAN IP & port 9100 per department, run live TCP connectivity tests, and download our one-click Windows (.bat) or macOS/Linux (.sh) Print Bridge.'}
                </p>
                <div className="space-y-2 text-xs font-mono-tabular">
                  <div className="p-3 rounded-xl bg-[#090807] border border-[#29231B] flex items-center justify-between">
                    <span className="text-[#A89D8D]">{isAr ? 'طابعة المطبخ الرئيسي' : 'Main Kitchen POS'}</span>
                    <span className="text-[#D4AF6A]">192.168.1.100:9100</span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#090807] border border-[#29231B] flex items-center justify-between">
                    <span className="text-[#A89D8D]">{isAr ? 'جسر الطباعة المحلي' : 'Local Print Bridge'}</span>
                    <span className="text-emerald-400">127.0.0.1:9191 · Win / Mac</span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 items-stretch">
                <div className="rounded-xl overflow-hidden border border-[#29231B] bg-[#090807] min-h-[220px]">
                  <img
                    src={showcasePosPrinter}
                    alt={isAr ? 'طابعة كاشير حرارية' : 'Thermal POS Printer'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div
                  dir="ltr"
                  className="rounded-xl bg-[#F8F5EE] text-[#14110E] p-4 font-mono text-[11px] leading-relaxed border border-[#D4AF6A]/40 shadow-inner flex flex-col justify-between"
                >
                  <div>
                    <div className="text-center font-bold text-xs tracking-wide border-b border-dashed border-stone-400 pb-2 mb-2">
                      AL DIWAN ROYAL · 80MM POS
                    </div>
                    <div className="flex justify-between">
                      <span>ORDER: #MP-4821</span>
                      <span>TABLE: VIP-04</span>
                    </div>
                    <div className="border-t border-dashed border-stone-400 my-2 pt-2 space-y-1">
                      <div className="flex justify-between">
                        <span>1x Wagyu Ribeye</span>
                        <span>$42.00</span>
                      </div>
                      <div className="flex justify-between">
                        <span>2x Saffron Kunafa</span>
                        <span>$29.00</span>
                      </div>
                    </div>
                  </div>
                  <div className="border-t border-dashed border-stone-400 pt-2 mt-2 flex justify-between font-bold text-xs">
                    <span>TOTAL (ESC/POS)</span>
                    <span>$71.00</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {simMode === 'tables' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5 space-y-4">
                <div className="text-xs font-mono-tabular text-[#D4AF6A]">03 · TIMED RESERVATION WINDOWS</div>
                <h3 className="text-xl font-bold text-[#F5EFE6]">
                  {isAr
                    ? 'حجز بالصور من الساعة ... إلى الساعة ... وإتاحة تلقائية'
                    : 'Photo Table Grids with Explicit Start & End Hours'}
                </h3>
                <p className="text-xs sm:text-sm text-[#A89D8D] leading-relaxed">
                  {isAr
                    ? 'يختار الضيف طاولته بالصورة ويحدد وقت الحضور ووقت المغادرة (مثلاً من 20:00 إلى 21:30). يتابع النظام العد التنازلي لتحرير الطاولة تلقائياً، أو يمكنك بضغطة زر تسجيل مغادرة مبكرة لتصبح الطاولة متاحة فوراً.'
                    : 'Guests select tables visually and specify exact start-to-end hours. The table auto-releases on schedule or can be freed immediately in one tap if guests leave early.'}
                </p>
                <div className="p-3.5 rounded-xl bg-[#090807] border border-[#D4AF6A]/40 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#A89D8D]">{isAr ? 'فترة الحجز المحددة' : 'Booked Window'}</span>
                    <span className="font-mono-tabular font-bold text-[#D4AF6A]">20:00 ← 21:30 (90m)</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#A89D8D]">{isAr ? 'مغادرة مبكرة' : 'Early Departure'}</span>
                    <span className="text-emerald-400 font-semibold">
                      {isAr ? 'تحرير يدوي بنقرة واحدة ✓' : 'One-Tap Early Release ✓'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl bg-[#090807] border border-amber-500/40 overflow-hidden">
                  <div className="aspect-[16/10] overflow-hidden relative">
                    <img
                      src={tableVipRoyal}
                      alt={isAr ? 'طاولة كبار الشخصيات' : 'VIP Royal Table'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded bg-amber-500 text-[#090807] text-[10px] font-bold">
                      {isAr ? 'محجوزة حالياً' : 'Reserved'}
                    </span>
                  </div>
                  <div className="p-3.5 space-y-1.5 text-xs">
                    <div className="font-bold text-[#F5EFE6]">
                      {isAr ? 'جناح الديوان الملكي · طاولة 01' : 'Royal Suite · Table 01'}
                    </div>
                    <div className="font-mono-tabular text-[#D4AF6A]">
                      {isAr ? 'من 20:00 إلى 21:30 · متبقي 42د' : '20:00 → 21:30 · 42m left'}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl bg-[#090807] border border-emerald-500/40 overflow-hidden">
                  <div className="aspect-[16/10] overflow-hidden relative">
                    <img
                      src={showcaseQrTable}
                      alt={isAr ? 'طاولة تراس متاحة' : 'Available Terrace Table'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded bg-emerald-600 text-white text-[10px] font-bold">
                      {isAr ? 'متاحة الآن' : 'Available'}
                    </span>
                  </div>
                  <div className="p-3.5 space-y-1.5 text-xs">
                    <div className="font-bold text-[#F5EFE6]">
                      {isAr ? 'تراس النافورة · طاولة 06' : 'Terrace View · Table 06'}
                    </div>
                    <div className="text-emerald-400 font-semibold">
                      {isAr ? 'جاهزة للحجز الفوري أو مسح QR' : 'Ready for Instant Booking'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {simMode === 'delivery' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5 space-y-4">
                <div className="text-xs font-mono-tabular text-[#D4AF6A]">04 · LIVE INTERACTIVE GPS TRACKING</div>
                <h3 className="text-xl font-bold text-[#F5EFE6]">
                  {isAr
                    ? 'تحديد عنوان العميل بنقرة وخريطة تتبّع حيّة للمندوب'
                    : 'Interactive Map Pinning & Real-Time Driver Tracker'}
                </h3>
                <p className="text-xs sm:text-sm text-[#A89D8D] leading-relaxed">
                  {isAr
                    ? 'يحدد العميل موقعه عبر زر «تحديد موقعي الحالي» أو النقر المباشر على الخريطة التفاعلية، وبعد قبول الطلب تظهر له شاشة تتبّع مسار المندوب والوقت المتبقي للوصول.'
                    : 'Customers pin their exact drop-off via GPS or interactive click-on-map and track the courier beacon and live countdown ETA to their door.'}
                </p>
                <div className="grid grid-cols-2 gap-3 text-xs font-mono-tabular">
                  <div className="p-3 rounded-xl bg-[#090807] border border-[#29231B]">
                    <div className="text-[#A89D8D]">{isAr ? 'الوقت المتبقي' : 'Live ETA'}</div>
                    <div className="text-base font-bold text-[#D4AF6A] mt-0.5">14 MIN</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#090807] border border-[#29231B]">
                    <div className="text-[#A89D8D]">{isAr ? 'تحديد الموقع' : 'Geo Detect'}</div>
                    <div className="text-base font-bold text-emerald-400 mt-0.5">GPS + IP</div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7">
                <div className="rounded-xl overflow-hidden border border-[#D4AF6A]/40 bg-[#090807] relative aspect-[16/9]">
                  <img
                    src={showcaseLiveDelivery}
                    alt={isAr ? 'شاشة تتبع توصيل الطلبات' : 'Live Delivery Tracking Screen'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#090807] via-transparent to-transparent" />
                  <div className="absolute bottom-3 inset-x-3 p-3 rounded-xl bg-[#090807]/90 border border-[#29231B] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#F5EFE6]">
                      {isAr ? 'الكابتن في الطريق إليك الآن' : 'Courier En Route Now'}
                    </span>
                    <span className="font-mono-tabular text-[#D4AF6A]">25.1972° N · 55.2744° E</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Interactive Monthly ROI & Savings Calculator */}
      <section className="max-w-7xl mx-auto px-5 py-12 border-t border-[#29231B]">
        <div className="rounded-2xl bg-[#12100E] border border-[#D4AF6A]/35 p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#D4AF6A]">
              <Calculator className="w-4 h-4" />
              <span>{isAr ? 'حاسبة العائد الشهري للمطاعم' : 'Restaurant Monthly ROI Calculator'}</span>
            </div>
            <h2 className="text-2xl font-bold text-[#F5EFE6] [text-wrap:balance]">
              {isAr
                ? 'احسب كم يوفّر ويضاعف Menu Plus لمطعمك شهرياً'
                : 'Estimate Your Monthly Savings & Upsell Revenue'}
            </h2>

            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="text-[#A89D8D]">{isAr ? 'عدد طاولات المطعم' : 'Restaurant Tables'}</span>
                  <span className="font-mono-tabular font-bold text-[#D4AF6A]">{roiTables}</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={60}
                  value={roiTables}
                  onChange={(e) => setRoiTables(Number(e.target.value))}
                  className="w-full accent-[#D4AF6A] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="text-[#A89D8D]">
                    {isAr ? 'متوسط الطلبات اليومية (طاولة + توصيل)' : 'Average Daily Orders'}
                  </span>
                  <span className="font-mono-tabular font-bold text-[#D4AF6A]">{roiDailyOrders}</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={250}
                  step={5}
                  value={roiDailyOrders}
                  onChange={(e) => setRoiDailyOrders(Number(e.target.value))}
                  className="w-full accent-[#D4AF6A] cursor-pointer"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-4 font-mono-tabular">
            <div className="p-4 rounded-xl bg-[#090807] border border-[#29231B]">
              <div className="text-[11px] text-[#A89D8D]">{isAr ? 'توفير الطباعة الورقية' : 'Print Savings'}</div>
              <div className="text-2xl font-bold text-[#F5EFE6] mt-2">${estimatedReprintSavings}</div>
              <div className="text-[11px] text-[#A89D8D] mt-1">{isAr ? 'شهرياً' : 'per month'}</div>
            </div>

            <div className="p-4 rounded-xl bg-[#090807] border border-[#29231B]">
              <div className="text-[11px] text-[#A89D8D]">
                {isAr ? 'زيادة مبيعات الصور الحية' : 'Visual Upsell Lift'}
              </div>
              <div className="text-2xl font-bold text-emerald-400 mt-2">+${estimatedUpsellLift}</div>
              <div className="text-[11px] text-[#A89D8D] mt-1">{isAr ? 'تقدير شهري' : 'est. monthly'}</div>
            </div>

            <div className="p-4 rounded-xl bg-[#090807] border border-[#D4AF6A]/60">
              <div className="text-[11px] text-[#D4AF6A] font-semibold">
                {isAr ? 'إجمالي الأثر الشهري' : 'Total Monthly Value'}
              </div>
              <div className="text-2xl font-bold text-[#D4AF6A] mt-2">${totalMonthlyImpact}</div>
              <div className="text-[11px] text-[#A89D8D] mt-1">
                {isAr ? 'مقابل اشتراك يبدأ من $9.99' : 'vs $9.99/mo starter'}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Trusted Global Restaurants & Countries (Zero QR codes / Zero links) */}
      <section className="max-w-7xl mx-auto px-5 py-12 border-t border-[#29231B]">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4AF6A]">
              <Globe2 className="w-4 h-4" />
              <span>{isAr ? 'حضور عالمي في أرقى الوجهات' : 'Global Hospitality Presence'}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#F5EFE6] mt-1 [text-wrap:balance]">
              {isAr
                ? 'مطاعم وعلامات ضيافة عالمية تثق في Menu Plus'
                : 'Distinguished Restaurants & Venues Worldwide'}
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-[#A89D8D]">
              {isAr
                ? 'من قلب دبي إلى الرياض والدوحة وباريس ولندن وإسطنبول — نخدم أرقى تجارب الطعام العصرية.'
                : 'From our headquarters in Dubai across Riyadh, Doha, Paris, London, and Istanbul.'}
            </p>
          </div>
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#12100E] border border-[#D4AF6A]/40 text-xs font-bold text-[#D4AF6A]">
            <MapPin className="w-3.5 h-3.5" />
            <span>{isAr ? 'المقر الرئيسي: دبي، الإمارات العربية المتحدة' : 'HQ: Dubai, United Arab Emirates'}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {TRUSTED_HOSPITALITY_PARTNERS.map((partner) => (
            <div
              key={partner.nameEn}
              className="p-5 rounded-xl bg-[#12100E] border border-[#29231B] flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-[#F5EFE6]">
                    {isAr ? partner.nameAr : partner.nameEn}
                  </h3>
                  <p className="text-xs text-[#A89D8D] mt-1">
                    {isAr ? partner.cuisineAr : partner.cuisineEn}
                  </p>
                </div>
                <Building2 className="w-4 h-4 text-[#D4AF6A] shrink-0 mt-1" />
              </div>
              <div className="pt-3 border-t border-[#29231B] text-xs font-semibold text-[#D4AF6A]">
                {isAr ? partner.cityAr : partner.cityEn}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Menu Building Golden Tips Section */}
      <section id="tips" className="max-w-7xl mx-auto px-5 py-12 border-t border-[#29231B]">
        <div className="max-w-2xl mb-8">
          <div className="text-xs font-semibold text-[#D4AF6A]">
            {isAr ? 'دليل النجاح السريع لأصحاب المطاعم' : 'Hospitality Playbook'}
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#F5EFE6] mt-1 [text-wrap:balance]">
            {isAr
              ? 'نصائح ذهبية لإنشاء منيو إلكتروني يضاعف مبيعاتك'
              : 'Four Proven Tips to Craft a High-Converting Digital Menu'}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {MENU_SUCCESS_TIPS.map((tip) => (
            <div
              key={tip.num}
              className="p-6 rounded-xl bg-[#12100E] border border-[#29231B] space-y-2.5"
            >
              <div className="text-xs font-mono-tabular font-bold text-[#D4AF6A]">
                {tip.num}.
              </div>
              <h3 className="text-base sm:text-lg font-bold text-[#F5EFE6]">
                {isAr ? tip.titleAr : tip.titleEn}
              </h3>
              <p className="text-xs sm:text-sm text-[#A89D8D] leading-relaxed">
                {isAr ? tip.descAr : tip.descEn}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive Live Menu Preview */}
      <section id="live-preview" className="max-w-7xl mx-auto px-5 py-12 border-t border-[#29231B]">
        <div className="flex flex-wrap items-end justify-between gap-6 mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#F5EFE6]">
              {isAr ? 'معاينة حية لمنيو مطعم مسجل' : 'Live Interactive Menu Showcase'}
            </h2>
            <p className="mt-1.5 text-sm text-[#A89D8D]">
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

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          <div className="lg:col-span-8 space-y-4">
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                    <div className="p-4 space-y-1.5">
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
                      <h3 className="text-sm sm:text-base font-bold text-[#F5EFE6]">
                        {isAr ? item.name : item.nameEn}
                      </h3>
                      <p className="text-xs text-[#A89D8D] leading-relaxed line-clamp-2">{item.description}</p>
                    </div>
                  </div>

                  <div className="px-4 py-3 border-t border-[#29231B] flex items-center justify-between font-mono-tabular">
                    <div className="flex items-baseline gap-2">
                      <span className="text-sm sm:text-base font-bold text-[#D4AF6A]">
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
          <div className="lg:col-span-4 p-6 rounded-2xl bg-[#12100E] border border-[#D4AF6A]/40 text-center space-y-4">
            <div className="flex items-center justify-center gap-2 text-xs text-[#D4AF6A] font-semibold">
              <QrCode className="w-4 h-4" />
              <span>{isAr ? 'امسح الباركود للتجربة الحية' : 'Scan for Live Mobile Menu'}</span>
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#F5EFE6]">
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
                  className="w-40 h-40 block rounded-lg"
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
      <section id="pricing" className="max-w-7xl mx-auto px-5 py-12 border-t border-[#29231B]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div className="max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#F5EFE6]">
              {isAr ? 'باقات اشتراك مرنة تناسب حجم مطعمك' : 'Transparent Monthly & Annual Plans'}
            </h2>
            <p className="mt-1.5 text-sm text-[#A89D8D]">
              {isAr
                ? 'ابدأ بتجربة مجانية 7 أيام (حتى 15 صنفاً و 5 أقسام تبقى محفوظة دائماً)، أو اختر الباقة الأساسية (30 صنفاً / 7 أقسام)، أو الاحترافية (75 صنفاً / 9 أقسام)، أو باقة الأعمال السنوية لأقسام وأصناف وطاولات بلا حدود مع إزالة عبارة Menu Plus وربط أنظمة POS.'
                : 'Start with a 7-day free trial (15 dishes & 5 categories preserved forever), choose Starter (30/7), Pro (75/9), or Enterprise Annual for unlimited categories, dishes & tables plus white-label & Universal POS.'}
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

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {SUBSCRIPTION_PLANS.map((plan) => {
            const price = billingCycle === 'annual' ? plan.annualPrice : plan.monthlyPrice;
            return (
              <div
                key={plan.id}
                className={`p-6 rounded-2xl bg-[#12100E] border flex flex-col justify-between ${
                  plan.featured ? 'border-[#D4AF6A]' : 'border-[#29231B]'
                }`}
              >
                <div className="space-y-4">
                  <div>
                    <div className="text-xs text-[#D4AF6A]">
                      {isAr ? plan.audienceAr : plan.audienceEn}
                    </div>
                    <h3 className="text-xl font-bold text-[#F5EFE6] mt-1">
                      {isAr ? plan.nameAr : plan.nameEn}
                    </h3>
                  </div>

                  <div className="flex items-baseline gap-2 font-mono-tabular">
                    <span className="text-3xl sm:text-4xl font-bold text-[#F5EFE6]">${price.toFixed(2)}</span>
                    <span className="text-xs text-[#A89D8D]">
                      / {billingCycle === 'annual' ? (isAr ? 'سنة' : 'year') : isAr ? 'شهر' : 'month'}
                    </span>
                  </div>

                  <ul className="space-y-2.5 pt-4 border-t border-[#29231B] text-xs sm:text-sm text-[#E6DCCB]">
                    {(isAr ? plan.featuresAr : plan.featuresEn).map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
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
                  className={`mt-6 w-full py-2.5 px-4 rounded-lg text-xs sm:text-sm font-bold transition-colors ${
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

      {/* Frequently Asked Questions Accordion */}
      <section id="faq" className="max-w-7xl mx-auto px-5 py-12 border-t border-[#29231B]">
        <div className="max-w-2xl mb-7">
          <div className="text-xs font-semibold text-[#D4AF6A]">
            {isAr ? 'إجابات وافية' : 'Frequently Asked Questions'}
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#F5EFE6] mt-1">
            {isAr ? 'الأسئلة الشائعة حول منصة Menu Plus' : 'Questions & Answers'}
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-2.5">
            {PLATFORM_FAQS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={item.qEn}
                  className="rounded-xl bg-[#12100E] border border-[#29231B] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-start hover:bg-[#16130F] transition-colors"
                  >
                    <span className="text-xs sm:text-sm font-bold text-[#F5EFE6]">
                      {isAr ? item.qAr : item.qEn}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#D4AF6A] shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-xs sm:text-sm text-[#A89D8D] leading-relaxed border-t border-[#29231B]/60 pt-3">
                      {isAr ? item.aAr : item.aEn}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-4 p-6 rounded-2xl bg-[#12100E] border border-[#29231B] space-y-4">
            <div className="text-xs font-bold text-[#D4AF6A]">
              {isAr ? 'المقر الرئيسي والدعم' : 'Headquarters & Support'}
            </div>
            <h3 className="text-base font-bold text-[#F5EFE6]">
              {isAr ? 'دبي، الإمارات العربية المتحدة' : 'Dubai, United Arab Emirates'}
            </h3>
            <p className="text-xs text-[#A89D8D] leading-relaxed">
              {isAr
                ? 'المقر الرئيسي في دبي، الإمارات العربية المتحدة. يواكب فريقنا أحدث تقنيات الضيافة الرقمية مع المساعد الذكي المدمج داخل لوحة تحكمك.'
                : 'Headquartered in Dubai, United Arab Emirates. Create your restaurant account to unlock your built-in Smart Assistant directly inside your dashboard.'}
            </p>
            <div className="space-y-2 pt-2">
              {config.whatsappChannelUrl?.trim() && (
                <a
                  href={config.whatsappChannelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#090807] border border-[#29231B] hover:border-[#D4AF6A] transition-colors text-xs"
                >
                  <span className="flex items-center gap-2 font-semibold text-[#F5EFE6]">
                    <MessageCircle className="w-4 h-4 text-emerald-400" />
                    <span>{isAr ? 'قناة التحديثات الرسمية' : 'Official Updates Channel'}</span>
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#A89D8D]" />
                </a>
              )}
              {config.instagramUrl?.trim() && (
                <a
                  href={config.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#090807] border border-[#29231B] hover:border-[#D4AF6A] transition-colors text-xs"
                >
                  <span className="flex items-center gap-2 font-semibold text-[#F5EFE6]">
                    <Instagram className="w-4 h-4 text-[#D4AF6A]" />
                    <span>{isAr ? 'إنستغرام Menu Plus' : 'Official Instagram'}</span>
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#A89D8D]" />
                </a>
              )}
              {config.facebookUrl?.trim() && (
                <a
                  href={config.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#090807] border border-[#29231B] hover:border-[#D4AF6A] transition-colors text-xs"
                >
                  <span className="flex items-center gap-2 font-semibold text-[#F5EFE6]">
                    <Globe2 className="w-4 h-4 text-sky-400" />
                    <span>{isAr ? 'صفحة فيسبوك الرسمية' : 'Official Facebook'}</span>
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#A89D8D]" />
                </a>
              )}
              {config.tiktokUrl?.trim() && (
                <a
                  href={config.tiktokUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#090807] border border-[#29231B] hover:border-[#D4AF6A] transition-colors text-xs"
                >
                  <span className="flex items-center gap-2 font-semibold text-[#F5EFE6]">
                    <Globe2 className="w-4 h-4 text-rose-400" />
                    <span>{isAr ? 'حساب تيك توك الرسمي' : 'Official TikTok'}</span>
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#A89D8D]" />
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Transparent Legal & Policies Summary Cards */}
      {onOpenLegal && (
        <section className="max-w-7xl mx-auto px-5 pb-10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                onOpenLegal('terms');
              }}
              className="block text-start p-5 rounded-xl bg-[#12100E] border border-[#29231B] hover:border-[#D4AF6A]/60 transition-colors space-y-2"
            >
              <div className="flex items-center justify-between text-[#D4AF6A]">
                <FileCheck2 className="w-4 h-4" />
                <ArrowUpRight className="w-4 h-4 opacity-70" />
              </div>
              <div className="text-sm font-bold text-[#F5EFE6]">
                {isAr ? 'الشروط والأحكام المحدثة' : 'Updated Terms & Conditions'}
              </div>
              <p className="text-xs text-[#A89D8D] leading-relaxed">
                {isAr
                  ? 'حوكمة الطلبات المباشرة، الطاولات المؤقتة، صلاحية المالك، وكود إلغاء الطلبات.'
                  : 'Direct dashboard order flow, timed tables, owner controls & cancellation PIN.'}
              </p>
            </a>

            <a
              href="/privacy"
              onClick={(e) => {
                e.preventDefault();
                onOpenLegal('privacy');
              }}
              className="block text-start p-5 rounded-xl bg-[#12100E] border border-[#29231B] hover:border-[#D4AF6A]/60 transition-colors space-y-2"
            >
              <div className="flex items-center justify-between text-[#D4AF6A]">
                <Lock className="w-4 h-4" />
                <ArrowUpRight className="w-4 h-4 opacity-70" />
              </div>
              <div className="text-sm font-bold text-[#F5EFE6]">
                {isAr ? 'سياسة الخصوصية وحماية البيانات' : 'Privacy & Data Protection'}
              </div>
              <p className="text-xs text-[#A89D8D] leading-relaxed">
                {isAr
                  ? 'عزل بيانات كل مطعم، تشفير كلمات المرور، واستخدام خرائط التوصيل للتنفيذ فقط.'
                  : 'Strict workspace isolation, scrypt encryption, and delivery-only map coordinates.'}
              </p>
            </a>

            <button
              type="button"
              onClick={() => onOpenLegal('payment')}
              className="text-start p-5 rounded-xl bg-[#12100E] border border-[#29231B] hover:border-[#D4AF6A]/60 transition-colors space-y-2"
            >
              <div className="flex items-center justify-between text-[#D4AF6A]">
                <CreditCard className="w-4 h-4" />
                <ArrowUpRight className="w-4 h-4 opacity-70" />
              </div>
              <div className="text-sm font-bold text-[#F5EFE6]">
                {isAr ? 'سياسة الدفع والاشتراكات' : 'Payment & Billing Policy'}
              </div>
              <p className="text-xs text-[#A89D8D] leading-relaxed">
                {isAr
                  ? 'دفع آمن عبر PayPal أو البطاقة البنكية دون حفظ بيانات البطاقة ومطابقة خادم فورية.'
                  : 'Verified PayPal & card checkout without storing card/CVV numbers.'}
              </p>
            </button>
          </div>
        </section>
      )}

      {/* TRAVIO Travel Partner Advertisement Showcase (Right before footer, before login/register) */}
      <section
        id="travio-partner"
        className="max-w-7xl mx-auto px-5 pb-12 pt-2"
        aria-label={isAr ? 'إعلان منصة ترافيو للسفر والسياحة' : 'TRAVIO Travel Advertisement'}
      >
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#06091A] via-[#0B122A] to-[#080B16] border border-sky-400/35 p-6 sm:p-9 shadow-2xl">
          {/* Explicit Animated Top Advertisement Header Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sky-400/20 pb-3.5 mb-6">
            <div className="flex items-center gap-3 text-xs font-extrabold tracking-wide">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-[#050814] font-extrabold shadow-md animate-pulse">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isAr ? 'إعلان' : 'AD · ADVERTISEMENT'}</span>
              </span>
              <span className="text-slate-200 font-semibold">
                {isAr ? 'منصة TRAVIO للسفر والسياحة والترفيه العالمي' : 'TRAVIO Global Travel, Mobility & Entertainment Platform'}
              </span>
            </div>
            <a
              href="https://www.traviobooking.online"
              target="_blank"
              rel="noopener noreferrer"
              dir="ltr"
              className="inline-flex items-center gap-1.5 text-xs font-mono-tabular font-semibold text-sky-300 hover:text-white transition-colors"
            >
              <span>www.traviobooking.online</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
            {/* Left / Right Column: Brand Story + Live Rotating Travel Copy + 12 Service Switcher */}
            <div className="lg:col-span-6 flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-4">
                  {/* Stationary Square Frame (#060B1E) — Only inner emblem & letters animate */}
                  <a
                    href="https://www.traviobooking.online"
                    target="_blank"
                    rel="noopener noreferrer"
                    dir="ltr"
                    title="TRAVIO — Flights, Hotels & More"
                    className="shrink-0 w-28 h-28 sm:w-32 sm:h-32 rounded-2xl border border-sky-400/50 bg-[#060B1E] p-2 hover:border-sky-300 transition-colors flex items-center justify-center shadow-lg"
                  >
                    <svg
                      viewBox="0 0 200 185"
                      className="w-full h-full"
                      role="img"
                      aria-label="TRAVIO — Flights, Hotels & More"
                    >
                      <defs>
                        <linearGradient id="travioTGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#00CEFF" />
                          <stop offset="55%" stopColor="#1D70F5" />
                          <stop offset="100%" stopColor="#4F46E5" />
                        </linearGradient>
                        <linearGradient id="travioSwooshGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                          <stop offset="0%" stopColor="#6D28D9" />
                          <stop offset="50%" stopColor="#2563EB" />
                          <stop offset="100%" stopColor="#00CEFF" />
                        </linearGradient>
                      </defs>

                      {/* 1) Top T Logo Stroke Draw -> Gradient Fill */}
                      <path
                        pathLength={100}
                        d="M 55 24 L 135 24 C 139 24 140 28 137 33 L 128 45 C 125 48 121 49 116 49 L 98 49 L 87 88 C 86 92 82 94 77 94 L 64 94 C 60 94 58 91 59 87 L 71 49 L 52 49 C 47 49 45 45 47 40 L 50 29 C 51 25 53 24 55 24 Z"
                        fill="url(#travioTGrad)"
                        className="anim-travio-t-fill"
                      />
                      <path
                        pathLength={100}
                        d="M 55 24 L 135 24 C 139 24 140 28 137 33 L 128 45 C 125 48 121 49 116 49 L 98 49 L 87 88 C 86 92 82 94 77 94 L 64 94 C 60 94 58 91 59 87 L 71 49 L 52 49 C 47 49 45 45 47 40 L 50 29 C 51 25 53 24 55 24 Z"
                        fill="none"
                        stroke="#38BDF8"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="anim-travio-t-stroke"
                      />

                      {/* 2) Sweeping Swoosh Curve Drawing Until Reaching Airplane Tip */}
                      <path
                        pathLength={100}
                        d="M 42 78 C 30 116 68 126 112 96 C 134 81 149 62 162 41"
                        fill="none"
                        stroke="url(#travioSwooshGrad)"
                        strokeWidth="8.5"
                        strokeLinecap="round"
                        className="anim-travio-swoosh"
                      />

                      {/* 3) Airplane Landing Right at Tip of Drawn Curve */}
                      <g className="anim-travio-plane">
                        <g transform="translate(168, 34) rotate(-42)">
                          <path
                            d="M -11 0 L -3 -2.2 L 4 -12.5 L 7.5 -12.5 L 3.8 -2.2 L 10.5 -2 L 13.5 -6 L 16 -6 L 14.2 0 L 16 6 L 13.5 6 L 10.5 2 L 3.8 2.2 L 7.5 12.5 L 4 12.5 L -3 2.2 Z"
                            fill="#00CEFF"
                          />
                        </g>
                      </g>

                      {/* 4) T R A V I O Typing Live Letter-By-Letter */}
                      <g
                        fill="#FFFFFF"
                        fontFamily="system-ui, -apple-system, sans-serif"
                        fontWeight="800"
                        fontSize="26"
                        textAnchor="middle"
                      >
                        <text x="27" y="144" className="anim-travio-l1">T</text>
                        <text x="55" y="144" className="anim-travio-l2">R</text>
                        <g className="anim-travio-l3">
                          <text x="84" y="144">A</text>
                          <polygon points="84,135 79.5,143.5 88.5,143.5" fill="#6D4AFF" />
                        </g>
                        <text x="114" y="144" className="anim-travio-l4">V</text>
                        <text x="139" y="144" className="anim-travio-l5">I</text>
                        <text x="166" y="144" className="anim-travio-l6">O</text>
                      </g>

                      {/* 5) Subtitle Appearing After TRAVIO Completes */}
                      <g className="anim-travio-sub" textAnchor="middle">
                        <text
                          x="45"
                          y="167"
                          fill="#E2E8F0"
                          fontFamily="system-ui, sans-serif"
                          fontWeight="600"
                          fontSize="8.2"
                          letterSpacing="1.6"
                        >
                          FLIGHTS
                        </text>
                        <circle cx="77" cy="164" r="2.1" fill="#00B4FF" />
                        <text
                          x="105"
                          y="167"
                          fill="#E2E8F0"
                          fontFamily="system-ui, sans-serif"
                          fontWeight="600"
                          fontSize="8.2"
                          letterSpacing="1.6"
                        >
                          HOTELS
                        </text>
                        <circle cx="134" cy="164" r="2.1" fill="#7C4DFF" />
                        <text
                          x="157"
                          y="167"
                          fill="#E2E8F0"
                          fontFamily="system-ui, sans-serif"
                          fontWeight="600"
                          fontSize="8.2"
                          letterSpacing="1.6"
                        >
                          MORE
                        </text>
                      </g>
                    </svg>
                  </a>

                  <div className="space-y-2.5 flex-1 min-w-[200px]">
                    <h2 className="text-2xl sm:text-3xl font-extrabold text-white [text-wrap:balance]">
                      {isAr ? 'منصة TRAVIO العالمية للسفر المتكامل' : 'TRAVIO — Global All-in-One Travel Hub'}
                    </h2>
                    {/* Live Animated Moving Phrase About TRAVIO */}
                    <div className="min-h-[28px] flex items-center">
                      <p
                        key={travioPhraseIdx}
                        className="text-xs sm:text-sm font-semibold text-amber-300 animate-phrase-reveal leading-snug"
                      >
                        {isAr ? TRAVIO_LIVE_PHRASES[travioPhraseIdx].ar : TRAVIO_LIVE_PHRASES[travioPhraseIdx].en}
                      </p>
                    </div>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                  {isAr
                    ? 'سافر بثقة وذكاء مع منصة TRAVIO التي تجمع لك تحت سقف واحد أكثر من 950 شركة طيران عالمية، وأكثر من 3 مليون فندق ومنتجع، إلى جانب باقات العمرة، الرحلات البحرية الفاخرة، القطارات والتنقلات بين المدن، إنترنت السفر TRAVIO SIM، تتبع الرحلات المباشر، صالات مطار VIP، وتذاكر الملاعب والسينما العالمية — بتأكيد فوري على مدار الساعة.'
                    : 'Travel smarter with TRAVIO—uniting 950+ global airlines and 3M+ hotels & resorts alongside Umrah packages, luxury cruises, express trains & intercity transfers, TRAVIO eSIM internet, real-time flight tracking, VIP airport lounges, and world stadium & IMAX cinema tickets.'}
                </p>

                {/* 12 Service Switcher Buttons — Click any service to preview its high-res photo & details */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {TRAVIO_SHOWCASE_SLIDES.map((sl, idx) => {
                    const Icon = sl.icon;
                    const active = travioSlideIdx === idx;
                    return (
                      <button
                        key={sl.id}
                        type="button"
                        onClick={() => setTravioSlideIdx(idx)}
                        className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-start transition-all duration-300 ${
                          active
                            ? 'bg-sky-500/25 border-sky-400 ring-1 ring-sky-400/60 text-white shadow-md scale-[1.02]'
                            : 'bg-[#090E20]/85 border-slate-700/60 text-slate-300 hover:border-sky-400/50 hover:text-white'
                        }`}
                      >
                        <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-sky-300' : 'text-sky-400/80'}`} />
                        <span className="text-xs font-bold truncate">
                          {isAr ? sl.shortAr : sl.shortEn}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="https://www.traviobooking.online"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-sky-400 to-indigo-500 hover:from-sky-300 hover:to-indigo-400 text-[#050814] text-xs sm:text-sm font-extrabold shadow-lg transition-all whitespace-nowrap shrink-0"
                >
                  <span>{isAr ? 'احجز عبر TRAVIO الآن' : 'Explore & Book on TRAVIO'}</span>
                  <ExternalLink className="w-4 h-4" />
                </a>

                <button
                  type="button"
                  disabled={travioVideoDownloading}
                  onClick={handleDownloadTravioVideo}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#0C1734] hover:bg-[#13224A] border border-sky-400/50 text-sky-200 text-xs sm:text-sm font-extrabold transition-all whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  {travioVideoDownloading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-sky-300" />
                  ) : (
                    <Download className="w-4 h-4 text-sky-300" />
                  )}
                  <span>
                    {travioVideoDownloading
                      ? isAr
                        ? 'جاري التنزيل...'
                        : 'Downloading...'
                      : isAr
                      ? 'تنزيل فيديو TRAVIO (5 ثواني MP4)'
                      : 'Download TRAVIO 5s Video (MP4)'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setTravioVideoOpen((p) => !p)}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#090E20] hover:bg-[#101A38] border border-slate-600/70 text-slate-200 text-xs font-bold transition-all whitespace-nowrap shrink-0"
                >
                  <PlayCircle className="w-4 h-4 text-sky-300" />
                  <span>
                    {travioVideoOpen
                      ? isAr
                        ? 'إخفاء الفيديو'
                        : 'Hide Video'
                      : isAr
                      ? 'مشاهدة الفيديو (5 ثواني)'
                      : 'Watch 5s Video'}
                  </span>
                </button>

                <a
                  href="/travio-video"
                  className="text-xs font-semibold text-sky-300 hover:text-white underline whitespace-nowrap shrink-0"
                >
                  {isAr ? 'صفحة الفيديو المباشرة' : 'Direct Video Page'}
                </a>
              </div>

              {travioVideoOpen && (
                <div className="p-3 rounded-2xl bg-[#050814] border border-sky-400/40 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-sky-300">
                      {isAr ? 'فيديو شعار TRAVIO الرسمي — 5 ثواني (MP4)' : 'TRAVIO Official 5s Logo Video (MP4)'}
                    </span>
                    <button
                      type="button"
                      onClick={handleDownloadTravioVideo}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500 text-[#050814] font-extrabold text-[11px]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{isAr ? 'حفظ على جهازك' : 'Save MP4'}</span>
                    </button>
                  </div>
                  <video
                    src="/api/travio-logo-video"
                    controls
                    autoPlay
                    loop
                    playsInline
                    preload="auto"
                    className="w-full max-h-64 rounded-xl bg-black border border-slate-800"
                  />
                </div>
              )}
            </div>

            {/* Full-Bleed Animated Photography Showcase Stage */}
            <div className="lg:col-span-6 flex flex-col">
              <div className="relative min-h-[340px] sm:min-h-[410px] lg:h-full rounded-2xl overflow-hidden border border-sky-400/35 bg-gradient-to-br from-[#071127] via-[#0B1733] to-[#050814] shadow-xl">
                {TRAVIO_SHOWCASE_SLIDES.map((sl, idx) => {
                  const Icon = sl.icon;
                  const active = travioSlideIdx === idx;
                  return (
                    <div
                      key={sl.id}
                      className={`absolute inset-0 transition-all duration-700 ${
                        active
                          ? 'opacity-100 pointer-events-auto z-10'
                          : 'opacity-0 pointer-events-none z-0'
                      }`}
                    >
                      {/* High-Resolution Real Photograph Backdrop with smooth slow motion */}
                      <img
                        src={sl.imageSrc}
                        alt={isAr ? sl.titleAr : sl.titleEn}
                        referrerPolicy="no-referrer"
                        className={`w-full h-full object-cover transition-transform duration-[4500ms] ease-out ${
                          sl.id === 'tracking' ? 'object-right' : 'object-center'
                        } ${active ? 'scale-105' : 'scale-100'}`}
                      />

                      {/* Measured dark scrim guaranteeing 4.5:1+ contrast across every photo luminance */}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#040714] via-[#040714]/55 to-[#040714]/30" />

                      {/* Top Index & Live Service Metric Row */}
                      <div className="absolute top-4 inset-x-4 flex items-center justify-between gap-3">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#050814]/80 border border-sky-400/35 backdrop-blur-sm text-[11px] font-bold text-sky-300">
                          <Icon className="w-3.5 h-3.5" />
                          <span>{isAr ? sl.metricAr : sl.metricEn}</span>
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-[#050814]/80 border border-white/10 backdrop-blur-sm font-mono-tabular text-xs font-bold text-slate-200">
                          {String(idx + 1).padStart(2, '0')} / {String(TRAVIO_SHOWCASE_SLIDES.length).padStart(2, '0')}
                        </span>
                      </div>

                      {/* Focused Live Details Card specifically for eSIM & Live Tracking */}
                      {sl.id === 'sim' && (
                        <div
                          dir="ltr"
                          className="absolute top-16 right-4 px-3.5 py-2.5 rounded-xl bg-[#050814]/85 border border-sky-400/45 backdrop-blur-md text-xs text-white shadow-lg"
                        >
                          <div className="font-bold text-sky-300">TRAVIO eSIM · 5G</div>
                          <div className="text-[11px] text-slate-200 font-mono-tabular mt-0.5">
                            Unlimited Roaming · 190+ Countries
                          </div>
                        </div>
                      )}
                      {sl.id === 'tracking' && (
                        <div
                          dir="ltr"
                          className="absolute top-16 right-4 px-3.5 py-2.5 rounded-xl bg-[#050814]/85 border border-emerald-400/45 backdrop-blur-md text-xs text-white shadow-lg"
                        >
                          <div className="font-bold text-emerald-300 font-mono-tabular">
                            DXB → LHR · GATE B14
                          </div>
                          <div className="text-[11px] text-slate-200 font-mono-tabular mt-0.5">
                            LIVE STATUS: ON SCHEDULE · 38,000 FT
                          </div>
                        </div>
                      )}

                      {/* Bottom Service Title, Persuasive Copy & Navigation Controls */}
                      <div className="absolute bottom-0 inset-x-0 p-5 sm:p-6 space-y-3">
                        <h3 className="text-lg sm:text-2xl font-extrabold text-white leading-snug [text-wrap:balance]">
                          {isAr ? sl.titleAr : sl.titleEn}
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-200 leading-relaxed max-w-xl">
                          {isAr ? sl.subtitleAr : sl.subtitleEn}
                        </p>

                        <div className="flex items-center justify-between gap-4 pt-1">
                          {/* Step dots */}
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {TRAVIO_SHOWCASE_SLIDES.map((dot, dIdx) => (
                              <button
                                key={dot.id}
                                type="button"
                                aria-label={dot.shortEn}
                                onClick={() => setTravioSlideIdx(dIdx)}
                                className={`h-2 rounded-full transition-all ${
                                  travioSlideIdx === dIdx ? 'w-6 bg-sky-400' : 'w-2 bg-slate-500/70 hover:bg-slate-400'
                                }`}
                              />
                            ))}
                          </div>

                          {/* Explicit Previous / Next Controls to step service by service */}
                          <div className="flex items-center gap-2 shrink-0" dir="ltr">
                            <button
                              type="button"
                              aria-label={isAr ? 'الخدمة السابقة' : 'Previous Service'}
                              onClick={() =>
                                setTravioSlideIdx(
                                  (prev) => (prev - 1 + TRAVIO_SHOWCASE_SLIDES.length) % TRAVIO_SHOWCASE_SLIDES.length
                                )
                              }
                              className="w-8 h-8 rounded-lg bg-[#050814]/85 border border-white/20 hover:border-sky-400 text-white flex items-center justify-center transition-colors"
                            >
                              <ChevronLeft className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={isAr ? 'الخدمة التالية' : 'Next Service'}
                              onClick={() =>
                                setTravioSlideIdx((prev) => (prev + 1) % TRAVIO_SHOWCASE_SLIDES.length)
                              }
                              className="w-8 h-8 rounded-lg bg-[#050814]/85 border border-white/20 hover:border-sky-400 text-white flex items-center justify-center transition-colors"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer with Explicit Privacy Policy & Terms Links */}
      <footer className="border-t border-[#29231B] bg-[#090807]">
        <div className="max-w-7xl mx-auto px-5 py-7 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-[#A89D8D]">
          <div className="flex flex-wrap items-center justify-center gap-2.5 text-center md:text-start">
            <span className="font-display-serif text-base font-bold text-[#D4AF6A]">Menu Plus</span>
            <span aria-hidden="true">·</span>
            <span>
              {isAr
                ? `جميع الحقوق محفوظة © ${new Date().getFullYear()}`
                : `All Rights Reserved © ${new Date().getFullYear()}`}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {isAr
                ? 'المقر الرئيسي: دبي، الإمارات العربية المتحدة'
                : 'HQ: Dubai, United Arab Emirates'}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4">
            {onOpenLegal && (
              <>
                <a
                  href="/privacy"
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenLegal('privacy');
                  }}
                  className="hover:text-[#D4AF6A] transition-colors font-medium"
                >
                  {isAr ? 'سياسة الخصوصية' : 'Privacy Policy'}
                </a>
                <a
                  href="/terms"
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenLegal('terms');
                  }}
                  className="hover:text-[#D4AF6A] transition-colors font-medium"
                >
                  {isAr ? 'الشروط والأحكام' : 'Terms & Conditions'}
                </a>
                <button
                  type="button"
                  onClick={() => onOpenLegal('payment')}
                  className="hover:text-[#D4AF6A] transition-colors font-medium"
                >
                  {isAr ? 'سياسة الدفع' : 'Payment Policy'}
                </button>
              </>
            )}
            {config.whatsappChannelUrl?.trim() && (
              <a
                href={config.whatsappChannelUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#D4AF6A] transition-colors"
              >
                {isAr ? 'قناة التحديثات' : 'Updates'}
              </a>
            )}
            {config.instagramUrl?.trim() && (
              <a
                href={config.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#D4AF6A] transition-colors"
              >
                {isAr ? 'إنستغرام' : 'Instagram'}
              </a>
            )}
            {config.facebookUrl?.trim() && (
              <a
                href={config.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#D4AF6A] transition-colors"
              >
                {isAr ? 'فيسبوك' : 'Facebook'}
              </a>
            )}
            {config.tiktokUrl?.trim() && (
              <a
                href={config.tiktokUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#D4AF6A] transition-colors"
              >
                {isAr ? 'تيك توك' : 'TikTok'}
              </a>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
