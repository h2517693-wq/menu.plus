import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  BarChart3,
  Bell,
  BellRing,
  Bot,
  Building2,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  CreditCard,
  Edit3,
  ExternalLink,
  Eye,
  FileDown,
  FileText,
  Flame,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  Info,
  Instagram,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Navigation,
  Palette,
  Phone,
  Plus,
  Printer,
  QrCode,
  Receipt,
  RotateCcw,
  Search,
  Send,
  Settings,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Store,
  Timer,
  Trash2,
  Truck,
  User,
  Users,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  clearAllNotifications,
  createCategory,
  createItem,
  createRestaurant,
  createTable,
  deleteCategory,
  deleteItem,
  deleteNotification,
  deleteTable,
  markNotificationsRead,
  updateItem,
  updateOrderStatus,
  updateOrderTracking,
  updateReservationStatus,
  updateRestaurant,
  updateTable,
} from '../lib/api';
import { SUPPORTED_CURRENCIES } from '../lib/currencies';
import { downloadOrdersReportPdf } from '../lib/pdfExport';
import { playOrderAlertSound } from '../lib/soundAlerts';
import {
  createSampleTestOrder,
  getBrowserHardwarePrintSupport,
  pairSerialThermalPrinter,
  pairUsbThermalPrinter,
  printOrderToRegisteredPrinter,
} from '../lib/thermalPrinter';
import {
  SUBSCRIPTION_PLANS,
  type AccentTheme,
  type BillingCycle,
  type CustomerOrder,
  type Language,
  type MenuCategory,
  type MenuItem,
  type OrderAcceptanceMode,
  type OrderStatus,
  type PaymentRecord,
  type PlanId,
  type PrinterConfig,
  type PrinterConnectionType,
  type PrinterPaperWidth,
  type PublicPlatformConfig,
  type PublicUser,
  type ReservationStatus,
  type Restaurant,
  type RestaurantNotification,
  type RestaurantTable,
  type TableReservation,
  type TableStatus,
  type TableType,
} from '../types';
import { QrStudioPanel } from './QrStudioPanel';
import { CheckoutModal } from './CheckoutModal';
import { ThermalReceiptModal } from './ThermalReceiptModal';
import { MinePlusAssistant, openMinePlusAssistantDrawer } from './MinePlusAssistant';
import { DeliveryMapPicker } from './DeliveryMapPicker';
import { formatElapsedArabic } from './DeliveryTrackingView';
import tableIndoorImg from '../assets/images/table_indoor_lounge_1795740923553.jpg';
import tableFamilyImg from '../assets/images/table_family_dining_1795740924036.jpg';
import tableOutdoorImg from '../assets/images/table_outdoor_terrace_1795740924377.jpg';
import tableVipImg from '../assets/images/table_vip_royal_1795740924586.jpg';

interface RestaurantDashboardProps {
  lang: Language;
  onToggleLang: () => void;
  token: string;
  user: PublicUser;
  restaurants: Restaurant[];
  restaurant: Restaurant;
  categories: MenuCategory[];
  items: MenuItem[];
  payments: PaymentRecord[];
  tables: RestaurantTable[];
  orders: CustomerOrder[];
  reservations: TableReservation[];
  notifications: RestaurantNotification[];
  trialDaysRemaining?: number;
  isSubscriptionExpired?: boolean;
  config: PublicPlatformConfig;
  onRefresh: (restaurantId?: string) => Promise<void>;
  onSelectRestaurant: (restaurantId: string) => Promise<void>;
  onLogout: () => void;
  onBackHome: () => void;
  onOpenPublicMenu: (slug: string) => void;
  initialPlanSelection?: { planId: PlanId; cycle: BillingCycle } | null;
  onClearInitialPlan?: () => void;
  onOpenLegal?: () => void;
}

type DashTab =
  | 'overview'
  | 'orders'
  | 'menu'
  | 'qr'
  | 'tables'
  | 'settings'
  | 'team'
  | 'billing'
  | 'store'
  | 'help';

type SettingsSection =
  | 'hub'
  | 'basics'
  | 'appearance'
  | 'hours'
  | 'about'
  | 'order_settings'
  | 'printers';

const PRESET_DISH_IMAGES = [
  {
    labelAr: 'ستيك واغيو فاخر',
    labelEn: 'Wagyu Ribeye',
    url: '/src/assets/images/dish_wagyu_steak_1795615468930.jpg',
  },
  {
    labelAr: 'موزة ضأن بالزعفران',
    labelEn: 'Saffron Lamb',
    url: '/src/assets/images/dish_saffron_lamb_1795615468550.jpg',
  },
  {
    labelAr: 'باستا الكمأة السوداء',
    labelEn: 'Truffle Pasta',
    url: '/src/assets/images/dish_truffle_pasta_1795615469452.jpg',
  },
  {
    labelAr: 'كنافة بالفستق الحلبي',
    labelEn: 'Pistachio Kunafa',
    url: '/src/assets/images/dish_pistachio_kunafa_1795615469624.jpg',
  },
];

const BG_COLOR_PRESETS = [
  { hex: '#090807', ar: 'فحمي ملكي', en: 'Obsidian Black' },
  { hex: '#0A1F18', ar: 'أخضر زمردي داكن', en: 'Deep Emerald' },
  { hex: '#1B1114', ar: 'خمري فاخر', en: 'Velvet Burgundy' },
  { hex: '#111827', ar: 'أزرق ليلي', en: 'Midnight Slate' },
  { hex: '#FAF8F5', ar: 'عاجي دافئ', en: 'Warm Ivory' },
  { hex: '#FFFFFF', ar: 'أبيض ناصع', en: 'Crisp White' },
  { hex: '#F1F5F2', ar: 'أخضر ناعم', en: 'Soft Sage' },
  { hex: '#FDF6EC', ar: 'رملي ناعم', en: 'Sand Cream' },
];

const TABLE_TYPE_LABELS: Record<TableType, { ar: string; en: string }> = {
  indoor: { ar: 'صالة داخلية', en: 'Indoor' },
  family: { ar: 'عائلات', en: 'Family' },
  outdoor: { ar: 'خارجية', en: 'Outdoor' },
  vip: { ar: 'VIP خاصة', en: 'VIP' },
};

const DEFAULT_TABLE_IMAGES: Record<TableType, string> = {
  indoor: tableIndoorImg,
  family: tableFamilyImg,
  outdoor: tableOutdoorImg,
  vip: tableVipImg,
};

const ORDER_STATUS_LABELS: Record<OrderStatus, { ar: string; en: string; cls: string }> = {
  pending: {
    ar: 'بانتظار قبول المطعم',
    en: 'Awaiting Approval',
    cls: 'bg-amber-950/70 text-amber-300 border border-amber-500/40',
  },
  accepted: {
    ar: 'تم قبول الطلب',
    en: 'Accepted',
    cls: 'bg-emerald-950/70 text-emerald-300 border border-emerald-500/40',
  },
  new: {
    ar: 'طلب جديد',
    en: 'New',
    cls: 'bg-[#D4AF6A]/20 text-[#D4AF6A] border border-[#D4AF6A]/40',
  },
  preparing: {
    ar: 'قيد التحضير',
    en: 'Preparing',
    cls: 'bg-sky-950/70 text-sky-300 border border-sky-500/40',
  },
  ready: {
    ar: 'جاهز للاستلام / التوصيل',
    en: 'Ready',
    cls: 'bg-emerald-950/70 text-emerald-300 border border-emerald-500/40',
  },
  out_for_delivery: {
    ar: 'جاري التوصيل',
    en: 'Out for Delivery',
    cls: 'bg-amber-950/75 text-amber-300 border border-amber-500/45',
  },
  completed: {
    ar: 'مكتمل',
    en: 'Completed',
    cls: 'bg-[#191612] text-[#A89D8D] border border-[#2D261E]',
  },
  cancelled: {
    ar: 'ملغى',
    en: 'Cancelled',
    cls: 'bg-red-950/70 text-red-300 border border-red-500/40',
  },
};

async function compressImageFile(file: File, maxDim = 640): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export function RestaurantDashboard({
  lang,
  onToggleLang,
  token,
  user,
  restaurants,
  restaurant,
  categories,
  items,
  payments,
  tables,
  orders,
  reservations,
  notifications,
  trialDaysRemaining = 7,
  isSubscriptionExpired = false,
  config,
  onRefresh,
  onSelectRestaurant,
  onLogout,
  onBackHome,
  onOpenPublicMenu,
  initialPlanSelection,
  onClearInitialPlan,
  onOpenLegal,
}: RestaurantDashboardProps) {
  const isExpired = Boolean(isSubscriptionExpired || restaurant.subscriptionStatus === 'expired');
  const isTrial = restaurant.subscriptionStatus === 'trial' && !isExpired;
  const isAr = lang === 'ar';

  const [tab, setTab] = useState<DashTab>(initialPlanSelection ? 'billing' : 'overview');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const prevCountsRef = useRef<{ restId: string; orders: number; reservations: number } | null>(null);
  const [settingsSection, setSettingsSection] = useState<SettingsSection>('hub');
  const [settingsSearch, setSettingsSearch] = useState('');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [copiedDashUrl, setCopiedDashUrl] = useState(false);
  const [attentionOpen, setAttentionOpen] = useState(true);
  const [statusError, setStatusError] = useState('');
  const [statusNotice, setStatusNotice] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [optimisticReadAt, setOptimisticReadAt] = useState<number>(0);
  const [deletedNotifIds, setDeletedNotifIds] = useState<Set<string>>(() => new Set());
  const [nowOrderTickMs, setNowOrderTickMs] = useState<number>(() => Date.now());
  const [driverDrafts, setDriverDrafts] = useState<
    Record<string, { driverName: string; driverPhone: string; estimatedMinutes: string }>
  >({});
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [restDropdownOpen, setRestDropdownOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [helpQuery, setHelpQuery] = useState('');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Add New Restaurant Modal
  const [addRestOpen, setAddRestOpen] = useState(false);
  const [newRestName, setNewRestName] = useState('');
  const [newRestNameEn, setNewRestNameEn] = useState('');
  const [newRestCurrency, setNewRestCurrency] = useState('$');
  const [newRestWhatsapp, setNewRestWhatsapp] = useState('');
  const [newRestBg, setNewRestBg] = useState('#090807');
  const [newRestBusy, setNewRestBusy] = useState(false);

  // Thermal Receipt Modal & Orders PDF Period Export state
  const [receiptOrder, setReceiptOrder] = useState<CustomerOrder | null>(null);
  const [exportPeriod, setExportPeriod] = useState<
    'today' | '7d' | '30d' | 'month' | 'all' | 'custom'
  >('30d');
  const [exportFromDate, setExportFromDate] = useState(() => {
    const d = new Date(Date.now() - 29 * 86400000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  });
  const [exportToDate, setExportToDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  });

  // Menu filter & search
  const [catFilter, setCatFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Category creation
  const [newCatName, setNewCatName] = useState('');
  const [newCatNameEn, setNewCatNameEn] = useState('');
  const [catBusy, setCatBusy] = useState(false);

  // Table creation
  const [newTableNumber, setNewTableNumber] = useState('');
  const [newTableChairs, setNewTableChairs] = useState('4');
  const [newTableType, setNewTableType] = useState<TableType>('family');
  const [newTableNotes, setNewTableNotes] = useState('');
  const [newTableImage, setNewTableImage] = useState('');
  const [tableBusy, setTableBusy] = useState(false);

  // Item Modal state
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [itemName, setItemName] = useState('');
  const [itemNameEn, setItemNameEn] = useState('');
  const [itemCategoryId, setItemCategoryId] = useState('');
  const [itemDescription, setItemDescription] = useState('');
  const [itemPrice, setItemPrice] = useState('25');
  const [itemDiscount, setItemDiscount] = useState('0');
  const [itemImages, setItemImages] = useState<string[]>([PRESET_DISH_IMAGES[0].url]);
  const [itemAvailable, setItemAvailable] = useState(true);
  const [itemFeatured, setItemFeatured] = useState(false);
  const [itemSpicy, setItemSpicy] = useState(false);
  const [itemVegetarian, setItemVegetarian] = useState(false);
  const [itemIsNew, setItemIsNew] = useState(false);
  const [itemCalories, setItemCalories] = useState('');
  const [itemCookingMethod, setItemCookingMethod] = useState('');
  const [itemBusy, setItemBusy] = useState(false);

  // Settings & Branding state
  const [brandName, setBrandName] = useState(restaurant.name);
  const [brandNameEn, setBrandNameEn] = useState(restaurant.nameEn);
  const [brandTagline, setBrandTagline] = useState(restaurant.tagline);
  const [brandPhone, setBrandPhone] = useState(restaurant.phone);
  const [brandWhatsapp, setBrandWhatsapp] = useState(restaurant.whatsappNumber || restaurant.phone || '');
  const [brandEmail, setBrandEmail] = useState(restaurant.email || '');
  const [brandCurrency, setBrandCurrency] = useState(restaurant.currency);
  const [brandTheme, setBrandTheme] = useState<AccentTheme>(restaurant.accentTheme);
  const [brandBgColor, setBrandBgColor] = useState(restaurant.menuBgColor || '#090807');
  const [brandTextColor, setBrandTextColor] = useState(restaurant.menuTextColor || '');
  const [brandPriceColor, setBrandPriceColor] = useState(restaurant.menuPriceColor || '');
  const [brandDescColor, setBrandDescColor] = useState(restaurant.menuDescColor || '');
  const [brandLogo, setBrandLogo] = useState(restaurant.logoUrl);
  const [brandCoverImage, setBrandCoverImage] = useState(restaurant.coverImageUrl || '');
  const [brandWorkingHours, setBrandWorkingHours] = useState(restaurant.workingHours || '');
  const [brandAbout, setBrandAbout] = useState(restaurant.aboutText || '');
  const [brandAddress, setBrandAddress] = useState(restaurant.address || '');
  const [brandLat, setBrandLat] = useState<number | null>(
    typeof restaurant.locationLat === 'number' ? restaurant.locationLat : null
  );
  const [brandLng, setBrandLng] = useState<number | null>(
    typeof restaurant.locationLng === 'number' ? restaurant.locationLng : null
  );
  const [brandGoogleMapsUrl, setBrandGoogleMapsUrl] = useState(restaurant.googleMapsUrl || '');
  const [brandDriverName, setBrandDriverName] = useState(restaurant.defaultDriverName || '');
  const [brandDriverPhone, setBrandDriverPhone] = useState(restaurant.defaultDriverPhone || '');
  const [allowDelivery, setAllowDelivery] = useState(restaurant.allowDelivery !== false);
  const [allowPickup, setAllowPickup] = useState(restaurant.allowPickup !== false);
  const [allowDineIn, setAllowDineIn] = useState(restaurant.allowDineIn !== false);
  const [orderAcceptanceMode, setOrderAcceptanceMode] = useState<OrderAcceptanceMode>(
    restaurant.orderAcceptanceMode === 'auto' ? 'auto' : 'manual'
  );
  const [socTelegram, setSocTelegram] = useState(restaurant.socialLinks?.telegram || '');
  const [socFacebook, setSocFacebook] = useState(restaurant.socialLinks?.facebook || '');
  const [socInstagram, setSocInstagram] = useState(restaurant.socialLinks?.instagram || '');
  const [socTiktok, setSocTiktok] = useState(restaurant.socialLinks?.tiktok || '');
  const [socX, setSocX] = useState(restaurant.socialLinks?.x || '');
  const [socSnapchat, setSocSnapchat] = useState(restaurant.socialLinks?.snapchat || '');
  const [brandBusy, setBrandBusy] = useState(false);

  // Physical Thermal Printer registration state
  const [printerRegistered, setPrinterRegistered] = useState(
    Boolean(restaurant.printerConfig?.registered)
  );
  const [printerName, setPrinterName] = useState(restaurant.printerConfig?.printerName || '');
  const [printerConnectionType, setPrinterConnectionType] = useState<PrinterConnectionType>(
    restaurant.printerConfig?.connectionType || 'system'
  );
  const [printerPaperWidth, setPrinterPaperWidth] = useState<PrinterPaperWidth>(
    restaurant.printerConfig?.paperWidth || '80mm'
  );
  const [printerAutoPrint, setPrinterAutoPrint] = useState(
    Boolean(restaurant.printerConfig?.autoPrintNewOrders)
  );
  const [printerAutoCut, setPrinterAutoCut] = useState(
    restaurant.printerConfig?.autoCut !== false
  );
  const [printerCopies, setPrinterCopies] = useState(restaurant.printerConfig?.copies || 1);
  const [printerHeaderNote, setPrinterHeaderNote] = useState(
    restaurant.printerConfig?.headerNote || ''
  );
  const [printerFooterNote, setPrinterFooterNote] = useState(
    restaurant.printerConfig?.footerNote || ''
  );
  const [printerVendorId, setPrinterVendorId] = useState<number | undefined>(
    restaurant.printerConfig?.usbVendorId
  );
  const [printerProductId, setPrinterProductId] = useState<number | undefined>(
    restaurant.printerConfig?.usbProductId
  );
  const [printerBaudRate, setPrinterBaudRate] = useState<number>(
    restaurant.printerConfig?.serialBaudRate || 9600
  );
  const [printerBusy, setPrinterBusy] = useState(false);
  const [printingOrderId, setPrintingOrderId] = useState<string | null>(null);
  const seenOrderIdsRef = useRef<{ restId: string; ids: Set<string> } | null>(null);

  useEffect(() => {
    setOptimisticReadAt(0);
    setDeletedNotifIds(new Set());
  }, [restaurant.id]);

  useEffect(() => {
    if (tab !== 'orders') return;
    const t = window.setInterval(() => setNowOrderTickMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [tab]);

  useEffect(() => {
    setBrandName(restaurant.name);
    setBrandNameEn(restaurant.nameEn);
    setBrandTagline(restaurant.tagline);
    setBrandPhone(restaurant.phone);
    setBrandWhatsapp(restaurant.whatsappNumber || restaurant.phone || '');
    setBrandEmail(restaurant.email || '');
    setBrandCurrency(restaurant.currency);
    setBrandTheme(restaurant.accentTheme);
    setBrandBgColor(restaurant.menuBgColor || '#090807');
    setBrandTextColor(restaurant.menuTextColor || '');
    setBrandPriceColor(restaurant.menuPriceColor || '');
    setBrandDescColor(restaurant.menuDescColor || '');
    setBrandLogo(restaurant.logoUrl);
    setBrandCoverImage(restaurant.coverImageUrl || '');
    setBrandWorkingHours(restaurant.workingHours || '');
    setBrandAbout(restaurant.aboutText || '');
    setBrandAddress(restaurant.address || '');
    setBrandLat(typeof restaurant.locationLat === 'number' ? restaurant.locationLat : null);
    setBrandLng(typeof restaurant.locationLng === 'number' ? restaurant.locationLng : null);
    setBrandGoogleMapsUrl(restaurant.googleMapsUrl || '');
    setBrandDriverName(restaurant.defaultDriverName || '');
    setBrandDriverPhone(restaurant.defaultDriverPhone || '');
    setAllowDelivery(restaurant.allowDelivery !== false);
    setAllowPickup(restaurant.allowPickup !== false);
    setAllowDineIn(restaurant.allowDineIn !== false);
    setOrderAcceptanceMode(restaurant.orderAcceptanceMode === 'auto' ? 'auto' : 'manual');
    setSocTelegram(restaurant.socialLinks?.telegram || '');
    setSocFacebook(restaurant.socialLinks?.facebook || '');
    setSocInstagram(restaurant.socialLinks?.instagram || '');
    setSocTiktok(restaurant.socialLinks?.tiktok || '');
    setSocX(restaurant.socialLinks?.x || '');
    setSocSnapchat(restaurant.socialLinks?.snapchat || '');
    setPrinterRegistered(Boolean(restaurant.printerConfig?.registered));
    setPrinterName(restaurant.printerConfig?.printerName || '');
    setPrinterConnectionType(restaurant.printerConfig?.connectionType || 'system');
    setPrinterPaperWidth(restaurant.printerConfig?.paperWidth || '80mm');
    setPrinterAutoPrint(Boolean(restaurant.printerConfig?.autoPrintNewOrders));
    setPrinterAutoCut(restaurant.printerConfig?.autoCut !== false);
    setPrinterCopies(restaurant.printerConfig?.copies || 1);
    setPrinterHeaderNote(restaurant.printerConfig?.headerNote || '');
    setPrinterFooterNote(restaurant.printerConfig?.footerNote || '');
    setPrinterVendorId(restaurant.printerConfig?.usbVendorId);
    setPrinterProductId(restaurant.printerConfig?.usbProductId);
    setPrinterBaudRate(restaurant.printerConfig?.serialBaudRate || 9600);
  }, [restaurant]);

  // Ctrl+K shortcut for search bar (like screenshot)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Billing modal state
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(
    initialPlanSelection?.cycle || restaurant.billingCycle || 'monthly'
  );
  const [checkoutPlan, setCheckoutPlan] = useState<PlanId | null>(
    initialPlanSelection?.planId || null
  );

  // Poll incoming orders/reservations every 10s
  useEffect(() => {
    const id = setInterval(() => {
      onRefresh(restaurant.id).catch(() => undefined);
    }, 10000);
    return () => clearInterval(id);
  }, [onRefresh, restaurant.id]);

  // Trigger audio alert & optional auto-print whenever a new order or reservation arrives
  useEffect(() => {
    const prev = prevCountsRef.current;
    const currentOrderIds = new Set(orders.map((o) => o.id));
    if (!seenOrderIdsRef.current || seenOrderIdsRef.current.restId !== restaurant.id) {
      seenOrderIdsRef.current = { restId: restaurant.id, ids: currentOrderIds };
    } else {
      const freshNewOrders = orders.filter(
        (o) =>
          (o.status === 'accepted' || o.status === 'new') &&
          !seenOrderIdsRef.current!.ids.has(o.id)
      );
      orders.forEach((o) => seenOrderIdsRef.current!.ids.add(o.id));
      if (
        freshNewOrders.length > 0 &&
        restaurant.printerConfig?.registered &&
        restaurant.printerConfig?.autoPrintNewOrders
      ) {
        printOrderToRegisteredPrinter(freshNewOrders[0], restaurant, lang).catch((err) => {
          setStatusError(
            err instanceof Error
              ? err.message
              : isAr
              ? 'تعذر إرسال الطلب تلقائياً إلى الطابعة المسجلة.'
              : 'Auto-print dispatch to POS printer failed.'
          );
        });
      }
    }

    if (!prev || prev.restId !== restaurant.id) {
      prevCountsRef.current = {
        restId: restaurant.id,
        orders: orders.length,
        reservations: reservations.length,
      };
      return;
    }
    if (orders.length > prev.orders || reservations.length > prev.reservations) {
      if (soundEnabled) {
        playOrderAlertSound();
      }
      setStatusNotice(
        orders.length > prev.orders
          ? isAr
            ? 'وصل طلب جديد الآن! افتح «الطلبات والفواتير» للمتابعة والقبول.'
            : 'New customer order received!'
          : isAr
          ? 'وصل حجز طاولة جديد الآن!'
          : 'New table reservation received!'
      );
    }
    prevCountsRef.current = {
      restId: restaurant.id,
      orders: orders.length,
      reservations: reservations.length,
    };
  }, [orders, reservations.length, restaurant, soundEnabled, isAr, lang]);

  const currentPlan =
    SUBSCRIPTION_PLANS.find((p) => p.id === restaurant.planId) || SUBSCRIPTION_PLANS[0];
  const effectivePlanId: PlanId = isTrial ? 'enterprise' : restaurant.planId;
  const effectivePlanLimits =
    SUBSCRIPTION_PLANS.find((p) => p.id === effectivePlanId) || SUBSCRIPTION_PLANS[0];
  const canUseTables = effectivePlanId === 'pro' || effectivePlanId === 'enterprise';
  const canUseThermalPrinter = effectivePlanId === 'pro' || effectivePlanId === 'enterprise';
  const canUseChefFeatured = effectivePlanId === 'pro' || effectivePlanId === 'enterprise';
  const canUseEnterpriseAnalytics = effectivePlanId === 'enterprise';
  const itemsLimitReached =
    effectivePlanLimits.maxItems !== -1 && items.length >= effectivePlanLimits.maxItems;
  const categoriesLimitReached =
    effectivePlanLimits.maxCategories !== -1 && categories.length >= effectivePlanLimits.maxCategories;
  const branchesLimitReached = restaurants.length >= effectivePlanLimits.maxBranches;

  const [upgradePrompt, setUpgradePrompt] = useState<{
    titleAr: string;
    titleEn: string;
    descAr: string;
    descEn: string;
    recommendedPlan: PlanId;
  } | null>(null);

  const requestUpgrade = (
    recommendedPlan: PlanId,
    titleAr: string,
    titleEn: string,
    descAr: string,
    descEn: string
  ) => {
    setUpgradePrompt({ recommendedPlan, titleAr, titleEn, descAr, descEn });
  };

  const handleOpenAddRestaurant = () => {
    if (branchesLimitReached) {
      const nextPlan: PlanId = effectivePlanId === 'starter' ? 'pro' : 'enterprise';
      requestUpgrade(
        nextPlan,
        'وصلت للحد الأقصى لعدد المطاعم',
        'Branch Limit Reached',
        `باقتك الحالية (${currentPlan.nameAr}) تسمح بإدارة ${effectivePlanLimits.maxBranches} مطعم/فرع كحد أقصى. قم بالترقية لإضافة فروع إضافية من لوحة واحدة.`,
        `Your current plan (${currentPlan.nameEn}) supports up to ${effectivePlanLimits.maxBranches} branch(es). Upgrade to add more branches.`
      );
      return;
    }
    setAddRestOpen(true);
  };

  const visibleNotifications = useMemo(
    () => notifications.filter((n) => !deletedNotifIds.has(n.id)),
    [notifications, deletedNotifIds]
  );
  const unreadNotifs = useMemo(
    () =>
      visibleNotifications.filter(
        (n) => !n.read && (new Date(n.createdAt).getTime() || 0) > optimisticReadAt
      ),
    [visibleNotifications, optimisticReadAt]
  );
  const activeOrdersCount = orders.filter(
    (o) =>
      o.status === 'pending' ||
      o.status === 'accepted' ||
      o.status === 'new' ||
      o.status === 'preparing' ||
      o.status === 'ready' ||
      o.status === 'out_for_delivery'
  ).length;
  const pendingResCount = reservations.filter((r) => r.status === 'pending').length;
  const netSales = useMemo(
    () => orders.filter((o) => o.status !== 'cancelled').reduce((acc, o) => acc + o.grandTotal, 0),
    [orders]
  );

  const dailySalesBreakdown = useMemo(() => {
    const byDay = new Map<
      string,
      {
        dateKey: string;
        ordersCount: number;
        cancelledCount: number;
        grossSales: number;
        discounts: number;
        netSales: number;
      }
    >();
    for (const o of orders) {
      const dt = new Date(o.createdAt);
      if (Number.isNaN(dt.getTime())) continue;
      const dateKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(
        2,
        '0'
      )}-${String(dt.getDate()).padStart(2, '0')}`;
      const row = byDay.get(dateKey) || {
        dateKey,
        ordersCount: 0,
        cancelledCount: 0,
        grossSales: 0,
        discounts: 0,
        netSales: 0,
      };
      if (o.status === 'cancelled') {
        row.cancelledCount += 1;
      } else {
        row.ordersCount += 1;
        row.grossSales += o.subtotal;
        row.discounts += o.totalDiscount;
        row.netSales += o.grandTotal;
      }
      byDay.set(dateKey, row);
    }
    return [...byDay.values()].sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  }, [orders]);

  const ordersForPdfExport = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    let fromMs = 0;
    let toMs = Number.MAX_SAFE_INTEGER;
    let label = isAr ? 'كل الفترات' : 'All Time';

    if (exportPeriod === 'today') {
      fromMs = startOfToday;
      toMs = startOfToday + 86400000 - 1;
      label = isAr ? 'اليوم' : 'Today';
    } else if (exportPeriod === '7d') {
      fromMs = startOfToday - 6 * 86400000;
      toMs = startOfToday + 86400000 - 1;
      label = isAr ? 'آخر 7 أيام' : 'Last 7 Days';
    } else if (exportPeriod === '30d') {
      fromMs = startOfToday - 29 * 86400000;
      toMs = startOfToday + 86400000 - 1;
      label = isAr ? 'آخر 30 يوماً' : 'Last 30 Days';
    } else if (exportPeriod === 'month') {
      fromMs = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
      toMs = startOfToday + 86400000 - 1;
      label = isAr ? 'هذا الشهر' : 'This Month';
    } else if (exportPeriod === 'custom') {
      const f = exportFromDate ? new Date(`${exportFromDate}T00:00:00`).getTime() : 0;
      const t = exportToDate
        ? new Date(`${exportToDate}T23:59:59.999`).getTime()
        : Number.MAX_SAFE_INTEGER;
      fromMs = Number.isFinite(f) ? f : 0;
      toMs = Number.isFinite(t) ? t : Number.MAX_SAFE_INTEGER;
      label = `${exportFromDate || '...'} → ${exportToDate || '...'}`;
    }

    const filtered = orders.filter((o) => {
      const ts = new Date(o.createdAt).getTime();
      if (!Number.isFinite(ts)) return false;
      return ts >= fromMs && ts <= toMs;
    });
    const validNetTotal = filtered
      .filter((o) => o.status !== 'cancelled')
      .reduce((sum, o) => sum + o.grandTotal, 0);

    return { filtered, label, validNetTotal };
  }, [orders, exportPeriod, exportFromDate, exportToDate, isAr]);

  const topOrderedItems = useMemo(() => {
    const counts = new Map<string, { name: string; qty: number; rev: number }>();
    for (const o of orders) {
      if (o.status === 'cancelled') continue;
      for (const line of o.items) {
        const cur = counts.get(line.itemId) || {
          name: isAr ? line.name : line.nameEn,
          qty: 0,
          rev: 0,
        };
        cur.qty += line.quantity;
        cur.rev += line.lineTotal;
        counts.set(line.itemId, cur);
      }
    }
    return [...counts.values()].sort((a, b) => b.qty - a.qty).slice(0, 4);
  }, [orders, isAr]);

  const activeFourItemIds = useMemo(() => {
    const ordered = [...items.filter((i) => i.available), ...items.filter((i) => !i.available)];
    return new Set(ordered.slice(0, 4).map((i) => i.id));
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = (searchQuery || globalSearch).trim().toLowerCase();
    return items.filter((item) => {
      if (catFilter !== 'all' && item.categoryId !== catFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.nameEn.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [items, catFilter, searchQuery, globalSearch]);

  const filteredOrders = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q)
    );
  }, [orders, globalSearch]);

  const activityEntries = useMemo(() => {
    const entries: { id: string; textAr: string; textEn: string; tag: string; date: string }[] = [];
    for (const o of orders.slice(0, 4)) {
      entries.push({
        id: `act_o_${o.id}`,
        textAr: `${o.customerName} أرسل طلب #${o.orderNumber}`,
        textEn: `${o.customerName} placed order #${o.orderNumber}`,
        tag: restaurant.name,
        date: o.createdAt,
      });
    }
    for (const r of reservations.slice(0, 4)) {
      entries.push({
        id: `act_r_${r.id}`,
        textAr: `${r.customerName} حجز طاولة ${r.tableNumber} (${r.chairs} كراسي)`,
        textEn: `${r.customerName} booked table ${r.tableNumber}`,
        tag: restaurant.name,
        date: r.createdAt,
      });
    }
    for (const t of tables.slice(0, 3)) {
      entries.push({
        id: `act_t_${t.id}`,
        textAr: `${user.name} أضاف طاولة ${t.tableNumber} (${t.chairs} كراسي)`,
        textEn: `${user.name} added table ${t.tableNumber}`,
        tag: restaurant.name,
        date: restaurant.createdAt,
      });
    }
    return entries.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  }, [orders, reservations, tables, restaurant.name, restaurant.createdAt, user.name]);

  const showNotice = (msg: string) => {
    setStatusError('');
    setStatusNotice(msg);
    setTimeout(() => setStatusNotice(''), 3500);
  };

  const guardExpired = (): boolean => {
    if (!isExpired) return false;
    setStatusError(
      isAr
        ? 'انتهت الفترة التجريبية المجانية (7 أيام). يرجى الاشتراك في إحدى الباقات لاستعادة الصلاحيات.'
        : 'Your 7-day free trial has ended. Please subscribe to a plan to unlock editing.'
    );
    setTab('billing');
    return true;
  };

  const openSettingsCard = (sec: SettingsSection) => {
    setTab('settings');
    setSettingsSection(sec);
    setMobileDrawerOpen(false);
  };

  const switchTab = (next: DashTab) => {
    setTab(next);
    if (next === 'settings') setSettingsSection('hub');
    setMobileDrawerOpen(false);
  };

  const handleCreateRestaurant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRestName.trim()) return;
    setNewRestBusy(true);
    setStatusError('');
    try {
      const res = await createRestaurant(token, {
        name: newRestName.trim(),
        nameEn: newRestNameEn.trim() || newRestName.trim(),
        currency: newRestCurrency,
        whatsappNumber: newRestWhatsapp.trim(),
        menuBgColor: newRestBg,
      });
      setAddRestOpen(false);
      setNewRestName('');
      setNewRestNameEn('');
      setNewRestWhatsapp('');
      await onSelectRestaurant(res.restaurant.id);
      showNotice(
        isAr
          ? `تم إنشاء مطعم «${res.restaurant.name}» مع فترة تجربة 7 أيام مجانية.`
          : `Created "${res.restaurant.nameEn}" with 7-day free trial.`
      );
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر إضافة المطعم.');
    } finally {
      setNewRestBusy(false);
    }
  };

  const openNewItemModal = () => {
    if (guardExpired()) return;
    if (itemsLimitReached) {
      const nextPlan: PlanId = effectivePlanId === 'starter' ? 'pro' : 'enterprise';
      requestUpgrade(
        nextPlan,
        `وصلت للحد الأقصى للأصناف (${effectivePlanLimits.maxItems} صنفاً)`,
        `Dish Limit Reached (${effectivePlanLimits.maxItems})`,
        `أضفت ${items.length} من أصل ${effectivePlanLimits.maxItems} صنفاً متاحاً في باقتك الحالية (${currentPlan.nameAr}). قم بترقية الباقة الآن لإضافة المزيد من الأصناف.`,
        `You have reached the ${effectivePlanLimits.maxItems}-dish limit on ${currentPlan.nameEn}. Upgrade your plan to add more dishes.`
      );
      return;
    }
    setEditingItem(null);
    setItemName('');
    setItemNameEn('');
    setItemCategoryId(categories[0]?.id || '');
    setItemDescription('');
    setItemPrice('24');
    setItemDiscount('0');
    setItemImages([PRESET_DISH_IMAGES[0].url]);
    setItemAvailable(true);
    setItemFeatured(false);
    setItemSpicy(false);
    setItemVegetarian(false);
    setItemIsNew(true);
    setItemCalories('');
    setItemCookingMethod('');
    setItemModalOpen(true);
  };

  const openEditItemModal = (item: MenuItem) => {
    if (guardExpired()) return;
    setEditingItem(item);
    setItemName(item.name);
    setItemNameEn(item.nameEn);
    setItemCategoryId(item.categoryId);
    setItemDescription(item.description);
    setItemPrice(String(item.price));
    setItemDiscount(String(item.discountPercent));
    const existingImages =
      Array.isArray(item.imageUrls) && item.imageUrls.length > 0
        ? item.imageUrls
        : item.imageUrl
        ? [item.imageUrl]
        : [PRESET_DISH_IMAGES[0].url];
    setItemImages(existingImages.slice(0, 8));
    setItemAvailable(item.available);
    setItemFeatured(item.featured);
    setItemSpicy(item.spicy);
    setItemVegetarian(item.vegetarian);
    setItemIsNew(item.isNew);
    setItemCalories(typeof item.calories === 'number' && item.calories > 0 ? String(item.calories) : '');
    setItemCookingMethod(item.cookingMethod || '');
    setItemModalOpen(true);
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardExpired() || !newCatName.trim()) return;
    if (categoriesLimitReached) {
      requestUpgrade(
        'pro',
        `وصلت للحد الأقصى للأقسام (${effectivePlanLimits.maxCategories} أقسام)`,
        `Category Limit Reached (${effectivePlanLimits.maxCategories})`,
        `باقة ${currentPlan.nameAr} تسمح بـ ${effectivePlanLimits.maxCategories} أقسام كحد أقصى. قم بالترقية إلى الباقة الاحترافية للحصول على أقسام غير محدودة.`,
        `${currentPlan.nameEn} allows up to ${effectivePlanLimits.maxCategories} categories. Upgrade to Pro for unlimited categories.`
      );
      return;
    }
    setCatBusy(true);
    setStatusError('');
    try {
      await createCategory(token, {
        restaurantId: restaurant.id,
        name: newCatName.trim(),
        nameEn: newCatNameEn.trim() || newCatName.trim(),
      });
      setNewCatName('');
      setNewCatNameEn('');
      await onRefresh(restaurant.id);
      showNotice(isAr ? 'تمت إضافة القسم بنجاح.' : 'Category added.');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر إضافة القسم.');
    } finally {
      setCatBusy(false);
    }
  };

  const handleDeleteCategory = async (catId: string) => {
    if (guardExpired()) return;
    setStatusError('');
    try {
      await deleteCategory(token, catId);
      if (catFilter === catId) setCatFilter('all');
      await onRefresh(restaurant.id);
      showNotice(isAr ? 'تم حذف القسم.' : 'Category removed.');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر حذف القسم.');
    }
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardExpired()) return;
    setItemBusy(true);
    setStatusError('');
    const parsedPrice = Number(itemPrice);
    const parsedDiscount = Math.min(95, Math.max(0, Number(itemDiscount) || 0));
    const parsedCalories = itemCalories.trim() ? Math.max(0, Math.round(Number(itemCalories) || 0)) : null;
    const sanitizedImages = itemImages.filter(Boolean).slice(0, 8);
    const finalImages = sanitizedImages.length > 0 ? sanitizedImages : [PRESET_DISH_IMAGES[0].url];
    const primaryImage = finalImages[0];

    try {
      if (editingItem) {
        await updateItem(token, editingItem.id, {
          categoryId: itemCategoryId,
          name: itemName.trim(),
          nameEn: itemNameEn.trim() || itemName.trim(),
          description: itemDescription.trim(),
          price: parsedPrice,
          discountPercent: parsedDiscount,
          imageUrl: primaryImage,
          imageUrls: finalImages,
          available: itemAvailable,
          featured: itemFeatured,
          spicy: itemSpicy,
          vegetarian: itemVegetarian,
          isNew: itemIsNew,
          calories: parsedCalories,
          cookingMethod: itemCookingMethod.trim(),
        });
        showNotice(isAr ? 'تم تحديث الصنف.' : 'Dish updated.');
      } else {
        await createItem(token, {
          restaurantId: restaurant.id,
          categoryId: itemCategoryId,
          name: itemName.trim(),
          nameEn: itemNameEn.trim() || itemName.trim(),
          description: itemDescription.trim(),
          price: parsedPrice,
          discountPercent: parsedDiscount,
          imageUrl: primaryImage,
          imageUrls: finalImages,
          available: itemAvailable,
          featured: itemFeatured,
          spicy: itemSpicy,
          vegetarian: itemVegetarian,
          isNew: itemIsNew,
          calories: parsedCalories,
          cookingMethod: itemCookingMethod.trim(),
        });
        showNotice(isAr ? 'تمت إضافة الصنف إلى المنيو.' : 'Dish added to menu.');
      }
      setItemModalOpen(false);
      await onRefresh(restaurant.id);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر حفظ الصنف.');
    } finally {
      setItemBusy(false);
    }
  };

  const handleToggleAvailable = async (item: MenuItem) => {
    if (guardExpired()) return;
    try {
      await updateItem(token, item.id, { available: !item.available });
      await onRefresh(restaurant.id);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر تحديث الحالة.');
    }
  };

  const handleDeleteItem = async (itemId: string) => {
    if (guardExpired()) return;
    try {
      await deleteItem(token, itemId);
      await onRefresh(restaurant.id);
      showNotice(isAr ? 'تم حذف الصنف.' : 'Dish deleted.');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر حذف الصنف.');
    }
  };

  const handleAddTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardExpired() || !newTableNumber.trim()) return;
    setTableBusy(true);
    setStatusError('');
    try {
      await createTable(token, {
        restaurantId: restaurant.id,
        tableNumber: newTableNumber.trim(),
        chairs: Math.max(1, Math.min(30, Number(newTableChairs) || 4)),
        tableType: newTableType,
        notes: newTableNotes.trim(),
        imageUrl: newTableImage || undefined,
      });
      setNewTableNumber('');
      setNewTableNotes('');
      setNewTableImage('');
      await onRefresh(restaurant.id);
      showNotice(isAr ? 'تمت إضافة الطاولة بنجاح.' : 'Table added.');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر إضافة الطاولة.');
    } finally {
      setTableBusy(false);
    }
  };

  const handleTableStatusChange = async (tableId: string, status: TableStatus) => {
    if (guardExpired()) return;
    try {
      await updateTable(token, tableId, { status });
      await onRefresh(restaurant.id);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر تحديث الطاولة.');
    }
  };

  const handleDeleteTable = async (tableId: string) => {
    if (guardExpired()) return;
    try {
      await deleteTable(token, tableId);
      await onRefresh(restaurant.id);
      showNotice(isAr ? 'تم حذف الطاولة.' : 'Table deleted.');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر حذف الطاولة.');
    }
  };

  const handleOrderStatusChange = async (orderId: string, status: OrderStatus) => {
    if (guardExpired()) return;
    try {
      const targetOrder = orders.find((o) => o.id === orderId);
      const draft = driverDrafts[orderId];
      await updateOrderStatus(
        token,
        orderId,
        status,
        status === 'out_for_delivery' && draft
          ? {
              driverName: draft.driverName.trim() || undefined,
              driverPhone: draft.driverPhone.trim() || undefined,
              estimatedMinutes: Number(draft.estimatedMinutes) || undefined,
            }
          : undefined
      );
      await onRefresh(restaurant.id);
      if (
        status === 'accepted' &&
        targetOrder &&
        targetOrder.status === 'pending' &&
        restaurant.printerConfig?.registered &&
        restaurant.printerConfig?.autoPrintNewOrders
      ) {
        printOrderToRegisteredPrinter(targetOrder, restaurant, lang).catch((err) => {
          setStatusError(
            err instanceof Error
              ? err.message
              : isAr
              ? 'تعذر إرسال الطلب للطابعة تلقائياً.'
              : 'Auto-print dispatch failed.'
          );
        });
      }
      showNotice(
        status === 'accepted'
          ? isAr
            ? 'تم قبول الطلب بنجاح.'
            : 'Order accepted.'
          : status === 'preparing'
          ? isAr
            ? 'تم تحويل الطلب إلى قيد التحضير.'
            : 'Order marked as preparing.'
          : status === 'out_for_delivery'
          ? isAr
            ? 'تم تحديث الطلب إلى جاري التوصيل للعميل.'
            : 'Order marked Out for Delivery.'
          : status === 'cancelled'
          ? isAr
            ? 'تم إلغاء الطلب.'
            : 'Order cancelled.'
          : isAr
          ? 'تم تحديث حالة الطلب.'
          : 'Order status updated.'
      );
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر تحديث حالة الطلب.');
    }
  };

  const handleSaveOrderDriver = async (order: CustomerOrder) => {
    if (guardExpired()) return;
    const draft = driverDrafts[order.id];
    const driverName = (draft?.driverName ?? order.driverName ?? brandDriverName).trim();
    const driverPhone = (draft?.driverPhone ?? order.driverPhone ?? brandDriverPhone).trim();
    const estimatedMinutes = Number(draft?.estimatedMinutes ?? order.estimatedMinutes ?? 25) || 25;
    try {
      await updateOrderTracking(token, order.id, {
        driverName,
        driverPhone,
        estimatedMinutes,
      });
      await onRefresh(restaurant.id);
      showNotice(isAr ? 'تم حفظ بيانات المندوب ووقت الوصول.' : 'Driver & ETA saved.');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر حفظ بيانات المندوب.');
    }
  };

  const handleToggleAcceptanceMode = async (mode: OrderAcceptanceMode) => {
    if (guardExpired()) return;
    setOrderAcceptanceMode(mode);
    try {
      await updateRestaurant(token, restaurant.id, { orderAcceptanceMode: mode });
      await onRefresh(restaurant.id);
      showNotice(
        mode === 'auto'
          ? isAr
            ? 'تم تفعيل القبول التلقائي (الآلي) للطلبات.'
            : 'Auto-accept orders enabled.'
          : isAr
          ? 'تم تفعيل القبول اليدوي: لن يُقبل أي طلب حتى توافق عليه.'
          : 'Manual approval mode enabled.'
      );
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر تحديث نظام قبول الطلبات.');
    }
  };

  const handleReservationStatusChange = async (resId: string, status: ReservationStatus) => {
    if (guardExpired()) return;
    try {
      await updateReservationStatus(token, resId, status);
      await onRefresh(restaurant.id);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر تحديث حالة الحجز.');
    }
  };

  const handleMarkNotificationsRead = async () => {
    setOptimisticReadAt(Date.now());
    try {
      await markNotificationsRead(token, restaurant.id);
      await onRefresh(restaurant.id);
    } catch {
      // ignore
    }
  };

  const handleDeleteNotification = async (notifId: string) => {
    setDeletedNotifIds((prev) => new Set(prev).add(notifId));
    try {
      await deleteNotification(token, notifId);
      await onRefresh(restaurant.id);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر حذف الإشعار.');
    }
  };

  const handleClearAllNotifications = async () => {
    setDeletedNotifIds(new Set(notifications.map((n) => n.id)));
    setOptimisticReadAt(Date.now());
    try {
      await clearAllNotifications(token, restaurant.id);
      await onRefresh(restaurant.id);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر مسح الإشعارات.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardExpired()) return;
    setBrandBusy(true);
    setStatusError('');
    try {
      await updateRestaurant(token, restaurant.id, {
        name: brandName.trim(),
        nameEn: brandNameEn.trim(),
        tagline: brandTagline.trim(),
        phone: brandPhone.trim() || brandWhatsapp.trim(),
        whatsappNumber: brandWhatsapp.trim(),
        email: brandEmail.trim(),
        currency: brandCurrency.trim(),
        accentTheme: brandTheme,
        menuBgColor: brandBgColor,
        menuTextColor: brandTextColor,
        menuPriceColor: brandPriceColor,
        menuDescColor: brandDescColor,
        logoUrl: brandLogo,
        coverImageUrl: brandCoverImage,
        workingHours: brandWorkingHours.trim(),
        aboutText: brandAbout.trim(),
        address: brandAddress.trim(),
        locationLat: brandLat,
        locationLng: brandLng,
        googleMapsUrl:
          brandGoogleMapsUrl.trim() ||
          (brandLat !== null && brandLng !== null
            ? `https://www.google.com/maps?q=${brandLat},${brandLng}`
            : ''),
        defaultDriverName: brandDriverName.trim(),
        defaultDriverPhone: brandDriverPhone.trim(),
        allowDelivery,
        allowPickup,
        allowDineIn,
        orderAcceptanceMode,
        socialLinks: {
          telegram: socTelegram.trim(),
          facebook: socFacebook.trim(),
          instagram: socInstagram.trim(),
          tiktok: socTiktok.trim(),
          x: socX.trim(),
          snapchat: socSnapchat.trim(),
        },
      });
      await onRefresh(restaurant.id);
      showNotice(isAr ? 'تم حفظ إعدادات المطعم والمظهر بنجاح.' : 'Restaurant settings saved.');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر حفظ الإعدادات.');
    } finally {
      setBrandBusy(false);
    }
  };

  const buildPrinterConfigPayload = (overrides?: Partial<PrinterConfig>): PrinterConfig => ({
    registered: overrides?.registered ?? printerRegistered,
    printerName: (overrides?.printerName ?? printerName).trim() || (isAr ? 'طابعة الكاشير الحرارية' : 'POS Thermal Printer'),
    connectionType: overrides?.connectionType ?? printerConnectionType,
    paperWidth: overrides?.paperWidth ?? printerPaperWidth,
    autoPrintNewOrders: overrides?.autoPrintNewOrders ?? printerAutoPrint,
    autoCut: overrides?.autoCut ?? printerAutoCut,
    copies: Math.max(1, Math.min(5, overrides?.copies ?? (Number(printerCopies) || 1))),
    headerNote: (overrides?.headerNote ?? printerHeaderNote).trim(),
    footerNote: (overrides?.footerNote ?? printerFooterNote).trim(),
    usbVendorId: overrides?.usbVendorId !== undefined ? overrides.usbVendorId : printerVendorId,
    usbProductId: overrides?.usbProductId !== undefined ? overrides.usbProductId : printerProductId,
    serialBaudRate: overrides?.serialBaudRate ?? printerBaudRate,
  });

  const handleSavePrinter = async (overrides?: Partial<PrinterConfig>) => {
    if (guardExpired()) return;
    setPrinterBusy(true);
    setStatusError('');
    try {
      const nextCfg = buildPrinterConfigPayload(overrides);
      await updateRestaurant(token, restaurant.id, { printerConfig: nextCfg });
      await onRefresh(restaurant.id);
      showNotice(
        nextCfg.registered
          ? isAr
            ? `تم تسجيل الطابعة «${nextCfg.printerName}» (${nextCfg.paperWidth}) بنجاح.`
            : `Printer "${nextCfg.printerName}" (${nextCfg.paperWidth}) registered.`
          : isAr
          ? 'تم تحديث إعدادات الطابعة.'
          : 'Printer settings updated.'
      );
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : isAr ? 'تعذر حفظ بيانات الطابعة.' : 'Failed to save printer.'
      );
    } finally {
      setPrinterBusy(false);
    }
  };

  const handlePairUsbPrinter = async () => {
    setPrinterBusy(true);
    setStatusError('');
    try {
      const info = await pairUsbThermalPrinter();
      setPrinterName(info.printerName);
      setPrinterVendorId(info.vendorId);
      setPrinterProductId(info.productId);
      setPrinterConnectionType('usb');
      setPrinterRegistered(true);
      await handleSavePrinter({
        registered: true,
        connectionType: 'usb',
        printerName: info.printerName,
        usbVendorId: info.vendorId,
        usbProductId: info.productId,
      });
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : isAr ? 'لم يتم اختيار طابعة USB.' : 'USB printer pairing failed.'
      );
    } finally {
      setPrinterBusy(false);
    }
  };

  const handlePairSerialPrinter = async () => {
    setPrinterBusy(true);
    setStatusError('');
    try {
      const info = await pairSerialThermalPrinter();
      const nextName = printerName.trim() || info.printerName;
      setPrinterName(nextName);
      setPrinterConnectionType('serial');
      setPrinterRegistered(true);
      await handleSavePrinter({
        registered: true,
        connectionType: 'serial',
        printerName: nextName,
      });
    } catch (err) {
      setStatusError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'لم يتم اختيار منفذ بلوتوث/Serial.'
          : 'Serial printer pairing failed.'
      );
    } finally {
      setPrinterBusy(false);
    }
  };

  const handleDirectPrintOrder = async (order: CustomerOrder) => {
    setPrintingOrderId(order.id);
    setStatusError('');
    try {
      const printerOverride = buildPrinterConfigPayload();
      const res = await printOrderToRegisteredPrinter(
        order,
        { ...restaurant, printerConfig: printerOverride },
        lang
      );
      if (res.method === 'usb' || res.method === 'serial') {
        showNotice(
          isAr
            ? `تمت طباعة الطلب #${order.orderNumber} على الطابعة الفعلية مباشرة.`
            : `Order #${order.orderNumber} printed directly.`
        );
      }
    } catch (err) {
      setStatusError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر إرسال الفاتورة للطابعة الفعلية.'
          : 'Failed to print to registered printer.'
      );
    } finally {
      setPrintingOrderId(null);
    }
  };

  const handlePrintTestReceipt = async () => {
    setPrinterBusy(true);
    setStatusError('');
    try {
      const testOrder = createSampleTestOrder(restaurant, lang);
      const previewCfg = buildPrinterConfigPayload({ registered: true });
      const res = await printOrderToRegisteredPrinter(
        testOrder,
        { ...restaurant, printerConfig: previewCfg },
        lang
      );
      if (res.method === 'usb' || res.method === 'serial') {
        showNotice(
          isAr ? 'تم إرسال الورقة التجريبية للطابعة الفعلية بنجاح!' : 'Test receipt sent to POS printer!'
        );
      }
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : isAr ? 'تعذر الطباعة التجريبية.' : 'Test print failed.'
      );
    } finally {
      setPrinterBusy(false);
    }
  };

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (dataUrl: string) => void,
    maxDim = 640
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, maxDim);
      setter(dataUrl);
    } catch {
      setStatusError(isAr ? 'تعذر قراءة الصورة المختارة.' : 'Could not load selected image.');
    }
  };

  const handleMultiDishImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    try {
      const uploaded: string[] = [];
      for (const file of files.slice(0, 8)) {
        const dataUrl = await compressImageFile(file, 640);
        uploaded.push(dataUrl);
      }
      setItemImages((prev) => {
        const merged = [...prev];
        for (const u of uploaded) {
          if (!merged.includes(u) && merged.length < 8) {
            merged.push(u);
          }
        }
        return merged.slice(0, 8);
      });
    } catch {
      setStatusError(isAr ? 'تعذر قراءة الصور المختارة.' : 'Could not load selected images.');
    } finally {
      e.target.value = '';
    }
  };

  const togglePresetDishImage = (url: string) => {
    setItemImages((prev) => {
      if (prev.includes(url)) {
        if (prev.length === 1) return prev;
        return prev.filter((u) => u !== url);
      }
      if (prev.length >= 8) {
        return [...prev.slice(0, 7), url];
      }
      return [...prev, url];
    });
  };

  const directMenuUrl = `${window.location.origin}/?menu=${encodeURIComponent(restaurant.slug)}`;
  const subscriptionDaysLeft = useMemo(() => {
    if (isExpired) return 0;
    const ms = new Date(restaurant.subscriptionExpiresAt).getTime() - Date.now();
    if (!Number.isFinite(ms) || ms <= 0) return trialDaysRemaining;
    return Math.max(1, Math.ceil(ms / (24 * 60 * 60 * 1000)));
  }, [isExpired, restaurant.subscriptionExpiresAt, trialDaysRemaining]);

  const handleCopyDirectUrl = async () => {
    try {
      await navigator.clipboard.writeText(directMenuUrl);
      setCopiedDashUrl(true);
      setTimeout(() => setCopiedDashUrl(false), 2000);
    } catch {
      setCopiedDashUrl(false);
    }
  };

  const liveFinalPrice = useMemo(() => {
    const p = Number(itemPrice) || 0;
    const d = Math.min(95, Math.max(0, Number(itemDiscount) || 0));
    return (p * (1 - d / 100)).toFixed(2);
  }, [itemPrice, itemDiscount]);

  const missingWhatsapp = !(restaurant.whatsappNumber || restaurant.phone || '').trim();
  const attentionCount = (missingWhatsapp ? 1 : 0) + (isTrial || isExpired ? 1 : 0);

  // Grouped Sidebar matching Screenshot 6
  const navGroups: {
    groupAr: string;
    groupEn: string;
    items: {
      id: DashTab;
      labelAr: string;
      labelEn: string;
      icon: typeof BarChart3;
      count?: number;
      isNew?: boolean;
    }[];
  }[] = [
    {
      groupAr: 'المتابعة',
      groupEn: 'Monitoring',
      items: [
        { id: 'overview', labelAr: 'إحصائيات', labelEn: 'Statistics', icon: BarChart3 },
        {
          id: 'orders',
          labelAr: 'الطلبات والفواتير',
          labelEn: 'Orders & Receipts',
          icon: ShoppingBag,
          count: activeOrdersCount,
        },
      ],
    },
    {
      groupAr: 'القائمة',
      groupEn: 'Menu',
      items: [
        { id: 'menu', labelAr: 'العناصر والأقسام', labelEn: 'Dishes & Categories', icon: UtensilsCrossed },
        { id: 'qr', labelAr: 'كود QR ورابط المنيو', labelEn: 'QR & Menu Link', icon: QrCode },
        {
          id: 'tables',
          labelAr: 'إدارة الطاولات',
          labelEn: 'Tables & Bookings',
          icon: Users,
          count: pendingResCount,
        },
      ],
    },
    {
      groupAr: 'الإدارة',
      groupEn: 'Administration',
      items: [
        { id: 'settings', labelAr: 'الإعدادات', labelEn: 'Settings', icon: Settings },
        { id: 'team', labelAr: 'المشرفون وسجل النشاط', labelEn: 'Admins & Activity', icon: ShieldCheck },
        { id: 'billing', labelAr: 'الباقات والاشتراك', labelEn: 'Subscription', icon: CreditCard },
        { id: 'store', labelAr: 'المتجر والتكاملات', labelEn: 'App Store & APIs', icon: Store, isNew: true },
        { id: 'help', labelAr: 'مركز المساعدة', labelEn: 'Help Center', icon: HelpCircle },
      ],
    },
  ];

  // Settings Cards matching Screenshot 5
  const settingsCards: {
    id: SettingsSection | 'integrations';
    icon: typeof SlidersHorizontal;
    titleAr: string;
    titleEn: string;
    descAr: string;
    descEn: string;
    badgeAr?: string;
    badgeEn?: string;
  }[] = [
    {
      id: 'basics',
      icon: SlidersHorizontal,
      titleAr: 'الأساسيات',
      titleEn: 'Basics & Socials',
      descAr: 'الاسم، الشعار، البريد الإلكتروني وهاتف التواصل، روابط السوشيال ميديا والواتساب اختيارياً، والعملة.',
      descEn: 'Name, logo, email, contact phone, optional WhatsApp chat, social links & currency.',
    },
    {
      id: 'appearance',
      icon: Palette,
      titleAr: 'الظهور',
      titleEn: 'Appearance',
      descAr: 'نمط الواجهة، لون خلفية المنيو الخاص بمطعمك، وألوان الأزرار والعلامة التجارية.',
      descEn: 'Menu background color picker, accent palette, and visual theme.',
    },
    {
      id: 'integrations',
      icon: Sparkles,
      titleAr: 'التسويق وقنوات التواصل',
      titleEn: 'Marketing & Social Channels',
      descAr: 'روابط تليجرام وفيسبوك وإنستغرام وإكس وسناب شات الخاصة بمطعمك.',
      descEn: 'Your restaurant Telegram, Facebook, Instagram, X & Snapchat links.',
    },
    {
      id: 'hours',
      icon: Clock,
      titleAr: 'أوقات العمل',
      titleEn: 'Working Hours',
      descAr: 'مواعيد الفتح والإغلاق لكل يوم كما تظهر لزبائن مطعمك.',
      descEn: 'Opening and closing hours displayed to customers.',
    },
    {
      id: 'about',
      icon: Info,
      titleAr: 'نبذة عنا (من نحن)',
      titleEn: 'About Us',
      descAr: 'عرّف زوار قائمتك على مطعمك بصورة ونبذة مختصرة.',
      descEn: 'Introduce your restaurant story to menu visitors.',
    },
    {
      id: 'printers',
      icon: Printer,
      titleAr: 'الطابعات',
      titleEn: 'Printers & Receipts',
      descAr: 'تسجيل الطابعات وإعداد الطباعة التلقائية لفواتير الطلبات 80mm.',
      descEn: 'Configure 80mm thermal POS order receipt printing.',
    },
    {
      id: 'order_settings',
      icon: ShoppingBag,
      titleAr: 'إعدادات الطلبات',
      titleEn: 'Order Settings',
      descAr: 'التوصيل (مع الموقع واسم البناء)، الاستلام من المطعم، والطلب من الطاولة.',
      descEn: 'Delivery, restaurant pickup, and dine-in table ordering.',
    },
  ];

  const filteredSettingsCards = settingsCards.filter((c) => {
    const q = settingsSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      c.titleAr.toLowerCase().includes(q) ||
      c.descAr.toLowerCase().includes(q) ||
      c.titleEn.toLowerCase().includes(q)
    );
  });

  // Help Center items matching Screenshot 2
  const quickStartGuides = [
    { num: '1', ar: 'سجّل وأنشئ قائمتك', en: 'Register & Create Menu', mins: '3', action: () => switchTab('overview') },
    { num: '2', ar: 'جولة في لوحة التحكم', en: 'Dashboard Overview', mins: '3', action: () => switchTab('overview') },
    { num: '3', ar: 'أضف أول قسم وأول صنف', en: 'Add Category & Dish', mins: '4', action: () => switchTab('menu') },
    { num: '4', ar: 'خصّص لون خلفية المنيو وروابطك', en: 'Customize Background & Socials', mins: '2', action: () => openSettingsCard('appearance') },
    { num: '5', ar: 'أضف الطاولات واطبع كود QR', en: 'Add Tables & Print QR', mins: '2', action: () => switchTab('qr') },
    { num: '6', ar: 'أضف بيانات التواصل وخريطة المطعم', en: 'Add Contact Info & Map Pin', mins: '3', action: () => openSettingsCard('basics') },
  ];

  const helpCategories = [
    { icon: UtensilsCrossed, ar: 'القائمة والأصناف', en: 'Menu & Dishes', descAr: 'الأقسام، الأسعار، الخصومات، الصور، والتوفر.', descEn: 'Categories, pricing, discounts, and photos.', count: 6, action: () => switchTab('menu') },
    { icon: QrCode, ar: 'الطاولات وكود QR', en: 'Tables & QR Codes', descAr: 'إضافة طاولة بعدد الكراسي وكود QR للطباعة.', descEn: 'Chair counts, table types & printable QR.', count: 4, action: () => switchTab('tables') },
    { icon: ShoppingBag, ar: 'الطلبات والفواتير', en: 'Orders & Receipts', descAr: 'التوصيل والاستلام والفواتير الحرارية 80mm.', descEn: 'Delivery, pickup & 80mm thermal receipts.', count: 5, action: () => switchTab('orders') },
    { icon: Settings, ar: 'الإعدادات والمظهر', en: 'Settings & Theme', descAr: 'الهوية، لون الخلفية، ساعات العمل، والروابط.', descEn: 'Branding, custom background & social links.', count: 7, action: () => switchTab('settings') },
    { icon: CreditCard, ar: 'الاشتراك والدفع', en: 'Plans & Billing', descAr: 'الباقات الشهرية والسنوية وإزالة حقوق Menu Plus.', descEn: 'Monthly/annual plans & white-label footer.', count: 4, action: () => switchTab('billing') },
  ].filter((c) => {
    const q = helpQuery.trim().toLowerCase();
    if (!q) return true;
    return c.ar.includes(q) || c.descAr.includes(q) || c.en.toLowerCase().includes(q);
  });

  const faqs = [
    {
      qAr: 'كيف تعمل الفترة التجريبية المجانية لمدة 7 أيام؟',
      qEn: 'How does the 7-day free trial work?',
      aAr: 'يحصل كل مطعم جديد على 7 أيام مجانية بكامل صلاحيات الباقات (أقسام وأصناف وطاولات وطلبات غير محدودة). بعد انتهاء الـ 7 أيام تتوقف التعديلات والطلبات ويبقى 4 أصناف فقط في المنيو العام حتى يتم الاشتراك.',
      aEn: 'Every new restaurant starts with 7 days of full permissions. Once expired, editing and ordering pause and 4 dishes remain publicly visible until subscribed.',
    },
    {
      qAr: 'متى تختفي عبارة «طُوّر بواسطة Menu Plus» من أسفل المنيو؟',
      qEn: 'When is "Powered by Menu Plus" hidden?',
      aAr: 'تظهر العبارة فقط خلال الفترة التجريبية المجانية، وتختفي تلقائياً وفوراً بمجرد الاشتراك في أي باقة شهرية أو سنوية.',
      aEn: 'It displays only during the 7-day free trial and is automatically hidden as soon as any paid plan is active.',
    },
    {
      qAr: 'هل يحتاج الزبون إلى تنزيل تطبيق لفتح المنيو؟',
      qEn: 'Does a customer need to download an app?',
      aAr: 'لا أبداً. يفتح المنيو مباشرة في متصفح الجوال عبر كاميرا الهاتف عند مسح رمز QR، ويدعم التصفح والطلب وحجز الطاولات فوراً.',
      aEn: 'No app required. Scanning the QR code opens your live mobile menu instantly in any browser.',
    },
    {
      qAr: 'كيف أربط حسابي في Firebase وبوابة الدفع PayPal؟',
      qEn: 'How do I connect Firebase and PayPal?',
      aAr: 'من «التسويق والتكامل» أو «بوابة الربط البرمجي» يمكنك لصق كود Firebase Config وحفظ مفتاح PayPal Client ID وإضافة روابط قنوات واتساب وتيك توك وإنستغرام.',
      aEn: 'Open the Integrations Hub to paste your Firebase config, configure your PayPal Client ID, and save your official social links.',
    },
  ];

  const renderSidebarContent = () => (
    <div className="flex flex-col justify-between h-full">
      <div className="p-4 space-y-5">
        {/* Brand Header */}
        <div className="flex items-center justify-between px-1">
          <button
            type="button"
            onClick={onBackHome}
            className="flex items-center gap-2 text-start group"
          >
            <img
              src="/assets/aistudio/1795612252867_04bc7e00.jpg"
              alt="Menu Plus"
              className="w-8 h-8 rounded-lg object-cover border border-[#D4AF6A]/60"
            />
            <div>
              <div className="text-base font-extrabold tracking-tight text-[#D4AF6A] leading-none">
                Menu Plus
              </div>
              <div className="text-[10px] text-[#A89D8D] font-semibold mt-0.5">
                {isAr ? 'كل ما تشتهي... بلمسة' : 'Elevate Your Dining'}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setMobileDrawerOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-[#A89D8D] hover:bg-[#191612] hover:text-[#F5EFE6]"
            aria-label="Close menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Active Restaurant Switcher + Add Restaurant */}
        <div className="relative pb-4 border-b border-[#2D261E]">
          <button
            type="button"
            onClick={() => setRestDropdownOpen((p) => !p)}
            className="w-full p-2.5 rounded-xl bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A]/50 flex items-center justify-between gap-2 text-start transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={restaurant.logoUrl || '/assets/aistudio/1795612252867_04bc7e00.jpg'}
                alt={restaurant.name}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-lg object-cover border border-[#2D261E] shrink-0"
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#F5EFE6] truncate">{restaurant.name}</div>
                <div className="text-[11px] text-[#A89D8D] truncate">
                  {isExpired
                    ? isAr
                      ? 'منتهي الصلاحية'
                      : 'Expired'
                    : isTrial
                    ? isAr
                      ? `تجربة (${trialDaysRemaining} أيام)`
                      : `Trial (${trialDaysRemaining}d)`
                    : isAr
                    ? currentPlan.nameAr
                    : currentPlan.nameEn}
                </div>
              </div>
            </div>
            <ChevronDown className="w-4 h-4 text-[#A89D8D] shrink-0" />
          </button>

          {restDropdownOpen && (
            <div className="absolute inset-x-0 top-16 z-40 rounded-xl bg-[#12100E] border border-[#2D261E] shadow-2xl p-2 space-y-1">
              {restaurants.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setRestDropdownOpen(false);
                    onSelectRestaurant(r.id);
                  }}
                  className={`w-full text-start px-3 py-2 rounded-lg text-xs flex items-center justify-between gap-2 ${
                    r.id === restaurant.id
                      ? 'bg-[#D4AF6A]/15 text-[#D4AF6A] font-bold border border-[#D4AF6A]/35'
                      : 'text-[#E6DCCB] hover:bg-[#191612]'
                  }`}
                >
                  <span className="truncate">{r.name}</span>
                  <span className="text-[10px] font-mono-tabular text-[#A89D8D]">/{r.slug}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setRestDropdownOpen(false);
                  handleOpenAddRestaurant();
                }}
                className="w-full mt-1 px-3 py-2 rounded-lg bg-[#D4AF6A] text-[#090807] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#E2C285]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isAr ? 'إضافة مطعم جديد' : 'Add New Restaurant'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Grouped Navigation */}
        <nav className="space-y-4">
          {navGroups.map((group) => (
            <div key={group.groupEn} className="space-y-1">
              <div className="px-2.5 text-[11px] font-semibold text-[#7A7064]">
                {isAr ? group.groupAr : group.groupEn}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => switchTab(item.id)}
                      className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-[#D4AF6A]/15 text-[#D4AF6A] border border-[#D4AF6A]/35'
                          : 'text-[#E6DCCB] hover:text-[#F5EFE6] hover:bg-[#191612] border border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#D4AF6A]' : 'text-[#A89D8D]'}`} />
                        <span className="truncate">{isAr ? item.labelAr : item.labelEn}</span>
                      </span>
                      <span className="flex items-center gap-1 shrink-0">
                        {item.isNew && (
                          <span className="px-1.5 py-0.5 rounded-md bg-emerald-950/70 border border-emerald-500/35 text-emerald-300 text-[10px] font-bold">
                            New
                          </span>
                        )}
                        {item.count !== undefined && item.count > 0 && (
                          <span
                            className={`font-mono-tabular text-[11px] px-1.5 py-0.5 rounded-md font-bold ${
                              active
                                ? 'bg-[#D4AF6A] text-[#090807]'
                                : 'bg-[#191612] border border-[#2D261E] text-[#D4AF6A]'
                            }`}
                          >
                            {item.count}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Bottom Sidebar Utilities */}
      <div className="p-4 border-t border-[#2D261E] space-y-1.5">
        <button
          type="button"
          onClick={() => setAddRestOpen(true)}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-[#090807] bg-[#D4AF6A] hover:bg-[#E2C285] transition-colors"
        >
          <Building2 className="w-4 h-4" />
          <span>{isAr ? 'إضافة مطعم جديد' : 'Add Restaurant'}</span>
        </button>
        <button
          type="button"
          onClick={onToggleLang}
          className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-[#A89D8D] hover:text-[#F5EFE6] hover:bg-[#191612]"
        >
          <span>{isAr ? 'اللغة / Language' : 'Language'}</span>
          <span className="font-mono-tabular font-bold text-[#D4AF6A]">{isAr ? 'EN' : 'AR'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#090807] text-[#F5EFE6] flex">
      {/* Desktop Obsidian Sidebar */}
      <aside className="hidden lg:block w-64 bg-[#12100E] border-e border-[#2D261E] shrink-0 sticky top-0 h-screen overflow-y-auto no-print">
        {renderSidebarContent()}
      </aside>

      {/* Slide-out Navigation Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex no-print">
          <div className="w-80 max-w-[85vw] bg-[#12100E] border-e border-[#2D261E] h-full overflow-y-auto shadow-2xl">
            {renderSidebarContent()}
          </div>
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(false)}
            className="flex-1 bg-black/65 backdrop-blur-[1px]"
            aria-label="Close drawer"
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Dark Obsidian Top Header Bar */}
        <header className="sticky top-0 z-30 bg-[#12100E] border-b border-[#2D261E] px-3 sm:px-6 py-2.5 flex items-center justify-between gap-2 sm:gap-4 no-print">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen((p) => !p)}
              title={isAr ? 'قائمة الأقسام والأصناف والإعدادات' : 'Navigation Menu'}
              className="inline-flex items-center gap-1.5 p-2 sm:px-3 sm:py-2 rounded-xl border border-[#2D261E] bg-[#191612] text-[#F5EFE6] hover:border-[#D4AF6A] transition-colors whitespace-nowrap"
              aria-label="Menu"
            >
              <Menu className="w-4 h-4 text-[#D4AF6A]" />
              <span className="hidden sm:inline text-xs font-bold">{isAr ? 'القائمة' : 'Menu'}</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenPublicMenu(restaurant.slug)}
              title={isAr ? 'معاينة المنيو العام' : 'Preview Public Menu'}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#2D261E] bg-[#191612] text-xs font-semibold text-[#E6DCCB] hover:border-[#D4AF6A] hover:text-[#D4AF6A] transition-colors whitespace-nowrap"
            >
              <Eye className="w-4 h-4 text-[#D4AF6A]" />
              <span className="hidden md:inline">{isAr ? 'معاينة المنيو' : 'Preview'}</span>
            </button>

            <button
              type="button"
              onClick={() => switchTab('billing')}
              className={`hidden xl:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold whitespace-nowrap transition-colors ${
                isExpired
                  ? 'bg-red-950/60 border-red-500/40 text-red-300'
                  : isTrial
                  ? subscriptionDaysLeft <= 3
                    ? 'bg-amber-950/60 border-amber-500/50 text-amber-200'
                    : 'bg-amber-950/40 border-[#D4AF6A]/35 text-[#D4AF6A]'
                  : 'bg-emerald-950/50 border-emerald-500/35 text-emerald-300'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>
                {isExpired
                  ? isAr
                    ? 'انتهت التجربة — اشترك الآن'
                    : 'Trial Expired'
                  : isTrial
                  ? isAr
                    ? `مجاني · باقي ${subscriptionDaysLeft} ${subscriptionDaysLeft === 1 ? 'يوم' : 'أيام'}`
                    : `Free Trial · ${subscriptionDaysLeft}d left`
                  : isAr
                  ? `${currentPlan.nameAr} · باقي ${subscriptionDaysLeft} يوم`
                  : `${currentPlan.nameEn} · ${subscriptionDaysLeft}d left`}
              </span>
            </button>
          </div>

          {/* Search Pill with Ctrl K */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#7A7064] absolute top-2.5 right-3" />
            <input
              ref={searchInputRef}
              type="search"
              value={globalSearch}
              onChange={(e) => {
                setGlobalSearch(e.target.value);
                if (e.target.value.trim() && tab !== 'menu' && tab !== 'orders') {
                  setTab('menu');
                }
              }}
              placeholder={isAr ? 'ابحث عن طلب، صنف، قسم...' : 'Search order, dish, category...'}
              className="w-full bg-[#191612] border border-[#2D261E] rounded-xl pr-9 pl-16 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
            />
            <span
              dir="ltr"
              className="hidden sm:inline-flex items-center gap-1 absolute left-2.5 top-1.5 px-1.5 py-0.5 rounded bg-[#12100E] border border-[#2D261E] text-[10px] font-mono-tabular text-[#A89D8D]"
            >
              Ctrl K
            </span>
          </div>

          {/* Right/End Utility Cluster */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {attentionCount > 0 && (
              <button
                type="button"
                onClick={() => setAttentionOpen((p) => !p)}
                title={isAr ? 'أمور تحتاج انتباهك' : 'Attention items'}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border border-[#2D261E] bg-[#191612] text-xs font-bold text-[#D4AF6A] hover:border-[#D4AF6A]"
              >
                <span className="font-mono-tabular text-[#D4AF6A]">{attentionCount}</span>
                <Sparkles className="w-3.5 h-3.5 text-[#D4AF6A]" />
              </button>
            )}

            {/* Smart Assistant Top Bar Launcher */}
            <button
              type="button"
              onClick={openMinePlusAssistantDrawer}
              title={isAr ? 'فتح مساعد Menu Plus الذكي' : 'Open Menu Plus Smart Assistant'}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border border-[#D4AF6A]/45 bg-[#D4AF6A]/15 text-[#D4AF6A] hover:bg-[#D4AF6A] hover:text-[#090807] text-xs font-bold transition-colors whitespace-nowrap"
            >
              <Bot className="w-4 h-4" />
              <span className="hidden lg:inline">{isAr ? 'المساعد الذكي' : 'AI Guide'}</span>
            </button>

            {/* Order Audio Alert Toggle */}
            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) playOrderAlertSound();
              }}
              title={isAr ? 'صوت تنبيه الطلبات الجديدة' : 'Order Alert Sound'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap ${
                soundEnabled
                  ? 'border-[#D4AF6A]/45 bg-[#D4AF6A]/15 text-[#D4AF6A]'
                  : 'border-[#2D261E] bg-[#191612] text-[#7A7064]'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              <span className="hidden xl:inline">{soundEnabled ? (isAr ? 'الصوت' : 'Sound') : isAr ? 'صامت' : 'Muted'}</span>
            </button>

            {/* Notifications Bell */}
            <button
              type="button"
              onClick={() => {
                const opening = !notifOpen;
                setNotifOpen(opening);
                setUserMenuOpen(false);
                if (opening) {
                  setOptimisticReadAt(Date.now());
                  if (unreadNotifs.length > 0) {
                    handleMarkNotificationsRead();
                  }
                }
              }}
              className="relative inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border border-[#2D261E] bg-[#191612] text-xs text-[#E6DCCB] hover:border-[#D4AF6A] transition-colors"
            >
              <Bell className="w-4 h-4 text-[#D4AF6A]" />
              {unreadNotifs.length > 0 && (
                <span className="font-mono-tabular text-[10px] font-extrabold px-1.5 py-0.2 rounded-full bg-amber-500 text-black">
                  {unreadNotifs.length}
                </span>
              )}
            </button>

            {/* User Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen((p) => !p);
                  setNotifOpen(false);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#2D261E] bg-[#191612] text-xs font-semibold text-[#F5EFE6] hover:border-[#D4AF6A]"
              >
                <span className="max-w-[90px] sm:max-w-[120px] truncate">{user.name}</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#A89D8D]" />
              </button>

              {userMenuOpen && (
                <div className="absolute left-0 top-12 z-40 w-56 bg-[#12100E] border border-[#2D261E] rounded-2xl shadow-2xl p-2 text-xs space-y-0.5">
                  <div className="px-3 py-2 border-b border-[#2D261E] mb-1">
                    <div className="font-bold text-[#F5EFE6] truncate">{user.name}</div>
                    <div className="text-[11px] text-[#A89D8D] truncate">{user.email}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      switchTab('team');
                    }}
                    className="w-full text-start px-3 py-2 rounded-xl hover:bg-[#191612] flex items-center gap-2.5 text-[#E6DCCB]"
                  >
                    <User className="w-4 h-4 text-[#D4AF6A]" />
                    <span>{isAr ? 'المعلومات الشخصية' : 'Profile & Admins'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      switchTab('store');
                    }}
                    className="w-full text-start px-3 py-2 rounded-xl hover:bg-[#191612] flex items-center gap-2.5 text-[#E6DCCB]"
                  >
                    <Sparkles className="w-4 h-4 text-[#D4AF6A]" />
                    <span>{isAr ? 'ما الجديد والمتجر' : "What's New & Store"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      switchTab('billing');
                    }}
                    className="w-full text-start px-3 py-2 rounded-xl hover:bg-[#191612] flex items-center gap-2.5 text-[#E6DCCB]"
                  >
                    <CreditCard className="w-4 h-4 text-[#D4AF6A]" />
                    <span>{isAr ? 'اشتراكي' : 'My Subscription'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      switchTab('help');
                    }}
                    className="w-full text-start px-3 py-2 rounded-xl hover:bg-[#191612] flex items-center gap-2.5 text-[#E6DCCB]"
                  >
                    <HelpCircle className="w-4 h-4 text-[#D4AF6A]" />
                    <span>{isAr ? 'مركز المساعدة' : 'Help Center'}</span>
                  </button>
                  <a
                    href={config.whatsappChannelUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full text-start px-3 py-2 rounded-xl hover:bg-[#191612] flex items-center gap-2.5 text-[#E6DCCB]"
                  >
                    <MessageCircle className="w-4 h-4 text-emerald-400" />
                    <span>{isAr ? 'قناة التحديثات (واتساب)' : 'WhatsApp Updates Channel'}</span>
                  </a>
                  <a
                    href={config.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full text-start px-3 py-2 rounded-xl hover:bg-[#191612] flex items-center gap-2.5 text-[#E6DCCB]"
                  >
                    <Instagram className="w-4 h-4 text-pink-400" />
                    <span>{isAr ? 'إنستغرام Menu Plus' : 'Menu Plus Instagram'}</span>
                  </a>
                  <div className="pt-1 mt-1 border-t border-[#2D261E]">
                    <button
                      type="button"
                      onClick={onLogout}
                      className="w-full text-start px-3 py-2 rounded-xl hover:bg-red-950/60 flex items-center gap-2.5 text-red-400 font-semibold"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>{isAr ? 'تسجيل خروج' : 'Sign Out'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Notifications Dropdown */}
          {notifOpen && (
            <div className="absolute top-14 left-4 right-4 sm:right-auto sm:w-96 z-40 bg-[#12100E] border border-[#2D261E] rounded-2xl shadow-2xl p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-[#2D261E] pb-2 gap-2">
                <span className="text-xs font-bold text-[#F5EFE6]">
                  {isAr ? 'إشعارات الطلبات وحجز الطاولات' : 'Live Orders & Table Alerts'}
                </span>
                <div className="flex items-center gap-2">
                  {visibleNotifications.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearAllNotifications}
                      className="text-[11px] font-bold text-rose-400 hover:text-rose-300 px-2 py-0.5 rounded-md hover:bg-rose-950/40"
                    >
                      {isAr ? 'مسح الكل' : 'Clear All'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    className="text-[#A89D8D] hover:text-[#F5EFE6]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              {visibleNotifications.length === 0 ? (
                <p className="text-xs text-[#A89D8D] py-4 text-center">
                  {isAr ? 'لا توجد إشعارات حالياً.' : 'No notifications.'}
                </p>
              ) : (
                <div className="max-h-72 overflow-y-auto divide-y divide-[#2D261E]">
                  {visibleNotifications.slice(0, 20).map((n) => (
                    <div
                      key={n.id}
                      className="flex items-start justify-between gap-2 py-2.5 px-2 hover:bg-[#191612] rounded-xl transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          switchTab(n.type === 'order' ? 'orders' : 'tables');
                        }}
                        className="flex-1 text-start space-y-0.5 min-w-0"
                      >
                        <div className="text-xs font-bold text-[#D4AF6A]">{n.title}</div>
                        <div className="text-xs text-[#E6DCCB]">{n.message}</div>
                        <div className="text-[10px] font-mono-tabular text-[#7A7064]">
                          {new Date(n.createdAt).toLocaleString()}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteNotification(n.id)}
                        title={isAr ? 'حذف الإشعار' : 'Delete notification'}
                        aria-label="Delete notification"
                        className="p-1.5 rounded-lg text-[#7A7064] hover:text-rose-400 hover:bg-rose-950/40 shrink-0 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </header>

        <main className="p-4 sm:p-6 max-w-6xl w-full mx-auto space-y-6 pb-20 no-print">
          {/* Collapsible Attention Banner */}
          {attentionCount > 0 && (
            <div
              className={`rounded-2xl border ${
                isExpired
                  ? 'bg-red-950/45 border-red-500/40'
                  : 'bg-amber-950/35 border-[#D4AF6A]/40'
              }`}
            >
              <button
                type="button"
                onClick={() => setAttentionOpen((p) => !p)}
                className="w-full px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-xs font-bold text-[#F5EFE6]"
              >
                <span className="flex items-center gap-2">
                  <AlertCircle className={`w-4 h-4 ${isExpired ? 'text-red-400' : 'text-[#D4AF6A]'}`} />
                  <span>{isAr ? 'أمور تحتاج انتباهك' : 'Items needing your attention'}</span>
                  <span className="font-mono-tabular w-5 h-5 rounded-full bg-[#D4AF6A] text-[#090807] text-[11px] font-extrabold inline-flex items-center justify-center">
                    {attentionCount}
                  </span>
                </span>
                {attentionOpen ? <ChevronUp className="w-4 h-4 text-[#A89D8D]" /> : <ChevronDown className="w-4 h-4 text-[#A89D8D]" />}
              </button>

              {attentionOpen && (
                <div className="px-4 sm:px-5 pb-3.5 space-y-2.5 border-t border-[#2D261E] pt-3">
                  {missingWhatsapp && (
                    <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                      <span className="text-[#E6DCCB] font-medium">
                        {isAr
                          ? 'أضف رقم واتساب وهاتف التواصل وبريد المطعم ليظهر لزبائنك في أسفل المنيو للتواصل معك، بينما تصل جميع الطلبات مباشرة هنا في لوحة التحكم.'
                          : 'Add your WhatsApp, contact phone & email in settings so customers can reach you from the menu while all orders arrive directly in your Dashboard.'}
                      </span>
                      <button
                        type="button"
                        onClick={() => openSettingsCard('basics')}
                        className="px-4 py-1.5 rounded-xl bg-[#D4AF6A] text-[#090807] font-bold hover:bg-[#E2C285] whitespace-nowrap"
                      >
                        {isAr ? 'إضافة بيانات التواصل' : 'Add Contact Details'}
                      </button>
                    </div>
                  )}

                  {isTrial && (
                    <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                      <span className="text-amber-200 font-semibold">
                        {isAr
                          ? subscriptionDaysLeft <= 3
                            ? `تنبيه عاجل: باقي ${subscriptionDaysLeft} ${
                                subscriptionDaysLeft === 1 ? 'يوم واحد' : 'أيام'
                              } فقط في الخطة المجانية — أسرع واشترك الآن قبل إيقاف الصلاحيات واختفِ عبارة «طُوّر بواسطة Menu Plus»!`
                            : `الخطة المجانية (7 أيام) نشطة · باقي ${subscriptionDaysLeft} أيام — أسرع واشترك لإخفاء عبارة «طُوّر بواسطة Menu Plus» وتثبيت مزايا مطعمك.`
                          : `Free trial active (${subscriptionDaysLeft} days left) — Hurry and subscribe to unlock uninterrupted access & remove "Powered by Menu Plus".`}
                      </span>
                      <button
                        type="button"
                        onClick={() => switchTab('billing')}
                        className="px-4 py-1.5 rounded-xl bg-[#D4AF6A] text-[#090807] font-bold hover:bg-[#E2C285] whitespace-nowrap"
                      >
                        {isAr ? 'أسرع واشترك الآن' : 'Subscribe Now'}
                      </button>
                    </div>
                  )}

                  {isExpired && (
                    <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                      <span className="text-red-300 font-semibold">
                        {isAr
                          ? 'انتهت الفترة التجريبية (7 أيام) — توقفت كافة صلاحيات التعديل والطلبات، ولا يظهر في المنيو العام سوى 4 أصناف فقط لحين الاشتراك.'
                          : '7-day trial expired — editing and ordering are paused and only 4 public items remain active until subscription.'}
                      </span>
                      <button
                        type="button"
                        onClick={() => switchTab('billing')}
                        className="px-4 py-1.5 rounded-xl bg-[#D4AF6A] text-[#090807] font-bold hover:bg-[#E2C285] whitespace-nowrap"
                      >
                        {isAr ? 'اشترك الآن لاستعادة الصلاحيات' : 'Subscribe to Unlock'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {statusError && (
            <div className="p-3.5 rounded-xl bg-red-950/60 border border-red-500/40 text-xs text-red-300 font-medium">
              {statusError}
            </div>
          )}
          {statusNotice && (
            <div className="p-3.5 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-xs text-emerald-300 font-semibold">
              {statusNotice}
            </div>
          )}

          {/* TAB 1: ANALYTICS OVERVIEW + WELCOME STUDIO HERO */}
          {tab === 'overview' && (
            <div className="space-y-5">
              {/* Rich Welcome Studio Hero Card with Cover, Logo, Live Menu URL & Subscription Countdown */}
              <div className="rounded-2xl bg-[#12100E] border border-[#2D261E] overflow-hidden">
                <div className="relative h-28 sm:h-36 w-full overflow-hidden">
                  {restaurant.coverImageUrl ? (
                    <img
                      src={restaurant.coverImageUrl}
                      alt={restaurant.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div
                      className="w-full h-full"
                      style={{
                        background: 'linear-gradient(135deg, #12100E 0%, #2D261E 55%, #D4AF6A 140%)',
                      }}
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#12100E] via-black/35 to-transparent" />
                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                    <span className="px-3 py-1 rounded-lg bg-[#090807]/80 border border-[#2D261E] backdrop-blur-sm text-[#F5EFE6] text-[11px] font-semibold">
                      {isAr ? `مرحباً ${user.name}` : `Welcome, ${user.name}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => openSettingsCard('appearance')}
                      className="px-3 py-1.5 rounded-lg bg-[#12100E]/90 border border-[#D4AF6A]/45 text-[#D4AF6A] text-[11px] font-bold hover:bg-[#D4AF6A] hover:text-[#090807] transition-colors"
                    >
                      {isAr ? 'تعديل الغلاف والألوان' : 'Edit Cover & Colors'}
                    </button>
                  </div>
                </div>

                <div className="p-5 sm:p-6">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                    <div className="flex items-center gap-4">
                      <img
                        src={restaurant.logoUrl || '/assets/aistudio/1795612252867_04bc7e00.jpg'}
                        alt={restaurant.name}
                        referrerPolicy="no-referrer"
                        className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-4 border-[#12100E] -mt-12 sm:-mt-14 relative z-10 shadow-lg bg-[#191612] shrink-0"
                      />
                      <div>
                        <h1 className="text-xl sm:text-2xl font-extrabold text-[#F5EFE6]">
                          {isAr ? restaurant.name : restaurant.nameEn}
                        </h1>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#A89D8D]">
                          <span>
                            {isAr ? 'العملة:' : 'Currency:'}{' '}
                            <strong className="text-[#D4AF6A] font-mono-tabular">{restaurant.currency}</strong>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">
                            {categories.length} {isAr ? 'أقسام' : 'categories'} · {items.length}{' '}
                            {isAr ? 'أصناف' : 'dishes'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Subscription Days Remaining & Quick Renew */}
                    <div
                      className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-4 ${
                        isExpired
                          ? 'bg-red-950/50 border-red-500/40'
                          : isTrial
                          ? 'bg-amber-950/40 border-[#D4AF6A]/40'
                          : 'bg-emerald-950/40 border-emerald-500/35'
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="text-[11px] font-bold text-[#A89D8D]">
                          {isTrial
                            ? isAr
                              ? 'الخطة المجانية (7 أيام)'
                              : '7-Day Free Trial'
                            : isExpired
                            ? isAr
                              ? 'انتهت مدة الاشتراك'
                              : 'Subscription Expired'
                            : isAr
                            ? `الاشتراك النشط: ${currentPlan.nameAr}`
                            : `Active: ${currentPlan.nameEn}`}
                        </div>
                        <div
                          className={`text-sm font-extrabold font-mono-tabular ${
                            isExpired ? 'text-red-300' : isTrial ? 'text-[#D4AF6A]' : 'text-emerald-300'
                          }`}
                        >
                          {isExpired
                            ? isAr
                              ? 'باقي 0 أيام — أسرع واشترك!'
                              : '0 days left — Subscribe now!'
                            : isAr
                            ? `متبقي ${subscriptionDaysLeft} ${subscriptionDaysLeft === 1 ? 'يوم' : 'أيام'}`
                            : `${subscriptionDaysLeft} days remaining`}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => switchTab('billing')}
                        className="px-4 py-2 rounded-xl text-xs font-bold bg-[#D4AF6A] text-[#090807] hover:bg-[#E2C285] whitespace-nowrap transition-colors"
                      >
                        {isTrial || isExpired
                          ? isAr
                            ? 'أسرع واشترك الآن'
                            : 'Subscribe Now'
                          : isAr
                          ? 'تجديد / ترقية'
                          : 'Renew / Upgrade'}
                      </button>
                    </div>
                  </div>

                  {/* Direct Generated Link + 4 Quick Shortcuts */}
                  <div className="mt-5 pt-4 border-t border-[#2D261E] flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-[#E6DCCB]">
                        {isAr ? 'رابط منيو مطعمك المباشر:' : 'Direct Menu Link:'}
                      </span>
                      <span
                        dir="ltr"
                        className="px-2.5 py-1 rounded-lg bg-[#191612] border border-[#2D261E] font-mono-tabular text-[#D4AF6A] text-[11px] break-all"
                      >
                        {directMenuUrl}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyDirectUrl}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#2D261E] bg-[#191612] text-[11px] font-bold text-[#F5EFE6] hover:border-[#D4AF6A]"
                      >
                        {copiedDashUrl ? <Check className="w-3.5 h-3.5 text-[#D4AF6A]" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedDashUrl ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ' : 'Copy'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenPublicMenu(restaurant.slug)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#D4AF6A] text-[#090807] text-[11px] font-bold hover:bg-[#E2C285]"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{isAr ? 'فتح' : 'Open'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <button
                      type="button"
                      onClick={() => switchTab('menu')}
                      className="text-start p-3.5 rounded-xl border border-[#2D261E] bg-[#191612] hover:border-[#D4AF6A]/60 transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <UtensilsCrossed className="w-4 h-4 text-[#D4AF6A]" />
                        <ArrowUpRight className="w-3.5 h-3.5 text-[#7A7064]" />
                      </div>
                      <div className="mt-2 text-xs font-bold text-[#F5EFE6]">
                        {isAr ? 'الأقسام والأصناف' : 'Dishes & Toggle'}
                      </div>
                      <div className="text-[11px] text-[#A89D8D] mt-0.5">
                        {isAr ? 'إيقاف/تشغيل وتعديل الأسعار' : 'Pause, enable & edit prices'}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => openSettingsCard('appearance')}
                      className="text-start p-3.5 rounded-xl border border-[#2D261E] bg-[#191612] hover:border-[#D4AF6A]/60 transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <Palette className="w-4 h-4 text-[#D4AF6A]" />
                        <ArrowUpRight className="w-3.5 h-3.5 text-[#7A7064]" />
                      </div>
                      <div className="mt-2 text-xs font-bold text-[#F5EFE6]">
                        {isAr ? 'الغلاف والألوان الـ 4' : 'Cover & 4 Colors'}
                      </div>
                      <div className="text-[11px] text-[#A89D8D] mt-0.5">
                        {isAr ? 'الخلفية، الكلمات، الأسعار، الوصف' : 'Bg, text, price & description'}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => openSettingsCard('basics')}
                      className="text-start p-3.5 rounded-xl border border-[#2D261E] bg-[#191612] hover:border-[#D4AF6A]/60 transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <Globe className="w-4 h-4 text-[#D4AF6A]" />
                        <ArrowUpRight className="w-3.5 h-3.5 text-[#7A7064]" />
                      </div>
                      <div className="mt-2 text-xs font-bold text-[#F5EFE6]">
                        {isAr ? 'العملة (50 عملة) والشعار' : '50 Currencies & Logo'}
                      </div>
                      <div className="text-[11px] text-[#A89D8D] mt-0.5">
                        {isAr ? 'اختر عملة بلدك وأضف الشعار' : 'Set menu currency & branding'}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => switchTab('qr')}
                      className="text-start p-3.5 rounded-xl border border-[#2D261E] bg-[#191612] hover:border-[#D4AF6A]/60 transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <QrCode className="w-4 h-4 text-[#D4AF6A]" />
                        <ArrowUpRight className="w-3.5 h-3.5 text-[#7A7064]" />
                      </div>
                      <div className="mt-2 text-xs font-bold text-[#F5EFE6]">
                        {isAr ? 'الباركود + الرابط تحته' : 'QR Code & Link'}
                      </div>
                      <div className="text-[11px] text-[#A89D8D] mt-0.5">
                        {isAr ? 'طباعة الباركود مع رابط المنيو' : 'Print QR card with direct link'}
                      </div>
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-[#A89D8D]">
                    {isAr ? 'الرئيسية / إحصائيات' : 'Home / Statistics'}
                  </div>
                  <h2 className="text-xl font-extrabold text-[#F5EFE6] mt-0.5">
                    {isAr ? 'إحصائيات قائمتك' : 'Menu Statistics'}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleOpenAddRestaurant}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285]"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{isAr ? 'إضافة مطعم' : 'Add Restaurant'}</span>
                  </button>
                </div>
              </div>

              {/* Top 3 KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-5 rounded-2xl bg-[#12100E] border border-[#2D261E] flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-2xl font-extrabold font-mono-tabular text-[#F5EFE6]">
                        {restaurant.viewsCount}
                      </span>
                      <span className="text-[11px] font-bold text-emerald-400">100% ↗</span>
                    </div>
                    <div className="mt-1 text-xs text-[#A89D8D] font-medium">
                      {isAr ? 'عدد زيارات القائمة' : 'Menu Visits'}
                    </div>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-[#191612] border border-[#2D261E] text-[#D4AF6A] flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5" />
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-[#12100E] border border-[#2D261E] flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-2xl font-extrabold font-mono-tabular text-[#F5EFE6]">
                        {orders.length}
                      </span>
                      <span className="text-[11px] font-mono-tabular text-[#D4AF6A]">
                        {activeOrdersCount > 0 ? `+${activeOrdersCount}` : '0'}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-[#A89D8D] font-medium">
                      {isAr ? 'صافي الطلبات' : 'Net Orders'}
                    </div>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-[#191612] border border-[#2D261E] text-[#D4AF6A] flex items-center justify-center shrink-0">
                    <ShoppingBag className="w-5 h-5" />
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-[#12100E] border border-[#2D261E] flex items-center justify-between">
                  <div>
                    <div className="text-2xl font-extrabold font-mono-tabular text-[#D4AF6A]">
                      {restaurant.currency}
                      {netSales.toFixed(2)}
                    </div>
                    <div className="mt-1 text-xs text-[#A89D8D] font-medium">
                      {isAr ? 'صافي المبيعات' : 'Net Sales'}
                    </div>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-[#191612] border border-[#2D261E] text-[#D4AF6A] flex items-center justify-center shrink-0">
                    <Receipt className="w-5 h-5" />
                  </div>
                </div>
              </div>

              {!canUseEnterpriseAnalytics ? (
                <div className="p-6 rounded-2xl bg-gradient-to-br from-[#191612] via-[#12100E] to-[#090807] border border-[#D4AF6A]/40 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1.5 max-w-2xl">
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-md bg-[#D4AF6A]/15 text-[#D4AF6A] border border-[#D4AF6A]/30">
                        <Lock className="w-3.5 h-3.5" />
                        <span>{isAr ? 'ميزة باقة الأعمال ($19.99)' : 'Enterprise Feature ($19.99)'}</span>
                      </div>
                      <h2 className="text-base font-extrabold text-[#F5EFE6]">
                        {isAr
                          ? 'التحليلات المتقدمة وصافي المبيعات اليومية بكل تاريخ'
                          : 'Enterprise Analytics & Daily Net Sales by Date'}
                      </h2>
                      <p className="text-xs text-[#A89D8D] leading-relaxed">
                        {isAr
                          ? 'باقتك الحالية تعرض العدادات الأساسية وإجمالي الطلبات فقط. للوصول إلى مخطط الزيارات والطلبات، جدول صافي المبيعات اليومية بكل تاريخ، وتقارير الأصناف والأقسام الأكثر طلباً وزيارة، قم بالترقية إلى باقة الأعمال ($19.99).'
                          : 'Your current plan includes core counters only. Upgrade to Enterprise ($19.99) for visits/orders charts, daily net sales breakdown by date, and top items/categories analytics.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        requestUpgrade(
                          'enterprise',
                          'التحليلات المتقدمة لباقة الأعمال',
                          'Enterprise Analytics Locked',
                          'الرسوم البيانية للزيارات، جدول صافي المبيعات اليومية لكل تاريخ، وتقارير الأصناف الأكثر طلباً متاحة حصرياً في باقة الأعمال ($19.99).',
                          'Visits charts, daily net sales breakdown by date, and top-performing dish analytics require the Enterprise plan ($19.99).'
                        )
                      }
                      className="px-5 py-2.5 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285] transition-colors shrink-0"
                    >
                      {isAr ? 'ترقية لباقة الأعمال ($19.99)' : 'Upgrade to Enterprise ($19.99)'}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Visits & Orders Chart Card */}
                  <div className="p-6 rounded-2xl bg-[#12100E] border border-[#2D261E] space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-sm font-bold text-[#F5EFE6]">
                        {isAr ? 'الزيارات والطلبات عبر الفترة' : 'Visits & Orders Over Time'}
                      </h2>
                      <div className="flex items-center gap-4 text-xs text-[#A89D8D]">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-sm bg-[#D4AF6A]" />
                          <span>{isAr ? 'عدد زيارات القائمة' : 'Menu Visits'}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400" />
                          <span>{isAr ? 'الطلبات' : 'Orders'}</span>
                        </span>
                      </div>
                    </div>

                    <div className="h-44 w-full">
                      <svg viewBox="0 0 600 150" className="w-full h-full overflow-visible" aria-hidden="true">
                        <defs>
                          <linearGradient id="mpGoldChartGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#D4AF6A" stopOpacity="0.28" />
                            <stop offset="100%" stopColor="#D4AF6A" stopOpacity="0" />
                          </linearGradient>
                        </defs>
                        <line x1="0" y1="130" x2="600" y2="130" stroke="#2D261E" strokeWidth="1" />
                        <line x1="0" y1="70" x2="600" y2="70" stroke="#2D261E" strokeDasharray="3 3" strokeWidth="1" />
                        <path
                          d="M 10 128 Q 160 126 300 118 T 450 38 T 520 125 L 590 128 L 590 130 L 10 130 Z"
                          fill="url(#mpGoldChartGrad)"
                        />
                        <path
                          d="M 10 128 Q 160 126 300 118 T 450 38 T 520 125 L 590 128"
                          fill="none"
                          stroke="#D4AF6A"
                          strokeWidth="2.5"
                        />
                        <path
                          d="M 10 129 Q 180 129 330 126 T 590 112"
                          fill="none"
                          stroke="#34D399"
                          strokeWidth="2"
                        />
                      </svg>
                    </div>
                  </div>

                  {/* Daily Net Sales Breakdown by Date */}
                  <div className="p-6 rounded-2xl bg-[#12100E] border border-[#2D261E] space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-sm font-bold text-[#F5EFE6]">
                          {isAr ? 'صافي المبيعات اليومية بكل تاريخ' : 'Daily Net Sales by Date'}
                        </h2>
                        <p className="text-xs text-[#A89D8D] mt-0.5">
                          {isAr
                            ? 'تفصيل يومي لعدد الطلبات الفعّالة، الخصومات، وصافي المبيعات لكل يوم في المنيو.'
                            : 'Daily breakdown of valid orders, discounts, and net sales per date.'}
                        </p>
                      </div>
                      <div className="text-xs font-mono-tabular px-3 py-1.5 rounded-xl bg-[#191612] border border-[#2D261E] text-[#D4AF6A] font-bold">
                        {isAr ? 'الإجمالي:' : 'Total:'} {restaurant.currency}
                        {netSales.toFixed(2)}
                      </div>
                    </div>

                    {dailySalesBreakdown.length === 0 ? (
                      <p className="text-xs text-[#7A7064] py-6 text-center">
                        {isAr
                          ? 'لم يتم تسجيل مبيعات يومية بعد — بمجرد استلام الطلبات سيظهر صافي مبيعات كل تاريخ هنا.'
                          : 'No daily sales recorded yet. Orders from your menu will populate per-day totals here.'}
                      </p>
                    ) : (
                      <div className="overflow-x-auto border border-[#2D261E] rounded-xl bg-[#090807]">
                        <table className="w-full text-start border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-[#2D261E] bg-[#191612] text-[#A89D8D]">
                              <th className="py-2.5 px-4 font-semibold text-start">
                                {isAr ? 'التاريخ' : 'Date'}
                              </th>
                              <th className="py-2.5 px-4 font-semibold text-start">
                                {isAr ? 'الطلبات الفعّالة' : 'Valid Orders'}
                              </th>
                              <th className="py-2.5 px-4 font-semibold text-start">
                                {isAr ? 'قبل الخصم' : 'Gross'}
                              </th>
                              <th className="py-2.5 px-4 font-semibold text-start">
                                {isAr ? 'الخصومات' : 'Discounts'}
                              </th>
                              <th className="py-2.5 px-4 font-semibold text-end">
                                {isAr ? 'صافي المبيعات اليومية' : 'Daily Net Sales'}
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#2D261E] font-mono-tabular">
                            {dailySalesBreakdown.map((day) => (
                              <tr key={day.dateKey} className="hover:bg-[#191612]/60 transition-colors">
                                <td className="py-2.5 px-4 font-semibold text-[#F5EFE6]" dir="ltr">
                                  {day.dateKey}
                                </td>
                                <td className="py-2.5 px-4 text-[#E6DCCB]">
                                  {day.ordersCount}
                                  {day.cancelledCount > 0 && (
                                    <span className="text-[11px] text-red-400 ms-1.5">
                                      ({day.cancelledCount} {isAr ? 'ملغى' : 'canc.'})
                                    </span>
                                  )}
                                </td>
                                <td className="py-2.5 px-4 text-[#A89D8D]">
                                  {restaurant.currency}
                                  {day.grossSales.toFixed(2)}
                                </td>
                                <td className="py-2.5 px-4 text-emerald-400">
                                  -{restaurant.currency}
                                  {day.discounts.toFixed(2)}
                                </td>
                                <td className="py-2.5 px-4 text-end font-extrabold text-[#D4AF6A]">
                                  {restaurant.currency}
                                  {day.netSales.toFixed(2)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* Bottom 2x2 Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {canUseEnterpriseAnalytics && (
                  <>
                    <div className="p-5 rounded-2xl bg-[#12100E] border border-[#2D261E] space-y-3">
                      <h3 className="text-sm font-bold text-[#F5EFE6]">
                        {isAr ? 'العناصر الأكثر طلباً' : 'Most Ordered Items'}
                      </h3>
                      {topOrderedItems.length === 0 ? (
                        <p className="text-xs text-[#7A7064] py-6 text-center">
                          {isAr ? 'لا تتوفر معلومات حالياً' : 'No information available yet'}
                        </p>
                      ) : (
                        <ul className="space-y-2 text-xs">
                          {topOrderedItems.map((it) => (
                            <li key={it.name} className="flex items-center justify-between text-[#E6DCCB]">
                              <span className="font-medium truncate">{it.name}</span>
                              <span className="font-mono-tabular text-[#D4AF6A] font-bold">
                                {it.qty} × ({restaurant.currency}
                                {it.rev.toFixed(2)})
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="p-5 rounded-2xl bg-[#12100E] border border-[#2D261E] space-y-3">
                      <h3 className="text-sm font-bold text-[#F5EFE6]">
                        {isAr ? 'الأقسام الأعلى زيارة' : 'Most Visited Categories'}
                      </h3>
                      {categories.length === 0 ? (
                        <p className="text-xs text-[#7A7064] py-6 text-center">
                          {isAr ? 'لا تتوفر معلومات حالياً' : 'No information available yet'}
                        </p>
                      ) : (
                        <ul className="space-y-2 text-xs">
                          {categories.slice(0, 4).map((cat) => (
                            <li key={cat.id} className="flex items-center justify-between text-[#E6DCCB]">
                              <span className="font-medium">{isAr ? cat.name : cat.nameEn}</span>
                              <span className="font-mono-tabular text-[#A89D8D]">
                                {items.filter((i) => i.categoryId === cat.id).length}{' '}
                                {isAr ? 'أصناف' : 'dishes'}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="p-5 rounded-2xl bg-[#12100E] border border-[#2D261E] space-y-3">
                      <h3 className="text-sm font-bold text-[#F5EFE6]">
                        {isAr ? 'العناصر الأعلى زيارة' : 'Most Viewed Items'}
                      </h3>
                      {items.length === 0 ? (
                        <p className="text-xs text-[#7A7064] py-6 text-center">
                          {isAr ? 'لا تتوفر معلومات حالياً' : 'No information available yet'}
                        </p>
                      ) : (
                        <ul className="space-y-2 text-xs">
                          {items.slice(0, 4).map((it) => (
                            <li key={it.id} className="flex items-center justify-between text-[#E6DCCB]">
                              <span className="font-medium truncate">{isAr ? it.name : it.nameEn}</span>
                              <span className="font-mono-tabular text-[#D4AF6A] font-semibold">
                                {restaurant.currency}
                                {it.discountedPrice.toFixed(2)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </>
                )}

                <div className={`p-5 rounded-2xl bg-[#12100E] border border-[#2D261E] flex flex-col justify-between gap-4 ${!canUseEnterpriseAnalytics ? 'md:col-span-2' : ''}`}>
                  <div className="space-y-1.5">
                    <div className="text-sm font-bold text-[#F5EFE6]">
                      {isAr ? 'آخر تحديثات منصة Menu Plus' : 'Menu Plus Latest Updates'}
                    </div>
                    <p className="text-xs text-[#A89D8D] leading-relaxed">
                      {isAr
                        ? 'متاح لجميع المستخدمين (المشتركين والتجربة المجانية) لمتابعة تحديثات المنصة الجديدة ونصائح التصميم.'
                        : 'Open to all users (subscribed or free trial) to follow platform updates and tips.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={config.whatsappChannelUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 min-w-[140px] px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>{isAr ? 'قناة واتساب' : 'WhatsApp Channel'}</span>
                    </a>
                    <a
                      href={config.instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 min-w-[140px] px-3 py-2 rounded-xl bg-gradient-to-r from-[#833AB4] via-[#FD1D1D] to-[#F77737] text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:opacity-95 transition-opacity"
                    >
                      <Instagram className="w-4 h-4" />
                      <span>{isAr ? 'تابعنا إنستغرام' : 'Follow Instagram'}</span>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: ORDERS & THERMAL RECEIPTS */}
          {tab === 'orders' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-[#A89D8D]">{isAr ? 'الرئيسية / الطلبات' : 'Home / Orders'}</div>
                  <h2 className="text-2xl font-extrabold text-[#F5EFE6] mt-0.5">
                    {isAr ? 'الطلبات الواردة وفواتير الطابعة' : 'Incoming Orders & Thermal Receipts'}
                  </h2>
                  <p className="text-xs text-[#A89D8D] mt-1">
                    {isAr
                      ? 'استعرض طلبات التوصيل (مع الخريطة واسم البناء)، الاستلام من المطعم، أو الطاولات واطبع الفاتورة الحرارية أو حمّلها PDF.'
                      : 'Manage delivery, pickup, and dine-in orders, print POS receipts, or export PDF.'}
                  </p>
                </div>
              </div>

              {/* Date-Range Orders PDF Download Panel */}
              {orders.length > 0 && (
                <div className="p-4 rounded-2xl bg-[#12100E] border border-[#2D261E] flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-2 flex-1 min-w-[240px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-[#F5EFE6]">
                        {isAr ? 'تصدير سجل الطلبات PDF حسب المدة:' : 'Orders PDF Export Period:'}
                      </span>
                      <span className="text-[11px] font-mono-tabular text-[#D4AF6A] font-semibold">
                        ({ordersForPdfExport.filtered.length} {isAr ? 'طلب' : 'orders'} ·{' '}
                        {restaurant.currency}
                        {ordersForPdfExport.validNetTotal.toFixed(2)})
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      {(
                        [
                          { id: 'today', ar: 'اليوم', en: 'Today' },
                          { id: '7d', ar: '7 أيام', en: '7 Days' },
                          { id: '30d', ar: '30 يوماً', en: '30 Days' },
                          { id: 'month', ar: 'هذا الشهر', en: 'This Month' },
                          { id: 'all', ar: 'كل الفترات', en: 'All' },
                          { id: 'custom', ar: 'فترة مخصصة', en: 'Custom' },
                        ] as const
                      ).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setExportPeriod(p.id)}
                          className={`px-2.5 py-1 rounded-lg font-bold transition-colors border ${
                            exportPeriod === p.id
                              ? 'bg-[#D4AF6A] text-[#090807] border-[#D4AF6A]'
                              : 'bg-[#191612] text-[#A89D8D] border-[#2D261E] hover:text-[#F5EFE6]'
                          }`}
                        >
                          {isAr ? p.ar : p.en}
                        </button>
                      ))}
                    </div>

                    {exportPeriod === 'custom' && (
                      <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                        <label className="inline-flex items-center gap-1.5 text-[#A89D8D]">
                          <span>{isAr ? 'من:' : 'From:'}</span>
                          <input
                            type="date"
                            value={exportFromDate}
                            onChange={(e) => setExportFromDate(e.target.value)}
                            className="bg-[#191612] border border-[#2D261E] rounded-lg px-2 py-1 text-xs font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                          />
                        </label>
                        <label className="inline-flex items-center gap-1.5 text-[#A89D8D]">
                          <span>{isAr ? 'إلى:' : 'To:'}</span>
                          <input
                            type="date"
                            value={exportToDate}
                            onChange={(e) => setExportToDate(e.target.value)}
                            className="bg-[#191612] border border-[#2D261E] rounded-lg px-2 py-1 text-xs font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                          />
                        </label>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={ordersForPdfExport.filtered.length === 0}
                    onClick={() =>
                      downloadOrdersReportPdf(
                        ordersForPdfExport.filtered,
                        restaurant,
                        lang,
                        ordersForPdfExport.label
                      )
                    }
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285] disabled:opacity-45 whitespace-nowrap"
                  >
                    <FileDown className="w-4 h-4" />
                    <span>{isAr ? 'تحميل سجل المدة المحددة (PDF)' : 'Download Period PDF'}</span>
                  </button>
                </div>
              )}

              {/* Order Acceptance Mode Switch (Manual vs Auto) + Physical Printer Status */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl bg-[#12100E] border border-[#2D261E] flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5 text-xs">
                    <div className="font-bold text-[#F5EFE6]">
                      {isAr ? 'نظام قبول الطلبات من المنيو' : 'Customer Order Acceptance Mode'}
                    </div>
                    <div className="text-[11px] text-[#A89D8D]">
                      {orderAcceptanceMode === 'auto'
                        ? isAr
                          ? 'تقبّل آلي مفعّل: يُقبل الطلب تلقائياً فور إرساله.'
                          : 'Auto-accept active: orders are confirmed immediately.'
                        : isAr
                        ? 'قبول يدوي مفعّل: ينتظر الطلب موافقتك (توصيل / استلام / طاولة).'
                        : 'Manual mode: orders await your Accept/Cancel decision.'}
                    </div>
                  </div>
                  <div className="inline-flex p-1 rounded-xl bg-[#090807] border border-[#2D261E] text-xs font-bold">
                    <button
                      type="button"
                      disabled={isExpired}
                      onClick={() => handleToggleAcceptanceMode('manual')}
                      className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap ${
                        orderAcceptanceMode === 'manual'
                          ? 'bg-[#D4AF6A] text-[#090807]'
                          : 'text-[#A89D8D] hover:text-[#F5EFE6]'
                      }`}
                    >
                      {isAr ? 'قبول يدوي' : 'Manual'}
                    </button>
                    <button
                      type="button"
                      disabled={isExpired}
                      onClick={() => handleToggleAcceptanceMode('auto')}
                      className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap ${
                        orderAcceptanceMode === 'auto'
                          ? 'bg-[#D4AF6A] text-[#090807]'
                          : 'text-[#A89D8D] hover:text-[#F5EFE6]'
                      }`}
                    >
                      {isAr ? 'قبول آلي' : 'Auto'}
                    </button>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#12100E] border border-[#2D261E] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-xs">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                        restaurant.printerConfig?.registered
                          ? 'bg-emerald-950/70 text-emerald-400 border border-emerald-500/35'
                          : 'bg-amber-950/60 text-amber-300 border border-amber-500/35'
                      }`}
                    >
                      <Printer className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-[#F5EFE6]">
                        {restaurant.printerConfig?.registered
                          ? isAr
                            ? `الطابعة: ${restaurant.printerConfig.printerName} (${restaurant.printerConfig.paperWidth})`
                            : `Printer: ${restaurant.printerConfig.printerName} (${restaurant.printerConfig.paperWidth})`
                          : isAr
                          ? 'لم يتم تسجيل طابعة فعلية بعد'
                          : 'No POS printer registered'}
                      </div>
                      <div className="text-[11px] text-[#A89D8D]">
                        {restaurant.printerConfig?.registered
                          ? restaurant.printerConfig.autoPrintNewOrders
                            ? isAr
                              ? 'الطباعة التلقائية مفعّلة عند قبول الطلب.'
                              : 'Auto-print active on accepted orders.'
                            : isAr
                            ? 'اضغط «إرسال للطابعة» بجانب أي طلب.'
                            : 'Use "Print Now" on any order.'
                          : isAr
                          ? 'سجّل طابعة 80mm أو 58mm لطباعة الرول.'
                          : 'Register 80mm / 58mm thermal printer.'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openSettingsCard('printers')}
                    className="px-3.5 py-2 rounded-xl border border-[#2D261E] hover:border-[#D4AF6A] text-xs font-bold text-[#D4AF6A] bg-[#191612] whitespace-nowrap"
                  >
                    {restaurant.printerConfig?.registered
                      ? isAr
                        ? 'إعدادات الطابعة'
                        : 'Printer Settings'
                      : isAr
                      ? 'تسجيل طابعة الآن'
                      : 'Register Printer'}
                  </button>
                </div>
              </div>

              {filteredOrders.length === 0 ? (
                <div className="p-12 text-center border border-[#2D261E] rounded-2xl bg-[#12100E] space-y-3">
                  <Receipt className="w-8 h-8 text-[#7A7064] mx-auto" />
                  <p className="text-sm text-[#A89D8D]">
                    {isAr
                      ? 'لا توجد طلبات واردة بعد. عندما يطلب أي عميل من المنيو العام سيظهر طلبه وإشعاره هنا فوراً.'
                      : 'No orders yet. Customer orders placed from your public menu appear here automatically.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenPublicMenu(restaurant.slug)}
                    className="px-4 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285]"
                  >
                    {isAr ? 'جرّب تقديم طلب من المنيو العام' : 'Test Customer Order Flow'}
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredOrders.map((order) => {
                    const statusMeta = ORDER_STATUS_LABELS[order.status];
                    const fulfillmentText =
                      order.fulfillmentType === 'delivery'
                        ? isAr
                          ? 'توصيل للموقع'
                          : 'Delivery'
                        : order.fulfillmentType === 'pickup'
                        ? isAr
                          ? 'استلام من المطعم'
                          : 'Pickup'
                        : isAr
                        ? `طاولة ${order.tableNumber || '01'}`
                        : `Table ${order.tableNumber || '01'}`;

                    return (
                      <article
                        key={order.id}
                        className="p-5 rounded-2xl bg-[#12100E] border border-[#2D261E] space-y-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#2D261E] pb-4">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-mono-tabular font-bold text-sm text-[#D4AF6A]">
                                #{order.orderNumber}
                              </span>
                              <span className="px-2 py-0.5 rounded-md bg-[#191612] border border-[#2D261E] text-[#E6DCCB] font-semibold">
                                {fulfillmentText}
                              </span>
                              <span className={`px-2 py-0.5 rounded-md font-semibold ${statusMeta.cls}`}>
                                {isAr ? statusMeta.ar : statusMeta.en}
                              </span>
                              {(order.reminderCount || 0) > 0 && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-950/75 border border-rose-500/45 text-rose-200 font-bold">
                                  <BellRing className="w-3 h-3" />
                                  <span>
                                    {isAr
                                      ? `تذكير العميل (${order.reminderCount})`
                                      : `Reminded (${order.reminderCount})`}
                                  </span>
                                </span>
                              )}
                              {order.acceptedAt && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#191612] border border-[#2D261E] text-emerald-300 font-semibold">
                                  <Timer className="w-3 h-3" />
                                  <span>
                                    {order.completedAt
                                      ? isAr
                                        ? `استغرق: ${formatElapsedArabic(
                                            new Date(order.completedAt).getTime() -
                                              new Date(order.acceptedAt).getTime()
                                          )}`
                                        : `Duration: ${formatElapsedArabic(
                                            new Date(order.completedAt).getTime() -
                                              new Date(order.acceptedAt).getTime()
                                          )}`
                                      : isAr
                                      ? `منذ القبول: ${formatElapsedArabic(
                                          nowOrderTickMs - new Date(order.acceptedAt).getTime()
                                        )}`
                                      : `Elapsed: ${formatElapsedArabic(
                                          nowOrderTickMs - new Date(order.acceptedAt).getTime()
                                        )}`}
                                  </span>
                                </span>
                              )}
                            </div>
                            <div className="text-sm font-bold text-[#F5EFE6]">
                              {order.customerName}{' '}
                              <span className="text-xs font-mono-tabular text-[#A89D8D]" dir="ltr">
                                ({order.customerPhone})
                              </span>
                            </div>
                            {order.fulfillmentType === 'delivery' && (
                              <div className="space-y-2 pt-1">
                                <div className="flex items-start gap-1.5 text-xs text-[#E6DCCB]">
                                  <MapPin className="w-3.5 h-3.5 text-[#D4AF6A] shrink-0 mt-0.5" />
                                  <span>
                                    {order.deliveryLocation} — {isAr ? 'البناء:' : 'Bldg:'}{' '}
                                    {order.buildingName}
                                  </span>
                                </div>
                                {order.deliveryMapUrl && (
                                  <a
                                    href={order.deliveryMapUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#D4AF6A] hover:underline"
                                  >
                                    <ExternalLink className="w-3 h-3" />
                                    <span>{isAr ? 'فتح موقع العميل على الخريطة (GPS)' : 'Open Customer GPS Pin'}</span>
                                  </a>
                                )}

                                {/* Inline Driver / Courier Assignment for Customer Live Tracking */}
                                <div className="p-2.5 rounded-xl bg-[#181410] border border-[#2D261E] flex flex-wrap items-center gap-2 text-[11px]">
                                  <Truck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                  <input
                                    type="text"
                                    value={
                                      driverDrafts[order.id]?.driverName ??
                                      order.driverName ??
                                      brandDriverName ??
                                      ''
                                    }
                                    onChange={(e) =>
                                      setDriverDrafts((prev) => ({
                                        ...prev,
                                        [order.id]: {
                                          driverName: e.target.value,
                                          driverPhone:
                                            prev[order.id]?.driverPhone ??
                                            order.driverPhone ??
                                            brandDriverPhone ??
                                            '',
                                          estimatedMinutes:
                                            prev[order.id]?.estimatedMinutes ??
                                            String(order.estimatedMinutes ?? 25),
                                        },
                                      }))
                                    }
                                    placeholder={isAr ? 'اسم مندوب الدلفري' : 'Driver name'}
                                    className="w-32 bg-[#12100E] border border-[#2D261E] rounded-lg px-2 py-1 text-[11px] text-[#F5EFE6] placeholder-[#7A7064]"
                                  />
                                  <input
                                    type="tel"
                                    dir="ltr"
                                    value={
                                      driverDrafts[order.id]?.driverPhone ??
                                      order.driverPhone ??
                                      brandDriverPhone ??
                                      ''
                                    }
                                    onChange={(e) =>
                                      setDriverDrafts((prev) => ({
                                        ...prev,
                                        [order.id]: {
                                          driverName:
                                            prev[order.id]?.driverName ??
                                            order.driverName ??
                                            brandDriverName ??
                                            '',
                                          driverPhone: e.target.value,
                                          estimatedMinutes:
                                            prev[order.id]?.estimatedMinutes ??
                                            String(order.estimatedMinutes ?? 25),
                                        },
                                      }))
                                    }
                                    placeholder={isAr ? 'رقم الدلفري' : 'Driver phone'}
                                    className="w-32 bg-[#12100E] border border-[#2D261E] rounded-lg px-2 py-1 text-[11px] font-mono-tabular text-[#F5EFE6] placeholder-[#7A7064]"
                                  />
                                  <input
                                    type="number"
                                    min="5"
                                    max="180"
                                    value={
                                      driverDrafts[order.id]?.estimatedMinutes ??
                                      String(order.estimatedMinutes ?? 25)
                                    }
                                    onChange={(e) =>
                                      setDriverDrafts((prev) => ({
                                        ...prev,
                                        [order.id]: {
                                          driverName:
                                            prev[order.id]?.driverName ??
                                            order.driverName ??
                                            brandDriverName ??
                                            '',
                                          driverPhone:
                                            prev[order.id]?.driverPhone ??
                                            order.driverPhone ??
                                            brandDriverPhone ??
                                            '',
                                          estimatedMinutes: e.target.value,
                                        },
                                      }))
                                    }
                                    title={isAr ? 'الوقت المقدر بالدقائق' : 'ETA Minutes'}
                                    className="w-16 bg-[#12100E] border border-[#2D261E] rounded-lg px-2 py-1 text-[11px] font-mono-tabular text-[#F5EFE6]"
                                  />
                                  <span className="text-[#A89D8D]">{isAr ? 'دقيقة' : 'min'}</span>
                                  <button
                                    type="button"
                                    disabled={isExpired}
                                    onClick={() => handleSaveOrderDriver(order)}
                                    className="px-2.5 py-1 rounded-lg bg-[#D4AF6A]/20 hover:bg-[#D4AF6A]/35 border border-[#D4AF6A]/40 text-[#D4AF6A] font-bold"
                                  >
                                    {isAr ? 'حفظ الدلفري' : 'Save Driver'}
                                  </button>
                                </div>
                              </div>
                            )}
                            {order.deliveryNotes && (
                              <div className="text-xs text-[#A89D8D]">
                                {isAr ? 'ملاحظات:' : 'Notes:'} {order.deliveryNotes}
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {(order.status === 'pending' || order.status === 'new') && (
                              <button
                                type="button"
                                disabled={isExpired}
                                onClick={() => handleOrderStatusChange(order.id, 'accepted')}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-50"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>{isAr ? 'قبول الطلب' : 'Accept'}</span>
                              </button>
                            )}
                            {(order.status === 'pending' ||
                              order.status === 'accepted' ||
                              order.status === 'new') && (
                              <button
                                type="button"
                                disabled={isExpired}
                                onClick={() => handleOrderStatusChange(order.id, 'preparing')}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-200 hover:bg-amber-500/30 text-xs font-bold disabled:opacity-50"
                              >
                                <Clock className="w-3.5 h-3.5" />
                                <span>{isAr ? 'قيد التحضير' : 'Preparing'}</span>
                              </button>
                            )}
                            {order.fulfillmentType === 'delivery' &&
                              order.status !== 'out_for_delivery' &&
                              order.status !== 'completed' &&
                              order.status !== 'cancelled' && (
                                <button
                                  type="button"
                                  disabled={isExpired}
                                  onClick={() => handleOrderStatusChange(order.id, 'out_for_delivery')}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-sky-500/20 border border-sky-500/45 text-sky-200 hover:bg-sky-500/30 text-xs font-bold disabled:opacity-50"
                                >
                                  <Truck className="w-3.5 h-3.5" />
                                  <span>{isAr ? 'جاري التوصيل' : 'Out for Delivery'}</span>
                                </button>
                              )}
                            {order.status !== 'cancelled' && order.status !== 'completed' && (
                              <button
                                type="button"
                                disabled={isExpired}
                                onClick={() => handleOrderStatusChange(order.id, 'cancelled')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-red-950/60 border border-red-500/40 text-red-300 hover:bg-red-900/60 text-xs font-semibold disabled:opacity-50"
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>{isAr ? 'إلغاء' : 'Cancel'}</span>
                              </button>
                            )}

                            <select
                              value={order.status}
                              disabled={isExpired}
                              onChange={(e) =>
                                handleOrderStatusChange(order.id, e.target.value as OrderStatus)
                              }
                              className="bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-1.5 text-xs text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A] disabled:opacity-50"
                            >
                              <option value="pending">{isAr ? 'بانتظار القبول' : 'Awaiting Approval'}</option>
                              <option value="accepted">{isAr ? 'تم القبول' : 'Accepted'}</option>
                              <option value="preparing">{isAr ? 'قيد التحضير' : 'Preparing'}</option>
                              <option value="ready">{isAr ? 'جاهز' : 'Ready'}</option>
                              <option value="out_for_delivery">{isAr ? 'جاري التوصيل' : 'Out for Delivery'}</option>
                              <option value="completed">{isAr ? 'مكتمل' : 'Completed'}</option>
                              <option value="cancelled">{isAr ? 'ملغى' : 'Cancelled'}</option>
                            </select>

                            <button
                              type="button"
                              disabled={printingOrderId === order.id}
                              onClick={() => handleDirectPrintOrder(order)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285] disabled:opacity-60"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>
                                {printingOrderId === order.id
                                  ? '...'
                                  : isAr
                                  ? 'إرسال للطابعة'
                                  : 'Print Now'}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setReceiptOrder(order)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#191612] border border-[#2D261E] text-[#F5EFE6] text-xs font-semibold hover:border-[#D4AF6A]"
                            >
                              <Receipt className="w-3.5 h-3.5 text-[#D4AF6A]" />
                              <span>{isAr ? 'معاينة / PDF' : 'Preview / PDF'}</span>
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                          <div className="space-y-1">
                            {order.items.map((line) => (
                              <div key={line.itemId} className="flex items-center justify-between text-[#E6DCCB]">
                                <span>
                                  {line.quantity} × {isAr ? line.name : line.nameEn}
                                  {line.discountPercent > 0 && (
                                    <span className="text-emerald-400 ms-1">(-{line.discountPercent}%)</span>
                                  )}
                                </span>
                                <span className="font-mono-tabular font-semibold text-[#F5EFE6]">
                                  {order.currency}
                                  {line.lineTotal.toFixed(2)}
                                </span>
                              </div>
                            ))}
                          </div>

                          <div className="md:border-s md:border-[#2D261E] md:ps-4 flex flex-col justify-between font-mono-tabular">
                            <div className="flex justify-between text-[#A89D8D]">
                              <span>{isAr ? 'الخصم:' : 'Discount:'}</span>
                              <span>
                                -{order.currency}
                                {order.totalDiscount.toFixed(2)}
                              </span>
                            </div>
                            <div className="flex justify-between text-base font-extrabold text-[#D4AF6A] pt-1">
                              <span>{isAr ? 'الإجمالي:' : 'Total:'}</span>
                              <span>
                                {order.currency}
                                {order.grandTotal.toFixed(2)}
                              </span>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: TABLES & RESERVATIONS */}
          {tab === 'tables' && (
            <div className="space-y-6">
              <div>
                <div className="text-xs text-[#A89D8D]">{isAr ? 'الرئيسية / الطاولات' : 'Home / Tables'}</div>
                <h2 className="text-2xl font-extrabold text-[#F5EFE6] mt-0.5">
                  {isAr ? 'إدارة الطاولات والحجوزات' : 'Tables & Customer Reservations'}
                </h2>
                <p className="text-xs text-[#A89D8D] mt-1">
                  {isAr
                    ? 'سمِّ طاولات مطعمك وحدّد عدد الكراسي ونوع الجلسة ليختار الزبون طاولته ويحجزها مباشرة.'
                    : 'Name your tables, set chair counts and seating types for live customer reservations.'}
                </p>
              </div>

              {!canUseTables ? (
                <div className="p-6 rounded-2xl bg-[#12100E] border border-[#D4AF6A]/45 space-y-4">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#D4AF6A]/15 border border-[#D4AF6A]/40 text-[#D4AF6A] text-[11px] font-bold">
                    <span>{isAr ? 'ميزة الباقة الاحترافية ($14.99)' : 'Pro Feature ($14.99)'}</span>
                  </div>
                  <h3 className="text-lg font-extrabold text-[#F5EFE6]">
                    {isAr
                      ? 'إدارة وحجز الطاولات متاحة بدءاً من الباقة الاحترافية ($14.99)'
                      : 'Table Management & Reservations Require Pro ($14.99)'}
                  </h3>
                  <p className="text-xs text-[#A89D8D] max-w-xl leading-relaxed">
                    {isAr
                      ? `باقتك الحالية (${currentPlan.nameAr}) تشمل المنيو الرقمي والطلبات فقط. قم بالترقية إلى الباقة الاحترافية ($14.99/شهرياً) أو باقة الأعمال ($19.99) لتفعيل شبكة الطاولات بالصور وحجوزات الضيوف.`
                      : `Your current plan (${currentPlan.nameEn}) covers the digital menu and direct ordering. Upgrade to Pro ($14.99/mo) or Enterprise ($19.99/mo) to unlock visual tables and guest reservations.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCheckoutPlan('pro');
                      switchTab('billing');
                    }}
                    className="px-5 py-2.5 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285]"
                  >
                    {isAr ? 'ترقية إلى الباقة الاحترافية ($14.99)' : 'Upgrade to Pro ($14.99)'}
                  </button>
                </div>
              ) : (
                <>
                  <form
                    onSubmit={handleAddTable}
                className="p-5 rounded-2xl bg-[#12100E] border border-[#2D261E] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
              >
                <div>
                  <label className="block text-xs font-semibold text-[#E6DCCB] mb-1">
                    {isAr ? 'اسم / رقم الطاولة' : 'Table Name / Number'}
                  </label>
                  <input
                    type="text"
                    required
                    value={newTableNumber}
                    onChange={(e) => setNewTableNumber(e.target.value)}
                    placeholder={isAr ? 'مثال: 04 أو جلسة VIP' : 'e.g. 04'}
                    className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#E6DCCB] mb-1">
                    {isAr ? 'عدد الكراسي' : 'Chairs Count'}
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    max="30"
                    value={newTableChairs}
                    onChange={(e) => setNewTableChairs(e.target.value)}
                    className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-xs font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#E6DCCB] mb-1">
                    {isAr ? 'نوع الطاولة' : 'Table Type'}
                  </label>
                  <select
                    value={newTableType}
                    onChange={(e) => setNewTableType(e.target.value as TableType)}
                    className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                  >
                    <option value="indoor">{isAr ? 'صالة داخلية' : 'Indoor'}</option>
                    <option value="family">{isAr ? 'عائلات' : 'Family'}</option>
                    <option value="outdoor">{isAr ? 'تراس خارجي' : 'Outdoor'}</option>
                    <option value="vip">{isAr ? 'VIP خاصة' : 'VIP Lounge'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#E6DCCB] mb-1">
                    {isAr ? 'وصف / موقع الطاولة' : 'Location Note'}
                  </label>
                  <input
                    type="text"
                    value={newTableNotes}
                    onChange={(e) => setNewTableNotes(e.target.value)}
                    placeholder={isAr ? 'بجوار النافذة' : 'Near window'}
                    className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#E6DCCB] mb-1">
                    {isAr ? 'صورة الطاولة (اختياري)' : 'Table Photo (Optional)'}
                  </label>
                  <label className="cursor-pointer w-full inline-flex items-center justify-center gap-1.5 bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] rounded-xl px-3 py-2 text-xs text-[#E6DCCB]">
                    <ImageIcon className="w-3.5 h-3.5 text-[#D4AF6A]" />
                    <span>
                      {newTableImage
                        ? isAr
                          ? 'تم رفع صورة ✓'
                          : 'Uploaded ✓'
                        : isAr
                        ? 'رفع / افتراضي'
                        : 'Upload / Auto'}
                    </span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => handleImageUpload(e, setNewTableImage, 800)}
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={tableBusy || isExpired}
                  className="py-2 px-4 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285] whitespace-nowrap disabled:opacity-50"
                >
                  {tableBusy ? '...' : isAr ? 'إضافة طاولة' : 'Add Table'}
                </button>
              </form>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {tables.map((tbl) => (
                  <div key={tbl.id} className="rounded-2xl bg-[#12100E] border border-[#2D261E] overflow-hidden flex flex-col">
                    <div className="relative h-28 w-full bg-black/40 overflow-hidden">
                      <img
                        src={tbl.imageUrl || DEFAULT_TABLE_IMAGES[tbl.tableType] || tableIndoorImg}
                        alt={tbl.tableNumber}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                      <span className="absolute bottom-2 right-2.5 text-sm font-extrabold text-[#F5EFE6]">
                        {isAr ? `طاولة ${tbl.tableNumber}` : `Table ${tbl.tableNumber}`}
                      </span>
                      <button
                        type="button"
                        disabled={isExpired}
                        onClick={() => handleDeleteTable(tbl.id)}
                        aria-label="Delete table"
                        className="absolute top-2 left-2 p-1.5 rounded-lg bg-black/65 text-[#A89D8D] hover:text-red-400 disabled:opacity-40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="p-4 space-y-2.5 flex-1 flex flex-col justify-between">
                      <div className="space-y-1.5">
                        <div className="text-xs text-[#E6DCCB] flex items-center gap-2 font-mono-tabular">
                          <Users className="w-3.5 h-3.5 text-[#D4AF6A]" />
                          <span>
                            {tbl.chairs} {isAr ? 'كراسي' : 'chairs'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-sans text-[#A89D8D]">
                            {isAr ? TABLE_TYPE_LABELS[tbl.tableType].ar : TABLE_TYPE_LABELS[tbl.tableType].en}
                          </span>
                        </div>
                        {tbl.notes && <p className="text-xs text-[#A89D8D]">{tbl.notes}</p>}
                      </div>

                      <select
                        value={tbl.status}
                        disabled={isExpired}
                        onChange={(e) => handleTableStatusChange(tbl.id, e.target.value as TableStatus)}
                        className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-2.5 py-1.5 text-xs text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A] disabled:opacity-50"
                      >
                        <option value="available">{isAr ? 'متاحة للحجز' : 'Available'}</option>
                        <option value="reserved">{isAr ? 'محجوزة' : 'Reserved'}</option>
                        <option value="occupied">{isAr ? 'مشغولة الآن' : 'Occupied'}</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-3">
                <h3 className="text-lg font-bold text-[#F5EFE6]">
                  {isAr ? 'حجوزات العملاء الواردة' : 'Incoming Table Reservations'}
                </h3>
                {reservations.length === 0 ? (
                  <div className="p-8 text-center rounded-2xl bg-[#12100E] border border-[#2D261E] text-xs text-[#A89D8D]">
                    {isAr
                      ? 'لا توجد حجوزات طاولات بعد. عند حجز أي عميل سيصل إشعار فوري باسمه ورقمه وتاريخ الحجز هنا.'
                      : 'No reservations yet.'}
                  </div>
                ) : (
                  <div className="border border-[#2D261E] rounded-2xl bg-[#12100E] overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-start border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-[#2D261E] bg-[#191612] text-[#A89D8D]">
                            <th className="py-3 px-4 text-start">{isAr ? 'العميل والهاتف' : 'Guest & Phone'}</th>
                            <th className="py-3 px-4 text-start">{isAr ? 'الطاولة والنوع' : 'Table & Type'}</th>
                            <th className="py-3 px-4 text-start">{isAr ? 'التاريخ والوقت' : 'Date & Time'}</th>
                            <th className="py-3 px-4 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                            <th className="py-3 px-4 text-end">{isAr ? 'إجراء' : 'Action'}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#2D261E]">
                          {reservations.map((res) => (
                            <tr key={res.id} className="hover:bg-[#191612]/60">
                              <td className="py-3 px-4">
                                <div className="font-bold text-[#F5EFE6]">{res.customerName}</div>
                                <div className="text-[#A89D8D] font-mono-tabular" dir="ltr">
                                  {res.customerPhone}
                                </div>
                              </td>
                              <td className="py-3 px-4">
                                <div className="font-semibold text-[#D4AF6A]">
                                  {isAr ? `طاولة ${res.tableNumber}` : `Table ${res.tableNumber}`}
                                </div>
                                <div className="text-[#A89D8D]">
                                  {res.chairs} {isAr ? 'كراسي' : 'chairs'} ·{' '}
                                  {isAr ? TABLE_TYPE_LABELS[res.tableType].ar : TABLE_TYPE_LABELS[res.tableType].en}
                                </div>
                              </td>
                              <td className="py-3 px-4 font-mono-tabular text-[#E6DCCB]">
                                <div className="flex items-center gap-1.5">
                                  <Calendar className="w-3.5 h-3.5 text-[#D4AF6A]" />
                                  <span>{res.date}</span>
                                </div>
                                <div className="text-[#A89D8D] mt-0.5">{res.time}</div>
                              </td>
                              <td className="py-3 px-4">
                                <span
                                  className={`px-2 py-0.5 rounded-md font-semibold border ${
                                    res.status === 'confirmed'
                                      ? 'bg-emerald-950/70 text-emerald-300 border-emerald-500/35'
                                      : res.status === 'cancelled'
                                      ? 'bg-red-950/70 text-red-300 border-red-500/35'
                                      : 'bg-amber-950/70 text-amber-300 border-amber-500/35'
                                  }`}
                                >
                                  {res.status === 'confirmed'
                                    ? isAr
                                      ? 'مؤكد'
                                      : 'Confirmed'
                                    : res.status === 'cancelled'
                                    ? isAr
                                      ? 'ملغى'
                                      : 'Cancelled'
                                    : isAr
                                    ? 'قيد الانتظار'
                                    : 'Pending'}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-end whitespace-nowrap space-x-2 space-x-reverse">
                                {res.status !== 'confirmed' && (
                                  <button
                                    type="button"
                                    disabled={isExpired}
                                    onClick={() => handleReservationStatusChange(res.id, 'confirmed')}
                                    className="px-2.5 py-1 rounded-lg bg-[#D4AF6A] text-[#090807] font-bold hover:bg-[#E2C285] disabled:opacity-40"
                                  >
                                    {isAr ? 'قبول وتأكيد' : 'Confirm'}
                                  </button>
                                )}
                                {res.status !== 'cancelled' && (
                                  <button
                                    type="button"
                                    disabled={isExpired}
                                    onClick={() => handleReservationStatusChange(res.id, 'cancelled')}
                                    className="px-2.5 py-1 rounded-lg border border-[#2D261E] text-[#A89D8D] hover:text-red-300 hover:border-red-500/40 disabled:opacity-40"
                                  >
                                    {isAr ? 'إلغاء' : 'Cancel'}
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
                </>
              )}
            </div>
          )}

          {/* TAB 4: MENU & DISCOUNTS */}
          {tab === 'menu' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-[#A89D8D]">{isAr ? 'الرئيسية / القائمة' : 'Home / Menu'}</div>
                  <h2 className="text-2xl font-extrabold text-[#F5EFE6] mt-0.5">
                    {isAr ? 'العناصر والأقسام والخصومات' : 'Categories, Dishes & Discounts'}
                  </h2>
                  <p className="text-xs text-[#A89D8D] mt-1">
                    {isAr
                      ? 'سمِّ أقسام مطعمك وأضف بكل قسم أصنافه بالصور والأسعار والخصومات.'
                      : 'Name your categories and manage dishes, prices, and instant discounts.'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isExpired}
                  onClick={openNewItemModal}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap disabled:opacity-50 ${
                    itemsLimitReached
                      ? 'bg-amber-500/20 border border-amber-500/50 text-amber-200 hover:bg-amber-500/30'
                      : 'bg-[#D4AF6A] text-[#090807] hover:bg-[#E2C285]'
                  }`}
                >
                  <Plus className="w-4 h-4" />
                  <span>
                    {itemsLimitReached
                      ? isAr
                        ? `وصلت للحد (${items.length}/${effectivePlanLimits.maxItems}) — ترقية الباقة`
                        : `Limit (${items.length}/${effectivePlanLimits.maxItems}) — Upgrade`
                      : isAr
                      ? 'إضافة صنف جديد'
                      : 'Add Dish'}
                  </span>
                </button>
              </div>

              {/* Active Plan Quota Meter */}
              <div className="p-4 rounded-2xl bg-[#12100E] border border-[#2D261E] flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-5 text-xs">
                  <div>
                    <span className="text-[#A89D8D]">{isAr ? 'الباقة الفعالة:' : 'Active Tier:'} </span>
                    <span className="font-bold text-[#D4AF6A]">
                      {isTrial
                        ? isAr
                          ? 'التجربة المجانية (كل الصلاحيات)'
                          : 'Free Trial (Full Access)'
                        : isAr
                        ? currentPlan.nameAr
                        : currentPlan.nameEn}
                    </span>
                  </div>
                  <div className="font-mono-tabular">
                    <span className="text-[#A89D8D] font-sans">{isAr ? 'الأصناف:' : 'Dishes:'} </span>
                    <span className={`font-bold ${itemsLimitReached ? 'text-amber-300' : 'text-[#F5EFE6]'}`}>
                      {items.length} / {effectivePlanLimits.maxItems === -1 ? '∞' : effectivePlanLimits.maxItems}
                    </span>
                  </div>
                  <div className="font-mono-tabular">
                    <span className="text-[#A89D8D] font-sans">{isAr ? 'الأقسام:' : 'Categories:'} </span>
                    <span className={`font-bold ${categoriesLimitReached ? 'text-amber-300' : 'text-[#F5EFE6]'}`}>
                      {categories.length} / {effectivePlanLimits.maxCategories === -1 ? '∞' : effectivePlanLimits.maxCategories}
                    </span>
                  </div>
                </div>
                {(itemsLimitReached || categoriesLimitReached || effectivePlanId !== 'enterprise') && (
                  <button
                    type="button"
                    onClick={() => {
                      setCheckoutPlan(effectivePlanId === 'starter' ? 'pro' : 'enterprise');
                      switchTab('billing');
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-[#D4AF6A]/15 border border-[#D4AF6A]/45 text-[#D4AF6A] hover:bg-[#D4AF6A] hover:text-[#090807] text-xs font-bold transition-colors"
                  >
                    {itemsLimitReached || categoriesLimitReached
                      ? isAr
                        ? 'ترقية الباقة لإضافة المزيد'
                        : 'Upgrade Plan for More'
                      : isAr
                      ? 'مقارنة والترقية لباقة أعلى'
                      : 'Upgrade Plan'}
                  </button>
                )}
              </div>

              <form
                onSubmit={handleAddCategory}
                className="p-4 rounded-2xl bg-[#12100E] border border-[#2D261E] flex flex-wrap items-center gap-3"
              >
                <input
                  type="text"
                  required
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder={isAr ? 'اسم قسم جديد (مثلاً: المشويات، المقبلات، العصائر)' : 'New category name'}
                  className="flex-1 min-w-[200px] bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                />
                <input
                  type="text"
                  value={newCatNameEn}
                  onChange={(e) => setNewCatNameEn(e.target.value)}
                  placeholder={isAr ? 'الاسم بالإنجليزية (اختياري)' : 'English name (optional)'}
                  className="flex-1 min-w-[160px] bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                />
                <button
                  type="submit"
                  disabled={catBusy || isExpired}
                  className="px-4 py-2 rounded-xl bg-[#D4AF6A]/15 border border-[#D4AF6A]/45 text-xs font-bold text-[#D4AF6A] hover:bg-[#D4AF6A] hover:text-[#090807] whitespace-nowrap transition-colors disabled:opacity-50"
                >
                  {catBusy
                    ? '...'
                    : categoriesLimitReached
                    ? isAr
                      ? 'الحد الأقصى للأقسام — ترقية'
                      : 'Limit — Upgrade'
                    : isAr
                    ? '+ إضافة قسم'
                    : '+ Add Category'}
                </button>
              </form>

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setCatFilter('all')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 ${
                      catFilter === 'all'
                        ? 'bg-[#D4AF6A] text-[#090807] font-bold'
                        : 'bg-[#12100E] border border-[#2D261E] text-[#E6DCCB] hover:border-[#D4AF6A]/50'
                    }`}
                  >
                    {isAr ? `الكل (${items.length})` : `All (${items.length})`}
                  </button>
                  {categories.map((cat) => (
                    <div key={cat.id} className="inline-flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setCatFilter(cat.id)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap ${
                          catFilter === cat.id
                            ? 'bg-[#D4AF6A] text-[#090807] font-bold'
                            : 'bg-[#12100E] border border-[#2D261E] text-[#E6DCCB] hover:border-[#D4AF6A]/50'
                        }`}
                      >
                        {isAr ? cat.name : cat.nameEn}
                      </button>
                      <button
                        type="button"
                        disabled={isExpired}
                        onClick={() => handleDeleteCategory(cat.id)}
                        title={isAr ? 'حذف القسم' : 'Delete category'}
                        className="p-1.5 text-[#7A7064] hover:text-red-400 disabled:opacity-40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="relative md:w-64 shrink-0">
                  <Search className="w-4 h-4 text-[#7A7064] absolute top-2.5 right-3" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={isAr ? 'بحث في الأصناف...' : 'Search dishes...'}
                    className="w-full bg-[#12100E] border border-[#2D261E] rounded-xl pr-9 pl-3 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                  />
                </div>
              </div>

              {filteredItems.length === 0 ? (
                <div className="p-12 text-center border border-[#2D261E] rounded-2xl bg-[#12100E] space-y-3">
                  <p className="text-sm text-[#A89D8D]">
                    {isAr ? 'لا توجد أصناف في هذا القسم بعد.' : 'No dishes found in this section.'}
                  </p>
                  <button
                    type="button"
                    disabled={isExpired}
                    onClick={openNewItemModal}
                    className="px-4 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-bold disabled:opacity-50"
                  >
                    {isAr ? 'أضف أول صنف الآن' : 'Add First Dish'}
                  </button>
                </div>
              ) : (
                <div className="border border-[#2D261E] rounded-2xl bg-[#12100E] overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-start border-collapse">
                      <thead>
                        <tr className="border-b border-[#2D261E] bg-[#191612] text-xs text-[#A89D8D]">
                          <th className="py-3 px-4 font-semibold text-start">
                            {isAr ? 'الصنف والوصف' : 'Dish & Description'}
                          </th>
                          <th className="py-3 px-4 font-semibold text-start">
                            {isAr ? 'القسم' : 'Category'}
                          </th>
                          <th className="py-3 px-4 font-semibold text-start">
                            {isAr ? 'السعر والخصم' : 'Price & Discount'}
                          </th>
                          <th className="py-3 px-4 font-semibold text-start">
                            {isAr ? 'الحالة' : 'Status'}
                          </th>
                          <th className="py-3 px-4 font-semibold text-end">
                            {isAr ? 'إجراءات' : 'Actions'}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#2D261E] text-sm">
                        {filteredItems.map((item) => {
                          const cat = categories.find((c) => c.id === item.categoryId);
                          const hiddenByExpiry = isExpired && !activeFourItemIds.has(item.id);
                          return (
                            <tr
                              key={item.id}
                              className={`hover:bg-[#191612]/60 transition-colors ${
                                hiddenByExpiry ? 'opacity-50' : ''
                              }`}
                            >
                              <td className="py-3.5 px-4">
                                <div className="flex items-center gap-3">
                                  <div className="relative shrink-0">
                                    <img
                                      src={
                                        (item.imageUrls && item.imageUrls[0]) ||
                                        item.imageUrl ||
                                        PRESET_DISH_IMAGES[0].url
                                      }
                                      alt={item.name}
                                      referrerPolicy="no-referrer"
                                      className="w-12 h-12 rounded-xl object-cover border border-[#2D261E]"
                                    />
                                    {(item.imageUrls?.length || 0) > 1 && (
                                      <span className="absolute -bottom-1 -end-1 px-1.5 py-0.5 rounded-md bg-[#090807] border border-[#D4AF6A]/60 text-[9px] font-bold font-mono-tabular text-[#D4AF6A]">
                                        {item.imageUrls!.length}
                                      </span>
                                    )}
                                  </div>
                                  <div className="min-w-0 max-w-xs">
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-bold text-[#F5EFE6] truncate">
                                        {isAr ? item.name : item.nameEn}
                                      </span>
                                      {item.isNew && (
                                        <span className="shrink-0 inline-flex items-center justify-center px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[9px] font-black tracking-wider border border-red-300/60">
                                          NEW
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-xs text-[#A89D8D] truncate">
                                      {item.description || '—'}
                                    </div>
                                    {(item.calories || item.cookingMethod) && (
                                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#D4AF6A]">
                                        {typeof item.calories === 'number' && item.calories > 0 && (
                                          <span className="inline-flex items-center gap-0.5 font-mono-tabular">
                                            <Flame className="w-3 h-3 text-amber-400" />
                                            <span>
                                              {item.calories} {isAr ? 'سعرة حرارية' : 'kcal'}
                                            </span>
                                          </span>
                                        )}
                                        {item.cookingMethod && (
                                          <span className="text-[#E6DCCB]">· {item.cookingMethod}</span>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="py-3.5 px-4 text-xs text-[#E6DCCB] whitespace-nowrap">
                                {cat ? (isAr ? cat.name : cat.nameEn) : '—'}
                              </td>
                              <td className="py-3.5 px-4 font-mono-tabular whitespace-nowrap">
                                <div className="text-sm font-bold text-[#D4AF6A]">
                                  {restaurant.currency}
                                  {item.discountedPrice.toFixed(2)}
                                </div>
                                {item.discountPercent > 0 && (
                                  <div className="text-xs text-[#7A7064]">
                                    <span className="line-through">
                                      {restaurant.currency}
                                      {item.price.toFixed(2)}
                                    </span>
                                    <span className="text-emerald-400 font-semibold ms-1.5">
                                      -{item.discountPercent}%
                                    </span>
                                  </div>
                                )}
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                {hiddenByExpiry ? (
                                  <span className="text-xs font-semibold text-red-400">
                                    {isAr ? 'مخفي (انتهت التجربة)' : 'Hidden (Trial Ended)'}
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    role="switch"
                                    aria-checked={item.available}
                                    disabled={isExpired}
                                    onClick={() => handleToggleAvailable(item)}
                                    className="inline-flex items-center gap-2 disabled:opacity-50 group"
                                  >
                                    <span
                                      className={`w-10 h-5.5 rounded-full p-0.5 transition-colors flex items-center ${
                                        item.available ? 'bg-[#D4AF6A] justify-end' : 'bg-[#2D261E] justify-start'
                                      }`}
                                    >
                                      <span
                                        className={`w-4.5 h-4.5 rounded-full shadow-xs block ${
                                          item.available ? 'bg-[#090807]' : 'bg-[#A89D8D]'
                                        }`}
                                      />
                                    </span>
                                    <span
                                      className={`text-xs font-bold ${
                                        item.available ? 'text-[#D4AF6A]' : 'text-[#A89D8D]'
                                      }`}
                                    >
                                      {item.available
                                        ? isAr
                                          ? 'ظاهر بالمنيو'
                                          : 'On Menu'
                                        : isAr
                                        ? 'متوقف'
                                        : 'Paused'}
                                    </span>
                                  </button>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-end whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={isExpired}
                                    onClick={() => openEditItemModal(item)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#D4AF6A] bg-[#D4AF6A]/15 border border-[#D4AF6A]/35 hover:bg-[#D4AF6A] hover:text-[#090807] transition-colors disabled:opacity-40"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                    <span>{isAr ? 'تعديل السعر' : 'Edit'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isExpired}
                                    onClick={() => handleDeleteItem(item.id)}
                                    aria-label="Delete"
                                    className="p-1.5 rounded-lg text-[#A89D8D] hover:text-red-300 hover:bg-red-950/60 disabled:opacity-40"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: QR STUDIO */}
          {tab === 'qr' && (
            <QrStudioPanel
              restaurant={restaurant}
              lang={lang}
              onOpenPublicMenu={onOpenPublicMenu}
            />
          )}

          {/* TAB 6: SETTINGS CENTER */}
          {tab === 'settings' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-[#A89D8D]">
                    {isAr ? 'الرئيسية / الإعدادات' : 'Home / Settings'}
                    {settingsSection !== 'hub' && ' / ...'}
                  </div>
                  <h2 className="text-2xl font-extrabold text-[#F5EFE6] mt-0.5">
                    {isAr ? 'مركز الإعدادات' : 'Settings Center'}
                  </h2>
                </div>
                {settingsSection !== 'hub' && (
                  <button
                    type="button"
                    onClick={() => setSettingsSection('hub')}
                    className="px-4 py-2 rounded-xl border border-[#2D261E] bg-[#12100E] text-xs font-bold text-[#D4AF6A] hover:border-[#D4AF6A]"
                  >
                    {isAr ? 'العودة إلى مركز الإعدادات' : 'Back to Settings Hub'}
                  </button>
                )}
              </div>

              {settingsSection === 'hub' && (
                <>
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#7A7064] absolute top-3 right-3.5" />
                    <input
                      type="search"
                      value={settingsSearch}
                      onChange={(e) => setSettingsSearch(e.target.value)}
                      placeholder={isAr ? 'ابحث عن أي إعداد...' : 'Search any setting...'}
                      className="w-full bg-[#12100E] border border-[#2D261E] rounded-2xl pr-10 pl-4 py-2.5 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredSettingsCards.map((card) => {
                      const Icon = card.icon;
                      return (
                        <button
                          key={card.id}
                          type="button"
                          onClick={() => {
                            if (card.id === 'integrations') {
                              setSettingsSection('appearance');
                            } else {
                              setSettingsSection(card.id);
                            }
                          }}
                          className="text-start p-5 rounded-2xl bg-[#12100E] border border-[#2D261E] hover:border-[#D4AF6A]/65 transition-colors flex items-start justify-between gap-4 relative"
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-2">
                              <span className="text-base font-bold text-[#F5EFE6]">
                                {isAr ? card.titleAr : card.titleEn}
                              </span>
                              {card.badgeAr && (
                                <span className="px-2 py-0.5 rounded-md bg-[#D4AF6A]/15 border border-[#D4AF6A]/35 text-[#D4AF6A] text-[10px] font-bold">
                                  {isAr ? card.badgeAr : card.badgeEn}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#A89D8D] leading-relaxed">
                              {isAr ? card.descAr : card.descEn}
                            </p>
                          </div>
                          <div className="w-10 h-10 rounded-xl bg-[#191612] border border-[#2D261E] text-[#D4AF6A] flex items-center justify-center shrink-0">
                            <Icon className="w-5 h-5" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {/* Settings Sub-form: BASICS & SOCIALS */}
              {settingsSection === 'basics' && (
                <form
                  onSubmit={handleSaveSettings}
                  className="bg-[#12100E] border border-[#2D261E] rounded-2xl p-6 space-y-6"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-2xl bg-[#191612] border border-[#2D261E] flex flex-wrap items-center gap-4">
                      <img
                        src={brandLogo || '/assets/aistudio/1795612252867_04bc7e00.jpg'}
                        alt="Logo"
                        referrerPolicy="no-referrer"
                        className="w-20 h-20 rounded-2xl object-cover border border-[#2D261E] shrink-0"
                      />
                      <div className="space-y-2">
                        <div className="text-sm font-bold text-[#F5EFE6]">
                          {isAr ? 'شعار المطعم (Logo)' : 'Restaurant Logo'}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="cursor-pointer px-4 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285]">
                            <span>{isAr ? 'رفع شعار من الجهاز' : 'Upload Logo'}</span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              className="hidden"
                              onChange={(e) => handleImageUpload(e, setBrandLogo, 640)}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => setBrandLogo('/assets/aistudio/1795612252867_04bc7e00.jpg')}
                            className="px-3 py-2 rounded-xl border border-[#2D261E] bg-[#12100E] text-xs text-[#A89D8D] hover:text-[#F5EFE6]"
                          >
                            {isAr ? 'افتراضي' : 'Reset'}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#191612] border border-[#2D261E] flex flex-wrap items-center gap-4">
                      <div className="w-28 h-20 rounded-2xl overflow-hidden border border-[#2D261E] bg-[#090807] shrink-0">
                        {brandCoverImage ? (
                          <img
                            src={brandCoverImage}
                            alt="Cover"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-[#191612] to-[#D4AF6A]/60 flex items-center justify-center text-[10px] text-[#F5EFE6] font-bold">
                            {isAr ? 'غلاف افتراضي' : 'Default'}
                          </div>
                        )}
                      </div>
                      <div className="space-y-2">
                        <div className="text-sm font-bold text-[#F5EFE6]">
                          {isAr ? 'صورة الغلاف خلف الشعار' : 'Cover Banner Behind Logo'}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="cursor-pointer px-4 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285]">
                            <span>{isAr ? 'رفع صورة غلاف' : 'Upload Cover'}</span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              className="hidden"
                              onChange={(e) => handleImageUpload(e, setBrandCoverImage, 1280)}
                            />
                          </label>
                          {brandCoverImage && (
                            <button
                              type="button"
                              onClick={() => setBrandCoverImage('')}
                              className="px-3 py-2 rounded-xl border border-[#2D261E] bg-[#12100E] text-xs text-[#A89D8D] hover:text-red-400"
                            >
                              {isAr ? 'إزالة الغلاف' : 'Remove'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#E6DCCB] mb-1.5">
                        {isAr ? 'اسم المطعم (بالعربية)' : 'Restaurant Name (AR)'}
                      </label>
                      <input
                        type="text"
                        required
                        value={brandName}
                        onChange={(e) => setBrandName(e.target.value)}
                        className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#E6DCCB] mb-1.5">
                        {isAr ? 'اسم المطعم (بالإنجليزية)' : 'Restaurant Name (EN)'}
                      </label>
                      <input
                        type="text"
                        value={brandNameEn}
                        onChange={(e) => setBrandNameEn(e.target.value)}
                        className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-[#E6DCCB] mb-1.5">
                        {isAr ? 'الوصف المختصر / الشعار اللفظي' : 'Tagline'}
                      </label>
                      <input
                        type="text"
                        value={brandTagline}
                        onChange={(e) => setBrandTagline(e.target.value)}
                        className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#E6DCCB] mb-1.5">
                        {isAr ? 'رقم الاتصال الهاتفي للمطعم' : 'Restaurant Contact Phone'}
                      </label>
                      <input
                        type="tel"
                        dir="ltr"
                        value={brandPhone}
                        onChange={(e) => setBrandPhone(e.target.value)}
                        placeholder="+966500000000"
                        className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2.5 text-sm font-mono-tabular text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#E6DCCB] mb-1.5">
                        {isAr ? 'رقم واتساب المطعم (لتواصل العملاء)' : 'WhatsApp Number (Optional Customer Chat)'}
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={brandWhatsapp}
                        onChange={(e) => setBrandWhatsapp(e.target.value)}
                        placeholder="+966500000000"
                        className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2.5 text-sm font-mono-tabular text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#E6DCCB] mb-1.5">
                        {isAr ? 'البريد الإلكتروني الرسمي للمطعم' : 'Restaurant Official Email'}
                      </label>
                      <input
                        type="email"
                        dir="ltr"
                        value={brandEmail}
                        onChange={(e) => setBrandEmail(e.target.value)}
                        placeholder="orders@yourrestaurant.com"
                        className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2.5 text-sm font-mono-tabular text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#E6DCCB] mb-1.5">
                        {isAr ? 'عملة المنيو (50 عملة عربية وعالمية)' : 'Menu Currency (50 Currencies)'}
                      </label>
                      <select
                        value={brandCurrency}
                        onChange={(e) => setBrandCurrency(e.target.value)}
                        className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                      >
                        {SUPPORTED_CURRENCIES.map((c) => (
                          <option key={c.code} value={c.symbol}>
                            {c.symbol} — {isAr ? c.nameAr : c.nameEn} ({c.code})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Social Media Channels */}
                  <div className="pt-4 border-t border-[#2D261E] space-y-4">
                    <div>
                      <h3 className="text-sm font-bold text-[#F5EFE6]">
                        {isAr ? 'روابط حسابات التواصل الاجتماعي للمطعم' : 'Restaurant Social Media Links'}
                      </h3>
                      <p className="text-xs text-[#A89D8D] mt-0.5">
                        {isAr
                          ? 'أدخل الرابط الكامل أو اسم المستخدم (@username) ليظهر مباشرة لزبائنك أسفل المنيو.'
                          : 'Enter full URL or @handle to display clickable links at the bottom of your public menu.'}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-[#E6DCCB] mb-1.5 flex items-center gap-1.5">
                          <Send className="w-3.5 h-3.5 text-sky-400" />
                          <span>{isAr ? 'رابط تليجرام (Telegram)' : 'Telegram Link'}</span>
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={socTelegram}
                          onChange={(e) => setSocTelegram(e.target.value)}
                          placeholder="https://t.me/yourrestaurant"
                          className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#E6DCCB] mb-1.5 flex items-center gap-1.5">
                          <span className="font-bold text-blue-400">f</span>
                          <span>{isAr ? 'رابط فيسبوك (Facebook)' : 'Facebook Link'}</span>
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={socFacebook}
                          onChange={(e) => setSocFacebook(e.target.value)}
                          placeholder="https://facebook.com/yourrestaurant"
                          className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#E6DCCB] mb-1.5 flex items-center gap-1.5">
                          <Instagram className="w-3.5 h-3.5 text-pink-400" />
                          <span>{isAr ? 'رابط إنستغرام (Instagram)' : 'Instagram Link'}</span>
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={socInstagram}
                          onChange={(e) => setSocInstagram(e.target.value)}
                          placeholder="https://instagram.com/yourrestaurant"
                          className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#E6DCCB] mb-1.5 flex items-center gap-1.5">
                          <span className="font-bold text-[#F5EFE6]">𝕏</span>
                          <span>{isAr ? 'رابط منصة X (تويتر سابقاً)' : 'X (Twitter) Link'}</span>
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={socX}
                          onChange={(e) => setSocX(e.target.value)}
                          placeholder="https://x.com/yourrestaurant"
                          className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#E6DCCB] mb-1.5 flex items-center gap-1.5">
                          <span>👻</span>
                          <span>{isAr ? 'رابط سناب شات (Snapchat)' : 'Snapchat Link'}</span>
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={socSnapchat}
                          onChange={(e) => setSocSnapchat(e.target.value)}
                          placeholder="https://snapchat.com/add/yourrestaurant"
                          className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#E6DCCB] mb-1.5 flex items-center gap-1.5">
                          <span className="font-bold text-[#D4AF6A]">♪</span>
                          <span>{isAr ? 'رابط تيك توك (TikTok)' : 'TikTok Link'}</span>
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={socTiktok}
                          onChange={(e) => setSocTiktok(e.target.value)}
                          placeholder="https://tiktok.com/@yourrestaurant"
                          className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={brandBusy || isExpired}
                    className="px-6 py-2.5 rounded-xl bg-[#D4AF6A] text-[#090807] text-sm font-bold hover:bg-[#E2C285] disabled:opacity-50"
                  >
                    {brandBusy ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'حفظ البيانات والروابط' : 'Save Details'}
                  </button>
                </form>
              )}

              {/* Settings Sub-form: APPEARANCE, COVER BANNER & 4 FULL COLOR WHEEL PICKERS */}
              {settingsSection === 'appearance' && (
                <form
                  onSubmit={handleSaveSettings}
                  className="bg-[#12100E] border border-[#2D261E] rounded-2xl p-6 space-y-6"
                >
                  <div>
                    <h3 className="text-lg font-bold text-[#F5EFE6]">
                      {isAr ? 'تخصيص الغلاف والألوان الكاملة للمنيو' : 'Cover Image & Custom 4-Layer Menu Colors'}
                    </h3>
                    <p className="text-xs text-[#A89D8D] mt-1">
                      {isAr
                        ? 'اختر بحرية تامة أي لون لخلفية المنيو، الكلمات والعناوين، الأسعار، والوصف مع رفع صورة غلاف خلف شعار المطعم.'
                        : 'Choose any custom color for background, headings, prices, and descriptions, plus upload a cover banner behind your logo.'}
                    </p>
                  </div>

                  {/* Live Mini Preview Card showing Cover + Logo + All 4 Colors */}
                  <div
                    className="rounded-2xl overflow-hidden border border-[#2D261E] p-4 space-y-4 transition-colors"
                    style={{ backgroundColor: brandBgColor || '#090807' }}
                  >
                    <div className="relative h-24 rounded-xl overflow-hidden">
                      {brandCoverImage ? (
                        <img
                          src={brandCoverImage}
                          alt="Cover preview"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-r from-[#12100E] via-[#2D261E] to-[#D4AF6A]" />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/65 to-transparent" />
                    </div>
                    <div className="flex items-end gap-3 px-2 -mt-9 relative z-10">
                      <img
                        src={brandLogo || '/assets/aistudio/1795612252867_04bc7e00.jpg'}
                        alt="Logo preview"
                        referrerPolicy="no-referrer"
                        style={{ borderColor: brandBgColor || '#090807' }}
                        className="w-16 h-16 rounded-2xl object-cover border-4 shadow-md bg-[#191612] shrink-0"
                      />
                      <div className="pb-1">
                        <div
                          className="text-base font-extrabold"
                          style={{ color: brandTextColor || '#F5EFE6' }}
                        >
                          {brandName || restaurant.name}
                        </div>
                        <div
                          className="text-xs"
                          style={{ color: brandDescColor || '#A89D8D' }}
                        >
                          {brandTagline || restaurant.tagline}
                        </div>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl border border-white/15 bg-black/25 flex items-center justify-between gap-4">
                      <div>
                        <div
                          className="text-sm font-bold"
                          style={{ color: brandTextColor || '#F5EFE6' }}
                        >
                          {isAr ? 'ستيك واغيو ريب آي الفاخر' : 'Signature Wagyu Ribeye'}
                        </div>
                        <div
                          className="text-xs mt-0.5"
                          style={{ color: brandDescColor || '#A89D8D' }}
                        >
                          {isAr ? 'وصف تجريبي للطبق والمكونات' : 'Sample dish description preview'}
                        </div>
                      </div>
                      <div
                        className="text-base font-extrabold font-mono-tabular shrink-0"
                        style={{ color: brandPriceColor || '#D4AF6A' }}
                      >
                        {brandCurrency}45.00
                      </div>
                    </div>
                  </div>

                  {/* Cover Photo Upload Behind Logo */}
                  <div className="p-4 rounded-2xl bg-[#191612] border border-[#2D261E] flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-bold text-[#F5EFE6]">
                        {isAr ? 'صورة الغلاف خلف الشعار (Banner Cover)' : 'Cover Image Behind Restaurant Logo'}
                      </div>
                      <div className="text-[11px] text-[#A89D8D] mt-0.5">
                        {isAr ? 'تظهر في أعلى منيو مطعمك مباشرة خلف الشعار.' : 'Displayed behind your restaurant logo at the top of your menu.'}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="cursor-pointer px-4 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285]">
                        <span>{isAr ? 'اختيار / رفع صورة غلاف' : 'Upload Cover'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => handleImageUpload(e, setBrandCoverImage, 1280)}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setBrandCoverImage('/src/assets/images/hero_fine_dining_1795615468416.jpg')}
                        className="px-3 py-2 rounded-xl border border-[#2D261E] bg-[#12100E] text-xs text-[#E6DCCB] hover:border-[#D4AF6A]"
                      >
                        {isAr ? 'غلاف مطعم فاخر' : 'Luxury Preset'}
                      </button>
                      {brandCoverImage && (
                        <button
                          type="button"
                          onClick={() => setBrandCoverImage('')}
                          className="px-3 py-2 rounded-xl border border-[#2D261E] bg-[#12100E] text-xs text-red-400 hover:border-red-500/50"
                        >
                          {isAr ? 'إزالة' : 'Remove'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Quick Background Presets */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {BG_COLOR_PRESETS.map((preset) => (
                      <button
                        key={preset.hex}
                        type="button"
                        onClick={() => setBrandBgColor(preset.hex)}
                        className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2.5 transition-colors ${
                          brandBgColor.toUpperCase() === preset.hex.toUpperCase()
                            ? 'bg-[#D4AF6A]/15 border-[#D4AF6A] text-[#D4AF6A]'
                            : 'bg-[#191612] border-[#2D261E] text-[#E6DCCB] hover:border-[#D4AF6A]/45'
                        }`}
                      >
                        <span
                          className="w-5 h-5 rounded-md border border-white/20 shrink-0"
                          style={{ backgroundColor: preset.hex }}
                        />
                        <span className="truncate">{isAr ? preset.ar : preset.en}</span>
                      </button>
                    ))}
                  </div>

                  {/* 4 Full Custom Color Wheel Pickers */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {[
                      {
                        labelAr: '1. لون خلفية المنيو',
                        labelEn: '1. Menu Background Color',
                        value: brandBgColor,
                        fallback: '#090807',
                        setter: setBrandBgColor,
                        allowReset: false,
                      },
                      {
                        labelAr: '2. لون الكلمات والعناوين',
                        labelEn: '2. Headings & Dish Titles Color',
                        value: brandTextColor,
                        fallback: '#F5EFE6',
                        setter: setBrandTextColor,
                        allowReset: true,
                      },
                      {
                        labelAr: '3. لون الأسعار',
                        labelEn: '3. Prices Color',
                        value: brandPriceColor,
                        fallback: '#D4AF6A',
                        setter: setBrandPriceColor,
                        allowReset: true,
                      },
                      {
                        labelAr: '4. لون الوصف والنصوص الفرعية',
                        labelEn: '4. Descriptions & Subtitles Color',
                        value: brandDescColor,
                        fallback: '#A89D8D',
                        setter: setBrandDescColor,
                        allowReset: true,
                      },
                    ].map((picker) => (
                      <div
                        key={picker.labelEn}
                        className="p-4 rounded-2xl bg-[#191612] border border-[#2D261E] flex items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="text-xs font-bold text-[#F5EFE6]">
                            {isAr ? picker.labelAr : picker.labelEn}
                          </div>
                          <div className="text-[11px] font-mono-tabular text-[#A89D8D]">
                            {picker.value || (isAr ? 'تلقائي حسب الخلفية' : 'Auto contrast')}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={/^#[0-9A-Fa-f]{6}$/.test(picker.value) ? picker.value : picker.fallback}
                            onChange={(e) => picker.setter(e.target.value)}
                            className="w-11 h-9 rounded-lg cursor-pointer bg-[#12100E] border border-[#2D261E]"
                          />
                          <input
                            type="text"
                            dir="ltr"
                            value={picker.value}
                            placeholder={picker.fallback}
                            onChange={(e) => {
                              if (e.target.value === '' || /^#[0-9A-Fa-f]{0,6}$/.test(e.target.value)) {
                                picker.setter(e.target.value);
                              }
                            }}
                            className="w-24 bg-[#12100E] border border-[#2D261E] rounded-xl px-2.5 py-1.5 text-xs font-mono-tabular text-[#F5EFE6] placeholder-[#7A7064]"
                          />
                          {picker.allowReset && picker.value && (
                            <button
                              type="button"
                              onClick={() => picker.setter('')}
                              title={isAr ? 'استعادة التلقائي' : 'Reset Auto'}
                              className="p-1.5 rounded-lg border border-[#2D261E] bg-[#12100E] text-[#A89D8D] hover:text-[#D4AF6A]"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-[#E6DCCB] mb-2">
                      {isAr ? 'لون الأزرار والشارات في المنيو' : 'Accent Color Theme'}
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {(
                        [
                          { id: 'gold', labelAr: 'الذهبي الملكي', labelEn: 'Royal Gold', dot: 'bg-[#D4AF6A]' },
                          { id: 'emerald', labelAr: 'الأخضر الزمردي', labelEn: 'Emerald Green', dot: 'bg-[#0F5132]' },
                          { id: 'ruby', labelAr: 'الأحمر الياقوتي', labelEn: 'Ruby Red', dot: 'bg-rose-500' },
                          { id: 'ivory', labelAr: 'العاجي الفاخر', labelEn: 'Warm Ivory', dot: 'bg-[#F5EFE6]' },
                        ] as const
                      ).map((themeOpt) => (
                        <button
                          key={themeOpt.id}
                          type="button"
                          onClick={() => setBrandTheme(themeOpt.id)}
                          className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-colors ${
                            brandTheme === themeOpt.id
                              ? 'bg-[#D4AF6A]/15 border-[#D4AF6A] text-[#D4AF6A]'
                              : 'bg-[#191612] border-[#2D261E] text-[#E6DCCB]'
                          }`}
                        >
                          <span className={`w-3.5 h-3.5 rounded-sm border border-white/20 ${themeOpt.dot} shrink-0`} />
                          <span>{isAr ? themeOpt.labelAr : themeOpt.labelEn}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={brandBusy || isExpired}
                    className="px-6 py-2.5 rounded-xl bg-[#D4AF6A] text-[#090807] text-sm font-bold hover:bg-[#E2C285] disabled:opacity-50"
                  >
                    {brandBusy
                      ? isAr
                        ? 'جاري الحفظ...'
                        : 'Saving...'
                      : isAr
                      ? 'حفظ الغلاف والألوان والمظهر'
                      : 'Save Cover & Colors'}
                  </button>
                </form>
              )}

              {/* Settings Sub-form: WORKING HOURS */}
              {settingsSection === 'hours' && (
                <form
                  onSubmit={handleSaveSettings}
                  className="bg-[#12100E] border border-[#2D261E] rounded-2xl p-6 space-y-5 max-w-2xl"
                >
                  <div>
                    <label className="block text-sm font-bold text-[#F5EFE6] mb-1.5">
                      {isAr ? 'أوقات عمل المطعم' : 'Restaurant Working Hours'}
                    </label>
                    <input
                      type="text"
                      value={brandWorkingHours}
                      onChange={(e) => setBrandWorkingHours(e.target.value)}
                      placeholder={isAr ? 'يومياً من 11:00 صباحاً حتى 1:00 بعد منتصف الليل' : 'Daily 11:00 AM – 1:00 AM'}
                      className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2.5 text-sm text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={brandBusy || isExpired}
                    className="px-6 py-2.5 rounded-xl bg-[#D4AF6A] text-[#090807] text-sm font-bold hover:bg-[#E2C285] disabled:opacity-50"
                  >
                    {brandBusy ? '...' : isAr ? 'حفظ أوقات العمل' : 'Save Hours'}
                  </button>
                </form>
              )}

              {/* Settings Sub-form: ABOUT US & INTERACTIVE GPS LOCATION */}
              {settingsSection === 'about' && (
                <form
                  onSubmit={handleSaveSettings}
                  className="bg-[#12100E] border border-[#2D261E] rounded-2xl p-6 space-y-5 max-w-3xl"
                >
                  <div>
                    <label className="block text-sm font-bold text-[#F5EFE6] mb-1.5">
                      {isAr ? 'نبذة عن المطعم (تظهر أسفل المنيو)' : 'About Your Restaurant'}
                    </label>
                    <textarea
                      rows={4}
                      value={brandAbout}
                      onChange={(e) => setBrandAbout(e.target.value)}
                      placeholder={
                        isAr
                          ? 'اكتب نبذة مختصرة عن مطعمك، جودة المكونات، وتاريخه...'
                          : 'Tell visitors about your kitchen, specialties, and hospitality...'
                      }
                      className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2.5 text-sm text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-[#F5EFE6] mb-1.5">
                      {isAr ? 'موقع / عنوان المطعم النصي (يظهر أسفل المنيو)' : 'Restaurant Location / Address'}
                    </label>
                    <input
                      type="text"
                      value={brandAddress}
                      onChange={(e) => setBrandAddress(e.target.value)}
                      placeholder={isAr ? 'مثال: الرياض — حي العليا، طريق الملك فهد' : 'District, Street, City'}
                      className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2.5 text-sm text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                    />
                  </div>

                  <div className="space-y-2 pt-2 border-t border-[#2D261E]">
                    <div className="text-sm font-bold text-[#F5EFE6]">
                      {isAr
                        ? 'تحديد موقع المطعم على الخريطة (GPS) ليشاهده الزبون'
                        : 'Pin Exact Restaurant Location on Map'}
                    </div>
                    <DeliveryMapPicker
                      lang={lang}
                      apiKey={config.googleMapsApiKey}
                      lat={brandLat}
                      lng={brandLng}
                      onGpsError={(msg) => setStatusError(msg)}
                      onSelectLocation={({ lat, lng, address }) => {
                        setBrandLat(lat);
                        setBrandLng(lng);
                        setBrandGoogleMapsUrl(`https://www.google.com/maps?q=${lat},${lng}`);
                        if (address && !brandAddress.trim()) {
                          setBrandAddress(address);
                        }
                      }}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#E6DCCB] mb-1.5">
                      {isAr ? 'رابط خرائط Google للمطعم (يُملأ تلقائياً من الخريطة أو يدوياً)' : 'Google Maps URL'}
                    </label>
                    <input
                      type="url"
                      dir="ltr"
                      value={brandGoogleMapsUrl}
                      onChange={(e) => setBrandGoogleMapsUrl(e.target.value)}
                      placeholder="https://maps.google.com/?q=24.7136,46.6753"
                      className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-xs font-mono-tabular text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={brandBusy || isExpired}
                    className="px-6 py-2.5 rounded-xl bg-[#D4AF6A] text-[#090807] text-sm font-bold hover:bg-[#E2C285] disabled:opacity-50"
                  >
                    {brandBusy ? '...' : isAr ? 'حفظ النبذة والموقع' : 'Save About & Location'}
                  </button>
                </form>
              )}

              {/* Settings Sub-form: ORDER SETTINGS */}
              {settingsSection === 'order_settings' && (
                <form
                  onSubmit={handleSaveSettings}
                  className="bg-[#12100E] border border-[#2D261E] rounded-2xl p-6 space-y-6 max-w-2xl"
                >
                  <div className="space-y-3">
                    <div className="text-sm font-bold text-[#F5EFE6]">
                      {isAr ? 'نظام قبول الطلبات الواردة من المنيو' : 'Incoming Order Acceptance Policy'}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <button
                        type="button"
                        onClick={() => setOrderAcceptanceMode('manual')}
                        className={`p-3.5 rounded-xl border text-start space-y-1 transition-colors ${
                          orderAcceptanceMode === 'manual'
                            ? 'bg-[#D4AF6A]/15 border-[#D4AF6A] text-[#F5EFE6]'
                            : 'bg-[#191612] border-[#2D261E] text-[#A89D8D]'
                        }`}
                      >
                        <div className="font-bold text-[#D4AF6A]">
                          {isAr ? 'قبول يدوي من المطعم' : 'Manual Approval (Default)'}
                        </div>
                        <div className="text-[11px] leading-relaxed">
                          {isAr
                            ? 'لا يُقبل طلب العميل إلا عندما تضغط «قبول الطلب» أو «قيد التحضير».'
                            : 'Orders remain pending until you explicitly Accept or Cancel.'}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setOrderAcceptanceMode('auto')}
                        className={`p-3.5 rounded-xl border text-start space-y-1 transition-colors ${
                          orderAcceptanceMode === 'auto'
                            ? 'bg-[#D4AF6A]/15 border-[#D4AF6A] text-[#F5EFE6]'
                            : 'bg-[#191612] border-[#2D261E] text-[#A89D8D]'
                        }`}
                      >
                        <div className="font-bold text-[#D4AF6A]">
                          {isAr ? 'قبول تلقائي (آلي) للطلبات' : 'Automatic Acceptance'}
                        </div>
                        <div className="text-[11px] leading-relaxed">
                          {isAr
                            ? 'تُقبل الطلبات تلقائياً فور إرسالها من الزبون (توصيل، استلام، أو طاولة).'
                            : 'Orders are accepted immediately upon customer submission.'}
                        </div>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="text-sm font-bold text-[#F5EFE6]">
                      {isAr ? 'طرق استلام الطلبات المفعّلة في المنيو' : 'Active Fulfillment Modes'}
                    </div>
                    <div className="space-y-3 text-xs text-[#E6DCCB]">
                      <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#191612] border border-[#2D261E] cursor-pointer">
                        <span>{isAr ? 'توصيل للموقع (يطلب الموقع + GPS واسم البناء)' : 'Delivery (GPS / Address & Building)'}</span>
                        <input
                          type="checkbox"
                          checked={allowDelivery}
                          onChange={(e) => setAllowDelivery(e.target.checked)}
                          className="accent-[#D4AF6A] w-4 h-4"
                        />
                      </label>
                      <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#191612] border border-[#2D261E] cursor-pointer">
                        <span>{isAr ? 'استلام من المطعم' : 'Restaurant Pickup'}</span>
                        <input
                          type="checkbox"
                          checked={allowPickup}
                          onChange={(e) => setAllowPickup(e.target.checked)}
                          className="accent-[#D4AF6A] w-4 h-4"
                        />
                      </label>
                      <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#191612] border border-[#2D261E] cursor-pointer">
                        <span>{isAr ? 'الطلب من الطاولة (Dine-in)' : 'Dine-In Table Ordering'}</span>
                        <input
                          type="checkbox"
                          checked={allowDineIn}
                          onChange={(e) => setAllowDineIn(e.target.checked)}
                          className="accent-[#D4AF6A] w-4 h-4"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[#2D261E] space-y-3">
                    <div>
                      <div className="text-sm font-bold text-[#F5EFE6]">
                        {isAr ? 'مندوب التوصيل الافتراضي (الدلفري)' : 'Default Delivery Courier'}
                      </div>
                      <p className="text-xs text-[#A89D8D] mt-0.5">
                        {isAr
                          ? 'يُعرض اسمه ورقمه تلقائياً للزبون في شاشة التوصيل المباشر (مع إمكانية تغييره لكل طلب).'
                          : 'Shown automatically to customers on the live delivery screen.'}
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={brandDriverName}
                        onChange={(e) => setBrandDriverName(e.target.value)}
                        placeholder={isAr ? 'اسم مندوب الدلفري الافتراضي' : 'Default driver name'}
                        className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                      />
                      <input
                        type="tel"
                        dir="ltr"
                        value={brandDriverPhone}
                        onChange={(e) => setBrandDriverPhone(e.target.value)}
                        placeholder="+966500000000"
                        className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-xs font-mono-tabular text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={brandBusy || isExpired}
                    className="px-6 py-2.5 rounded-xl bg-[#D4AF6A] text-[#090807] text-sm font-bold hover:bg-[#E2C285] disabled:opacity-50"
                  >
                    {brandBusy ? '...' : isAr ? 'حفظ إعدادات الطلبات' : 'Save Order Settings'}
                  </button>
                </form>
              )}

              {/* Settings Sub-view: PRINTERS & RECEIPTS */}
              {settingsSection === 'printers' && !canUseThermalPrinter && (
                <div className="bg-[#12100E] border border-[#D4AF6A]/40 rounded-2xl p-6 space-y-4 max-w-2xl">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-md bg-[#D4AF6A]/15 text-[#D4AF6A] border border-[#D4AF6A]/30">
                    <Lock className="w-3.5 h-3.5" />
                    <span>{isAr ? 'ميزة الباقة الاحترافية ($14.99)' : 'Pro Plan Feature ($14.99)'}</span>
                  </div>
                  <h3 className="text-lg font-extrabold text-[#F5EFE6]">
                    {isAr
                      ? 'تسجيل الطابعة الحرارية والطباعة التلقائية'
                      : 'Physical Thermal POS Printer Registration'}
                  </h3>
                  <p className="text-xs text-[#A89D8D] leading-relaxed">
                    {isAr
                      ? 'باقتك الحالية (البداية — $9.99) تدعم استقبال الطلبات وعرضها في اللوحة فقط. لتسجيل طابعة الكاشير الفعلية (80mm / 58mm عبر Wi-Fi أو USB أو بلوتوث) وتفعيل الطباعة التلقائية للطلبات، قم بالترقية إلى الباقة الاحترافية ($14.99) أو باقة الأعمال ($19.99).'
                      : 'Your Starter plan ($9.99) includes dashboard order management without physical POS printer registration. Upgrade to Pro ($14.99) or Enterprise ($19.99) to register 80mm/58mm thermal printers and auto-print new orders.'}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      requestUpgrade(
                        'pro',
                        'ربط الطابعات الحرارية للباقة الاحترافية',
                        'Thermal Printer Support Locked',
                        'تسجيل طابعة الكاشير الفعلية والطباعة التلقائية عبر Wi-Fi / USB / Bluetooth متاح بدءاً من الباقة الاحترافية ($14.99).',
                        'Registering 80mm/58mm thermal POS printers and auto-printing are available starting on the Pro plan ($14.99).'
                      )
                    }
                    className="px-5 py-2.5 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285]"
                  >
                    {isAr ? 'ترقية للباقة الاحترافية ($14.99)' : 'Upgrade to Pro ($14.99)'}
                  </button>
                </div>
              )}

              {settingsSection === 'printers' && canUseThermalPrinter && (() => {
                const hw = getBrowserHardwarePrintSupport();
                return (
                  <div className="bg-[#12100E] border border-[#2D261E] rounded-2xl p-6 space-y-6 max-w-2xl">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#2D261E] pb-4">
                      <div>
                        <h3 className="text-base font-extrabold text-[#F5EFE6]">
                          {isAr
                            ? 'تسجيل طابعة الفواتير الحرارية (80mm / 58mm)'
                            : 'Register Physical Thermal POS Printer'}
                        </h3>
                        <p className="text-xs text-[#A89D8D] mt-1 leading-relaxed">
                          {isAr
                            ? 'سجّل طابعة المطعم لإرسال الفواتير إليها وإخراج ورقة نظامية مقصوصة تلقائياً (يدعم طابعات الشبكة والـ Wi-Fi وUSB والبلوتوث).'
                            : 'Register your thermal cashier printer to output clean roll-paper receipts via OS/Wi-Fi, WebUSB ESC/POS, or Bluetooth/Serial.'}
                        </p>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-md text-xs font-bold border ${
                          printerRegistered
                            ? 'bg-emerald-950/70 border-emerald-500/35 text-emerald-300'
                            : 'bg-amber-950/70 border-amber-500/35 text-amber-300'
                        }`}
                      >
                        {printerRegistered
                          ? isAr
                            ? 'طابعة مسجلة وجاهزة'
                            : 'Registered'
                          : isAr
                          ? 'غير مسجلة بعد'
                          : 'Not Registered'}
                      </span>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#191612] border border-[#2D261E] text-xs text-[#E6DCCB] space-y-1">
                      <div className="font-bold text-[#D4AF6A]">
                        {isAr ? 'جاهزية الربط مع الطابعة الفعلية:' : 'Physical Printer Compatibility:'}
                      </div>
                      <p className="text-[11px] text-[#A89D8D] leading-relaxed">
                        {isAr
                          ? 'نظام الطباعة عبر «طابعة النظام / Wi-Fi / الشبكة» و«USB / بلوتوث ESC/POS» (عبر Chrome أو Edge) مفعّل وجاهز الآن ولا يحتاج لأي أكواد برمجية إضافية. تذكّر إبقاء تبويب لوحة المطعم مفتوحاً عند تفعيل الطباعة التلقائية، وسجّل الطابعة ثم جرّب «طباعة ورقة تجريبية» للتأكد فوراً.'
                          : 'System/Wi-Fi printing and Chrome/Edge WebUSB/WebSerial ESC/POS printing work natively without any extra code. Keep the dashboard tab open for auto-print on new orders.'}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-[#E6DCCB] mb-1.5">
                          {isAr ? 'اسم الطابعة في الكاشير' : 'Printer Label / Model'}
                        </label>
                        <input
                          type="text"
                          value={printerName}
                          onChange={(e) => setPrinterName(e.target.value)}
                          placeholder={isAr ? 'مثال: طابعة الكاشير Xprinter 80mm' : 'e.g. Xprinter XP-80'}
                          className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-sm text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#E6DCCB] mb-1.5">
                          {isAr ? 'طريقة ربط الطابعة الفعلية' : 'Printer Connection Mode'}
                        </label>
                        <select
                          value={printerConnectionType}
                          onChange={(e) =>
                            setPrinterConnectionType(e.target.value as PrinterConnectionType)
                          }
                          className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                        >
                          <option value="system">
                            {isAr
                              ? 'طابعة النظام / Wi-Fi / شبكة / AirPrint (موصى به)'
                              : 'System / Wi-Fi / Network / AirPrint (Recommended)'}
                          </option>
                          <option value="usb">
                            {isAr
                              ? 'ربط مباشر بكابل USB (ESC/POS)'
                              : 'Direct USB Cable (ESC/POS)'}
                          </option>
                          <option value="serial">
                            {isAr
                              ? 'بلوتوث / منفذ تسلسلي (Serial POS)'
                              : 'Bluetooth / Serial Port POS'}
                          </option>
                        </select>
                      </div>
                    </div>

                    {/* Hardware Direct Pairing Controls when USB or Serial is chosen */}
                    {printerConnectionType === 'usb' && (
                      <div className="p-4 rounded-xl bg-[#191612] border border-[#2D261E] space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs text-[#E6DCCB]">
                            <span className="font-bold block text-[#F5EFE6]">
                              {isAr ? 'اقتران مباشر عبر كابل USB' : 'Direct USB ESC/POS Pairing'}
                            </span>
                            <span className="text-[11px] text-[#A89D8D]">
                              {printerVendorId
                                ? isAr
                                  ? `تم التعرف على الجهاز (Vendor: 0x${printerVendorId.toString(16)})`
                                  : `Paired USB (Vendor: 0x${printerVendorId.toString(16)})`
                                : hw.webUsb
                                ? isAr
                                  ? 'أوصل الطابعة بالكابل ثم اضغط لاختيارها من المتصفح.'
                                  : 'Connect USB printer and click pair.'
                                : isAr
                                ? 'متصفحك الحالي لا يدعم WebUSB؛ يُنصح باختيار «طابعة النظام».'
                                : 'WebUSB not supported here; use System Printer mode.'}
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={printerBusy || !hw.webUsb}
                            onClick={handlePairUsbPrinter}
                            className="px-3.5 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285] disabled:opacity-50"
                          >
                            {isAr ? 'ربط واكتشاف طابعة USB' : 'Pair USB Printer'}
                          </button>
                        </div>
                      </div>
                    )}

                    {printerConnectionType === 'serial' && (
                      <div className="p-4 rounded-xl bg-[#191612] border border-[#2D261E] flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-1 text-xs">
                          <span className="font-bold block text-[#F5EFE6]">
                            {isAr ? 'ربط بلوتوث / منفذ COM تسلسلي' : 'Bluetooth / COM Serial Pairing'}
                          </span>
                          <div className="flex items-center gap-2 text-[11px] text-[#A89D8D]">
                            <span>{isAr ? 'السرعة (Baud):' : 'Baud Rate:'}</span>
                            <select
                              value={printerBaudRate}
                              onChange={(e) => setPrinterBaudRate(Number(e.target.value))}
                              className="bg-[#12100E] border border-[#2D261E] text-[#F5EFE6] rounded-lg px-2 py-1 text-xs"
                            >
                              <option value={9600}>9600</option>
                              <option value={19200}>19200</option>
                              <option value={38400}>38400</option>
                              <option value={115200}>115200</option>
                            </select>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={printerBusy || !hw.webSerial}
                          onClick={handlePairSerialPrinter}
                          className="px-3.5 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285] disabled:opacity-50"
                        >
                          {isAr ? 'ربط منفذ Serial / بلوتوث' : 'Pair Serial Port'}
                        </button>
                      </div>
                    )}

                    {/* Paper Width & Copies */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-[#E6DCCB] mb-1.5">
                          {isAr ? 'مقاس ورق الرول الحراري' : 'Thermal Paper Roll Width'}
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          {(['80mm', '58mm'] as PrinterPaperWidth[]).map((w) => (
                            <button
                              key={w}
                              type="button"
                              onClick={() => setPrinterPaperWidth(w)}
                              className={`py-2 px-3 rounded-xl border text-xs font-bold transition-colors ${
                                printerPaperWidth === w
                                  ? 'bg-[#D4AF6A]/15 border-[#D4AF6A] text-[#D4AF6A]'
                                  : 'bg-[#191612] border-[#2D261E] text-[#E6DCCB]'
                              }`}
                            >
                              {w} {w === '80mm' ? (isAr ? '(كاشير قياسي)' : '(Standard)') : (isAr ? '(محمول)' : '(Mini)')}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#E6DCCB] mb-1.5">
                          {isAr ? 'عدد النسخ لكل طلب' : 'Copies per Order'}
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={5}
                          value={printerCopies}
                          onChange={(e) => setPrinterCopies(Math.max(1, Math.min(5, Number(e.target.value) || 1)))}
                          className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-sm font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                        />
                      </div>
                    </div>

                    {/* Auto Print & Auto Cut toggles */}
                    <div className="space-y-2.5 text-xs text-[#E6DCCB]">
                      <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#191612] border border-[#2D261E] cursor-pointer">
                        <div>
                          <div className="font-bold text-[#F5EFE6]">
                            {isAr ? 'طباعة تلقائية فور قبول أي طلب جديد' : 'Auto-Print Accepted Orders'}
                          </div>
                          <div className="text-[11px] text-[#A89D8D]">
                            {isAr
                              ? 'تُرسل الفاتورة مباشرة للطابعة بمجرد قبول الطلب في لوحة المطعم.'
                              : 'Automatically dispatches accepted orders to your registered printer.'}
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={printerAutoPrint}
                          onChange={(e) => setPrinterAutoPrint(e.target.checked)}
                          className="accent-[#D4AF6A] w-4 h-4"
                        />
                      </label>

                      <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#191612] border border-[#2D261E] cursor-pointer">
                        <div>
                          <div className="font-bold text-[#F5EFE6]">
                            {isAr ? 'قص الورق تلقائياً بعد الفاتورة (Auto Cut)' : 'Auto-Cut Receipt Paper'}
                          </div>
                          <div className="text-[11px] text-[#A89D8D]">
                            {isAr
                              ? 'يرسل أمر قص الورق لطابعات الكاشير ESC/POS بعد كل فاتورة.'
                              : 'Sends hardware ESC/POS cut command after printing.'}
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={printerAutoCut}
                          onChange={(e) => setPrinterAutoCut(e.target.checked)}
                          className="accent-[#D4AF6A] w-4 h-4"
                        />
                      </label>
                    </div>

                    {/* Header & Footer receipt text */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-[#E6DCCB] mb-1.5">
                          {isAr ? 'نص إضافي أعلى الفاتورة (اختياري)' : 'Header Note (Optional)'}
                        </label>
                        <input
                          type="text"
                          value={printerHeaderNote}
                          onChange={(e) => setPrinterHeaderNote(e.target.value)}
                          placeholder={isAr ? 'مثال: الرقم الضريبي أو ترحيب' : 'e.g. VAT #12345'}
                          className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#E6DCCB] mb-1.5">
                          {isAr ? 'رسالة أسفل الفاتورة (اختياري)' : 'Footer Message (Optional)'}
                        </label>
                        <input
                          type="text"
                          value={printerFooterNote}
                          onChange={(e) => setPrinterFooterNote(e.target.value)}
                          placeholder={isAr ? 'مثال: أهلاً بكم — نتمنى لكم وجبة شهية' : 'e.g. Enjoy your meal!'}
                          className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                        />
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <button
                        type="button"
                        disabled={printerBusy || isExpired}
                        onClick={() => {
                          setPrinterRegistered(true);
                          handleSavePrinter({ registered: true });
                        }}
                        className="px-5 py-2.5 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285] disabled:opacity-50"
                      >
                        {printerBusy
                          ? '...'
                          : isAr
                          ? 'حفظ وتسجيل الطابعة'
                          : 'Save & Register Printer'}
                      </button>

                      <button
                        type="button"
                        disabled={printerBusy}
                        onClick={handlePrintTestReceipt}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#2D261E] hover:border-[#D4AF6A] text-[#F5EFE6] text-xs font-bold bg-[#191612]"
                      >
                        <Printer className="w-3.5 h-3.5 text-[#D4AF6A]" />
                        <span>{isAr ? 'طباعة ورقة تجريبية الآن' : 'Print Test Paper'}</span>
                      </button>

                      {printerRegistered && (
                        <button
                          type="button"
                          disabled={printerBusy || isExpired}
                          onClick={() => {
                            setPrinterRegistered(false);
                            handleSavePrinter({ registered: false });
                          }}
                          className="px-3.5 py-2.5 rounded-xl text-xs font-semibold text-red-400 hover:bg-red-950/60"
                        >
                          {isAr ? 'إلغاء التسجيل' : 'Unregister'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* TAB 7: TEAM & ACTIVITY LOG */}
          {tab === 'team' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-[#A89D8D]">
                    {isAr ? 'الرئيسية / إدارة المشرفين' : 'Home / Admins'}
                  </div>
                  <h2 className="text-2xl font-extrabold text-[#F5EFE6] mt-0.5">
                    {isAr ? 'إدارة المشرفين' : 'Admins Management'}
                  </h2>
                  <p className="text-xs text-[#A89D8D] mt-0.5 font-mono-tabular">
                    {isAr ? 'المشرفون: 1 / 3' : 'Admins: 1 / 3'}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#12100E] border border-[#2D261E] flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#D4AF6A]/15 border border-[#D4AF6A]/30 text-[#D4AF6A] flex items-center justify-center font-bold">
                    {user.name.slice(0, 1).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-[#F5EFE6]">{user.name}</span>
                      <span className="px-2 py-0.5 rounded-md bg-[#191612] border border-[#2D261E] text-[10px] font-semibold text-[#A89D8D]">
                        {isAr ? 'أنت' : 'You'}
                      </span>
                    </div>
                    <div className="text-xs text-[#A89D8D] font-mono-tabular" dir="ltr">
                      {user.email}
                    </div>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-[#D4AF6A]/15 border border-[#D4AF6A]/30 text-[#D4AF6A] text-xs font-bold">
                  {isAr ? 'المالك' : 'Owner'}
                </span>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-[#F5EFE6]">
                    {isAr ? 'سجل النشاط' : 'Activity Log'}
                  </h3>
                  <span className="text-xs text-[#A89D8D] flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-[#D4AF6A]" />
                    <span>{isAr ? 'أحدث الأنشطة' : 'Recent activity'}</span>
                  </span>
                </div>

                <div className="space-y-2.5">
                  {activityEntries.map((act) => (
                    <div
                      key={act.id}
                      className="p-4 rounded-2xl bg-[#12100E] border border-[#2D261E] flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-[#191612] border border-[#2D261E] text-[#D4AF6A] flex items-center justify-center shrink-0">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-xs font-bold text-[#F5EFE6] flex flex-wrap items-center gap-2">
                            <span>{isAr ? act.textAr : act.textEn}</span>
                            <span className="px-2 py-0.5 rounded-md bg-[#D4AF6A]/15 text-[#D4AF6A] text-[10px] font-bold">
                              {act.tag}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono-tabular text-[#8E8272] mt-0.5">
                            {new Date(act.date).toLocaleString()}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 8: STORE & INTEGRATIONS */}
          {tab === 'store' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-[#A89D8D]">
                    {isAr ? 'الرئيسية / المتجر والتطبيقات' : 'Home / Store & Apps'}
                  </div>
                  <h2 className="text-2xl font-extrabold text-[#F5EFE6] mt-0.5">
                    {isAr ? 'المتجر والتطبيقات' : 'Apps & Add-ons'}
                  </h2>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[
                  {
                    icon: Sparkles,
                    titleAr: 'إخفاء حقوق Menu Plus',
                    titleEn: 'Remove Menu Plus Branding',
                    priceAr: 'مشمول في الباقات المدفوعة',
                    priceEn: 'Included in paid plans',
                    descAr: 'تختفي عبارة «طُوّر بواسطة Menu Plus» تلقائياً بمجرد الاشتراك في أي باقة شهرية أو سنوية.',
                    descEn: 'Hides the "Powered by Menu Plus" footer across your entire public menu.',
                    onClick: () => switchTab('billing'),
                  },
                  {
                    icon: Palette,
                    titleAr: 'تخصيص لون الخلفية والمظهر',
                    titleEn: 'Custom Background & Theme',
                    priceAr: 'مفعل في قائمتك',
                    priceEn: 'Included',
                    descAr: 'اختر لون خلفية المنيو بالكامل وارفع شعار مطعمك وأضف روابط التواصل الاجتماعي.',
                    descEn: 'Pick any menu background color, upload your logo, and add social channels.',
                    onClick: () => openSettingsCard('appearance'),
                  },
                  {
                    icon: QrCode,
                    titleAr: 'استوديو باركود الطاولات',
                    titleEn: 'Table QR Code Studio',
                    priceAr: 'مفعل مجاناً',
                    priceEn: 'Included free',
                    descAr: 'أنشئ رمز QR مخصصاً لكل طاولة مع خيارات التصدير والطباعة الفورية.',
                    descEn: 'Generate custom scannable table QR cards ready for instant printing.',
                    onClick: () => switchTab('qr'),
                  },
                  {
                    icon: Calendar,
                    titleAr: 'طلبات الحجز المسبق للطاولات',
                    titleEn: 'Table Pre-Booking',
                    priceAr: 'مفعل في التجربة والباقات',
                    priceEn: 'Active in all plans',
                    descAr: 'اسمح لزبائنك باختيار الطاولة حسب عدد الكراسي وحجزها مع إشعار فوري للمطعم.',
                    descEn: 'Let guests pick tables by chair count and reserve ahead with instant alerts.',
                    onClick: () => switchTab('tables'),
                  },
                  {
                    icon: Printer,
                    titleAr: 'الفواتير الحرارية 80mm',
                    titleEn: '80mm Thermal Receipts',
                    priceAr: 'مفعل مجاناً',
                    priceEn: 'Included free',
                    descAr: 'طباعة فواتير الطلبات بمقاس الكاشير تتضمن رقم الطلب، الخصم، وموقع التوصيل.',
                    descEn: 'Print POS-ready 80mm receipts with order number, discounts & address.',
                    onClick: () => switchTab('orders'),
                  },
                  {
                    icon: Palette,
                    titleAr: 'تخصيص خلفية المنيو وروابطك',
                    titleEn: 'Custom Background & Socials',
                    priceAr: 'مفعل مجاناً',
                    priceEn: 'Included free',
                    descAr: 'اختر لون خلفية منيو مطعمك وأضف خريطة الموقع وبيانات التواصل وروابط السوشيال ميديا.',
                    descEn: 'Customize menu background hex, restaurant map & connect 6 social platforms.',
                    onClick: () => openSettingsCard('appearance'),
                  },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <button
                      key={card.titleEn}
                      type="button"
                      onClick={card.onClick}
                      className="text-start p-5 rounded-2xl bg-[#12100E] border border-[#2D261E] hover:border-[#D4AF6A]/60 transition-colors space-y-3 flex flex-col justify-between"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="text-sm font-bold text-[#F5EFE6]">
                              {isAr ? card.titleAr : card.titleEn}
                            </div>
                            <div className="text-xs font-bold text-[#D4AF6A] mt-0.5">
                              {isAr ? card.priceAr : card.priceEn}
                            </div>
                          </div>
                          <div className="w-10 h-10 rounded-xl bg-[#D4AF6A]/15 border border-[#D4AF6A]/30 text-[#D4AF6A] flex items-center justify-center shrink-0">
                            <Icon className="w-5 h-5" />
                          </div>
                        </div>
                        <p className="text-xs text-[#A89D8D] leading-relaxed">
                          {isAr ? card.descAr : card.descEn}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#D4AF6A]">
                        <span>{isAr ? 'فتح' : 'Open'}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 9: BILLING & PLANS */}
          {tab === 'billing' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-[#A89D8D]">
                    {isAr ? 'الرئيسية / الباقات والاشتراك' : 'Home / Billing'}
                  </div>
                  <h2 className="text-2xl font-extrabold text-[#F5EFE6] mt-0.5">
                    {isAr ? 'الباقات والاشتراك الفوري عبر PayPal' : 'Plans & Instant PayPal Subscription'}
                  </h2>
                </div>

                <div
                  className={`px-4 py-2.5 rounded-xl border text-xs font-bold ${
                    isExpired
                      ? 'bg-red-950/50 border-red-800/60 text-red-300'
                      : isTrial
                      ? 'bg-[#261D0D] border-[#D4AF6A]/40 text-[#E6C782]'
                      : 'bg-emerald-950/50 border-emerald-800/60 text-emerald-300'
                  }`}
                >
                  {isExpired
                    ? isAr
                      ? 'انتهت الفترة المجانية (0 أيام متبقية) — اشترك الآن'
                      : 'Trial Expired (0 days left) — Subscribe now'
                    : isTrial
                    ? isAr
                      ? `الخطة المجانية: باقي ${subscriptionDaysLeft} ${
                          subscriptionDaysLeft === 1 ? 'يوم واحد' : 'أيام'
                        } — أسرع واشترك لتختفي عبارة «طُوّر بواسطة Menu Plus»`
                      : `Free Trial: ${subscriptionDaysLeft} days left — Subscribe to remove branding`
                    : isAr
                    ? `باقتك النشطة (${currentPlan.nameAr}): متبقي ${subscriptionDaysLeft} يوم · تنتهي في ${new Date(
                        restaurant.subscriptionExpiresAt
                      ).toLocaleDateString('ar-EG')}`
                    : `Active (${currentPlan.nameEn}): ${subscriptionDaysLeft} days remaining · Ends ${new Date(
                        restaurant.subscriptionExpiresAt
                      ).toLocaleDateString()}`}
                </div>
              </div>

              <div className="flex items-center justify-between flex-wrap gap-3">
                <p className="text-xs text-[#A89D8D]">
                  {isAr
                    ? 'عند الاشتراك في أي باقة تختفي عبارة «طُوّر بواسطة Menu Plus» من أسفل قائمة مطعمك تلقائياً.'
                    : 'Subscribing to any plan automatically removes "Powered by Menu Plus" from your public menu.'}
                </p>

                <div className="inline-flex p-1 bg-[#12100E] border border-[#2D261E] rounded-xl">
                  <button
                    type="button"
                    onClick={() => setBillingCycle('monthly')}
                    className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                      billingCycle === 'monthly'
                        ? 'bg-[#D4AF6A] text-[#090807]'
                        : 'text-[#A89D8D] hover:text-[#F5EFE6]'
                    }`}
                  >
                    {isAr ? 'شهري' : 'Monthly'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillingCycle('annual')}
                    className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                      billingCycle === 'annual'
                        ? 'bg-[#D4AF6A] text-[#090807]'
                        : 'text-[#A89D8D] hover:text-[#F5EFE6]'
                    }`}
                  >
                    {isAr ? 'سنوي (وفر شهرين)' : 'Annual (Save 2 Months)'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {SUBSCRIPTION_PLANS.map((plan) => {
                  const price = billingCycle === 'annual' ? plan.annualPrice : plan.monthlyPrice;
                  const isCurrent =
                    restaurant.planId === plan.id &&
                    restaurant.billingCycle === billingCycle &&
                    restaurant.subscriptionStatus === 'active';
                  return (
                    <div
                      key={plan.id}
                      className={`p-6 rounded-2xl bg-[#12100E] border flex flex-col justify-between ${
                        plan.featured ? 'border-[#D4AF6A] ring-1 ring-[#D4AF6A]/25' : 'border-[#2D261E]'
                      }`}
                    >
                      <div className="space-y-4">
                        <div>
                          <div className="text-xs font-bold text-[#D4AF6A]">
                            {isAr ? plan.audienceAr : plan.audienceEn}
                          </div>
                          <h3 className="text-xl font-extrabold text-[#F5EFE6] mt-1">
                            {isAr ? plan.nameAr : plan.nameEn}
                          </h3>
                        </div>

                        <div className="flex items-baseline gap-1.5 font-mono-tabular">
                          <span className="text-3xl font-extrabold text-[#D4AF6A]">
                            ${price.toFixed(2)}
                          </span>
                          <span className="text-xs text-[#A89D8D]">
                            / {billingCycle === 'annual' ? (isAr ? 'سنة' : 'year') : isAr ? 'شهر' : 'month'}
                          </span>
                        </div>

                        <ul className="space-y-2.5 pt-4 border-t border-[#2D261E] text-xs text-[#E6DCCB]">
                          {(isAr ? plan.featuresAr : plan.featuresEn).map((feat) => (
                            <li key={feat} className="flex items-start gap-2">
                              <span className="text-[#D4AF6A] font-bold mt-0.5">✓</span>
                              <span>{feat}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <button
                        type="button"
                        disabled={isCurrent}
                        onClick={() => setCheckoutPlan(plan.id)}
                        className={`mt-6 w-full py-2.5 px-4 rounded-xl text-xs font-bold transition-colors ${
                          isCurrent
                            ? 'bg-[#191612] text-[#8E8272] border border-[#2D261E] cursor-default'
                            : plan.featured
                            ? 'bg-[#D4AF6A] text-[#090807] hover:bg-[#DFBE7D]'
                            : 'bg-[#191612] text-[#D4AF6A] border border-[#D4AF6A]/40 hover:bg-[#D4AF6A] hover:text-[#090807]'
                        }`}
                      >
                        {isCurrent
                          ? isAr
                            ? 'الباقة الحالية النشطة'
                            : 'Current Active Plan'
                          : isAr
                          ? 'تفعيل فوري عبر PayPal'
                          : 'Subscribe with PayPal'}
                      </button>
                    </div>
                  );
                })}
              </div>

              {payments.length > 0 && (
                <div className="border border-[#2D261E] rounded-2xl bg-[#12100E] p-5 space-y-3">
                  <h3 className="text-sm font-bold text-[#F5EFE6]">
                    {isAr ? 'سجل المدفوعات والفواتير' : 'Billing History'}
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-start text-xs">
                      <thead>
                        <tr className="border-b border-[#2D261E] text-[#A89D8D]">
                          <th className="py-2 text-start">{isAr ? 'المرجع' : 'Reference'}</th>
                          <th className="py-2 text-start">{isAr ? 'الباقة' : 'Plan'}</th>
                          <th className="py-2 text-start">{isAr ? 'المبلغ' : 'Amount'}</th>
                          <th className="py-2 text-start">{isAr ? 'التاريخ' : 'Date'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#2D261E] font-mono-tabular">
                        {payments.map((p) => (
                          <tr key={p.id}>
                            <td className="py-2.5 text-[#F5EFE6]">{p.paypalOrderId}</td>
                            <td className="py-2.5 text-[#A89D8D]">
                              {p.planId} · {p.billingCycle}
                            </td>
                            <td className="py-2.5 font-bold text-[#D4AF6A]">${p.amount.toFixed(2)}</td>
                            <td className="py-2.5 text-[#A89D8D]">
                              {new Date(p.createdAt).toLocaleDateString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 10: HELP CENTER */}
          {tab === 'help' && (
            <div className="space-y-7">
              <div className="p-6 sm:p-8 rounded-2xl bg-[#12100E] border border-[#D4AF6A]/40 text-[#F5EFE6] space-y-4">
                <h2 className="text-2xl font-extrabold text-[#F5EFE6]">
                  {isAr ? 'كيف نساعدك اليوم؟' : 'How can we help today?'}
                </h2>
                <p className="text-xs text-[#A89D8D] max-w-2xl">
                  {isAr
                    ? 'شروحات مصورة وخطوات عملية لكل ما يخص إعداد مطعمك، لون الخلفية، كود QR، وإدارة الطلبات في Menu Plus.'
                    : 'Step-by-step guides for configuring your restaurant, menu background, QR codes, and subscriptions.'}
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative flex-1 min-w-[220px] max-w-xl">
                    <Search className="w-4 h-4 text-[#A89D8D] absolute top-3 right-3.5" />
                    <input
                      type="search"
                      value={helpQuery}
                      onChange={(e) => setHelpQuery(e.target.value)}
                      placeholder={isAr ? 'ابحث عن شرح، مثل: إضافة صنف، كود QR، لون الخلفية...' : 'Search guides...'}
                      className="w-full bg-[#191612] border border-[#2D261E] focus:border-[#D4AF6A] rounded-xl pr-10 pl-4 py-2.5 text-xs text-[#F5EFE6] placeholder-[#8E8272] focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={openMinePlusAssistantDrawer}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285] transition-colors"
                  >
                    <Bot className="w-4 h-4" />
                    <span>{isAr ? 'تحدث مع المساعد الذكي الآن' : 'Chat with Smart Assistant'}</span>
                  </button>
                </div>
              </div>

              {/* ابدأ من هنا - 6 Numbered Steps */}
              <div className="space-y-3">
                <h3 className="text-base font-extrabold text-[#F5EFE6]">
                  {isAr ? 'ابدأ من هنا' : 'Start Here'}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {quickStartGuides.map((g) => (
                    <button
                      key={g.num}
                      type="button"
                      onClick={g.action}
                      className="text-start p-4 rounded-2xl bg-[#12100E] border border-[#2D261E] hover:border-[#D4AF6A]/60 transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="text-xs font-bold text-[#F5EFE6]">{isAr ? g.ar : g.en}</div>
                        <div className="text-[11px] text-[#A89D8D] flex items-center gap-1">
                          <Eye className="w-3 h-3 text-[#D4AF6A]" />
                          <span>{isAr ? `${g.mins} دقائق للقراءة` : `${g.mins} min guide`}</span>
                        </div>
                      </div>
                      <span className="w-7 h-7 rounded-lg bg-[#191612] border border-[#2D261E] text-xs font-bold font-mono-tabular text-[#D4AF6A] flex items-center justify-center shrink-0">
                        {g.num}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* تصفح حسب القسم */}
              <div className="space-y-3">
                <h3 className="text-base font-extrabold text-[#F5EFE6]">
                  {isAr ? 'تصفح حسب القسم' : 'Browse by Section'}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {helpCategories.map((cat) => {
                    const Icon = cat.icon;
                    return (
                      <button
                        key={cat.en}
                        type="button"
                        onClick={cat.action}
                        className="text-start p-5 rounded-2xl bg-[#12100E] border border-[#2D261E] hover:border-[#D4AF6A]/60 transition-colors space-y-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="text-sm font-bold text-[#F5EFE6]">{isAr ? cat.ar : cat.en}</div>
                            <p className="text-xs text-[#A89D8D] leading-relaxed">
                              {isAr ? cat.descAr : cat.descEn}
                            </p>
                          </div>
                          <div className="w-10 h-10 rounded-xl bg-[#D4AF6A]/15 border border-[#D4AF6A]/30 text-[#D4AF6A] flex items-center justify-center shrink-0">
                            <Icon className="w-5 h-5" />
                          </div>
                        </div>
                        <span className="inline-block px-2.5 py-0.5 rounded-md bg-[#191612] border border-[#2D261E] text-[#D4AF6A] text-[11px] font-bold">
                          {isAr ? `عدد الشروحات: ${cat.count}` : `${cat.count} guides`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* FAQ Accordion */}
              <div className="space-y-3">
                <h3 className="text-base font-extrabold text-[#F5EFE6]">
                  {isAr ? 'أسئلة شائعة عن Menu Plus' : 'Frequently Asked Questions'}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {faqs.map((faq, idx) => {
                    const open = openFaqIdx === idx;
                    return (
                      <div key={faq.qEn} className="rounded-2xl bg-[#12100E] border border-[#2D261E] overflow-hidden">
                        <button
                          type="button"
                          onClick={() => setOpenFaqIdx(open ? null : idx)}
                          className="w-full px-4 py-3.5 text-start flex items-center justify-between gap-3 text-xs font-bold text-[#F5EFE6]"
                        >
                          <span>{isAr ? faq.qAr : faq.qEn}</span>
                          {open ? (
                            <ChevronUp className="w-4 h-4 text-[#D4AF6A] shrink-0" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-[#A89D8D] shrink-0" />
                          )}
                        </button>
                        {open && (
                          <div className="px-4 pb-4 text-xs text-[#E6DCCB] leading-relaxed border-t border-[#2D261E] pt-2.5">
                            {isAr ? faq.aAr : faq.aEn}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
              {onOpenLegal && (
                <div className="pt-4 border-t border-[#2D261E] flex items-center justify-between text-xs text-[#A89D8D]">
                  <span>{isAr ? 'لوائح وسياسات استخدام منصة Menu Plus' : 'Menu Plus Platform Policies'}</span>
                  <button
                    type="button"
                    onClick={onOpenLegal}
                    className="font-bold text-[#D4AF6A] hover:underline"
                  >
                    {isAr ? 'الشروط والأحكام · الخصوصية والدفع' : 'Terms, Privacy & Payments'}
                  </button>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Free Built-In Smart Assistant: مساعد Menu Plus الذكي */}
      <MinePlusAssistant
        lang={lang}
        surface="dashboard"
        restaurantName={restaurant.name}
        onNavigate={(targetTab, sec) => {
          if (sec) {
            openSettingsCard(sec);
          } else {
            switchTab(targetTab);
          }
        }}
      />

      {/* Floating Bottom-Left Help FAB Button */}
      <button
        type="button"
        onClick={() => switchTab('help')}
        title={isAr ? 'مركز المساعدة' : 'Help Center'}
        className="fixed bottom-5 left-5 z-40 w-11 h-11 rounded-full bg-[#191612] border border-[#D4AF6A]/60 text-[#D4AF6A] shadow-lg hover:bg-[#D4AF6A] hover:text-[#090807] flex items-center justify-center transition-colors no-print"
      >
        <HelpCircle className="w-5 h-5" />
      </button>

      {/* Add New Restaurant Modal */}
      {addRestOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 no-print">
          <div className="w-full max-w-md bg-[#12100E] border border-[#2D261E] rounded-2xl p-6 sm:p-7 relative space-y-5 shadow-2xl">
            <button
              type="button"
              onClick={() => setAddRestOpen(false)}
              className="absolute top-4 left-4 p-2 rounded-lg text-[#A89D8D] hover:text-[#F5EFE6]"
            >
              <X className="w-5 h-5" />
            </button>

            <div>
              <h3 className="text-xl font-extrabold text-[#F5EFE6]">
                {isAr ? 'إضافة مطعم جديد' : 'Add New Restaurant'}
              </h3>
              <p className="text-xs text-[#A89D8D] mt-1">
                {isAr
                  ? 'يحصل كل مطعم جديد على باركود مستقل وتجربة مجانية 7 أيام بكامل الصلاحيات.'
                  : 'Every new restaurant gets its own QR menu and a 7-day full-access trial.'}
              </p>
            </div>

            <form onSubmit={handleCreateRestaurant} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#E6DCCB] mb-1">
                  {isAr ? 'اسم المطعم (بالعربية)' : 'Restaurant Name (AR)'}
                </label>
                <input
                  type="text"
                  required
                  value={newRestName}
                  onChange={(e) => setNewRestName(e.target.value)}
                  placeholder={isAr ? 'مطعم ليالي الشام' : 'Layali Al Sham'}
                  className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-sm text-[#F5EFE6] placeholder-[#8E8272] focus:outline-none focus:border-[#D4AF6A]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#E6DCCB] mb-1">
                  {isAr ? 'الاسم بالإنجليزية (اختياري)' : 'Name (EN)'}
                </label>
                <input
                  type="text"
                  value={newRestNameEn}
                  onChange={(e) => setNewRestNameEn(e.target.value)}
                  placeholder="Layali Al Sham"
                  className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-sm text-[#F5EFE6] placeholder-[#8E8272] focus:outline-none focus:border-[#D4AF6A]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#E6DCCB] mb-1">
                    {isAr ? 'العملة (50 عملة)' : 'Currency (50 Options)'}
                  </label>
                  <select
                    value={newRestCurrency}
                    onChange={(e) => setNewRestCurrency(e.target.value)}
                    className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                  >
                    {SUPPORTED_CURRENCIES.map((c) => (
                      <option key={c.code} value={c.symbol}>
                        {c.symbol} — {isAr ? c.nameAr : c.nameEn} ({c.code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#E6DCCB] mb-1">
                    {isAr ? 'لون خلفية المنيو' : 'Menu Bg Color'}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={newRestBg}
                      onChange={(e) => setNewRestBg(e.target.value)}
                      className="w-10 h-9 rounded border border-[#2D261E] bg-[#191612] cursor-pointer"
                    />
                    <span className="text-xs font-mono-tabular text-[#A89D8D]">{newRestBg}</span>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#E6DCCB] mb-1">
                  {isAr ? 'رقم واتساب للتواصل (اختياري)' : 'WhatsApp Contact (Optional)'}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={newRestWhatsapp}
                  onChange={(e) => setNewRestWhatsapp(e.target.value)}
                  placeholder="+966500000000"
                  className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-sm font-mono-tabular text-[#F5EFE6] placeholder-[#8E8272] focus:outline-none focus:border-[#D4AF6A]"
                />
              </div>

              <button
                type="submit"
                disabled={newRestBusy}
                className="w-full py-2.5 px-4 rounded-xl bg-[#D4AF6A] text-[#090807] text-sm font-bold hover:bg-[#DFBE7D] disabled:opacity-60"
              >
                {newRestBusy ? '...' : isAr ? 'إنشاء المطعم والانتقال إليه' : 'Create Restaurant'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Item Modal */}
      {itemModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 overflow-y-auto no-print">
          <div className="w-full max-w-2xl bg-[#12100E] border border-[#2D261E] rounded-2xl p-6 sm:p-8 my-8 relative shadow-2xl">
            <button
              type="button"
              onClick={() => setItemModalOpen(false)}
              className="absolute top-4 left-4 p-2 rounded-lg text-[#A89D8D] hover:text-[#F5EFE6]"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-xl font-extrabold text-[#F5EFE6] mb-5">
              {editingItem
                ? isAr
                  ? 'تعديل بيانات الصنف'
                  : 'Edit Menu Item'
                : isAr
                ? 'إضافة صنف جديد للمنيو'
                : 'Add New Dish'}
            </h3>

            <form onSubmit={handleSaveItem} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#E6DCCB] mb-1">
                    {isAr ? 'اسم الصنف (بالعربية)' : 'Dish Name (AR)'}
                  </label>
                  <input
                    type="text"
                    required
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    placeholder={isAr ? 'ستيك مشوي بالأعشاب' : 'Grilled Ribeye'}
                    className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-sm text-[#F5EFE6] placeholder-[#8E8272] focus:outline-none focus:border-[#D4AF6A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#E6DCCB] mb-1">
                    {isAr ? 'اسم الصنف (بالإنجليزية)' : 'Dish Name (EN)'}
                  </label>
                  <input
                    type="text"
                    value={itemNameEn}
                    onChange={(e) => setItemNameEn(e.target.value)}
                    placeholder="Herb Grilled Ribeye"
                    className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-sm text-[#F5EFE6] placeholder-[#8E8272] focus:outline-none focus:border-[#D4AF6A]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#E6DCCB] mb-1">
                    {isAr ? 'القسم' : 'Category'}
                  </label>
                  <select
                    required
                    value={itemCategoryId}
                    onChange={(e) => setItemCategoryId(e.target.value)}
                    className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {isAr ? cat.name : cat.nameEn}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#E6DCCB] mb-1">
                    {isAr ? `السعر الأصلي (${restaurant.currency})` : `Price (${restaurant.currency})`}
                  </label>
                  <input
                    type="number"
                    required
                    min="0.1"
                    step="0.01"
                    value={itemPrice}
                    onChange={(e) => setItemPrice(e.target.value)}
                    className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-sm font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#E6DCCB] mb-1">
                    {isAr ? 'نسبة الخصم (%)' : 'Discount (%)'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="95"
                    step="1"
                    value={itemDiscount}
                    onChange={(e) => setItemDiscount(e.target.value)}
                    className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-sm font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                  />
                </div>
              </div>

              <div className="px-3.5 py-2.5 rounded-xl bg-[#191612] border border-[#D4AF6A]/30 flex items-center justify-between text-xs">
                <span className="text-[#E6DCCB] font-medium">
                  {isAr ? 'السعر النهائي المعروض للزبون:' : 'Final Customer Price:'}
                </span>
                <span className="font-extrabold font-mono-tabular text-[#D4AF6A]">
                  {restaurant.currency}
                  {liveFinalPrice}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#E6DCCB] mb-1">
                    {isAr ? 'السعرات الحرارية (اختياري)' : 'Calories (kcal, optional)'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="9999"
                    value={itemCalories}
                    onChange={(e) => setItemCalories(e.target.value)}
                    placeholder={isAr ? 'مثال: 450 سعرة' : 'e.g. 450'}
                    className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-sm font-mono-tabular text-[#F5EFE6] placeholder-[#8E8272] focus:outline-none focus:border-[#D4AF6A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#E6DCCB] mb-1">
                    {isAr ? 'طريقة الطهي / التحضير (اختياري)' : 'Cooking Method (optional)'}
                  </label>
                  <input
                    type="text"
                    value={itemCookingMethod}
                    onChange={(e) => setItemCookingMethod(e.target.value)}
                    placeholder={isAr ? 'مشوي على الفحم، مطهو بالفرن، طازج...' : 'Charcoal grilled, oven baked...'}
                    className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-sm text-[#F5EFE6] placeholder-[#8E8272] focus:outline-none focus:border-[#D4AF6A]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#E6DCCB] mb-1">
                  {isAr ? 'وصف الصنف والمكونات' : 'Dish Description & Ingredients'}
                </label>
                <textarea
                  rows={3}
                  value={itemDescription}
                  onChange={(e) => setItemDescription(e.target.value)}
                  placeholder={
                    isAr
                      ? 'اكتب وصفاً شهياً يوضح المكونات وطريقة التحضير...'
                      : 'Describe ingredients, preparation, and serving notes...'
                  }
                  className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-sm text-[#F5EFE6] placeholder-[#8E8272] focus:outline-none focus:border-[#D4AF6A]"
                />
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-semibold text-[#E6DCCB]">
                    {isAr
                      ? 'صور الطبق (يمكنك اختيار أو رفع أكثر من صورة لتتقلّب تلقائياً في المنيو)'
                      : 'Dish Photos (select or upload multiple photos to auto-rotate in the menu)'}
                  </span>
                  <span className="text-[11px] font-mono-tabular text-[#D4AF6A] font-bold">
                    {itemImages.length} / 8
                  </span>
                </div>

                {/* Selected photos preview strip */}
                {itemImages.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 mb-3 p-2.5 rounded-xl bg-[#191612] border border-[#2D261E]">
                    {itemImages.map((imgUrl, idx) => (
                      <div key={`${imgUrl.slice(0, 24)}_${idx}`} className="relative group">
                        <img
                          src={imgUrl}
                          alt={`Dish ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className={`w-14 h-14 rounded-lg object-cover border-2 ${
                            idx === 0 ? 'border-[#D4AF6A]' : 'border-[#2D261E]'
                          }`}
                        />
                        <span className="absolute bottom-1 start-1 px-1 rounded bg-black/80 text-[9px] font-bold font-mono-tabular text-[#D4AF6A]">
                          {idx === 0 ? (isAr ? 'رئيسية' : '1') : idx + 1}
                        </span>
                        {itemImages.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setItemImages((prev) => prev.filter((_, pIdx) => pIdx !== idx))
                            }
                            aria-label="Remove photo"
                            className="absolute -top-1.5 -end-1.5 w-5 h-5 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center shadow"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-5 gap-2">
                  {PRESET_DISH_IMAGES.map((preset) => {
                    const selected = itemImages.includes(preset.url);
                    return (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => togglePresetDishImage(preset.url)}
                        className={`relative rounded-xl overflow-hidden border-2 transition-colors ${
                          selected ? 'border-[#D4AF6A]' : 'border-[#2D261E]'
                        }`}
                      >
                        <img
                          src={preset.url}
                          alt={preset.labelEn}
                          referrerPolicy="no-referrer"
                          className="w-full h-14 object-cover"
                        />
                        {selected && (
                          <span className="absolute top-1 end-1 w-4 h-4 rounded-full bg-[#D4AF6A] text-[#090807] flex items-center justify-center">
                            <Check className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                  <label className="cursor-pointer rounded-xl border border-dashed border-[#2D261E] bg-[#191612] hover:border-[#D4AF6A] flex flex-col items-center justify-center gap-1 text-[10px] text-[#A89D8D] h-14 px-1 text-center">
                    <ImageIcon className="w-4 h-4 text-[#D4AF6A]" />
                    <span>{isAr ? 'رفع صور' : 'Upload'}</span>
                    <input
                      type="file"
                      multiple
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={handleMultiDishImageUpload}
                    />
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-[#E6DCCB]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={itemAvailable}
                    onChange={(e) => setItemAvailable(e.target.checked)}
                    className="accent-[#D4AF6A]"
                  />
                  <span>{isAr ? 'متوفر للطلب' : 'Available'}</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={itemFeatured}
                    onChange={(e) => {
                      if (!canUseChefFeatured && e.target.checked) {
                        requestUpgrade(
                          'pro',
                          'ميزة اختيار الشيف للباقة الاحترافية',
                          'Chef Highlight is a Pro Feature',
                          'شارة «اختيار الشيف» متاحة بدءاً من الباقة الاحترافية ($14.99). قم بترقية باقتك لتفعيلها.',
                          'Chef Special highlighting is available starting on Pro ($14.99/mo).'
                        );
                        return;
                      }
                      setItemFeatured(e.target.checked);
                    }}
                    className="accent-[#D4AF6A]"
                  />
                  <span>
                    {isAr ? 'اختيار الشيف' : 'Chef Special'}
                    {!canUseChefFeatured && (
                      <span className="ms-1 text-[10px] text-[#D4AF6A]">
                        ({isAr ? 'احترافية' : 'Pro'})
                      </span>
                    )}
                  </span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer px-2.5 py-1 rounded-xl bg-[#191612] border border-[#2D261E]">
                  <input
                    type="checkbox"
                    checked={itemIsNew}
                    onChange={(e) => setItemIsNew(e.target.checked)}
                    className="accent-[#D4AF6A]"
                  />
                  <svg viewBox="0 0 40 40" className="w-5 h-5 shrink-0" aria-hidden="true">
                    <path
                      d="M20 2 L24.2 6.2 L30.1 4.9 L31.6 10.7 L37.3 12.6 L35.8 18.4 L39.5 23 L35.2 27.1 L36.1 33 L30.3 34.1 L28.1 39.6 L22.5 37.5 L18 40 L14 35.8 L8.1 36.8 L6.8 31 L1.4 28.8 L3.2 23.1 L0.5 17.9 L5.2 14.3 L4.8 8.3 L10.7 7.6 L13.4 2.3 L18.9 4.8 Z"
                      fill="#DC2626"
                    />
                    <text
                      x="20"
                      y="23"
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="9.5"
                      fontWeight="900"
                      fontFamily="sans-serif"
                    >
                      NEW
                    </text>
                  </svg>
                  <span className="font-bold text-[#F5EFE6]">
                    {isAr ? 'علامة NEW الحمراء' : 'Red NEW Badge'}
                  </span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={itemSpicy}
                    onChange={(e) => setItemSpicy(e.target.checked)}
                    className="accent-[#D4AF6A]"
                  />
                  <span>{isAr ? 'حار' : 'Spicy'}</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={itemVegetarian}
                    onChange={(e) => setItemVegetarian(e.target.checked)}
                    className="accent-[#D4AF6A]"
                  />
                  <span>{isAr ? 'نباتي' : 'Vegetarian'}</span>
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#2D261E]">
                <button
                  type="button"
                  onClick={() => setItemModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#2D261E] text-xs font-semibold text-[#A89D8D] hover:text-[#F5EFE6]"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={itemBusy || categories.length === 0}
                  className="px-6 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#DFBE7D] disabled:opacity-60"
                >
                  {itemBusy ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'حفظ الصنف' : 'Save Dish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PayPal Checkout Modal */}
      {checkoutPlan && (
        <CheckoutModal
          open={Boolean(checkoutPlan)}
          lang={lang}
          token={token}
          restaurant={restaurant}
          planId={checkoutPlan}
          billingCycle={billingCycle}
          config={config}
          onClose={() => {
            setCheckoutPlan(null);
            onClearInitialPlan?.();
          }}
          onSuccess={async () => {
            await onRefresh(restaurant.id);
          }}
        />
      )}

      {/* Printable 80mm POS Thermal Receipt Modal */}
      <ThermalReceiptModal
        order={receiptOrder}
        restaurant={restaurant}
        lang={lang}
        onClose={() => setReceiptOrder(null)}
      />
      {/* Upgrade Required Modal */}
      {upgradePrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 no-print">
          <div className="w-full max-w-md bg-[#12100E] border border-[#D4AF6A]/60 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[11px] font-bold">
                  {isAr ? 'مطلوب ترقية الباقة' : 'Plan Upgrade Required'}
                </span>
                <h3 className="text-lg font-extrabold text-[#F5EFE6]">
                  {isAr ? upgradePrompt.titleAr : upgradePrompt.titleEn}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setUpgradePrompt(null)}
                className="p-1 rounded-lg text-[#A89D8D] hover:text-[#F5EFE6]"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#E6DCCB] leading-relaxed">
              {isAr ? upgradePrompt.descAr : upgradePrompt.descEn}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  const nextPlan = upgradePrompt.recommendedPlan;
                  setUpgradePrompt(null);
                  setCheckoutPlan(nextPlan);
                  switchTab('billing');
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285]"
              >
                {isAr ? 'ترقية الباقة الآن' : 'Upgrade Plan Now'}
              </button>
              <button
                type="button"
                onClick={() => setUpgradePrompt(null)}
                className="py-2.5 px-4 rounded-xl border border-[#2D261E] text-xs font-semibold text-[#A89D8D] hover:text-[#F5EFE6]"
              >
                {isAr ? 'لاحقاً' : 'Later'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
