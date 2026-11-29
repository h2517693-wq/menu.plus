export type Language = 'ar' | 'en';

export type PlanId = 'starter' | 'pro' | 'enterprise';
export type BillingCycle = 'monthly' | 'annual';
export type AccentTheme = 'gold' | 'emerald' | 'ruby' | 'ivory';

export interface SubscriptionPlan {
  id: PlanId;
  nameAr: string;
  nameEn: string;
  audienceAr: string;
  audienceEn: string;
  monthlyPrice: number;
  annualPrice: number;
  maxItems: number; // -1 means unlimited
  maxCategories: number; // -1 means unlimited
  maxBranches: number;
  maxTables: number; // 0 means tables/reservations disabled, -1 means unlimited
  featured?: boolean;
  featuresAr: string[];
  featuresEn: string[];
}

export const FREE_TRIAL_LIMITS = {
  maxItems: 15,
  maxCategories: 5,
  maxBranches: 1,
  maxTables: 5,
} as const;

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'starter',
    nameAr: 'الباقة الأساسية',
    nameEn: 'Starter Plan',
    audienceAr: 'للمقاهي والمطاعم الناشئة',
    audienceEn: 'For cafés & emerging kitchens',
    monthlyPrice: 9.99,
    annualPrice: 99.99,
    maxItems: 30,
    maxCategories: 5,
    maxBranches: 1,
    maxTables: 0,
    featuresAr: [
      'إزالة عبارة «طُوّر بواسطة Menu Plus» من أسفل منيو مطعمك',
      'حتى 30 صنفاً في المنيو الرقمي و5 تصنيفات منظمة (إمكانيات محدودة)',
      'ربط طابعة كاشير واحدة (80mm / 58mm) + برنامج الطباعة التلقائي',
      'باركود QR فوري قابل للطباعة وإدارة الأسعار والخصومات',
      'طلبات التوصيل والاستلام المباشر عبر لوحة التحكم (فرع واحد، بدون طاولات)',
      'المساعد الذكي لإرشاد مطعمك وتخصيص الألوان والخريطة',
    ],
    featuresEn: [
      'Remove "Powered by Menu Plus" footer branding',
      'Up to 30 digital menu dishes & 5 categories (limited starter features)',
      '1 cashier thermal printer (80mm/58mm) + Print Bridge auto-printing',
      'Instant printable QR code, dynamic pricing & discounts',
      'Delivery & pickup orders directly in your dashboard (1 branch, no tables)',
      'Built-in Smart Assistant, custom colors & delivery map pin',
    ],
  },
  {
    id: 'pro',
    nameAr: 'الباقة الاحترافية',
    nameEn: 'Pro Signature',
    audienceAr: 'للمطاعم الباحثة عن التميز والنمو',
    audienceEn: 'For growing restaurants & lounges',
    monthlyPrice: 14.99,
    annualPrice: 149.99,
    maxItems: 75,
    maxCategories: -1,
    maxBranches: 3,
    maxTables: 20,
    featured: true,
    featuresAr: [
      'إزالة عبارة «طُوّر بواسطة Menu Plus» من أسفل منيو مطعمك',
      'حتى 75 صنفاً مع صور متعددة وتصنيفات غير محدودة',
      'إدارة حتى 20 طاولة مع شبكة الحجز التفاعلي بالصور والمؤقت',
      'ربط عدة طابعات حرارية 80mm / 58mm وتوجيه الأقسام + محطة أندرويد QR',
      'خصومات ذكية، تنبيهات أطباق الشيف، وحتى 3 فروع',
      'المساعد الذكي لإرشاد مطعمك ورابط التتبع المباشر للدلفري',
    ],
    featuresEn: [
      'Remove "Powered by Menu Plus" footer branding',
      'Up to 75 dishes with multi-photo galleries & unlimited categories',
      'Manage up to 20 interactive tables & timed reservations',
      'Multi-printer POS (80mm/58mm), category routing & Android QR station',
      'Chef’s Special badges, smart discounts & up to 3 branches',
      'Smart Assistant + live courier GPS delivery portal',
    ],
  },
  {
    id: 'enterprise',
    nameAr: 'باقة الأعمال',
    nameEn: 'Enterprise Royal',
    audienceAr: 'للسلاسل والفنادق والمطاعم الكبرى',
    audienceEn: 'For restaurant groups & hospitality',
    monthlyPrice: 19.99,
    annualPrice: 199.99,
    maxItems: -1,
    maxCategories: -1,
    maxBranches: 15,
    maxTables: -1,
    featuresAr: [
      'إزالة عبارة «طُوّر بواسطة Menu Plus» من أسفل منيو مطعمك',
      'أصناف، تصنيفات، وطاولات وحجوزات غير محدودة بالكامل',
      'تعدد الطابعات الحرارية وتوزيع تلقائي حسب كل قسم (مطبخ / مشروبات)',
      'إضافة وإدارة حتى 15 مطعماً أو فرعاً مع مشرفين وويتر متعددين',
      'إحصائيات الزيارات، المبيعات اليومية، المساعد الذكي، وأولوية دعم قصوى',
    ],
    featuresEn: [
      'Remove "Powered by Menu Plus" footer branding',
      'Unlimited dishes, categories & interactive tables',
      'Multi-printer routing across kitchen, bar & cashier departments',
      'Up to 15 branches with multi-admin supervisors & waiter codes',
      'Full analytics, Smart Assistant & priority onboarding',
    ],
  },
];

export type BusinessActivityType =
  | 'restaurant'
  | 'cafe'
  | 'cloud_kitchen'
  | 'bakery_sweets'
  | 'fast_food'
  | 'grill_steakhouse'
  | 'seafood'
  | 'hotel_lounge';

export const BUSINESS_ACTIVITIES: ReadonlyArray<{
  id: BusinessActivityType;
  labelAr: string;
  labelEn: string;
}> = [
  { id: 'restaurant', labelAr: 'مطعم', labelEn: 'Restaurant' },
  { id: 'cafe', labelAr: 'كافيه / مقهى', labelEn: 'Café & Coffee Shop' },
  { id: 'fast_food', labelAr: 'وجبات سريعة وبرغر', labelEn: 'Fast Food & Burgers' },
  { id: 'grill_steakhouse', labelAr: 'مشويات وستيك هاوس', labelEn: 'Grill & Steakhouse' },
  { id: 'bakery_sweets', labelAr: 'مخبز وحلويات', labelEn: 'Bakery & Patisserie' },
  { id: 'cloud_kitchen', labelAr: 'مطبخ سحابي', labelEn: 'Cloud Kitchen' },
  { id: 'seafood', labelAr: 'مأكولات بحرية', labelEn: 'Seafood Restaurant' },
  { id: 'hotel_lounge', labelAr: 'فندق / لاونج ضيافة', labelEn: 'Hotel & Lounge' },
];

export const COUNTRY_DIAL_CODES: ReadonlyArray<{
  code: string;
  dial: string;
  flag: string;
  nameAr: string;
  nameEn: string;
}> = [
  { code: 'SA', dial: '+966', flag: '🇸🇦', nameAr: 'السعودية', nameEn: 'Saudi Arabia' },
  { code: 'AE', dial: '+971', flag: '🇦🇪', nameAr: 'الإمارات', nameEn: 'UAE' },
  { code: 'QA', dial: '+974', flag: '🇶🇦', nameAr: 'قطر', nameEn: 'Qatar' },
  { code: 'KW', dial: '+965', flag: '🇰🇼', nameAr: 'الكويت', nameEn: 'Kuwait' },
  { code: 'BH', dial: '+973', flag: '🇧🇭', nameAr: 'البحرين', nameEn: 'Bahrain' },
  { code: 'OM', dial: '+968', flag: '🇴🇲', nameAr: 'عُمان', nameEn: 'Oman' },
  { code: 'JO', dial: '+962', flag: '🇯🇴', nameAr: 'الأردن', nameEn: 'Jordan' },
  { code: 'LB', dial: '+961', flag: '🇱🇧', nameAr: 'لبنان', nameEn: 'Lebanon' },
  { code: 'SY', dial: '+963', flag: '🇸🇾', nameAr: 'سوريا', nameEn: 'Syria' },
  { code: 'IQ', dial: '+964', flag: '🇮🇶', nameAr: 'العراق', nameEn: 'Iraq' },
  { code: 'PS', dial: '+970', flag: '🇵🇸', nameAr: 'فلسطين', nameEn: 'Palestine' },
  { code: 'EG', dial: '+20', flag: '🇪🇬', nameAr: 'مصر', nameEn: 'Egypt' },
  { code: 'MA', dial: '+212', flag: '🇲🇦', nameAr: 'المغرب', nameEn: 'Morocco' },
  { code: 'TN', dial: '+216', flag: '🇹🇳', nameAr: 'تونس', nameEn: 'Tunisia' },
  { code: 'DZ', dial: '+213', flag: '🇩🇿', nameAr: 'الجزائر', nameEn: 'Algeria' },
  { code: 'TR', dial: '+90', flag: '🇹🇷', nameAr: 'تركيا', nameEn: 'Turkey' },
  { code: 'GB', dial: '+44', flag: '🇬🇧', nameAr: 'بريطانيا', nameEn: 'United Kingdom' },
  { code: 'US', dial: '+1', flag: '🇺🇸', nameAr: 'أمريكا / كندا', nameEn: 'USA / Canada' },
  { code: 'DE', dial: '+49', flag: '🇩🇪', nameAr: 'ألمانيا', nameEn: 'Germany' },
  { code: 'FR', dial: '+33', flag: '🇫🇷', nameAr: 'فرنسا', nameEn: 'France' },
  { code: 'ES', dial: '+34', flag: '🇪🇸', nameAr: 'إسبانيا', nameEn: 'Spain' },
  { code: 'IT', dial: '+39', flag: '🇮🇹', nameAr: 'إيطاليا', nameEn: 'Italy' },
  { code: 'MY', dial: '+60', flag: '🇲🇾', nameAr: 'ماليزيا', nameEn: 'Malaysia' },
  { code: 'ID', dial: '+62', flag: '🇮🇩', nameAr: 'إندونيسيا', nameEn: 'Indonesia' },
];

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  phone?: string;
  businessType?: BusinessActivityType;
  provider: 'email' | 'google';
  role: 'restaurant_owner' | 'platform_admin';
  createdAt: string;
}

export interface RestaurantSocialLinks {
  telegram?: string;
  facebook?: string;
  instagram?: string;
  tiktok?: string;
  x?: string;
  snapchat?: string;
}

export type PrinterConnectionType = 'system' | 'network' | 'bridge' | 'usb' | 'serial';
export type PrinterPaperWidth = '80mm' | '58mm';
export type PrinterTriggerMode = 'on_create' | 'on_accept' | 'manual';

export interface PrinterConfig {
  id?: string;
  registered: boolean;
  printerName: string;
  connectionType: PrinterConnectionType;
  paperWidth: PrinterPaperWidth;
  autoPrintNewOrders: boolean;
  autoCut: boolean;
  copies: number;
  isPrimary?: boolean;
  categoryIds?: string[];
  orderTypes?: Array<'delivery' | 'pickup' | 'dine_in'>;
  printTrigger?: PrinterTriggerMode;
  headerNote?: string;
  footerNote?: string;
  showHeaderNote?: boolean;
  showFooterNote?: boolean;
  showRestaurantPhone?: boolean;
  showRestaurantAddress?: boolean;
  showCustomerPhone?: boolean;
  showOrderBarcode?: boolean;
  showItemPrices?: boolean;
  ipAddress?: string;
  port?: number;
  useLocalBridge?: boolean;
  bridgeUrl?: string;
  usbVendorId?: number;
  usbProductId?: number;
  serialBaudRate?: number;
}

export interface CloudPrintJob {
  id: string;
  restaurantId: string;
  printerId: string;
  printerName: string;
  ipAddress?: string;
  port?: number;
  paperWidth: PrinterPaperWidth;
  copies: number;
  orderId: string;
  orderNumber: string;
  receiptText: string;
  escposBase64: string;
  status: 'pending' | 'printed';
  createdAt: string;
  printedAt?: string;
}

export type OrderAcceptanceMode = 'manual' | 'auto';

export interface Restaurant {
  id: string;
  ownerId: string;
  slug: string;
  name: string;
  nameEn: string;
  businessType?: BusinessActivityType;
  tagline: string;
  phone: string;
  email?: string;
  whatsappNumber?: string;
  currency: string;
  accentTheme: AccentTheme;
  menuBgColor?: string;
  menuTextColor?: string;
  menuPriceColor?: string;
  menuDescColor?: string;
  logoUrl: string;
  coverImageUrl?: string;
  socialLinks?: RestaurantSocialLinks;
  workingHours?: string;
  aboutText?: string;
  address?: string;
  locationLat?: number | null;
  locationLng?: number | null;
  googleMapsUrl?: string;
  defaultDriverName?: string;
  defaultDriverPhone?: string;
  allowDelivery?: boolean;
  allowPickup?: boolean;
  allowDineIn?: boolean;
  orderAcceptanceMode?: OrderAcceptanceMode;
  printerConfig?: PrinterConfig;
  printers?: PrinterConfig[];
  printerPairingToken?: string;
  orderCancellationCode?: string;
  nextOrderSeq?: number;
  planId: PlanId;
  billingCycle: BillingCycle;
  subscriptionStatus: 'active' | 'trial' | 'expired';
  subscriptionExpiresAt: string;
  viewsCount: number;
  createdAt: string;
}

export interface MenuCategory {
  id: string;
  restaurantId: string;
  name: string;
  nameEn: string;
  sortOrder: number;
  createdAt: string;
}

export interface MenuItem {
  id: string;
  restaurantId: string;
  categoryId: string;
  name: string;
  nameEn: string;
  description: string;
  price: number;
  discountPercent: number;
  discountedPrice: number;
  imageUrl: string;
  imageUrls?: string[];
  available: boolean;
  featured: boolean;
  spicy: boolean;
  vegetarian: boolean;
  isNew: boolean;
  calories?: number | null;
  cookingMethod?: string;
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  userId: string;
  restaurantId: string;
  planId: PlanId;
  billingCycle: BillingCycle;
  amount: number;
  currency: string;
  provider: 'paypal' | 'preview_sandbox';
  paypalOrderId: string;
  status: 'completed' | 'pending';
  createdAt: string;
}

export interface PublicPlatformConfig {
  whatsappChannelUrl: string;
  instagramUrl: string;
  paypalClientId: string;
  paypalMode: 'sandbox' | 'live';
  paypalSecretConfigured: boolean;
  paypalDetached?: boolean;
  mapsDetached?: boolean;
  googleClientId: string;
  googleMapsApiKey?: string;
  firebaseConfigured: boolean;
  firebaseConfigPreview: {
    apiKey: string;
    authDomain: string;
    projectId: string;
    storageBucket: string;
    messagingSenderId: string;
    appId: string;
    measurementId: string;
  } | null;
  needsAdminClaim: boolean;
  envPasscodeActive: boolean;
}

export type TableType = 'indoor' | 'family' | 'outdoor' | 'vip';
export type TableStatus = 'available' | 'reserved' | 'occupied';

export interface RestaurantTable {
  id: string;
  restaurantId: string;
  tableNumber: string;
  chairs: number;
  tableType: TableType;
  status: TableStatus;
  notes: string;
  imageUrl?: string;
  activeReservationEndsAt?: string;
  activeReservationTime?: string;
  activeReservationEndTime?: string;
  createdAt: string;
}

export type FulfillmentType = 'pickup' | 'delivery' | 'dine_in';
export type OrderStatus =
  | 'pending'
  | 'accepted'
  | 'new'
  | 'preparing'
  | 'ready'
  | 'out_for_delivery'
  | 'completed'
  | 'cancelled';

export interface OrderItemSnapshot {
  itemId: string;
  categoryId?: string;
  name: string;
  nameEn: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  finalUnitPrice: number;
  lineTotal: number;
}

export interface CustomerOrder {
  id: string;
  orderNumber: string;
  restaurantId: string;
  fulfillmentType: FulfillmentType;
  status: OrderStatus;
  customerName: string;
  customerPhone: string;
  tableNumber?: string;
  deliveryLocation?: string;
  buildingName?: string;
  deliveryLat?: number;
  deliveryLng?: number;
  deliveryMapUrl?: string;
  deliveryNotes?: string;
  items: OrderItemSnapshot[];
  subtotal: number;
  totalDiscount: number;
  deliveryFee: number;
  grandTotal: number;
  currency: string;
  createdAt: string;
  acceptedAt?: string;
  outForDeliveryAt?: string;
  completedAt?: string;
  remindedAt?: string;
  reminderCount?: number;
  driverName?: string;
  driverPhone?: string;
  driverLat?: number;
  driverLng?: number;
  driverUpdatedAt?: string;
  estimatedMinutes?: number;
}

export type ReservationStatus = 'pending' | 'confirmed' | 'cancelled';

export interface TableReservation {
  id: string;
  reservationCode: string;
  restaurantId: string;
  tableId: string;
  tableNumber: string;
  chairs: number;
  tableType: TableType;
  customerName: string;
  customerPhone: string;
  date: string;
  time: string;
  endTime?: string;
  durationMinutes?: number;
  endsAt?: string;
  cancelReason?: string;
  notes: string;
  status: ReservationStatus;
  createdAt: string;
}

export const MAX_SUPERVISORS_PER_RESTAURANT = 3;

export interface SupervisorPermissions {
  manageMenu: boolean;
  manageOrders: boolean;
  cancelOrders: boolean;
  manageTables: boolean;
  managePrinters: boolean;
  manageSettings: boolean;
  manageWaiters: boolean;
  viewStats: boolean;
}

export const FULL_SUPERVISOR_PERMISSIONS: SupervisorPermissions = {
  manageMenu: true,
  manageOrders: true,
  cancelOrders: true,
  manageTables: true,
  managePrinters: true,
  manageSettings: true,
  manageWaiters: true,
  viewStats: true,
};

export const DEFAULT_SUPERVISOR_PERMISSIONS: SupervisorPermissions = {
  manageMenu: true,
  manageOrders: true,
  cancelOrders: false,
  manageTables: true,
  managePrinters: true,
  manageSettings: false,
  manageWaiters: false,
  viewStats: true,
};

export const SUPERVISOR_PERMISSION_ITEMS: Array<{
  key: keyof SupervisorPermissions;
  labelAr: string;
  labelEn: string;
}> = [
  { key: 'manageMenu', labelAr: 'إدارة المنيو والأصناف والأقسام', labelEn: 'Manage Menu & Categories' },
  { key: 'manageOrders', labelAr: 'استقبال الطلبات وتحديث حالتها', labelEn: 'Manage & Accept Orders' },
  { key: 'cancelOrders', labelAr: 'إلغاء الطلبات (برمز الإلغاء)', labelEn: 'Cancel Orders (with PIN)' },
  { key: 'manageTables', labelAr: 'إدارة الطاولات والحجوزات', labelEn: 'Manage Tables & Bookings' },
  { key: 'managePrinters', labelAr: 'إدارة الطابعات والطباعة', labelEn: 'Manage Printers & Print' },
  { key: 'manageSettings', labelAr: 'إعدادات المطعم والباركود', labelEn: 'Settings, Brand & QR' },
  { key: 'manageWaiters', labelAr: 'إدارة طاقم الويتر', labelEn: 'Manage Waiters' },
  { key: 'viewStats', labelAr: 'عرض الإحصائيات والتقارير', labelEn: 'View Analytics & Reports' },
];

export interface RestaurantSupervisor {
  id: string;
  restaurantId: string;
  ownerId: string;
  userId?: string;
  name: string;
  email: string;
  phone?: string;
  permissions?: SupervisorPermissions;
  inviteCode: string;
  status: 'pending' | 'active';
  createdAt: string;
  acceptedAt?: string;
}

export interface RestaurantWaiter {
  id: string;
  restaurantId: string;
  name: string;
  phone: string;
  waiterCode: string;
  active: boolean;
  createdAt: string;
}

export interface RestaurantNotification {
  id: string;
  restaurantId: string;
  type: 'order' | 'reservation';
  title: string;
  message: string;
  read: boolean;
  refId: string;
  createdAt: string;
}

export interface AdminSubscriberRow {
  restaurantId: string;
  restaurantName: string;
  slug: string;
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  phone: string;
  whatsappNumber: string;
  planId: PlanId;
  billingCycle: BillingCycle;
  effectiveStatus: 'active' | 'trial' | 'expired';
  daysRemaining: number;
  subscriptionExpiresAt: string;
  totalPaid: number;
  ordersCount: number;
  itemsCount: number;
  viewsCount: number;
  createdAt: string;
}

export interface AdminPaymentRow extends PaymentRecord {
  restaurantName: string;
  ownerEmail: string;
  ownerPhone: string;
}

export interface AdminOverviewResponse {
  summary: {
    totalUsers: number;
    totalRestaurants: number;
    activePaidCount: number;
    trialCount: number;
    expiredCount: number;
    expiringSoonCount: number;
    totalNetRevenue: number;
    livePayPalRevenue: number;
    totalPaymentsCount: number;
  };
  settings?: {
    orderCancellationCode?: string;
    paypalDetached?: boolean;
    mapsDetached?: boolean;
  };
  subscribers: AdminSubscriberRow[];
  payments: AdminPaymentRow[];
}
