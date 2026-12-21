import type { BusinessActivityType } from '../types.ts';

export interface BusinessCategoryLocale {
  id: BusinessActivityType;
  /** True only for food/beverage sectors (enables kitchen departments & food wording) */
  isFoodBusiness: boolean;
  /** True when table/reservation/booking tab makes sense */
  showBookingsTab: boolean;
  /** True when dish-specific controls (kitchen routing, calories, dine-in table) apply */
  showKitchenDepartments: boolean;

  labelAr: string;
  labelEn: string;

  /** Dashboard top branding & breadcrumbs */
  dashboardTitleAr: string;
  dashboardTitleEn: string;
  homeBreadcrumbAr: string;
  homeBreadcrumbEn: string;

  /** Entity wording (used in settings, top bar, dropdowns, modals) */
  entitySingularAr: string;
  entitySingularEn: string;
  addEntityAr: string;
  addEntityEn: string;
  entityNameArLabel: string;
  entityNameEnLabel: string;
  entityLogoLabelAr: string;
  entityLogoLabelEn: string;
  entityPhoneLabelAr: string;
  entityPhoneLabelEn: string;
  entityWhatsappLabelAr: string;
  entityWhatsappLabelEn: string;
  aboutDescAr: string;
  aboutDescEn: string;
  hoursDescAr: string;
  hoursDescEn: string;
  appearanceDescAr: string;
  appearanceDescEn: string;
  orderSettingsDescAr: string;
  orderSettingsDescEn: string;
  basicsDescAr: string;
  basicsDescEn: string;
  socialLocationTitleAr: string;
  socialLocationTitleEn: string;
  socialLocationDescAr: string;
  socialLocationDescEn: string;
  printerSettingsDescAr: string;
  printerSettingsDescEn: string;

  /** Header & search */
  searchPlaceholderAr: string;
  searchPlaceholderEn: string;
  previewMenuAr: string;
  previewMenuEn: string;

  /** Sidebar & tab labels */
  catalogGroupAr: string;
  catalogGroupEn: string;
  ordersTabAr: string;
  ordersTabEn: string;
  ordersBreadcrumbAr: string;
  ordersBreadcrumbEn: string;
  catalogTabAr: string;
  catalogTabEn: string;
  catalogBreadcrumbAr: string;
  catalogBreadcrumbEn: string;
  qrTabAr: string;
  qrTabEn: string;
  bookingsTabAr: string;
  bookingsTabEn: string;
  bookingsBreadcrumbAr: string;
  bookingsBreadcrumbEn: string;
  reviewsTabAr: string;
  reviewsTabEn: string;
  customersAr: string;
  customersEn: string;

  /** Items & categories counters */
  itemPluralAr: string;
  itemPluralEn: string;
  categoryPluralAr: string;
  categoryPluralEn: string;

  /** Fulfillment labels */
  pickupLabelAr: string;
  pickupLabelEn: string;
  deliveryLabelAr: string;
  deliveryLabelEn: string;
  inBranchLabelAr: string;
  inBranchLabelEn: string;

  /** Reviews & FAQ dashboard tab */
  reviewsDashTitleAr: string;
  reviewsDashTitleEn: string;
  reviewsDashSubtitleAr: string;
  reviewsDashSubtitleEn: string;
  pendingQuestionsTitleAr: string;
  pendingQuestionsTitleEn: string;
  publishedFaqsLabelAr: string;
  publishedFaqsLabelEn: string;

  /** Printers tab department wording */
  printerDeptsHeadingAr: string;
  printerDeptsHeadingEn: string;
  printerDeptsHintAr: string;
  printerDeptsHintEn: string;
  printerDispatchBtnAr: string;
  printerDispatchBtnEn: string;

  /** Public menu / catalog footer, hero & forms */
  publicHeaderBadgeEn: string;
  publicPrimarySwitchAr: string;
  publicPrimarySwitchEn: string;
  publicBookingSwitchAr: string;
  publicBookingSwitchEn: string;
  publicSearchPlaceholderAr: string;
  publicSearchPlaceholderEn: string;
  publicReviewsTitleAr: string;
  publicReviewsTitleEn: string;
  publicReviewsSubtitleAr: string;
  publicReviewsSubtitleEn: string;
  publicReviewsEmptyAr: string;
  publicReviewsEmptyEn: string;
  publicReviewCommentPlaceholderAr: string;
  publicReviewCommentPlaceholderEn: string;
  publicReviewSuccessAr: string;
  publicReviewSuccessEn: string;
  publicFaqTitleAr: string;
  publicFaqTitleEn: string;
  publicFaqSubtitleAr: string;
  publicFaqSubtitleEn: string;
  publicFaqEmptyAr: string;
  publicFaqEmptyEn: string;
  publicAskTitleAr: string;
  publicAskTitleEn: string;
  publicAskPlaceholderAr: string;
  publicAskPlaceholderEn: string;
  publicAskButtonAr: string;
  publicAskButtonEn: string;
  publicAskSuccessAr: string;
  publicAskSuccessEn: string;
  publicReminderSentAr: string;
  publicReminderSentEn: string;
  publicNotFoundAr: string;
  publicNotFoundEn: string;

  /** Unified dynamic public contact, GPS, WhatsApp, QR & tracking strings */
  openMapLabelAr: string;
  openMapLabelEn: string;
  contactFollowTitleAr: string;
  contactFollowTitleEn: string;
  whatsappBtnAr: string;
  whatsappBtnEn: string;
  whatsappChatTitleAr: string;
  whatsappChatTitleEn: string;
  remindEntityAr: string;
  remindEntityEn: string;
  qrHeadingAr: string;
  qrHeadingEn: string;
  qrSubtitleAr: string;
  qrSubtitleEn: string;
  driverLabelAr: string;
  driverLabelEn: string;
  menuNounAr: string;
  menuNounEn: string;
}

interface SectorSeed {
  id: BusinessActivityType;
  labelAr: string;
  labelEn: string;
  isFoodBusiness?: boolean;
  showBookingsTab?: boolean;
  showKitchenDepartments?: boolean;
  dashboardTitleAr: string;
  dashboardTitleEn: string;
  entitySingularAr: string;
  entitySingularEn: string;
  addEntityAr?: string;
  addEntityEn?: string;
  ordersTabAr?: string;
  ordersTabEn?: string;
  catalogTabAr: string;
  catalogTabEn: string;
  catalogGroupAr?: string;
  catalogGroupEn?: string;
  bookingsTabAr?: string;
  bookingsTabEn?: string;
  reviewsTabAr: string;
  reviewsTabEn: string;
  itemPluralAr: string;
  itemPluralEn: string;
  categoryPluralAr?: string;
  categoryPluralEn?: string;
  previewMenuAr?: string;
  previewMenuEn?: string;
  publicHeaderBadgeEn: string;
  publicSearchAr: string;
  publicSearchEn: string;
  publicPrimarySwitchAr: string;
  publicPrimarySwitchEn: string;
  publicBookingSwitchAr?: string;
  publicBookingSwitchEn?: string;
  pickupLabelAr?: string;
  pickupLabelEn?: string;
  inBranchLabelAr?: string;
  inBranchLabelEn?: string;
  reviewsSubtitleAr: string;
  reviewsSubtitleEn: string;
  reviewPlaceholderAr: string;
  reviewPlaceholderEn: string;
  faqTitleAr: string;
  faqTitleEn: string;
  faqSubtitleAr: string;
  faqSubtitleEn: string;
  askTitleAr: string;
  askTitleEn: string;
  askPlaceholderAr: string;
  askPlaceholderEn: string;
  askButtonAr: string;
  askButtonEn: string;
  printerDeptsHeadingAr?: string;
  printerDeptsHeadingEn?: string;
  printerDispatchBtnAr?: string;
  printerDispatchBtnEn?: string;
}

function buildLocale(s: SectorSeed): BusinessCategoryLocale {
  const isFood = Boolean(s.isFoodBusiness);
  const showKitchen = s.showKitchenDepartments ?? isFood;
  const showBookings = s.showBookingsTab ?? true;
  const catalogGroupAr = s.catalogGroupAr || (isFood ? 'القائمة' : 'المنتجات والخدمات');
  const catalogGroupEn = s.catalogGroupEn || (isFood ? 'Menu' : 'Catalog & Services');
  const ordersTabAr = s.ordersTabAr || 'الطلبات والفواتير';
  const ordersTabEn = s.ordersTabEn || 'Orders & Invoices';
  const bookingsTabAr = s.bookingsTabAr || (isFood ? 'إدارة الطاولات' : 'الحجوزات والمواعيد');
  const bookingsTabEn = s.bookingsTabEn || (isFood ? 'Tables & Bookings' : 'Bookings & Appointments');
  const categoryPluralAr = s.categoryPluralAr || 'الأقسام';
  const categoryPluralEn = s.categoryPluralEn || 'Categories';
  const previewMenuAr = s.previewMenuAr || (isFood ? 'معاينة المنيو' : 'معاينة الكتالوج');
  const previewMenuEn = s.previewMenuEn || (isFood ? 'Preview Menu' : 'Preview Store');
  const pickupLabelAr = s.pickupLabelAr || `استلام من ${s.entitySingularAr}`;
  const pickupLabelEn = s.pickupLabelEn || 'Pickup';
  const inBranchLabelAr = s.inBranchLabelAr || (isFood ? 'على الطاولة' : 'داخل الفرع');
  const inBranchLabelEn = s.inBranchLabelEn || (isFood ? 'Dine-In' : 'In-Store');
  const addEntityAr = s.addEntityAr || `إضافة ${s.entitySingularAr} / فرع جديد`;
  const addEntityEn = s.addEntityEn || `Add New ${s.entitySingularEn}`;

  return {
    id: s.id,
    isFoodBusiness: isFood,
    showBookingsTab: showBookings,
    showKitchenDepartments: showKitchen,
    labelAr: s.labelAr,
    labelEn: s.labelEn,
    dashboardTitleAr: s.dashboardTitleAr,
    dashboardTitleEn: s.dashboardTitleEn,
    homeBreadcrumbAr: s.dashboardTitleAr,
    homeBreadcrumbEn: s.dashboardTitleEn,
    entitySingularAr: s.entitySingularAr,
    entitySingularEn: s.entitySingularEn,
    addEntityAr,
    addEntityEn,
    entityNameArLabel: `اسم ${s.entitySingularAr} (بالعربية)`,
    entityNameEnLabel: `${s.entitySingularEn} Name (EN)`,
    entityLogoLabelAr: `شعار ${s.entitySingularAr} (Logo)`,
    entityLogoLabelEn: `${s.entitySingularEn} Logo`,
    entityPhoneLabelAr: `رقم الاتصال الهاتفي (${s.entitySingularAr})`,
    entityPhoneLabelEn: `${s.entitySingularEn} Contact Phone`,
    entityWhatsappLabelAr: `رقم واتساب ${s.entitySingularAr} (لتواصل العملاء)`,
    entityWhatsappLabelEn: `${s.entitySingularEn} WhatsApp (Optional Chat)`,
    aboutDescAr: `عرّف زوارك على ${s.entitySingularAr} بصورة ونبذة مختصرة.`,
    aboutDescEn: `Introduce your ${s.entitySingularEn.toLowerCase()} story to visitors.`,
    hoursDescAr: `مواعيد الفتح والإغلاق لكل يوم كما تظهر لعملاء ${s.entitySingularAr}.`,
    hoursDescEn: 'Opening and closing hours displayed to customers.',
    appearanceDescAr: `نمط الواجهة، لون خلفية الصفحة الخاصة بـ${s.entitySingularAr}، وألوان الأزرار والعلامة التجارية.`,
    appearanceDescEn: 'Page background color picker, accent palette, and visual theme.',
    orderSettingsDescAr: `التوصيل، ${pickupLabelAr}، وخيارات ${inBranchLabelAr}.`,
    orderSettingsDescEn: `Delivery, ${pickupLabelEn.toLowerCase()}, and ${inBranchLabelEn.toLowerCase()} ordering.`,
    basicsDescAr: `نوع النشاط، الاسم، الشعار، موقع ${s.entitySingularAr} على الخريطة، السوشيال ميديا، الواتساب، والعملة.`,
    basicsDescEn: 'Business type, name, logo, map pin, social links, WhatsApp & currency.',
    socialLocationTitleAr: `قنوات التواصل وموقع ${s.entitySingularAr}`,
    socialLocationTitleEn: 'Social Channels & Location',
    socialLocationDescAr: `روابط إنستغرام وتيك توك وفيسبوك وتليجرام مع تحديد عنوان ${s.entitySingularAr} على الخريطة.`,
    socialLocationDescEn: `Social media channels plus ${s.entitySingularEn.toLowerCase()} address and GPS map pin.`,
    printerSettingsDescAr: showKitchen
      ? 'تسجيل الطابعات وإعداد الطباعة التلقائية لفواتير الطلبات 80mm وأقسام المطبخ.'
      : 'تسجيل الطابعات الحرارية 80mm / 58mm وتوجيه الفواتير لنقاط الطباعة والتغليف.',
    printerSettingsDescEn: showKitchen
      ? 'Configure 80mm thermal POS receipts & kitchen department printers.'
      : 'Configure 80mm/58mm thermal receipt printers & station routing.',
    searchPlaceholderAr: `ابحث عن طلب، ${s.itemPluralAr}، قسم...`,
    searchPlaceholderEn: `Search order, ${s.itemPluralEn.toLowerCase()}, category...`,
    previewMenuAr,
    previewMenuEn,
    catalogGroupAr,
    catalogGroupEn,
    ordersTabAr,
    ordersTabEn,
    ordersBreadcrumbAr: `${s.dashboardTitleAr} / ${ordersTabAr}`,
    ordersBreadcrumbEn: `${s.dashboardTitleEn} / ${ordersTabEn}`,
    catalogTabAr: s.catalogTabAr,
    catalogTabEn: s.catalogTabEn,
    catalogBreadcrumbAr: `${s.dashboardTitleAr} / ${s.catalogTabAr}`,
    catalogBreadcrumbEn: `${s.dashboardTitleEn} / ${s.catalogTabEn}`,
    qrTabAr: isFood ? 'كود QR ورابط المنيو' : 'كود QR ورابط الصفحة',
    qrTabEn: isFood ? 'QR & Menu Link' : 'QR & Public Link',
    bookingsTabAr,
    bookingsTabEn,
    bookingsBreadcrumbAr: `${s.dashboardTitleAr} / ${bookingsTabAr}`,
    bookingsBreadcrumbEn: `${s.dashboardTitleEn} / ${bookingsTabEn}`,
    reviewsTabAr: s.reviewsTabAr,
    reviewsTabEn: s.reviewsTabEn,
    customersAr: 'العملاء',
    customersEn: 'Customers',
    itemPluralAr: s.itemPluralAr,
    itemPluralEn: s.itemPluralEn,
    categoryPluralAr,
    categoryPluralEn,
    pickupLabelAr,
    pickupLabelEn,
    deliveryLabelAr: 'توصيل للموقع',
    deliveryLabelEn: 'Delivery',
    inBranchLabelAr,
    inBranchLabelEn,
    reviewsDashTitleAr: `${s.reviewsTabAr} والأسئلة الشائعة`,
    reviewsDashTitleEn: `${s.reviewsTabEn} & FAQs`,
    reviewsDashSubtitleAr: `كل تقييم أو سؤال يكتبه العميل أسفل صفحة ${s.entitySingularAr} يظهر هنا فوراً للرد عليه أو نشره.`,
    reviewsDashSubtitleEn: `Every review or question submitted on your ${s.entitySingularEn.toLowerCase()} page appears here.`,
    pendingQuestionsTitleAr: `أسئلة جديدة من العملاء (${s.entitySingularAr})`,
    pendingQuestionsTitleEn: 'New Customer Questions',
    publishedFaqsLabelAr: 'الأسئلة المنشورة بالصفحة',
    publishedFaqsLabelEn: 'Published FAQs',
    printerDeptsHeadingAr: s.printerDeptsHeadingAr || (showKitchen ? 'أقسام المطبخ والتجهيز' : 'أقسام ونقاط الطباعة'),
    printerDeptsHeadingEn: s.printerDeptsHeadingEn || (showKitchen ? 'Kitchen Departments' : 'Print Stations & Departments'),
    printerDeptsHintAr: showKitchen
      ? 'وزّع كل صنف على قسمه (مشاوي، شاورما، فرن، مشروبات...) ليُطبع بدون أسعار بضغطة واحدة.'
      : 'وزّع الأصناف على نقاط التجهيز أو التغليف أو المخزن لتُطبع تذاكر التجهيز عبر IP:9100.',
    printerDeptsHintEn: showKitchen
      ? 'Route items to kitchen stations (grill, oven, drinks...) with price-free tickets.'
      : 'Route items to fulfillment or packaging stations via IP:9100.',
    printerDispatchBtnAr: s.printerDispatchBtnAr || (showKitchen ? 'طباعة أقسام المطبخ' : 'طباعة نقاط التجهيز'),
    printerDispatchBtnEn: s.printerDispatchBtnEn || (showKitchen ? 'Print Kitchen Tickets' : 'Print Station Tickets'),
    publicHeaderBadgeEn: s.publicHeaderBadgeEn,
    publicPrimarySwitchAr: s.publicPrimarySwitchAr,
    publicPrimarySwitchEn: s.publicPrimarySwitchEn,
    publicBookingSwitchAr: s.publicBookingSwitchAr || (isFood ? 'حجز طاولة' : 'حجز موعد'),
    publicBookingSwitchEn: s.publicBookingSwitchEn || (isFood ? 'Reserve Table' : 'Book Now'),
    publicSearchPlaceholderAr: s.publicSearchAr,
    publicSearchPlaceholderEn: s.publicSearchEn,
    publicReviewsTitleAr: s.reviewsTabAr,
    publicReviewsTitleEn: s.reviewsTabEn,
    publicReviewsSubtitleAr: s.reviewsSubtitleAr,
    publicReviewsSubtitleEn: s.reviewsSubtitleEn,
    publicReviewsEmptyAr: `كن أول من يضيف تقييمه لـ${s.entitySingularAr}.`,
    publicReviewsEmptyEn: `Be the first to review this ${s.entitySingularEn.toLowerCase()}.`,
    publicReviewCommentPlaceholderAr: s.reviewPlaceholderAr,
    publicReviewCommentPlaceholderEn: s.reviewPlaceholderEn,
    publicReviewSuccessAr: `شكراً لك! تم نشر تقييمك وإرساله مباشرة إلى إدارة ${s.entitySingularAr}.`,
    publicReviewSuccessEn: `Thank you! Your review has been published to ${s.entitySingularEn.toLowerCase()} management.`,
    publicFaqTitleAr: s.faqTitleAr,
    publicFaqTitleEn: s.faqTitleEn,
    publicFaqSubtitleAr: s.faqSubtitleAr,
    publicFaqSubtitleEn: s.faqSubtitleEn,
    publicFaqEmptyAr: `لديك استفسار؟ أرسل سؤالك أدناه وسيرد عليك فريق ${s.entitySingularAr}.`,
    publicFaqEmptyEn: 'Have a question? Ask below and our team will reply!',
    publicAskTitleAr: s.askTitleAr,
    publicAskTitleEn: s.askTitleEn,
    publicAskPlaceholderAr: s.askPlaceholderAr,
    publicAskPlaceholderEn: s.askPlaceholderEn,
    publicAskButtonAr: s.askButtonAr,
    publicAskButtonEn: s.askButtonEn,
    publicAskSuccessAr: `تم إرسال سؤالك إلى لوحة ${s.entitySingularAr} بنجاح، وسيظهر هنا فور الرد عليه.`,
    publicAskSuccessEn: `Your question was sent to ${s.entitySingularEn.toLowerCase()} management and will appear here once answered.`,
    publicReminderSentAr: `تم إرسال تذكير الطلب إلى لوحة ${s.entitySingularAr}.`,
    publicReminderSentEn: `Order reminder sent to ${s.entitySingularEn.toLowerCase()} dashboard.`,
    publicNotFoundAr: `يرجى التأكد من الرابط أو مسح رمز QR الخاص بـ${s.entitySingularAr}.`,
    publicNotFoundEn: 'Please verify the link or scan the QR code again.',
    openMapLabelAr: `فتح موقع ${s.entitySingularAr} على الخريطة (GPS)`,
    openMapLabelEn: `Open ${s.entitySingularEn} on Maps (GPS)`,
    contactFollowTitleAr: `للتواصل مع ${s.entitySingularAr} ومتابعة حساباتنا`,
    contactFollowTitleEn: `Contact ${s.entitySingularEn} & Follow Us`,
    whatsappBtnAr: `واتساب ${s.entitySingularAr} (للتواصل)`,
    whatsappBtnEn: `${s.entitySingularEn} WhatsApp`,
    whatsappChatTitleAr: `واتساب ${s.entitySingularAr} للاستفسار والتواصل (اختياري)`,
    whatsappChatTitleEn: `Optional ${s.entitySingularEn} Chat (WhatsApp)`,
    remindEntityAr: `تذكير ${s.entitySingularAr}`,
    remindEntityEn: `Remind ${s.entitySingularEn}`,
    qrHeadingAr: isFood ? 'باركود المنيو للطلب والمشاركة' : 'باركود الصفحة للطلب والمشاركة',
    qrHeadingEn: isFood ? 'Menu QR Code' : 'Catalog QR Code',
    qrSubtitleAr: `امسح باركود ${isFood ? 'المنيو' : 'الصفحة'} أو شارك الرابط للوصول السريع إلى ${s.catalogTabAr} والطلب مباشرة.`,
    qrSubtitleEn: `Scan the QR code or share the link to browse ${s.catalogTabEn.toLowerCase()} and order directly.`,
    driverLabelAr: `مندوب ${s.entitySingularAr}`,
    driverLabelEn: `${s.entitySingularEn} Courier`,
    menuNounAr: isFood ? 'المنيو' : 'الكتالوج',
    menuNounEn: isFood ? 'Menu' : 'Catalog',
  };
}

const FOOD_DEFAULT = (
  id: BusinessActivityType,
  labelAr: string,
  labelEn: string,
  dashboardTitleAr: string,
  dashboardTitleEn: string,
  entitySingularAr: string,
  entitySingularEn: string
): BusinessCategoryLocale =>
  buildLocale({
    id,
    labelAr,
    labelEn,
    isFoodBusiness: true,
    showBookingsTab: true,
    showKitchenDepartments: true,
    dashboardTitleAr,
    dashboardTitleEn,
    entitySingularAr,
    entitySingularEn,
    catalogTabAr: 'العناصر والأقسام',
    catalogTabEn: 'Dishes & Categories',
    reviewsTabAr: 'تقييمات العملاء وأسئلة الأكل',
    reviewsTabEn: 'Reviews & Food FAQs',
    itemPluralAr: 'أصناف',
    itemPluralEn: 'dishes',
    publicHeaderBadgeEn: 'Menu Plus Digital Menu',
    publicSearchAr: 'ابحث عن طبق...',
    publicSearchEn: 'Search dishes...',
    publicPrimarySwitchAr: 'قائمة الطعام والطلب',
    publicPrimarySwitchEn: 'Menu & Order',
    reviewsSubtitleAr: 'آراء الضيوف في جودة الطعام والخدمة.',
    reviewsSubtitleEn: 'Guest reviews on food quality and service.',
    reviewPlaceholderAr: 'اكتب رأيك في الأكل والخدمة...',
    reviewPlaceholderEn: 'Write your comment about food & service...',
    faqTitleAr: 'أسئلة شائعة حول الأكل',
    faqTitleEn: 'Food FAQs & Dish Questions',
    faqSubtitleAr: 'إجابات حول المكونات والحلال والحساسية، أو أرسل سؤالك مباشرة للمطبخ.',
    faqSubtitleEn: 'Answers about ingredients, dietary options, or ask the kitchen directly.',
    askTitleAr: `هل لديك سؤال حول الأكل؟ اسأل ${entitySingularAr}`,
    askTitleEn: 'Ask About Our Food',
    askPlaceholderAr: 'مثال: هل تتوفر خيارات خالية من الغلوتين أو المكسرات؟',
    askPlaceholderEn: 'e.g. Do you offer gluten-free or nut-free options?',
    askButtonAr: `إرسال السؤال لـ${entitySingularAr}`,
    askButtonEn: 'Send Food Question',
  });

export const BUSINESS_CATEGORY_LABELS: Record<BusinessActivityType, BusinessCategoryLocale> = {
  // === Food & Hospitality ===
  restaurant: FOOD_DEFAULT('restaurant', 'مطعم', 'Restaurant', 'لوحة المطعم', 'Restaurant Dashboard', 'المطعم', 'Restaurant'),
  cafe: FOOD_DEFAULT('cafe', 'كافيه / مقهى', 'Café & Coffee Shop', 'لوحة الكافيه', 'Café Dashboard', 'الكافيه', 'Café'),
  fast_food: FOOD_DEFAULT('fast_food', 'وجبات سريعة وبرغر', 'Fast Food & Burgers', 'لوحة الوجبات السريعة', 'Fast Food Dashboard', 'المطعم', 'Fast Food'),
  grill_steakhouse: FOOD_DEFAULT('grill_steakhouse', 'مشويات وستيك هاوس', 'Grill & Steakhouse', 'لوحة المشويات', 'Steakhouse Dashboard', 'المطعم', 'Steakhouse'),
  bakery_sweets: buildLocale({
    id: 'bakery_sweets',
    labelAr: 'مخبز وحلويات',
    labelEn: 'Bakery & Patisserie',
    isFoodBusiness: true,
    showBookingsTab: false,
    showKitchenDepartments: true,
    dashboardTitleAr: 'لوحة المخبز والحلويات',
    dashboardTitleEn: 'Bakery Dashboard',
    entitySingularAr: 'المخبز',
    entitySingularEn: 'Bakery',
    catalogTabAr: 'المخبوزات والحلويات',
    catalogTabEn: 'Bakery & Sweets',
    reviewsTabAr: 'تقييمات المخبوزات',
    reviewsTabEn: 'Bakery Reviews',
    itemPluralAr: 'منتجات',
    itemPluralEn: 'items',
    publicHeaderBadgeEn: 'Menu Plus Bakery',
    publicSearchAr: 'ابحث عن كيك أو مخبوزات...',
    publicSearchEn: 'Search cakes & pastries...',
    publicPrimarySwitchAr: 'القائمة والطلب',
    publicPrimarySwitchEn: 'Menu & Order',
    reviewsSubtitleAr: 'آراء العملاء في الطعم والطزاجة والتغليف.',
    reviewsSubtitleEn: 'Customer reviews on taste, freshness & packaging.',
    reviewPlaceholderAr: 'اكتب رأيك في الطعم وجودة المخبوزات والتغليف...',
    reviewPlaceholderEn: 'Share your feedback on taste, freshness & service...',
    faqTitleAr: 'أسئلة شائعة حول المخبوزات والطلبات',
    faqTitleEn: 'Bakery & Cake FAQs',
    faqSubtitleAr: 'إجابات حول الحشوات والمناسبات والحساسية أو أرسل سؤالك مباشرة.',
    faqSubtitleEn: 'Answers on fillings, custom cakes & allergens.',
    askTitleAr: 'اسأل عن الكيك والمخبوزات',
    askTitleEn: 'Ask About Our Bakery',
    askPlaceholderAr: 'مثال: هل يتوفر كيك حسب الطلب لمناسبة خاصة؟',
    askPlaceholderEn: 'e.g. Do you make custom birthday cakes?',
    askButtonAr: 'إرسال السؤال للمخبز',
    askButtonEn: 'Send Bakery Question',
  }),
  roastery_coffee: buildLocale({
    id: 'roastery_coffee',
    labelAr: 'محمصة وقهوة مختصة',
    labelEn: 'Roastery & Specialty Coffee',
    isFoodBusiness: true,
    showBookingsTab: false,
    showKitchenDepartments: true,
    dashboardTitleAr: 'لوحة المحمصة',
    dashboardTitleEn: 'Roastery Dashboard',
    entitySingularAr: 'المحمصة',
    entitySingularEn: 'Roastery',
    catalogTabAr: 'المحاصيل والقهوة',
    catalogTabEn: 'Beans & Drinks',
    reviewsTabAr: 'تقييمات القهوة والمحاصيل',
    reviewsTabEn: 'Coffee & Roast Reviews',
    itemPluralAr: 'محاصيل',
    itemPluralEn: 'roasts',
    publicHeaderBadgeEn: 'Menu Plus Roastery',
    publicSearchAr: 'ابحث عن محصول أو درجة تحميص...',
    publicSearchEn: 'Search beans or roast...',
    publicPrimarySwitchAr: 'المحاصيل والطلب',
    publicPrimarySwitchEn: 'Beans & Order',
    reviewsSubtitleAr: 'آراء العملاء في الإيحاءات والتحميص والطزاجة.',
    reviewsSubtitleEn: 'Customer reviews on flavor notes, roast & freshness.',
    reviewPlaceholderAr: 'اكتب رأيك في التحميص والإيحاءات وجودة القهوة...',
    reviewPlaceholderEn: 'Write your review on roast quality & tasting notes...',
    faqTitleAr: 'أسئلة شائعة حول القهوة والتحميص',
    faqTitleEn: 'Roastery FAQs',
    faqSubtitleAr: 'إجابات حول درجات الطحن والمنشأ وتاريخ التحميص.',
    faqSubtitleEn: 'Answers on grind sizes, origin & roast dates.',
    askTitleAr: 'اسأل عن المحاصيل والتحميص',
    askTitleEn: 'Ask About Our Beans',
    askPlaceholderAr: 'مثال: هل المحصول مناسب للإسبريسو أو التقطير؟',
    askPlaceholderEn: 'e.g. Is this roast suited for espresso or pour-over?',
    askButtonAr: 'إرسال السؤال للمحمصة',
    askButtonEn: 'Send Coffee Question',
  }),
  cloud_kitchen: FOOD_DEFAULT('cloud_kitchen', 'مطبخ سحابي', 'Cloud Kitchen', 'لوحة المطبخ السحابي', 'Cloud Kitchen Dashboard', 'المطبخ', 'Cloud Kitchen'),
  seafood: FOOD_DEFAULT('seafood', 'مأكولات بحرية', 'Seafood Restaurant', 'لوحة المأكولات البحرية', 'Seafood Dashboard', 'المطعم', 'Seafood Restaurant'),
  hotel_lounge: buildLocale({
    id: 'hotel_lounge',
    labelAr: 'فندق / ضيافة ولاونج',
    labelEn: 'Hotel & Hospitality',
    isFoodBusiness: true,
    showBookingsTab: true,
    showKitchenDepartments: true,
    dashboardTitleAr: 'لوحة الفندق والضيافة',
    dashboardTitleEn: 'Hospitality Dashboard',
    entitySingularAr: 'الفندق',
    entitySingularEn: 'Hotel',
    catalogTabAr: 'الخدمات والغرف والقائمة',
    catalogTabEn: 'Services & Dining',
    bookingsTabAr: 'الحجوزات والطاولات',
    bookingsTabEn: 'Reservations & Tables',
    reviewsTabAr: 'تقييمات النزلاء',
    reviewsTabEn: 'Guest Reviews',
    itemPluralAr: 'خدمات',
    itemPluralEn: 'offerings',
    publicHeaderBadgeEn: 'Menu Plus Hospitality',
    publicSearchAr: 'ابحث عن خدمة أو طلب...',
    publicSearchEn: 'Search services or items...',
    publicPrimarySwitchAr: 'الخدمات والطلبات',
    publicPrimarySwitchEn: 'Services & Orders',
    reviewsSubtitleAr: 'آراء النزلاء والضيوف في الإقامة والخدمة.',
    reviewsSubtitleEn: 'Guest reviews on stay and hospitality.',
    reviewPlaceholderAr: 'اكتب رأيك في الإقامة والضيافة والخدمة...',
    reviewPlaceholderEn: 'Share feedback on your stay and service...',
    faqTitleAr: 'أسئلة شائعة للنزلاء',
    faqTitleEn: 'Guest FAQs',
    faqSubtitleAr: 'إجابات حول أوقات الدخول والخروج وخدمات الضيافة.',
    faqSubtitleEn: 'Answers on check-in, amenities & guest services.',
    askTitleAr: 'اسأل فريق الضيافة',
    askTitleEn: 'Ask Hospitality Team',
    askPlaceholderAr: 'مثال: هل تتوفر خدمة الغرف على مدار الساعة؟',
    askPlaceholderEn: 'e.g. Is 24-hour room service available?',
    askButtonAr: 'إرسال الاستفسار',
    askButtonEn: 'Send Inquiry',
  }),

  // === Retail & Lifestyle ===
  perfume_shop: buildLocale({
    id: 'perfume_shop',
    labelAr: 'محل عطور وبخور',
    labelEn: 'Perfume & Fragrance Store',
    isFoodBusiness: false,
    showBookingsTab: false,
    showKitchenDepartments: false,
    dashboardTitleAr: 'لوحة العطور',
    dashboardTitleEn: 'Fragrance Dashboard',
    entitySingularAr: 'متجر العطور',
    entitySingularEn: 'Perfume Boutique',
    ordersTabAr: 'الطلبات والحجوزات',
    ordersTabEn: 'Orders & Reservations',
    catalogTabAr: 'العطور والتركيبات',
    catalogTabEn: 'Perfumes & Blends',
    catalogGroupAr: 'العطور والكتالوج',
    catalogGroupEn: 'Fragrances & Catalog',
    reviewsTabAr: 'تقييمات العطور',
    reviewsTabEn: 'Perfume Reviews',
    itemPluralAr: 'عطور',
    itemPluralEn: 'fragrances',
    previewMenuAr: 'معاينة كتالوج العطور',
    previewMenuEn: 'Preview Catalog',
    publicHeaderBadgeEn: 'Menu Plus Fragrance Catalog',
    publicSearchAr: 'ابحث عن عطر أو نفحة عطرية...',
    publicSearchEn: 'Search perfume or note...',
    publicPrimarySwitchAr: 'العطور والطلب',
    publicPrimarySwitchEn: 'Perfumes & Shop',
    publicBookingSwitchAr: 'حجز تجربة عطرية',
    publicBookingSwitchEn: 'Book Tasting',
    pickupLabelAr: 'استلام من المتجر',
    pickupLabelEn: 'Store Pickup',
    inBranchLabelAr: 'داخل المعرض',
    inBranchLabelEn: 'In Boutique',
    reviewsSubtitleAr: 'آراء العملاء في الثبات والفوحان والجودة والخدمة.',
    reviewsSubtitleEn: 'Customer reviews on longevity, sillage & quality.',
    reviewPlaceholderAr: 'اكتب رأيك في الثبات والفوحان والرائحة والتغليف...',
    reviewPlaceholderEn: 'Share your thoughts on longevity, sillage & scent...',
    faqTitleAr: 'أسئلة شائعة حول العطور',
    faqTitleEn: 'Fragrance FAQs',
    faqSubtitleAr: 'إجابات حول الثبات والفوحان والتركيبات والأحجام أو أرسل سؤالك مباشرة.',
    faqSubtitleEn: 'Answers about longevity, concentration, notes & bottle sizes.',
    askTitleAr: 'اسأل عن العطر',
    askTitleEn: 'Ask About This Perfume',
    askPlaceholderAr: 'مثال: ما هي درجة الثبات والفوحان؟ وهل يتوفر بحجم 100 مل؟',
    askPlaceholderEn: 'e.g. How long does it last and is a 100ml bottle available?',
    askButtonAr: 'إرسال السؤال عن العطر',
    askButtonEn: 'Ask Perfume Expert',
    printerDeptsHeadingAr: 'نقاط التجهيز والتغليف',
    printerDeptsHeadingEn: 'Packing & Dispatch Stations',
    printerDispatchBtnAr: 'طباعة أوامر التجهيز',
    printerDispatchBtnEn: 'Print Packing Slips',
  }),

  ecommerce_store: buildLocale({
    id: 'ecommerce_store',
    labelAr: 'متجر إلكتروني',
    labelEn: 'E-Commerce Store',
    isFoodBusiness: false,
    showBookingsTab: false,
    showKitchenDepartments: false,
    dashboardTitleAr: 'لوحة المتجر',
    dashboardTitleEn: 'Store Dashboard',
    entitySingularAr: 'المتجر',
    entitySingularEn: 'Store',
    catalogTabAr: 'المنتجات والأقسام',
    catalogTabEn: 'Products & Categories',
    reviewsTabAr: 'تقييمات المنتجات',
    reviewsTabEn: 'Product Reviews',
    itemPluralAr: 'منتجات',
    itemPluralEn: 'products',
    publicHeaderBadgeEn: 'Menu Plus Online Store',
    publicSearchAr: 'ابحث عن منتج...',
    publicSearchEn: 'Search products...',
    publicPrimarySwitchAr: 'المنتجات والطلب',
    publicPrimarySwitchEn: 'Shop Products',
    reviewsSubtitleAr: 'آراء العملاء في جودة المنتجات وسرعة الشحن.',
    reviewsSubtitleEn: 'Customer reviews on product quality & shipping.',
    reviewPlaceholderAr: 'اكتب رأيك في المنتج والجودة والتوصيل...',
    reviewPlaceholderEn: 'Share your review on quality and delivery...',
    faqTitleAr: 'أسئلة شائعة حول المنتجات والشحن',
    faqTitleEn: 'Product & Shipping FAQs',
    faqSubtitleAr: 'إجابات حول الشحن والاستبدال والضمان أو أرسل سؤالك مباشرة.',
    faqSubtitleEn: 'Answers about shipping, returns & warranty.',
    askTitleAr: 'اسأل عن المنتج',
    askTitleEn: 'Ask About Products',
    askPlaceholderAr: 'مثال: كم مدة التوصيل؟ وهل يتوفر الاستبدال؟',
    askPlaceholderEn: 'e.g. How long does shipping take and do you accept returns?',
    askButtonAr: 'إرسال السؤال للمتجر',
    askButtonEn: 'Send Store Question',
  }),

  fashion_clothing: buildLocale({
    id: 'fashion_clothing',
    labelAr: 'أزياء وملابس',
    labelEn: 'Fashion & Clothing',
    isFoodBusiness: false,
    showBookingsTab: false,
    showKitchenDepartments: false,
    dashboardTitleAr: 'لوحة الأزياء والملابس',
    dashboardTitleEn: 'Fashion Dashboard',
    entitySingularAr: 'متجر الأزياء',
    entitySingularEn: 'Boutique',
    catalogTabAr: 'التصاميم والمقاسات',
    catalogTabEn: 'Collections & Items',
    reviewsTabAr: 'تقييمات الأزياء',
    reviewsTabEn: 'Customer Reviews',
    itemPluralAr: 'قطع',
    itemPluralEn: 'pieces',
    publicHeaderBadgeEn: 'Menu Plus Fashion',
    publicSearchAr: 'ابحث عن قطعة أو مقاس...',
    publicSearchEn: 'Search apparel or style...',
    publicPrimarySwitchAr: 'التشكيلة والطلب',
    publicPrimarySwitchEn: 'Shop Collection',
    reviewsSubtitleAr: 'آراء العملاء في الخامة والمقاسات والتغليف.',
    reviewsSubtitleEn: 'Customer reviews on fabric, fit & style.',
    reviewPlaceholderAr: 'اكتب رأيك في جودة القماش والمقاس والخدمة...',
    reviewPlaceholderEn: 'Share feedback on fabric quality & sizing...',
    faqTitleAr: 'أسئلة شائعة حول المقاسات والخامات',
    faqTitleEn: 'Sizing & Fabric FAQs',
    faqSubtitleAr: 'إجابات حول المقاسات والألوان وسياسة الاستبدال.',
    faqSubtitleEn: 'Answers on sizing guides, colors & exchanges.',
    askTitleAr: 'اسأل عن المقاسات والخامة',
    askTitleEn: 'Ask About Sizing & Style',
    askPlaceholderAr: 'مثال: هل يتوفر مقاس L؟ وما نوع القماش؟',
    askPlaceholderEn: 'e.g. Is size L in stock and what is the fabric?',
    askButtonAr: 'إرسال السؤال',
    askButtonEn: 'Send Question',
  }),

  shoes_accessories: buildLocale({
    id: 'shoes_accessories',
    labelAr: 'أحذية وإكسسوارات',
    labelEn: 'Shoes & Accessories',
    isFoodBusiness: false,
    showBookingsTab: false,
    showKitchenDepartments: false,
    dashboardTitleAr: 'لوحة الأحذية والإكسسوارات',
    dashboardTitleEn: 'Footwear Dashboard',
    entitySingularAr: 'المتجر',
    entitySingularEn: 'Store',
    catalogTabAr: 'الأحذية والإكسسوارات',
    catalogTabEn: 'Shoes & Accessories',
    reviewsTabAr: 'تقييمات المنتجات',
    reviewsTabEn: 'Customer Reviews',
    itemPluralAr: 'منتجات',
    itemPluralEn: 'items',
    publicHeaderBadgeEn: 'Menu Plus Accessories',
    publicSearchAr: 'ابحث عن حذاء أو إكسسوار...',
    publicSearchEn: 'Search shoes or accessories...',
    publicPrimarySwitchAr: 'المنتجات والطلب',
    publicPrimarySwitchEn: 'Browse Catalog',
    reviewsSubtitleAr: 'آراء العملاء في الراحة والخامة والمقاس.',
    reviewsSubtitleEn: 'Customer reviews on comfort, quality & fit.',
    reviewPlaceholderAr: 'اكتب رأيك في الخامة والراحة والمقاس...',
    reviewPlaceholderEn: 'Write your review on comfort & build quality...',
    faqTitleAr: 'أسئلة شائعة حول المقاسات والضمان',
    faqTitleEn: 'Footwear & Care FAQs',
    faqSubtitleAr: 'إجابات حول جدول المقاسات والألوان المتوفرة.',
    faqSubtitleEn: 'Answers on sizing, colors & care instructions.',
    askTitleAr: 'اسأل عن المقاس أو المنتج',
    askTitleEn: 'Ask About This Item',
    askPlaceholderAr: 'مثال: هل المقاس مطابق للمعتاد؟ وهل يتوفر لون آخر؟',
    askPlaceholderEn: 'e.g. Is sizing true to fit? Any other colors?',
    askButtonAr: 'إرسال السؤال',
    askButtonEn: 'Send Question',
  }),

  jewelry_watches: buildLocale({
    id: 'jewelry_watches',
    labelAr: 'مجوهرات وساعات',
    labelEn: 'Jewelry & Watches',
    isFoodBusiness: false,
    showBookingsTab: true,
    showKitchenDepartments: false,
    dashboardTitleAr: 'لوحة المجوهرات والساعات',
    dashboardTitleEn: 'Jewelry Dashboard',
    entitySingularAr: 'معرض المجوهرات',
    entitySingularEn: 'Jewelry Boutique',
    catalogTabAr: 'المجوهرات والساعات',
    catalogTabEn: 'Jewelry & Watches',
    bookingsTabAr: 'مواعيد المعاينة',
    bookingsTabEn: 'Viewing Appointments',
    reviewsTabAr: 'تقييمات العملاء',
    reviewsTabEn: 'Client Reviews',
    itemPluralAr: 'قطع',
    itemPluralEn: 'pieces',
    publicHeaderBadgeEn: 'Menu Plus Luxury Jewelry',
    publicSearchAr: 'ابحث عن ساعة أو خاتم أو طقم...',
    publicSearchEn: 'Search watches or jewelry...',
    publicPrimarySwitchAr: 'المجموعة والطلب',
    publicPrimarySwitchEn: 'Browse Collection',
    publicBookingSwitchAr: 'حجز معاينة خاصة',
    publicBookingSwitchEn: 'Book Viewing',
    reviewsSubtitleAr: 'آراء العملاء في الفخامة والأصالة والخدمة.',
    reviewsSubtitleEn: 'Client reviews on craftsmanship & authenticity.',
    reviewPlaceholderAr: 'اكتب رأيك في التصميم والضمان والتغليف الفاخر...',
    reviewPlaceholderEn: 'Share your experience with our pieces & service...',
    faqTitleAr: 'أسئلة شائعة حول الأصالة والضمان',
    faqTitleEn: 'Authenticity & Warranty FAQs',
    faqSubtitleAr: 'إجابات حول الشهادات والعيار والضمان وخدمات النقش.',
    faqSubtitleEn: 'Answers on certificates, purity, warranty & engraving.',
    askTitleAr: 'اسأل عن القطعة أو الضمان',
    askTitleEn: 'Ask About This Piece',
    askPlaceholderAr: 'مثال: هل تأتي الساعة بضمان الوكيل وشهادة أصالة؟',
    askPlaceholderEn: 'e.g. Does this watch include warranty & certificate?',
    askButtonAr: 'إرسال الاستفسار',
    askButtonEn: 'Send Inquiry',
  }),

  electronics_mobiles: buildLocale({
    id: 'electronics_mobiles',
    labelAr: 'إلكترونيات وموبايلات',
    labelEn: 'Electronics & Mobiles',
    isFoodBusiness: false,
    showBookingsTab: false,
    showKitchenDepartments: false,
    dashboardTitleAr: 'لوحة الإلكترونيات',
    dashboardTitleEn: 'Electronics Dashboard',
    entitySingularAr: 'معرض الإلكترونيات',
    entitySingularEn: 'Tech Store',
    catalogTabAr: 'الأجهزة والملحقات',
    catalogTabEn: 'Devices & Accessories',
    reviewsTabAr: 'تقييمات الأجهزة',
    reviewsTabEn: 'Device Reviews',
    itemPluralAr: 'أجهزة',
    itemPluralEn: 'devices',
    publicHeaderBadgeEn: 'Menu Plus Tech Store',
    publicSearchAr: 'ابحث عن جهاز أو مواصفة...',
    publicSearchEn: 'Search devices or specs...',
    publicPrimarySwitchAr: 'الأجهزة والطلب',
    publicPrimarySwitchEn: 'Shop Devices',
    reviewsSubtitleAr: 'آراء العملاء في الأداء والأصالة والضمان.',
    reviewsSubtitleEn: 'Customer reviews on performance & warranty.',
    reviewPlaceholderAr: 'اكتب رأيك في الجهاز والسعر وخدمة ما بعد البيع...',
    reviewPlaceholderEn: 'Share your review on the device & support...',
    faqTitleAr: 'أسئلة شائعة حول المواصفات والضمان',
    faqTitleEn: 'Specs & Warranty FAQs',
    faqSubtitleAr: 'إجابات حول الضمان والتوصيل والإكسسوارات الأصلية.',
    faqSubtitleEn: 'Answers on warranty, stock & original accessories.',
    askTitleAr: 'اسأل عن الجهاز أو المواصفات',
    askTitleEn: 'Ask About Specs',
    askPlaceholderAr: 'مثال: هل النسخة عالمية مع ضمان سنة؟',
    askPlaceholderEn: 'e.g. Is this the global version with 1-year warranty?',
    askButtonAr: 'إرسال السؤال التقني',
    askButtonEn: 'Send Tech Question',
  }),

  organic_health: buildLocale({
    id: 'organic_health',
    labelAr: 'متجر عضوي وصحي',
    labelEn: 'Organic & Health Store',
    isFoodBusiness: false,
    showBookingsTab: false,
    showKitchenDepartments: false,
    dashboardTitleAr: 'لوحة المتجر الصحي',
    dashboardTitleEn: 'Health Store Dashboard',
    entitySingularAr: 'المتجر الصحي',
    entitySingularEn: 'Health Store',
    catalogTabAr: 'المنتجات العضوية والصحية',
    catalogTabEn: 'Organic Products',
    reviewsTabAr: 'تقييمات المنتجات الصحية',
    reviewsTabEn: 'Product Reviews',
    itemPluralAr: 'منتجات',
    itemPluralEn: 'products',
    publicHeaderBadgeEn: 'Menu Plus Organic',
    publicSearchAr: 'ابحث عن منتج طبيعي أو عضوي...',
    publicSearchEn: 'Search organic products...',
    publicPrimarySwitchAr: 'المنتجات والطلب',
    publicPrimarySwitchEn: 'Shop Organic',
    reviewsSubtitleAr: 'آراء العملاء في جودة المنتجات الطبيعية.',
    reviewsSubtitleEn: 'Customer reviews on quality & freshness.',
    reviewPlaceholderAr: 'اكتب رأيك في جودة المنتج وتغليفه...',
    reviewPlaceholderEn: 'Share your review on quality and freshness...',
    faqTitleAr: 'أسئلة شائعة حول المكونات والشهادات',
    faqTitleEn: 'Ingredients & Organic FAQs',
    faqSubtitleAr: 'إجابات حول المصدر العضوي وطريقة الحفظ والاستخدام.',
    faqSubtitleEn: 'Answers on organic sourcing & usage.',
    askTitleAr: 'اسأل عن المنتج العضوي',
    askTitleEn: 'Ask About Ingredients',
    askPlaceholderAr: 'مثال: هل المنتج عضوي 100% وخالٍ من السكر المضاف؟',
    askPlaceholderEn: 'e.g. Is it 100% organic with no added sugar?',
    askButtonAr: 'إرسال السؤال',
    askButtonEn: 'Send Question',
  }),

  bookstore_stationery: buildLocale({
    id: 'bookstore_stationery',
    labelAr: 'مكتبة وقرطاسية',
    labelEn: 'Bookstore & Stationery',
    isFoodBusiness: false,
    showBookingsTab: false,
    showKitchenDepartments: false,
    dashboardTitleAr: 'لوحة المكتبة',
    dashboardTitleEn: 'Bookstore Dashboard',
    entitySingularAr: 'المكتبة',
    entitySingularEn: 'Bookstore',
    catalogTabAr: 'الكتب والقرطاسية',
    catalogTabEn: 'Books & Stationery',
    reviewsTabAr: 'تقييمات القراء والعملاء',
    reviewsTabEn: 'Reader Reviews',
    itemPluralAr: 'منتجات',
    itemPluralEn: 'items',
    publicHeaderBadgeEn: 'Menu Plus Bookstore',
    publicSearchAr: 'ابحث عن كتاب أو أداة مكتبية...',
    publicSearchEn: 'Search books or stationery...',
    publicPrimarySwitchAr: 'الكتب والطلب',
    publicPrimarySwitchEn: 'Browse Books',
    reviewsSubtitleAr: 'آراء القراء في العناوين والطباعة والتوصيل.',
    reviewsSubtitleEn: 'Reader reviews on selection & delivery.',
    reviewPlaceholderAr: 'اكتب رأيك في الكتب والطباعة وخدمة المكتبة...',
    reviewPlaceholderEn: 'Share feedback on print quality & service...',
    faqTitleAr: 'أسئلة شائعة حول الكتب والطلبات',
    faqTitleEn: 'Bookstore FAQs',
    faqSubtitleAr: 'إجابات حول توفر الطبعات والطلبات المدرسية.',
    faqSubtitleEn: 'Answers on editions, bundles & bulk orders.',
    askTitleAr: 'اسأل عن كتاب أو قرطاسية',
    askTitleEn: 'Ask About a Book',
    askPlaceholderAr: 'مثال: هل يتوفر هذا الكتاب بالطبعة الأخيرة؟',
    askPlaceholderEn: 'e.g. Is the latest edition currently in stock?',
    askButtonAr: 'إرسال السؤال للمكتبة',
    askButtonEn: 'Send Question',
  }),

  toys_games: buildLocale({
    id: 'toys_games',
    labelAr: 'متجر ألعاب',
    labelEn: 'Toys & Games Store',
    isFoodBusiness: false,
    showBookingsTab: false,
    showKitchenDepartments: false,
    dashboardTitleAr: 'لوحة متجر الألعاب',
    dashboardTitleEn: 'Toy Store Dashboard',
    entitySingularAr: 'متجر الألعاب',
    entitySingularEn: 'Toy Store',
    catalogTabAr: 'الألعاب والهدايا',
    catalogTabEn: 'Toys & Gifts',
    reviewsTabAr: 'تقييمات الألعاب',
    reviewsTabEn: 'Toy Reviews',
    itemPluralAr: 'ألعاب',
    itemPluralEn: 'toys',
    publicHeaderBadgeEn: 'Menu Plus Toys',
    publicSearchAr: 'ابحث عن لعبة أو هدية...',
    publicSearchEn: 'Search toys or age group...',
    publicPrimarySwitchAr: 'الألعاب والطلب',
    publicPrimarySwitchEn: 'Shop Toys',
    reviewsSubtitleAr: 'آراء الأهالي في جودة الألعاب والأمان.',
    reviewsSubtitleEn: 'Parent reviews on safety & quality.',
    reviewPlaceholderAr: 'اكتب رأيك في متانة اللعبة ومناسبتها للعمر...',
    reviewPlaceholderEn: 'Share feedback on durability & age fit...',
    faqTitleAr: 'أسئلة شائعة حول الأعمار والأمان',
    faqTitleEn: 'Age & Safety FAQs',
    faqSubtitleAr: 'إجابات حول الفئة العمرية والتغليف كهدية.',
    faqSubtitleEn: 'Answers on age range & gift wrapping.',
    askTitleAr: 'اسأل عن اللعبة',
    askTitleEn: 'Ask About This Toy',
    askPlaceholderAr: 'مثال: هل اللعبة مناسبة لعمر 5 سنوات؟ وهل يتوفر تغليف هدايا؟',
    askPlaceholderEn: 'e.g. Suitable for age 5? Gift wrap available?',
    askButtonAr: 'إرسال السؤال',
    askButtonEn: 'Send Question',
  }),

  pet_store: buildLocale({
    id: 'pet_store',
    labelAr: 'متجر حيوانات أليفة',
    labelEn: 'Pet Store & Supplies',
    isFoodBusiness: false,
    showBookingsTab: true,
    showKitchenDepartments: false,
    dashboardTitleAr: 'لوحة متجر الحيوانات الأليفة',
    dashboardTitleEn: 'Pet Store Dashboard',
    entitySingularAr: 'متجر الحيوانات الأليفة',
    entitySingularEn: 'Pet Store',
    catalogTabAr: 'المستلزمات والأطعمة',
    catalogTabEn: 'Supplies & Care',
    bookingsTabAr: 'مواعيد العناية والتنظيف',
    bookingsTabEn: 'Grooming Bookings',
    reviewsTabAr: 'تقييمات العملاء',
    reviewsTabEn: 'Customer Reviews',
    itemPluralAr: 'منتجات',
    itemPluralEn: 'products',
    publicHeaderBadgeEn: 'Menu Plus Pet Care',
    publicSearchAr: 'ابحث عن منتج لقطتك أو كلبك...',
    publicSearchEn: 'Search pet supplies...',
    publicPrimarySwitchAr: 'المنتجات والطلب',
    publicPrimarySwitchEn: 'Shop Supplies',
    publicBookingSwitchAr: 'حجز عناية',
    publicBookingSwitchEn: 'Book Grooming',
    reviewsSubtitleAr: 'آراء مربي الحيوانات الأليفة في المنتجات والعناية.',
    reviewsSubtitleEn: 'Pet owner reviews on supplies & grooming.',
    reviewPlaceholderAr: 'اكتب رأيك في جودة المنتجات والخدمة...',
    reviewPlaceholderEn: 'Share feedback on products & care...',
    faqTitleAr: 'أسئلة شائعة حول مستلزمات الحيوانات الأليفة',
    faqTitleEn: 'Pet Care FAQs',
    faqSubtitleAr: 'إجابات حول الأوزان والأعمار وخدمات العناية.',
    faqSubtitleEn: 'Answers on sizes, diets & grooming.',
    askTitleAr: 'اسأل عن منتج أو عناية',
    askTitleEn: 'Ask About Pet Care',
    askPlaceholderAr: 'مثال: هل يناسب هذا المنتج القطط الصغيرة؟',
    askPlaceholderEn: 'e.g. Is this safe for kittens?',
    askButtonAr: 'إرسال السؤال',
    askButtonEn: 'Send Question',
  }),

  // === Fitness, Beauty & Health ===
  gym_fitness: buildLocale({
    id: 'gym_fitness',
    labelAr: 'نادي رياضي / جيم',
    labelEn: 'Gym & Fitness Club',
    isFoodBusiness: false,
    showBookingsTab: true,
    showKitchenDepartments: false,
    dashboardTitleAr: 'لوحة النادي',
    dashboardTitleEn: 'Gym Dashboard',
    entitySingularAr: 'النادي',
    entitySingularEn: 'Gym',
    ordersTabAr: 'الاشتراكات والحجوزات',
    ordersTabEn: 'Memberships & Bookings',
    catalogTabAr: 'الباقات والمدربين',
    catalogTabEn: 'Plans & Trainers',
    catalogGroupAr: 'الباقات والتدريب',
    catalogGroupEn: 'Plans & Coaching',
    bookingsTabAr: 'حجوزات الحصص',
    bookingsTabEn: 'Class Bookings',
    reviewsTabAr: 'تقييمات الأعضاء',
    reviewsTabEn: 'Member Reviews',
    itemPluralAr: 'باقات',
    itemPluralEn: 'plans',
    previewMenuAr: 'معاينة الباقات',
    previewMenuEn: 'Preview Plans',
    publicHeaderBadgeEn: 'Menu Plus Fitness',
    publicSearchAr: 'ابحث عن باقة أو مدرب أو حصة...',
    publicSearchEn: 'Search plans, classes or trainers...',
    publicPrimarySwitchAr: 'الباقات والاشتراك',
    publicPrimarySwitchEn: 'Plans & Join',
    publicBookingSwitchAr: 'حجز حصة تجريبية',
    publicBookingSwitchEn: 'Book Class',
    pickupLabelAr: 'تفعيل من النادي',
    pickupLabelEn: 'In-Club Activation',
    inBranchLabelAr: 'حضور بالنادي',
    inBranchLabelEn: 'In Club',
    reviewsSubtitleAr: 'آراء الأعضاء في الأجهزة والمدربين والنظافة.',
    reviewsSubtitleEn: 'Member reviews on equipment, coaches & vibe.',
    reviewPlaceholderAr: 'اكتب رأيك في الأجهزة والمدربين والبيئة الرياضية...',
    reviewPlaceholderEn: 'Share feedback on equipment, trainers & classes...',
    faqTitleAr: 'أسئلة شائعة حول النادي والباقات',
    faqTitleEn: 'Gym & Membership FAQs',
    faqSubtitleAr: 'إجابات حول أوقات العمل والاشتراكات والتدريب الشخصي.',
    faqSubtitleEn: 'Answers on hours, memberships & personal training.',
    askTitleAr: 'اسأل عن النادي والباقات',
    askTitleEn: 'Ask About Our Gym',
    askPlaceholderAr: 'مثال: هل يوجد تدريب شخصي أو أوقات مخصصة للسيدات؟',
    askPlaceholderEn: 'e.g. Do you offer personal training or trial passes?',
    askButtonAr: 'إرسال السؤال للنادي',
    askButtonEn: 'Send Gym Question',
  }),

  salon_barber: buildLocale({
    id: 'salon_barber',
    labelAr: 'صالون تجميل وحلاقة',
    labelEn: 'Beauty Salon & Barbershop',
    isFoodBusiness: false,
    showBookingsTab: true,
    showKitchenDepartments: false,
    dashboardTitleAr: 'لوحة الصالون',
    dashboardTitleEn: 'Salon Dashboard',
    entitySingularAr: 'الصالون',
    entitySingularEn: 'Salon',
    ordersTabAr: 'الحجوزات والطلبات',
    ordersTabEn: 'Bookings & Orders',
    catalogTabAr: 'الخدمات والباقات',
    catalogTabEn: 'Services & Packages',
    bookingsTabAr: 'المواعيد والكراسي',
    bookingsTabEn: 'Appointments',
    reviewsTabAr: 'تقييمات الصالون',
    reviewsTabEn: 'Salon Reviews',
    itemPluralAr: 'خدمات',
    itemPluralEn: 'services',
    previewMenuAr: 'معاينة الخدمات',
    previewMenuEn: 'Preview Services',
    publicHeaderBadgeEn: 'Menu Plus Salon',
    publicSearchAr: 'ابحث عن خدمة أو باقة...',
    publicSearchEn: 'Search services or packages...',
    publicPrimarySwitchAr: 'الخدمات والأسعار',
    publicPrimarySwitchEn: 'Services & Prices',
    publicBookingSwitchAr: 'حجز موعد',
    publicBookingSwitchEn: 'Book Appointment',
    pickupLabelAr: 'داخل الصالون',
    pickupLabelEn: 'In-Salon',
    inBranchLabelAr: 'موعد بالفرع',
    inBranchLabelEn: 'Appointment',
    reviewsSubtitleAr: 'آراء العملاء في الخدمة والنظافة والنتائج.',
    reviewsSubtitleEn: 'Client reviews on styling, hygiene & service.',
    reviewPlaceholderAr: 'اكتب رأيك في الخدمة والنتيجة والتعامل...',
    reviewPlaceholderEn: 'Share feedback on your visit & results...',
    faqTitleAr: 'أسئلة شائعة حول الخدمات والحجوزات',
    faqTitleEn: 'Salon FAQs',
    faqSubtitleAr: 'إجابات حول الأسعار والباقات والمنتجات المستخدمة.',
    faqSubtitleEn: 'Answers on services, booking & products used.',
    askTitleAr: 'اسأل عن الخدمة أو الحجز',
    askTitleEn: 'Ask About Our Services',
    askPlaceholderAr: 'مثال: كم مدة الجلسة وهل يلزم حجز مسبق؟',
    askPlaceholderEn: 'e.g. How long does the session take?',
    askButtonAr: 'إرسال السؤال للصالون',
    askButtonEn: 'Send Salon Question',
  }),

  spa_massage: buildLocale({
    id: 'spa_massage',
    labelAr: 'سبا ومساج',
    labelEn: 'Spa & Massage Center',
    isFoodBusiness: false,
    showBookingsTab: true,
    showKitchenDepartments: false,
    dashboardTitleAr: 'لوحة السبا',
    dashboardTitleEn: 'Spa Dashboard',
    entitySingularAr: 'السبا',
    entitySingularEn: 'Spa',
    ordersTabAr: 'الحجوزات والباقات',
    ordersTabEn: 'Bookings & Packages',
    catalogTabAr: 'الجلسات والباقات',
    catalogTabEn: 'Treatments & Packages',
    bookingsTabAr: 'مواعيد الجلسات',
    bookingsTabEn: 'Session Bookings',
    reviewsTabAr: 'تقييمات الجلسات',
    reviewsTabEn: 'Spa Reviews',
    itemPluralAr: 'جلسات',
    itemPluralEn: 'treatments',
    previewMenuAr: 'معاينة الجلسات',
    previewMenuEn: 'Preview Treatments',
    publicHeaderBadgeEn: 'Menu Plus Wellness',
    publicSearchAr: 'ابحث عن جلسة أو باقة استرخاء...',
    publicSearchEn: 'Search treatments or packages...',
    publicPrimarySwitchAr: 'الجلسات والباقات',
    publicPrimarySwitchEn: 'Treatments',
    publicBookingSwitchAr: 'حجز جلسة',
    publicBookingSwitchEn: 'Book Session',
    pickupLabelAr: 'داخل المركز',
    pickupLabelEn: 'In Center',
    inBranchLabelAr: 'حجز جلسة',
    inBranchLabelEn: 'Session',
    reviewsSubtitleAr: 'آراء العملاء في الأجواء والراحة والخدمة.',
    reviewsSubtitleEn: 'Guest reviews on relaxation & care.',
    reviewPlaceholderAr: 'اكتب رأيك في الجلسة والأجواء والنظافة...',
    reviewPlaceholderEn: 'Share your feedback on the treatment & ambiance...',
    faqTitleAr: 'أسئلة شائعة حول الجلسات والسبا',
    faqTitleEn: 'Spa & Wellness FAQs',
    faqSubtitleAr: 'إجابات حول الزيوت ومدة الجلسات وبطاقات الإهداء.',
    faqSubtitleEn: 'Answers on oils, duration & gift vouchers.',
    askTitleAr: 'اسأل عن الجلسات والحجز',
    askTitleEn: 'Ask About Treatments',
    askPlaceholderAr: 'مثال: هل تتوفر غرف خاصة أو جلسات مساج علاجي؟',
    askPlaceholderEn: 'e.g. Do you offer private suites or deep tissue massage?',
    askButtonAr: 'إرسال السؤال للسبا',
    askButtonEn: 'Send Spa Question',
  }),

  pharmacy_care: buildLocale({
    id: 'pharmacy_care',
    labelAr: 'صيدلية / عناية شخصية',
    labelEn: 'Pharmacy & Personal Care',
    isFoodBusiness: false,
    showBookingsTab: false,
    showKitchenDepartments: false,
    dashboardTitleAr: 'لوحة الصيدلية',
    dashboardTitleEn: 'Pharmacy Dashboard',
    entitySingularAr: 'الصيدلية',
    entitySingularEn: 'Pharmacy',
    catalogTabAr: 'الأدوية ومنتجات العناية',
    catalogTabEn: 'Health & Care Products',
    reviewsTabAr: 'تقييمات العملاء',
    reviewsTabEn: 'Customer Reviews',
    itemPluralAr: 'منتجات',
    itemPluralEn: 'products',
    publicHeaderBadgeEn: 'Menu Plus Pharmacy',
    publicSearchAr: 'ابحث عن منتج عناية أو مكمل...',
    publicSearchEn: 'Search care products...',
    publicPrimarySwitchAr: 'المنتجات والطلب',
    publicPrimarySwitchEn: 'Shop Products',
    reviewsSubtitleAr: 'آراء العملاء في توفر المنتجات وسرعة التوصيل.',
    reviewsSubtitleEn: 'Customer reviews on availability & service.',
    reviewPlaceholderAr: 'اكتب رأيك في جودة الخدمة وسرعة التوصيل...',
    reviewPlaceholderEn: 'Share feedback on service & delivery...',
    faqTitleAr: 'أسئلة شائعة حول المنتجات والتوصيل',
    faqTitleEn: 'Pharmacy FAQs',
    faqSubtitleAr: 'إجابات حول طرق الاستخدام والتوصيل السريع.',
    faqSubtitleEn: 'Answers on usage guidance & delivery.',
    askTitleAr: 'اسأل الصيدلي',
    askTitleEn: 'Ask Our Pharmacist',
    askPlaceholderAr: 'مثال: هل المنتج مناسب للبشرة الحساسة؟',
    askPlaceholderEn: 'e.g. Is this product suitable for sensitive skin?',
    askButtonAr: 'إرسال السؤال للصيدلية',
    askButtonEn: 'Send Question',
  }),

  clinic_medical: buildLocale({
    id: 'clinic_medical',
    labelAr: 'عيادة / مركز طبي',
    labelEn: 'Clinic & Medical Center',
    isFoodBusiness: false,
    showBookingsTab: true,
    showKitchenDepartments: false,
    dashboardTitleAr: 'لوحة العيادة',
    dashboardTitleEn: 'Clinic Dashboard',
    entitySingularAr: 'العيادة',
    entitySingularEn: 'Clinic',
    ordersTabAr: 'الحجوزات والطلبات',
    ordersTabEn: 'Appointments & Orders',
    catalogTabAr: 'الخدمات والأطباء والباقات',
    catalogTabEn: 'Services & Doctors',
    bookingsTabAr: 'جدول المواعيد',
    bookingsTabEn: 'Appointments',
    reviewsTabAr: 'تقييمات المرضى',
    reviewsTabEn: 'Patient Reviews',
    itemPluralAr: 'خدمات',
    itemPluralEn: 'services',
    previewMenuAr: 'معاينة الخدمات الطبية',
    previewMenuEn: 'Preview Services',
    publicHeaderBadgeEn: 'Menu Plus Clinic',
    publicSearchAr: 'ابحث عن خدمة أو عيادة أو فحص...',
    publicSearchEn: 'Search services or doctors...',
    publicPrimarySwitchAr: 'الخدمات والباقات',
    publicPrimarySwitchEn: 'Services',
    publicBookingSwitchAr: 'حجز موعد طبي',
    publicBookingSwitchEn: 'Book Appointment',
    pickupLabelAr: 'زيارة بالعيادة',
    pickupLabelEn: 'In-Clinic Visit',
    inBranchLabelAr: 'موعد بالعيادة',
    inBranchLabelEn: 'Clinic Visit',
    reviewsSubtitleAr: 'آراء المراجعين في الرعاية والأطباء والخدمة.',
    reviewsSubtitleEn: 'Patient feedback on care & specialists.',
    reviewPlaceholderAr: 'اكتب رأيك في الخدمة الطبية وتجربة الحجز...',
    reviewPlaceholderEn: 'Share your experience with our clinic...',
    faqTitleAr: 'أسئلة شائعة للمراجعين',
    faqTitleEn: 'Patient FAQs',
    faqSubtitleAr: 'إجابات حول التأمين الطبي والمواعيد والتحاليل.',
    faqSubtitleEn: 'Answers on insurance, hours & appointments.',
    askTitleAr: 'اسأل العيادة',
    askTitleEn: 'Ask Our Clinic',
    askPlaceholderAr: 'مثال: هل تقبل العيادة التأمين الطبي؟ وما أوقات الدوام؟',
    askPlaceholderEn: 'e.g. Do you accept insurance and what are clinic hours?',
    askButtonAr: 'إرسال الاستفسار للعيادة',
    askButtonEn: 'Send Inquiry',
  }),

  // === Automotive & Services ===
  car_rental: buildLocale({
    id: 'car_rental',
    labelAr: 'تأجير سيارات',
    labelEn: 'Car Rental',
    isFoodBusiness: false,
    showBookingsTab: true,
    showKitchenDepartments: false,
    dashboardTitleAr: 'لوحة تأجير السيارات',
    dashboardTitleEn: 'Car Rental Dashboard',
    entitySingularAr: 'مكتب التأجير',
    entitySingularEn: 'Rental Agency',
    ordersTabAr: 'طلبات التأجير والحجوزات',
    ordersTabEn: 'Rentals & Bookings',
    catalogTabAr: 'الأسطول والسيارات',
    catalogTabEn: 'Fleet & Cars',
    bookingsTabAr: 'الحجوزات والمواعيد',
    bookingsTabEn: 'Reservations',
    reviewsTabAr: 'تقييمات العملاء',
    reviewsTabEn: 'Renter Reviews',
    itemPluralAr: 'سيارات',
    itemPluralEn: 'cars',
    previewMenuAr: 'معاينة السيارات',
    previewMenuEn: 'Preview Fleet',
    publicHeaderBadgeEn: 'Menu Plus Car Rental',
    publicSearchAr: 'ابحث عن سيارة أو موديل...',
    publicSearchEn: 'Search cars or model...',
    publicPrimarySwitchAr: 'السيارات والأسعار',
    publicPrimarySwitchEn: 'Browse Fleet',
    publicBookingSwitchAr: 'حجز سيارة',
    publicBookingSwitchEn: 'Reserve Car',
    pickupLabelAr: 'استلام من المكتب',
    pickupLabelEn: 'Office Pickup',
    inBranchLabelAr: 'حجز بالمكتب',
    inBranchLabelEn: 'In Office',
    reviewsSubtitleAr: 'آراء المستأجرين في نظافة السيارات وسهولة الحجز.',
    reviewsSubtitleEn: 'Renter reviews on fleet condition & service.',
    reviewPlaceholderAr: 'اكتب رأيك في حالة السيارة والأسعار والخدمة...',
    reviewPlaceholderEn: 'Share your feedback on the car & rental process...',
    faqTitleAr: 'أسئلة شائعة حول شروط التأجير',
    faqTitleEn: 'Rental Terms FAQs',
    faqSubtitleAr: 'إجابات حول التأمين والكيلومترات والمستندات المطلوبة.',
    faqSubtitleEn: 'Answers on insurance, mileage & required docs.',
    askTitleAr: 'اسأل عن السيارة أو الشروط',
    askTitleEn: 'Ask About Rental',
    askPlaceholderAr: 'مثال: ما المستندات المطلوبة وهل يشمل السعر التأمين؟',
    askPlaceholderEn: 'e.g. What documents are required and is insurance included?',
    askButtonAr: 'إرسال الاستفسار',
    askButtonEn: 'Send Inquiry',
  }),

  car_wash: buildLocale({
    id: 'car_wash',
    labelAr: 'مغسلة سيارات',
    labelEn: 'Car Wash & Detailing',
    isFoodBusiness: false,
    showBookingsTab: true,
    showKitchenDepartments: false,
    dashboardTitleAr: 'لوحة مغسلة السيارات',
    dashboardTitleEn: 'Car Wash Dashboard',
    entitySingularAr: 'المغسلة',
    entitySingularEn: 'Car Wash',
    ordersTabAr: 'طلبات الغسيل والحجوزات',
    ordersTabEn: 'Wash Orders & Bookings',
    catalogTabAr: 'باقات الغسيل والتلميع',
    catalogTabEn: 'Wash & Detail Packages',
    bookingsTabAr: 'حجوزات المواعيد',
    bookingsTabEn: 'Bookings',
    reviewsTabAr: 'تقييمات الخدمة',
    reviewsTabEn: 'Service Reviews',
    itemPluralAr: 'باقات',
    itemPluralEn: 'packages',
    previewMenuAr: 'معاينة الباقات',
    previewMenuEn: 'Preview Packages',
    publicHeaderBadgeEn: 'Menu Plus Auto Care',
    publicSearchAr: 'ابحث عن باقة غسيل أو تلميع...',
    publicSearchEn: 'Search wash or detailing...',
    publicPrimarySwitchAr: 'الباقات والطلب',
    publicPrimarySwitchEn: 'Packages',
    publicBookingSwitchAr: 'حجز غسيل',
    publicBookingSwitchEn: 'Book Wash',
    pickupLabelAr: 'بالفرع',
    pickupLabelEn: 'In-Bay',
    inBranchLabelAr: 'خدمة بالفرع',
    inBranchLabelEn: 'At Station',
    reviewsSubtitleAr: 'آراء العملاء في النظافة والتلميع وسرعة الإنجاز.',
    reviewsSubtitleEn: 'Customer reviews on detailing quality & speed.',
    reviewPlaceholderAr: 'اكتب رأيك في النظافة والتلميع والخدمة...',
    reviewPlaceholderEn: 'Share feedback on wash quality & speed...',
    faqTitleAr: 'أسئلة شائعة حول الغسيل والتلميع',
    faqTitleEn: 'Car Care FAQs',
    faqSubtitleAr: 'إجابات حول مواد التنظيف والنانو سيراميك ومدة الخدمة.',
    faqSubtitleEn: 'Answers on products, ceramic coating & timing.',
    askTitleAr: 'اسأل عن باقات الغسيل',
    askTitleEn: 'Ask About Wash Packages',
    askPlaceholderAr: 'مثال: كم تستغرق باقة التلميع الداخلي والخارجي؟',
    askPlaceholderEn: 'e.g. How long does full interior/exterior detailing take?',
    askButtonAr: 'إرسال السؤال',
    askButtonEn: 'Send Question',
  }),

  home_services: buildLocale({
    id: 'home_services',
    labelAr: 'خدمات منزلية وصيانة',
    labelEn: 'Home Services & Maintenance',
    isFoodBusiness: false,
    showBookingsTab: true,
    showKitchenDepartments: false,
    dashboardTitleAr: 'لوحة الخدمات المنزلية',
    dashboardTitleEn: 'Home Services Dashboard',
    entitySingularAr: 'المركز',
    entitySingularEn: 'Service Center',
    ordersTabAr: 'الطلبات والمواعيد',
    ordersTabEn: 'Requests & Bookings',
    catalogTabAr: 'الخدمات والأسعار',
    catalogTabEn: 'Services & Rates',
    bookingsTabAr: 'جدول الزيارات',
    bookingsTabEn: 'Visits Schedule',
    reviewsTabAr: 'تقييمات العملاء',
    reviewsTabEn: 'Customer Reviews',
    itemPluralAr: 'خدمات',
    itemPluralEn: 'services',
    previewMenuAr: 'معاينة الخدمات',
    previewMenuEn: 'Preview Services',
    publicHeaderBadgeEn: 'Menu Plus Services',
    publicSearchAr: 'ابحث عن خدمة صيانة أو تنظيف...',
    publicSearchEn: 'Search maintenance or cleaning...',
    publicPrimarySwitchAr: 'الخدمات والطلب',
    publicPrimarySwitchEn: 'Services',
    publicBookingSwitchAr: 'حجز زيارة فني',
    publicBookingSwitchEn: 'Book Visit',
    pickupLabelAr: 'داخل المقر',
    pickupLabelEn: 'In-Office',
    inBranchLabelAr: 'زيارة منزلية',
    inBranchLabelEn: 'Home Visit',
    reviewsSubtitleAr: 'آراء العملاء في جودة التنفيذ والالتزام بالموعد.',
    reviewsSubtitleEn: 'Customer reviews on workmanship & punctuality.',
    reviewPlaceholderAr: 'اكتب رأيك في أداء الفني وجودة الخدمة...',
    reviewPlaceholderEn: 'Share feedback on technician & quality...',
    faqTitleAr: 'أسئلة شائعة حول الخدمات والضمان',
    faqTitleEn: 'Service & Warranty FAQs',
    faqSubtitleAr: 'إجابات حول مناطق التغطية والضمان وأسعار الزيارة.',
    faqSubtitleEn: 'Answers on coverage areas, rates & warranty.',
    askTitleAr: 'اسأل عن الخدمة',
    askTitleEn: 'Ask About Services',
    askPlaceholderAr: 'مثال: هل تشمل الخدمة ضماناً؟ ومتى أقرب موعد؟',
    askPlaceholderEn: 'e.g. Does the service include warranty and earliest slot?',
    askButtonAr: 'إرسال الاستفسار',
    askButtonEn: 'Send Inquiry',
  }),

  flowers_gifts: buildLocale({
    id: 'flowers_gifts',
    labelAr: 'زهور وهدايا',
    labelEn: 'Flowers & Gifts',
    isFoodBusiness: false,
    showBookingsTab: false,
    showKitchenDepartments: false,
    dashboardTitleAr: 'لوحة الزهور والهدايا',
    dashboardTitleEn: 'Flowers & Gifts Dashboard',
    entitySingularAr: 'متجر الزهور',
    entitySingularEn: 'Flower Shop',
    ordersTabAr: 'طلبات الباقات والهدايا',
    ordersTabEn: 'Bouquet & Gift Orders',
    catalogTabAr: 'الباقات والهدايا',
    catalogTabEn: 'Bouquets & Gifts',
    catalogGroupAr: 'الباقات والكتالوج',
    catalogGroupEn: 'Flowers & Catalog',
    reviewsTabAr: 'تقييمات العملاء',
    reviewsTabEn: 'Customer Reviews',
    itemPluralAr: 'باقات وهدايا',
    itemPluralEn: 'gifts',
    previewMenuAr: 'معاينة متجر الهدايا',
    previewMenuEn: 'Preview Shop',
    publicHeaderBadgeEn: 'Menu Plus Flowers & Gifts',
    publicSearchAr: 'ابحث عن باقة ورد أو هدية...',
    publicSearchEn: 'Search bouquets or gifts...',
    publicPrimarySwitchAr: 'الباقات والطلب',
    publicPrimarySwitchEn: 'Shop Gifts',
    pickupLabelAr: 'استلام من المتجر',
    pickupLabelEn: 'Store Pickup',
    inBranchLabelAr: 'داخل المعرض',
    inBranchLabelEn: 'In Boutique',
    reviewsSubtitleAr: 'آراء العملاء في تنسيق الزهور والتغليف وسرعة التوصيل.',
    reviewsSubtitleEn: 'Customer feedback on arrangements, wrapping & delivery.',
    reviewPlaceholderAr: 'اكتب رأيك في التنسيق وجودة الورد والتغليف...',
    reviewPlaceholderEn: 'Share your thoughts on freshness & wrapping...',
    faqTitleAr: 'أسئلة شائعة حول الزهور والهدايا',
    faqTitleEn: 'Flowers & Gifts FAQs',
    faqSubtitleAr: 'إجابات حول بطاقات الإهداء والتوصيل في نفس اليوم.',
    faqSubtitleEn: 'Answers about gift notes and same-day delivery.',
    askTitleAr: 'اسأل عن الباقة أو التغليف',
    askTitleEn: 'Ask About This Gift',
    askPlaceholderAr: 'مثال: هل يتوفر التوصيل اليوم مع بطاقة إهداء؟',
    askPlaceholderEn: 'e.g. Is same-day delivery with a gift card available?',
    askButtonAr: 'إرسال السؤال',
    askButtonEn: 'Send Question',
  }),

  home_decor: buildLocale({
    id: 'home_decor',
    labelAr: 'ديكور ومفروشات',
    labelEn: 'Home Decor & Furniture',
    isFoodBusiness: false,
    showBookingsTab: true,
    showKitchenDepartments: false,
    dashboardTitleAr: 'لوحة الديكور والمفروشات',
    dashboardTitleEn: 'Home Decor Dashboard',
    entitySingularAr: 'معرض الديكور',
    entitySingularEn: 'Decor Showroom',
    ordersTabAr: 'طلبات الديكور والأثاث',
    ordersTabEn: 'Decor Orders',
    catalogTabAr: 'القطع والمفروشات',
    catalogTabEn: 'Furniture & Decor',
    catalogGroupAr: 'المعروضات والكتالوج',
    catalogGroupEn: 'Showroom Catalog',
    bookingsTabAr: 'مواعيد الاستشارة والمعاينة',
    bookingsTabEn: 'Design Consultations',
    reviewsTabAr: 'تقييمات المعرض',
    reviewsTabEn: 'Showroom Reviews',
    itemPluralAr: 'قطع ديكور',
    itemPluralEn: 'pieces',
    previewMenuAr: 'معاينة المعرض',
    previewMenuEn: 'Preview Showroom',
    publicHeaderBadgeEn: 'Menu Plus Home Decor',
    publicSearchAr: 'ابحث عن قطعة أثاث أو ديكور...',
    publicSearchEn: 'Search furniture or decor...',
    publicPrimarySwitchAr: 'المعروضات والطلب',
    publicPrimarySwitchEn: 'Browse Decor',
    publicBookingSwitchAr: 'حجز معاينة',
    publicBookingSwitchEn: 'Book Visit',
    pickupLabelAr: 'استلام من المعرض',
    pickupLabelEn: 'Showroom Pickup',
    inBranchLabelAr: 'داخل المعرض',
    inBranchLabelEn: 'In Showroom',
    reviewsSubtitleAr: 'آراء العملاء في جودة الخامات والتشطيب والتوصيل والتركيب.',
    reviewsSubtitleEn: 'Customer feedback on craftsmanship, finish & installation.',
    reviewPlaceholderAr: 'اكتب رأيك في الخامات والشكل وجودة التوصيل...',
    reviewPlaceholderEn: 'Share your feedback on materials & delivery...',
    faqTitleAr: 'أسئلة شائعة حول المقاسات والتركيب',
    faqTitleEn: 'Sizing & Delivery FAQs',
    faqSubtitleAr: 'إجابات حول المقاسات والألوان وخدمة التركيب والضمان.',
    faqSubtitleEn: 'Answers on dimensions, finishes, installation & warranty.',
    askTitleAr: 'اسأل عن القطعة أو المقاسات',
    askTitleEn: 'Ask About This Piece',
    askPlaceholderAr: 'مثال: هل يتوفر بمقاس أو لون آخر؟ وهل يشمل التركيب؟',
    askPlaceholderEn: 'e.g. Available in custom colors or sizes?',
    askButtonAr: 'إرسال السؤال',
    askButtonEn: 'Send Question',
  }),

  // === Neutral safe fallback for legacy or unspecified accounts ===
  general_business: buildLocale({
    id: 'general_business',
    labelAr: 'نشاط تجاري عام',
    labelEn: 'General Business',
    isFoodBusiness: false,
    showBookingsTab: true,
    showKitchenDepartments: false,
    dashboardTitleAr: 'لوحة الأعمال',
    dashboardTitleEn: 'Business Dashboard',
    entitySingularAr: 'النشاط',
    entitySingularEn: 'Business',
    ordersTabAr: 'الطلبات والحجوزات',
    ordersTabEn: 'Orders & Bookings',
    catalogTabAr: 'المنتجات والخدمات',
    catalogTabEn: 'Products & Services',
    bookingsTabAr: 'الحجوزات والمواعيد',
    bookingsTabEn: 'Bookings & Appointments',
    reviewsTabAr: 'تقييمات العملاء',
    reviewsTabEn: 'Customer Reviews',
    itemPluralAr: 'عناصر',
    itemPluralEn: 'items',
    previewMenuAr: 'معاينة الصفحة',
    previewMenuEn: 'Preview Page',
    publicHeaderBadgeEn: 'Menu Plus Digital Catalog',
    publicSearchAr: 'ابحث عن منتج أو خدمة...',
    publicSearchEn: 'Search products or services...',
    publicPrimarySwitchAr: 'المنتجات والطلب',
    publicPrimarySwitchEn: 'Browse & Order',
    publicBookingSwitchAr: 'حجز موعد',
    publicBookingSwitchEn: 'Book Now',
    pickupLabelAr: 'استلام من الفرع',
    pickupLabelEn: 'Pickup',
    inBranchLabelAr: 'داخل الفرع',
    inBranchLabelEn: 'In-Store',
    reviewsSubtitleAr: 'آراء العملاء في جودة المنتجات والخدمة.',
    reviewsSubtitleEn: 'Customer reviews on quality & service.',
    reviewPlaceholderAr: 'اكتب رأيك في المنتج أو الخدمة...',
    reviewPlaceholderEn: 'Share your feedback on our products & service...',
    faqTitleAr: 'الأسئلة الشائعة',
    faqTitleEn: 'Frequently Asked Questions',
    faqSubtitleAr: 'إجابات حول منتجاتنا وخدماتنا، أو أرسل سؤالك مباشرة.',
    faqSubtitleEn: 'Answers about our offerings, or ask us directly.',
    askTitleAr: 'هل لديك سؤال؟ تواصل معنا',
    askTitleEn: 'Ask a Question',
    askPlaceholderAr: 'اكتب استفسارك هنا وسيرد عليك فريقنا...',
    askPlaceholderEn: 'Write your question here and our team will reply...',
    askButtonAr: 'إرسال السؤال',
    askButtonEn: 'Send Question',
  }),
};

/** Safe helper returning localized dictionary for any businessType (neutral fallback for legacy undefined) */
export function getBusinessLocale(type?: BusinessActivityType | string | null): BusinessCategoryLocale {
  if (type && Object.prototype.hasOwnProperty.call(BUSINESS_CATEGORY_LABELS, type)) {
    return BUSINESS_CATEGORY_LABELS[type as BusinessActivityType];
  }
  return BUSINESS_CATEGORY_LABELS.general_business;
}
