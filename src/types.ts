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
  maxTables: 2,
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
    maxCategories: 7,
    maxBranches: 1,
    maxTables: 5,
    featuresAr: [
      'إزالة عبارة «طُوّر بواسطة Menu Plus» من أسفل منيو مطعمك',
      'فتح تسجيل وربط طابعة كاشير واحدة (80mm / 58mm) + برنامج الطباعة التلقائي',
      'إضافة حتى 30 صنفاً و 7 أقسام مرتبة (تبقى محفوظة دائماً بدون حذف)',
      'باركود QR فوري قابل للطباعة وإدارة الأسعار والخصومات',
      'إدارة حتى 5 طاولات على مخطط الصالة التفاعلي + طلبات التوصيل والاستلام (فرع واحد)',
      'المساعد الذكي لإرشاد مطعمك وتخصيص الألوان والخريطة',
    ],
    featuresEn: [
      'Remove "Powered by Menu Plus" footer branding',
      'Unlock 1 cashier thermal printer (80mm/58mm) + Print Bridge auto-printing',
      'Up to 30 dishes & 7 ordered categories (permanently preserved)',
      'Instant printable QR code, dynamic pricing & discounts',
      'Up to 5 interactive floor-plan tables + delivery & pickup orders (1 branch)',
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
    maxCategories: 9,
    maxBranches: 3,
    maxTables: 7,
    featured: true,
    featuresAr: [
      'إزالة عبارة «طُوّر بواسطة Menu Plus» من أسفل منيو مطعمك',
      'فتح ربط أنظمة نقاط البيع العالمية POS (API / Webhook / الجسر المحلي / CSV-JSON)',
      'إضافة حتى 75 صنفاً و 9 أقسام مع صور متعددة وترتيب مرن للأقسام',
      'إدارة حتى 7 طاولات على مخطط الصالة التفاعلي مع فتح/إغلاق فوري وحجز بالمؤقت',
      'ربط عدة طابعات حرارية 80mm / 58mm وتوجيه أقسام المطبخ + محطة أندرويد QR',
      'خصومات ذكية، تنبيهات أطباق الشيف، وحتى 3 فروع + تتبع GPS للدلفري',
    ],
    featuresEn: [
      'Remove "Powered by Menu Plus" footer branding',
      'Unlock Universal POS Hub (Cloud API/Webhook, 2-Way Windows Bridge & CSV/JSON)',
      'Up to 75 dishes & 9 categories with multi-photo galleries & custom sort order',
      'Manage up to 7 interactive floor-plan tables with live open/close & timed reservations',
      'Multi-printer POS (80mm/58mm), kitchen department routing & Android QR station',
      'Chef’s Special badges, smart discounts, up to 3 branches & live GPS tracking',
    ],
  },
  {
    id: 'enterprise',
    nameAr: 'باقة الأعمال',
    nameEn: 'Enterprise Royal',
    audienceAr: 'للسلاسل والفنادق والمطاعم الكبرى (بلا حدود)',
    audienceEn: 'For restaurant groups & hospitality (Unlimited)',
    monthlyPrice: 19.99,
    annualPrice: 199.99,
    maxItems: -1,
    maxCategories: -1,
    maxBranches: 15,
    maxTables: -1,
    featuresAr: [
      'أقسام وأصناف وطاولات وحجوزات بلا حدود نهائياً (مفتوحة بالكامل خاصة في الاشتراك السنوي)',
      'إزالة عبارة «طُوّر بواسطة Menu Plus» من أسفل منيو مطعمك',
      'ربط مفتوح كامل لأنظمة الكاشير POS (API / Webhook / الجسر المحلي ثنائي الاتجاه)',
      'تعدد الطابعات الحرارية وتوزيع تلقائي حسب كل قسم (مشاوي / مقبلات / مشروبات / كاشير)',
      'إضافة وإدارة حتى 15 مطعماً أو فرعاً مع مشرفين وويتر متعددين وأولوية دعم قصوى',
    ],
    featuresEn: [
      'Unlimited categories, dishes & interactive tables (full unlimited access, ideal on Annual)',
      'Remove "Powered by Menu Plus" footer branding',
      'Full Universal POS Integration Hub (API/Webhook, 2-Way Windows Bridge & CSV/JSON)',
      'Multi-printer routing across kitchen, bar & cashier departments',
      'Up to 15 branches with multi-admin supervisors, analytics & priority onboarding',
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
  | 'hotel_lounge'
  | 'roastery_coffee'
  | 'perfume_shop'
  | 'gym_fitness'
  | 'salon_barber'
  | 'spa_massage'
  | 'ecommerce_store'
  | 'fashion_clothing'
  | 'shoes_accessories'
  | 'jewelry_watches'
  | 'electronics_mobiles'
  | 'organic_health'
  | 'pharmacy_care'
  | 'clinic_medical'
  | 'car_rental'
  | 'car_wash'
  | 'bookstore_stationery'
  | 'toys_games'
  | 'pet_store'
  | 'home_services'
  | 'flowers_gifts'
  | 'home_decor'
  | 'general_business';

export const BUSINESS_ACTIVITIES: ReadonlyArray<{
  id: BusinessActivityType;
  labelAr: string;
  labelEn: string;
  groupAr: string;
  groupEn: string;
}> = [
  { id: 'restaurant', labelAr: 'مطعم', labelEn: 'Restaurant', groupAr: 'الأغذية والضيافة', groupEn: 'Food & Hospitality' },
  { id: 'cafe', labelAr: 'كافيه / مقهى', labelEn: 'Café & Coffee Shop', groupAr: 'الأغذية والضيافة', groupEn: 'Food & Hospitality' },
  { id: 'fast_food', labelAr: 'وجبات سريعة وبرغر', labelEn: 'Fast Food & Burgers', groupAr: 'الأغذية والضيافة', groupEn: 'Food & Hospitality' },
  { id: 'grill_steakhouse', labelAr: 'مشويات وستيك هاوس', labelEn: 'Grill & Steakhouse', groupAr: 'الأغذية والضيافة', groupEn: 'Food & Hospitality' },
  { id: 'bakery_sweets', labelAr: 'مخبز وحلويات', labelEn: 'Bakery & Patisserie', groupAr: 'الأغذية والضيافة', groupEn: 'Food & Hospitality' },
  { id: 'roastery_coffee', labelAr: 'محمصة وقهوة مختصة', labelEn: 'Roastery & Specialty Coffee', groupAr: 'الأغذية والضيافة', groupEn: 'Food & Hospitality' },
  { id: 'cloud_kitchen', labelAr: 'مطبخ سحابي', labelEn: 'Cloud Kitchen', groupAr: 'الأغذية والضيافة', groupEn: 'Food & Hospitality' },
  { id: 'seafood', labelAr: 'مأكولات بحرية', labelEn: 'Seafood Restaurant', groupAr: 'الأغذية والضيافة', groupEn: 'Food & Hospitality' },
  { id: 'hotel_lounge', labelAr: 'فندق / ضيافة ولاونج', labelEn: 'Hotel & Hospitality', groupAr: 'الأغذية والضيافة', groupEn: 'Food & Hospitality' },
  { id: 'perfume_shop', labelAr: 'محل عطور وبخور', labelEn: 'Perfume & Fragrance Store', groupAr: 'التجزئة والأناقة', groupEn: 'Retail & Lifestyle' },
  { id: 'ecommerce_store', labelAr: 'متجر إلكتروني', labelEn: 'E-Commerce Store', groupAr: 'التجزئة والأناقة', groupEn: 'Retail & Lifestyle' },
  { id: 'fashion_clothing', labelAr: 'أزياء وملابس', labelEn: 'Fashion & Clothing', groupAr: 'التجزئة والأناقة', groupEn: 'Retail & Lifestyle' },
  { id: 'shoes_accessories', labelAr: 'أحذية وإكسسوارات', labelEn: 'Shoes & Accessories', groupAr: 'التجزئة والأناقة', groupEn: 'Retail & Lifestyle' },
  { id: 'jewelry_watches', labelAr: 'مجوهرات وساعات', labelEn: 'Jewelry & Watches', groupAr: 'التجزئة والأناقة', groupEn: 'Retail & Lifestyle' },
  { id: 'electronics_mobiles', labelAr: 'إلكترونيات وموبايلات', labelEn: 'Electronics & Mobiles', groupAr: 'التجزئة والأناقة', groupEn: 'Retail & Lifestyle' },
  { id: 'organic_health', labelAr: 'متجر عضوي وصحي', labelEn: 'Organic & Health Store', groupAr: 'التجزئة والأناقة', groupEn: 'Retail & Lifestyle' },
  { id: 'bookstore_stationery', labelAr: 'مكتبة وقرطاسية', labelEn: 'Bookstore & Stationery', groupAr: 'التجزئة والأناقة', groupEn: 'Retail & Lifestyle' },
  { id: 'toys_games', labelAr: 'متجر ألعاب', labelEn: 'Toys & Games Store', groupAr: 'التجزئة والأناقة', groupEn: 'Retail & Lifestyle' },
  { id: 'pet_store', labelAr: 'متجر حيوانات أليفة', labelEn: 'Pet Store & Supplies', groupAr: 'التجزئة والأناقة', groupEn: 'Retail & Lifestyle' },
  { id: 'flowers_gifts', labelAr: 'زهور وهدايا', labelEn: 'Flowers & Gifts', groupAr: 'التجزئة والأناقة', groupEn: 'Retail & Lifestyle' },
  { id: 'home_decor', labelAr: 'ديكور ومفروشات', labelEn: 'Home Decor & Furniture', groupAr: 'التجزئة والأناقة', groupEn: 'Retail & Lifestyle' },
  { id: 'gym_fitness', labelAr: 'نادي رياضي / جيم', labelEn: 'Gym & Fitness Club', groupAr: 'اللياقة والصحة والجمال', groupEn: 'Fitness, Beauty & Health' },
  { id: 'salon_barber', labelAr: 'صالون تجميل وحلاقة', labelEn: 'Beauty Salon & Barbershop', groupAr: 'اللياقة والصحة والجمال', groupEn: 'Fitness, Beauty & Health' },
  { id: 'spa_massage', labelAr: 'سبا ومساج', labelEn: 'Spa & Massage Center', groupAr: 'اللياقة والصحة والجمال', groupEn: 'Fitness, Beauty & Health' },
  { id: 'pharmacy_care', labelAr: 'صيدلية / عناية شخصية', labelEn: 'Pharmacy & Personal Care', groupAr: 'اللياقة والصحة والجمال', groupEn: 'Fitness, Beauty & Health' },
  { id: 'clinic_medical', labelAr: 'عيادة / مركز طبي', labelEn: 'Clinic & Medical Center', groupAr: 'اللياقة والصحة والجمال', groupEn: 'Fitness, Beauty & Health' },
  { id: 'car_rental', labelAr: 'تأجير سيارات', labelEn: 'Car Rental', groupAr: 'السيارات والخدمات', groupEn: 'Automotive & Services' },
  { id: 'car_wash', labelAr: 'مغسلة سيارات', labelEn: 'Car Wash & Detailing', groupAr: 'السيارات والخدمات', groupEn: 'Automotive & Services' },
  { id: 'home_services', labelAr: 'خدمات منزلية وصيانة', labelEn: 'Home Services & Maintenance', groupAr: 'السيارات والخدمات', groupEn: 'Automotive & Services' },
  { id: 'general_business', labelAr: 'نشاط تجاري عام', labelEn: 'General Business', groupAr: 'عام', groupEn: 'General' },
];

export { COUNTRY_DIAL_CODES, type CountryDialCode } from './data/countryDialCodes.ts';

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  phone?: string;
  businessType?: BusinessActivityType;
  firebaseUid?: string;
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
export type PrinterFontSize = 'small' | 'medium' | 'large';
export type PrinterTriggerMode = 'on_create' | 'on_accept' | 'manual';
export type CashierPrintMode = 'auto_on_accept' | 'manual_click';
export type PrinterTicketMode = 'customer' | 'kitchen';

export interface PrinterConfig {
  id?: string;
  registered: boolean;
  printerName: string;
  connectionType: PrinterConnectionType;
  paperWidth: PrinterPaperWidth;
  fontSize?: PrinterFontSize;
  autoPrintNewOrders: boolean;
  autoCut: boolean;
  copies: number;
  isPrimary?: boolean;
  categoryIds?: string[];
  orderTypes?: Array<'delivery' | 'pickup' | 'dine_in'>;
  printTrigger?: PrinterTriggerMode;
  cashierPrintMode?: CashierPrintMode;
  headerNote?: string;
  footerNote?: string;
  showHeaderNote?: boolean;
  showFooterNote?: boolean;
  showRestaurantPhone?: boolean;
  showRestaurantAddress?: boolean;
  showCustomerPhone?: boolean;
  showOrderBarcode?: boolean;
  showItemPrices?: boolean;
  showRestaurantLogo?: boolean;
  ticketMode?: PrinterTicketMode;
  ipAddress?: string;
  port?: number;
  useLocalBridge?: boolean;
  bridgeUrl?: string;
  usbVendorId?: number;
  usbProductId?: number;
  serialBaudRate?: number;
}

export type PosConnectionMode = 'webhook_api' | 'local_bridge' | 'file_sync';
export type PosSyncStatus = 'success' | 'failed' | 'pending';
export type PosSyncEventType =
  | 'order.created'
  | 'order.confirmed'
  | 'order.updated'
  | 'order.status'
  | 'order.cancelled'
  | 'invoice.issued'
  | 'menu.sync'
  | 'test.ping';

export interface PosSyncToggles {
  syncMenu: boolean;
  syncNewOrders: boolean;
  syncOrderStatusAndCancel: boolean;
  syncInvoicesAndPayments: boolean;
}

export interface PosConfig {
  posEnabled: boolean;
  mode: PosConnectionMode;
  webhookUrl?: string;
  apiKey: string;
  secretKey: string;
  syncToggles: PosSyncToggles;
  lastSyncAt?: string;
  updatedAt?: string;
}

export interface PosSyncLog {
  id: string;
  restaurantId: string;
  eventType: PosSyncEventType;
  direction: 'outbound' | 'inbound' | 'export' | 'import';
  refId?: string;
  refNumber?: string;
  status: PosSyncStatus;
  httpStatus?: number;
  errorMessage?: string;
  payloadSnapshot?: string;
  attempts: number;
  createdAt: string;
  lastAttemptAt: string;
  acknowledgedAt?: string;
}

export type KycVerificationStatus = 'unsubmitted' | 'pending' | 'verified';

export interface MerchantKycProfile {
  legalBusinessName?: string;
  registrationNumber?: string;
  taxNumber?: string;
  country?: string;
  city?: string;
  address?: string;
  ownerFullName?: string;
  contactEmail?: string;
  contactPhone?: string;
  verificationStatus?: KycVerificationStatus;
  submittedAt?: string;
  adminNote?: string;
}

export interface KitchenDepartment {
  id: string;
  name: string;
  nameEn: string;
  printerName: string;
  ipAddress?: string;
  port?: number;
  paperWidth: PrinterPaperWidth;
  copies: number;
  ticketMode: PrinterTicketMode;
  isCashier?: boolean;
  autoPrint: boolean;
  categoryIds: string[];
  enabled: boolean;
  sortOrder?: number;
}

export interface CloudPrintJobOrderMeta {
  fulfillmentType: FulfillmentType;
  tableNumber?: string;
  customerName: string;
  customerPhone?: string;
  paymentMethod?: PaymentMethod;
  deliveryLocation?: string;
  buildingName?: string;
  floorNumber?: string;
  apartmentNumber?: string;
  deliveryNotes?: string;
  subtotal?: number;
  totalDiscount?: number;
  deliveryFee?: number;
  grandTotal?: number;
  currency?: string;
  status?: OrderStatus;
  cancelledByName?: string;
  cancelledByRole?: CustomerOrder['cancelledByRole'];
  createdAt?: string;
}

export interface CloudPrintJob {
  id: string;
  restaurantId: string;
  printerId: string;
  printerName: string;
  departmentId?: string;
  departmentName?: string;
  ticketMode?: PrinterTicketMode;
  isCashier?: boolean;
  escposIsRaster?: boolean;
  ipAddress?: string;
  port?: number;
  paperWidth: PrinterPaperWidth;
  copies: number;
  orderId: string;
  orderNumber: string;
  receiptText: string;
  escposBase64: string;
  departmentItems?: OrderItemSnapshot[];
  orderMeta?: CloudPrintJobOrderMeta;
  status: 'queued' | 'pending' | 'sent' | 'printed' | 'failed';
  idempotencyKey?: string;
  isReprint?: boolean;
  target?: string;
  errorReason?: string;
  attempts?: number;
  createdAt: string;
  sentAt?: string;
  printedAt?: string;
  failedAt?: string;
}

export type OrderAcceptanceMode = 'manual' | 'auto';
export type OrderNumberMode = 'random' | 'sequential';

export interface Restaurant {
  id: string;
  ownerId: string;
  ownerFirebaseUid?: string;
  ownerName?: string;
  needsProfileSetup?: boolean;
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
  deliveryFee?: number;
  freeDelivery?: boolean;
  allowPickup?: boolean;
  allowDineIn?: boolean;
  allowCustomerReviews?: boolean;
  allowFoodQuestions?: boolean;
  orderAcceptanceMode?: OrderAcceptanceMode;
  printerConfig?: PrinterConfig;
  printers?: PrinterConfig[];
  kitchenDepartments?: KitchenDepartment[];
  printerPairingToken?: string;
  taxNumber?: string;
  orderCancellationCode?: string;
  orderNumberMode?: OrderNumberMode;
  nextOrderSeq?: number;
  posConfig?: PosConfig;
  kycProfile?: MerchantKycProfile;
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
  kitchenDepartmentId?: string;
  sortOrder: number;
  createdAt: string;
}

export interface MenuItem {
  id: string;
  restaurantId: string;
  categoryId: string;
  kitchenDepartmentId?: string;
  name: string;
  nameEn: string;
  description: string;
  descriptionEn?: string;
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
  cookingMethodEn?: string;
  posExternalId?: string;
  posUpdatedAt?: string;
  sortOrder?: number;
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  userId: string;
  restaurantId: string;
  planId: PlanId;
  billingCycle: BillingCycle;
  amount: number;
  originalAmount?: number;
  discountPercent?: number;
  promoCode?: string;
  currency: string;
  provider: 'paypal' | 'preview_sandbox';
  paypalOrderId: string;
  status: 'completed' | 'pending' | 'refunded' | 'failed';
  createdAt: string;
}

export interface PromoCode {
  id: string;
  code: string;
  discountPercent: number;
  active: boolean;
  note?: string;
  maxUses?: number | null;
  usedCount: number;
  expiresAt?: string | null;
  createdAt: string;
}

export interface PublicPlatformConfig {
  whatsappChannelUrl: string;
  supportWhatsAppNumber?: string;
  instagramUrl: string;
  facebookUrl?: string;
  tiktokUrl?: string;
  paypalClientId: string;
  paypalMode: 'sandbox' | 'live';
  paypalSecretConfigured: boolean;
  paypalDetached?: boolean;
  mapsDetached?: boolean;
  geminiConfigured?: boolean;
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
export type TableShape = 'rectangle' | 'circle';

export interface RestaurantTable {
  id: string;
  restaurantId: string;
  tableNumber: string;
  chairs: number;
  tableType: TableType;
  shape?: TableShape;
  posX?: number; // 0-100 percentage on floor plan canvas
  posY?: number; // 0-100 percentage on floor plan canvas
  status: TableStatus;
  manualOccupied?: boolean;
  occupiedAt?: string | null;
  currentOrderIds?: string[];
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
  kitchenDepartmentId?: string;
  name: string;
  nameEn: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  finalUnitPrice: number;
  lineTotal: number;
  notes?: string;
}

export type PaymentMethod = 'cash' | 'card_pos';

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
  floorNumber?: string;
  apartmentNumber?: string;
  paymentMethod?: PaymentMethod;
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
  updatedAt?: string;
  acceptedAt?: string;
  outForDeliveryAt?: string;
  completedAt?: string;
  cancelledAt?: string;
  cancelledByName?: string;
  cancelledByRole?: 'owner' | 'supervisor' | 'customer' | 'pos_cashier';
  invoiceNumber?: string;
  posExternalOrderId?: string;
  posSyncStatus?: 'synced' | 'pending' | 'failed' | 'not_configured';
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

export interface RestaurantDriver {
  id: string;
  restaurantId: string;
  name: string;
  phone: string;
  active: boolean;
  createdAt: string;
}

export interface CustomerReview {
  id: string;
  restaurantId: string;
  customerName: string;
  rating: number;
  comment: string;
  ownerReply?: string;
  repliedAt?: string;
  visible: boolean;
  createdAt: string;
}

export interface FoodFaqItem {
  id: string;
  restaurantId: string;
  question: string;
  answer: string;
  customerName?: string;
  source: 'owner' | 'customer';
  answered: boolean;
  visible: boolean;
  createdAt: string;
  answeredAt?: string;
}

export interface RestaurantNotification {
  id: string;
  restaurantId: string;
  type: 'order' | 'reservation' | 'review' | 'question';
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
  kycStatus?: KycVerificationStatus;
  kycBusinessName?: string;
  createdAt: string;
}

export interface AdminPaymentRow extends PaymentRecord {
  restaurantName: string;
  ownerName: string;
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
  promoCodes?: PromoCode[];
}
