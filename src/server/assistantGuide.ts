import type { AssistantTargetSettingsSec, AssistantTargetTab } from '../components/MinePlusAssistant.tsx';

export interface FreeAssistantRequest {
  message: string;
  lang: 'ar' | 'en';
  surface: 'landing' | 'dashboard';
  restaurantName?: string;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
}

export interface FreeAssistantResponse {
  reply: string;
  suggestedTab: AssistantTargetTab | 'none';
  suggestedSettingsSection: AssistantTargetSettingsSec | 'none';
}

function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[ىي]/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}\s#]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

interface GuideTopic {
  id: string;
  suggestedTab: AssistantTargetTab | 'none';
  suggestedSettingsSection: AssistantTargetSettingsSec | 'none';
  phrases: string[];
  keywords: string[];
  buildReply: (ctx: FreeAssistantRequest) => string;
}

const GUIDE_TOPICS: GuideTopic[] = [
  {
    id: 'greeting',
    suggestedTab: 'none',
    suggestedSettingsSection: 'none',
    phrases: [
      'السلام عليكم',
      'وعليكم السلام',
      'صباح الخير',
      'مساء الخير',
      'كيف حالك',
      'كيف الحال',
      'شو اخبارك',
      'اهلا وسهلا',
      'يعطيك العافيه',
      'how are you',
      'good morning',
      'good evening',
      'thank you',
    ],
    keywords: [
      'مرحبا',
      'اهلا',
      'هلا',
      'سلام',
      'كيفك',
      'اخبارك',
      'شكرا',
      'يسلمو',
      'مشكور',
      'hello',
      'hi',
      'hey',
      'thanks',
    ],
    buildReply: ({ lang, restaurantName }) => {
      const restLabel = restaurantName ? ` «${restaurantName}»` : '';
      return lang === 'ar'
        ? `أهلاً وسهلاً بك في Menu Plus${restLabel}! يسعدني جداً مساعدتك مجاناً في أي وقت.\n\nاسألني بأي طريقة تحب عن:\n• إضافة الأقسام والأصناف والأسعار والصور\n• الطلبات، صوت التنبيه، الفواتير والرقم الضريبي\n• حجز الطاولات، باركود QR، أو ربط الطابعات\n• إعدادات التوصيل، الألوان، المشرفين، أو الباقات\n\nاكتب سؤالك أو الشيء الذي لم تفهمه وسأشرحه لك فوراً خطوة بخطوة.`
        : `Welcome to Menu Plus${restLabel}! I am here to help you completely free anytime.\n\nAsk me anything about:\n• Adding categories, dishes, prices & photos\n• Orders, sound alerts, receipts & tax TRN\n• Table bookings, QR codes & thermal printers\n• Delivery fees, colors, supervisors, or subscription plans.`;
    },
  },
  {
    id: 'platform_overview',
    suggestedTab: 'overview',
    suggestedSettingsSection: 'none',
    phrases: [
      'ما فهمت',
      'مش فاهم',
      'مو فاهم',
      'لا افهم',
      'كيف اشتغل',
      'كيف ابدا',
      'كيف ابدا استخدم',
      'كيف استخدم المنصه',
      'ما هي المنصه',
      'شو هي المنصه',
      'فهمني المنصه',
      'شرح المنصه',
      'اول خطوه',
      'what is menu plus',
      'how does it work',
      'how to start',
      'i dont understand',
    ],
    keywords: [
      'فهمني',
      'شرح',
      'ابدا',
      'بدايه',
      'منصه',
      'نظام',
      'توجيه',
      'مساعده',
      'خطوات',
      'guide',
      'overview',
      'tutorial',
      'help',
    ],
    buildReply: ({ lang, surface }) => {
      if (lang === 'en') {
        return `Menu Plus lets you build a full digital QR menu and order system for your restaurant in 4 simple steps:\n\n1) Add Categories & Dishes: Go to "Dishes & Categories", create your sections, then add items with prices, photos, and discounts.\n2) Customize Your Look & Delivery: In "Settings", set your restaurant logo, colors, currency, delivery fee, and Google Maps location.\n3) Share Your QR & Link: From "QR Studio", download or print your menu QR code and table QR codes.\n4) Receive Orders & Print: Every new order plays an alert sound in "Orders" with customer & kitchen receipts ready to print.`;
      }
      return `فكرة منصة Menu Plus بسيطة جداً وتعمل في 4 خطوات واضحة:\n\n1️⃣ إضافة الأقسام والأصناف: من تبويب «الأقسام والعناصر» أنشئ أقسام مطعمك (مثل: مشويات، مقبلات، مشروبات) ثم أضف الأطباق بالأسعار والصور.\n2️⃣ تخصيص الهوية والتوصيل: من «الإعدادات» حدد الشعار، الألوان، العملة، رسوم التوصيل، وموقع المطعم.\n3️⃣ مشاركة الرابط وباركود QR: من تبويب «الباركود QR» تحصل على رابط منيو مباشر وباركود جاهز للطباعة على الطاولات.\n4️⃣ استقبال الطلبات والفواتير: أي طلب يرسله الزبون يصل فوراً لتبويب «الطلبات» مع صوت تنبيه وطباعة فورية لـ فاتورة العميل وفاتورة الأقسام.${
        surface === 'landing'
          ? '\n\nسجّل حسابك مجاناً خلال دقيقة (تجربة مجانية 7 أيام) للبدء فوراً!'
          : ''
      }`;
    },
  },
  {
    id: 'menu_items',
    suggestedTab: 'menu',
    suggestedSettingsSection: 'none',
    phrases: [
      'اضافه صنف',
      'اضافه طبق',
      'اضيف صنف',
      'اضيف طبق',
      'اضافه قسم',
      'اضيف قسم',
      'صور متعدده',
      'صور متحركه',
      'سعرات حراريه',
      'تعديل السعر',
      'add dish',
      'add item',
      'add category',
    ],
    keywords: [
      'صنف',
      'اصناف',
      'طبق',
      'اطباق',
      'اكل',
      'وجبه',
      'قسم',
      'اقسام',
      'تصنيف',
      'تصنيفات',
      'سعرات',
      'خصم',
      'خصومات',
      'صور',
      'صوره',
      'منيو',
      'dish',
      'dishes',
      'item',
      'items',
      'category',
      'categories',
      'calories',
      'discount',
    ],
    buildReply: ({ lang }) => {
      if (lang === 'en') {
        return `How to manage your menu & categories:\n\n1) Open the "Dishes & Categories" tab.\n2) Add Categories (Trial: 5, Starter: 7, Pro: 9, Enterprise Monthly/Annual: Unlimited) and set each category's exact display order (1 to N).\n3) Add each Dish: enter Arabic/English name, price, optional discount %, calories, cooking method, and one or more photos.\n4) Toggle availability anytime if an item runs out during service.`;
      }
      return `لإضافة وتنظيم الأصناف والأقسام في منيو مطعمك:\n\n1) افتح تبويب «الأقسام والعناصر» في لوحة التحكم.\n2) أنشئ الأقسام وحدد ترتيب كل قسم برقم من 1 (الأول) حتى الأخير (التجربة: 5 أقسام/15 صنفاً، الأساسية: 7 أقسام/30 صنفاً، الاحترافية: 9 أقسام/75 صنفاً، وباقة الأعمال خاصة السنوية: بلا حدود).\n3) اضغط «إضافة صنف جديد» واكتب اسم الطبق، السعر، نسبة الخصم (اختياري)، السعرات الحرارية، وارفع صورة أو عدة صور.\n4) يمكنك إخفاء أي صنف مؤقتاً بنقرة واحدة عند نفاده دون حذفه.`;
    },
  },
  {
    id: 'orders_invoices',
    suggestedTab: 'orders',
    suggestedSettingsSection: 'none',
    phrases: [
      'رقم الطلب',
      'الغاء الطلب',
      'كود الالغاء',
      'رقم ضريبي',
      'فاتوره العميل',
      'التقرير الشهري',
      'كشف شهري',
      'تصل الطلبات',
      'استقبال الطلبات',
      'order number',
      'cancel order',
      'monthly report',
      'tax number',
    ],
    keywords: [
      'طلب',
      'طلبات',
      'اوردر',
      'اوردرات',
      'فاتوره',
      'فواتير',
      'نغمه',
      'تنبيه',
      'بحث',
      'تسلسلي',
      'الغاء',
      'ملغي',
      'ملغى',
      'ضريبي',
      'ضريبه',
      'trn',
      'pos',
      'كاش',
      'بطاقه',
      'شهري',
      'تقرير',
      'كشف',
      'order',
      'orders',
      'receipt',
      'invoice',
      'cancel',
      'report',
    ],
    buildReply: ({ lang }) => {
      if (lang === 'en') {
        return `Orders, Receipts & Monthly Reports work automatically:\n\n• Sequential Numbers & Search: Orders are numbered #1, #2, #3... and you can search instantly by order number.\n• Audio Alerts: New orders and cancelled orders each play a distinct sound alert.\n• Payment Method: Guests choose Cash or Bank Card (POS machine) when ordering.\n• Safe Cancellation: Cancelling requires the Owner PIN + selecting the Owner or Supervisor name; cancelled orders are permanently locked and marked "Cancelled".\n• Invoices & TRN: Customer receipts show all prices, delivery fee, and optional TRN tax number (set in Settings).\n• Monthly Report: Export your full monthly sales & cancellations PDF or CSV right from the Orders tab.`;
      }
      return `إدارة الطلبات والفواتير في المنصة مصممة لسهولة العمل:\n\n• أرقام تسلسلية وبحث فوري: كل طلب يأخذ رقماً تسلسلياً (#1، #2، #3...) ويمكنك البحث برقم الطلب مباشرة.\n• نغمات صوتية: يصدر صوت تنبيه خاص عند وصول طلب جديد وصوت مختلف عند إلغاء طلب.\n• طريقة الدفع: يختار الزبون الدفع «كاش» أو «بطاقة بنكية عبر جهاز POS».\n• حماية الإلغاء: لا يُلغى الطلب إلا بكود المالك مع اختيار اسم المالك أو المشرف، وبعد الإلغاء يُقفل الطلب نهائياً ولا يمكن تعديله.\n• الفواتير والرقم الضريبي TRN: فاتورة العميل تعرض الأسعار ورسوم التوصيل والرقم الضريبي (إن أضفته في الإعدادات)، ويمكنك تحميل التقرير الشهري PDF أو CSV من صفحة الطلبات.`;
    },
  },
  {
    id: 'printers',
    suggestedTab: 'settings',
    suggestedSettingsSection: 'printers',
    phrases: [
      'فاتوره الاقسام',
      'طابعه حراريه',
      'ربط الطابعه',
      'توجيه الاقسام',
      'برينت بريدج',
      'thermal printer',
      'print bridge',
      'kitchen ticket',
    ],
    keywords: [
      'طابعه',
      'طابعات',
      'طباعه',
      'حراريه',
      'مطبخ',
      'كاشير',
      'bridge',
      'ip',
      '9100',
      '80mm',
      '58mm',
      'usb',
      'printer',
      'printers',
      'print',
    ],
    buildReply: ({ lang }) => {
      if (lang === 'en') {
        return `Thermal Printer Setup:\n\n1) Customer Receipt vs Plain Department Ticket: Customer receipts print prices & optional TRN, while Kitchen/Department tickets print ONLY dish names routed automatically to their category section without prices.\n2) Plans: Free trial does not unlock thermal printers; Starter unlocks 1 cashier printer; Pro & Enterprise support multiple category-routed printers.\n3) Connection: Go to Settings → Printers to configure network IP (Port 9100), USB/System print, or download the one-click Local Print Bridge script for Windows/Mac.`;
      }
      return `شرح الطابعات الحرارية وفاتورة الأقسام:\n\n1️⃣ نوعان من الطباعة:\n• فاتورة العميل: تشمل الأصناف والأسعار ورسوم التوصيل والرقم الضريبي TRN.\n• فاتورة الأقسام (المطبخ/المشروبات): سادة تماماً بدون أسعار وبدون TRN، وتُوجَّه تلقائياً لكل قسم حسب تصنيف الصنف.\n2️⃣ الباقات: الطباعة الحرارية مقفلة في التجربة المجانية، الباقة الأساسية ($9.99) تدعم طابعة واحدة، والاحترافية والأعمال تدعمان عدة طابعات للأقسام.\n3️⃣ الربط: من الإعدادات ← قسم الطابعات، اختر طابعة الشبكة (IP + منفذ 9100) أو نزّل ملف Print Bridge للطباعة التلقائية.`;
    },
  },
  {
    id: 'delivery_maps',
    suggestedTab: 'settings',
    suggestedSettingsSection: 'order_settings',
    phrases: [
      'رسوم التوصيل',
      'توصيل مجاني',
      'تتبع السائق',
      'اسم البناء',
      'رقم الشقه',
      'تحديد الموقع',
      'delivery fee',
      'free delivery',
      'driver tracking',
    ],
    keywords: [
      'توصيل',
      'دلفري',
      'رسوم',
      'شحن',
      'سائق',
      'مندوب',
      'خريطه',
      'gps',
      'موقع',
      'بناء',
      'طابق',
      'شقه',
      'امارات',
      'delivery',
      'driver',
      'fee',
      'map',
    ],
    buildReply: ({ lang }) => {
      if (lang === 'en') {
        return `Delivery Fees, Customer Address & Map:\n\n1) Go to Settings → Order & Delivery Settings.\n2) Set your Delivery Fee amount (in your selected currency), or enable "Free Delivery" so receipts show Free Delivery.\n3) When ordering delivery, guests enter their phone with country code (UAE +971 supported), Building Name, Floor, Apartment Number, and pin their address on the interactive map.\n4) You can also share the dedicated Driver Portal link (?driver=<slug>) for live courier GPS updates.`;
      }
      return `إعداد التوصيل والرسوم والخريطة:\n\n1) افتح «الإعدادات ← إعدادات الطلبات والتوصيل».\n2) حدد قيمة «رسوم التوصيل» بالعملة التي اخترتها، أو فعّل خيار «توصيل مجاني» ليظهر في الفاتورة «توصيل مجاني» وتُلغى الرسوم.\n3) عند طلب الزبون للتوصيل، يدخل رقم هاتفه مع كود الدولة (بما فيها الإمارات +971)، اسم البناء، الطابق، ورقم الشقة، ويحدد موقعه على الخريطة التفاعلية مجاناً.\n4) يتوفر أيضاً رابط خاص للمندوب لتحديث موقع التوصيل المباشر.`;
    },
  },
  {
    id: 'tables_reservations',
    suggestedTab: 'tables',
    suggestedSettingsSection: 'none',
    phrases: [
      'حجز طاوله',
      'حجز الطاولات',
      'من الساعه',
      'الى الساعه',
      'افراغ الطاوله',
      'table booking',
      'table reservation',
    ],
    keywords: [
      'طاوله',
      'طاولات',
      'حجز',
      'حجوزات',
      'مؤقت',
      'صاله',
      'عائلات',
      'vip',
      'كرسي',
      'كراسي',
      'table',
      'tables',
      'reservation',
      'reservations',
      'booking',
    ],
    buildReply: ({ lang }) => {
      if (lang === 'en') {
        return `Interactive Timed Table Reservations:\n\n1) Open the "Tables & Bookings" tab (up to 5 tables in trial, disabled in Starter, up to 20 in Pro, unlimited in Enterprise).\n2) Add each table with its number, seats count, type (Indoor, Family, Outdoor, VIP), and photo.\n3) Guests pick their table and choose "From Time → To Time". Once the booking ends, the table becomes available automatically—or you can release it early with one tap.`;
      }
      return `نظام الطاولات والحجز المؤقت:\n\n1) افتح تبويب «الطاولات والحجوزات» (التجربة المجانية حتى 5 طاولات، الأساسية بدون طاولات، الاحترافية حتى 20، الأعمال لا محدود).\n2) أضف رقم الطاولة، عدد الكراسي، النوع (داخلية، عائلات، خارجية، VIP)، وصورة الطاولة.\n3) يختار الزبون الطاولة ويحدد وقت الحجز «من الساعة ← إلى الساعة»، وتتحرر الطاولة تلقائياً عند انتهاء الوقت، أو يمكنك إنهاؤه يدوياً مبكراً بزر واحد عند مغادرة الضيوف.`;
    },
  },
  {
    id: 'qr_links',
    suggestedTab: 'qr',
    suggestedSettingsSection: 'none',
    phrases: [
      'رابط المنيو',
      'طباعه الباركود',
      'كود الطاوله',
      'menu link',
      'qr code',
    ],
    keywords: [
      'باركود',
      'qr',
      'رابط',
      'لينك',
      'مشاركه',
      'كود',
      'مسح',
      'scan',
      'link',
      'share',
    ],
    buildReply: ({ lang }) => {
      if (lang === 'en') {
        return `Your Direct Menu Link & QR Codes:\n\n• Open "QR Studio" to copy your clean short menu URL (e.g. https://menuplus.online/your-slug).\n• Download high-resolution QR codes for your whole menu or generate per-table QR codes so dine-in orders show the exact table number automatically.`;
      }
      return `رابط المنيو المباشر واستوديو QR:\n\n• افتح تبويب «الباركود QR» لنسخ الرابط المختصر المباشر لمطعمك ومشاركته في إنستغرام وواتساب.\n• يمكنك تحميل أو طباعة باركود QR رئيسي للمطعم أو باركود مخصص لكل طاولة بحيث عند مسحه يظهر رقم الطاولة تلقائياً مع الطلب.`;
    },
  },
  {
    id: 'appearance_colors',
    suggestedTab: 'settings',
    suggestedSettingsSection: 'appearance',
    phrases: [
      'تغيير الالوان',
      'لون الخلفيه',
      'صوره الغلاف',
      'تغيير الشعار',
      'menu colors',
      'upload logo',
    ],
    keywords: [
      'لون',
      'الوان',
      'ثيم',
      'مظهر',
      'خلفيه',
      'شعار',
      'لوجو',
      'غلاف',
      'ذهبي',
      'خط',
      'color',
      'colors',
      'theme',
      'logo',
      'cover',
      'appearance',
    ],
    buildReply: ({ lang }) => {
      if (lang === 'en') {
        return `Customize Your Menu Look & Branding:\n\n1) Open Settings → Appearance & Colors.\n2) Upload your restaurant logo and cover banner.\n3) Choose an accent theme (Royal Gold, Emerald, Ruby, or Ivory) and set custom background, text, price, and description colors with live preview.`;
      }
      return `لتخصيص ألوان ومظهر منيو مطعمك:\n\n1) افتح «الإعدادات ← المظهر والألوان».\n2) ارفع شعار المطعم (Logo) وصورة الغلاف.\n3) اختر الثيم اللوني المناسب وعدّل لون الخلفية، لون النصوص، ولون الأسعار بحرية مع معاينة فورية في المنيو العام.`;
    },
  },
  {
    id: 'reviews_faq_social',
    suggestedTab: 'settings',
    suggestedSettingsSection: 'about',
    phrases: [
      'تقييم العملاء',
      'اسئله شائعه',
      'روابط التواصل',
      'مواقع التواصل',
      'موقع المطعم',
      'customer reviews',
      'food faq',
      'social links',
    ],
    keywords: [
      'تقييم',
      'تقييمات',
      'نجوم',
      'تعليق',
      'اسئله',
      'شائعه',
      'سوال',
      'انستغرام',
      'واتساب',
      'فيسبوك',
      'تيكتوك',
      'سناب',
      'تليجرام',
      'عنوان',
      'شارع',
      'reviews',
      'review',
      'faq',
      'social',
      'instagram',
      'address',
    ],
    buildReply: ({ lang }) => {
      if (lang === 'en') {
        return `Location, Social Links, Reviews & Food FAQs:\n\n1) Open Settings → About, Location & Social Links to enter your street address, map pin, and Instagram/TikTok/Facebook/Snapchat/X/Telegram links.\n2) Enable Customer Reviews and Food FAQs so guests can rate dishes or ask questions at the bottom of your menu.\n3) All new reviews and customer food questions appear directly in your Dashboard so you can reply or toggle their visibility anytime.`;
      }
      return `إدارة الموقع والروابط والتقييمات والأسئلة الشائعة:\n\n1) من «الإعدادات ← النبذة والموقع والروابط» أضف عنوان المطعم والشارع، ثبت موقعه على الخريطة، وأضف روابط حساباتك الاجتماعية.\n2) يمكنك تفعيل «تقييم العملاء» و«الأسئلة الشائعة حول الأكل» لتظهر أسفل المنيو.\n3) أي تقييم أو سؤال يرسله الزبون يظهر لك في قسم خاص داخل لوحة التحكم للرد عليه أو التحكم بظهوره.`;
    },
  },
  {
    id: 'working_hours_currency',
    suggestedTab: 'settings',
    suggestedSettingsSection: 'basics',
    phrases: [
      'تغيير العمله',
      'اضافه فرع',
      'مطعم جديد',
      'اوقات العمل',
      'ساعات العمل',
      'working hours',
      'add branch',
      'change currency',
    ],
    keywords: [
      'عمله',
      'درهم',
      'ريال',
      'دولار',
      'دينار',
      'فرع',
      'فروع',
      'ساعات',
      'دوام',
      'اوقات',
      'اسم المطعم',
      'currency',
      'branch',
      'branches',
      'hours',
    ],
    buildReply: ({ lang }) => {
      if (lang === 'en') {
        return `Basics, Currency, Working Hours & Branches:\n\n• Change restaurant name, currency symbol, WhatsApp number, and TRN tax number in Settings → Basics & Currency.\n• Set daily opening hours under Settings → Working Hours.\n• Add additional branches/restaurants from the restaurant switcher at the top of your dashboard (up to 3 in Pro, up to 15 in Enterprise).`;
      }
      return `تعديل الأساسيات والعملة وأوقات العمل والفروع:\n\n• لتغيير اسم المطعم أو العملة (درهم، ريال، دولار...) أو رقم الواتساب أو الرقم الضريبي TRN: افتح «الإعدادات ← الأساسيات والعملة».\n• لتحديد ساعات الدوام اليومية: افتح «الإعدادات ← أوقات العمل».\n• لإضافة مطعم أو فرع جديد: استخدم قائمة تبديل المطاعم في أعلى لوحة التحكم (الاحترافية تدعم حتى 3 فروع والأعمال حتى 15 فرعاً).`;
    },
  },
  {
    id: 'team_supervisors',
    suggestedTab: 'overview',
    suggestedSettingsSection: 'none',
    phrases: [
      'اضافه مشرف',
      'دعوه مشرف',
      'اضافه ويتر',
      'صلاحيات المشرف',
      'add supervisor',
      'add waiter',
    ],
    keywords: [
      'مشرف',
      'مشرفين',
      'ويتر',
      'نادل',
      'كابتن',
      'طاقم',
      'فريق',
      'موظف',
      'صلاحيات',
      'دعوه',
      'supervisor',
      'supervisors',
      'waiter',
      'waiters',
      'staff',
      'permissions',
    ],
    buildReply: ({ lang }) => {
      if (lang === 'en') {
        return `Supervisors & Waiter Team:\n\n• Invite up to 3 Supervisors per restaurant from the Overview team section and choose their exact permissions (Menu, Orders, Cancelling Orders, Tables, Printers, Settings, Stats).\n• Only the restaurant owner can delete supervisors or change the Order Cancellation PIN.\n• You can also create Waiter staff profiles with unique waiter codes.`;
      }
      return `إدارة المشرفين والويتر:\n\n• يمكنك إضافة حتى 3 مشرفين من قسم فريق العمل في «النظرة العامة» وتحديد صلاحيات كل مشرف بدقة (إدارة المنيو، الطلبات، إلغاء الطلبات، الطاولات، الطابعات، الإعدادات، الإحصائيات).\n• حذف المشرفين وتغيير كود إلغاء الطلبات صلاحية حصرية لمالك المطعم فقط.\n• يمكنك أيضاً إضافة طاقم الويتر برموز تعريف خاصة بكل ويتر.`;
    },
  },
  {
    id: 'plans_paypal',
    suggestedTab: 'billing',
    suggestedSettingsSection: 'none',
    phrases: [
      'اسعار الباقات',
      'كم الاشتراك',
      'كم السعر',
      'تجربه مجانيه',
      'تفعيل الباقه',
      'الدفع باي بال',
      'subscription plans',
      'how much',
    ],
    keywords: [
      'باقه',
      'باقات',
      'اشتراك',
      'اشتراكات',
      'سعر',
      'اسعار',
      'تجربه',
      'مجاني',
      'مجانيه',
      'ترقيه',
      'باي بال',
      'paypal',
      'plan',
      'plans',
      'pricing',
      'price',
      'subscription',
      'trial',
      'upgrade',
    ],
    buildReply: ({ lang }) => {
      if (lang === 'en') {
        return `Menu Plus Plans & Instant Activation:\n\n• 7-Day Free Trial: Up to 15 dishes, 5 categories, 5 tables, 1 branch (thermal printers locked).\n• Starter ($9.99/mo or $99.99/yr): Up to 30 dishes & 7 categories, 1 branch, unlocks 1 cashier printer, removes Menu Plus footer branding.\n• Pro ($14.99/mo or $149.99/yr): Up to 75 dishes & 9 categories, 20 timed tables, multi-printer routing, 3 branches & POS hub.\n• Enterprise ($19.99/mo or $199.99/yr — especially Annual): Unlimited dishes, categories & tables, multi-printer routing, up to 15 branches.\n• Completing PayPal checkout activates your plan immediately & automatically.`;
      }
      return `تفاصيل الباقات والتجربة المجانية:\n\n• التجربة المجانية (7 أيام): حتى 15 صنفاً و 5 أقسام، 5 طاولات، فرع واحد (بدون طابعات حرارية).\n• الباقة الأساسية ($9.99 شهرياً أو $99.99 سنوياً): حتى 30 صنفاً و 7 أقسام، طابعة كاشير واحدة، فرع واحد، مع إزالة عبارة Menu Plus.\n• الباقة الاحترافية ($14.99 شهرياً أو $149.99 سنوياً): حتى 75 صنفاً و 9 أقسام، 20 طاولة بالحجز المؤقت، تعدد الطابعات، وحتى 3 فروع وربط POS.\n• باقة الأعمال ($19.99 شهرياً أو $199.99 سنوياً — خاصة الاشتراك السنوي): أصناف وأقسام وطاولات بلا حدود نهائياً، توجيه طابعات الأقسام، وحتى 15 فرعاً.\n\nعند الدفع عبر PayPal تتفعل الباقة فوراً وبشكل تلقائي من تبويب «الباقات والاشتراك».`;
    },
  },
  {
    id: 'auth_account',
    suggestedTab: 'none',
    suggestedSettingsSection: 'none',
    phrases: [
      'نسيت كلمه المرور',
      'اعاده تعيين',
      'تسجيل الدخول',
      'انشاء حساب',
      'تسجيل الخروج',
      'استرجاع المطعم',
      'forgot password',
      'sign in',
      'sign up',
    ],
    keywords: [
      'حساب',
      'دخول',
      'تسجيل',
      'خروج',
      'نسيت',
      'باسورد',
      'كلمه المرور',
      'غوغل',
      'جوجل',
      'google',
      'ايميل',
      'تفعيل',
      'login',
      'register',
      'password',
      'account',
    ],
    buildReply: ({ lang }) => {
      if (lang === 'en') {
        return `Account Sign-In, Password Reset & Automatic Restore:\n\n• Sign up or log in using Google or verified Email/Password.\n• If you forgot your password, click "Forgot password?" on the Sign In screen to receive an official reset link.\n• Whenever you log out and log back in with the same email or Google account, your restaurant, menu, orders, and settings are restored automatically.`;
      }
      return `بخصوص الحساب وتسجيل الدخول:\n\n• يمكنك التسجيل أو الدخول عبر Google أو عبر البريد الإلكتروني الموثّق.\n• إذا نسيت كلمة المرور، اضغط على «هل نسيت كلمة المرور؟» في نافذة تسجيل الدخول وأدخل بريدك ليصلك رابط إعادة التعيين.\n• عند تسجيل الخروج ثم العودة بنفس البريد أو حساب Google، يتم استرجاع مطعمك وكافة بياناتك تلقائياً دون إنشاء مطعم جديد.`;
    },
  },
];

const FOLLOW_UP_PHRASES = [
  'اشرح اكثر',
  'اشرحلي',
  'بالتفصيل',
  'تفاصيل اكثر',
  'اعطني تفاصيل',
  'طيب كيف',
  'كيف يعني',
  'وين الاقيها',
  'وين القاها',
  'وين القاه',
  'وين مكانها',
  'ما فهمت هذه',
  'وضح اكثر',
  'explain more',
  'more details',
  'in detail',
  'where is it',
  'how exactly',
];

export function answerWithFreeMenuPlusGuide(
  ctx: FreeAssistantRequest
): FreeAssistantResponse {
  const hasArabic = /[\u0600-\u06FF]/.test(ctx.message);
  const wordCount = ctx.message.trim().split(/\s+/).filter(Boolean).length;
  const effectiveLang: 'ar' | 'en' =
    hasArabic ? 'ar' : wordCount >= 3 && /[a-zA-Z]{3,}/.test(ctx.message) ? 'en' : ctx.lang;
  const effectiveCtx: FreeAssistantRequest = { ...ctx, lang: effectiveLang };

  const norm = normalizeText(ctx.message);
  if (!norm) {
    return {
      reply: GUIDE_TOPICS[1].buildReply(effectiveCtx),
      suggestedTab: 'overview',
      suggestedSettingsSection: 'none',
    };
  }

  // Handle explicit short follow-up questions using the previous user turn first
  if (
    Array.isArray(ctx.history) &&
    ctx.history.length > 0 &&
    wordCount <= 8 &&
    FOLLOW_UP_PHRASES.some((fp) => norm.includes(normalizeText(fp)))
  ) {
    const prevUserTurns = ctx.history.filter((h) => h.role === 'user');
    const lastQuestion = prevUserTurns[prevUserTurns.length - 1]?.text;
    if (lastQuestion && normalizeText(lastQuestion) !== norm) {
      return answerWithFreeMenuPlusGuide({
        ...effectiveCtx,
        message: lastQuestion,
        history: [],
      });
    }
  }

  // Score every topic based on phrase matches & keyword matches
  let bestTopic: GuideTopic | null = null;
  let bestScore = 0;

  for (const topic of GUIDE_TOPICS) {
    let score = 0;
    for (const phrase of topic.phrases) {
      const pNorm = normalizeText(phrase);
      if (pNorm && norm.includes(pNorm)) {
        score += 5;
      }
    }
    const tokens = norm.split(' ');
    for (const kw of topic.keywords) {
      const kwNorm = normalizeText(kw);
      if (!kwNorm) continue;
      if (tokens.includes(kwNorm)) {
        score += 3;
      } else if (kwNorm.length >= 3 && norm.includes(kwNorm)) {
        score += 2;
      }
    }
    // Slight preference to specific functional topics over generic greeting if user also asked a real question
    if (topic.id !== 'greeting' && score > 0) {
      score += 0.5;
    }
    if (score > bestScore) {
      bestScore = score;
      bestTopic = topic;
    }
  }

  if (bestTopic && bestScore >= 2) {
    return {
      reply: bestTopic.buildReply(effectiveCtx),
      suggestedTab: bestTopic.suggestedTab,
      suggestedSettingsSection: bestTopic.suggestedSettingsSection,
    };
  }

  // Friendly intelligent fallback so the user NEVER gets an error and immediately understands what they can ask
  const fallbackReply =
    effectiveLang === 'en'
      ? `I am here to help you with anything in Menu Plus! Here are the main things I can explain step by step:\n\n1) Adding dishes, categories, prices & photos\n2) Receiving orders, alert sounds, receipts & TRN tax number\n3) Setting delivery fees, free delivery & map location\n4) Timed table bookings & printable QR codes\n5) Connecting thermal printers & managing subscription plans\n\nWrite any word or question (for example: "How do I add a dish?" or "Delivery fee") and I will guide you right away.`
      : `أهلاً بك! لم ألتقط النقطة المحددة في سؤالك، لكن يسعدني مساعدتك فوراً في أي شيء داخل منصة Menu Plus.\n\nاكتب لي بكلمات بسيطة عمّا تريد معرفته، مثل:\n1) «كيف أضيف صنف أو قسم؟»\n2) «كيف أستقبل الطلبات أو أطبع الفاتورة والرقم الضريبي؟»\n3) «كيف أحدد رسوم التوصيل أو أربط الطابعة؟»\n4) «كيف يعمل حجز الطاولات وباركود QR؟»\n5) «تفاصيل الباقات أو المشرفين»\n\nوستجد الجواب الشافي مع زر يأخذك مباشرة للمكان المطلوب.`;

  return {
    reply: fallbackReply,
    suggestedTab: ctx.surface === 'dashboard' ? 'overview' : 'none',
    suggestedSettingsSection: 'none',
  };
}
