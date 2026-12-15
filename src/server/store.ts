import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  AccentTheme,
  BillingCycle,
  BusinessActivityType,
  CloudPrintJob,
  CustomerOrder,
  CustomerReview,
  FoodFaqItem,
  MenuCategory,
  MenuItem,
  OrderAcceptanceMode,
  OrderNumberMode,
  PaymentRecord,
  PlanId,
  PosConfig,
  PosSyncLog,
  PrinterConfig,
  PromoCode,
  Restaurant,
  RestaurantNotification,
  RestaurantSupervisor,
  RestaurantTable,
  RestaurantWaiter,
  RestaurantDriver,
  TableReservation,
  TableType,
} from '../types.ts';

export function createDefaultPrinterConfig(): PrinterConfig {
  return {
    id: 'prt_primary',
    registered: false,
    printerName: '',
    connectionType: 'bridge',
    paperWidth: '80mm',
    autoPrintNewOrders: true,
    autoCut: true,
    copies: 1,
    isPrimary: true,
    categoryIds: [],
    orderTypes: ['delivery', 'pickup', 'dine_in'],
    printTrigger: 'on_create',
    headerNote: '',
    footerNote: '',
    ipAddress: '',
    port: 9100,
    useLocalBridge: true,
    bridgeUrl: 'http://127.0.0.1:9191',
    serialBaudRate: 9600,
    showRestaurantLogo: true,
    ticketMode: 'customer',
  };
}

export function createDefaultPosConfig(restaurantId = ''): PosConfig {
  const seed = restaurantId ? restaurantId.replace(/[^a-zA-Z0-9]/g, '').slice(-6) : 'mp';
  return {
    posEnabled: false,
    mode: 'webhook_api',
    webhookUrl: '',
    apiKey: `mp_pk_${seed}_${crypto.randomBytes(10).toString('hex')}`,
    secretKey: `mp_sk_${crypto.randomBytes(20).toString('hex')}`,
    syncToggles: {
      syncMenu: true,
      syncNewOrders: true,
      syncOrderStatusAndCancel: true,
      syncInvoicesAndPayments: true,
    },
    updatedAt: new Date().toISOString(),
  };
}

export interface StoredUser {
  id: string;
  email: string;
  name: string;
  phone?: string;
  businessType?: BusinessActivityType;
  firebaseUid?: string;
  linkedFirebaseUids?: string[];
  authProviders?: Array<'email' | 'google'>;
  passwordHash: string;
  salt: string;
  provider: 'email' | 'google';
  role: 'restaurant_owner' | 'platform_admin';
  createdAt: string;
}

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId: string;
}

export interface PlatformSettings {
  whatsappChannelUrl: string;
  supportWhatsAppNumber?: string;
  instagramUrl: string;
  facebookUrl?: string;
  tiktokUrl?: string;
  paypalClientId: string;
  paypalMode: 'sandbox' | 'live';
  paypalDetached?: boolean;
  mapsDetached?: boolean;
  orderCancellationCode?: string;
  sessionSecret?: string;
  googleClientId: string;
  firebaseConfig: FirebaseWebConfig | null;
  adminPasscodeHash: string;
  adminSalt: string;
  promoCodes?: PromoCode[];
  updatedAt: string;
}

export interface DatabaseSchema {
  users: StoredUser[];
  restaurants: Restaurant[];
  categories: MenuCategory[];
  menuItems: MenuItem[];
  payments: PaymentRecord[];
  tables: RestaurantTable[];
  orders: CustomerOrder[];
  reservations: TableReservation[];
  notifications: RestaurantNotification[];
  supervisors: RestaurantSupervisor[];
  waiters: RestaurantWaiter[];
  drivers: RestaurantDriver[];
  printJobs: CloudPrintJob[];
  posLogs: PosSyncLog[];
  reviews: CustomerReview[];
  foodFaqs: FoodFaqItem[];
  platformSettings: PlatformSettings;
}

const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'));
const DB_FILE = path.join(DATA_DIR, 'menuplus.json');

export function getDataDir(): string {
  return DATA_DIR;
}

export function isPlatformDefaultImageUrl(url?: string | null): boolean {
  if (!url) return true;
  const clean = url.trim();
  if (!clean) return true;
  return (
    clean.startsWith('/src/assets/images/dish_') ||
    clean.startsWith('/src/assets/images/table_') ||
    clean === '/assets/aistudio/1795612252867_04bc7e00.jpg' ||
    clean === '/src/assets/images/hero_royal_dining_1795740416255.jpg'
  );
}

export function getCustomImagesForItem(item?: Partial<MenuItem> | null): string[] {
  if (!item) return [];
  const all = [
    ...(Array.isArray(item.imageUrls) ? item.imageUrls : []),
    ...(item.imageUrl ? [item.imageUrl] : []),
  ]
    .map((u) => (typeof u === 'string' ? u.trim() : ''))
    .filter((u) => u.length > 0 && !isPlatformDefaultImageUrl(u));
  return Array.from(new Set(all));
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function getDefaultTableImage(tableType: TableType): string {
  switch (tableType) {
    case 'vip':
      return '/src/assets/images/table_vip_royal_1795740924586.jpg';
    case 'outdoor':
      return '/src/assets/images/table_outdoor_terrace_1795740924377.jpg';
    case 'family':
      return '/src/assets/images/table_family_dining_1795740924036.jpg';
    case 'indoor':
    default:
      return '/src/assets/images/table_indoor_lounge_1795740923553.jpg';
  }
}

export function createStarterTablesForRestaurant(restaurantId: string): RestaurantTable[] {
  const now = new Date().toISOString();
  return [
    {
      id: `tbl_${crypto.randomUUID().slice(0, 8)}`,
      restaurantId,
      tableNumber: '01',
      chairs: 2,
      tableType: 'indoor',
      status: 'available',
      notes: 'قرب النافذة بإطلالة هادئة',
      imageUrl: getDefaultTableImage('indoor'),
      createdAt: now,
    },
    {
      id: `tbl_${crypto.randomUUID().slice(0, 8)}`,
      restaurantId,
      tableNumber: '02',
      chairs: 4,
      tableType: 'family',
      status: 'available',
      notes: 'صالة العائلات الهادئة',
      imageUrl: getDefaultTableImage('family'),
      createdAt: now,
    },
    {
      id: `tbl_${crypto.randomUUID().slice(0, 8)}`,
      restaurantId,
      tableNumber: '03',
      chairs: 6,
      tableType: 'outdoor',
      status: 'available',
      notes: 'الجلسة الخارجية المفتوحة',
      imageUrl: getDefaultTableImage('outdoor'),
      createdAt: now,
    },
    {
      id: `tbl_${crypto.randomUUID().slice(0, 8)}`,
      restaurantId,
      tableNumber: 'VIP-1',
      chairs: 8,
      tableType: 'vip',
      status: 'available',
      notes: 'غرفة كبار الشخصيات الخاصة',
      imageUrl: getDefaultTableImage('vip'),
      createdAt: now,
    },
  ];
}

function buildInitialSeed(): DatabaseSchema {
  const now = new Date().toISOString();
  const expires = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
  const showcaseRestaurantId = 'rest_diwan_royal';

  const categories: MenuCategory[] = [
    {
      id: 'cat_mains',
      restaurantId: showcaseRestaurantId,
      name: 'الأطباق الرئيسية الفاخرة',
      nameEn: 'Signature Mains',
      sortOrder: 1,
      createdAt: now,
    },
    {
      id: 'cat_pasta',
      restaurantId: showcaseRestaurantId,
      name: 'الباستا والريزوتو',
      nameEn: 'Artisanal Pasta',
      sortOrder: 2,
      createdAt: now,
    },
    {
      id: 'cat_desserts',
      restaurantId: showcaseRestaurantId,
      name: 'الحلويات الشرقية والضيافة',
      nameEn: 'Royal Desserts',
      sortOrder: 3,
      createdAt: now,
    },
  ];

  const menuItems: MenuItem[] = [
    {
      id: 'item_wagyu',
      restaurantId: showcaseRestaurantId,
      categoryId: 'cat_mains',
      name: 'ستيك واغيو ريب آي بالزبدة والأعشاب',
      nameEn: 'Herb-Butter Wagyu Ribeye',
      description:
        'شريحة واغيو مشوية على الفحم مع زبدة إكليل الجبل، ثوم مشوي، وملح البحر الفاخر.',
      descriptionEn:
        'Charcoal-grilled Wagyu ribeye finished with rosemary butter, roasted garlic, and flaky sea salt.',
      price: 48,
      discountPercent: 15,
      discountedPrice: 40.8,
      imageUrl: '/src/assets/images/dish_wagyu_steak_1795615468930.jpg',
      available: true,
      featured: true,
      spicy: false,
      vegetarian: false,
      isNew: true,
      createdAt: now,
    },
    {
      id: 'item_lamb',
      restaurantId: showcaseRestaurantId,
      categoryId: 'cat_mains',
      name: 'موزة ضأن بالزعفران والصنوبر المحمص',
      nameEn: 'Saffron Braised Lamb Shank',
      description:
        'موزة غنم مطهوة ببطء لمدة 6 ساعات مع أرز الزعفران الإيراني، الصنوبر المحمص، وحبوب الرمان.',
      descriptionEn:
        'Slow-braised 6-hour lamb shank served over saffron rice, toasted pine nuts, and fresh pomegranate.',
      price: 36,
      discountPercent: 10,
      discountedPrice: 32.4,
      imageUrl: '/src/assets/images/dish_saffron_lamb_1795615468550.jpg',
      available: true,
      featured: true,
      spicy: false,
      vegetarian: false,
      isNew: false,
      createdAt: now,
    },
    {
      id: 'item_truffle',
      restaurantId: showcaseRestaurantId,
      categoryId: 'cat_pasta',
      name: 'تالياتيلي الكمأة السوداء والبارميزان',
      nameEn: 'Black Truffle Tagliatelle',
      description:
        'باستا إيطالية طازجة محضرة يدوياً بصلصة الكريمة المعتقة وشرائح الكمأة السوداء الفاخرة.',
      descriptionEn:
        'Handcrafted fresh Italian tagliatelle tossed in aged parmesan cream sauce and shaved black truffle.',
      price: 29,
      discountPercent: 0,
      discountedPrice: 29,
      imageUrl: '/src/assets/images/dish_truffle_pasta_1795615469452.jpg',
      available: true,
      featured: false,
      spicy: false,
      vegetarian: true,
      isNew: true,
      createdAt: now,
    },
    {
      id: 'item_kunafa',
      restaurantId: showcaseRestaurantId,
      categoryId: 'cat_desserts',
      name: 'كنافة ملكية بالفستق الحلبي والورد',
      nameEn: 'Royal Pistachio Kunafa',
      description:
        'كنافة ذهبية مقرمشة محشوة بالقشطة الطازجة ومزينة بالفستق الحلبي المجروش وبتلات الورد.',
      descriptionEn:
        'Crispy golden kunafa layered with fresh clotted cream, crushed Aleppo pistachios, and rose petals.',
      price: 16,
      discountPercent: 20,
      discountedPrice: 12.8,
      imageUrl: '/src/assets/images/dish_pistachio_kunafa_1795615469624.jpg',
      available: true,
      featured: true,
      spicy: false,
      vegetarian: true,
      isNew: false,
      createdAt: now,
    },
  ];

  const showcaseRestaurant: Restaurant = {
    id: showcaseRestaurantId,
    ownerId: 'system_showcase',
    slug: 'al-diwan-royal',
    name: 'مطعم الديوان الملكي',
    nameEn: 'Al Diwan Royal Dining',
    tagline: 'كل ما تشتهي... بلمسة فاخرة في قلب المدينة',
    phone: '+966500000000',
    email: 'reservations@aldiwan-royal.example',
    whatsappNumber: '+966500000000',
    currency: '$',
    accentTheme: 'gold',
    menuBgColor: '#090807',
    menuTextColor: '',
    menuPriceColor: '',
    menuDescColor: '',
    logoUrl: '/assets/aistudio/1795612252867_04bc7e00.jpg',
    coverImageUrl: '/src/assets/images/hero_royal_dining_1795740416255.jpg',
    socialLinks: {
      instagram: 'https://instagram.com',
      x: 'https://x.com',
      snapchat: 'https://snapchat.com',
      telegram: 'https://t.me',
      facebook: 'https://facebook.com',
    },
    workingHours: 'يومياً من 12:00 ظهراً حتى 1:00 بعد منتصف الليل',
    aboutText: 'وجهتك المثالية لتذوق أرقى الأطباق الشرقية والعالمية المحضرة يومياً بأجود المكونات.',
    address: 'الرياض — حي العليا، طريق التحلية',
    locationLat: 24.7136,
    locationLng: 46.6753,
    googleMapsUrl: 'https://www.google.com/maps?q=24.7136,46.6753',
    defaultDriverName: 'فهد الدوسري',
    defaultDriverPhone: '+966550123456',
    allowDelivery: true,
    deliveryFee: 0,
    freeDelivery: true,
    allowPickup: true,
    allowDineIn: true,
    allowCustomerReviews: true,
    allowFoodQuestions: true,
    orderAcceptanceMode: 'manual',
    printerConfig: createDefaultPrinterConfig(),
    printers: [],
    orderNumberMode: 'random',
    nextOrderSeq: 1,
    planId: 'pro',
    billingCycle: 'annual',
    subscriptionStatus: 'active',
    subscriptionExpiresAt: expires,
    viewsCount: 1420,
    createdAt: now,
  };

  const showcaseReviews: CustomerReview[] = [
    {
      id: `rev_${crypto.randomUUID().slice(0, 8)}`,
      restaurantId: showcaseRestaurantId,
      customerName: 'عبدالله المنصور',
      rating: 5,
      comment: 'موزة الضأن بالزعفران ممتازة والتقديم راقٍ جداً، والطلب وصل ساخناً.',
      ownerReply: 'سعيدون بتجربتك معنا أستاذ عبدالله، أهلاً بك دائماً.',
      repliedAt: now,
      visible: true,
      createdAt: now,
    },
    {
      id: `rev_${crypto.randomUUID().slice(0, 8)}`,
      restaurantId: showcaseRestaurantId,
      customerName: 'سارة العتيبي',
      rating: 5,
      comment: 'الكنافة بالفستق طازجة جداً وسرعة التوصيل ممتازة.',
      visible: true,
      createdAt: now,
    },
  ];

  const showcaseFoodFaqs: FoodFaqItem[] = [
    {
      id: `faq_${crypto.randomUUID().slice(0, 8)}`,
      restaurantId: showcaseRestaurantId,
      question: 'هل جميع اللحوم والدجاج حلال وطازجة يومياً؟',
      answer: 'نعم، جميع اللحوم والدجاج لدينا حلال 100% ومذبوحة وفق الشريعة الإسلامية وتُحضّر طازجة يومياً.',
      source: 'owner',
      answered: true,
      visible: true,
      createdAt: now,
      answeredAt: now,
    },
    {
      id: `faq_${crypto.randomUUID().slice(0, 8)}`,
      restaurantId: showcaseRestaurantId,
      question: 'هل تتوفر خيارات قليلة البهارات أو خالية من المكسرات عند الطلب؟',
      answer: 'بالتأكيد، يمكنك كتابة أي ملاحظة حساسية أو تفضيل بدرجة الحرارة في خانة الملاحظات وسيهتم المطبخ بذلك فوراً.',
      source: 'owner',
      answered: true,
      visible: true,
      createdAt: now,
      answeredAt: now,
    },
  ];

  return {
    users: [],
    restaurants: [showcaseRestaurant],
    categories,
    menuItems,
    payments: [],
    tables: createStarterTablesForRestaurant(showcaseRestaurantId),
    orders: [],
    reservations: [],
    notifications: [],
    supervisors: [],
    waiters: [],
    drivers: [],
    printJobs: [],
    posLogs: [],
    reviews: showcaseReviews,
    foodFaqs: showcaseFoodFaqs,
    platformSettings: {
      whatsappChannelUrl: 'https://whatsapp.com/channel/0029VbE9SQk2UPBMTe418F46',
      instagramUrl: 'https://www.instagram.com/menp.lus?fqnt=Ym5obTdzN214cDU0&utm_source=qr',
      facebookUrl: '',
      tiktokUrl: '',
      paypalClientId: '',
      paypalMode: 'sandbox',
      paypalDetached: false,
      orderCancellationCode: '0000',
      sessionSecret: crypto.randomBytes(32).toString('hex'),
      googleClientId: '',
      firebaseConfig: null,
      adminPasscodeHash: '',
      adminSalt: '',
      promoCodes: [],
      updatedAt: now,
    },
  };
}

function normalizePromoCodeList(raw: unknown): PromoCode[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: PromoCode[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rawCode = typeof (item as PromoCode).code === 'string' ? (item as PromoCode).code.trim().toUpperCase() : '';
    const cleanCode = rawCode.replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
    if (cleanCode.length < 3 || seen.has(cleanCode)) continue;
    seen.add(cleanCode);
    const pct = Number((item as PromoCode).discountPercent);
    if (!Number.isFinite(pct) || pct < 1 || pct > 95) continue;
    const rawMax = (item as PromoCode).maxUses;
    const maxUses =
      typeof rawMax === 'number' && Number.isFinite(rawMax) && rawMax > 0
        ? Math.round(rawMax)
        : null;
    const rawUsed = Number((item as PromoCode).usedCount);
    const usedCount = Number.isFinite(rawUsed) && rawUsed >= 0 ? Math.round(rawUsed) : 0;
    const rawExpires = typeof (item as PromoCode).expiresAt === 'string' ? (item as PromoCode).expiresAt!.trim() : '';
    const expiresAt = rawExpires && !Number.isNaN(Date.parse(rawExpires)) ? rawExpires : null;
    out.push({
      id: typeof (item as PromoCode).id === 'string' && (item as PromoCode).id.trim()
        ? (item as PromoCode).id.trim()
        : `promo_${crypto.randomUUID().slice(0, 8)}`,
      code: cleanCode,
      discountPercent: Math.round(pct),
      active: (item as PromoCode).active !== false,
      note: typeof (item as PromoCode).note === 'string' ? (item as PromoCode).note!.trim().slice(0, 120) : '',
      maxUses,
      usedCount,
      expiresAt,
      createdAt:
        typeof (item as PromoCode).createdAt === 'string' && (item as PromoCode).createdAt
          ? (item as PromoCode).createdAt
          : new Date().toISOString(),
    });
  }
  return out;
}

let cachedDb: DatabaseSchema | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function normalizeSchema(parsed: Partial<DatabaseSchema>): DatabaseSchema {
  const seed = buildInitialSeed();
  const rawTables = Array.isArray(parsed.tables) ? parsed.tables : seed.tables;
  const tables = rawTables.map((t) => ({
    ...t,
    imageUrl: t.imageUrl || getDefaultTableImage(t.tableType || 'indoor'),
  }));
  const rawRestaurants = Array.isArray(parsed.restaurants) ? parsed.restaurants : seed.restaurants;
  const rawOrders = Array.isArray(parsed.orders) ? parsed.orders : [];
  const seqOrdersByRest = new Map<string, number>();
  for (const ord of rawOrders) {
    const num = Number.parseInt(String(ord.orderNumber || '').replace(/[^\d]/g, ''), 10);
    // Treat < 100000 as sequential history so 6+ digit random order numbers do not inflate nextOrderSeq
    if (Number.isFinite(num) && num > 0 && num < 100000) {
      seqOrdersByRest.set(ord.restaurantId, Math.max(seqOrdersByRest.get(ord.restaurantId) || 0, num));
    }
  }
  const restaurants = rawRestaurants.map((r) => {
    const basePrinter = {
      ...createDefaultPrinterConfig(),
      ...(r.printerConfig || {}),
    };
    const rawPrinters = Array.isArray(r.printers) ? r.printers : [];
    const normalizedPrinters: PrinterConfig[] =
      rawPrinters.length > 0
        ? rawPrinters.map((p, idx) => ({
            ...createDefaultPrinterConfig(),
            ...p,
            id: p.id || `prt_${idx + 1}`,
            isPrimary: typeof p.isPrimary === 'boolean' ? p.isPrimary : idx === 0,
            categoryIds: Array.isArray(p.categoryIds) ? p.categoryIds : [],
          }))
        : basePrinter.registered
        ? [basePrinter]
        : [];

    const maxExistingSeq = seqOrdersByRest.get(r.id) || 0;
    const nextOrderSeq =
      typeof r.nextOrderSeq === 'number' && Number.isFinite(r.nextOrderSeq) && r.nextOrderSeq >= 1
        ? Math.floor(r.nextOrderSeq)
        : Math.max(1, maxExistingSeq + 1);

    return {
      ...r,
      ownerFirebaseUid: typeof r.ownerFirebaseUid === 'string' ? r.ownerFirebaseUid : undefined,
      needsProfileSetup: Boolean(r.needsProfileSetup),
      email: r.email || '',
      menuBgColor: r.menuBgColor || '#090807',
      menuTextColor: r.menuTextColor || '',
      menuPriceColor: r.menuPriceColor || '',
      menuDescColor: r.menuDescColor || '',
      coverImageUrl: r.coverImageUrl || '',
      whatsappNumber: r.whatsappNumber ?? r.phone ?? '',
      socialLinks: r.socialLinks || {},
      workingHours: r.workingHours || '',
      aboutText: r.aboutText || '',
      address: r.address || '',
      locationLat: typeof r.locationLat === 'number' ? r.locationLat : null,
      locationLng: typeof r.locationLng === 'number' ? r.locationLng : null,
      googleMapsUrl: r.googleMapsUrl || '',
      defaultDriverName: r.defaultDriverName || '',
      defaultDriverPhone: r.defaultDriverPhone || '',
      allowDelivery: r.allowDelivery !== false,
      deliveryFee:
        typeof r.deliveryFee === 'number' && Number.isFinite(r.deliveryFee) && r.deliveryFee >= 0
          ? Number(r.deliveryFee.toFixed(2))
          : 0,
      freeDelivery:
        typeof r.freeDelivery === 'boolean'
          ? r.freeDelivery
          : !(typeof r.deliveryFee === 'number' && r.deliveryFee > 0),
      allowPickup: r.allowPickup !== false,
      allowDineIn: r.allowDineIn !== false,
      allowCustomerReviews: r.allowCustomerReviews !== false,
      allowFoodQuestions: r.allowFoodQuestions !== false,
      orderAcceptanceMode: (r.orderAcceptanceMode === 'auto' ? 'auto' : 'manual') as OrderAcceptanceMode,
      printerConfig: basePrinter,
      printers: normalizedPrinters,
      kitchenDepartments: Array.isArray(r.kitchenDepartments)
        ? r.kitchenDepartments.slice(0, 20).map((d, idx) => ({
            id: typeof d?.id === 'string' && d.id.trim() ? d.id.trim() : `dept_${idx + 1}`,
            name: typeof d?.name === 'string' ? d.name.trim() : `قسم ${idx + 1}`,
            nameEn:
              typeof d?.nameEn === 'string' && d.nameEn.trim()
                ? d.nameEn.trim()
                : typeof d?.name === 'string' && d.name.trim()
                ? d.name.trim()
                : `Department ${idx + 1}`,
            printerName: typeof d?.printerName === 'string' ? d.printerName.trim() : '',
            ipAddress: typeof d?.ipAddress === 'string' ? d.ipAddress.trim() : undefined,
            port: typeof d?.port === 'number' && Number.isFinite(d.port) ? d.port : 9100,
            paperWidth: (d?.paperWidth === '58mm' ? '58mm' : '80mm') as '80mm' | '58mm',
            copies:
              typeof d?.copies === 'number' && Number.isFinite(d.copies)
                ? Math.min(5, Math.max(1, Math.round(d.copies)))
                : 1,
            ticketMode: (d?.ticketMode === 'customer' ? 'customer' : 'kitchen') as 'customer' | 'kitchen',
            isCashier: Boolean(d?.isCashier),
            autoPrint: d?.autoPrint !== false,
            categoryIds: Array.isArray(d?.categoryIds)
              ? d.categoryIds.filter((cid): cid is string => typeof cid === 'string' && cid.trim().length > 0)
              : [],
            enabled: d?.enabled !== false,
            sortOrder: typeof d?.sortOrder === 'number' ? d.sortOrder : idx + 1,
          }))
        : [],
      orderCancellationCode:
        typeof r.orderCancellationCode === 'string' && r.orderCancellationCode.trim().length > 0
          ? r.orderCancellationCode.trim()
          : '0000',
      taxNumber: typeof r.taxNumber === 'string' ? r.taxNumber.trim() : '',
      orderNumberMode: (r.orderNumberMode === 'sequential' ? 'sequential' : 'random') as OrderNumberMode,
      nextOrderSeq,
      posConfig: (() => {
        const def = createDefaultPosConfig(r.id);
        const rawPos = r.posConfig;
        if (!rawPos || typeof rawPos !== 'object') return def;
        return {
          posEnabled: Boolean(rawPos.posEnabled),
          mode: (
            rawPos.mode === 'local_bridge' || rawPos.mode === 'file_sync'
              ? rawPos.mode
              : 'webhook_api'
          ) as 'webhook_api' | 'local_bridge' | 'file_sync',
          webhookUrl: typeof rawPos.webhookUrl === 'string' ? rawPos.webhookUrl.trim() : '',
          apiKey:
            typeof rawPos.apiKey === 'string' && rawPos.apiKey.trim().length >= 8
              ? rawPos.apiKey.trim()
              : def.apiKey,
          secretKey:
            typeof rawPos.secretKey === 'string' && rawPos.secretKey.trim().length >= 16
              ? rawPos.secretKey.trim()
              : def.secretKey,
          syncToggles: {
            syncMenu: rawPos.syncToggles?.syncMenu !== false,
            syncNewOrders: rawPos.syncToggles?.syncNewOrders !== false,
            syncOrderStatusAndCancel: rawPos.syncToggles?.syncOrderStatusAndCancel !== false,
            syncInvoicesAndPayments: rawPos.syncToggles?.syncInvoicesAndPayments !== false,
          },
          lastSyncAt: typeof rawPos.lastSyncAt === 'string' ? rawPos.lastSyncAt : undefined,
          updatedAt: typeof rawPos.updatedAt === 'string' ? rawPos.updatedAt : def.updatedAt,
        };
      })(),
      kycProfile:
        r.kycProfile && typeof r.kycProfile === 'object'
          ? {
              legalBusinessName: r.kycProfile.legalBusinessName || '',
              registrationNumber: r.kycProfile.registrationNumber || '',
              taxNumber: r.kycProfile.taxNumber || r.taxNumber || '',
              country: r.kycProfile.country || '',
              city: r.kycProfile.city || '',
              address: r.kycProfile.address || r.address || '',
              ownerFullName: r.kycProfile.ownerFullName || '',
              contactEmail: r.kycProfile.contactEmail || r.email || '',
              contactPhone: r.kycProfile.contactPhone || r.phone || '',
              verificationStatus: (
                r.kycProfile.verificationStatus === 'verified' ||
                r.kycProfile.verificationStatus === 'pending'
                  ? r.kycProfile.verificationStatus
                  : 'unsubmitted'
              ) as 'unsubmitted' | 'pending' | 'verified',
              submittedAt: r.kycProfile.submittedAt,
              adminNote: r.kycProfile.adminNote || '',
            }
          : {
              verificationStatus: 'unsubmitted' as const,
            },
    };
  });
  const rawItems = Array.isArray(parsed.menuItems) ? parsed.menuItems : seed.menuItems;
  const menuItems = rawItems.map((it) => {
    const cleanUrls = Array.isArray(it.imageUrls)
      ? it.imageUrls.filter((u): u is string => typeof u === 'string' && u.trim().length > 0).slice(0, 8)
      : [];
    const primary = cleanUrls[0] || it.imageUrl || '/src/assets/images/dish_wagyu_steak_1795615468930.jpg';
    return {
      ...it,
      kitchenDepartmentId:
        typeof it.kitchenDepartmentId === 'string' && it.kitchenDepartmentId.trim()
          ? it.kitchenDepartmentId.trim()
          : undefined,
      imageUrl: primary,
      imageUrls: cleanUrls.length > 0 ? cleanUrls : [primary],
      calories: typeof it.calories === 'number' ? it.calories : null,
      cookingMethod: it.cookingMethod || '',
      descriptionEn: typeof it.descriptionEn === 'string' && it.descriptionEn.trim() ? it.descriptionEn.trim() : undefined,
      cookingMethodEn:
        typeof it.cookingMethodEn === 'string' && it.cookingMethodEn.trim()
          ? it.cookingMethodEn.trim()
          : undefined,
    };
  });
  const users = Array.isArray(parsed.users)
    ? parsed.users.map((u) => {
        const linked = Array.isArray(u.linkedFirebaseUids)
          ? Array.from(new Set(u.linkedFirebaseUids.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)))
          : u.firebaseUid
          ? [u.firebaseUid]
          : [];
        const providers = Array.isArray(u.authProviders)
          ? Array.from(new Set(u.authProviders.filter((p): p is 'email' | 'google' => p === 'email' || p === 'google')))
          : [u.provider];
        return {
          ...u,
          linkedFirebaseUids: linked,
          authProviders: providers,
        };
      })
    : [];
  return {
    users,
    restaurants,
    categories: Array.isArray(parsed.categories) ? parsed.categories : seed.categories,
    menuItems,
    payments: Array.isArray(parsed.payments) ? parsed.payments : [],
    tables,
    orders: rawOrders,
    reservations: Array.isArray(parsed.reservations) ? parsed.reservations : [],
    notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
    supervisors: Array.isArray(parsed.supervisors) ? parsed.supervisors : [],
    waiters: Array.isArray(parsed.waiters) ? parsed.waiters : [],
    drivers: Array.isArray(parsed.drivers) ? parsed.drivers : [],
    printJobs: Array.isArray(parsed.printJobs) ? parsed.printJobs : [],
    posLogs: Array.isArray(parsed.posLogs) ? parsed.posLogs.slice(-800) : [],
    reviews: Array.isArray(parsed.reviews) ? parsed.reviews : seed.reviews,
    foodFaqs: Array.isArray(parsed.foodFaqs) ? parsed.foodFaqs : seed.foodFaqs,
    platformSettings: {
      ...seed.platformSettings,
      ...(parsed.platformSettings || {}),
      facebookUrl:
        typeof parsed.platformSettings?.facebookUrl === 'string'
          ? parsed.platformSettings.facebookUrl.trim()
          : '',
      tiktokUrl:
        typeof parsed.platformSettings?.tiktokUrl === 'string'
          ? parsed.platformSettings.tiktokUrl.trim()
          : '',
      supportWhatsAppNumber:
        typeof parsed.platformSettings?.supportWhatsAppNumber === 'string' &&
        parsed.platformSettings.supportWhatsAppNumber.trim().length > 0
          ? parsed.platformSettings.supportWhatsAppNumber.trim()
          : '971551608801',
      orderCancellationCode:
        typeof parsed.platformSettings?.orderCancellationCode === 'string' &&
        parsed.platformSettings.orderCancellationCode.trim().length > 0
          ? parsed.platformSettings.orderCancellationCode.trim()
          : '0000',
      sessionSecret:
        typeof parsed.platformSettings?.sessionSecret === 'string' &&
        parsed.platformSettings.sessionSecret.length >= 16
          ? parsed.platformSettings.sessionSecret
          : seed.platformSettings.sessionSecret,
      paypalDetached: Boolean(parsed.platformSettings?.paypalDetached),
      promoCodes: normalizePromoCodeList(parsed.platformSettings?.promoCodes),
      firebaseConfig: parsed.platformSettings?.firebaseConfig
        ? {
            apiKey: parsed.platformSettings.firebaseConfig.apiKey || '',
            authDomain: parsed.platformSettings.firebaseConfig.authDomain || '',
            projectId: parsed.platformSettings.firebaseConfig.projectId || '',
            storageBucket: parsed.platformSettings.firebaseConfig.storageBucket || '',
            messagingSenderId: parsed.platformSettings.firebaseConfig.messagingSenderId || '',
            appId: parsed.platformSettings.firebaseConfig.appId || '',
            measurementId: parsed.platformSettings.firebaseConfig.measurementId || '',
          }
        : null,
    },
  };
}

const DB_BACKUP_FILE = path.join(DATA_DIR, 'menuplus.json.backup');
const PAYMENTS_LEDGER_FILE = path.join(DATA_DIR, 'payments-ledger.json');

function paymentDedupeKey(p: PaymentRecord): string {
  return (p.paypalOrderId && p.paypalOrderId.trim()) || p.id;
}

function mergePaymentListsProtectively(
  baseList: PaymentRecord[],
  incomingList: PaymentRecord[]
): PaymentRecord[] {
  const byKey = new Map<string, PaymentRecord>();
  const rankStatus = (s: PaymentRecord['status']): number => {
    if (s === 'completed') return 4;
    if (s === 'refunded') return 3;
    if (s === 'failed') return 2;
    return 1;
  };
  for (const p of [...baseList, ...incomingList]) {
    if (!p || !p.id) continue;
    const key = paymentDedupeKey(p);
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, p);
    } else {
      // Never downgrade an already-completed PayPal payment unless newer status is an explicit refund/failed webhook
      const preferExisting =
        existing.status === 'completed' && p.status === 'pending';
      if (preferExisting) continue;
      if (rankStatus(p.status) >= rankStatus(existing.status)) {
        byKey.set(key, { ...existing, ...p });
      }
    }
  }
  return Array.from(byKey.values()).sort((a, b) =>
    (a.createdAt || '').localeCompare(b.createdAt || '')
  );
}

function readPaymentsLedgerFile(): PaymentRecord[] {
  try {
    if (!fs.existsSync(PAYMENTS_LEDGER_FILE)) return [];
    const raw = fs.readFileSync(PAYMENTS_LEDGER_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as PaymentRecord[]) : [];
  } catch {
    return [];
  }
}

function writePaymentsLedgerFile(payments: PaymentRecord[]): void {
  try {
    ensureDataDir();
    const prior = readPaymentsLedgerFile();
    const merged = mergePaymentListsProtectively(prior, payments);
    const tmpLedger = `${PAYMENTS_LEDGER_FILE}.${crypto.randomUUID()}.tmp`;
    fs.writeFileSync(tmpLedger, JSON.stringify(merged, null, 2), 'utf-8');
    fs.renameSync(tmpLedger, PAYMENTS_LEDGER_FILE);
  } catch {
    // Non-fatal ledger sync failure
  }
}

export function readDb(): DatabaseSchema {
  if (cachedDb) {
    return cachedDb;
  }
  ensureDataDir();
  const ledgerPayments = readPaymentsLedgerFile();

  if (!fs.existsSync(DB_FILE)) {
    if (fs.existsSync(DB_BACKUP_FILE)) {
      try {
        const rawBak = fs.readFileSync(DB_BACKUP_FILE, 'utf-8');
        const restored = normalizeSchema(JSON.parse(rawBak) as Partial<DatabaseSchema>);
        restored.payments = mergePaymentListsProtectively(ledgerPayments, restored.payments);
        writeDbSync(restored);
        cachedDb = restored;
        return cachedDb;
      } catch {
        // Fall through carefully
      }
    }
    const initial = buildInitialSeed();
    initial.payments = mergePaymentListsProtectively(ledgerPayments, initial.payments);
    writeDbSync(initial);
    cachedDb = initial;
    return cachedDb;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = normalizeSchema(JSON.parse(raw) as Partial<DatabaseSchema>);
    if (ledgerPayments.length > 0) {
      const mergedPayments = mergePaymentListsProtectively(ledgerPayments, parsed.payments);
      if (mergedPayments.length > parsed.payments.length) {
        parsed.payments = mergedPayments;
        writeDbSync(parsed);
      } else {
        parsed.payments = mergedPayments;
      }
    }
    cachedDb = parsed;
    return cachedDb;
  } catch {
    // Preserve unreadable file for safety instead of silently destroying it
    try {
      const corruptCopy = path.join(DATA_DIR, `menuplus.corrupt.${Date.now()}.json`);
      fs.copyFileSync(DB_FILE, corruptCopy);
    } catch {
      // Ignore backup copy error
    }
    if (fs.existsSync(DB_BACKUP_FILE)) {
      try {
        const rawBak = fs.readFileSync(DB_BACKUP_FILE, 'utf-8');
        const restored = normalizeSchema(JSON.parse(rawBak) as Partial<DatabaseSchema>);
        restored.payments = mergePaymentListsProtectively(ledgerPayments, restored.payments);
        writeDbSync(restored);
        cachedDb = restored;
        return cachedDb;
      } catch {
        // Fall through
      }
    }
    const initial = buildInitialSeed();
    initial.payments = mergePaymentListsProtectively(ledgerPayments, initial.payments);
    writeDbSync(initial);
    cachedDb = initial;
    return cachedDb;
  }
}

export function hydrateDbFromCloud(cloudPartial: Partial<DatabaseSchema>): DatabaseSchema {
  const local = readDb();
  const normalizedCloud = normalizeSchema(cloudPartial);
  const ledgerPayments = readPaymentsLedgerFile();

  const upsertList = <T extends { id: string }>(target: T[], incoming: T[]): T[] => {
    const map = new Map<string, T>();
    for (const item of target) {
      if (item?.id) map.set(item.id, item);
    }
    for (const item of incoming) {
      if (item?.id) map.set(item.id, item);
    }
    return Array.from(map.values());
  };

  const localSettingsTs = Date.parse(local.platformSettings.updatedAt || '') || 0;
  const cloudSettingsTs = Date.parse(normalizedCloud.platformSettings.updatedAt || '') || 0;
  const localHasAdminAuth = Boolean(
    local.platformSettings.adminPasscodeHash && local.platformSettings.adminSalt
  );
  const cloudHasAdminAuth = Boolean(
    normalizedCloud.platformSettings.adminPasscodeHash &&
      normalizedCloud.platformSettings.adminSalt
  );
  const preferCloudSettings =
    !localSettingsTs || (cloudSettingsTs > 0 && cloudSettingsTs > localSettingsTs);
  const useCloudAdminAuth =
    cloudHasAdminAuth && (!localHasAdminAuth || cloudSettingsTs > localSettingsTs);

  const mergedPlatformSettings = {
    ...(preferCloudSettings ? local.platformSettings : normalizedCloud.platformSettings),
    ...(preferCloudSettings ? normalizedCloud.platformSettings : local.platformSettings),
    sessionSecret:
      normalizedCloud.platformSettings.sessionSecret &&
      normalizedCloud.platformSettings.sessionSecret.length >= 16
        ? normalizedCloud.platformSettings.sessionSecret
        : local.platformSettings.sessionSecret,
    adminPasscodeHash: useCloudAdminAuth
      ? normalizedCloud.platformSettings.adminPasscodeHash
      : local.platformSettings.adminPasscodeHash,
    adminSalt: useCloudAdminAuth
      ? normalizedCloud.platformSettings.adminSalt
      : local.platformSettings.adminSalt,
    promoCodes: (() => {
      const map = new Map<string, PromoCode>();
      const firstList = preferCloudSettings
        ? local.platformSettings.promoCodes || []
        : normalizedCloud.platformSettings.promoCodes || [];
      const secondList = preferCloudSettings
        ? normalizedCloud.platformSettings.promoCodes || []
        : local.platformSettings.promoCodes || [];
      for (const p of firstList) {
        map.set(p.id, p);
      }
      for (const p of secondList) {
        const prev = map.get(p.id);
        map.set(
          p.id,
          prev ? { ...p, usedCount: Math.max(prev.usedCount || 0, p.usedCount || 0) } : p
        );
      }
      return Array.from(map.values());
    })(),
  };

  const upsertProtectiveList = <T extends { id: string }>(
    target: T[],
    incoming: T[],
    mergeItem?: (existing: T, next: T) => T
  ): T[] => {
    const map = new Map<string, T>();
    for (const item of target) {
      if (item?.id) map.set(item.id, item);
    }
    for (const item of incoming) {
      if (!item?.id) continue;
      const existing = map.get(item.id);
      if (!existing) {
        map.set(item.id, item);
      } else if (mergeItem) {
        map.set(item.id, mergeItem(existing, item));
      } else {
        map.set(item.id, item);
      }
    }
    return Array.from(map.values());
  };

  const merged: DatabaseSchema = {
    users: upsertList(local.users, normalizedCloud.users),
    restaurants: upsertProtectiveList(local.restaurants, normalizedCloud.restaurants, (existing, next) => {
      const keepExistingLogo =
        !isPlatformDefaultImageUrl(existing.logoUrl) && isPlatformDefaultImageUrl(next.logoUrl);
      const keepExistingCover =
        !isPlatformDefaultImageUrl(existing.coverImageUrl) && isPlatformDefaultImageUrl(next.coverImageUrl);
      return {
        ...next,
        logoUrl: keepExistingLogo ? existing.logoUrl : next.logoUrl,
        coverImageUrl: keepExistingCover ? existing.coverImageUrl : next.coverImageUrl,
      };
    }),
    categories: upsertList(local.categories, normalizedCloud.categories),
    menuItems: upsertProtectiveList(local.menuItems, normalizedCloud.menuItems, (existing, next) => {
      const existingCustom = getCustomImagesForItem(existing);
      const nextCustom = getCustomImagesForItem(next);
      const existingTs = Date.parse(existing.posUpdatedAt || existing.createdAt || '') || 0;
      const nextTs = Date.parse(next.posUpdatedAt || next.createdAt || '') || 0;
      const base = existingTs > nextTs ? existing : next;
      // NEVER let a cloud snapshot overwrite custom dish photos with platform placeholders
      if (existingCustom.length > 0 && nextCustom.length === 0) {
        return {
          ...base,
          imageUrl: existingCustom[0],
          imageUrls: existingCustom,
        };
      }
      if (nextCustom.length > 0 && existingCustom.length === 0) {
        return {
          ...base,
          imageUrl: nextCustom[0],
          imageUrls: nextCustom,
        };
      }
      return base;
    }),
    payments: mergePaymentListsProtectively(
      mergePaymentListsProtectively(ledgerPayments, local.payments),
      normalizedCloud.payments
    ),
    tables: upsertProtectiveList(local.tables, normalizedCloud.tables, (existing, next) => {
      const keepExistingImg =
        !isPlatformDefaultImageUrl(existing.imageUrl) && isPlatformDefaultImageUrl(next.imageUrl);
      return {
        ...next,
        imageUrl: keepExistingImg ? existing.imageUrl : next.imageUrl,
      };
    }),
    orders: upsertList(local.orders, normalizedCloud.orders),
    reservations: upsertList(local.reservations, normalizedCloud.reservations),
    notifications: upsertList(local.notifications, normalizedCloud.notifications),
    supervisors: upsertList(local.supervisors, normalizedCloud.supervisors),
    waiters: upsertList(local.waiters, normalizedCloud.waiters),
    drivers: upsertList(local.drivers || [], normalizedCloud.drivers || []),
    printJobs: upsertList(local.printJobs, normalizedCloud.printJobs),
    posLogs: upsertList(local.posLogs, normalizedCloud.posLogs).slice(-800),
    reviews: upsertList(local.reviews, normalizedCloud.reviews),
    foodFaqs: upsertList(local.foodFaqs, normalizedCloud.foodFaqs),
    platformSettings: mergedPlatformSettings,
  };
  cachedDb = normalizeSchema(merged);
  writeDbSync(cachedDb);
  return cachedDb;
}

function writeDbSync(data: DatabaseSchema): void {
  ensureDataDir();
  data.payments = mergePaymentListsProtectively(readPaymentsLedgerFile(), data.payments || []);
  const serialized = JSON.stringify(data, null, 2);
  const tmpFile = `${DB_FILE}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpFile, serialized, 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
  try {
    const tmpBak = `${DB_BACKUP_FILE}.${crypto.randomUUID()}.tmp`;
    fs.writeFileSync(tmpBak, serialized, 'utf-8');
    fs.renameSync(tmpBak, DB_BACKUP_FILE);
  } catch {
    // Non-fatal rolling backup failure
  }
  writePaymentsLedgerFile(data.payments);
}

export async function mutateDb<T>(mutator: (db: DatabaseSchema) => T | Promise<T>): Promise<T> {
  let result!: T;
  const task = writeQueue.then(async () => {
    const db = readDb();
    result = await mutator(db);
    writeDbSync(db);
  });
  writeQueue = task.then(
    () => undefined,
    () => undefined
  );
  await task;
  return result;
}

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPassword(password: string, expectedHash: string, salt: string): boolean {
  if (!expectedHash || !salt) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

export function slugifyRestaurant(name: string): string {
  const cleaned = name
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  const ascii = cleaned.replace(/[^\x00-\x7F]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '');
  const base = ascii.length >= 3 ? ascii.slice(0, 32) : 'menu';
  const digits = String(crypto.randomInt(100, 9999));
  return `${base}-${digits}`;
}

export function isValidPlanAndCycle(
  planId: string,
  billingCycle: string
): { planId: PlanId; billingCycle: BillingCycle; amount: number } | null {
  const priceTable: Record<PlanId, Record<BillingCycle, number>> = {
    starter: { monthly: 9.99, annual: 99.99 },
    pro: { monthly: 14.99, annual: 149.99 },
    enterprise: { monthly: 19.99, annual: 199.99 },
  };
  if (
    (planId === 'starter' || planId === 'pro' || planId === 'enterprise') &&
    (billingCycle === 'monthly' || billingCycle === 'annual')
  ) {
    return {
      planId,
      billingCycle,
      amount: priceTable[planId][billingCycle],
    };
  }
  return null;
}

export function isValidAccentTheme(val: unknown): val is AccentTheme {
  return val === 'gold' || val === 'emerald' || val === 'ruby' || val === 'ivory';
}

export function isValidTableType(val: unknown): val is TableType {
  return val === 'indoor' || val === 'family' || val === 'outdoor' || val === 'vip';
}

export function isValidHexColor(val: unknown): val is string {
  return typeof val === 'string' && /^#[0-9A-Fa-f]{6}$/.test(val.trim());
}
