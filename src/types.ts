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
  featured?: boolean;
  featuresAr: string[];
  featuresEn: string[];
}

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
    featuresAr: [
      'إزالة عبارة «طُوّر بواسطة Menu Plus» من أسفل منيو مطعمك',
      'حتى 30 صنفاً في المنيو الرقمي',
      '5 تصنيفات منظمة للأطباق',
      'باركود QR فوري قابل للطباعة',
      'إدارة الأسعار والخصومات الموسمية',
      'تخصيص لون الخلفية، الخريطة، وروابط التواصل الاجتماعي',
    ],
    featuresEn: [
      'Remove "Powered by Menu Plus" footer branding',
      'Up to 30 digital menu dishes',
      '5 organized menu categories',
      'Instant printable QR table code',
      'Dynamic pricing & seasonal discounts',
      'Custom menu background color & social links',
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
    maxItems: 150,
    maxCategories: -1,
    maxBranches: 3,
    featured: true,
    featuresAr: [
      'إزالة عبارة «طُوّر بواسطة Menu Plus» من أسفل منيو مطعمك',
      'حتى 150 صنفاً مع صور عالية الدقة',
      'تصنيفات غير محدودة للأطباق',
      'خصومات ذكية وتنبيهات أطباق الشيف',
      'اختيار لون خلفية المنيو بالكامل وتنسيق الثيم',
      'حجز الطاولات وإشعارات الطلبات وفاتورة 80mm',
    ],
    featuresEn: [
      'Remove "Powered by Menu Plus" footer branding',
      'Up to 150 dishes with high-res photography',
      'Unlimited menu categories',
      'Smart discounts & Chef’s Special highlights',
      'Full custom menu background color & themes',
      'Table reservations, live alerts & 80mm receipts',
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
    featuresAr: [
      'إزالة عبارة «طُوّر بواسطة Menu Plus» من أسفل منيو مطعمك',
      'أصناف وتصنيفات غير محدودة بالكامل',
      'إضافة وإدارة حتى 15 مطعماً أو فرعاً من لوحة واحدة',
      'إحصائيات زيارات المنيو والطلبات والأصناف الأكثر طلباً',
      'أولوية قصوى في الدعم الفني وتجهيز المنيو',
    ],
    featuresEn: [
      'Remove "Powered by Menu Plus" footer branding',
      'Unlimited dishes & categories',
      'Add & manage up to 15 restaurants or branches',
      'Menu visits, orders & top-dish analytics',
      'Priority onboarding & technical support',
    ],
  },
];

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  phone?: string;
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

export type PrinterConnectionType = 'system' | 'usb' | 'serial';
export type PrinterPaperWidth = '80mm' | '58mm';

export interface PrinterConfig {
  registered: boolean;
  printerName: string;
  connectionType: PrinterConnectionType;
  paperWidth: PrinterPaperWidth;
  autoPrintNewOrders: boolean;
  autoCut: boolean;
  copies: number;
  headerNote?: string;
  footerNote?: string;
  usbVendorId?: number;
  usbProductId?: number;
  serialBaudRate?: number;
}

export type OrderAcceptanceMode = 'manual' | 'auto';

export interface Restaurant {
  id: string;
  ownerId: string;
  slug: string;
  name: string;
  nameEn: string;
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
  notes: string;
  status: ReservationStatus;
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
  subscribers: AdminSubscriberRow[];
  payments: AdminPaymentRow[];
}
