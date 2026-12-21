import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowUpDown,
  ArrowUpRight,
  Award,
  Banknote,
  BarChart3,
  Bell,
  BellRing,
  Bot,
  Building2,
  Cable,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  CreditCard,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileDown,
  FileText,
  Flame,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  Info,
  Instagram,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Monitor,
  Navigation,
  Palette,
  Phone,
  PlayCircle,
  Plus,
  Printer,
  QrCode,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Settings,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Star,
  Store,
  Timer,
  Trash2,
  Truck,
  Usb,
  User,
  Users,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  Wifi,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import {
  changeOrderCancellationCode,
  clearAllNotifications,
  createCategory,
  createDriver,
  createItem,
  createRestaurant,
  createRestaurantFaq,
  createTable,
  createWaiter,
  deleteCategory,
  deleteDriver,
  deleteItem,
  deleteNotification,
  deleteRestaurantFaq,
  deleteRestaurantReview,
  deleteTable,
  deleteWaiter,
  generatePrinterPairingToken,
  inviteSupervisor,
  listPrintJobs,
  markNotificationsRead,
  queueCloudPrintJob,
  releaseTableEarly,
  removeSupervisor,
  reprintPrintJob,
  reorderCategories,
  reorderItems,
  saveFloorPlanLayout,
  testNetworkPrinter,
  updateCategory,
  updateItem,
  updateOrderStatus,
  updateOrderTracking,
  updateReservationStatus,
  updateRestaurant,
  updateRestaurantFaq,
  updateRestaurantKyc,
  updateRestaurantReview,
  updateSupervisor,
  updateTable,
  uploadMediaImages,
} from '../lib/api';
import { SUPPORTED_CURRENCIES } from '../lib/currencies';
import {
  computeMonthlyStatementData,
  downloadMonthlyStatementCsv,
  downloadMonthlyStatementPdf,
  downloadOrdersReportPdf,
} from '../lib/pdfExport';
import {
  installAudioAutoUnlock,
  playOrderAlertSound,
  playOrderCancelledSound,
} from '../lib/soundAlerts';
import {
  KITCHEN_DEPARTMENT_PRESETS,
  UNASSIGNED_DEPT_ID,
  buildDepartmentTicketsForOrder,
  buildEscPosReceiptBytes,
  buildPlainReceiptText,
  checkLocalBridgeStatus,
  createSampleTestOrder,
  downloadUnixPrintBridgeSh,
  downloadWindowsPrintBridgeBat,
  getBrowserHardwarePrintSupport,
  pairSerialThermalPrinter,
  pairUsbThermalPrinter,
  printDepartmentTicketsViaSystemFrame,
  printOrderAcrossPrinters,
  printOrderToRegisteredPrinter,
  sendDepartmentTicketsToLocalBridge,
  testLocalBridgeTcp,
  uint8ArrayToBase64,
} from '../lib/thermalPrinter';
import { getBusinessLocale } from '../lib/businessLabels';
import { CountryCodePicker } from './CountryCodePicker';
import {
  BUSINESS_ACTIVITIES,
  DEFAULT_SUPERVISOR_PERMISSIONS,
  FREE_TRIAL_LIMITS,
  FULL_SUPERVISOR_PERMISSIONS,
  MAX_SUPERVISORS_PER_RESTAURANT,
  SUBSCRIPTION_PLANS,
  SUPERVISOR_PERMISSION_ITEMS,
  type AccentTheme,
  type BillingCycle,
  type BusinessActivityType,
  type CashierPrintMode,
  type CloudPrintJob,
  type CustomerOrder,
  type CustomerReview,
  type FoodFaqItem,
  type KitchenDepartment,
  type Language,
  type MenuCategory,
  type MenuItem,
  type MerchantKycProfile,
  type OrderAcceptanceMode,
  type OrderNumberMode,
  type OrderStatus,
  type PaymentRecord,
  type PlanId,
  type PrinterConfig,
  type PrinterConnectionType,
  type PrinterFontSize,
  type PrinterPaperWidth,
  type PrinterTicketMode,
  type PrinterTriggerMode,
  type PublicPlatformConfig,
  type PublicUser,
  type ReservationStatus,
  type Restaurant,
  type RestaurantNotification,
  type RestaurantSupervisor,
  type RestaurantTable,
  type RestaurantWaiter,
  type RestaurantDriver,
  type SupervisorPermissions,
  type TableReservation,
  type TableShape,
  type TableStatus,
  type TableType,
} from '../types';
import { FloorPlanBoard, TableGlyphSvg } from './FloorPlanBoard';
import { QrStudioPanel } from './QrStudioPanel';
import { CheckoutModal } from './CheckoutModal';
import { ThermalReceiptModal } from './ThermalReceiptModal';
import { PosIntegrationTab } from './PosIntegrationTab';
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
  reviews?: CustomerReview[];
  foodFaqs?: FoodFaqItem[];
  supervisors?: RestaurantSupervisor[];
  waiters?: RestaurantWaiter[];
  drivers?: RestaurantDriver[];
  isOwner?: boolean;
  supervisorPermissions?: SupervisorPermissions | null;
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
  onOpenLegal?: (tab?: 'terms' | 'privacy' | 'payment') => void;
}

type DashTab =
  | 'overview'
  | 'orders'
  | 'menu'
  | 'qr'
  | 'tables'
  | 'reviews'
  | 'settings'
  | 'pos'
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
    ar: 'بانتظار القبول',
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

async function compressImageFile(file: File, maxDim = 560): Promise<string> {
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
        const webpDataUrl = canvas.toDataURL('image/webp', 0.78);
        if (webpDataUrl.startsWith('data:image/webp')) {
          resolve(webpDataUrl);
          return;
        }
        resolve(canvas.toDataURL('image/jpeg', 0.76));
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
  reviews = [],
  foodFaqs = [],
  supervisors = [],
  waiters = [],
  drivers = [],
  isOwner = true,
  supervisorPermissions = null,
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
  const [nowSubTickMs, setNowSubTickMs] = useState(() => Date.now());
  const expiresAtMs = new Date(restaurant.subscriptionExpiresAt).getTime();
  const clientTimeExpired =
    restaurant.ownerId !== 'system_showcase' &&
    Number.isFinite(expiresAtMs) &&
    nowSubTickMs > expiresAtMs;
  const isExpired = Boolean(
    isSubscriptionExpired || restaurant.subscriptionStatus === 'expired' || clientTimeExpired
  );
  const isTrial = restaurant.subscriptionStatus === 'trial' && !isExpired;
  const isAr = lang === 'ar';
  const biz = getBusinessLocale(restaurant.businessType);
  const memberPerms: SupervisorPermissions = isOwner
    ? FULL_SUPERVISOR_PERMISSIONS
    : supervisorPermissions || FULL_SUPERVISOR_PERMISSIONS;
  const canCancelOrders = isOwner || memberPerms.cancelOrders;

  const canAccessTab = (nextTab: DashTab): boolean => {
    if (nextTab === 'tables' && !biz.showBookingsTab) return false;
    if (isOwner) return true;
    switch (nextTab) {
      case 'overview':
        return memberPerms.viewStats;
      case 'orders':
        return memberPerms.manageOrders;
      case 'menu':
        return memberPerms.manageMenu;
      case 'qr':
        return memberPerms.manageSettings;
      case 'tables':
        return memberPerms.manageTables;
      case 'reviews':
        return memberPerms.manageOrders || memberPerms.manageMenu || memberPerms.manageSettings;
      case 'settings':
        return memberPerms.manageSettings || memberPerms.managePrinters;
      case 'pos':
        return memberPerms.manageSettings;
      case 'team':
        return memberPerms.manageWaiters;
      case 'billing':
        return false;
      case 'store':
        return memberPerms.manageSettings;
      case 'help':
        return true;
      default:
        return true;
    }
  };

  const [tab, setTab] = useState<DashTab>(() => {
    if (initialPlanSelection && isOwner) return 'billing';
    try {
      const saved = window.sessionStorage.getItem('menuplus_dash_tab') as DashTab | null;
      const validTabs: DashTab[] = [
        'overview',
        'orders',
        'tables',
        'menu',
        'qr',
        'reviews',
        'settings',
        'pos',
        'team',
        'billing',
        'store',
        'help',
      ];
      if (saved && validTabs.includes(saved)) return saved;
    } catch {
      // ignore storage access issues
    }
    return 'overview';
  });
  useEffect(() => {
    if (tab === 'tables' && !biz.showBookingsTab) {
      setTab('overview');
    }
  }, [tab, biz.showBookingsTab]);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const prevCountsRef = useRef<{ restId: string; orders: number; reservations: number } | null>(null);
  const prevOrderStatusMapRef = useRef<{ restId: string; map: Map<string, OrderStatus> } | null>(null);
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
  const [orderSearchQuery, setOrderSearchQuery] = useState('');
  const [helpQuery, setHelpQuery] = useState('');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Add New Restaurant Modal
  const [addRestOpen, setAddRestOpen] = useState(false);
  const [newRestName, setNewRestName] = useState('');
  const [newRestNameEn, setNewRestNameEn] = useState('');
  const [newRestBusinessType, setNewRestBusinessType] = useState<BusinessActivityType>(
    restaurant.businessType || 'general_business'
  );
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

  // Category creation, ordering & editing (with explicit delete protection)
  const [newCatName, setNewCatName] = useState('');
  const [newCatNameEn, setNewCatNameEn] = useState('');
  const [newCatDeptId, setNewCatDeptId] = useState('');
  const [newCatSortOrder, setNewCatSortOrder] = useState('');
  const [catBusy, setCatBusy] = useState(false);
  const [catOrderBusy, setCatOrderBusy] = useState(false);
  const [catOrderEditorOpen, setCatOrderEditorOpen] = useState(true);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState('');
  const [editCatNameEn, setEditCatNameEn] = useState('');
  const [editCatDeptId, setEditCatDeptId] = useState('');
  const [editCatSortOrder, setEditCatSortOrder] = useState('');
  const [inlineModalCatName, setInlineModalCatName] = useState('');
  const [inlineModalCatBusy, setInlineModalCatBusy] = useState(false);
  const [confirmDeleteCat, setConfirmDeleteCat] = useState<MenuCategory | null>(null);
  const [confirmDeleteItemTarget, setConfirmDeleteItemTarget] = useState<MenuItem | null>(null);

  // Table creation & floor plan view
  const [newTableNumber, setNewTableNumber] = useState('');
  const [newTableChairs, setNewTableChairs] = useState('4');
  const [newTableType, setNewTableType] = useState<TableType>('family');
  const [newTableShape, setNewTableShape] = useState<TableShape>('rectangle');
  const [newTableNotes, setNewTableNotes] = useState('');
  const [newTableImage, setNewTableImage] = useState('');
  const [tableBusy, setTableBusy] = useState(false);
  const [tablesViewMode, setTablesViewMode] = useState<'floor' | 'cards'>('floor');

  // Item Modal state
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [itemName, setItemName] = useState('');
  const [itemNameEn, setItemNameEn] = useState('');
  const [itemCategoryId, setItemCategoryId] = useState('');
  const [itemKitchenDepartmentId, setItemKitchenDepartmentId] = useState('');
  const [itemDescription, setItemDescription] = useState('');
  const [itemDescriptionEn, setItemDescriptionEn] = useState('');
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
  const [itemSortOrder, setItemSortOrder] = useState('');
  const [itemBusy, setItemBusy] = useState(false);
  const [dishImageUploading, setDishImageUploading] = useState(false);
  const [presetExplicitlyChosen, setPresetExplicitlyChosen] = useState(false);
  const [itemOrderBusy, setItemOrderBusy] = useState(false);

  // Settings & Branding state
  const [brandName, setBrandName] = useState(restaurant.name);
  const [brandNameEn, setBrandNameEn] = useState(restaurant.nameEn);
  const [brandBusinessType, setBrandBusinessType] = useState<BusinessActivityType>(
    restaurant.businessType || 'general_business'
  );
  const [brandTagline, setBrandTagline] = useState(restaurant.tagline);
  const [brandPhone, setBrandPhone] = useState(restaurant.phone);
  const [brandWhatsapp, setBrandWhatsapp] = useState(restaurant.whatsappNumber || restaurant.phone || '');
  const [brandEmail, setBrandEmail] = useState(restaurant.email || '');
  const [brandTaxNumber, setBrandTaxNumber] = useState(restaurant.taxNumber || '');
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
  const [brandDeliveryFee, setBrandDeliveryFee] = useState<string>(() =>
    typeof restaurant.deliveryFee === 'number' && restaurant.deliveryFee > 0
      ? String(restaurant.deliveryFee)
      : '0'
  );
  const [brandFreeDelivery, setBrandFreeDelivery] = useState<boolean>(() =>
    typeof restaurant.freeDelivery === 'boolean'
      ? restaurant.freeDelivery
      : !(typeof restaurant.deliveryFee === 'number' && restaurant.deliveryFee > 0)
  );
  const [allowPickup, setAllowPickup] = useState(restaurant.allowPickup !== false);
  const [allowDineIn, setAllowDineIn] = useState(restaurant.allowDineIn !== false);
  const [allowCustomerReviews, setAllowCustomerReviews] = useState(
    restaurant.allowCustomerReviews !== false
  );
  const [allowFoodQuestions, setAllowFoodQuestions] = useState(
    restaurant.allowFoodQuestions !== false
  );
  const [orderAcceptanceMode, setOrderAcceptanceMode] = useState<OrderAcceptanceMode>(
    restaurant.orderAcceptanceMode === 'auto' ? 'auto' : 'manual'
  );
  const [orderNumberMode, setOrderNumberMode] = useState<OrderNumberMode>(
    restaurant.orderNumberMode === 'sequential' ? 'sequential' : 'random'
  );
  const [socTelegram, setSocTelegram] = useState(restaurant.socialLinks?.telegram || '');
  const [socFacebook, setSocFacebook] = useState(restaurant.socialLinks?.facebook || '');
  const [socInstagram, setSocInstagram] = useState(restaurant.socialLinks?.instagram || '');
  const [socTiktok, setSocTiktok] = useState(restaurant.socialLinks?.tiktok || '');
  const [socX, setSocX] = useState(restaurant.socialLinks?.x || '');
  const [socSnapchat, setSocSnapchat] = useState(restaurant.socialLinks?.snapchat || '');
  const [brandBusy, setBrandBusy] = useState(false);

  // Customer Reviews & Food FAQs Dashboard Workspace State
  const [reviewReplyDrafts, setReviewReplyDrafts] = useState<Record<string, string>>({});
  const [reviewBusyId, setReviewBusyId] = useState<string | null>(null);
  const [faqQuestionInput, setFaqQuestionInput] = useState('');
  const [faqAnswerInput, setFaqAnswerInput] = useState('');
  const [faqCreateBusy, setFaqCreateBusy] = useState(false);
  const [faqAnswerDrafts, setFaqAnswerDrafts] = useState<Record<string, string>>({});
  const [faqBusyId, setFaqBusyId] = useState<string | null>(null);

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
  const [printerFontSize, setPrinterFontSize] = useState<PrinterFontSize>(
    restaurant.printerConfig?.fontSize || 'medium'
  );
  const [cashierPrintMode, setCashierPrintMode] = useState<CashierPrintMode>(() =>
    restaurant.printerConfig?.cashierPrintMode === 'manual_click'
      ? 'manual_click'
      : restaurant.printerConfig?.cashierPrintMode === 'auto_on_accept'
      ? 'auto_on_accept'
      : restaurant.printerConfig?.printTrigger === 'manual'
      ? 'manual_click'
      : 'auto_on_accept'
  );
  const autoPrintedCashierIdsRef = useRef<Set<string>>(new Set());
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
  const [paperShowHeaderNote, setPaperShowHeaderNote] = useState<boolean>(
    restaurant.printerConfig?.showHeaderNote !== false
  );
  const [paperShowFooterNote, setPaperShowFooterNote] = useState<boolean>(
    restaurant.printerConfig?.showFooterNote !== false
  );
  const [paperShowRestPhone, setPaperShowRestPhone] = useState<boolean>(
    restaurant.printerConfig?.showRestaurantPhone !== false
  );
  const [paperShowRestAddr, setPaperShowRestAddr] = useState<boolean>(
    restaurant.printerConfig?.showRestaurantAddress !== false
  );
  const [paperShowCustPhone, setPaperShowCustPhone] = useState<boolean>(
    restaurant.printerConfig?.showCustomerPhone !== false
  );
  const [paperShowOrderBarcode, setPaperShowOrderBarcode] = useState<boolean>(
    restaurant.printerConfig?.showOrderBarcode !== false
  );
  const [paperShowItemPrices, setPaperShowItemPrices] = useState<boolean>(
    restaurant.printerConfig?.showItemPrices !== false
  );
  const [paperShowRestLogo, setPaperShowRestLogo] = useState<boolean>(
    restaurant.printerConfig?.showRestaurantLogo !== false
  );
  const [previewCancelledMode, setPreviewCancelledMode] = useState<boolean>(false);

  // Merchant KYC Verification Profile state
  const [kycLegalName, setKycLegalName] = useState(restaurant.kycProfile?.legalBusinessName || restaurant.name || '');
  const [kycRegNum, setKycRegNum] = useState(restaurant.kycProfile?.registrationNumber || '');
  const [kycTaxNum, setKycTaxNum] = useState(restaurant.kycProfile?.taxNumber || restaurant.taxNumber || '');
  const [kycCountry, setKycCountry] = useState(restaurant.kycProfile?.country || '');
  const [kycCity, setKycCity] = useState(restaurant.kycProfile?.city || '');
  const [kycAddress, setKycAddress] = useState(restaurant.kycProfile?.address || restaurant.address || '');
  const [kycOwnerName, setKycOwnerName] = useState(restaurant.kycProfile?.ownerFullName || user.name || '');
  const [kycEmail, setKycEmail] = useState(restaurant.kycProfile?.contactEmail || restaurant.email || user.email || '');
  const [kycPhone, setKycPhone] = useState(restaurant.kycProfile?.contactPhone || restaurant.phone || '');
  const [kycBusy, setKycBusy] = useState(false);
  const [kycStatusMsg, setKycStatusMsg] = useState('');
  const [kycErrorMsg, setKycErrorMsg] = useState('');

  // Subscription Celebratory Activation Modal state
  const [subscriptionCelebration, setSubscriptionCelebration] = useState<{
    plan: (typeof SUBSCRIPTION_PLANS)[number];
    cycle: BillingCycle;
    daysRemaining: number;
    hoursRemaining: number;
  } | null>(null);
  const [printerVendorId, setPrinterVendorId] = useState<number | undefined>(
    restaurant.printerConfig?.usbVendorId
  );
  const [printerProductId, setPrinterProductId] = useState<number | undefined>(
    restaurant.printerConfig?.usbProductId
  );
  const [printerBaudRate, setPrinterBaudRate] = useState<number>(
    restaurant.printerConfig?.serialBaudRate || 9600
  );
  const [printerIpAddress, setPrinterIpAddress] = useState<string>(
    restaurant.printerConfig?.ipAddress || '192.168.1.100'
  );
  const [printerPort, setPrinterPort] = useState<number>(
    restaurant.printerConfig?.port || 9100
  );
  const [printerUseLocalBridge, setPrinterUseLocalBridge] = useState<boolean>(
    restaurant.printerConfig?.useLocalBridge !== false
  );
  const [printerBridgeUrl, setPrinterBridgeUrl] = useState<string>(
    restaurant.printerConfig?.bridgeUrl || 'http://127.0.0.1:9191'
  );
  const [bridgeStatus, setBridgeStatus] = useState<'idle' | 'checking' | 'online' | 'offline'>('idle');
  const [bridgeInfo, setBridgeInfo] = useState<string>('');
  const [tcpTestMessage, setTcpTestMessage] = useState<string>('');
  const [printLogs, setPrintLogs] = useState<
    Array<{ id: string; orderNumber: string; printerName: string; method: string; target?: string; at: string }>
  >([]);
  const [printersList, setPrintersList] = useState<PrinterConfig[]>(() =>
    Array.isArray(restaurant.printers) && restaurant.printers.length > 0
      ? restaurant.printers
      : restaurant.printerConfig
      ? [{ id: 'prt_1', isPrimary: true, categoryIds: [], ...restaurant.printerConfig }]
      : [
          {
            id: 'prt_1',
            registered: false,
            printerName: '',
            connectionType: 'network',
            paperWidth: '80mm',
            autoPrintNewOrders: false,
            autoCut: true,
            copies: 1,
            isPrimary: true,
            categoryIds: [],
            ipAddress: '192.168.1.100',
            port: 9100,
            useLocalBridge: true,
            bridgeUrl: 'http://127.0.0.1:9191',
          },
        ]
  );
  const [pairingToken, setPairingToken] = useState<string>(restaurant.printerPairingToken || '');
  const [pairingBusy, setPairingBusy] = useState(false);
  const [copiedPairingToken, setCopiedPairingToken] = useState(false);
  const [androidQrDataUrl, setAndroidQrDataUrl] = useState<string>('');
  const [printerModalOpen, setPrinterModalOpen] = useState(false);
  const [printerVideoModalOpen, setPrinterVideoModalOpen] = useState(false);
  const [supervisorVideoModalOpen, setSupervisorVideoModalOpen] = useState(false);
  const [customDomainNoticeOpen, setCustomDomainNoticeOpen] = useState(false);
  const [editingPrinterId, setEditingPrinterId] = useState<string | null>(null);
  const [modalPrinterName, setModalPrinterName] = useState('');
  const [modalConnectionType, setModalConnectionType] = useState<PrinterConnectionType>('bridge');
  const [modalDeviceTab, setModalDeviceTab] = useState<'desktop' | 'android'>('desktop');
  const [modalLanExpanded, setModalLanExpanded] = useState(false);
  const [modalIpAddress, setModalIpAddress] = useState('192.168.1.100');
  const [modalPortInput, setModalPortInput] = useState('9100');
  const [modalAutoPrint, setModalAutoPrint] = useState(true);
  const [modalOrderTypes, setModalOrderTypes] = useState<Array<'delivery' | 'pickup' | 'dine_in'>>([
    'delivery',
    'pickup',
    'dine_in',
  ]);
  const [modalPrintTrigger, setModalPrintTrigger] = useState<PrinterTriggerMode>('on_create');
  const [modalPaperWidth, setModalPaperWidth] = useState<PrinterPaperWidth>('80mm');
  const [modalCopies, setModalCopies] = useState(1);
  const [modalAutoCut, setModalAutoCut] = useState(true);
  const [modalIsDefault, setModalIsDefault] = useState(true);
  const [modalEnabled, setModalEnabled] = useState(true);
  const [modalCategoryIds, setModalCategoryIds] = useState<string[]>([]);
  const [modalHeaderNote, setModalHeaderNote] = useState('');
  const [modalFooterNote, setModalFooterNote] = useState('');
  const [modalShowHeaderNote, setModalShowHeaderNote] = useState(true);
  const [modalShowFooterNote, setModalShowFooterNote] = useState(true);
  const [modalShowRestPhone, setModalShowRestPhone] = useState(true);
  const [modalShowRestAddr, setModalShowRestAddr] = useState(true);
  const [modalShowCustPhone, setModalShowCustPhone] = useState(true);
  const [modalShowOrderBarcode, setModalShowOrderBarcode] = useState(true);
  const [modalShowItemPrices, setModalShowItemPrices] = useState(true);
  const [modalShowRestLogo, setModalShowRestLogo] = useState(true);
  const [modalTicketMode, setModalTicketMode] = useState<PrinterTicketMode>('customer');
  const [modalVendorId, setModalVendorId] = useState<number | undefined>(undefined);
  const [modalProductId, setModalProductId] = useState<number | undefined>(undefined);
  const [modalBaudRate, setModalBaudRate] = useState<number>(9600);
  const [modalTcpTestMsg, setModalTcpTestMsg] = useState('');
  const [printerBusy, setPrinterBusy] = useState(false);
  const [printingOrderId, setPrintingOrderId] = useState<string | null>(null);
  const [kitchenDepartments, setKitchenDepartments] = useState<KitchenDepartment[]>(() =>
    Array.isArray(restaurant.kitchenDepartments) ? restaurant.kitchenDepartments : []
  );
  const [kitchenDeptBusy, setKitchenDeptBusy] = useState(false);
  const [unlinkedDeptCatKeys, setUnlinkedDeptCatKeys] = useState<Record<string, boolean>>({});
  const [deptPrintingKey, setDeptPrintingKey] = useState<string | null>(null);
  const [orderDeptPrintTarget, setOrderDeptPrintTarget] = useState<Record<string, string>>({});
  const [serverPrintJobs, setServerPrintJobs] = useState<CloudPrintJob[]>([]);
  const [printJobsLoading, setPrintJobsLoading] = useState(false);
  const [reprintingJobId, setReprintingJobId] = useState<string | null>(null);
  const [deptIpTestState, setDeptIpTestState] = useState<
    Record<string, { testing?: boolean; ok?: boolean; text: string }>
  >({});
  const [releasingTableId, setReleasingTableId] = useState<string | null>(null);
  const seenOrderIdsRef = useRef<{ restId: string; ids: Set<string> } | null>(null);
  const syncedRestIdRef = useRef<string | null>(null);

  // Per-Restaurant Order Cancellation PIN (Owner Only Edit + Authorized Staff Usage)
  const [brandCancellationCode, setBrandCancellationCode] = useState<string>(
    restaurant.orderCancellationCode || '0000'
  );
  const [showBrandCancellationCode, setShowBrandCancellationCode] = useState<boolean>(false);
  const [cancelCodeBusy, setCancelCodeBusy] = useState<boolean>(false);
  const [forgotCancelCodeOpen, setForgotCancelCodeOpen] = useState<boolean>(false);
  const [oldCancelCodeInput, setOldCancelCodeInput] = useState<string>('');
  const [newCancelCodeInput, setNewCancelCodeInput] = useState<string>('');
  const [showOldCancelCode, setShowOldCancelCode] = useState<boolean>(false);
  const [showNewCancelCode, setShowNewCancelCode] = useState<boolean>(false);
  const [resetCancelCodeError, setResetCancelCodeError] = useState<string>('');

  // Order Cancellation PIN Modal + Owner/Supervisor Authorizer
  const [cancelModalOrder, setCancelModalOrder] = useState<CustomerOrder | null>(null);
  const [cancelPinInput, setCancelPinInput] = useState('');
  const [cancelAuthorizerIdx, setCancelAuthorizerIdx] = useState('0');
  const [cancelPinError, setCancelPinError] = useState('');
  const [cancelPinBusy, setCancelPinBusy] = useState(false);

  // Monthly Comprehensive Statement Month Filter (YYYY-MM)
  const [selectedReportMonth, setSelectedReportMonth] = useState<string>(() =>
    new Date().toISOString().slice(0, 7)
  );

  // Unified Incoming Queue filter + Shared Driver link copy state
  const [queueFilter, setQueueFilter] = useState<'all' | 'delivery' | 'pickup' | 'dine_in'>('all');
  const [copiedDriverUrl, setCopiedDriverUrl] = useState(false);

  // Table Reservation Cancel Reason Modal
  const [cancelResModal, setCancelResModal] = useState<TableReservation | null>(null);
  const [cancelResReason, setCancelResReason] = useState('');
  const [cancelResBusy, setCancelResBusy] = useState(false);

  // Multi-Admin Supervisors & Waiters state
  const [supName, setSupName] = useState('');
  const [supDial, setSupDial] = useState('+971');
  const [supPhoneLocal, setSupPhoneLocal] = useState('');
  const [supEmail, setSupEmail] = useState('');
  const [supPassword, setSupPassword] = useState('');
  const [showSupPassword, setShowSupPassword] = useState(false);
  const [supPerms, setSupPerms] = useState<SupervisorPermissions>({ ...DEFAULT_SUPERVISOR_PERMISSIONS });
  const [supBusy, setSupBusy] = useState(false);
  const [editingSupId, setEditingSupId] = useState<string | null>(null);
  const [editSupName, setEditSupName] = useState('');
  const [editSupPhone, setEditSupPhone] = useState('');
  const [editSupPassword, setEditSupPassword] = useState('');
  const [showEditSupPassword, setShowEditSupPassword] = useState(false);
  const [editSupPerms, setEditSupPerms] = useState<SupervisorPermissions>({ ...DEFAULT_SUPERVISOR_PERMISSIONS });
  const [editSupBusy, setEditSupBusy] = useState(false);
  const [copiedInviteId, setCopiedInviteId] = useState<string | null>(null);
  const [waiterName, setWaiterName] = useState('');
  const [waiterPhone, setWaiterPhone] = useState('');
  const [waiterBusy, setWaiterBusy] = useState(false);
  const [driverNameInput, setDriverNameInput] = useState('');
  const [driverPhoneInput, setDriverPhoneInput] = useState('');
  const [driverBusy, setDriverBusy] = useState(false);
  const [copiedIndividualDriverId, setCopiedIndividualDriverId] = useState<string | null>(null);
  const [showDriversManager, setShowDriversManager] = useState(false);

  useEffect(() => {
    setOptimisticReadAt(0);
    setDeletedNotifIds(new Set());
  }, [restaurant.id]);

  useEffect(() => {
    installAudioAutoUnlock();
  }, []);

  useEffect(() => {
    try {
      window.sessionStorage.setItem('menuplus_dash_tab', tab);
    } catch {
      // ignore storage errors
    }
  }, [tab]);

  useEffect(() => {
    if (!canAccessTab(tab)) {
      const orderPriority: DashTab[] = ['orders', 'menu', 'tables', 'overview', 'settings', 'qr', 'team', 'help'];
      const fallback = orderPriority.find((t) => canAccessTab(t)) || 'help';
      setTab(fallback);
    }
  }, [isOwner, supervisorPermissions, restaurant.id]);

  useEffect(() => {
    if (tab !== 'orders' && tab !== 'tables') return;
    const t = window.setInterval(() => setNowOrderTickMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [tab]);

  useEffect(() => {
    const t = window.setInterval(() => setNowSubTickMs(Date.now()), 15000);
    return () => window.clearInterval(t);
  }, []);

  const prevExpiredStateRef = useRef<{ restId: string; expired: boolean } | null>(null);
  useEffect(() => {
    const prev = prevExpiredStateRef.current;
    if (!prev || prev.restId !== restaurant.id) {
      prevExpiredStateRef.current = { restId: restaurant.id, expired: isExpired };
      return;
    }
    if (!prev.expired && isExpired) {
      prevExpiredStateRef.current = { restId: restaurant.id, expired: true };
      onRefresh(restaurant.id).catch(() => undefined);
    } else if (prev.expired !== isExpired) {
      prevExpiredStateRef.current = { restId: restaurant.id, expired: isExpired };
    }
  }, [isExpired, restaurant.id, onRefresh]);

  // Generate scannable QR code whenever pairingToken updates
  useEffect(() => {
    if (!pairingToken) {
      setAndroidQrDataUrl('');
      return;
    }
    const bridgeStationUrl = `${window.location.origin}/?printer_bridge=${encodeURIComponent(
      pairingToken
    )}`;
    QRCode.toDataURL(bridgeStationUrl, {
      width: 220,
      margin: 2,
      color: { dark: '#090807', light: '#FFFFFF' },
    })
      .then((url) => setAndroidQrDataUrl(url))
      .catch(() => setAndroidQrDataUrl(''));
  }, [pairingToken]);

  // Sync form inputs ONLY when switching restaurant ID — NEVER wipe active edits during 10s background poll
  useEffect(() => {
    if (restaurant.printerPairingToken && !pairingToken) {
      setPairingToken(restaurant.printerPairingToken);
    }
    if (syncedRestIdRef.current === restaurant.id) {
      return;
    }
    syncedRestIdRef.current = restaurant.id;

    setBrandName(restaurant.name);
    setBrandNameEn(restaurant.nameEn);
    setBrandBusinessType(restaurant.businessType || 'general_business');
    setBrandTagline(restaurant.tagline);
    setBrandPhone(restaurant.phone);
    setBrandWhatsapp(restaurant.whatsappNumber || restaurant.phone || '');
    setBrandEmail(restaurant.email || '');
    setBrandTaxNumber(restaurant.taxNumber || '');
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
    setBrandDeliveryFee(
      typeof restaurant.deliveryFee === 'number' && restaurant.deliveryFee > 0
        ? String(restaurant.deliveryFee)
        : '0'
    );
    setBrandFreeDelivery(
      typeof restaurant.freeDelivery === 'boolean'
        ? restaurant.freeDelivery
        : !(typeof restaurant.deliveryFee === 'number' && restaurant.deliveryFee > 0)
    );
    setAllowPickup(restaurant.allowPickup !== false);
    setAllowDineIn(restaurant.allowDineIn !== false);
    setAllowCustomerReviews(restaurant.allowCustomerReviews !== false);
    setAllowFoodQuestions(restaurant.allowFoodQuestions !== false);
    setOrderAcceptanceMode(restaurant.orderAcceptanceMode === 'auto' ? 'auto' : 'manual');
    setOrderNumberMode(restaurant.orderNumberMode === 'sequential' ? 'sequential' : 'random');
    setSocTelegram(restaurant.socialLinks?.telegram || '');
    setSocFacebook(restaurant.socialLinks?.facebook || '');
    setSocInstagram(restaurant.socialLinks?.instagram || '');
    setSocTiktok(restaurant.socialLinks?.tiktok || '');
    setSocX(restaurant.socialLinks?.x || '');
    setSocSnapchat(restaurant.socialLinks?.snapchat || '');
    setPrinterRegistered(Boolean(restaurant.printerConfig?.registered));
    setPrinterName(restaurant.printerConfig?.printerName || '');
    setPrinterConnectionType(restaurant.printerConfig?.connectionType || 'bridge');
    setPrinterPaperWidth(restaurant.printerConfig?.paperWidth || '80mm');
    setPrinterFontSize(restaurant.printerConfig?.fontSize || 'medium');
    setCashierPrintMode(
      restaurant.printerConfig?.cashierPrintMode === 'manual_click'
        ? 'manual_click'
        : restaurant.printerConfig?.cashierPrintMode === 'auto_on_accept'
        ? 'auto_on_accept'
        : restaurant.printerConfig?.printTrigger === 'manual'
        ? 'manual_click'
        : 'auto_on_accept'
    );
    setPrinterAutoPrint(Boolean(restaurant.printerConfig?.autoPrintNewOrders));
    setPrinterAutoCut(restaurant.printerConfig?.autoCut !== false);
    setPrinterCopies(restaurant.printerConfig?.copies || 1);
    setPrinterHeaderNote(restaurant.printerConfig?.headerNote || '');
    setPrinterFooterNote(restaurant.printerConfig?.footerNote || '');
    setPaperShowHeaderNote(restaurant.printerConfig?.showHeaderNote !== false);
    setPaperShowFooterNote(restaurant.printerConfig?.showFooterNote !== false);
    setPaperShowRestPhone(restaurant.printerConfig?.showRestaurantPhone !== false);
    setPaperShowRestAddr(restaurant.printerConfig?.showRestaurantAddress !== false);
    setPaperShowCustPhone(restaurant.printerConfig?.showCustomerPhone !== false);
    setPaperShowOrderBarcode(restaurant.printerConfig?.showOrderBarcode !== false);
    setPaperShowItemPrices(restaurant.printerConfig?.showItemPrices !== false);
    setPaperShowRestLogo(restaurant.printerConfig?.showRestaurantLogo !== false);
    setKycLegalName(restaurant.kycProfile?.legalBusinessName || restaurant.name || '');
    setKycRegNum(restaurant.kycProfile?.registrationNumber || '');
    setKycTaxNum(restaurant.kycProfile?.taxNumber || restaurant.taxNumber || '');
    setKycCountry(restaurant.kycProfile?.country || '');
    setKycCity(restaurant.kycProfile?.city || '');
    setKycAddress(restaurant.kycProfile?.address || restaurant.address || '');
    setKycOwnerName(restaurant.kycProfile?.ownerFullName || user.name || '');
    setKycEmail(restaurant.kycProfile?.contactEmail || restaurant.email || user.email || '');
    setKycPhone(restaurant.kycProfile?.contactPhone || restaurant.phone || '');
    setKycStatusMsg('');
    setKycErrorMsg('');
    setBrandCancellationCode(restaurant.orderCancellationCode || '0000');
    setPrinterVendorId(restaurant.printerConfig?.usbVendorId);
    setPrinterProductId(restaurant.printerConfig?.usbProductId);
    setPrinterBaudRate(restaurant.printerConfig?.serialBaudRate || 9600);
    setPrinterIpAddress(restaurant.printerConfig?.ipAddress || '192.168.1.100');
    setPrinterPort(restaurant.printerConfig?.port || 9100);
    setPrinterUseLocalBridge(restaurant.printerConfig?.useLocalBridge !== false);
    setPrinterBridgeUrl(restaurant.printerConfig?.bridgeUrl || 'http://127.0.0.1:9191');
    setPairingToken(restaurant.printerPairingToken || '');
    setPrintersList(
      Array.isArray(restaurant.printers) && restaurant.printers.length > 0
        ? restaurant.printers
        : restaurant.printerConfig
        ? [{ id: 'prt_1', isPrimary: true, categoryIds: [], ...restaurant.printerConfig }]
        : []
    );
    setKitchenDepartments(
      Array.isArray(restaurant.kitchenDepartments) ? restaurant.kitchenDepartments : []
    );
    setUnlinkedDeptCatKeys({});
  }, [restaurant, pairingToken]);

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
      const hasAutoDepts = kitchenDepartments.some((d) => d.enabled !== false && d.autoPrint !== false);
      if (
        !isTrial &&
        !isExpired &&
        freshNewOrders.length > 0 &&
        (restaurant.printerConfig?.registered || printersList.some((p) => p.registered) || hasAutoDepts)
      ) {
        const autoOrd = freshNewOrders[0];
        if (hasAutoDepts) {
          const autoTickets = buildDepartmentTicketsForOrder(
            autoOrd,
            kitchenDepartments,
            categories,
            items,
            lang,
            { mode: 'auto', includeUnassigned: true }
          );
          if (autoTickets.length > 0) {
            sendDepartmentTicketsToLocalBridge(
              autoOrd,
              { ...restaurant, printerConfig: restaurant.printerConfig },
              autoTickets,
              lang,
              {
                bridgeUrl: printerBridgeUrl,
                authToken: token,
                categories,
                queueCloudWhenOffline: false,
                printSystemFallback: false,
              }
            ).catch(() => undefined);
          }
        }
        if (restaurant.printerConfig?.registered || printersList.some((p) => p.registered)) {
          printOrderAcrossPrinters(
            autoOrd,
            { ...restaurant, printers: printersList, kitchenDepartments },
            lang,
            items,
            true,
            token,
            categories
          ).catch((err) => {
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
    }

    const prevStatusObj = prevOrderStatusMapRef.current;
    const nextStatusMap = new Map<string, OrderStatus>(orders.map((o) => [o.id, o.status]));
    let cancelledDetected = false;
    if (prevStatusObj && prevStatusObj.restId === restaurant.id) {
      for (const ord of orders) {
        const oldStatus = prevStatusObj.map.get(ord.id);
        if (oldStatus && oldStatus !== 'cancelled' && ord.status === 'cancelled') {
          cancelledDetected = true;
          break;
        }
      }
    }
    prevOrderStatusMapRef.current = { restId: restaurant.id, map: nextStatusMap };
    if (cancelledDetected && soundEnabled) {
      playOrderCancelledSound();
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
  }, [orders, reservations.length, restaurant, soundEnabled, isAr, lang, items, token, categories]);

  const currentPlan =
    SUBSCRIPTION_PLANS.find((p) => p.id === restaurant.planId) || SUBSCRIPTION_PLANS[0];
  const effectivePlanId: PlanId = isTrial ? 'starter' : restaurant.planId;
  const basePlanLimits =
    SUBSCRIPTION_PLANS.find((p) => p.id === effectivePlanId) || SUBSCRIPTION_PLANS[0];
  const effectivePlanLimits = isExpired
    ? {
        maxItems: FREE_TRIAL_LIMITS.maxItems,
        maxCategories: FREE_TRIAL_LIMITS.maxCategories,
        maxBranches: 1,
        maxTables: 0,
      }
    : isTrial
    ? FREE_TRIAL_LIMITS
    : basePlanLimits;
  const canUseTables = !isExpired && effectivePlanLimits.maxTables !== 0;
  const canUseThermalPrinter = !isTrial && !isExpired;
  const canUseMultiPrinter =
    !isTrial && !isExpired && (restaurant.planId === 'pro' || restaurant.planId === 'enterprise');
  const canUseChefFeatured =
    !isExpired && (isTrial || restaurant.planId === 'pro' || restaurant.planId === 'enterprise');
  const canUseEnterpriseAnalytics = !isTrial && !isExpired && restaurant.planId === 'enterprise';
  const isPaidEnterprise = !isTrial && !isExpired && restaurant.planId === 'enterprise';
  const canShowUpgrade = isTrial || isExpired || restaurant.planId !== 'enterprise';
  const itemsLimitReached =
    effectivePlanLimits.maxItems !== -1 && items.length >= effectivePlanLimits.maxItems;
  const categoriesLimitReached =
    effectivePlanLimits.maxCategories !== -1 && categories.length >= effectivePlanLimits.maxCategories;
  const tablesLimitReached =
    effectivePlanLimits.maxTables !== -1 && tables.length >= effectivePlanLimits.maxTables;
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
    if (guardExpired()) return;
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
  const unansweredFoodQuestionsCount = foodFaqs.filter((q) => !q.answered).length;
  const reviewsAverageScore = useMemo(() => {
    if (reviews.length === 0) return 0;
    return reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
  }, [reviews]);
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

  const cancellationAuthorizers = useMemo(() => {
    const list: { name: string; role: 'owner' | 'supervisor'; label: string }[] = [];
    const seen = new Set<string>();
    const ownerDisplay = (restaurant.ownerName || (isOwner ? user.name : '') || '').trim();
    if (ownerDisplay) {
      seen.add(`owner:${ownerDisplay.toLowerCase()}`);
      list.push({
        name: ownerDisplay,
        role: 'owner',
        label: isAr ? `المالك: ${ownerDisplay}` : `Owner: ${ownerDisplay}`,
      });
    }
    for (const sup of supervisors) {
      const nm = sup.name.trim();
      if (!nm) continue;
      const key = `sup:${nm.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({
        name: nm,
        role: 'supervisor',
        label: isAr ? `المشرف: ${nm}` : `Supervisor: ${nm}`,
      });
    }
    if (list.length === 0 && user.name.trim()) {
      list.push({
        name: user.name.trim(),
        role: isOwner ? 'owner' : 'supervisor',
        label: isAr
          ? `${isOwner ? 'المالك' : 'المشرف'}: ${user.name.trim()}`
          : `${isOwner ? 'Owner' : 'Supervisor'}: ${user.name.trim()}`,
      });
    }
    return list;
  }, [restaurant.ownerName, isOwner, user.name, supervisors, isAr]);

  const monthlyStatementStats = useMemo(
    () => computeMonthlyStatementData(selectedReportMonth, orders, payments),
    [selectedReportMonth, orders, payments]
  );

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

  const sortedCategories = useMemo(
    () =>
      [...categories].sort((a, b) => {
        const diff = (a.sortOrder || 0) - (b.sortOrder || 0);
        if (diff !== 0) return diff;
        return a.name.localeCompare(b.name);
      }),
    [categories]
  );

  const activeFreeCategoryIds = useMemo(
    () => new Set(sortedCategories.slice(0, FREE_TRIAL_LIMITS.maxCategories).map((c) => c.id)),
    [sortedCategories]
  );

  const activeFreeItemIds = useMemo(() => {
    const rankMap = new Map(
      sortedCategories.slice(0, FREE_TRIAL_LIMITS.maxCategories).map((c, idx) => [c.id, idx])
    );
    const eligible = items
      .filter((it) => it.available && rankMap.has(it.categoryId))
      .sort((a, b) => {
        const rankDiff = (rankMap.get(a.categoryId) ?? 999) - (rankMap.get(b.categoryId) ?? 999);
        if (rankDiff !== 0) return rankDiff;
        const sa = typeof a.sortOrder === 'number' && Number.isFinite(a.sortOrder) ? a.sortOrder : 999999;
        const sb = typeof b.sortOrder === 'number' && Number.isFinite(b.sortOrder) ? b.sortOrder : 999999;
        if (sa !== sb) return sa - sb;
        return (a.createdAt || '').localeCompare(b.createdAt || '');
      })
      .slice(0, FREE_TRIAL_LIMITS.maxItems);
    return new Set(eligible.map((i) => i.id));
  }, [items, sortedCategories]);

  const itemsByCategorySorted = useMemo(() => {
    const grouped = new Map<string, MenuItem[]>();
    for (const item of items) {
      const list = grouped.get(item.categoryId) || [];
      list.push(item);
      grouped.set(item.categoryId, list);
    }
    for (const [, list] of grouped) {
      list.sort((a, b) => {
        const sa = typeof a.sortOrder === 'number' && Number.isFinite(a.sortOrder) ? a.sortOrder : 999999;
        const sb = typeof b.sortOrder === 'number' && Number.isFinite(b.sortOrder) ? b.sortOrder : 999999;
        if (sa !== sb) return sa - sb;
        return (a.createdAt || '').localeCompare(b.createdAt || '');
      });
    }
    return grouped;
  }, [items]);

  const itemPositionMap = useMemo(() => {
    const posMap = new Map<string, { pos: number; total: number }>();
    for (const [, list] of itemsByCategorySorted) {
      list.forEach((it, idx) => {
        posMap.set(it.id, { pos: idx + 1, total: list.length });
      });
    }
    return posMap;
  }, [itemsByCategorySorted]);

  const filteredItems = useMemo(() => {
    const q = (searchQuery || globalSearch).trim().toLowerCase();
    const catRankMap = new Map(sortedCategories.map((c, idx) => [c.id, idx]));
    return items
      .filter((item) => {
        if (catFilter !== 'all' && item.categoryId !== catFilter) return false;
        if (!q) return true;
        return (
          item.name.toLowerCase().includes(q) ||
          item.nameEn.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const rDiff = (catRankMap.get(a.categoryId) ?? 999999) - (catRankMap.get(b.categoryId) ?? 999999);
        if (rDiff !== 0) return rDiff;
        const sa = typeof a.sortOrder === 'number' && Number.isFinite(a.sortOrder) ? a.sortOrder : 999999;
        const sb = typeof b.sortOrder === 'number' && Number.isFinite(b.sortOrder) ? b.sortOrder : 999999;
        if (sa !== sb) return sa - sb;
        return (a.createdAt || '').localeCompare(b.createdAt || '');
      });
  }, [items, sortedCategories, catFilter, searchQuery, globalSearch]);

  const filteredOrders = useMemo(() => {
    const q = (orderSearchQuery || globalSearch).trim().toLowerCase();
    if (!q) return orders;
    const normalizedNum = q.replace(/^#/, '').trim();
    return orders.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        (normalizedNum && o.orderNumber.toLowerCase().includes(normalizedNum)) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q)
    );
  }, [orders, orderSearchQuery, globalSearch]);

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
        ? 'انتهى اشتراكك — تم قفل التعديلات والطلبات والطابعات وربط POS مؤقتاً مع الحفاظ على جميع بياناتك وإعداداتك كما هي حتى تجدد الاشتراك.'
        : 'Your subscription has expired — editing, orders, printers, and POS are paused while keeping all your data and setup intact until renewal.'
    );
    setTab('billing');
    return true;
  };

  const openSettingsCard = (sec: SettingsSection) => {
    if (!canAccessTab('settings')) return;
    setTab('settings');
    setSettingsSection(sec);
    setMobileDrawerOpen(false);
  };

  const switchTab = (next: DashTab) => {
    if (!canAccessTab(next)) {
      setStatusError(isAr ? 'ليست لديك صلاحية للوصول إلى هذا القسم.' : 'You do not have permission to open this section.');
      return;
    }
    setTab(next);
    if (next === 'settings') setSettingsSection('hub');
    setMobileDrawerOpen(false);
  };

  const handleCreateRestaurant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardExpired() || !newRestName.trim()) return;
    setNewRestBusy(true);
    setStatusError('');
    try {
      const res = await createRestaurant(token, {
        name: newRestName.trim(),
        nameEn: newRestNameEn.trim() || newRestName.trim(),
        businessType: newRestBusinessType,
        currency: newRestCurrency,
        whatsappNumber: newRestWhatsapp.trim(),
        menuBgColor: newRestBg,
      });
      setAddRestOpen(false);
      setNewRestName('');
      setNewRestNameEn('');
      setNewRestWhatsapp('');
      await onSelectRestaurant(res.restaurant.id);
      const createdBiz = getBusinessLocale(res.restaurant.businessType);
      showNotice(
        isAr
          ? `تم إنشاء ${createdBiz.entitySingularAr} «${res.restaurant.name}» مع فترة تجربة 7 أيام مجانية.`
          : `Created "${res.restaurant.nameEn}" with 7-day free trial.`
      );
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : isAr ? 'تعذر إضافة النشاط.' : 'Failed to create business.');
    } finally {
      setNewRestBusy(false);
    }
  };

  const openNewItemModal = () => {
    if (guardExpired()) return;
    if (itemsLimitReached) {
      const nextPlan: PlanId = isTrial ? 'starter' : effectivePlanId === 'starter' ? 'pro' : 'enterprise';
      requestUpgrade(
        nextPlan,
        `وصلت للحد الأقصى للأصناف (${effectivePlanLimits.maxItems} صنفاً)`,
        `Dish Limit Reached (${effectivePlanLimits.maxItems})`,
        isTrial
          ? `الخطة المجانية تسمح بـ ${effectivePlanLimits.maxItems} صنفاً كحد أقصى. اشترك في الباقة الأساسية (30 صنفاً) أو الاحترافية (75 صنفاً) أو باقة الأعمال لإضافة المزيد.`
          : `أضفت ${items.length} من أصل ${effectivePlanLimits.maxItems} صنفاً متاحاً في باقتك الحالية (${currentPlan.nameAr}). قم بترقية الباقة الآن لإضافة المزيد من الأصناف.`,
        isTrial
          ? `Free Trial supports up to ${effectivePlanLimits.maxItems} dishes. Subscribe to Starter (30), Pro (75), or Enterprise (unlimited) to add more.`
          : `You have reached the ${effectivePlanLimits.maxItems}-dish limit on ${currentPlan.nameEn}. Upgrade your plan to add more dishes.`
      );
      return;
    }
    setEditingItem(null);
    setItemName('');
    setItemNameEn('');
    setItemCategoryId(sortedCategories[0]?.id || categories[0]?.id || '');
    setItemKitchenDepartmentId('');
    setItemDescription('');
    setItemDescriptionEn('');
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
    setItemSortOrder('');
    setPresetExplicitlyChosen(false);
    setDishImageUploading(false);
    setItemModalOpen(true);
  };

  const openEditItemModal = (item: MenuItem) => {
    if (guardExpired()) return;
    setEditingItem(item);
    setItemName(item.name);
    setItemNameEn(item.nameEn);
    setItemCategoryId(item.categoryId);
    setItemKitchenDepartmentId(item.kitchenDepartmentId || '');
    setItemDescription(item.description);
    setItemDescriptionEn(item.descriptionEn || '');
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
    const posInfo = itemPositionMap.get(item.id);
    setItemSortOrder(posInfo ? String(posInfo.pos) : '');
    setPresetExplicitlyChosen(false);
    setDishImageUploading(false);
    setItemModalOpen(true);
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardExpired() || !newCatName.trim()) return;
    if (categoriesLimitReached) {
      const nextPlan: PlanId = isTrial ? 'starter' : effectivePlanId === 'starter' ? 'pro' : 'enterprise';
      requestUpgrade(
        nextPlan,
        `وصلت للحد الأقصى للأقسام (${effectivePlanLimits.maxCategories} أقسام)`,
        `Category Limit Reached (${effectivePlanLimits.maxCategories})`,
        isTrial
          ? `الخطة المجانية تسمح بإضافة ${effectivePlanLimits.maxCategories} أقسام و ${effectivePlanLimits.maxItems} صنفاً كحد أقصى (تبقى محفوظة دائماً بدون حذف). اشترك في الباقة الأساسية (7 أقسام و 30 صنفاً) أو الاحترافية (9 أقسام و 75 صنفاً) أو باقة الأعمال السنوية لأقسام وأصناف بلا حدود.`
          : `أضفت ${sortedCategories.length} من أصل ${effectivePlanLimits.maxCategories} أقسام متاحة في باقتك الحالية (${currentPlan.nameAr}). قم بالترقية إلى ${
              effectivePlanId === 'starter' ? 'الباقة الاحترافية (9 أقسام) أو باقة الأعمال (بلا حدود)' : 'باقة الأعمال السنوية (أقسام وأصناف بلا حدود)'
            }.`,
        isTrial
          ? `Free Trial supports up to ${effectivePlanLimits.maxCategories} categories and ${effectivePlanLimits.maxItems} dishes. Subscribe to Starter (7 categories), Pro (9 categories), or Enterprise Annual (unlimited).`
          : `You have reached the ${effectivePlanLimits.maxCategories}-category limit on ${currentPlan.nameEn}. Upgrade to add more categories (Enterprise Annual is unlimited).`
      );
      return;
    }
    setCatBusy(true);
    setStatusError('');
    try {
      const parsedOrder = Number(newCatSortOrder);
      const sortOrderPayload =
        newCatSortOrder.trim() && Number.isFinite(parsedOrder) && parsedOrder >= 1
          ? Math.round(parsedOrder)
          : undefined;
      await createCategory(token, {
        restaurantId: restaurant.id,
        name: newCatName.trim(),
        nameEn: newCatNameEn.trim(),
        kitchenDepartmentId: newCatDeptId || null,
        sortOrder: sortOrderPayload,
      });
      setNewCatName('');
      setNewCatNameEn('');
      setNewCatDeptId('');
      setNewCatSortOrder('');
      await onRefresh(restaurant.id);
      showNotice(
        isAr
          ? 'تم حفظ القسم وترتيبه بنجاح وسيبقى محفوظاً دائماً ولن يُحذف تلقائياً أبداً.'
          : 'Category & order saved permanently.'
      );
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر إضافة القسم.');
    } finally {
      setCatBusy(false);
    }
  };

  const handleSaveCategoryEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardExpired() || !editingCatId || !editCatName.trim()) return;
    setCatBusy(true);
    setStatusError('');
    try {
      const parsedOrder = Number(editCatSortOrder);
      const sortOrderPayload =
        editCatSortOrder.trim() && Number.isFinite(parsedOrder) && parsedOrder >= 1
          ? Math.round(parsedOrder)
          : undefined;
      await updateCategory(token, editingCatId, {
        name: editCatName.trim(),
        nameEn: editCatNameEn.trim(),
        kitchenDepartmentId: editCatDeptId || null,
        sortOrder: sortOrderPayload,
      });
      setEditingCatId(null);
      setEditCatName('');
      setEditCatNameEn('');
      setEditCatDeptId('');
      setEditCatSortOrder('');
      await onRefresh(restaurant.id);
      showNotice(isAr ? 'تم حفظ تعديل القسم وترتيبه بنجاح.' : 'Category & order saved.');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر تعديل القسم.');
    } finally {
      setCatBusy(false);
    }
  };

  const handleMoveCategoryToPosition = async (catId: string, position1Based: number) => {
    if (guardExpired() || catOrderBusy || sortedCategories.length <= 1) return;
    const currentIndex = sortedCategories.findIndex((c) => c.id === catId);
    if (currentIndex === -1) return;
    const clampedTargetIndex = Math.max(
      0,
      Math.min(sortedCategories.length - 1, Math.round(position1Based) - 1)
    );
    if (clampedTargetIndex === currentIndex) return;
    const orderedIds = sortedCategories.map((c) => c.id);
    const [movedId] = orderedIds.splice(currentIndex, 1);
    orderedIds.splice(clampedTargetIndex, 0, movedId);

    setCatOrderBusy(true);
    setStatusError('');
    try {
      await reorderCategories(token, restaurant.id, orderedIds);
      await onRefresh(restaurant.id);
      const movedCat = sortedCategories.find((c) => c.id === catId);
      showNotice(
        isAr
          ? `تم حفظ ترتيب الأقسام: قسم «${movedCat?.name || ''}» أصبح رقم ${
              clampedTargetIndex + 1
            } من ${orderedIds.length} وسيظهر بهذا الترتيب للزبائن.`
          : `Saved category order: "${movedCat?.nameEn || movedCat?.name || ''}" is now #${
              clampedTargetIndex + 1
            } of ${orderedIds.length}.`
      );
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر حفظ ترتيب الأقسام.');
    } finally {
      setCatOrderBusy(false);
    }
  };

  const handleQuickCreateCategoryInModal = async () => {
    if (guardExpired() || !inlineModalCatName.trim()) return;
    if (categoriesLimitReached) {
      const nextPlan: PlanId = isTrial ? 'starter' : effectivePlanId === 'starter' ? 'pro' : 'enterprise';
      setItemModalOpen(false);
      requestUpgrade(
        nextPlan,
        `وصلت للحد الأقصى للأقسام (${effectivePlanLimits.maxCategories} أقسام)`,
        `Category Limit Reached (${effectivePlanLimits.maxCategories})`,
        isTrial
          ? `الخطة المجانية تسمح بـ ${effectivePlanLimits.maxCategories} أقسام كحد أقصى. اشترك في الباقة الأساسية (7 أقسام) أو الاحترافية (9 أقسام) أو باقة الأعمال السنوية (بلا حدود).`
          : `أضفت ${sortedCategories.length} من أصل ${effectivePlanLimits.maxCategories} أقسام في باقتك الحالية. قم بالترقية لإضافة المزيد (باقة الأعمال السنوية بلا حدود).`,
        isTrial
          ? `Free Trial supports up to ${effectivePlanLimits.maxCategories} categories. Upgrade to Starter (7), Pro (9), or Enterprise Annual (unlimited).`
          : `You have reached the ${effectivePlanLimits.maxCategories}-category limit on ${currentPlan.nameEn}. Upgrade to add more categories.`
      );
      return;
    }
    setInlineModalCatBusy(true);
    setStatusError('');
    try {
      const res = await createCategory(token, {
        restaurantId: restaurant.id,
        name: inlineModalCatName.trim(),
      });
      setInlineModalCatName('');
      setItemCategoryId(res.category.id);
      await onRefresh(restaurant.id);
      showNotice(isAr ? 'تم حفظ القسم واختياره.' : 'Category saved and selected.');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر حفظ القسم.');
    } finally {
      setInlineModalCatBusy(false);
    }
  };

  const requestDeleteCategory = (catId: string) => {
    if (guardExpired()) return;
    const found = sortedCategories.find((c) => c.id === catId) || null;
    if (found) setConfirmDeleteCat(found);
  };

  const executeDeleteCategory = async (catId: string) => {
    if (guardExpired()) return;
    setCatBusy(true);
    setStatusError('');
    try {
      await deleteCategory(token, catId);
      if (catFilter === catId) setCatFilter('all');
      if (editingCatId === catId) setEditingCatId(null);
      setConfirmDeleteCat(null);
      await onRefresh(restaurant.id);
      showNotice(isAr ? 'تم حذف القسم بناءً على تأكيدك.' : 'Category removed.');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر حذف القسم.');
    } finally {
      setCatBusy(false);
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

    const parsedOrder = Number(itemSortOrder);
    const sortOrderPayload =
      itemSortOrder.trim() && Number.isFinite(parsedOrder) && parsedOrder >= 1
        ? Math.round(parsedOrder)
        : undefined;

    try {
      if (editingItem) {
        await updateItem(token, editingItem.id, {
          categoryId: itemCategoryId,
          name: itemName.trim(),
          nameEn: itemNameEn.trim(),
          description: itemDescription.trim(),
          descriptionEn: itemDescriptionEn.trim(),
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
          kitchenDepartmentId: itemKitchenDepartmentId || null,
          sortOrder: sortOrderPayload,
        });
        showNotice(isAr ? 'تم تحديث الصنف وترتيبه بنجاح.' : 'Dish & order updated.');
      } else {
        await createItem(token, {
          restaurantId: restaurant.id,
          categoryId: itemCategoryId,
          name: itemName.trim(),
          nameEn: itemNameEn.trim(),
          description: itemDescription.trim(),
          descriptionEn: itemDescriptionEn.trim(),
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
          kitchenDepartmentId: itemKitchenDepartmentId || null,
          sortOrder: sortOrderPayload,
        });
        showNotice(isAr ? 'تمت إضافة الصنف وترتيبه داخل القسم بنجاح.' : 'Dish added & ordered in category.');
      }
      setItemModalOpen(false);
      await onRefresh(restaurant.id);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر حفظ الصنف.');
    } finally {
      setItemBusy(false);
    }
  };

  const handleMoveItemToPosition = async (item: MenuItem, position1Based: number) => {
    if (guardExpired() || itemOrderBusy) return;
    const catList = itemsByCategorySorted.get(item.categoryId) || [];
    if (catList.length <= 1) return;
    const currentIndex = catList.findIndex((i) => i.id === item.id);
    if (currentIndex === -1) return;
    const clampedTargetIndex = Math.max(0, Math.min(catList.length - 1, Math.round(position1Based) - 1));
    if (clampedTargetIndex === currentIndex) return;
    const orderedIds = catList.map((i) => i.id);
    const [movedId] = orderedIds.splice(currentIndex, 1);
    orderedIds.splice(clampedTargetIndex, 0, movedId);

    setItemOrderBusy(true);
    setStatusError('');
    try {
      await reorderItems(token, restaurant.id, item.categoryId, orderedIds);
      await onRefresh(restaurant.id);
      const cat = categories.find((c) => c.id === item.categoryId);
      showNotice(
        isAr
          ? `تم حفظ ترتيب الصنف «${item.name}» ليصبح رقم ${clampedTargetIndex + 1} من ${orderedIds.length} داخل قسم «${cat?.name || ''}».`
          : `Saved dish order: "${item.nameEn || item.name}" is now #${clampedTargetIndex + 1} of ${orderedIds.length}.`
      );
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر حفظ ترتيب الصنف.');
    } finally {
      setItemOrderBusy(false);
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

  const requestDeleteItem = (item: MenuItem) => {
    if (guardExpired()) return;
    setConfirmDeleteItemTarget(item);
  };

  const handleDeleteItem = async (itemId: string) => {
    if (guardExpired()) return;
    try {
      await deleteItem(token, itemId);
      setConfirmDeleteItemTarget(null);
      await onRefresh(restaurant.id);
      showNotice(isAr ? 'تم حذف الصنف بناءً على تأكيدك.' : 'Dish deleted.');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر حذف الصنف.');
    }
  };

  const getTableLimitUpgradeInfo = () => {
    if (isTrial) {
      return {
        plan: 'starter' as PlanId,
        currentAr: 'الفترة التجريبية المجانية (7 أيام)',
        currentEn: 'Free 7-Day Trial',
        msgAr: `وصلت للحد الأقصى للطاولات (${effectivePlanLimits.maxTables} طاولات) في الفترة التجريبية المجانية. قم بالترقية إلى الباقة الأساسية (5 طاولات) أو الاحترافية (7 طاولات) أو باقة الأعمال (طاولات غير محدودة).`,
        msgEn: `You reached the ${effectivePlanLimits.maxTables}-table limit on your Free 7-Day Trial. Upgrade to Starter (5 tables), Pro (7 tables), or Enterprise (unlimited tables).`,
        ctaAr: 'ترقية للباقة الأساسية (5 طاولات)',
        ctaEn: 'Upgrade to Starter (5 Tables)',
      };
    }
    if (restaurant.planId === 'starter') {
      return {
        plan: 'pro' as PlanId,
        currentAr: currentPlan.nameAr,
        currentEn: currentPlan.nameEn,
        msgAr: `وصلت للحد الأقصى للطاولات (${effectivePlanLimits.maxTables} طاولات) في باقتك الحالية (${currentPlan.nameAr}). قم بالترقية إلى الباقة الاحترافية (7 طاولات) أو باقة الأعمال (غير محدودة).`,
        msgEn: `You reached the ${effectivePlanLimits.maxTables}-table limit on ${currentPlan.nameEn}. Upgrade to Pro (7 tables) or Enterprise (unlimited tables).`,
        ctaAr: 'ترقية للاحترافية (7 طاولات)',
        ctaEn: 'Upgrade to Pro (7 Tables)',
      };
    }
    return {
      plan: 'enterprise' as PlanId,
      currentAr: currentPlan.nameAr,
      currentEn: currentPlan.nameEn,
      msgAr: `وصلت للحد الأقصى للطاولات (${effectivePlanLimits.maxTables} طاولات) في باقتك الحالية (${currentPlan.nameAr}). قم بالترقية إلى باقة الأعمال للحصول على طاولات غير محدودة.`,
      msgEn: `You reached the ${effectivePlanLimits.maxTables}-table limit on ${currentPlan.nameEn}. Upgrade to Enterprise for unlimited tables.`,
      ctaAr: 'ترقية لباقة الأعمال (غير محدودة)',
      ctaEn: 'Upgrade to Enterprise (Unlimited)',
    };
  };

  const handleAddTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardExpired() || !newTableNumber.trim()) return;
    if (tablesLimitReached) {
      const info = getTableLimitUpgradeInfo();
      requestUpgrade(
        info.plan,
        `وصلت للحد الأقصى للطاولات (${effectivePlanLimits.maxTables})`,
        `Table Limit Reached (${effectivePlanLimits.maxTables})`,
        info.msgAr,
        info.msgEn
      );
      return;
    }
    setTableBusy(true);
    setStatusError('');
    try {
      await createTable(token, {
        restaurantId: restaurant.id,
        tableNumber: newTableNumber.trim(),
        chairs: Math.max(1, Math.min(30, Number(newTableChairs) || 4)),
        tableType: newTableType,
        shape: newTableShape,
        notes: newTableNotes.trim(),
        imageUrl: newTableImage || undefined,
      });
      setNewTableNumber('');
      setNewTableNotes('');
      setNewTableImage('');
      await onRefresh(restaurant.id);
      showNotice(isAr ? 'تمت إضافة الطاولة ورسمها على مخطط الصالة.' : 'Table added to floor plan.');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر إضافة الطاولة.');
    } finally {
      setTableBusy(false);
    }
  };

  const handleTableStatusChange = async (tableId: string, status: TableStatus) => {
    if (guardExpired()) return;
    try {
      await updateTable(token, tableId, {
        status,
        manualOccupied: status === 'occupied',
        occupiedAt: status === 'occupied' ? new Date().toISOString() : status === 'available' ? null : undefined,
      });
      await onRefresh(restaurant.id);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر تحديث الطاولة.');
    }
  };

  const handleUpdateTableDetails = async (
    tableId: string,
    payload: Partial<{
      tableNumber: string;
      chairs: number;
      tableType: TableType;
      shape: TableShape;
      status: TableStatus;
      manualOccupied: boolean;
      occupiedAt: string | null;
      currentOrderIds: string[];
      notes: string;
    }>
  ) => {
    if (guardExpired()) return;
    setStatusError('');
    try {
      await updateTable(token, tableId, payload);
      await onRefresh(restaurant.id);
      if (payload.status === 'occupied') {
        showNotice(isAr ? 'تم فتح الطاولة (أحمر — مشغولة).' : 'Table opened (Red — Occupied).');
      } else if (payload.status === 'available') {
        showNotice(isAr ? 'تم تفريغ الطاولة (أخضر — متاحة).' : 'Table freed (Green — Available).');
      } else {
        showNotice(isAr ? 'تم تحديث بيانات الطاولة.' : 'Table updated.');
      }
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر تحديث الطاولة.');
    }
  };

  const handleSaveFloorLayout = async (
    positions: Array<{ id: string; posX: number; posY: number; shape?: TableShape }>
  ) => {
    if (guardExpired()) return;
    setStatusError('');
    try {
      await saveFloorPlanLayout(token, restaurant.id, positions);
      await onRefresh(restaurant.id);
      showNotice(isAr ? 'تم حفظ تخطيط الصالة ومواقع الطاولات بنجاح.' : 'Floor plan layout saved.');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر حفظ تخطيط الصالة.');
      throw err;
    }
  };

  const handleReleaseTableEarly = async (tableId: string) => {
    if (guardExpired()) return;
    setReleasingTableId(tableId);
    setStatusError('');
    try {
      await releaseTableEarly(token, tableId);
      await onRefresh(restaurant.id);
      showNotice(
        isAr
          ? 'تم إغلاق وتفريغ الطاولة وأصبحت متاحة (أخضر) الآن.'
          : 'Table closed & freed — now available (Green).'
      );
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر تحرير الطاولة.');
    } finally {
      setReleasingTableId(null);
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
    const targetOrder = orders.find((o) => o.id === orderId);
    if (targetOrder?.status === 'cancelled') {
      setStatusError(
        isAr
          ? 'هذا الطلب ملغى نهائياً ولا يمكن تعديله أو تحويله إلى مكتمل أو أي حالة أخرى.'
          : 'This order is permanently cancelled and cannot be modified.'
      );
      return;
    }
    if (targetOrder?.status === 'completed') {
      setStatusError(
        isAr
          ? 'هذا الطلب مكتمل نهائياً ومقفل ولا يمكن تغيير حالته.'
          : 'This order is completed and locked; its status cannot be changed.'
      );
      return;
    }
    if (status === 'cancelled') {
      if (!canCancelOrders) {
        setStatusError(isAr ? 'ليست لديك صلاحية إلغاء الطلبات.' : 'You do not have permission to cancel orders.');
        return;
      }
      if (targetOrder) {
        setCancelModalOrder(targetOrder);
        setCancelPinInput('');
        setCancelAuthorizerIdx('0');
        setCancelPinError('');
      }
      return;
    }
    try {
      const draft = driverDrafts[orderId];
      const statusRes = await updateOrderStatus(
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
      const effectiveCashierMode: CashierPrintMode =
        restaurant.printerConfig?.cashierPrintMode === 'manual_click'
          ? 'manual_click'
          : restaurant.printerConfig?.cashierPrintMode === 'auto_on_accept'
          ? 'auto_on_accept'
          : restaurant.printerConfig?.printTrigger === 'manual'
          ? 'manual_click'
          : cashierPrintMode;
      const nonCashierAutoDepts = kitchenDepartments.filter(
        (d) => d.enabled !== false && d.autoPrint !== false && !d.isCashier
      );
      const hasAutoDepts = nonCashierAutoDepts.length > 0;
      if (
        canUseThermalPrinter &&
        status === 'accepted' &&
        targetOrder &&
        targetOrder.status === 'pending' &&
        (restaurant.printerConfig?.registered || printersList.some((p) => p.registered) || hasAutoDepts)
      ) {
        // Keep kitchen department auto-dispatch (IP:9100) completely untouched
        if (hasAutoDepts) {
          const autoTickets = buildDepartmentTicketsForOrder(
            targetOrder,
            nonCashierAutoDepts,
            categories,
            items,
            lang,
            { mode: 'auto', includeUnassigned: true }
          );
          if (autoTickets.length > 0) {
            sendDepartmentTicketsToLocalBridge(
              targetOrder,
              restaurant,
              autoTickets,
              lang,
              {
                bridgeUrl: printerBridgeUrl,
                authToken: token,
                categories,
                queueCloudWhenOffline: false,
                printSystemFallback: false,
              }
            ).catch(() => undefined);
          }
        }
        // Dedicated duplicate-free Cashier print logic on manual acceptance
        if (effectiveCashierMode === 'auto_on_accept') {
          if (statusRes.cashierJobQueued) {
            // Server already queued cashier job idempotently (cashier:<orderId>) — avoid double printing
            autoPrintedCashierIdsRef.current.add(targetOrder.id);
            void refreshServerPrintJobs();
          } else if (!autoPrintedCashierIdsRef.current.has(targetOrder.id)) {
            const primaryCashierCfg =
              printersList.find((p) => p.registered && (p.isPrimary || p.ticketMode !== 'kitchen')) ||
              (restaurant.printerConfig?.registered ? restaurant.printerConfig : undefined);
            // Only print directly from browser for USB / Serial / System cashier printers
            // (network/bridge printers are handled server-side with idempotencyKey)
            if (
              primaryCashierCfg &&
              (primaryCashierCfg.connectionType === 'usb' ||
                primaryCashierCfg.connectionType === 'serial' ||
                primaryCashierCfg.connectionType === 'system')
            ) {
              autoPrintedCashierIdsRef.current.add(targetOrder.id);
              printOrderToRegisteredPrinter(
                targetOrder,
                restaurant,
                lang,
                { ...primaryCashierCfg, ticketMode: 'customer', showItemPrices: true },
                token,
                categories
              ).catch((err) => {
                autoPrintedCashierIdsRef.current.delete(targetOrder.id);
                setStatusError(
                  err instanceof Error
                    ? err.message
                    : isAr
                    ? 'تعذر إرسال فاتورة الكاشير للطابعة تلقائياً.'
                    : 'Cashier auto-print failed.'
                );
              });
            }
          }
        }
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
          : isAr
          ? 'تم تحديث حالة الطلب.'
          : 'Order status updated.'
      );
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر تحديث حالة الطلب.');
    }
  };

  const handleConfirmCancelOrderWithPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelModalOrder) return;
    if (cancelModalOrder.status === 'cancelled') {
      setCancelModalOrder(null);
      return;
    }
    const code = cancelPinInput.trim();
    if (!code) {
      setCancelPinError(isAr ? 'يرجى إدخال كود إلغاء الطلب.' : 'Please enter the cancellation code.');
      return;
    }
    const chosenAuthorizer =
      cancellationAuthorizers[Number(cancelAuthorizerIdx)] || cancellationAuthorizers[0];
    if (!chosenAuthorizer?.name) {
      setCancelPinError(
        isAr
          ? 'يرجى اختيار اسم المالك أو أحد المشرفين لتوثيق علمه بالإلغاء.'
          : 'Please select an owner or supervisor name.'
      );
      return;
    }
    setCancelPinBusy(true);
    setCancelPinError('');
    try {
      await updateOrderStatus(token, cancelModalOrder.id, 'cancelled', {
        cancellationCode: code,
        cancelledByName: chosenAuthorizer.name,
        cancelledByRole: chosenAuthorizer.role,
      });
      if (soundEnabled) {
        playOrderCancelledSound();
      }
      await onRefresh(restaurant.id);
      setCancelModalOrder(null);
      setCancelPinInput('');
      setCancelAuthorizerIdx('0');
      showNotice(
        isAr
          ? `تم إلغاء الطلب نهائياً بمعرفة ${
              chosenAuthorizer.role === 'supervisor' ? 'المشرف' : 'المالك'
            }: ${chosenAuthorizer.name}`
          : `Order permanently cancelled by ${chosenAuthorizer.name}.`
      );
    } catch (err) {
      setCancelPinError(
        err instanceof Error ? err.message : isAr ? 'كود الإلغاء غير صحيح.' : 'Invalid cancellation code.'
      );
    } finally {
      setCancelPinBusy(false);
    }
  };

  const handleSaveOrderDriver = async (order: CustomerOrder) => {
    if (guardExpired()) return;
    if (order.status === 'cancelled' || order.status === 'completed') {
      setStatusError(
        order.status === 'completed'
          ? isAr
            ? 'لا يمكن تعديل طلب مكتمل نهائياً ومقفل.'
            : 'Cannot modify a completed locked order.'
          : isAr
          ? 'لا يمكن تعديل بيانات التوصيل لطلب ملغى نهائياً.'
          : 'Cannot update driver on a cancelled order.'
      );
      return;
    }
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
    if (status === 'cancelled') {
      const target = reservations.find((r) => r.id === resId);
      if (target) {
        setCancelResModal(target);
        setCancelResReason('');
        return;
      }
    }
    try {
      await updateReservationStatus(token, resId, status);
      await onRefresh(restaurant.id);
      showNotice(isAr ? 'تم تأكيد الحجز وتحديث حالة الطاولة.' : 'Reservation confirmed.');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر تحديث حالة الحجز.');
    }
  };

  const handleConfirmCancelReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelResModal) return;
    setCancelResBusy(true);
    try {
      await updateReservationStatus(
        token,
        cancelResModal.id,
        'cancelled',
        cancelResReason.trim() || undefined
      );
      await onRefresh(restaurant.id);
      setCancelResModal(null);
      setCancelResReason('');
      showNotice(isAr ? 'تم إلغاء الحجز وتحرير الطاولة.' : 'Reservation cancelled & table freed.');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر إلغاء الحجز.');
    } finally {
      setCancelResBusy(false);
    }
  };

  const handleInviteSupervisor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner || guardExpired()) return;
    if (supervisors.length >= MAX_SUPERVISORS_PER_RESTAURANT) {
      setStatusError(
        isAr
          ? `الحد الأقصى هو ${MAX_SUPERVISORS_PER_RESTAURANT} مشرفين مع المالك.`
          : `Maximum ${MAX_SUPERVISORS_PER_RESTAURANT} supervisors allowed.`
      );
      return;
    }
    const cleanLocalPhone = supPhoneLocal.replace(/[^\d]/g, '').replace(/^0+/, '');
    if (!supName.trim() || !supEmail.trim() || cleanLocalPhone.length < 5 || supPassword.length < 6) {
      setStatusError(
        isAr
          ? 'يرجى إدخال اسم المشرف، رقم الجوال الصحيح، البريد الإلكتروني، وكلمة مرور من 6 أحرف على الأقل.'
          : 'Please enter name, valid phone, email, and a password of at least 6 characters.'
      );
      return;
    }
    setSupBusy(true);
    setStatusError('');
    try {
      await inviteSupervisor(token, {
        restaurantId: restaurant.id,
        name: supName.trim(),
        email: supEmail.trim(),
        phone: `${supDial}${cleanLocalPhone}`,
        password: supPassword,
        permissions: supPerms,
      });
      setSupName('');
      setSupPhoneLocal('');
      setSupEmail('');
      setSupPassword('');
      setShowSupPassword(false);
      setSupPerms({ ...DEFAULT_SUPERVISOR_PERMISSIONS });
      await onRefresh(restaurant.id);
      showNotice(
        isAr
          ? 'تمت إضافة المشرف وتفعيل دخوله بالبريد والرقم وكلمة المرور بنجاح.'
          : 'Supervisor added and activated successfully.'
      );
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر إضافة المشرف.');
    } finally {
      setSupBusy(false);
    }
  };

  const handleStartEditSupervisor = (sup: RestaurantSupervisor) => {
    setEditingSupId(sup.id);
    setEditSupName(sup.name);
    setEditSupPhone(sup.phone || '');
    setEditSupPassword('');
    setShowEditSupPassword(false);
    setEditSupPerms({
      ...DEFAULT_SUPERVISOR_PERMISSIONS,
      ...(sup.permissions || {}),
    });
  };

  const handleSaveSupervisorEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner || !editingSupId || guardExpired()) return;
    if (!editSupName.trim() || !editSupPhone.trim()) {
      setStatusError(isAr ? 'الاسم ورقم الهاتف مطلوبان.' : 'Name and phone are required.');
      return;
    }
    if (editSupPassword && editSupPassword.length < 6) {
      setStatusError(
        isAr ? 'كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل.' : 'New password must be at least 6 characters.'
      );
      return;
    }
    setEditSupBusy(true);
    setStatusError('');
    try {
      await updateSupervisor(token, editingSupId, {
        name: editSupName.trim(),
        phone: editSupPhone.trim(),
        ...(editSupPassword ? { password: editSupPassword } : {}),
        permissions: editSupPerms,
      });
      setEditingSupId(null);
      setEditSupPassword('');
      await onRefresh(restaurant.id);
      showNotice(isAr ? 'تم حفظ صلاحيات وبيانات المشرف بنجاح.' : 'Supervisor permissions updated.');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر تحديث بيانات المشرف.');
    } finally {
      setEditSupBusy(false);
    }
  };

  const handleRemoveSupervisor = async (supId: string) => {
    if (!isOwner || guardExpired()) return;
    setStatusError('');
    try {
      await removeSupervisor(token, supId);
      if (editingSupId === supId) setEditingSupId(null);
      await onRefresh(restaurant.id);
      showNotice(isAr ? `تمت إزالة المشرف من ${biz.entitySingularAr}.` : 'Supervisor removed.');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر إزالة المشرف.');
    }
  };

  const handleAddWaiter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardExpired() || !waiterName.trim() || !waiterPhone.trim()) return;
    setWaiterBusy(true);
    setStatusError('');
    try {
      const res = await createWaiter(token, {
        restaurantId: restaurant.id,
        name: waiterName.trim(),
        phone: waiterPhone.trim(),
      });
      setWaiterName('');
      setWaiterPhone('');
      await onRefresh(restaurant.id);
      showNotice(
        isAr
          ? `تمت إضافة الويتر بكود (${res.waiter.waiterCode}) بنجاح.`
          : `Waiter added with code ${res.waiter.waiterCode}.`
      );
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر إضافة الويتر.');
    } finally {
      setWaiterBusy(false);
    }
  };

  const handleDeleteWaiter = async (waiterId: string) => {
    if (guardExpired()) return;
    setStatusError('');
    try {
      await deleteWaiter(token, waiterId);
      await onRefresh(restaurant.id);
      showNotice(isAr ? 'تم حذف الويتر.' : 'Waiter removed.');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر حذف الويتر.');
    }
  };

  const handleAddDriver = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardExpired() || !driverNameInput.trim() || !driverPhoneInput.trim()) return;
    setDriverBusy(true);
    setStatusError('');
    try {
      const res = await createDriver(token, {
        restaurantId: restaurant.id,
        name: driverNameInput.trim(),
        phone: driverPhoneInput.trim(),
      });
      setDriverNameInput('');
      setDriverPhoneInput('');
      await onRefresh(restaurant.id);
      showNotice(
        isAr
          ? `تم حفظ مندوب التوصيل (${res.driver.name}) بنجاح.`
          : `Courier (${res.driver.name}) saved.`
      );
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر إضافة مندوب التوصيل.');
    } finally {
      setDriverBusy(false);
    }
  };

  const handleDeleteDriver = async (driverId: string) => {
    if (guardExpired()) return;
    setStatusError('');
    try {
      await deleteDriver(token, driverId);
      await onRefresh(restaurant.id);
      showNotice(isAr ? 'تم حذف مندوب التوصيل.' : 'Courier removed.');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر حذف مندوب التوصيل.');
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
        businessType: brandBusinessType,
        tagline: brandTagline.trim(),
        phone: brandPhone.trim() || brandWhatsapp.trim(),
        whatsappNumber: brandWhatsapp.trim(),
        email: brandEmail.trim(),
        taxNumber: brandTaxNumber.trim(),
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
        deliveryFee: Math.max(0, Number.parseFloat(brandDeliveryFee) || 0),
        freeDelivery: brandFreeDelivery,
        allowPickup,
        allowDineIn,
        allowCustomerReviews,
        allowFoodQuestions,
        orderAcceptanceMode,
        orderNumberMode,
        ...(isOwner
          ? { orderCancellationCode: brandCancellationCode.trim() || '0000' }
          : {}),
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
      const nextBiz = getBusinessLocale(brandBusinessType);
      showNotice(
        isAr
          ? `تم حفظ إعدادات ${nextBiz.entitySingularAr} والمظهر بنجاح.`
          : `${nextBiz.entitySingularEn} settings saved.`
      );
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر حفظ الإعدادات.');
    } finally {
      setBrandBusy(false);
    }
  };

  const handleReplyToReview = async (reviewId: string) => {
    if (guardExpired()) return;
    setReviewBusyId(reviewId);
    setStatusError('');
    try {
      await updateRestaurantReview(token, restaurant.id, reviewId, {
        ownerReply: (reviewReplyDrafts[reviewId] ?? '').trim(),
      });
      await onRefresh(restaurant.id);
      showNotice(isAr ? `تم حفظ رد ${biz.entitySingularAr} على التقييم.` : 'Review reply saved.');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر حفظ الرد.');
    } finally {
      setReviewBusyId(null);
    }
  };

  const handleToggleReviewVisibility = async (rv: CustomerReview) => {
    if (guardExpired()) return;
    setReviewBusyId(rv.id);
    setStatusError('');
    try {
      await updateRestaurantReview(token, restaurant.id, rv.id, { visible: !rv.visible });
      await onRefresh(restaurant.id);
      showNotice(
        rv.visible
          ? isAr
            ? `تم إخفاء التقييم من ${biz.menuNounAr} العام.`
            : `Review hidden from public ${biz.menuNounEn.toLowerCase()}.`
          : isAr
          ? `تم إظهار التقييم في ${biz.menuNounAr} العام.`
          : `Review shown on public ${biz.menuNounEn.toLowerCase()}.`
      );
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر تحديث التقييم.');
    } finally {
      setReviewBusyId(null);
    }
  };

  const handleDeleteReview = async (reviewId: string) => {
    if (guardExpired()) return;
    setReviewBusyId(reviewId);
    setStatusError('');
    try {
      await deleteRestaurantReview(token, restaurant.id, reviewId);
      await onRefresh(restaurant.id);
      showNotice(isAr ? 'تم حذف التقييم.' : 'Review deleted.');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر حذف التقييم.');
    } finally {
      setReviewBusyId(null);
    }
  };

  const handleCreateOwnerFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardExpired()) return;
    setFaqCreateBusy(true);
    setStatusError('');
    try {
      await createRestaurantFaq(token, restaurant.id, {
        question: faqQuestionInput.trim(),
        answer: faqAnswerInput.trim(),
      });
      setFaqQuestionInput('');
      setFaqAnswerInput('');
      await onRefresh(restaurant.id);
      showNotice(isAr ? `تمت إضافة السؤال الشائع ونشره أسفل ${biz.menuNounAr}.` : 'FAQ published.');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر إضافة السؤال.');
    } finally {
      setFaqCreateBusy(false);
    }
  };

  const handleSaveFaqAnswer = async (faqId: string, overrideAnswer?: string) => {
    if (guardExpired()) return;
    const answerText = (overrideAnswer ?? faqAnswerDrafts[faqId] ?? '').trim();
    if (!answerText) {
      setStatusError(isAr ? 'يرجى كتابة الإجابة قبل الحفظ.' : 'Please enter an answer first.');
      return;
    }
    setFaqBusyId(faqId);
    setStatusError('');
    try {
      await updateRestaurantFaq(token, restaurant.id, faqId, { answer: answerText, visible: true });
      await onRefresh(restaurant.id);
      showNotice(isAr ? `تم حفظ الإجابة ونشرها أسفل ${biz.menuNounAr}.` : 'FAQ answer saved and published.');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر حفظ الإجابة.');
    } finally {
      setFaqBusyId(null);
    }
  };

  const handleToggleFaqVisibility = async (fq: FoodFaqItem) => {
    if (guardExpired()) return;
    setFaqBusyId(fq.id);
    setStatusError('');
    try {
      await updateRestaurantFaq(token, restaurant.id, fq.id, { visible: !fq.visible });
      await onRefresh(restaurant.id);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر تحديث الحالة.');
    } finally {
      setFaqBusyId(null);
    }
  };

  const handleDeleteFaq = async (faqId: string) => {
    if (guardExpired()) return;
    setFaqBusyId(faqId);
    setStatusError('');
    try {
      await deleteRestaurantFaq(token, restaurant.id, faqId);
      await onRefresh(restaurant.id);
      showNotice(isAr ? 'تم حذف السؤال.' : 'FAQ removed.');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر حذف السؤال.');
    } finally {
      setFaqBusyId(null);
    }
  };

  const handleSaveOrderCancellationCode = async () => {
    if (!isOwner || guardExpired()) return;
    const clean = brandCancellationCode.trim();
    if (clean.length < 3 || clean.length > 16) {
      setStatusError(
        isAr
          ? 'كود إلغاء الطلبات يجب أن يتكون من 3 إلى 16 خانات.'
          : 'Cancellation code must be 3–16 characters.'
      );
      return;
    }
    setCancelCodeBusy(true);
    setStatusError('');
    try {
      await updateRestaurant(token, restaurant.id, { orderCancellationCode: clean });
      await onRefresh(restaurant.id);
      showNotice(
        isAr
          ? `تم حفظ كود إلغاء الطلبات الخاص بـ${biz.entitySingularAr} بنجاح.`
          : `${biz.entitySingularEn} cancellation PIN updated.`
      );
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر حفظ كود الإلغاء.');
    } finally {
      setCancelCodeBusy(false);
    }
  };

  const handleOpenForgotCancelCode = () => {
    setOldCancelCodeInput('');
    setNewCancelCodeInput('');
    setShowOldCancelCode(false);
    setShowNewCancelCode(false);
    setResetCancelCodeError('');
    setForgotCancelCodeOpen(true);
  };

  const handleResetOrderCancellationCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner || guardExpired()) return;
    const oldClean = oldCancelCodeInput.trim();
    const newClean = newCancelCodeInput.trim();
    if (!oldClean || newClean.length < 3 || newClean.length > 16) {
      setResetCancelCodeError(
        isAr
          ? 'يرجى إدخال الكود القديم والكود الجديد (من 3 إلى 16 خانة).'
          : 'Enter the old PIN and a new PIN (3–16 characters).'
      );
      return;
    }
    setCancelCodeBusy(true);
    setResetCancelCodeError('');
    try {
      const res = await changeOrderCancellationCode(token, restaurant.id, oldClean, newClean);
      setBrandCancellationCode(res.restaurant.orderCancellationCode || newClean);
      setForgotCancelCodeOpen(false);
      await onRefresh(restaurant.id);
      showNotice(
        isAr
          ? 'تم التحقق من الكود القديم وتحديث كود إلغاء الطلبات الجديد بنجاح.'
          : 'Old PIN verified and new cancellation PIN saved.'
      );
    } catch (err) {
      setResetCancelCodeError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'كود الإلغاء القديم غير صحيح أو تعذر التحديث.'
          : 'Old PIN incorrect or update failed.'
      );
    } finally {
      setCancelCodeBusy(false);
    }
  };

  const buildBasePrintersForSave = (nextMode?: CashierPrintMode): PrinterConfig[] => {
    const modeToUse = nextMode || cashierPrintMode;
    const baseList: PrinterConfig[] =
      printersList.length > 0
        ? printersList
        : [
            {
              id: 'prt_1',
              registered: Boolean(restaurant.printerConfig?.registered),
              printerName: printerName || (isAr ? 'طابعة الكاشير الحرارية' : 'POS Thermal Printer'),
              connectionType: printerConnectionType || 'bridge',
              paperWidth: printerPaperWidth || '80mm',
              fontSize: printerFontSize,
              autoPrintNewOrders: modeToUse === 'auto_on_accept',
              autoCut: printerAutoCut,
              copies: printerCopies || 1,
              isPrimary: true,
              categoryIds: [],
              orderTypes: ['delivery', 'pickup', 'dine_in'],
              printTrigger: modeToUse === 'manual_click' ? 'manual' : 'on_accept',
              cashierPrintMode: modeToUse,
            },
          ];
    return baseList;
  };

  const handleSaveCashierPrintMode = async (mode: CashierPrintMode) => {
    setCashierPrintMode(mode);
    if (guardExpired()) return;
    if (!canUseThermalPrinter) return;
    setPrinterBusy(true);
    setStatusError('');
    try {
      const baseList = buildBasePrintersForSave(mode);
      const primaryIdx = Math.max(
        0,
        baseList.findIndex((p) => p.isPrimary)
      );
      const nextPrinters = baseList.map((p, idx) =>
        idx === primaryIdx
          ? {
              ...p,
              cashierPrintMode: mode,
              printTrigger: mode === 'manual_click' ? ('manual' as const) : ('on_accept' as const),
              autoPrintNewOrders: mode === 'auto_on_accept',
            }
          : p
      );
      const primaryPrinter = nextPrinters[primaryIdx];
      await updateRestaurant(token, restaurant.id, {
        printerConfig: primaryPrinter,
        printers: nextPrinters,
      });
      setPrintersList(nextPrinters);
      await onRefresh(restaurant.id);
      showNotice(
        mode === 'auto_on_accept'
          ? isAr
            ? 'تم تفعيل الطباعة الفورية للكاشير عند قبول الطلب (يدوي أو آلي).'
            : 'Enabled instant Cashier printing on order accept (manual or auto).'
          : isAr
          ? 'تم تفعيل الطباعة اليدوية بالنقر للكاشير (Click to Print).'
          : 'Enabled manual Click-to-Print mode for Cashier.'
      );
    } catch (err) {
      setStatusError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر حفظ وضع طباعة الكاشير.'
          : 'Failed to save cashier print mode.'
      );
    } finally {
      setPrinterBusy(false);
    }
  };

  const handleSavePaperProperties = async () => {
    if (guardExpired()) return;
    setPrinterBusy(true);
    setStatusError('');
    try {
      const baseList = buildBasePrintersForSave();
      const primaryIdx = Math.max(
        0,
        baseList.findIndex((p) => p.isPrimary)
      );
      const nextPrinters = baseList.map((p, idx) =>
        idx === primaryIdx
          ? {
              ...p,
              paperWidth: printerPaperWidth || p.paperWidth || '80mm',
              fontSize: printerFontSize,
              cashierPrintMode,
              printTrigger:
                cashierPrintMode === 'manual_click' ? ('manual' as const) : ('on_accept' as const),
              autoPrintNewOrders: cashierPrintMode === 'auto_on_accept',
              headerNote: printerHeaderNote.trim(),
              footerNote: printerFooterNote.trim(),
              showHeaderNote: paperShowHeaderNote,
              showFooterNote: paperShowFooterNote,
              showRestaurantPhone: paperShowRestPhone,
              showRestaurantAddress: paperShowRestAddr,
              showCustomerPhone: paperShowCustPhone,
              showOrderBarcode: paperShowOrderBarcode,
              showItemPrices: paperShowItemPrices,
              showRestaurantLogo: paperShowRestLogo,
            }
          : { ...p, fontSize: printerFontSize }
      );
      const primaryPrinter = nextPrinters[primaryIdx];
      await updateRestaurant(token, restaurant.id, {
        printerConfig: primaryPrinter,
        printers: nextPrinters,
      });
      setPrintersList(nextPrinters);
      await onRefresh(restaurant.id);
      showNotice(
        isAr
          ? 'تم حفظ خصائص ومحتوى ورقة الفاتورة بنجاح.'
          : 'Receipt paper properties saved.'
      );
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : isAr ? 'تعذر حفظ خصائص الورقة.' : 'Failed to save paper settings.'
      );
    } finally {
      setPrinterBusy(false);
    }
  };

  const handleEnsurePairingToken = async (rotate = false) => {
    setPairingBusy(true);
    setStatusError('');
    try {
      const res = await generatePrinterPairingToken(token, restaurant.id, rotate);
      setPairingToken(res.pairingToken);
      await onRefresh(restaurant.id);
      showNotice(
        rotate
          ? isAr
            ? 'تم توليد رمز ربط جديد بنجاح.'
            : 'New pairing token generated.'
          : isAr
          ? 'تم إنشاء رمز الربط بنجاح.'
          : 'Pairing token created.'
      );
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر إنشاء رمز الربط.');
    } finally {
      setPairingBusy(false);
    }
  };

  const handleCopyPairingToken = async () => {
    if (!pairingToken) return;
    try {
      await navigator.clipboard.writeText(pairingToken);
      setCopiedPairingToken(true);
      setTimeout(() => setCopiedPairingToken(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const openAddPrinterModal = () => {
    if (!canUseThermalPrinter) {
      requestUpgrade(
        'starter',
        isTrial ? 'الطابعات مفعّلة للمشتركين فقط' : 'انتهت الفترة التجريبية — اشترك لفتح الطابعات',
        isTrial ? 'Printers Unlocked on Paid Plans' : 'Trial Ended — Subscribe for Printers',
        'تسجيل الطابعات والطباعة الحرارية مقفل في التجربة المجانية. اشترك في أي باقة ($9.99 الأساسية لطابعة واحدة، أو $14.99 / $19.99 لتعدد الطابعات وأقسام المطبخ) لتفعيلها فوراً.',
        'Printer registration & thermal receipts are locked on Free Trial. Subscribe to any paid plan ($9.99 Starter, $14.99 Pro, or $19.99 Enterprise) to unlock immediately.'
      );
      return;
    }
    const configuredPrinters = printersList.filter(
      (p) => Boolean(p.registered) || Boolean(p.printerName && p.printerName.trim())
    );
    if (!canUseMultiPrinter && configuredPrinters.length >= 1) {
      requestUpgrade(
        'pro',
        'تعدد الطابعات للباقة الاحترافية والأعمال',
        'Multi-Printer Routing Requires Pro',
        'الخطة المجانية والباقة الأساسية ($9.99) تدعمان طابعة كاشير واحدة. قم بالترقية للباقة الاحترافية ($14.99) لإضافة طابعات أقسام متعددة.',
        'Free Trial & Starter support 1 primary printer. Upgrade to Pro ($14.99) to add multiple department printers.'
      );
      return;
    }
    if (
      printersList.length === 1 &&
      !printersList[0].registered &&
      !printersList[0].printerName?.trim()
    ) {
      openEditPrinterModal(printersList[0]);
      return;
    }
    setEditingPrinterId(null);
    setModalPrinterName('');
    setModalConnectionType('bridge');
    setModalDeviceTab('desktop');
    setModalLanExpanded(false);
    setModalIpAddress('192.168.1.100');
    setModalPortInput('9100');
    setModalAutoPrint(true);
    setModalOrderTypes(['delivery', 'pickup', 'dine_in']);
    setModalPrintTrigger('on_create');
    setModalPaperWidth('80mm');
    setModalCopies(1);
    setModalAutoCut(true);
    setModalIsDefault(configuredPrinters.length === 0);
    setModalEnabled(true);
    setModalCategoryIds([]);
    setModalHeaderNote(printerHeaderNote || '');
    setModalFooterNote(printerFooterNote || '');
    setModalShowHeaderNote(paperShowHeaderNote);
    setModalShowFooterNote(paperShowFooterNote);
    setModalShowRestPhone(paperShowRestPhone);
    setModalShowRestAddr(paperShowRestAddr);
    setModalShowCustPhone(paperShowCustPhone);
    setModalShowOrderBarcode(paperShowOrderBarcode);
    setModalShowItemPrices(paperShowItemPrices);
    setModalShowRestLogo(paperShowRestLogo);
    setModalTicketMode(paperShowItemPrices === false ? 'kitchen' : 'customer');
    setModalVendorId(undefined);
    setModalProductId(undefined);
    setModalBaudRate(9600);
    setModalTcpTestMsg('');
    setPrinterModalOpen(true);
  };

  const openEditPrinterModal = (p: PrinterConfig) => {
    setEditingPrinterId(p.id || 'prt_1');
    setModalPrinterName(p.printerName || '');
    setModalConnectionType(p.connectionType || 'bridge');
    setModalDeviceTab('desktop');
    setModalLanExpanded(Boolean(p.ipAddress));
    setModalIpAddress(p.ipAddress || '192.168.1.100');
    setModalPortInput(String(p.port || 9100));
    setModalAutoPrint(p.autoPrintNewOrders !== false);
    setModalOrderTypes(
      Array.isArray(p.orderTypes) && p.orderTypes.length > 0
        ? p.orderTypes
        : ['delivery', 'pickup', 'dine_in']
    );
    setModalPrintTrigger(p.printTrigger || 'on_create');
    setModalPaperWidth(p.paperWidth || '80mm');
    setModalCopies(p.copies || 1);
    setModalAutoCut(p.autoCut !== false);
    setModalIsDefault(Boolean(p.isPrimary));
    setModalEnabled(p.registered !== false);
    setModalCategoryIds(Array.isArray(p.categoryIds) ? p.categoryIds : []);
    setModalHeaderNote(p.headerNote || '');
    setModalFooterNote(p.footerNote || '');
    setModalShowHeaderNote(p.showHeaderNote !== false);
    setModalShowFooterNote(p.showFooterNote !== false);
    setModalShowRestPhone(p.showRestaurantPhone !== false);
    setModalShowRestAddr(p.showRestaurantAddress !== false);
    setModalShowCustPhone(p.showCustomerPhone !== false);
    setModalShowOrderBarcode(p.showOrderBarcode !== false);
    setModalShowItemPrices(p.showItemPrices !== false);
    setModalShowRestLogo(p.showRestaurantLogo !== false);
    setModalTicketMode(
      p.ticketMode === 'kitchen' || p.showItemPrices === false ? 'kitchen' : 'customer'
    );
    setModalVendorId(p.usbVendorId);
    setModalProductId(p.usbProductId);
    setModalBaudRate(p.serialBaudRate || 9600);
    setModalTcpTestMsg('');
    setPrinterModalOpen(true);
  };

  const handleCheckLocalBridge = async () => {
    setBridgeStatus('checking');
    setBridgeInfo('');
    const st = await checkLocalBridgeStatus(printerBridgeUrl);
    if (st.online) {
      setBridgeStatus('online');
      setBridgeInfo(`${st.platform || 'Local Bridge'} v${st.version || '2.0'}`);
    } else {
      setBridgeStatus('offline');
      setBridgeInfo(
        isAr
          ? 'غير مشغّل محلياً — حمّل ملف ويندوز/ماك وشغّله على جهاز الكاشير.'
          : 'Not running locally yet — download & launch the bridge script.'
      );
    }
  };

  const handleTestModalTcp = async (ipOverride?: string, portOverride?: number) => {
    const ip = (ipOverride ?? modalIpAddress).trim();
    const portNum = Math.max(1, Math.min(65535, portOverride ?? (Number(modalPortInput) || 9100)));
    if (!ip) {
      setModalTcpTestMsg(isAr ? 'أدخل عنوان IP للطابعة أولاً.' : 'Enter printer IP first.');
      return;
    }
    setPrinterBusy(true);
    setModalTcpTestMsg('');
    try {
      const res = await testNetworkPrinter(token, { ipAddress: ip, port: portNum });
      setModalTcpTestMsg(
        isAr
          ? `اتصال ناجح بالطابعة ${res.ip}:${res.port} (${res.latencyMs}ms)`
          : `Connected to ${res.ip}:${res.port} (${res.latencyMs}ms)`
      );
    } catch (err) {
      setModalTcpTestMsg(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر الوصول للمنفذ مباشرة من السحابة — استخدم برنامج الطباعة Menu Plus على جهاز المحل ليعمل داخل شبكة LAN فوراً.'
          : 'Cloud cannot reach private LAN IP directly — run Menu Plus Print Bridge on the shop PC.'
      );
    } finally {
      setPrinterBusy(false);
    }
  };

  const buildModalPrinterObject = (): PrinterConfig => {
    const parsedPort = Math.max(1, Math.min(65535, Number(modalPortInput) || 9100));
    const useIp =
      modalConnectionType === 'network' || (modalConnectionType === 'bridge' && modalLanExpanded);
    return {
      id: editingPrinterId || `prt_${Date.now().toString(36)}`,
      registered: modalEnabled,
      printerName:
        modalPrinterName.trim() || (isAr ? 'طابعة الكاشير الحرارية' : 'POS Thermal Printer'),
      connectionType: modalConnectionType,
      paperWidth: modalPaperWidth,
      fontSize: printerFontSize,
      autoPrintNewOrders: modalAutoPrint,
      autoCut: modalAutoCut,
      copies: Math.max(1, Math.min(5, Number(modalCopies) || 1)),
      isPrimary: modalIsDefault,
      categoryIds: modalCategoryIds,
      orderTypes:
        modalOrderTypes.length > 0 ? modalOrderTypes : ['delivery', 'pickup', 'dine_in'],
      printTrigger: modalIsDefault
        ? cashierPrintMode === 'manual_click'
          ? 'manual'
          : 'on_accept'
        : modalPrintTrigger,
      cashierPrintMode: modalIsDefault ? cashierPrintMode : undefined,
      headerNote: modalHeaderNote.trim(),
      footerNote: modalFooterNote.trim(),
      showHeaderNote: modalShowHeaderNote,
      showFooterNote: modalShowFooterNote,
      showRestaurantPhone: modalShowRestPhone,
      showRestaurantAddress: modalShowRestAddr,
      showCustomerPhone: modalShowCustPhone,
      showOrderBarcode: modalShowOrderBarcode,
      showItemPrices: modalTicketMode === 'kitchen' ? false : modalShowItemPrices,
      showRestaurantLogo: modalShowRestLogo,
      ticketMode: modalTicketMode,
      ipAddress: useIp ? modalIpAddress.trim() : '',
      port: parsedPort,
      useLocalBridge: modalConnectionType === 'bridge' || modalConnectionType === 'network',
      bridgeUrl: printerBridgeUrl || 'http://127.0.0.1:9191',
      usbVendorId: modalVendorId,
      usbProductId: modalProductId,
      serialBaudRate: modalBaudRate,
    };
  };

  const handleSavePrinterModal = async () => {
    if (guardExpired()) return;
    setPrinterBusy(true);
    setStatusError('');
    try {
      const savedPrinter = buildModalPrinterObject();
      if (savedPrinter.connectionType === 'bridge' && !pairingToken) {
        try {
          const pRes = await generatePrinterPairingToken(token, restaurant.id, false);
          setPairingToken(pRes.pairingToken);
        } catch {
          // non-blocking
        }
      }

      let nextPrinters: PrinterConfig[];
      const existing = printersList.filter((p) => p.id !== savedPrinter.id);
      if (savedPrinter.isPrimary) {
        nextPrinters = [
          savedPrinter,
          ...existing.map((p) => ({ ...p, isPrimary: false })),
        ];
      } else if (existing.length === 0) {
        nextPrinters = [{ ...savedPrinter, isPrimary: true }];
      } else {
        if (!existing.some((p) => p.isPrimary)) {
          existing[0] = { ...existing[0], isPrimary: true };
        }
        nextPrinters = [...existing, savedPrinter];
      }

      const primaryPrinter = nextPrinters.find((p) => p.isPrimary) || nextPrinters[0];

      await updateRestaurant(token, restaurant.id, {
        printerConfig: primaryPrinter,
        printers: nextPrinters,
      });

      setPrintersList(nextPrinters);
      setPrinterRegistered(Boolean(primaryPrinter.registered));
      setPrinterName(primaryPrinter.printerName || '');
      setPrinterConnectionType(primaryPrinter.connectionType || 'bridge');
      setPrinterPaperWidth(primaryPrinter.paperWidth || '80mm');
      setPrinterAutoPrint(Boolean(primaryPrinter.autoPrintNewOrders));
      setPrinterAutoCut(primaryPrinter.autoCut !== false);
      setPrinterCopies(primaryPrinter.copies || 1);
      setPrinterHeaderNote(primaryPrinter.headerNote || '');
      setPrinterFooterNote(primaryPrinter.footerNote || '');
      setPaperShowHeaderNote(primaryPrinter.showHeaderNote !== false);
      setPaperShowFooterNote(primaryPrinter.showFooterNote !== false);
      setPaperShowRestPhone(primaryPrinter.showRestaurantPhone !== false);
      setPaperShowRestAddr(primaryPrinter.showRestaurantAddress !== false);
      setPaperShowCustPhone(primaryPrinter.showCustomerPhone !== false);
      setPaperShowOrderBarcode(primaryPrinter.showOrderBarcode !== false);
      setPaperShowItemPrices(primaryPrinter.showItemPrices !== false);
      setPaperShowRestLogo(primaryPrinter.showRestaurantLogo !== false);
      setPrinterIpAddress(primaryPrinter.ipAddress || '192.168.1.100');
      setPrinterPort(primaryPrinter.port || 9100);
      setPrinterModalOpen(false);
      await onRefresh(restaurant.id);
      showNotice(
        isAr
          ? `تم حفظ الطابعة «${savedPrinter.printerName}» بنجاح.`
          : `Printer "${savedPrinter.printerName}" saved.`
      );
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : isAr ? 'تعذر حفظ الطابعة.' : 'Failed to save printer.'
      );
    } finally {
      setPrinterBusy(false);
    }
  };

  const handleDeletePrinterById = async (printerId: string) => {
    if (guardExpired()) return;
    setPrinterBusy(true);
    setStatusError('');
    try {
      const remaining = printersList.filter((p) => p.id !== printerId);
      if (remaining.length > 0 && !remaining.some((p) => p.isPrimary)) {
        remaining[0] = { ...remaining[0], isPrimary: true };
      }
      const fallbackCfg: PrinterConfig = remaining[0] || {
        id: 'prt_1',
        registered: false,
        printerName: '',
        connectionType: 'bridge',
        paperWidth: '80mm',
        fontSize: printerFontSize,
        autoPrintNewOrders: false,
        autoCut: true,
        copies: 1,
        isPrimary: true,
        categoryIds: [],
        orderTypes: ['delivery', 'pickup', 'dine_in'],
        printTrigger: cashierPrintMode === 'manual_click' ? 'manual' : 'on_accept',
        cashierPrintMode,
      };
      await updateRestaurant(token, restaurant.id, {
        printerConfig: fallbackCfg,
        printers: remaining,
      });
      setPrintersList(remaining);
      await onRefresh(restaurant.id);
      showNotice(isAr ? 'تم حذف الطابعة بنجاح.' : 'Printer deleted.');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'تعذر حذف الطابعة.');
    } finally {
      setPrinterBusy(false);
    }
  };

  const handlePairUsbInModal = async () => {
    setPrinterBusy(true);
    setStatusError('');
    try {
      const info = await pairUsbThermalPrinter();
      if (!modalPrinterName.trim()) setModalPrinterName(info.printerName);
      setModalVendorId(info.vendorId);
      setModalProductId(info.productId);
      setModalConnectionType('usb');
      showNotice(isAr ? `تم اختيار طابعة USB: ${info.printerName}` : `Paired USB: ${info.printerName}`);
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : isAr ? 'لم يتم اختيار طابعة USB.' : 'USB pairing failed.'
      );
    } finally {
      setPrinterBusy(false);
    }
  };

  const handlePairSerialInModal = async () => {
    setPrinterBusy(true);
    setStatusError('');
    try {
      const info = await pairSerialThermalPrinter();
      if (!modalPrinterName.trim()) setModalPrinterName(info.printerName);
      setModalConnectionType('serial');
      showNotice(isAr ? `تم اختيار المنفذ: ${info.printerName}` : `Paired Serial: ${info.printerName}`);
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : isAr ? 'لم يتم اختيار منفذ Serial.' : 'Serial pairing failed.'
      );
    } finally {
      setPrinterBusy(false);
    }
  };

  const handleDirectPrintOrder = async (order: CustomerOrder) => {
    if (!canUseThermalPrinter) {
      requestUpgrade(
        'starter',
        isTrial ? 'الطابعات مفعّلة للمشتركين فقط' : 'انتهت الفترة التجريبية المجانية',
        isTrial ? 'Printers Unlocked on Paid Plans' : 'Trial Ended — Subscribe for Printing',
        'الطباعة الحرارية والطباعة التلقائية متاحة عند الاشتراك في أي باقة ($9.99 / $14.99 / $19.99).',
        'Thermal POS & auto-printing unlock as soon as you subscribe to any paid plan.'
      );
      return;
    }

    const activeDepts = kitchenDepartments.filter((d) => d && d.enabled !== false);
    if (activeDepts.length > 0) {
      await handleDepartmentPrintOrder(order, 'cashier');
      return;
    }

    setPrintingOrderId(order.id);
    setStatusError('');
    try {
      const res = await printOrderAcrossPrinters(
        order,
        {
          ...restaurant,
          printers: printersList,
          kitchenDepartments,
        },
        lang,
        items,
        false,
        token,
        categories
      );
      if (res.printedCount > 0) {
        const nowStr = new Date().toLocaleTimeString();
        setPrintLogs((prev) => [
          ...res.logs.map((lg, idx) => ({
            id: `${Date.now()}_${idx}`,
            orderNumber: order.orderNumber,
            printerName: lg.printerName,
            method: lg.method,
            target: lg.target,
            at: nowStr,
          })),
          ...prev,
        ].slice(0, 12));
        showNotice(
          isAr
            ? `تمت طباعة الطلب #${order.orderNumber} على ${res.printedCount} طابعة.`
            : `Order #${order.orderNumber} dispatched to ${res.printedCount} printer(s).`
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

  const handleAddKitchenDepartment = (preset?: {
    name: string;
    nameEn: string;
    isCashier?: boolean;
  }) => {
    if (kitchenDepartments.length >= 20) {
      setStatusError(isAr ? 'الحد الأقصى هو 20 قسماً للمطبخ.' : 'Maximum 20 kitchen departments allowed.');
      return;
    }
    const id = `kdept_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const isCashier = Boolean(preset?.isCashier);
    const nextDept: KitchenDepartment = {
      id,
      name: preset?.name || (isAr ? `قسم مطبخ ${kitchenDepartments.length + 1}` : `Kitchen Section ${kitchenDepartments.length + 1}`),
      nameEn: preset?.nameEn || `Kitchen ${kitchenDepartments.length + 1}`,
      printerName: isCashier ? 'Cashier Printer' : '',
      ipAddress: '',
      port: 9100,
      paperWidth: '80mm',
      copies: 1,
      ticketMode: isCashier ? 'customer' : 'kitchen',
      isCashier,
      autoPrint: true,
      categoryIds: [],
      enabled: true,
      sortOrder: kitchenDepartments.length + 1,
    };
    setKitchenDepartments((prev) => [...prev, nextDept]);
  };

  const handleUpdateKitchenDepartment = (
    deptId: string,
    patch: Partial<KitchenDepartment>
  ) => {
    setKitchenDepartments((prev) =>
      prev.map((d) => (d.id === deptId ? { ...d, ...patch } : d))
    );
  };

  const handleToggleKitchenDeptCategory = (deptId: string, catId: string) => {
    const key = `${deptId}:${catId}`;
    const cat = categories.find((c) => c.id === catId);
    setKitchenDepartments((prev) =>
      prev.map((d) => {
        if (d.id !== deptId) return d;
        const linkedViaCat = cat?.kitchenDepartmentId === deptId && !unlinkedDeptCatKeys[key];
        const exists = (d.categoryIds || []).includes(catId) || linkedViaCat;
        if (exists) {
          if (cat?.kitchenDepartmentId === deptId) {
            setUnlinkedDeptCatKeys((m) => ({ ...m, [key]: true }));
          }
          return {
            ...d,
            categoryIds: (d.categoryIds || []).filter((id) => id !== catId),
          };
        }
        setUnlinkedDeptCatKeys((m) => {
          if (!m[key]) return m;
          const next = { ...m };
          delete next[key];
          return next;
        });
        return {
          ...d,
          categoryIds: [...(d.categoryIds || []), catId],
        };
      })
    );
  };

  const handleDeleteKitchenDepartment = (deptId: string) => {
    setKitchenDepartments((prev) => prev.filter((d) => d.id !== deptId));
  };

  const handleSaveKitchenDepartments = async () => {
    if (guardExpired()) return;
    setKitchenDeptBusy(true);
    setStatusError('');
    try {
      const cleaned = kitchenDepartments
        .filter((d) => d.name.trim() || d.nameEn.trim())
        .map((d, idx) => ({
          ...d,
          name: (d.name || d.nameEn).trim(),
          nameEn: (d.nameEn || d.name).trim(),
          printerName: d.printerName.trim(),
          ipAddress: d.ipAddress?.trim() || '',
          port: Math.max(1, Math.min(65535, Number(d.port) || 9100)),
          copies: Math.max(1, Math.min(5, Number(d.copies) || 1)),
          sortOrder: idx + 1,
        }));
      const res = await updateRestaurant(token, restaurant.id, {
        kitchenDepartments: cleaned,
        syncCategoryLinks: true,
      });
      setKitchenDepartments(res.restaurant.kitchenDepartments || cleaned);
      setUnlinkedDeptCatKeys({});
      await onRefresh(restaurant.id);
      showNotice(
        isAr
          ? 'تم حفظ أقسام الطابعات بنجاح! كل طلب سيُفرز تلقائياً ويُطبع لكل قسم بورقة مستقلة (حرارياً أو عبر الجسر).'
          : 'Kitchen departments & printer routing saved.'
      );
    } catch (err) {
      setStatusError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر حفظ أقسام المطبخ.'
          : 'Failed to save kitchen departments.'
      );
    } finally {
      setKitchenDeptBusy(false);
    }
  };

  const refreshServerPrintJobs = useCallback(async () => {
    if (!token || !restaurant.id) return;
    setPrintJobsLoading(true);
    try {
      const res = await listPrintJobs(token, restaurant.id);
      setServerPrintJobs(res.jobs || []);
    } catch {
      // Keep previous list if offline
    } finally {
      setPrintJobsLoading(false);
    }
  }, [token, restaurant.id]);

  useEffect(() => {
    if (tab === 'settings' && settingsSection === 'printers' && canUseThermalPrinter) {
      void refreshServerPrintJobs();
    }
  }, [tab, settingsSection, canUseThermalPrinter, refreshServerPrintJobs]);

  const handleTestDepartmentIp = async (dept: KitchenDepartment) => {
    const ip = (dept.ipAddress || '').trim();
    const port = Math.max(1, Math.min(65535, Number(dept.port) || 9100));
    if (!ip) {
      setDeptIpTestState((prev) => ({
        ...prev,
        [dept.id]: {
          ok: false,
          text: isAr ? 'أدخل عنوان IP أولاً (مثال: 192.168.1.120).' : 'Enter a LAN IP first.',
        },
      }));
      return;
    }
    setDeptIpTestState((prev) => ({
      ...prev,
      [dept.id]: { testing: true, text: isAr ? `جاري فحص ${ip}:${port}...` : `Testing ${ip}:${port}...` },
    }));
    // 1. Prefer Local Bridge on cashier PC (real LAN test)
    const bridgeRes = await testLocalBridgeTcp(printerBridgeUrl, ip, port);
    if (bridgeRes.ok) {
      setDeptIpTestState((prev) => ({
        ...prev,
        [dept.id]: {
          ok: true,
          text: isAr
            ? `متصل عبر الجسر المحلي (${ip}:${port} · ${bridgeRes.latencyMs ?? 0}ms)`
            : `Connected via Local Bridge (${ip}:${port} · ${bridgeRes.latencyMs ?? 0}ms)`,
        },
      }));
      return;
    }
    // 2. If Local Bridge offline, try backend TCP probe (works on LAN-hosted deployments)
    if (bridgeRes.reason !== 'Bridge Offline') {
      setDeptIpTestState((prev) => ({
        ...prev,
        [dept.id]: {
          ok: false,
          text: `${bridgeRes.reason || 'Failed'} — ${ip}:${port}`,
        },
      }));
      return;
    }
    try {
      const serverRes = await testNetworkPrinter(token, {
        restaurantId: restaurant.id,
        ipAddress: ip,
        port,
      });
      setDeptIpTestState((prev) => ({
        ...prev,
        [dept.id]: {
          ok: true,
          text: isAr
            ? `متصل (${ip}:${port} · ${serverRes.latencyMs}ms)`
            : `Connected (${ip}:${port} · ${serverRes.latencyMs}ms)`,
        },
      }));
    } catch (err) {
      setDeptIpTestState((prev) => ({
        ...prev,
        [dept.id]: {
          ok: false,
          text:
            err instanceof Error
              ? err.message
              : isAr
              ? `تعذر الوصول إلى ${ip}:${port} (شغّل جسر ويندوز على نفس الشبكة).`
              : `Unreachable ${ip}:${port} (run Windows Print Bridge on LAN).`,
        },
      }));
    }
  };

  const handleReprintServerJob = async (jobId: string) => {
    setReprintingJobId(jobId);
    setStatusError('');
    try {
      await reprintPrintJob(token, jobId);
      showNotice(isAr ? 'تمت إعادة جدولة مهمة الطباعة للقسم المحدد (queued).' : 'Department print job re-queued.');
      await refreshServerPrintJobs();
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : isAr ? 'تعذرت إعادة الطباعة.' : 'Reprint failed.');
    } finally {
      setReprintingJobId(null);
    }
  };

  const handleTestKitchenDepartment = async (dept: KitchenDepartment) => {
    if (!canUseThermalPrinter) {
      requestUpgrade(
        'starter',
        isTrial ? 'طباعة الأقسام للمشتركين فقط' : 'انتهت التجربة — اشترك للطباعة',
        isTrial ? 'Printers Unlocked on Paid Plans' : 'Trial Ended — Subscribe to Print',
        'الطباعة الحرارية لأقسام المطبخ متاحة عند الاشتراك في أي باقة مدفوعة.',
        'Kitchen department printing unlocks on any paid plan.'
      );
      return;
    }
    setKitchenDeptBusy(true);
    setStatusError('');
    try {
      const sampleOrder = createSampleTestOrder(restaurant, lang);
      const deptTitle = isAr ? dept.name || dept.nameEn : dept.nameEn || dept.name;
      const ticket = {
        key: dept.id,
        department: dept,
        items: sampleOrder.items,
        scopedOrder: sampleOrder,
      };
      const result = await sendDepartmentTicketsToLocalBridge(
        sampleOrder,
        restaurant,
        [ticket],
        lang,
        {
          bridgeUrl: printerBridgeUrl,
          authToken: token,
          categories,
          queueCloudWhenOffline: Boolean(pairingToken && (dept.ipAddress || dept.printerName)),
          printSystemFallback: true,
        }
      );
      showNotice(
        result.sentBridge > 0
          ? isAr
            ? `تمت طباعة تذكرة تجربة قسم «${deptTitle}» عبر الجسر المحلي بنجاح!`
            : `Test ticket for "${deptTitle}" sent to Local Bridge!`
          : isAr
          ? `تم فتح الطباعة الحرارية لتجربة قسم «${deptTitle}» (${dept.paperWidth}).`
          : `Thermal test ticket opened for "${deptTitle}".`
      );
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : isAr ? 'تعذرت الطباعة التجريبية للقسم.' : 'Department test print failed.'
      );
    } finally {
      setKitchenDeptBusy(false);
      void refreshServerPrintJobs();
    }
  };

  const handleDepartmentPrintOrder = async (
    order: CustomerOrder,
    mode: 'all' | 'cashier' | 'kitchen_only' | 'department' | 'reprint',
    departmentId?: string
  ) => {
    if (!canUseThermalPrinter) {
      requestUpgrade(
        'starter',
        isTrial ? 'طباعة الأقسام للمشتركين فقط' : 'انتهت التجربة — اشترك للطباعة',
        isTrial ? 'Printers Unlocked on Paid Plans' : 'Trial Ended — Subscribe to Print',
        'أوامر طباعة أقسام المطبخ متاحة عند الاشتراك في أي باقة مدفوعة.',
        'Kitchen department printing unlocks when you subscribe to any paid plan.'
      );
      return;
    }
    if (guardExpired()) return;
    const key = `${order.id}:${mode}:${departmentId || 'all'}`;
    setDeptPrintingKey(key);
    setStatusError('');
    try {
      const tickets = buildDepartmentTicketsForOrder(
        order,
        kitchenDepartments,
        categories,
        items,
        lang,
        { mode, departmentId, includeUnassigned: true, restaurantPrinterCfg: restaurant.printerConfig }
      );
      if (tickets.length === 0) {
        showNotice(
          isAr
            ? 'لا توجد أصناف مطابقة لهذا القسم داخل الطلب، أو لا توجد أقسام مطبخ مفعّلة.'
            : 'No matching items for the selected department in this order.'
        );
        return;
      }

      const dispatchRes = await sendDepartmentTicketsToLocalBridge(
        order,
        restaurant,
        tickets,
        lang,
        {
          bridgeUrl: printerBridgeUrl,
          authToken: token,
          categories,
          queueCloudWhenOffline: Boolean(pairingToken),
          printSystemFallback: true,
        }
      );

      const nowStr = new Date().toLocaleTimeString();
      setPrintLogs((prev) => [
        ...dispatchRes.logs.map((lg, idx) => ({
          id: `${Date.now()}_${idx}`,
          orderNumber: order.orderNumber,
          printerName: lg.printerName,
          method: lg.method,
          target: lg.target,
          at: nowStr,
        })),
        ...prev,
      ].slice(0, 12));

      const namesList = tickets
        .map((tk) => (isAr ? tk.department.name || tk.department.nameEn : tk.department.nameEn || tk.department.name))
        .join('، ');

      if (dispatchRes.sentBridge > 0 && dispatchRes.printedSystem === 0) {
        showNotice(
          mode === 'cashier'
            ? isAr
              ? `تمت طباعة فاتورة الكاشير كاملة للطلب #${order.orderNumber} عبر الجسر المحلي.`
              : `Printed full Cashier receipt for #${order.orderNumber} via Local Bridge.`
            : isAr
            ? `تمت طباعة ${dispatchRes.sentBridge} تذكرة أقسام مطبخ (بدون أسعار) للطلب #${order.orderNumber} عبر الجسر المحلي (${namesList}).`
            : `Printed ${dispatchRes.sentBridge} kitchen ticket(s) (no prices) via Local Bridge (${namesList}).`
        );
      } else {
        showNotice(
          mode === 'cashier'
            ? isAr
              ? `تمت طباعة فاتورة الكاشير كاملة (بالأسعار) للطلب #${order.orderNumber}${dispatchRes.queuedCloud > 0 ? ' + تم إرسالها لطابور السحابة للجسر.' : '.'}`
              : `Printed full Cashier receipt for #${order.orderNumber}.`
            : isAr
            ? `تمت طباعة ${tickets.length} تذكرة أقسام مطبخ (بدون أسعار) للطلب #${order.orderNumber} (${namesList})${dispatchRes.queuedCloud > 0 ? ' + تم إرسالها لطابور السحابة للجسر.' : '.'}`
            : `Printed ${tickets.length} kitchen ticket(s) (no prices) for #${order.orderNumber} (${namesList}).`
        );
      }
    } catch (err) {
      setStatusError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر طباعة تذاكر الأقسام.'
          : 'Failed to print department tickets.'
      );
    } finally {
      setDeptPrintingKey(null);
      void refreshServerPrintJobs();
    }
  };

  const handlePrintTestForPrinter = async (cfg: PrinterConfig) => {
    if (!canUseThermalPrinter) {
      requestUpgrade(
        'starter',
        isTrial ? 'الطابعات مفعّلة للمشتركين فقط' : 'انتهى الاشتراك — خدمة الطابعات متوقفة مؤقتاً',
        isTrial ? 'Printers Unlocked on Paid Plans' : 'Subscription Expired — Printers Paused',
        'الطباعة الحرارية متاحة عند الاشتراك في أي باقة ($9.99 / $14.99 / $19.99)، وجميع طابعاتك محفوظة وتعمل تلقائياً فور التجديد.',
        'Thermal POS printing unlocks on any paid plan; your saved printers stay intact and resume upon renewal.'
      );
      return;
    }
    setPrinterBusy(true);
    setStatusError('');
    try {
      const testOrder = createSampleTestOrder(restaurant, lang);
      const testCfg: PrinterConfig = { ...cfg, registered: true };
      const res = await printOrderToRegisteredPrinter(
        testOrder,
        restaurant,
        lang,
        testCfg,
        token,
        categories
      );
      setPrintLogs((prev) => [
        {
          id: `test_${Date.now()}`,
          orderNumber: 'TEST-001',
          printerName: testCfg.printerName,
          method: res.method,
          target: res.target,
          at: new Date().toLocaleTimeString(),
        },
        ...prev,
      ].slice(0, 12));
      showNotice(
        isAr
          ? `تم إرسال الورقة التجريبية عبر (${res.method.toUpperCase()}) بنجاح!`
          : `Test receipt sent via ${res.method}!`
      );
    } catch (err) {
      try {
        const fallbackOrder = createSampleTestOrder(restaurant, lang);
        const bytes = buildEscPosReceiptBytes(fallbackOrder, restaurant, lang, cfg, categories);
        await queueCloudPrintJob(token, {
          restaurantId: restaurant.id,
          printerId: cfg.id || 'prt_1',
          printerName: cfg.printerName || 'POS Printer',
          ipAddress: cfg.ipAddress,
          port: cfg.port || 9100,
          paperWidth: cfg.paperWidth,
          copies: cfg.copies || 1,
          orderId: 'test_print_sample',
          orderNumber: 'TEST-001',
          receiptText: buildPlainReceiptText(fallbackOrder, restaurant, lang, cfg, categories),
          escposBase64: uint8ArrayToBase64(bytes),
        });
        showNotice(
          isAr
            ? 'تمت جدولة الفاتورة التجريبية في طابور برنامج الطباعة السحابي!'
            : 'Test receipt queued in Cloud Print Bridge!'
        );
      } catch {
        setStatusError(
          err instanceof Error ? err.message : isAr ? 'تعذر الطباعة التجريبية.' : 'Test print failed.'
        );
      }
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
      try {
        const res = await uploadMediaImages(token, [dataUrl], restaurant.id);
        if (res.urls?.[0]) {
          setter(res.urls[0]);
        }
      } catch {
        // Fallback to compressed dataUrl; server normalizes & persists on save
      }
    } catch {
      setStatusError(isAr ? 'تعذر قراءة الصورة المختارة.' : 'Could not load selected image.');
    } finally {
      e.target.value = '';
    }
  };

  const handleMultiDishImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setDishImageUploading(true);
    try {
      const compressedList = await Promise.all(
        files.slice(0, 8).map((file) => compressImageFile(file, 600))
      );
      let finalUploadedUrls = compressedList;
      try {
        const res = await uploadMediaImages(token, compressedList, restaurant.id);
        if (Array.isArray(res.urls) && res.urls.length > 0) {
          finalUploadedUrls = res.urls;
        }
      } catch {
        // Fallback to compressed data URLs; backend converts to permanent /api/media/ on save
      }
      setItemImages((prev) => {
        const isOnlyUntouchedDefault =
          !presetExplicitlyChosen &&
          prev.length === 1 &&
          prev[0] === PRESET_DISH_IMAGES[0].url;
        const merged = isOnlyUntouchedDefault ? [] : [...prev];
        for (const u of finalUploadedUrls) {
          if (!merged.includes(u) && merged.length < 8) {
            merged.push(u);
          }
        }
        return (merged.length > 0 ? merged : finalUploadedUrls).slice(0, 8);
      });
    } catch {
      setStatusError(isAr ? 'تعذر قراءة الصور المختارة.' : 'Could not load selected images.');
    } finally {
      setDishImageUploading(false);
      e.target.value = '';
    }
  };

  const togglePresetDishImage = (url: string) => {
    setPresetExplicitlyChosen(true);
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

  const directMenuUrl = `${window.location.origin}/${encodeURIComponent(restaurant.slug)}`;
  const subscriptionCountdown = useMemo(() => {
    if (isExpired) {
      return {
        days: 0,
        hours: 0,
        totalHours: 0,
        textAr: '0 أيام و 0 ساعة',
        textEn: '0d 0h',
      };
    }
    const expiresMs = new Date(restaurant.subscriptionExpiresAt).getTime();
    const diffMs = Number.isFinite(expiresMs) ? expiresMs - nowSubTickMs : NaN;
    if (!Number.isFinite(diffMs) || diffMs <= 0) {
      const fallbackDays = Math.max(0, trialDaysRemaining || 0);
      return {
        days: fallbackDays,
        hours: 0,
        totalHours: fallbackDays * 24,
        textAr: `${fallbackDays} ${fallbackDays === 1 ? 'يوم' : 'أيام'} و 0 ساعة`,
        textEn: `${fallbackDays}d 0h`,
      };
    }
    const totalHours = Math.max(0, Math.floor(diffMs / (60 * 60 * 1000)));
    const days = Math.floor(totalHours / 24);
    const hours = totalHours % 24;
    const dayWord = days === 1 ? 'يوم' : days >= 2 && days <= 10 ? 'أيام' : 'يوماً';
    const hourWord = hours === 1 ? 'ساعة' : hours >= 2 && hours <= 10 ? 'ساعات' : 'ساعة';
    return {
      days,
      hours,
      totalHours,
      textAr: `${days} ${dayWord} و ${hours} ${hourWord}`,
      textEn: `${days}d ${hours}h`,
    };
  }, [isExpired, restaurant.subscriptionExpiresAt, nowSubTickMs, trialDaysRemaining]);
  const subscriptionDaysLeft = subscriptionCountdown.days;

  const handleSaveKyc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;
    if (!kycLegalName.trim() || !kycRegNum.trim() || !kycOwnerName.trim()) {
      setKycErrorMsg(
        isAr
          ? 'يرجى إدخال الاسم التجاري، رقم السجل/الرخصة، واسم المالك بالكامل.'
          : 'Please enter legal business name, registration number, and owner full name.'
      );
      return;
    }
    setKycBusy(true);
    setKycErrorMsg('');
    setKycStatusMsg('');
    try {
      const payload: MerchantKycProfile = {
        legalBusinessName: kycLegalName.trim(),
        registrationNumber: kycRegNum.trim(),
        taxNumber: kycTaxNum.trim(),
        country: kycCountry.trim(),
        city: kycCity.trim(),
        address: kycAddress.trim(),
        ownerFullName: kycOwnerName.trim(),
        contactEmail: kycEmail.trim(),
        contactPhone: kycPhone.trim(),
      };
      await updateRestaurantKyc(token, restaurant.id, payload);
      await onRefresh(restaurant.id);
      setKycStatusMsg(
        isAr
          ? 'تم حفظ بيانات التوثيق (KYC) وإرسالها للمراجعة بنجاح.'
          : 'Business verification (KYC) profile submitted successfully.'
      );
    } catch (err) {
      setKycErrorMsg(
        err instanceof Error ? err.message : isAr ? 'تعذر حفظ بيانات التوثيق.' : 'Failed to save KYC profile.'
      );
    } finally {
      setKycBusy(false);
    }
  };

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
          labelAr: biz.ordersTabAr,
          labelEn: biz.ordersTabEn,
          icon: ShoppingBag,
          count: activeOrdersCount,
        },
      ],
    },
    {
      groupAr: biz.catalogGroupAr,
      groupEn: biz.catalogGroupEn,
      items: [
        {
          id: 'menu',
          labelAr: biz.catalogTabAr,
          labelEn: biz.catalogTabEn,
          icon: biz.isFoodBusiness ? UtensilsCrossed : ShoppingBag,
        },
        { id: 'qr', labelAr: biz.qrTabAr, labelEn: biz.qrTabEn, icon: QrCode },
        ...(biz.showBookingsTab
          ? [
              {
                id: 'tables' as DashTab,
                labelAr: biz.bookingsTabAr,
                labelEn: biz.bookingsTabEn,
                icon: Users,
                count: pendingResCount,
              },
            ]
          : []),
        {
          id: 'reviews',
          labelAr: biz.reviewsTabAr,
          labelEn: biz.reviewsTabEn,
          icon: Star,
          count: unansweredFoodQuestionsCount,
        },
      ],
    },
    {
      groupAr: 'الإدارة',
      groupEn: 'Administration',
      items: [
        { id: 'settings', labelAr: 'الإعدادات', labelEn: 'Settings', icon: Settings },
        { id: 'pos', labelAr: 'ربط أنظمة POS', labelEn: 'POS Integration', icon: Cable, isNew: true },
        {
          id: 'team',
          labelAr: biz.isFoodBusiness ? 'المشرفون والويتر' : 'المشرفون والفريق',
          labelEn: biz.isFoodBusiness ? 'Admins & Waiters' : 'Team & Activity',
          icon: ShieldCheck,
        },
        { id: 'billing', labelAr: 'الباقات والاشتراك', labelEn: 'Subscription', icon: CreditCard },
        { id: 'store', labelAr: 'المتجر والتكاملات', labelEn: 'App Store & APIs', icon: Store, isNew: true },
        { id: 'help', labelAr: 'مركز المساعدة', labelEn: 'Help Center', icon: HelpCircle },
      ],
    },
  ];

  // Settings Cards dynamically adapted to business sector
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
      titleAr: 'الأساسيات ونوع النشاط والتواصل',
      titleEn: 'Basics, Business Type & Socials',
      descAr: biz.basicsDescAr,
      descEn: biz.basicsDescEn,
    },
    {
      id: 'appearance',
      icon: Palette,
      titleAr: 'الظهور',
      titleEn: 'Appearance',
      descAr: biz.appearanceDescAr,
      descEn: biz.appearanceDescEn,
    },
    {
      id: 'integrations',
      icon: Sparkles,
      titleAr: biz.socialLocationTitleAr,
      titleEn: biz.socialLocationTitleEn,
      descAr: biz.socialLocationDescAr,
      descEn: biz.socialLocationDescEn,
    },
    {
      id: 'hours',
      icon: Clock,
      titleAr: 'أوقات العمل',
      titleEn: 'Working Hours',
      descAr: biz.hoursDescAr,
      descEn: biz.hoursDescEn,
    },
    {
      id: 'about',
      icon: Info,
      titleAr: 'نبذة عنا (من نحن)',
      titleEn: 'About Us',
      descAr: biz.aboutDescAr,
      descEn: biz.aboutDescEn,
    },
    {
      id: 'printers',
      icon: canUseThermalPrinter ? Printer : Lock,
      titleAr: 'الطابعات',
      titleEn: 'Printers & Receipts',
      descAr: canUseThermalPrinter
        ? biz.printerSettingsDescAr
        : isTrial
        ? 'مقفل في التجربة المجانية — اشترك في أي باقة لتسجيل الطابعة فوراً.'
        : 'انتهت الفترة التجريبية — اشترك في أي باقة لاستعادة الطابعات.',
      descEn: canUseThermalPrinter
        ? biz.printerSettingsDescEn
        : isTrial
        ? 'Locked on Free Trial — subscribe to any paid plan to unlock printers.'
        : 'Trial ended — subscribe to any plan to restore printers.',
      badgeAr: canUseThermalPrinter ? undefined : 'مقفل 🔒',
      badgeEn: canUseThermalPrinter ? undefined : 'Locked 🔒',
    },
    {
      id: 'order_settings',
      icon: ShoppingBag,
      titleAr: 'إعدادات الطلبات',
      titleEn: 'Order Settings',
      descAr: biz.orderSettingsDescAr,
      descEn: biz.orderSettingsDescEn,
    },
  ];

  const filteredSettingsCards = settingsCards.filter((c) => {
    if (!isOwner) {
      if (c.id === 'printers' && !memberPerms.managePrinters) return false;
      if (c.id !== 'printers' && !memberPerms.manageSettings) return false;
    }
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
    { num: '1', ar: 'سجّل وأنشئ صفحتك', en: `Register & Create ${biz.menuNounEn}`, mins: '3', action: () => switchTab('overview') },
    { num: '2', ar: 'جولة في لوحة التحكم', en: 'Dashboard Overview', mins: '3', action: () => switchTab('overview') },
    { num: '3', ar: 'أضف أول قسم وأول صنف', en: biz.isFoodBusiness ? 'Add Category & Dish' : 'Add Category & Item', mins: '4', action: () => switchTab('menu') },
    { num: '4', ar: `خصّص لون خلفية ${biz.menuNounAr} وروابطك`, en: 'Customize Background & Socials', mins: '2', action: () => openSettingsCard('appearance') },
    { num: '5', ar: biz.showBookingsTab ? 'أضف الطاولات واطبع كود QR' : 'اطبع كود QR للمشاركة', en: biz.showBookingsTab ? 'Add Tables & Print QR' : 'Print QR Code', mins: '2', action: () => switchTab('qr') },
    { num: '6', ar: `أضف بيانات التواصل وخريطة ${biz.entitySingularAr}`, en: 'Add Contact Info & Map Pin', mins: '3', action: () => openSettingsCard('basics') },
  ];

  const helpCategories = [
    { icon: UtensilsCrossed, ar: biz.catalogTabAr, en: biz.catalogTabEn, descAr: 'الأقسام، الأسعار، الخصومات، الصور، والتوفر.', descEn: 'Categories, pricing, discounts, and photos.', count: 6, action: () => switchTab('menu') },
    { icon: QrCode, ar: biz.showBookingsTab ? 'الطاولات وكود QR' : biz.qrTabAr, en: biz.showBookingsTab ? 'Tables & QR Codes' : biz.qrTabEn, descAr: biz.showBookingsTab ? 'إضافة طاولة بعدد الكراسي وكود QR للطباعة.' : 'إنشاء وطباعة باركود QR للمشاركة.', descEn: biz.showBookingsTab ? 'Chair counts, table types & printable QR.' : 'Generate printable QR codes.', count: 4, action: () => switchTab(biz.showBookingsTab ? 'tables' : 'qr') },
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
      qAr: 'كيف تعمل الفترة التجريبية المجانية لمدة 7 أيام وما حدود الباقات؟',
      qEn: 'How does the 7-day free trial work and what are the plan limits?',
      aAr: 'يحصل كل نشاط تجاري جديد على 7 أيام مجانية (حتى 15 صنفاً و 5 أقسام و 2 طاولات). وعند الاشتراك: الأساسية ($9.99: 30 صنفاً و 7 أقسام و 5 طاولات)، الاحترافية ($14.99: 75 صنفاً و 9 أقسام و 7 طاولات)، وباقة الأعمال ($19.99 أو $199.99 سنوياً: أقسام وأصناف وطاولات بلا حدود). جميع أقسامك وأصنافك تبقى محفوظة دائماً ولن تُحذف تلقائياً أبداً.',
      aEn: 'Every new business starts with a 7-day free trial (up to 15 items, 5 categories, 2 tables). Paid plans: Starter (30 items / 7 categories / 5 tables), Pro (75 items / 9 categories / 7 tables), and Enterprise Monthly/Annual (unlimited items, categories & tables). All saved items stay preserved.',
    },
    {
      qAr: `متى تختفي عبارة «طُوّر بواسطة Menu Plus» من أسفل ${biz.menuNounAr}؟`,
      qEn: 'When is "Powered by Menu Plus" hidden?',
      aAr: 'تظهر العبارة فقط خلال الفترة التجريبية المجانية، وتختفي تلقائياً وفوراً بمجرد الاشتراك في أي باقة شهرية أو سنوية.',
      aEn: 'It displays only during the 7-day free trial and is automatically hidden as soon as any paid plan is active.',
    },
    {
      qAr: `هل يحتاج الزبون إلى تنزيل تطبيق لفتح ${biz.menuNounAr}؟`,
      qEn: 'Does a customer need to download an app?',
      aAr: `لا أبداً. يفتح ${biz.menuNounAr} مباشرة في متصفح الجوال عبر كاميرا الهاتف عند مسح رمز QR، ويدعم التصفح والطلب فوراً.`,
      aEn: `No app required. Scanning the QR code opens your live mobile ${biz.menuNounEn.toLowerCase()} instantly in any browser.`,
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
                {isAr ? biz.dashboardTitleAr : biz.dashboardTitleEn}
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
                <span>{isAr ? biz.addEntityAr : biz.addEntityEn}</span>
              </button>
            </div>
          )}
        </div>

        {/* Grouped Navigation */}
        <nav className="space-y-4">
          {navGroups
            .map((group) => ({
              ...group,
              items: group.items.filter((item) => canAccessTab(item.id)),
            }))
            .filter((group) => group.items.length > 0)
            .map((group) => (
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
          <span>{isAr ? biz.addEntityAr : biz.addEntityEn}</span>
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
    <div className="min-h-screen bg-[#090807] text-[#F5EFE6] flex overflow-x-hidden max-w-full">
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
              title={isAr ? biz.previewMenuAr : biz.previewMenuEn}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#2D261E] bg-[#191612] text-xs font-semibold text-[#E6DCCB] hover:border-[#D4AF6A] hover:text-[#D4AF6A] transition-colors whitespace-nowrap"
            >
              <Eye className="w-4 h-4 text-[#D4AF6A]" />
              <span className="hidden md:inline">{isAr ? biz.previewMenuAr : biz.previewMenuEn}</span>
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
                    ? `مجاني · متبقي ${subscriptionCountdown.textAr}`
                    : `Free Trial · ${subscriptionCountdown.textEn} left`
                  : isAr
                  ? `${currentPlan.nameAr} (${restaurant.billingCycle === 'annual' ? 'سنوي' : 'شهري'}) · متبقي ${subscriptionCountdown.textAr}`
                  : `${currentPlan.nameEn} · ${subscriptionCountdown.textEn} left`}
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
              placeholder={isAr ? biz.searchPlaceholderAr : biz.searchPlaceholderEn}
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

            {/* Smart Assistant Compact Launcher (Active inside every created restaurant) */}
            {Boolean(restaurant?.id) && (
              <button
                type="button"
                onClick={openMinePlusAssistantDrawer}
                title={isAr ? 'فتح مساعد Menu Plus الذكي' : 'Open Menu Plus Smart Assistant'}
                aria-label={isAr ? 'فتح المساعد الذكي' : 'Open Smart Assistant'}
                className="p-2 rounded-xl border border-[#D4AF6A]/45 bg-[#D4AF6A]/15 text-[#D4AF6A] hover:bg-[#D4AF6A] hover:text-[#090807] transition-colors shrink-0"
              >
                <Bot className="w-4 h-4" />
              </button>
            )}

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
                          switchTab(
                            n.type === 'order'
                              ? 'orders'
                              : n.type === 'review' || n.type === 'question'
                              ? 'reviews'
                              : 'tables'
                          );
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
                          ? `أضف رقم واتساب وهاتف التواصل وبريد ${biz.entitySingularAr} ليظهر لزبائنك أسفل ${biz.menuNounAr} للتواصل معك، بينما تصل جميع الطلبات مباشرة هنا في لوحة التحكم.`
                          : 'Add your WhatsApp, contact phone & email in settings so customers can reach you from the page while all orders arrive directly in your Dashboard.'}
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
                            ? `تنبيه عاجل: متبقي ${subscriptionCountdown.textAr} فقط في الخطة المجانية — أسرع واشترك الآن قبل إيقاف الصلاحيات واختفِ عبارة «طُوّر بواسطة Menu Plus»!`
                            : `الخطة المجانية (7 أيام) نشطة · متبقي ${subscriptionCountdown.textAr} — أسرع واشترك لإخفاء عبارة «طُوّر بواسطة Menu Plus» وتثبيت مزايا ${biz.entitySingularAr}.`
                          : `Free trial active (${subscriptionCountdown.textEn} left) — Hurry and subscribe to unlock uninterrupted access & remove "Powered by Menu Plus".`}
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
                          ? `انتهى الاشتراك — يظهر للزبائن حالياً حد الباقة المجانية فقط (${FREE_TRIAL_LIMITS.maxCategories} أقسام بالترتيب و ${FREE_TRIAL_LIMITS.maxItems} صنفاً كحد أقصى) وتم إخفاء الأقسام والأصناف الزائدة وإيقاف الطلبات والطابعات مؤقتاً، بينما تبقى جميع بياناتك محفوظة ولن تُحذف وستعود فوراً عند التجديد.`
                          : `Subscription expired — customers currently see only the free-tier allowance (${FREE_TRIAL_LIMITS.maxCategories} categories in order & ${FREE_TRIAL_LIMITS.maxItems} dishes max) while extra categories/dishes, ordering, printers, and POS sync are paused without deletion until renewal.`}
                      </span>
                      <button
                        type="button"
                        onClick={() => switchTab('billing')}
                        className="px-4 py-1.5 rounded-xl bg-[#D4AF6A] text-[#090807] font-bold hover:bg-[#E2C285] whitespace-nowrap"
                      >
                        {isAr ? 'تجديد الاشتراك لاستعادة كل شيء' : 'Renew to Restore Everything'}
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
                            {categories.length} {isAr ? biz.categoryPluralAr : biz.categoryPluralEn} · {items.length}{' '}
                            {isAr ? biz.itemPluralAr : biz.itemPluralEn}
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
                            ? `متبقي ${subscriptionCountdown.textAr}`
                            : `${subscriptionCountdown.textEn} remaining`}
                        </div>
                      </div>
                      {(isTrial ||
                        isExpired ||
                        subscriptionDaysLeft <= 3 ||
                        canShowUpgrade) && (
                        <button
                          type="button"
                          onClick={() => switchTab('billing')}
                          className="px-4 py-2 rounded-xl text-xs font-bold bg-[#D4AF6A] text-[#090807] hover:bg-[#E2C285] whitespace-nowrap transition-colors"
                        >
                          {isTrial || isExpired
                            ? isAr
                              ? 'أسرع واشترك الآن'
                              : 'Subscribe Now'
                            : isPaidEnterprise
                            ? isAr
                              ? 'تجديد الاشتراك'
                              : 'Renew Subscription'
                            : subscriptionDaysLeft <= 3
                            ? isAr
                              ? 'تجديد / ترقية'
                              : 'Renew / Upgrade'
                            : isAr
                            ? 'ترقية الباقة'
                            : 'Upgrade Plan'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Direct Generated Link + 4 Quick Shortcuts */}
                  <div className="mt-5 pt-4 border-t border-[#2D261E] flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-[#E6DCCB]">
                        {isAr ? `رابط ${biz.menuNounAr} المباشر:` : `Direct ${biz.menuNounEn} Link:`}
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
                        {isAr ? `طباعة الباركود مع رابط ${biz.menuNounAr}` : 'Print QR card with direct link'}
                      </div>
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-[#A89D8D]">
                    {isAr ? `${biz.homeBreadcrumbAr} / إحصائيات` : `${biz.homeBreadcrumbEn} / Statistics`}
                  </div>
                  <h2 className="text-xl font-extrabold text-[#F5EFE6] mt-0.5">
                    {isAr ? `إحصائيات ${biz.entitySingularAr}` : `${biz.entitySingularEn} Statistics`}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleOpenAddRestaurant}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285]"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{isAr ? biz.addEntityAr : biz.addEntityEn}</span>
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

              {/* Monthly Comprehensive Restaurant Statement (Sales + Cancelled + Subscription Paid) — All Plans */}
              <div className="p-6 rounded-2xl bg-[#12100E] border border-[#D4AF6A]/45 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-md bg-emerald-950/60 border border-emerald-500/40 text-emerald-300">
                      <FileText className="w-3.5 h-3.5" />
                      <span>{isAr ? `كشف حساب ${biz.entitySingularAr} الشهري` : `Monthly ${biz.entitySingularEn} Statement`}</span>
                    </div>
                    <h2 className="text-base font-extrabold text-[#F5EFE6]">
                      {isAr
                        ? 'التقرير الشهري الشامل (المبيعات + الطلبات الملغاة + مدفوعات الاشتراك)'
                        : 'Monthly Statement (Sold Orders + Cancelled + Subscription Payments)'}
                    </h2>
                    <p className="text-xs text-[#A89D8D]">
                      {isAr
                        ? 'اعرض وحمّل كشف الشهر كاملاً بملف PDF أو Excel CSV لمتابعة صافي ما تم بيعه، ما تم إلغاؤه مع اسم المشرف/المالك، وما دُفع للاشتراك بالمنصة.'
                        : 'Download your monthly statement as PDF or Excel CSV covering valid sales, permanently cancelled orders with authorizer name, and subscription payments.'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#191612] border border-[#2D261E] text-xs text-[#E6DCCB]">
                      <Calendar className="w-3.5 h-3.5 text-[#D4AF6A]" />
                      <input
                        type="month"
                        value={selectedReportMonth}
                        onChange={(e) => {
                          if (e.target.value) setSelectedReportMonth(e.target.value);
                        }}
                        className="bg-transparent text-xs font-mono-tabular text-[#F5EFE6] focus:outline-none"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        downloadMonthlyStatementPdf({
                          restaurant,
                          monthKey: selectedReportMonth,
                          orders,
                          payments,
                          lang,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285]"
                    >
                      <FileDown className="w-4 h-4" />
                      <span>{isAr ? 'تحميل الكشف الشهري (PDF)' : 'Download Monthly PDF'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadMonthlyStatementCsv({
                          restaurant,
                          monthKey: selectedReportMonth,
                          orders,
                          payments,
                          lang,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#191612] border border-emerald-500/45 text-emerald-300 hover:bg-emerald-950/50 text-xs font-bold"
                    >
                      <FileDown className="w-4 h-4" />
                      <span>{isAr ? 'ملف Excel (CSV)' : 'Excel (CSV)'}</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-xl bg-[#191612] border border-[#2D261E]">
                    <div className="text-[11px] text-[#A89D8D]">
                      {isAr ? 'صافي المبيعات الفعّالة' : 'Valid Net Sales'}
                    </div>
                    <div className="text-lg font-extrabold font-mono-tabular text-emerald-400 mt-1">
                      {restaurant.currency}
                      {monthlyStatementStats.netSales.toFixed(2)}
                    </div>
                    <div className="text-[11px] text-[#A89D8D] mt-0.5">
                      {monthlyStatementStats.validOrders.length} {isAr ? 'طلب مباع' : 'valid orders'} ·{' '}
                      {isAr ? 'توصيل' : 'deliv'} {restaurant.currency}
                      {monthlyStatementStats.totalDeliveryFees.toFixed(0)}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#191612] border border-[#2D261E]">
                    <div className="text-[11px] text-[#A89D8D]">
                      {isAr ? 'تفصيل الدفع (كاش / POS)' : 'Cash vs POS Card'}
                    </div>
                    <div className="text-sm font-extrabold font-mono-tabular text-[#F5EFE6] mt-1">
                      {restaurant.currency}
                      {monthlyStatementStats.cashSales.toFixed(0)} / {restaurant.currency}
                      {monthlyStatementStats.cardSales.toFixed(0)}
                    </div>
                    <div className="text-[11px] text-[#A89D8D] mt-0.5">
                      {isAr ? 'الخصومات:' : 'Discounts:'} -{restaurant.currency}
                      {monthlyStatementStats.totalDiscounts.toFixed(2)}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-rose-950/20 border border-rose-500/35">
                    <div className="text-[11px] text-rose-300">
                      {isAr ? 'الطلبات الملغاة نهائياً' : 'Cancelled Orders'}
                    </div>
                    <div className="text-lg font-extrabold font-mono-tabular text-rose-400 mt-1">
                      {monthlyStatementStats.cancelledOrders.length} ({restaurant.currency}
                      {monthlyStatementStats.cancelledTotal.toFixed(2)})
                    </div>
                    <div className="text-[11px] text-rose-200/80 mt-0.5 truncate">
                      {monthlyStatementStats.cancelledOrders[0]?.cancelledByName
                        ? `${isAr ? 'آخر إلغاء بمعرفة:' : 'Last by:'} ${
                            monthlyStatementStats.cancelledOrders[0].cancelledByName
                          }`
                        : isAr
                        ? 'غير قابلة للتعديل بعد الإلغاء'
                        : 'Locked after cancellation'}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-amber-950/20 border border-[#D4AF6A]/40">
                    <div className="text-[11px] text-[#D4AF6A]">
                      {isAr ? 'مدفوعات الاشتراك بالمنصة' : 'Subscription Paid'}
                    </div>
                    <div className="text-lg font-extrabold font-mono-tabular text-[#D4AF6A] mt-1">
                      ${monthlyStatementStats.totalSubscriptionPaidUsd.toFixed(2)}
                    </div>
                    <div className="text-[11px] text-[#A89D8D] mt-0.5">
                      {monthlyStatementStats.monthPayments.length}{' '}
                      {isAr ? 'عملية دفع خلال الشهر' : 'payment(s) in month'}
                    </div>
                  </div>
                </div>

                {monthlyStatementStats.cancelledOrders.length > 0 && (
                  <div className="rounded-xl bg-[#090807] border border-rose-500/30 p-3 space-y-2">
                    <div className="text-xs font-bold text-rose-300">
                      {isAr
                        ? `سجل الطلبات الملغاة خلال ${selectedReportMonth} (موثّق باسم المالك/المشرف):`
                        : `Cancelled Orders in ${selectedReportMonth}:`}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
                      {monthlyStatementStats.cancelledOrders.slice(0, 6).map((cOrd) => (
                        <div
                          key={cOrd.id}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-rose-950/25 border border-rose-500/25"
                        >
                          <div className="min-w-0">
                            <span className="font-mono-tabular font-bold text-rose-300">
                              #{cOrd.orderNumber}
                            </span>{' '}
                            <span className="text-[#F5EFE6]">{cOrd.customerName}</span>
                            {cOrd.cancelledByName && (
                              <div className="text-[10px] text-rose-200/85 truncate">
                                {isAr
                                  ? `بمعرفة ${cOrd.cancelledByRole === 'supervisor' ? 'المشرف' : 'المالك'}: ${cOrd.cancelledByName}`
                                  : `By ${cOrd.cancelledByRole === 'supervisor' ? 'Supervisor' : 'Owner'}: ${cOrd.cancelledByName}`}
                              </div>
                            )}
                          </div>
                          <span className="font-mono-tabular font-bold text-rose-300 shrink-0">
                            {cOrd.currency}
                            {cOrd.grandTotal.toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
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
                    {canShowUpgrade && (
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
                    )}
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
                            ? `تفصيل يومي لعدد الطلبات الفعّالة، الخصومات، وصافي المبيعات لكل يوم في ${biz.entitySingularAr}.`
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
          {tab === 'orders' && (() => {
            const driverPortalUrl = `${window.location.origin}/?driver=${encodeURIComponent(restaurant.slug)}`;
            const pendingQueue = orders.filter(
              (o) =>
                (o.status === 'pending' || o.status === 'new') &&
                (queueFilter === 'all' || o.fulfillmentType === queueFilter)
            );
            const totalPendingCount = orders.filter(
              (o) => o.status === 'pending' || o.status === 'new'
            ).length;

            return (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-[#A89D8D]">
                    {isAr ? biz.ordersBreadcrumbAr : biz.ordersBreadcrumbEn}
                  </div>
                  <h2 className="text-2xl font-extrabold text-[#F5EFE6] mt-0.5">
                    {isAr ? `${biz.ordersTabAr} وفواتير الطابعة` : `${biz.ordersTabEn} & Thermal Receipts`}
                  </h2>
                  <p className="text-xs text-[#A89D8D] mt-1">
                    {isAr
                      ? `بوابة موحدة لقبول جميع ${biz.ordersTabAr} (${biz.deliveryLabelAr}، ${biz.pickupLabelAr}، ${biz.inBranchLabelAr}) مع إلغاء محمي بكود.`
                      : `Unified queue for ${biz.deliveryLabelEn.toLowerCase()}, ${biz.pickupLabelEn.toLowerCase()}, and ${biz.inBranchLabelEn.toLowerCase()} requests with PIN-protected cancellation.`}
                  </p>
                </div>

                {/* Shared Driver Portal Link + Drivers Team Drawer Toggle */}
                <div className="p-2.5 rounded-2xl bg-[#12100E] border border-[#D4AF6A]/40 flex flex-wrap items-center gap-2 text-xs">
                  <Truck className="w-4 h-4 text-[#D4AF6A]" />
                  <span className="font-bold text-[#F5EFE6]">
                    {isAr ? 'رابط الدلفري:' : 'Courier Portal:'}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(driverPortalUrl).catch(() => undefined);
                      setCopiedDriverUrl(true);
                      setTimeout(() => setCopiedDriverUrl(false), 2000);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-[#E6DCCB] font-bold"
                  >
                    {copiedDriverUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-[#D4AF6A]" />}
                    <span>{copiedDriverUrl ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ رابط الدلفري' : 'Copy Link'}</span>
                  </button>
                  <a
                    href={driverPortalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#D4AF6A] text-[#090807] font-bold hover:bg-[#E2C285]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{isAr ? 'فتح صفحة الدلفري' : 'Open'}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setShowDriversManager((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-bold transition-colors ${
                      showDriversManager
                        ? 'bg-[#D4AF6A]/20 border-[#D4AF6A] text-[#D4AF6A]'
                        : 'bg-[#191612] border-[#2D261E] hover:border-[#D4AF6A] text-[#E6DCCB]'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5 text-[#D4AF6A]" />
                    <span>
                      {isAr
                        ? `مندوبو الدلفري (${drivers.length})`
                        : `Couriers (${drivers.length})`}
                    </span>
                  </button>
                </div>
              </div>

              {showDriversManager && (
                <div className="p-4 rounded-2xl bg-[#12100E] border border-[#D4AF6A]/40 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-extrabold text-[#F5EFE6] flex items-center gap-2">
                        <Truck className="w-4 h-4 text-[#D4AF6A]" />
                        <span>{isAr ? 'إدارة مندوبي التوصيل (الدلفري)' : 'Delivery Couriers Manager'}</span>
                      </h3>
                      <p className="text-[11px] text-[#A89D8D] mt-0.5">
                        {isAr
                          ? 'أضف أكثر من مندوب توصيل بالاسم الكامل ورقم الجوال، واحفظهم لنسخ رابط كل مندوب أو تعيينه على الطلبات وحذفه في أي وقت.'
                          : 'Add multiple couriers with full name and phone number, save, copy individual courier links, or delete anytime.'}
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleAddDriver} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      required
                      value={driverNameInput}
                      onChange={(e) => setDriverNameInput(e.target.value)}
                      placeholder={isAr ? 'الاسم الكامل للمندوب' : 'Courier full name'}
                      className="bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                    />
                    <input
                      type="tel"
                      required
                      dir="ltr"
                      value={driverPhoneInput}
                      onChange={(e) => setDriverPhoneInput(e.target.value)}
                      placeholder="+971500000000"
                      className="bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-xs font-mono-tabular text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                    />
                    <button
                      type="submit"
                      disabled={driverBusy || isExpired}
                      className="py-2 px-4 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285] disabled:opacity-50"
                    >
                      {driverBusy ? '...' : isAr ? '+ إضافة وحفظ المندوب' : '+ Add & Save Courier'}
                    </button>
                  </form>

                  {drivers.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
                      {drivers.map((drv) => {
                        const individualDriverUrl = `${window.location.origin}/?driver=${encodeURIComponent(
                          restaurant.slug
                        )}&d=${encodeURIComponent(drv.id)}`;
                        return (
                          <div
                            key={drv.id}
                            className="p-3 rounded-xl bg-[#191612] border border-[#2D261E] flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="font-bold text-[#F5EFE6] truncate">{drv.name}</div>
                              <div className="text-[11px] font-mono-tabular text-[#A89D8D]" dir="ltr">
                                {drv.phone}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={async () => {
                                  await navigator.clipboard
                                    .writeText(individualDriverUrl)
                                    .catch(() => undefined);
                                  setCopiedIndividualDriverId(drv.id);
                                  setTimeout(() => setCopiedIndividualDriverId(null), 2000);
                                }}
                                title={isAr ? 'نسخ رابط هذا المندوب' : 'Copy courier link'}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#12100E] border border-[#2D261E] hover:border-[#D4AF6A] text-[11px] font-bold text-[#D4AF6A]"
                              >
                                {copiedIndividualDriverId === drv.id ? (
                                  <Check className="w-3 h-3 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                                <span>{copiedIndividualDriverId === drv.id ? (isAr ? 'تم' : 'Copied') : isAr ? 'الرابط' : 'Link'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={isExpired}
                                onClick={() => void handleDeleteDriver(drv.id)}
                                aria-label="Delete driver"
                                className="p-1.5 rounded-lg text-[#A89D8D] hover:text-red-400 hover:bg-red-950/50 disabled:opacity-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Per-Restaurant Order Cancellation PIN Bar (Editable by Owner Only, Usable by Authorized Staff) */}
              <div className="p-4 rounded-2xl bg-[#12100E] border border-[#2D261E] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-rose-500/10 border border-rose-500/35 text-rose-300 flex items-center justify-center shrink-0">
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold text-[#F5EFE6]">
                      {isAr ? `كود إلغاء الطلبات الخاص بـ${biz.entitySingularAr}` : `${biz.entitySingularEn} Order Cancellation PIN`}
                    </div>
                    <p className="text-[11px] text-[#A89D8D] mt-0.5">
                      {isOwner
                        ? isAr
                          ? 'يُطلب هذا الكود عند إلغاء أي طلب. تغييره متاح لك (المالك) حصراً، ويمكن للمشرفين المخولين استخدامه.'
                          : 'Required before cancelling any order. Only you (Owner) can change it; authorized supervisors can enter it to cancel.'
                        : isAr
                        ? `إلغاء الطلبات يتطلب الكود السري المحدد من مالك ${biz.entitySingularAr} (لا يمكن تغييره إلا من المالك).`
                        : 'Order cancellation requires the owner-configured PIN (owner-only to change).'}
                    </p>
                  </div>
                </div>

                {isOwner ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <input
                        id="orders-tab-cancel-pin"
                        name="restaurant_cancel_pin_orders"
                        type={showBrandCancellationCode ? 'text' : 'password'}
                        autoComplete="off"
                        dir="ltr"
                        maxLength={16}
                        value={brandCancellationCode}
                        onChange={(e) => setBrandCancellationCode(e.target.value)}
                        placeholder="0000"
                        className="w-32 bg-[#191612] border border-[#2D261E] rounded-xl ps-3 pe-8 py-1.5 text-xs font-mono-tabular font-bold text-[#D4AF6A] focus:outline-none focus:border-[#D4AF6A]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowBrandCancellationCode((v) => !v)}
                        aria-label={showBrandCancellationCode ? 'Hide PIN' : 'Show PIN'}
                        className="absolute inset-y-0 end-2 flex items-center text-[#A89D8D] hover:text-[#F5EFE6]"
                      >
                        {showBrandCancellationCode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={cancelCodeBusy || isExpired}
                      onClick={() => void handleSaveOrderCancellationCode()}
                      className="px-3.5 py-1.5 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285] disabled:opacity-50"
                    >
                      {cancelCodeBusy ? '...' : isAr ? 'حفظ الكود' : 'Save PIN'}
                    </button>
                    <button
                      type="button"
                      disabled={cancelCodeBusy || isExpired}
                      onClick={handleOpenForgotCancelCode}
                      className="px-3 py-1.5 rounded-xl bg-[#191612] border border-[#D4AF6A]/40 text-[#D4AF6A] text-[11px] font-bold hover:border-[#D4AF6A] disabled:opacity-50"
                    >
                      {isAr ? 'نسيت كلمة المرور / تغيير؟' : 'Forgot / Change PIN?'}
                    </button>
                  </div>
                ) : (
                  <span className="px-2.5 py-1 rounded-lg bg-[#191612] border border-[#2D261E] text-[11px] font-bold text-amber-300">
                    {isAr ? 'مقفل — للمالك فقط' : 'Owner-Only Setting'}
                  </span>
                )}
              </div>

              {/* Unified Incoming Order Acceptance Queue (Dine-In + Pickup + Delivery Together) */}
              <div className="p-5 rounded-2xl bg-gradient-to-br from-[#191510] via-[#12100E] to-[#0E0C0A] border border-[#D4AF6A]/45 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#D4AF6A]/15 border border-[#D4AF6A]/40 text-[#D4AF6A] flex items-center justify-center">
                      <BellRing className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-extrabold text-[#F5EFE6] flex items-center gap-2">
                        <span>{isAr ? 'مركز قبول الطلبات الموحد' : 'Unified Order Acceptance Hub'}</span>
                        <span className="font-mono-tabular px-2 py-0.5 rounded-full bg-[#D4AF6A] text-[#090807] text-[11px] font-black">
                          {totalPendingCount}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#A89D8D]">
                        {isAr
                          ? 'جميع طلبات الطاولات والاستلام والتوصيل الواردة تظهر هنا بانتظار قبولك السريع في مكان واحد.'
                          : 'All pending dine-in, pickup, and delivery orders appear together here.'}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                    {(
                      [
                        { id: 'all', ar: 'الكل', en: 'All' },
                        { id: 'delivery', ar: 'توصيل', en: 'Delivery' },
                        { id: 'pickup', ar: 'استلام', en: 'Pickup' },
                        { id: 'dine_in', ar: 'طاولة', en: 'Dine-In' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setQueueFilter(f.id)}
                        className={`px-3 py-1.5 rounded-lg border transition-colors ${
                          queueFilter === f.id
                            ? 'bg-[#D4AF6A] text-[#090807] border-[#D4AF6A]'
                            : 'bg-[#191612] text-[#A89D8D] border-[#2D261E] hover:text-[#F5EFE6]'
                        }`}
                      >
                        {isAr ? f.ar : f.en}
                      </button>
                    ))}
                  </div>
                </div>

                {pendingQueue.length === 0 ? (
                  <div className="p-4 rounded-xl bg-[#12100E] border border-[#2D261E] text-center text-xs text-[#A89D8D]">
                    {isAr
                      ? 'لا توجد طلبات بانتظار القبول في هذا القسم حالياً.'
                      : 'No pending orders waiting for acceptance.'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {pendingQueue.map((ord) => {
                      const typeAr =
                        ord.fulfillmentType === 'delivery'
                          ? 'توصيل'
                          : ord.fulfillmentType === 'pickup'
                          ? biz.pickupLabelAr
                          : `طاولة ${ord.tableNumber || '01'}`;
                      const typeEn =
                        ord.fulfillmentType === 'delivery'
                          ? 'Delivery'
                          : ord.fulfillmentType === 'pickup'
                          ? 'Pickup'
                          : `Table ${ord.tableNumber || '01'}`;
                      return (
                        <div
                          key={`hub_${ord.id}`}
                          className="p-3.5 rounded-xl bg-[#12100E] border border-[#2D261E] flex flex-col justify-between gap-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2 text-xs">
                                <span className="font-mono-tabular font-black text-[#D4AF6A]">
                                  #{ord.orderNumber}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-[#191612] border border-[#2D261E] text-[#F5EFE6] font-bold">
                                  {isAr ? typeAr : typeEn}
                                </span>
                              </div>
                              <div className="text-xs font-bold text-[#F5EFE6]">
                                {ord.customerName} · <span className="font-mono-tabular text-[#A89D8D]" dir="ltr">{ord.customerPhone}</span>
                              </div>
                              <div className="text-[11px] text-[#A89D8D] truncate max-w-xs">
                                {ord.items.map((l) => `${l.quantity}× ${isAr ? l.name : l.nameEn}`).join('، ')}
                              </div>
                            </div>
                            <span className="font-mono-tabular text-sm font-extrabold text-[#D4AF6A] shrink-0">
                              {ord.currency}{ord.grandTotal.toFixed(2)}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={isExpired}
                              onClick={() => handleOrderStatusChange(ord.id, 'accepted')}
                              className="flex-1 py-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1 disabled:opacity-50"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>{isAr ? 'قبول فوري' : 'Accept'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={isExpired}
                              onClick={() => handleOrderStatusChange(ord.id, 'preparing')}
                              className="py-1.5 px-3 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-200 hover:bg-amber-500/30 text-xs font-bold disabled:opacity-50"
                            >
                              {isAr ? 'تحضير' : 'Prepare'}
                            </button>
                            {canCancelOrders && (
                              <button
                                type="button"
                                disabled={isExpired}
                                onClick={() => handleOrderStatusChange(ord.id, 'cancelled')}
                                className="py-1.5 px-3 rounded-lg bg-red-950/60 border border-red-500/40 text-red-300 hover:bg-red-900/60 text-xs font-bold disabled:opacity-50"
                              >
                                {isAr ? 'إلغاء' : 'Cancel'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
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

                  <div className="flex flex-wrap items-center gap-2">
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
                    <button
                      type="button"
                      onClick={() =>
                        downloadMonthlyStatementPdf({
                          restaurant,
                          monthKey: selectedReportMonth,
                          orders,
                          payments,
                          lang,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#191612] border border-[#D4AF6A]/45 text-[#D4AF6A] hover:bg-[#D4AF6A]/15 text-xs font-bold whitespace-nowrap"
                    >
                      <FileText className="w-4 h-4" />
                      <span>{isAr ? `الكشف الشهري ${selectedReportMonth} (PDF)` : `Monthly ${selectedReportMonth} PDF`}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadMonthlyStatementCsv({
                          restaurant,
                          monthKey: selectedReportMonth,
                          orders,
                          payments,
                          lang,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#191612] border border-emerald-500/45 text-emerald-300 hover:bg-emerald-950/40 text-xs font-bold whitespace-nowrap"
                    >
                      <FileDown className="w-4 h-4" />
                      <span>{isAr ? 'ملف Excel (CSV)' : 'Excel (CSV)'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Order Acceptance Mode Switch (Manual vs Auto) + Physical Printer Status */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl bg-[#12100E] border border-[#2D261E] flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5 text-xs">
                    <div className="font-bold text-[#F5EFE6]">
                      {isAr ? `نظام قبول الطلبات من ${biz.menuNounAr}` : 'Customer Order Acceptance Mode'}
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
                        !canUseThermalPrinter
                          ? 'bg-red-950/60 text-red-300 border border-red-500/40'
                          : restaurant.printerConfig?.registered
                          ? 'bg-emerald-950/70 text-emerald-400 border border-emerald-500/35'
                          : 'bg-amber-950/60 text-amber-300 border border-amber-500/35'
                      }`}
                    >
                      {!canUseThermalPrinter ? <Lock className="w-4 h-4" /> : <Printer className="w-4 h-4" />}
                    </div>
                    <div>
                      <div className="font-bold text-[#F5EFE6]">
                        {!canUseThermalPrinter
                          ? isTrial
                            ? isAr
                              ? 'الطابعات مقفلة في التجربة المجانية 🔒'
                              : 'Printers Locked on Free Trial 🔒'
                            : isAr
                            ? 'انتهت التجربة — الطابعات متوقفة 🔒'
                            : 'Trial Ended — Printers Paused 🔒'
                          : restaurant.printerConfig?.registered
                          ? isAr
                            ? `الطابعة: ${restaurant.printerConfig.printerName} (${restaurant.printerConfig.paperWidth})`
                            : `Printer: ${restaurant.printerConfig.printerName} (${restaurant.printerConfig.paperWidth})`
                          : isAr
                          ? 'لم يتم تسجيل طابعة فعلية بعد'
                          : 'No POS printer registered'}
                      </div>
                      <div className="text-[11px] text-[#A89D8D]">
                        {!canUseThermalPrinter
                          ? isAr
                            ? 'اشترك في أي باقة ($9.99 / $14.99 / $19.99) لتفعيل تسجيل الطابعات والطباعة التلقائية.'
                            : 'Subscribe to any paid plan to unlock POS printer registration & auto-printing.'
                          : restaurant.printerConfig?.registered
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
                    onClick={() =>
                      !canUseThermalPrinter
                        ? requestUpgrade(
                            'starter',
                            isTrial ? 'الطابعات مفعّلة للمشتركين فقط' : 'انتهت التجربة — اشترك لاستعادة الطابعات',
                            isTrial ? 'Printers Unlocked on Paid Plans' : 'Trial Ended — Subscribe for Printers',
                            'تسجيل الطابعات والطباعة الحرارية يفتح مباشرة عند الاشتراك في أي باقة ($9.99 أو $14.99 أو $19.99).',
                            'Subscribe to any paid plan ($9.99, $14.99, or $19.99) to unlock POS printers immediately.'
                          )
                        : openSettingsCard('printers')
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#2D261E] hover:border-[#D4AF6A] text-xs font-bold text-[#D4AF6A] bg-[#191612] whitespace-nowrap"
                  >
                    {!canUseThermalPrinter && <Lock className="w-3.5 h-3.5" />}
                    <span>
                      {!canUseThermalPrinter
                        ? isAr
                          ? 'اشترك لفتح الطابعات'
                          : 'Subscribe to Unlock'
                        : restaurant.printerConfig?.registered
                        ? isAr
                          ? 'إعدادات الطابعة'
                          : 'Printer Settings'
                        : isAr
                        ? 'تسجيل طابعة الآن'
                        : 'Register Printer'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Search Orders by Order Number (#1, #2...), Customer Name or Phone */}
              <div className="p-3.5 rounded-2xl bg-[#12100E] border border-[#2D261E] flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-[#D4AF6A] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={orderSearchQuery}
                    onChange={(e) => setOrderSearchQuery(e.target.value)}
                    placeholder={
                      isAr
                        ? 'ابحث عن طلب برقم الطلب (مثال: #1 أو 15) أو اسم العميل أو رقمه...'
                        : 'Search by order # (e.g. #1, 15), customer name or phone...'
                    }
                    className="w-full bg-[#191612] border border-[#2D261E] rounded-xl ps-9 pe-9 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                  />
                  {orderSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setOrderSearchQuery('')}
                      aria-label={isAr ? 'مسح البحث' : 'Clear search'}
                      className="absolute end-2.5 top-1/2 -translate-y-1/2 text-[#A89D8D] hover:text-[#F5EFE6]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="text-xs font-mono-tabular text-[#A89D8D]">
                  {isAr
                    ? `عرض ${filteredOrders.length} من ${orders.length} طلب`
                    : `Showing ${filteredOrders.length} of ${orders.length}`}
                </div>
              </div>

              {filteredOrders.length === 0 ? (
                <div className="p-12 text-center border border-[#2D261E] rounded-2xl bg-[#12100E] space-y-3">
                  <Receipt className="w-8 h-8 text-[#7A7064] mx-auto" />
                  <p className="text-sm text-[#A89D8D]">
                    {isAr
                      ? `لا توجد طلبات واردة بعد. عندما يطلب أي عميل من ${biz.menuNounAr} العام سيظهر طلبه وإشعاره هنا فوراً.`
                      : `No orders yet. Customer orders placed from your public ${biz.menuNounEn.toLowerCase()} appear here automatically.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenPublicMenu(restaurant.slug)}
                    className="px-4 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285]"
                  >
                    {isAr ? `جرّب تقديم طلب من ${biz.menuNounAr} العام` : 'Test Customer Order Flow'}
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredOrders.map((order) => {
                    const isCancelled = order.status === 'cancelled';
                    const isCompleted = order.status === 'completed';
                    const isOrderLocked = isCancelled || isCompleted;
                    const statusMeta = ORDER_STATUS_LABELS[order.status];
                    const fulfillmentText =
                      order.fulfillmentType === 'delivery'
                        ? isAr
                          ? 'توصيل للموقع'
                          : 'Delivery'
                        : order.fulfillmentType === 'pickup'
                        ? isAr
                          ? biz.pickupLabelAr
                          : 'Pickup'
                        : isAr
                        ? `طاولة ${order.tableNumber || '01'}`
                        : `Table ${order.tableNumber || '01'}`;

                    return (
                      <article
                        key={order.id}
                        className={`p-5 rounded-2xl border space-y-4 ${
                          isCancelled
                            ? 'bg-rose-950/15 border-rose-500/50'
                            : isCompleted
                            ? 'bg-emerald-950/15 border-emerald-500/40'
                            : 'bg-[#12100E] border-[#2D261E]'
                        }`}
                      >
                        {isCancelled && (
                          <div className="px-3.5 py-2.5 rounded-xl bg-rose-950/75 border border-rose-500/50 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex flex-wrap items-center gap-2 font-extrabold text-rose-200">
                              <Lock className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                              <span>
                                {isAr
                                  ? 'طلب ملغى نهائياً — غير قابل للتعديل أو التحويل إلى مكتمل'
                                  : 'PERMANENTLY CANCELLED — LOCKED'}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-3 text-[11px] text-rose-100 font-semibold">
                              {order.cancelledByName && (
                                <span>
                                  {isAr
                                    ? `تم الإلغاء بمعرفة ${
                                        order.cancelledByRole === 'supervisor' ? 'المشرف' : 'المالك'
                                      }: ${order.cancelledByName}`
                                    : `Authorized by ${
                                        order.cancelledByRole === 'supervisor' ? 'Supervisor' : 'Owner'
                                      }: ${order.cancelledByName}`}
                                </span>
                              )}
                              {order.cancelledAt && (
                                <span className="font-mono-tabular text-rose-300" dir="ltr">
                                  {new Date(order.cancelledAt).toLocaleString()}
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                        {isCompleted && (
                          <div className="px-3.5 py-2.5 rounded-xl bg-emerald-950/70 border border-emerald-500/45 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex flex-wrap items-center gap-2 font-extrabold text-emerald-200">
                              <Lock className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                              <span>
                                {isAr
                                  ? 'طلب مكتمل نهائياً — مقفل ولا يمكن تغيير حالته'
                                  : 'COMPLETED — LOCKED (FINAL STATUS)'}
                              </span>
                            </div>
                            {order.completedAt && (
                              <span className="font-mono-tabular text-[11px] text-emerald-300 font-semibold" dir="ltr">
                                {new Date(order.completedAt).toLocaleString()}
                              </span>
                            )}
                          </div>
                        )}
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
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-semibold ${
                                  order.paymentMethod === 'card_pos'
                                    ? 'bg-sky-950/60 border-sky-500/40 text-sky-200'
                                    : 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
                                }`}
                              >
                                {order.paymentMethod === 'card_pos' ? (
                                  <CreditCard className="w-3 h-3" />
                                ) : (
                                  <Banknote className="w-3 h-3" />
                                )}
                                <span>
                                  {order.paymentMethod === 'card_pos'
                                    ? isAr
                                      ? 'بطاقة بنكية (POS)'
                                      : 'Card POS'
                                    : isAr
                                    ? 'نقداً (كاش)'
                                    : 'Cash'}
                                </span>
                              </span>
                              {(order.reminderCount || 0) > 0 && !isCancelled && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-950/75 border border-rose-500/45 text-rose-200 font-bold">
                                  <BellRing className="w-3 h-3" />
                                  <span>
                                    {isAr
                                      ? `تذكير العميل (${order.reminderCount})`
                                      : `Reminded (${order.reminderCount})`}
                                  </span>
                                </span>
                              )}
                              {order.posExternalOrderId ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-950/70 border border-sky-500/45 text-sky-200 font-bold">
                                  <Cable className="w-3 h-3" />
                                  <span>{isAr ? 'وارد من POS' : 'From POS'}</span>
                                </span>
                              ) : order.posSyncStatus === 'synced' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-950/70 border border-emerald-500/40 text-emerald-300 font-semibold">
                                  <Cable className="w-3 h-3" />
                                  <span>{isAr ? 'مزامن مع POS' : 'POS Synced'}</span>
                                </span>
                              ) : order.posSyncStatus === 'pending' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-950/70 border border-amber-500/40 text-amber-200 font-semibold">
                                  <Cable className="w-3 h-3" />
                                  <span>{isAr ? 'بانتظار الجسر' : 'POS Queued'}</span>
                                </span>
                              ) : order.posSyncStatus === 'failed' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-950/70 border border-rose-500/40 text-rose-200 font-semibold">
                                  <Cable className="w-3 h-3" />
                                  <span>{isAr ? 'تعثر POS' : 'POS Failed'}</span>
                                </span>
                              ) : null}
                              {order.acceptedAt && !isCancelled && (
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
                                    {order.floorNumber
                                      ? ` — ${isAr ? 'الطابق:' : 'Floor:'} ${order.floorNumber}`
                                      : ''}
                                    {order.apartmentNumber
                                      ? ` — ${isAr ? 'شقة:' : 'Apt:'} ${order.apartmentNumber}`
                                      : ''}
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
                                {!isOrderLocked && (
                                  <div className="p-2.5 rounded-xl bg-[#181410] border border-[#2D261E] flex flex-wrap items-center gap-2 text-[11px]">
                                    <Truck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                    {drivers.length > 0 && (
                                      <select
                                        value=""
                                        onChange={(e) => {
                                          const picked = drivers.find((d) => d.id === e.target.value);
                                          if (!picked) return;
                                          setDriverDrafts((prev) => ({
                                            ...prev,
                                            [order.id]: {
                                              driverName: picked.name,
                                              driverPhone: picked.phone,
                                              estimatedMinutes:
                                                prev[order.id]?.estimatedMinutes ??
                                                String(order.estimatedMinutes ?? 25),
                                            },
                                          }));
                                        }}
                                        className="bg-[#12100E] border border-[#D4AF6A]/40 rounded-lg px-2 py-1 text-[11px] text-[#D4AF6A] font-semibold focus:outline-none"
                                      >
                                        <option value="">
                                          {isAr ? 'اختر مندوب محفوظ...' : 'Pick saved courier...'}
                                        </option>
                                        {drivers.map((drv) => (
                                          <option key={drv.id} value={drv.id}>
                                            {drv.name} ({drv.phone})
                                          </option>
                                        ))}
                                      </select>
                                    )}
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
                                )}
                              </div>
                            )}
                            {order.deliveryNotes && (
                              <div className="text-xs text-[#A89D8D]">
                                {isAr ? 'ملاحظات:' : 'Notes:'} {order.deliveryNotes}
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {!isOrderLocked && (order.status === 'pending' || order.status === 'new') && (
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
                            {!isOrderLocked &&
                              (order.status === 'pending' ||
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
                              !isOrderLocked && (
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
                            {canCancelOrders && !isOrderLocked && (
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

                            {isCancelled ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-950/80 border border-rose-500/50 text-rose-200 text-xs font-extrabold">
                                <Lock className="w-3.5 h-3.5 text-rose-300" />
                                <span>{isAr ? 'ملغى نهائياً — مقفل' : 'Cancelled — Locked'}</span>
                              </span>
                            ) : isCompleted ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-950/80 border border-emerald-500/50 text-emerald-200 text-xs font-extrabold">
                                <Lock className="w-3.5 h-3.5 text-emerald-300" />
                                <span>{isAr ? 'مكتمل نهائياً — مقفل' : 'Completed — Locked'}</span>
                              </span>
                            ) : (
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
                                {canCancelOrders && (
                                  <option value="cancelled">{isAr ? 'ملغى' : 'Cancelled'}</option>
                                )}
                              </select>
                            )}

                            <button
                              type="button"
                              disabled={printingOrderId === order.id || deptPrintingKey !== null}
                              onClick={() => handleDepartmentPrintOrder(order, 'cashier')}
                              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold disabled:opacity-60 ${
                                !canUseThermalPrinter
                                  ? 'bg-amber-950/60 border border-amber-500/45 text-amber-200 hover:bg-amber-900/60'
                                  : 'bg-[#D4AF6A] text-[#090807] hover:bg-[#E2C285]'
                              }`}
                              title={
                                isAr
                                  ? 'طباعة فاتورة الكاشير كاملة بجميع الأصناف والأسعار'
                                  : 'Print full cashier receipt with all items and prices'
                              }
                            >
                              {!canUseThermalPrinter ? (
                                <Lock className="w-3.5 h-3.5" />
                              ) : (
                                <Printer className="w-3.5 h-3.5" />
                              )}
                              <span>
                                {printingOrderId === order.id || deptPrintingKey === `${order.id}:cashier:all`
                                  ? '...'
                                  : !canUseThermalPrinter
                                  ? isAr
                                    ? 'الطابعة مقفلة'
                                    : 'Printer Locked'
                                  : isAr
                                  ? 'طباعة الكاشير'
                                  : 'Print Cashier'}
                              </span>
                            </button>

                            <button
                              type="button"
                              disabled={deptPrintingKey !== null}
                              onClick={() => handleDepartmentPrintOrder(order, 'kitchen_only')}
                              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold disabled:opacity-60 ${
                                !canUseThermalPrinter
                                  ? 'bg-amber-950/40 border border-amber-500/35 text-amber-200 hover:bg-amber-900/40'
                                  : 'bg-emerald-950/75 border border-emerald-500/50 text-emerald-200 hover:bg-emerald-900/75'
                              }`}
                                title={
                                  isAr
                                    ? biz.printerDeptsHintAr
                                    : biz.printerDeptsHintEn
                                }
                              >
                                {!canUseThermalPrinter ? (
                                  <Lock className="w-3.5 h-3.5" />
                                ) : (
                                  <Printer className="w-3.5 h-3.5 text-emerald-300" />
                                )}
                                <span>
                                  {deptPrintingKey === `${order.id}:kitchen_only:all`
                                    ? '...'
                                    : isAr
                                    ? biz.printerDispatchBtnAr
                                    : biz.printerDispatchBtnEn}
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

                            {(() => {
                              const kitchenOnlyDepts = kitchenDepartments.filter((d) => d.enabled !== false && !d.isCashier);
                              const activeDepts = kitchenDepartments.filter((d) => d.enabled !== false);
                              if (activeDepts.length === 0) return null;
                              const selectedDeptId =
                                orderDeptPrintTarget[order.id] || kitchenOnlyDepts[0]?.id || activeDepts[0]?.id || '';
                              return (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={deptPrintingKey !== null}
                                    onClick={() => handleDepartmentPrintOrder(order, 'kitchen_only')}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-[#E6DCCB] text-xs font-semibold disabled:opacity-50"
                                    title={isAr ? 'إعادة طباعة أقسام المطبخ بدون أسعار' : 'Reprint kitchen departments'}
                                  >
                                    <RotateCcw className="w-3.5 h-3.5 text-[#D4AF6A]" />
                                    <span>{isAr ? 'إعادة المطبخ' : 'Reprint'}</span>
                                  </button>

                                  <div className="inline-flex items-center rounded-xl bg-[#191612] border border-[#2D261E] overflow-hidden">
                                    <select
                                      value={selectedDeptId}
                                      onChange={(e) =>
                                        setOrderDeptPrintTarget((prev) => ({
                                          ...prev,
                                          [order.id]: e.target.value,
                                        }))
                                      }
                                      className="bg-transparent px-2.5 py-1.5 text-[11px] text-[#F5EFE6] focus:outline-none"
                                    >
                                      {activeDepts.map((d) => (
                                        <option key={d.id} value={d.id} className="bg-[#12100E]">
                                          {isAr ? d.name : d.nameEn}
                                        </option>
                                      ))}
                                      <option value={UNASSIGNED_DEPT_ID} className="bg-[#12100E]">
                                        {isAr ? 'مطبخ عام (غير موزع)' : 'Unassigned Items'}
                                      </option>
                                    </select>
                                    <button
                                      type="button"
                                      disabled={deptPrintingKey !== null || !selectedDeptId}
                                      onClick={() =>
                                        handleDepartmentPrintOrder(order, 'department', selectedDeptId)
                                      }
                                      className="px-2.5 py-1.5 bg-[#D4AF6A]/15 hover:bg-[#D4AF6A]/25 border-s border-[#2D261E] text-[#D4AF6A] text-[11px] font-bold disabled:opacity-50"
                                    >
                                      {isAr ? 'طباعة قسم' : 'Print Dept'}
                                    </button>
                                  </div>
                                </div>
                              );
                            })()}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                          <div className="space-y-1.5">
                            {order.items.map((line, lineIdx) => (
                              <div key={`${line.itemId}-${lineIdx}`} className="space-y-0.5">
                                <div className="flex items-center justify-between text-[#E6DCCB]">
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
                                {line.notes && (
                                  <div className="text-[11px] text-[#D4AF6A] ps-3">
                                    • {line.notes}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>

                          <div className="md:border-s md:border-[#2D261E] md:ps-4 flex flex-col justify-between font-mono-tabular space-y-1">
                            <div className="flex justify-between text-[#A89D8D]">
                              <span>{isAr ? 'الخصم:' : 'Discount:'}</span>
                              <span>
                                -{order.currency}
                                {order.totalDiscount.toFixed(2)}
                              </span>
                            </div>
                            {order.fulfillmentType === 'delivery' && (
                              <div className="flex justify-between text-[#E6DCCB]">
                                <span>{isAr ? 'رسوم التوصيل:' : 'Delivery Fee:'}</span>
                                <span className={order.deliveryFee === 0 ? 'text-emerald-400 font-bold' : ''}>
                                  {order.deliveryFee > 0
                                    ? `${order.currency}${order.deliveryFee.toFixed(2)}`
                                    : isAr
                                    ? 'توصيل مجاني'
                                    : 'Free Delivery'}
                                </span>
                              </div>
                            )}
                            {order.updatedAt && order.updatedAt !== order.createdAt && (
                              <div className="flex justify-between text-[11px] text-sky-300">
                                <span>{isAr ? 'آخر تعديل:' : 'Updated:'}</span>
                                <span dir="ltr">
                                  {new Date(order.updatedAt).toLocaleTimeString(isAr ? 'ar-AE' : 'en-US', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </div>
                            )}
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
            );
          })()}

          {/* TAB 3: TABLES & RESERVATIONS */}
          {tab === 'tables' && (
            <div className="space-y-6">
              <div>
                <div className="text-xs text-[#A89D8D]">
                  {isAr ? biz.bookingsBreadcrumbAr : biz.bookingsBreadcrumbEn}
                </div>
                <h2 className="text-2xl font-extrabold text-[#F5EFE6] mt-0.5">
                  {isAr ? biz.bookingsTabAr : biz.bookingsTabEn}
                </h2>
                <p className="text-xs text-[#A89D8D] mt-1">
                  {isAr
                    ? biz.isFoodBusiness
                      ? `سمِّ طاولات ${biz.entitySingularAr} وحدّد عدد الكراسي ونوع الجلسة ليختار الزبون طاولته ويحجزها مباشرة.`
                      : `نظّم حجوزات ومواعيد ${biz.entitySingularAr} ليحجز عملاؤك مباشرةً.`
                    : biz.isFoodBusiness
                    ? 'Name your tables, set chair counts and seating types for live customer reservations.'
                    : `Manage live bookings and appointments for your ${biz.entitySingularEn.toLowerCase()}.`}
                </p>
              </div>

              {!canUseTables ? (
                <div className="p-6 rounded-2xl bg-[#12100E] border border-[#D4AF6A]/45 space-y-4">
                  <h3 className="text-lg font-extrabold text-[#F5EFE6]">
                    {isAr
                      ? 'إدارة الطاولات متوقفة مؤقتاً لانتهاء الاشتراك'
                      : 'Table Management Paused — Subscription Expired'}
                  </h3>
                  <p className="text-xs text-[#A89D8D] max-w-xl leading-relaxed">
                    {isAr
                      ? 'يرجى تجديد اشتراكك لإعادة فتح مخطط الصالة وإدارة الطاولات (التجريبية: 2 · الأساسية: 5 · الاحترافية: 7 · الأعمال: غير محدودة).'
                      : 'Renew your subscription to unlock visual floor-plan tables (Trial: 2 · Starter: 5 · Pro: 7 · Enterprise: unlimited).'}
                  </p>
                  {canShowUpgrade && (
                    <button
                      type="button"
                      onClick={() => {
                        setCheckoutPlan('starter');
                        switchTab('billing');
                      }}
                      className="px-5 py-2.5 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285]"
                    >
                      {isAr ? 'عرض الباقات وتجديد الاشتراك' : 'View Plans & Renew'}
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {/* Table Plan Quota Meter & View Switch */}
                  {(() => {
                    const upgradeInfo = getTableLimitUpgradeInfo();
                    return (
                      <div className="p-4 rounded-2xl bg-[#12100E] border border-[#2D261E] flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="flex flex-wrap items-center gap-3">
                          <div className="font-mono-tabular">
                            <span className="text-[#A89D8D] font-sans">
                              {isAr ? 'حد الطاولات في باقتك:' : 'Tables Quota:'}{' '}
                            </span>
                            <span className={`font-bold ${tablesLimitReached ? 'text-amber-300' : 'text-[#D4AF6A]'}`}>
                              {tables.length} / {effectivePlanLimits.maxTables === -1 ? '∞' : effectivePlanLimits.maxTables}
                            </span>
                          </div>
                          <span className="text-[#4A4137]">·</span>
                          <span className="text-[#A89D8D]">
                            {isAr ? upgradeInfo.currentAr : upgradeInfo.currentEn}
                          </span>
                          <span className="hidden md:inline text-[11px] text-[#7A7064]">
                            {isAr
                              ? '(التجريبية: 2 · الأساسية: 5 · الاحترافية: 7 · الأعمال: بلا حدود)'
                              : '(Trial: 2 · Starter: 5 · Pro: 7 · Enterprise: ∞)'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="inline-flex rounded-xl border border-[#2D261E] bg-[#191612] p-0.5">
                            <button
                              type="button"
                              onClick={() => setTablesViewMode('floor')}
                              className={`px-3 py-1 rounded-lg font-bold text-[11px] transition-colors ${
                                tablesViewMode === 'floor'
                                  ? 'bg-[#D4AF6A] text-[#090807]'
                                  : 'text-[#A89D8D] hover:text-[#F5EFE6]'
                              }`}
                            >
                              {isAr ? 'مخطط الصالة' : 'Floor Plan'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setTablesViewMode('cards')}
                              className={`px-3 py-1 rounded-lg font-bold text-[11px] transition-colors ${
                                tablesViewMode === 'cards'
                                  ? 'bg-[#D4AF6A] text-[#090807]'
                                  : 'text-[#A89D8D] hover:text-[#F5EFE6]'
                              }`}
                            >
                              {isAr ? 'البطاقات' : 'Cards'}
                            </button>
                          </div>
                          {tablesLimitReached && canShowUpgrade && (
                            <button
                              type="button"
                              onClick={() => {
                                setCheckoutPlan(upgradeInfo.plan);
                                switchTab('billing');
                              }}
                              className="px-3.5 py-1.5 rounded-xl bg-[#D4AF6A] text-[#090807] font-bold hover:bg-[#E2C285]"
                            >
                              {isAr ? upgradeInfo.ctaAr : upgradeInfo.ctaEn}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Add Table Form with Live Auto-Drawn Table & Chairs Preview */}
                  <form
                    onSubmit={handleAddTable}
                    className="p-5 rounded-2xl bg-[#12100E] border border-[#2D261E] grid grid-cols-1 lg:grid-cols-12 gap-4 items-center"
                  >
                    <div className="lg:col-span-2 flex flex-col items-center justify-center p-2 rounded-xl bg-[#090807] border border-[#241E17]">
                      <TableGlyphSvg
                        shape={newTableShape}
                        chairs={Math.max(1, Math.min(30, Number(newTableChairs) || 4))}
                        status="available"
                        label={newTableNumber.trim() || (isAr ? 'معاينة' : 'New')}
                        size="sm"
                      />
                      <span className="text-[10px] text-[#A89D8D] -mt-1">
                        {isAr ? 'معاينة تلقائية للكراسي' : 'Live auto-draw'}
                      </span>
                    </div>

                    <div className="lg:col-span-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
                      <div>
                        <label className="block text-xs font-semibold text-[#E6DCCB] mb-1">
                          {isAr ? 'اسم / رقم الطاولة' : 'Table Name / Number'}
                        </label>
                        <input
                          type="text"
                          required
                          value={newTableNumber}
                          onChange={(e) => setNewTableNumber(e.target.value)}
                          placeholder={isAr ? 'مثال: 04 أو VIP' : 'e.g. 04'}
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
                          {isAr ? 'شكل الطاولة' : 'Shape'}
                        </label>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => setNewTableShape('rectangle')}
                            className={`py-2 rounded-xl border text-xs font-bold transition-colors ${
                              newTableShape === 'rectangle'
                                ? 'bg-[#D4AF6A] text-[#090807] border-[#D4AF6A]'
                                : 'bg-[#191612] text-[#A89D8D] border-[#2D261E] hover:text-[#F5EFE6]'
                            }`}
                          >
                            {isAr ? 'مستطيلة' : 'Rect'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setNewTableShape('circle')}
                            className={`py-2 rounded-xl border text-xs font-bold transition-colors ${
                              newTableShape === 'circle'
                                ? 'bg-[#D4AF6A] text-[#090807] border-[#D4AF6A]'
                                : 'bg-[#191612] text-[#A89D8D] border-[#2D261E] hover:text-[#F5EFE6]'
                            }`}
                          >
                            {isAr ? 'دائرية' : 'Circle'}
                          </button>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#E6DCCB] mb-1">
                          {isAr ? 'نوع الجلسة' : 'Zone Type'}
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
                          {isAr ? 'ملاحظة / موقع' : 'Location Note'}
                        </label>
                        <input
                          type="text"
                          value={newTableNotes}
                          onChange={(e) => setNewTableNotes(e.target.value)}
                          placeholder={isAr ? 'بجوار النافذة' : 'Near window'}
                          className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={tableBusy || isExpired}
                        className="py-2 px-4 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285] whitespace-nowrap disabled:opacity-50"
                      >
                        {tableBusy ? '...' : isAr ? '+ إضافة طاولة' : '+ Add Table'}
                      </button>
                    </div>
                  </form>

                  {/* Interactive Visual Floor Plan OR Classic Cards View */}
                  {tablesViewMode === 'floor' ? (
                    <FloorPlanBoard
                      tables={tables}
                      orders={orders}
                      reservations={reservations}
                      currency={restaurant.currency}
                      isAr={isAr}
                      isExpired={isExpired}
                      nowTickMs={nowOrderTickMs}
                      tableTypeLabels={TABLE_TYPE_LABELS}
                      onSaveLayout={handleSaveFloorLayout}
                      onUpdateTable={handleUpdateTableDetails}
                      onReleaseTable={handleReleaseTableEarly}
                      onDeleteTable={handleDeleteTable}
                    />
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {tables.map((tbl) => {
                        const isAvailable = tbl.status === 'available';
                        const activeRes = reservations.find(
                          (r) =>
                            r.tableId === tbl.id &&
                            r.status !== 'cancelled' &&
                            (!r.endsAt || new Date(r.endsAt).getTime() > nowOrderTickMs)
                        );
                        const remainingMins = activeRes?.endsAt
                          ? Math.max(
                              0,
                              Math.ceil((new Date(activeRes.endsAt).getTime() - nowOrderTickMs) / 60_000)
                            )
                          : null;

                        return (
                          <div
                            key={tbl.id}
                            className={`rounded-2xl bg-[#12100E] border overflow-hidden flex flex-col transition-colors ${
                              isAvailable ? 'border-emerald-500/40' : 'border-red-500/55'
                            }`}
                          >
                            <div className="relative h-28 w-full bg-[#090807] flex items-center justify-center overflow-hidden">
                              <TableGlyphSvg
                                shape={tbl.shape || 'rectangle'}
                                chairs={tbl.chairs}
                                status={tbl.status}
                                label={tbl.tableNumber}
                                size="sm"
                              />
                              <span
                                className={`absolute top-2 right-2 px-2 py-0.5 rounded-md text-[10px] font-extrabold border ${
                                  isAvailable
                                    ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-300'
                                    : 'bg-red-950/90 border-red-500/50 text-red-200'
                                }`}
                              >
                                {isAvailable
                                  ? isAr
                                    ? 'متاحة'
                                    : 'Available'
                                  : tbl.status === 'reserved'
                                  ? isAr
                                    ? 'محجوزة'
                                    : 'Reserved'
                                  : isAr
                                  ? 'مشغولة'
                                  : 'Occupied'}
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
                                <div className="text-sm font-extrabold text-[#F5EFE6]">
                                  {isAr ? `طاولة ${tbl.tableNumber}` : `Table ${tbl.tableNumber}`}
                                </div>
                                <div className="text-xs text-[#E6DCCB] flex items-center gap-2 font-mono-tabular">
                                  <Users className="w-3.5 h-3.5 text-[#D4AF6A]" />
                                  <span>
                                    {tbl.chairs} {isAr ? 'كراسي' : 'chairs'}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-sans text-[#A89D8D]">
                                    {isAr
                                      ? TABLE_TYPE_LABELS[tbl.tableType].ar
                                      : TABLE_TYPE_LABELS[tbl.tableType].en}
                                  </span>
                                </div>
                                {!isAvailable && activeRes && (
                                  <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-950/70 border border-amber-500/40 text-[11px] font-bold text-amber-300 font-mono-tabular">
                                    <Timer className="w-3 h-3 shrink-0" />
                                    <span>
                                      {activeRes.time}
                                      {activeRes.endTime ? ` ← ${activeRes.endTime}` : ''}
                                      {remainingMins !== null
                                        ? ` (${remainingMins}${isAr ? ' د' : 'm'})`
                                        : ''}
                                    </span>
                                  </div>
                                )}
                                {tbl.notes && <p className="text-xs text-[#A89D8D]">{tbl.notes}</p>}
                              </div>

                              <div className="space-y-2">
                                <button
                                  type="button"
                                  disabled={isExpired || releasingTableId === tbl.id}
                                  onClick={() =>
                                    isAvailable
                                      ? handleTableStatusChange(tbl.id, 'occupied')
                                      : handleReleaseTableEarly(tbl.id)
                                  }
                                  className={`w-full py-1.5 px-2.5 rounded-lg text-[11px] font-extrabold transition-colors disabled:opacity-50 ${
                                    isAvailable
                                      ? 'bg-red-600/90 hover:bg-red-500 text-white'
                                      : 'bg-emerald-600/90 hover:bg-emerald-500 text-white'
                                  }`}
                                >
                                  {releasingTableId === tbl.id
                                    ? '...'
                                    : isAvailable
                                    ? isAr
                                      ? 'فتح الطاولة (أحمر)'
                                      : 'Open Table (Red)'
                                    : isAr
                                    ? 'إغلاق وتفريغ (أخضر)'
                                    : 'Close & Free (Green)'}
                                </button>
                                <select
                                  value={tbl.status}
                                  disabled={isExpired}
                                  onChange={(e) =>
                                    handleTableStatusChange(tbl.id, e.target.value as TableStatus)
                                  }
                                  className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-2.5 py-1.5 text-xs text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A] disabled:opacity-50"
                                >
                                  <option value="available">{isAr ? 'متاحة (أخضر)' : 'Available (Green)'}</option>
                                  <option value="reserved">{isAr ? 'محجوزة' : 'Reserved'}</option>
                                  <option value="occupied">{isAr ? 'مشغولة (أحمر)' : 'Occupied (Red)'}</option>
                                </select>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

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
                            <th className="py-3 px-4 text-start">{isAr ? 'التاريخ ومن ← إلى' : 'Date & From → To'}</th>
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
                                <div className="text-[#A89D8D] mt-0.5">
                                  {res.time}
                                  {res.endTime ? ` ← ${res.endTime}` : ''}
                                  {res.durationMinutes ? ` · ${res.durationMinutes} ${isAr ? 'د' : 'm'}` : ''}
                                </div>
                              </td>
                              <td className="py-3 px-4 space-y-1">
                                <span
                                  className={`px-2 py-0.5 rounded-md font-semibold border inline-block ${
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
                                {res.cancelReason && (
                                  <div className="text-[11px] text-rose-300 max-w-[180px] truncate" title={res.cancelReason}>
                                    {res.cancelReason}
                                  </div>
                                )}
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
                  <div className="text-xs text-[#A89D8D]">
                    {isAr ? biz.catalogBreadcrumbAr : biz.catalogBreadcrumbEn}
                  </div>
                  <h2 className="text-2xl font-extrabold text-[#F5EFE6] mt-0.5">
                    {isAr ? `${biz.catalogTabAr} والخصومات` : `${biz.catalogTabEn} & Discounts`}
                  </h2>
                  <p className="text-xs text-[#A89D8D] mt-1">
                    {isAr
                      ? `نظّم أقسام ${biz.entitySingularAr} وأضف ال${biz.itemPluralAr} بالصور والأسعار والخصومات.`
                      : `Manage your ${biz.categoryPluralEn.toLowerCase()}, ${biz.itemPluralEn.toLowerCase()}, prices, and instant discounts.`}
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
                    <span className={`font-bold ${isExpired ? 'text-red-300' : 'text-[#D4AF6A]'}`}>
                      {isExpired
                        ? isAr
                          ? `منتهي — يظهر للزبائن حد الباقة المجانية فقط (${FREE_TRIAL_LIMITS.maxCategories} أقسام و ${FREE_TRIAL_LIMITS.maxItems} صنفاً) لحين التجديد`
                          : `Expired — Showing Free Tier cap only (${FREE_TRIAL_LIMITS.maxCategories} categories & ${FREE_TRIAL_LIMITS.maxItems} dishes) until renewal`
                        : isTrial
                        ? isAr
                          ? `الخطة المجانية (حتى ${FREE_TRIAL_LIMITS.maxItems} صنفاً و ${FREE_TRIAL_LIMITS.maxCategories} أقسام)`
                          : `Free Trial (Up to ${FREE_TRIAL_LIMITS.maxItems} dishes & ${FREE_TRIAL_LIMITS.maxCategories} categories)`
                        : effectivePlanLimits.maxItems === -1 && effectivePlanLimits.maxCategories === -1
                        ? isAr
                          ? `${currentPlan.nameAr}${restaurant.billingCycle === 'annual' ? ' السنوية' : ''} (بلا حدود ∞)`
                          : `${currentPlan.nameEn}${restaurant.billingCycle === 'annual' ? ' Annual' : ''} (Unlimited ∞)`
                        : isAr
                        ? `${currentPlan.nameAr} (حتى ${effectivePlanLimits.maxItems} صنفاً و ${effectivePlanLimits.maxCategories} أقسام)`
                        : `${currentPlan.nameEn} (Up to ${effectivePlanLimits.maxItems} dishes & ${effectivePlanLimits.maxCategories} categories)`}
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
                      {sortedCategories.length} / {effectivePlanLimits.maxCategories === -1 ? '∞' : effectivePlanLimits.maxCategories}
                    </span>
                  </div>
                </div>
                {canShowUpgrade && (
                  <button
                    type="button"
                    onClick={() => {
                      setCheckoutPlan(
                        isTrial
                          ? 'starter'
                          : effectivePlanId === 'starter'
                          ? 'pro'
                          : 'enterprise'
                      );
                      switchTab('billing');
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-[#D4AF6A]/15 border border-[#D4AF6A]/45 text-[#D4AF6A] hover:bg-[#D4AF6A] hover:text-[#090807] text-xs font-bold transition-colors"
                  >
                    {isAr ? 'ترقية إلى باقة أعلى / بلا حدود' : 'Upgrade Plan'}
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
                  className="flex-1 min-w-[200px] bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2.5 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                />
                <input
                  type="text"
                  value={newCatNameEn}
                  onChange={(e) => setNewCatNameEn(e.target.value)}
                  placeholder={isAr ? 'الاسم بالإنجليزية (اختياري)' : 'English name (optional)'}
                  className="flex-1 min-w-[150px] bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2.5 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                />
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-[#A89D8D] whitespace-nowrap">
                    {isAr ? 'رقم الترتيب:' : 'Order #:'}
                  </span>
                  <select
                    value={newCatSortOrder}
                    onChange={(e) => setNewCatSortOrder(e.target.value)}
                    className="bg-[#191612] border border-[#2D261E] rounded-xl px-2.5 py-2.5 text-xs font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                  >
                    <option value="">
                      {isAr ? `الأخير (${sortedCategories.length + 1})` : `Last (#${sortedCategories.length + 1})`}
                    </option>
                    {Array.from({ length: sortedCategories.length + 1 }, (_, i) => i + 1).map((pos) => (
                      <option key={pos} value={String(pos)}>
                        {pos === 1
                          ? isAr
                            ? '1 (الأول)'
                            : '1 (First)'
                          : pos === sortedCategories.length + 1
                          ? isAr
                            ? `${pos} (الأخير)`
                            : `${pos} (Last)`
                          : String(pos)}
                      </option>
                    ))}
                  </select>
                </div>
                {kitchenDepartments.length > 0 && (
                  <select
                    value={newCatDeptId}
                    onChange={(e) => setNewCatDeptId(e.target.value)}
                    className="bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2.5 text-xs text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                  >
                    <option value="">{isAr ? 'قسم المطبخ: تلقائي/الكل' : 'Kitchen Dept: Auto'}</option>
                    {kitchenDepartments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {isAr ? d.name : d.nameEn}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="submit"
                  disabled={catBusy || isExpired}
                  className={`px-4 py-2.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-colors disabled:opacity-50 ${
                    categoriesLimitReached
                      ? 'bg-amber-500/20 border border-amber-500/50 text-amber-200 hover:bg-amber-500/30'
                      : 'bg-[#D4AF6A] text-[#090807] hover:bg-[#E2C285]'
                  }`}
                >
                  {catBusy
                    ? '...'
                    : categoriesLimitReached
                    ? isAr
                      ? `وصلت للحد (${sortedCategories.length}/${effectivePlanLimits.maxCategories}) — ترقية`
                      : `Limit (${sortedCategories.length}/${effectivePlanLimits.maxCategories}) — Upgrade`
                    : isAr
                    ? 'حفظ وإضافة القسم'
                    : 'Save & Add Category'}
                </button>
              </form>

              {sortedCategories.length > 0 && (
                <div className="p-4 rounded-2xl bg-[#12100E] border border-[#D4AF6A]/35 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <ArrowUpDown className="w-4 h-4 text-[#D4AF6A]" />
                      <div>
                        <div className="text-xs font-extrabold text-[#F5EFE6]">
                          {isAr
                            ? `ترتيب عرض الأقسام في ${biz.menuNounAr} (من 1 الأول إلى ${sortedCategories.length} الأخير)`
                            : `Category Display Order (1 First → ${sortedCategories.length} Last)`}
                        </div>
                        <p className="text-[11px] text-[#A89D8D]">
                          {isAr
                            ? 'اختر رقم كل قسم (1 = أول قسم يظهر للزبون، ...، والأخير في القائمة) أو بدّل بالأسهم ويُحفظ فوراً وبشكل دائم.'
                            : 'Pick each category position (1..N) or nudge up/down; saved permanently to database & live page.'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCatOrderEditorOpen((p) => !p)}
                      className="px-3 py-1.5 rounded-lg border border-[#2D261E] text-[11px] font-bold text-[#D4AF6A] hover:border-[#D4AF6A]"
                    >
                      {catOrderEditorOpen
                        ? isAr
                          ? 'إخفاء جدول الترتيب'
                          : 'Hide Order Panel'
                        : isAr
                        ? 'عرض وتعديل الترتيب (1..N)'
                        : 'Edit Order (1..N)'}
                    </button>
                  </div>

                  {catOrderEditorOpen && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
                      {sortedCategories.map((cat, idx) => {
                        const pos = idx + 1;
                        const catItemCount = items.filter((it) => it.categoryId === cat.id).length;
                        const catHiddenByExpiry = isExpired && !activeFreeCategoryIds.has(cat.id);
                        return (
                          <div
                            key={`ord_${cat.id}`}
                            className={`flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#191612] border ${
                              catHiddenByExpiry ? 'border-red-500/35 opacity-60' : 'border-[#2D261E]'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="w-7 h-7 rounded-lg bg-[#D4AF6A]/15 border border-[#D4AF6A]/45 text-[#D4AF6A] text-xs font-extrabold font-mono-tabular flex items-center justify-center shrink-0">
                                {pos}
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-[#F5EFE6] truncate flex items-center gap-1.5">
                                  <span className="truncate">{isAr ? cat.name : cat.nameEn}</span>
                                  {catHiddenByExpiry && (
                                    <span className="shrink-0 text-[9px] px-1.5 py-0.5 rounded bg-red-950/70 border border-red-500/40 text-red-300">
                                      {isAr ? 'مخفي' : 'Hidden'}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-[#A89D8D]">
                                  {pos === 1
                                    ? isAr
                                      ? `الأول في ${biz.menuNounAr}`
                                      : 'First'
                                    : pos === sortedCategories.length
                                    ? isAr
                                      ? `الأخير في ${biz.menuNounAr}`
                                      : 'Last'
                                    : isAr
                                    ? `الترتيب رقم ${pos}`
                                    : `Position #${pos}`}{' '}
                                  · {catItemCount} {isAr ? 'صنف' : 'items'}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <select
                                aria-label={isAr ? `ترتيب ${cat.name}` : `Order ${cat.nameEn}`}
                                disabled={catOrderBusy || isExpired || sortedCategories.length <= 1}
                                value={String(pos)}
                                onChange={(e) => handleMoveCategoryToPosition(cat.id, Number(e.target.value))}
                                className="bg-[#090807] border border-[#2D261E] rounded-lg px-2 py-1 text-xs font-mono-tabular font-bold text-[#D4AF6A] focus:outline-none focus:border-[#D4AF6A] disabled:opacity-45"
                              >
                                {sortedCategories.map((_, optIdx) => {
                                  const optNum = optIdx + 1;
                                  return (
                                    <option key={optNum} value={String(optNum)}>
                                      {optNum === 1
                                        ? isAr
                                          ? '1 (أول)'
                                          : '#1'
                                        : optNum === sortedCategories.length
                                        ? isAr
                                          ? `${optNum} (أخير)`
                                          : `#${optNum} Last`
                                        : `#${optNum}`}
                                    </option>
                                  );
                                })}
                              </select>
                              <button
                                type="button"
                                disabled={catOrderBusy || isExpired || idx === 0}
                                onClick={() => handleMoveCategoryToPosition(cat.id, pos - 1)}
                                title={isAr ? 'تقديم للأعلى' : 'Move up'}
                                className="p-1.5 rounded-lg bg-[#090807] border border-[#2D261E] text-[#A89D8D] hover:text-[#D4AF6A] disabled:opacity-30"
                              >
                                <ChevronUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={catOrderBusy || isExpired || idx === sortedCategories.length - 1}
                                onClick={() => handleMoveCategoryToPosition(cat.id, pos + 1)}
                                title={isAr ? 'تأخير للأسفل' : 'Move down'}
                                className="p-1.5 rounded-lg bg-[#090807] border border-[#2D261E] text-[#A89D8D] hover:text-[#D4AF6A] disabled:opacity-30"
                              >
                                <ChevronDown className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {editingCatId && (
                <form
                  onSubmit={handleSaveCategoryEdit}
                  className="p-4 rounded-2xl bg-[#191612] border border-[#D4AF6A]/45 flex flex-wrap items-center gap-3"
                >
                  <span className="text-xs font-bold text-[#D4AF6A] whitespace-nowrap">
                    {isAr ? 'تعديل القسم:' : 'Edit Category:'}
                  </span>
                  <input
                    type="text"
                    required
                    value={editCatName}
                    onChange={(e) => setEditCatName(e.target.value)}
                    placeholder={isAr ? 'اسم القسم بالعربية' : 'Arabic Name'}
                    className="flex-1 min-w-[160px] bg-[#12100E] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                  />
                  <input
                    type="text"
                    value={editCatNameEn}
                    onChange={(e) => setEditCatNameEn(e.target.value)}
                    placeholder={isAr ? 'الاسم بالإنجليزية' : 'English Name'}
                    className="flex-1 min-w-[150px] bg-[#12100E] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                  />
                  <select
                    value={editCatSortOrder}
                    onChange={(e) => setEditCatSortOrder(e.target.value)}
                    className="bg-[#12100E] border border-[#2D261E] rounded-xl px-2.5 py-2 text-xs font-mono-tabular text-[#D4AF6A] focus:outline-none focus:border-[#D4AF6A]"
                  >
                    {Array.from({ length: Math.max(1, sortedCategories.length) }, (_, i) => i + 1).map(
                      (pos) => (
                        <option key={pos} value={String(pos)}>
                          {isAr ? `الترتيب #${pos}` : `Order #${pos}`}
                        </option>
                      )
                    )}
                  </select>
                  {kitchenDepartments.length > 0 && (
                    <select
                      value={editCatDeptId}
                      onChange={(e) => setEditCatDeptId(e.target.value)}
                      className="bg-[#12100E] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                    >
                      <option value="">{isAr ? 'بدون قسم مطبخ محدد' : 'No specific kitchen dept'}</option>
                      {kitchenDepartments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {isAr ? d.name : d.nameEn}
                        </option>
                      ))}
                    </select>
                  )}
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={catBusy || isExpired}
                      className="px-4 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285] disabled:opacity-50"
                    >
                      {catBusy ? '...' : isAr ? 'حفظ التعديل' : 'Save'}
                    </button>
                    <button
                      type="button"
                      disabled={catBusy || isExpired}
                      onClick={() => requestDeleteCategory(editingCatId)}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-red-950/60 border border-red-500/40 text-red-300 text-xs font-bold hover:bg-red-900/60 disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{isAr ? 'حذف القسم' : 'Delete Category'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingCatId(null)}
                      className="px-3 py-2 rounded-xl border border-[#2D261E] text-xs text-[#A89D8D] hover:text-[#F5EFE6]"
                    >
                      {isAr ? 'إلغاء' : 'Cancel'}
                    </button>
                  </div>
                </form>
              )}

              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCatFilter('all')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap ${
                      catFilter === 'all'
                        ? 'bg-[#D4AF6A] text-[#090807] font-bold'
                        : 'bg-[#12100E] border border-[#2D261E] text-[#E6DCCB] hover:border-[#D4AF6A]/50'
                    }`}
                  >
                    {isAr ? `الكل (${items.length})` : `All (${items.length})`}
                  </button>
                  {sortedCategories.map((cat, idx) => {
                    const catHiddenByExpiry = isExpired && !activeFreeCategoryIds.has(cat.id);
                    return (
                      <div
                        key={cat.id}
                        className={`inline-flex items-center rounded-xl border overflow-hidden ${
                          catHiddenByExpiry ? 'opacity-55 border-red-500/35 bg-[#12100E]' : ''
                        } ${
                          !catHiddenByExpiry && catFilter === cat.id
                            ? 'border-[#D4AF6A] bg-[#D4AF6A]/15'
                            : !catHiddenByExpiry
                            ? 'border-[#2D261E] bg-[#12100E]'
                            : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setCatFilter(cat.id)}
                          className={`px-3 py-2 text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5 ${
                            catFilter === cat.id ? 'text-[#D4AF6A] font-bold' : 'text-[#E6DCCB]'
                          }`}
                        >
                          <span className="font-mono-tabular text-[10px] px-1.5 py-0.5 rounded bg-[#090807] border border-[#2D261E] text-[#D4AF6A]">
                            #{idx + 1}
                          </span>
                          <span>{isAr ? cat.name : cat.nameEn}</span>
                          {catHiddenByExpiry && (
                            <span className="px-1.5 py-0.5 rounded bg-red-950/70 border border-red-500/40 text-[9px] text-red-300 font-bold">
                              {isAr ? 'مخفي لحين التجديد' : 'Hidden'}
                            </span>
                          )}
                          {cat.kitchenDepartmentId && (() => {
                            const linkedDept = kitchenDepartments.find(
                              (d) => d.id === cat.kitchenDepartmentId
                            );
                            return linkedDept ? (
                              <span className="ms-1 px-1.5 py-0.5 rounded bg-[#191612] border border-[#D4AF6A]/35 text-[10px] text-[#D4AF6A]">
                                {isAr ? linkedDept.name : linkedDept.nameEn}
                              </span>
                            ) : null;
                          })()}
                        </button>
                      <button
                        type="button"
                        disabled={isExpired || catBusy}
                        onClick={() => {
                          setEditingCatId(cat.id);
                          setEditCatName(cat.name);
                          setEditCatNameEn(cat.nameEn || '');
                          setEditCatDeptId(cat.kitchenDepartmentId || '');
                          setEditCatSortOrder(String(idx + 1));
                        }}
                        title={isAr ? 'تعديل القسم' : 'Edit category'}
                        className="px-2 py-2 text-[#A89D8D] hover:text-[#D4AF6A] border-s border-[#2D261E] disabled:opacity-40"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                        <button
                          type="button"
                          disabled={isExpired || catBusy}
                          onClick={() => requestDeleteCategory(cat.id)}
                          title={isAr ? 'حذف القسم' : 'Delete category'}
                          className="inline-flex items-center gap-1 px-2.5 py-2 text-red-400 hover:bg-red-950/60 border-s border-[#2D261E] text-[11px] font-bold disabled:opacity-40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{isAr ? 'حذف' : 'Delete'}</span>
                        </button>
                      </div>
                    );
                  })}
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
                <>
                  {/* Mobile cards with always-visible Order (1..N), Edit/Save & Delete actions */}
                  <div className="grid grid-cols-1 gap-3 md:hidden">
                    {filteredItems.map((item) => {
                      const cat = categories.find((c) => c.id === item.categoryId);
                      const hiddenByExpiry = isExpired && !activeFreeItemIds.has(item.id);
                      const posInfo = itemPositionMap.get(item.id) || { pos: 1, total: 1 };
                      return (
                        <div
                          key={`m_${item.id}`}
                          className={`p-4 rounded-2xl bg-[#12100E] border space-y-3 ${
                            hiddenByExpiry ? 'opacity-60 border-red-500/35' : 'border-[#2D261E]'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <img
                              src={
                                (item.imageUrls && item.imageUrls[0]) ||
                                item.imageUrl ||
                                PRESET_DISH_IMAGES[0].url
                              }
                              alt={item.name}
                              referrerPolicy="no-referrer"
                              className="w-14 h-14 rounded-xl object-cover border border-[#2D261E] shrink-0"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <div className="font-bold text-sm text-[#F5EFE6] truncate flex items-center gap-1.5">
                                  <span className="font-mono-tabular text-[10px] px-1.5 py-0.5 rounded bg-[#090807] border border-[#2D261E] text-[#D4AF6A] shrink-0">
                                    #{posInfo.pos}
                                  </span>
                                  <span className="truncate">{isAr ? item.name : item.nameEn}</span>
                                </div>
                                <div className="text-sm font-extrabold font-mono-tabular text-[#D4AF6A] shrink-0">
                                  {restaurant.currency}
                                  {item.discountedPrice.toFixed(2)}
                                </div>
                              </div>
                              <div className="text-[11px] text-[#A89D8D] mt-0.5 flex flex-wrap items-center gap-1.5">
                                <span>{cat ? (isAr ? cat.name : cat.nameEn) : '—'}</span>
                                {hiddenByExpiry && (
                                  <span className="px-1.5 py-0.5 rounded bg-red-950/70 border border-red-500/40 text-[10px] font-bold text-red-300">
                                    {isAr ? 'مخفي لحين التجديد' : 'Hidden until renewal'}
                                  </span>
                                )}
                              </div>
                              {(isAr ? item.description : item.descriptionEn || item.description) && (
                                <p className="text-xs text-[#A89D8D] line-clamp-2 mt-1">
                                  {isAr ? item.description : item.descriptionEn || item.description}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#2D261E]">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isExpired}
                                onClick={() => handleToggleAvailable(item)}
                                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border ${
                                  item.available
                                    ? 'bg-[#D4AF6A]/15 border-[#D4AF6A]/40 text-[#D4AF6A]'
                                    : 'bg-[#191612] border-[#2D261E] text-[#A89D8D]'
                                }`}
                              >
                                {item.available
                                  ? isAr
                                    ? `ظاهر بـ${biz.menuNounAr}`
                                    : 'Visible'
                                  : isAr
                                  ? 'موقوف مؤقتاً'
                                  : 'Paused'}
                              </button>
                              {posInfo.total > 1 && (
                                <div className="inline-flex items-center gap-1">
                                  <select
                                    aria-label={isAr ? `ترتيب ${item.name}` : `Order ${item.nameEn}`}
                                    disabled={itemOrderBusy || isExpired}
                                    value={String(posInfo.pos)}
                                    onChange={(e) => handleMoveItemToPosition(item, Number(e.target.value))}
                                    className="bg-[#090807] border border-[#2D261E] rounded-lg px-2 py-1 text-[11px] font-mono-tabular font-bold text-[#D4AF6A] disabled:opacity-45"
                                  >
                                    {Array.from({ length: posInfo.total }, (_, idx) => idx + 1).map((n) => (
                                      <option key={n} value={String(n)}>
                                        {n === 1
                                          ? isAr
                                            ? '1 (أول)'
                                            : '#1'
                                          : n === posInfo.total
                                          ? isAr
                                            ? `${n} (أخير)`
                                            : `#${n} Last`
                                          : `#${n}`}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    disabled={itemOrderBusy || isExpired || posInfo.pos <= 1}
                                    onClick={() => handleMoveItemToPosition(item, posInfo.pos - 1)}
                                    title={isAr ? 'تقديم للأعلى' : 'Move up'}
                                    className="p-1 rounded-lg bg-[#090807] border border-[#2D261E] text-[#A89D8D] hover:text-[#D4AF6A] disabled:opacity-30"
                                  >
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={itemOrderBusy || isExpired || posInfo.pos >= posInfo.total}
                                    onClick={() => handleMoveItemToPosition(item, posInfo.pos + 1)}
                                    title={isAr ? 'تأخير للأسفل' : 'Move down'}
                                    className="p-1 rounded-lg bg-[#090807] border border-[#2D261E] text-[#A89D8D] hover:text-[#D4AF6A] disabled:opacity-30"
                                  >
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={isExpired}
                                onClick={() => openEditItemModal(item)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#D4AF6A]/15 border border-[#D4AF6A]/40 text-[#D4AF6A] text-xs font-bold"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>{isAr ? 'تعديل / حفظ' : 'Edit'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={isExpired}
                                onClick={() => requestDeleteItem(item)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-red-950/60 border border-red-500/40 text-red-300 text-xs font-bold"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>{isAr ? 'حذف' : 'Delete'}</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop table */}
                  <div className="hidden md:block border border-[#2D261E] rounded-2xl bg-[#12100E] overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-start border-collapse">
                      <thead>
                        <tr className="border-b border-[#2D261E] bg-[#191612] text-xs text-[#A89D8D]">
                          <th className="py-3 px-4 font-semibold text-start">
                            {isAr ? 'الصنف والوصف' : biz.isFoodBusiness ? 'Dish & Description' : 'Item & Description'}
                          </th>
                          <th className="py-3 px-4 font-semibold text-start">
                            {isAr ? 'القسم' : 'Category'}
                          </th>
                          <th className="py-3 px-4 font-semibold text-start">
                            {isAr ? 'الترتيب بالقسم' : 'Display Order'}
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
                          const hiddenByExpiry = isExpired && !activeFreeItemIds.has(item.id);
                          const posInfo = itemPositionMap.get(item.id) || { pos: 1, total: 1 };
                          return (
                            <tr
                              key={item.id}
                              className={`hover:bg-[#191612]/60 transition-colors ${
                                hiddenByExpiry ? 'opacity-55' : ''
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
                                      {(isAr ? item.description : item.descriptionEn || item.description) || '—'}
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
                                          <span className="text-[#E6DCCB]">
                                            · {isAr ? item.cookingMethod : item.cookingMethodEn || item.cookingMethod}
                                          </span>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="py-3.5 px-4 text-xs text-[#E6DCCB] whitespace-nowrap">
                                {cat ? (isAr ? cat.name : cat.nameEn) : '—'}
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                {posInfo.total <= 1 ? (
                                  <span className="inline-flex items-center px-2 py-1 rounded-lg bg-[#090807] border border-[#2D261E] text-xs font-mono-tabular font-bold text-[#D4AF6A]">
                                    #1
                                  </span>
                                ) : (
                                  <div className="inline-flex items-center gap-1">
                                    <select
                                      aria-label={isAr ? `ترتيب ${item.name}` : `Order ${item.nameEn}`}
                                      disabled={itemOrderBusy || isExpired}
                                      value={String(posInfo.pos)}
                                      onChange={(e) => handleMoveItemToPosition(item, Number(e.target.value))}
                                      className="bg-[#090807] border border-[#2D261E] rounded-lg px-2 py-1 text-xs font-mono-tabular font-bold text-[#D4AF6A] focus:outline-none focus:border-[#D4AF6A] disabled:opacity-45"
                                    >
                                      {Array.from({ length: posInfo.total }, (_, idx) => idx + 1).map((n) => (
                                        <option key={n} value={String(n)}>
                                          {n === 1
                                            ? isAr
                                              ? '1 (أول)'
                                              : '#1 First'
                                            : n === posInfo.total
                                            ? isAr
                                              ? `${n} (أخير)`
                                              : `#${n} Last`
                                            : `#${n}`}
                                        </option>
                                      ))}
                                    </select>
                                    <button
                                      type="button"
                                      disabled={itemOrderBusy || isExpired || posInfo.pos <= 1}
                                      onClick={() => handleMoveItemToPosition(item, posInfo.pos - 1)}
                                      title={isAr ? 'تقديم للأعلى' : 'Move up'}
                                      className="p-1.5 rounded-lg bg-[#090807] border border-[#2D261E] text-[#A89D8D] hover:text-[#D4AF6A] disabled:opacity-30"
                                    >
                                      <ChevronUp className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={itemOrderBusy || isExpired || posInfo.pos >= posInfo.total}
                                      onClick={() => handleMoveItemToPosition(item, posInfo.pos + 1)}
                                      title={isAr ? 'تأخير للأسفل' : 'Move down'}
                                      className="p-1.5 rounded-lg bg-[#090807] border border-[#2D261E] text-[#A89D8D] hover:text-[#D4AF6A] disabled:opacity-30"
                                    >
                                      <ChevronDown className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                )}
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
                                    {isAr ? 'مخفي لحين التجديد' : 'Hidden until renewal'}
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
                                          ? `ظاهر بـ${biz.menuNounAr}`
                                          : 'Visible'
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
                                    <span>{isAr ? 'تعديل' : 'Edit'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isExpired}
                                    onClick={() => requestDeleteItem(item)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-red-300 bg-red-950/50 border border-red-500/35 hover:bg-red-900/70 transition-colors disabled:opacity-40"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>{isAr ? 'حذف' : 'Delete'}</span>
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
                </>
              )}
            </div>
          )}

          {/* TAB 5: QR STUDIO */}
          {tab === 'qr' && (
            <QrStudioPanel
              restaurant={restaurant}
              lang={lang}
              isExpired={isExpired}
              onOpenBilling={() => switchTab('billing')}
              onOpenPublicMenu={onOpenPublicMenu}
            />
          )}

          {/* TAB 6: SETTINGS CENTER */}
          {tab === 'settings' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-[#A89D8D]">
                    {isAr ? `${biz.homeBreadcrumbAr} / الإعدادات` : `${biz.homeBreadcrumbEn} / Settings`}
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
                              setSettingsSection('basics');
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
                <>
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
                          {isAr ? biz.entityLogoLabelAr : biz.entityLogoLabelEn}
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
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-[#E6DCCB] mb-1.5">
                        {isAr ? 'نوع النشاط التجاري' : 'Business Activity Type'}{' '}
                        <span className="text-[#D4AF6A]">*</span>
                      </label>
                      <select
                        required
                        value={brandBusinessType}
                        onChange={(e) => setBrandBusinessType(e.target.value as BusinessActivityType)}
                        className="w-full bg-[#191612] border border-[#D4AF6A]/45 rounded-xl px-3 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A] cursor-pointer"
                      >
                        {Array.from(
                          BUSINESS_ACTIVITIES.reduce((acc, act) => {
                            const k = isAr ? act.groupAr : act.groupEn;
                            if (!acc.has(k)) acc.set(k, []);
                            acc.get(k)!.push(act);
                            return acc;
                          }, new Map<string, Array<(typeof BUSINESS_ACTIVITIES)[number]>>())
                        ).map(([groupLabel, acts]) => (
                          <optgroup key={groupLabel} label={groupLabel} className="bg-[#12100E] text-[#D4AF6A]">
                            {acts.map((act) => (
                              <option key={act.id} value={act.id} className="bg-[#090807] text-[#F5EFE6]">
                                {isAr ? act.labelAr : act.labelEn}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                      <p className="text-[11px] text-[#A89D8D] mt-1">
                        {isAr
                          ? 'تغيير نوع النشاط يحدّث تلقائياً جميع تسميات لوحة التحكم والتقييمات وصفحة العملاء باللغتين.'
                          : 'Changing your business type automatically updates dashboard, review & public page labels in AR & EN.'}
                      </p>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#E6DCCB] mb-1.5">
                        {isAr ? biz.entityNameArLabel : biz.entityNameEnLabel}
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
                        {isAr ? `${biz.entityNameArLabel} (EN)` : biz.entityNameEnLabel}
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
                        {isAr ? biz.entityPhoneLabelAr : biz.entityPhoneLabelEn}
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
                        {isAr ? biz.entityWhatsappLabelAr : biz.entityWhatsappLabelEn}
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
                        {isAr ? `البريد الإلكتروني الرسمي لـ${biz.entitySingularAr}` : `${biz.entitySingularEn} Official Email`}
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
                        {isAr ? `عملة ${biz.menuNounAr} (50 عملة عربية وعالمية)` : `${biz.menuNounEn} Currency (50 Currencies)`}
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
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-[#E6DCCB] mb-1.5">
                        {isAr
                          ? `الرقم الضريبي لـ${biz.entitySingularAr} TRN (اختياري — يُطبع في فاتورة العميل فقط)`
                          : 'Tax Registration Number TRN (Optional — Customer Receipt Only)'}
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        maxLength={60}
                        value={brandTaxNumber}
                        onChange={(e) => setBrandTaxNumber(e.target.value)}
                        placeholder={isAr ? 'مثال: 100234567800003' : 'e.g. 100234567800003'}
                        className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2.5 text-sm font-mono-tabular text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                      />
                      <p className="text-[11px] text-[#A89D8D] mt-1">
                        {isAr
                          ? 'يُضاف تلقائياً في فاتورة العميل مع الأسعار، ولا يظهر في تذاكر الأقسام/المطبخ.'
                          : 'Printed automatically on customer invoices; omitted from plain kitchen/department tickets.'}
                      </p>
                    </div>
                  </div>

                  {/* Social Media Channels */}
                  <div className="pt-4 border-t border-[#2D261E] space-y-4">
                    <div>
                      <h3 className="text-sm font-bold text-[#F5EFE6]">
                        {isAr ? `روابط حسابات التواصل الاجتماعي لـ${biz.entitySingularAr}` : `${biz.entitySingularEn} Social Media Links`}
                      </h3>
                      <p className="text-xs text-[#A89D8D] mt-0.5">
                        {isAr
                          ? `أدخل الرابط الكامل أو اسم المستخدم (@username) ليظهر مباشرة لزبائنك أسفل ${biz.menuNounAr}.`
                          : `Enter full URL or @handle to display clickable links at the bottom of your ${biz.menuNounEn.toLowerCase()}.`}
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

                  {/* Restaurant Street Address & Interactive GPS Map Pin */}
                  <div className="pt-4 border-t border-[#2D261E] space-y-4">
                    <div>
                      <h3 className="text-sm font-bold text-[#F5EFE6] flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-[#D4AF6A]" />
                        <span>
                          {isAr
                            ? `موقع ${biz.entitySingularAr} التفصيلي (المدينة، الشارع، والخريطة)`
                            : `${biz.entitySingularEn} Street Address & GPS Map Pin`}
                        </span>
                      </h3>
                      <p className="text-xs text-[#A89D8D] mt-0.5">
                        {isAr
                          ? `أضف عنوان الشارع والحي وحدد نقطة ${biz.entitySingularAr} على الخريطة ليظهر للعملاء أسفل ${biz.menuNounAr} مع روابط التواصل.`
                          : `Set your street address and pin your ${biz.entitySingularEn.toLowerCase()} on the map to display below the ${biz.menuNounEn.toLowerCase()}.`}
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#E6DCCB] mb-1.5">
                        {isAr
                          ? `موقع ${biz.entitySingularAr} (المدينة، الحي، اسم الشارع، والمعلم القريب)`
                          : 'City, District, Street Address & Landmark'}
                      </label>
                      <input
                        type="text"
                        value={brandAddress}
                        onChange={(e) => setBrandAddress(e.target.value)}
                        placeholder={
                          isAr
                            ? 'مثال: دبي — شارع الشيخ زايد، بجوار محطة المترو، مبنى رقم 14'
                            : 'e.g. Sheikh Zayed Rd, Building 14, Dubai'
                        }
                        className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2.5 text-sm text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-[#E6DCCB]">
                        {isAr
                          ? `تحديد موقع ${biz.entitySingularAr} على الخريطة التفاعلية`
                          : `Pin Exact ${biz.entitySingularEn} Location on Interactive Map`}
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
                        {isAr
                          ? `رابط خرائط Google لـ${biz.entitySingularAr} (يُملأ تلقائياً من الخريطة أو يدوياً)`
                          : 'Google Maps URL'}
                      </label>
                      <input
                        type="url"
                        dir="ltr"
                        value={brandGoogleMapsUrl}
                        onChange={(e) => setBrandGoogleMapsUrl(e.target.value)}
                        placeholder="https://maps.google.com/?q=25.2048,55.2708"
                        className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-xs font-mono-tabular text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                      />
                    </div>
                  </div>

                  {/* Public Reviews & FAQs Settings */}
                  <div className="pt-4 border-t border-[#2D261E] space-y-3">
                    <div className="text-sm font-bold text-[#F5EFE6]">
                      {isAr
                        ? `تفاعلات العملاء أسفل ${biz.menuNounAr} (التقييمات و${biz.publicFaqTitleAr})`
                        : `Public Customer Reviews & ${biz.publicFaqTitleEn}`}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#191612] border border-[#2D261E] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={allowCustomerReviews}
                          onChange={(e) => setAllowCustomerReviews(e.target.checked)}
                          className="mt-0.5 accent-[#D4AF6A]"
                        />
                        <span>
                          <span className="block font-bold text-[#F5EFE6]">
                            {isAr ? 'تفعيل تقييمات العملاء بالنجوم' : 'Enable Customer Star Reviews'}
                          </span>
                          <span className="block text-[11px] text-[#A89D8D] mt-0.5">
                            {isAr
                              ? `تظهر التقييمات أسفل ${biz.menuNounAr} وتصل إشعاراتها للوحة التحكم.`
                              : `Displayed at ${biz.menuNounEn.toLowerCase()} bottom and routed to dashboard.`}
                          </span>
                        </span>
                      </label>
                      <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#191612] border border-[#2D261E] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={allowFoodQuestions}
                          onChange={(e) => setAllowFoodQuestions(e.target.checked)}
                          className="mt-0.5 accent-[#D4AF6A]"
                        />
                        <span>
                          <span className="block font-bold text-[#F5EFE6]">
                            {isAr ? `تفعيل ${biz.publicFaqTitleAr} واستفسارات العملاء` : `Enable ${biz.publicFaqTitleEn}`}
                          </span>
                          <span className="block text-[11px] text-[#A89D8D] mt-0.5">
                            {isAr
                              ? biz.publicFaqSubtitleAr
                              : biz.publicFaqSubtitleEn}
                          </span>
                        </span>
                      </label>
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
                      ? 'حفظ البيانات والموقع والروابط'
                      : 'Save Details, Location & Links'}
                  </button>
                </form>

                {/* Merchant Identity & Business Verification (KYC) Card */}
                {isOwner && (
                  <form
                    onSubmit={handleSaveKyc}
                    className="mt-6 bg-[#12100E] border border-[#D4AF6A]/35 rounded-2xl p-6 space-y-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2D261E] pb-4">
                      <div>
                        <h3 className="text-base font-extrabold text-[#F5EFE6] flex items-center gap-2">
                          <ShieldCheck className="w-5 h-5 text-[#D4AF6A]" />
                          <span>
                            {isAr
                              ? 'التحقق من الهوية والنشاط التجاري (KYC)'
                              : 'Merchant Identity & Business Verification (KYC)'}
                          </span>
                        </h3>
                        <p className="text-xs text-[#A89D8D] mt-1">
                          {isAr
                            ? 'وثّق بيانات السجل التجاري والنشاط لحماية حسابك وتعزيز موثوقية المدفوعات وربط POS.'
                            : 'Verify your legal business identity to safeguard payouts and POS integrations.'}
                        </p>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-lg text-xs font-extrabold border ${
                          restaurant.kycProfile?.verificationStatus === 'verified'
                            ? 'bg-emerald-950/60 border-emerald-500/45 text-emerald-300'
                            : restaurant.kycProfile?.verificationStatus === 'pending'
                            ? 'bg-amber-950/60 border-amber-500/45 text-amber-300'
                            : 'bg-[#191612] border-[#2D261E] text-[#A89D8D]'
                        }`}
                      >
                        {restaurant.kycProfile?.verificationStatus === 'verified'
                          ? isAr
                            ? '✓ نشاط موثق ومعتمد'
                            : '✓ Verified Merchant'
                          : restaurant.kycProfile?.verificationStatus === 'pending'
                          ? isAr
                            ? '⏳ قيد مراجعة الإدارة'
                            : '⏳ Pending Review'
                          : isAr
                          ? 'غير مقدم بعد'
                          : 'Not Submitted'}
                      </span>
                    </div>

                    {restaurant.kycProfile?.adminNote && (
                      <div className="p-3 rounded-xl bg-[#191612] border border-[#D4AF6A]/40 text-xs text-[#E6DCCB]">
                        <strong className="text-[#D4AF6A]">
                          {isAr ? 'ملاحظة الإدارة: ' : 'Admin Note: '}
                        </strong>
                        {restaurant.kycProfile.adminNote}
                      </div>
                    )}

                    {kycErrorMsg && (
                      <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 text-xs text-red-300">
                        {kycErrorMsg}
                      </div>
                    )}
                    {kycStatusMsg && (
                      <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-xs text-emerald-300 font-semibold">
                        {kycStatusMsg}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <div>
                        <label className="block font-bold text-[#E6DCCB] mb-1">
                          {isAr ? 'الاسم التجاري / القانوني للنشاط *' : 'Legal Business Name *'}
                        </label>
                        <input
                          type="text"
                          value={kycLegalName}
                          onChange={(e) => setKycLegalName(e.target.value)}
                          placeholder={isAr ? 'مثال: شركة النخبة للمطاعم ذ.م.م' : 'Legal entity name'}
                          className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2.5 text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-[#E6DCCB] mb-1">
                          {isAr ? 'رقم السجل التجاري أو الرخصة التجارية *' : 'Commercial Reg / License # *'}
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={kycRegNum}
                          onChange={(e) => setKycRegNum(e.target.value)}
                          placeholder="CR-1010456789"
                          className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2.5 font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-[#E6DCCB] mb-1">
                          {isAr ? 'الرقم الضريبي (اختياري)' : 'Tax ID / TRN (Optional)'}
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={kycTaxNum}
                          onChange={(e) => setKycTaxNum(e.target.value)}
                          placeholder="TRN-3000123456"
                          className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2.5 font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-[#E6DCCB] mb-1">
                          {isAr ? 'الاسم الكامل للمالك / المفوض *' : 'Owner / Signatory Full Name *'}
                        </label>
                        <input
                          type="text"
                          value={kycOwnerName}
                          onChange={(e) => setKycOwnerName(e.target.value)}
                          className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2.5 text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-[#E6DCCB] mb-1">
                          {isAr ? 'الدولة' : 'Country'}
                        </label>
                        <input
                          type="text"
                          value={kycCountry}
                          onChange={(e) => setKycCountry(e.target.value)}
                          placeholder={isAr ? 'مثال: السعودية / الإمارات' : 'Country'}
                          className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2.5 text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-[#E6DCCB] mb-1">
                          {isAr ? 'المدينة' : 'City'}
                        </label>
                        <input
                          type="text"
                          value={kycCity}
                          onChange={(e) => setKycCity(e.target.value)}
                          placeholder={isAr ? 'الرياض / دبي' : 'City'}
                          className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2.5 text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block font-bold text-[#E6DCCB] mb-1">
                          {isAr ? 'العنوان الرسمي للنشاط التجاري' : 'Official Business Address'}
                        </label>
                        <input
                          type="text"
                          value={kycAddress}
                          onChange={(e) => setKycAddress(e.target.value)}
                          className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2.5 text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-[#E6DCCB] mb-1">
                          {isAr ? 'البريد الإلكتروني الرسمي' : 'Contact Email'}
                        </label>
                        <input
                          type="email"
                          dir="ltr"
                          value={kycEmail}
                          onChange={(e) => setKycEmail(e.target.value)}
                          className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2.5 font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-[#E6DCCB] mb-1">
                          {isAr ? 'رقم الجوال الرسمي' : 'Official Phone'}
                        </label>
                        <input
                          type="tel"
                          dir="ltr"
                          value={kycPhone}
                          onChange={(e) => setKycPhone(e.target.value)}
                          className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2.5 font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={kycBusy || isExpired}
                      className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold disabled:opacity-50"
                    >
                      {kycBusy
                        ? isAr
                          ? 'جاري الإرسال...'
                          : 'Submitting...'
                        : isAr
                        ? 'حفظ وإرسال بيانات التوثيق (KYC)'
                        : 'Save & Submit KYC Verification'}
                    </button>
                  </form>
                )}
              </>
              )}

              {/* Settings Sub-form: APPEARANCE, COVER BANNER & 4 FULL COLOR WHEEL PICKERS */}
              {settingsSection === 'appearance' && (
                <form
                  onSubmit={handleSaveSettings}
                  className="bg-[#12100E] border border-[#2D261E] rounded-2xl p-6 space-y-6"
                >
                  <div>
                    <h3 className="text-lg font-bold text-[#F5EFE6]">
                      {isAr ? `تخصيص الغلاف والألوان الكاملة لـ${biz.menuNounAr}` : `Cover Image & Custom 4-Layer ${biz.menuNounEn} Colors`}
                    </h3>
                    <p className="text-xs text-[#A89D8D] mt-1">
                      {isAr
                        ? `اختر بحرية تامة أي لون لخلفية الصفحة، الكلمات والعناوين، الأسعار، والوصف مع رفع صورة غلاف خلف شعار ${biz.entitySingularAr}.`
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
                        {isAr ? `تظهر في أعلى ${biz.menuNounAr} مباشرة خلف الشعار.` : `Displayed behind your logo at the top of your ${biz.menuNounEn.toLowerCase()}.`}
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
                        labelAr: `1. لون خلفية ${biz.menuNounAr}`,
                        labelEn: `1. ${biz.menuNounEn} Background Color`,
                        value: brandBgColor,
                        fallback: '#090807',
                        setter: setBrandBgColor,
                        allowReset: false,
                      },
                      {
                        labelAr: '2. لون الكلمات والعناوين',
                        labelEn: biz.isFoodBusiness ? '2. Headings & Dish Titles Color' : '2. Headings & Item Titles Color',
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
                      {isAr ? `لون الأزرار والشارات في ${biz.menuNounAr}` : 'Accent Color Theme'}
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
                      {isAr ? `أوقات عمل ${biz.entitySingularAr}` : `${biz.entitySingularEn} Working Hours`}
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
                      {isAr ? `نبذة عن ${biz.entitySingularAr} (تظهر أسفل ${biz.menuNounAr})` : `About Your ${biz.entitySingularEn}`}
                    </label>
                    <textarea
                      rows={4}
                      value={brandAbout}
                      onChange={(e) => setBrandAbout(e.target.value)}
                      placeholder={
                        isAr
                          ? `اكتب نبذة مختصرة عن ${biz.entitySingularAr}، جودة المنتجات، وتميّز خدماتك...`
                          : 'Tell visitors about your brand, quality, and specialties...'
                      }
                      className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2.5 text-sm text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-[#F5EFE6] mb-1.5">
                      {isAr ? `موقع / عنوان ${biz.entitySingularAr} النصي (يظهر أسفل ${biz.menuNounAr})` : `${biz.entitySingularEn} Location / Address`}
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
                        ? `تحديد موقع ${biz.entitySingularAr} على الخريطة (GPS) ليشاهده الزبون`
                        : `Pin Exact ${biz.entitySingularEn} Location on Map`}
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
                      {isAr ? `رابط خرائط Google لـ${biz.entitySingularAr} (يُملأ تلقائياً من الخريطة أو يدوياً)` : 'Google Maps URL'}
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
                      {isAr ? `نظام قبول الطلبات الواردة من ${biz.menuNounAr}` : 'Incoming Order Acceptance Policy'}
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
                          {isAr ? `قبول يدوي من ${biz.entitySingularAr}` : 'Manual Approval (Default)'}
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

                  {/* Order Numbering Policy: Unlimited Non-Repeating Random vs Unlimited Sequential */}
                  <div className="pt-4 border-t border-[#2D261E] space-y-3">
                    <div>
                      <div className="text-sm font-bold text-[#F5EFE6]">
                        {isAr ? 'نظام ترقيم فواتير وطلبات العملاء' : 'Customer Order Numbering Mode'}
                      </div>
                      <p className="text-xs text-[#A89D8D] mt-0.5">
                        {isAr
                          ? `اختر كيف تصدر أرقام الطلبات لعملاء ${biz.entitySingularAr} — كلا الخيارين مفتوحان إلى لا نهاية دون سقف أو تكرار، ومع تحقق إلزامي برقم الهاتف عند التتبع.`
                          : 'Choose how customer order numbers are generated — both modes are unlimited with phone-verified order lookup.'}
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <button
                        type="button"
                        onClick={() => setOrderNumberMode('random')}
                        className={`p-3.5 rounded-xl border text-start space-y-1 transition-colors ${
                          orderNumberMode === 'random'
                            ? 'bg-[#D4AF6A]/15 border-[#D4AF6A] text-[#F5EFE6]'
                            : 'bg-[#191612] border-[#2D261E] text-[#A89D8D]'
                        }`}
                      >
                        <div className="font-bold text-[#D4AF6A]">
                          {isAr
                            ? 'أرقام عشوائية غير مكررة (لا نهائية · موصى به)'
                            : 'Unique Random Numbers (Unlimited · Recommended)'}
                        </div>
                        <div className="text-[11px] leading-relaxed">
                          {isAr
                            ? 'أرقام فريدة مثل #482915 تتوسع تلقائياً إلى لا نهاية دون تكرار لحماية خصوصية فواتير العملاء.'
                            : 'Non-repeating random numbers like #482915 scaling infinitely to protect customer privacy.'}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setOrderNumberMode('sequential')}
                        className={`p-3.5 rounded-xl border text-start space-y-1 transition-colors ${
                          orderNumberMode === 'sequential'
                            ? 'bg-[#D4AF6A]/15 border-[#D4AF6A] text-[#F5EFE6]'
                            : 'bg-[#191612] border-[#2D261E] text-[#A89D8D]'
                        }`}
                      >
                        <div className="font-bold text-[#D4AF6A]">
                          {isAr
                            ? 'أرقام تسلسلية مفتوحة (1، 2، 3... بلا حد)'
                            : 'Unlimited Sequential Numbers (1, 2, 3...)'}
                        </div>
                        <div className="text-[11px] leading-relaxed">
                          {isAr
                            ? 'ترقيم تصاعدي مستمر إلى لا نهاية (1، 2، 3...) مع إلزام مطابقة رقم الهاتف عند التتبع لحماية كل فاتورة.'
                            : 'Continuous sequential order numbers with no upper limit + phone verification on lookup.'}
                        </div>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="text-sm font-bold text-[#F5EFE6]">
                      {isAr ? `طرق استلام الطلبات المفعّلة في ${biz.menuNounAr}` : 'Active Fulfillment Modes'}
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
                        <span>{isAr ? biz.pickupLabelAr : biz.pickupLabelEn}</span>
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

                  {/* Delivery Fee, Currency & Free Delivery Toggle */}
                  <div className="pt-4 border-t border-[#2D261E] space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-[#F5EFE6] flex items-center gap-2">
                          <Truck className="w-4 h-4 text-[#D4AF6A]" />
                          <span>
                            {isAr
                              ? 'رسوم التوصيل والعملة (توصيل مدفوع أو مجاني)'
                              : 'Delivery Fee & Currency Settings'}
                          </span>
                        </div>
                        <p className="text-xs text-[#A89D8D] mt-0.5">
                          {isAr
                            ? 'تُضاف رسوم التوصيل تلقائياً لفاتورة كل طلب توصيل، أو يمكنك إلغاؤها لينزل على فاتورة العميل «توصيل مجاني».'
                            : 'Added automatically to delivery orders & customer invoices, or toggle Free Delivery to print Free Delivery on invoices.'}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <button
                        type="button"
                        onClick={() => setBrandFreeDelivery(false)}
                        className={`p-3.5 rounded-xl border text-start space-y-1 transition-colors ${
                          !brandFreeDelivery
                            ? 'bg-[#D4AF6A]/15 border-[#D4AF6A] text-[#F5EFE6]'
                            : 'bg-[#191612] border-[#2D261E] text-[#A89D8D]'
                        }`}
                      >
                        <div className="font-bold text-[#D4AF6A]">
                          {isAr ? 'تحديد رسوم توصيل' : 'Charge Fixed Delivery Fee'}
                        </div>
                        <div className="text-[11px] leading-relaxed">
                          {isAr
                            ? 'يُضاف مبلغ التوصيل الذي تحدده تلقائياً على إجمالي وفاتورة طلب التوصيل.'
                            : 'Adds your configured fee to every delivery order and customer invoice.'}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setBrandFreeDelivery(true)}
                        className={`p-3.5 rounded-xl border text-start space-y-1 transition-colors ${
                          brandFreeDelivery
                            ? 'bg-emerald-950/50 border-emerald-500/60 text-emerald-100'
                            : 'bg-[#191612] border-[#2D261E] text-[#A89D8D]'
                        }`}
                      >
                        <div className="font-bold text-emerald-400">
                          {isAr ? 'توصيل مجاني (إلغاء الرسوم)' : 'Free Delivery (Waive Fee)'}
                        </div>
                        <div className="text-[11px] leading-relaxed">
                          {isAr
                            ? 'يُلغي رسوم التوصيل مؤقتاً أو دائماً وينزل على فاتورة العميل «رسوم التوصيل: توصيل مجاني».'
                            : 'Waives the delivery fee and prints "Free Delivery" on customer invoices.'}
                        </div>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#E6DCCB] mb-1.5">
                          {isAr ? 'قيمة رسوم التوصيل' : 'Delivery Fee Amount'}
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="10000"
                          step="0.01"
                          dir="ltr"
                          disabled={brandFreeDelivery}
                          value={brandDeliveryFee}
                          onChange={(e) => setBrandDeliveryFee(e.target.value)}
                          placeholder="0.00"
                          className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2.5 text-sm font-mono-tabular text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A] disabled:opacity-50"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#E6DCCB] mb-1.5">
                          {isAr ? `عملة ${biz.entitySingularAr} والفاتورة` : `${biz.entitySingularEn} & Invoice Currency`}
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

                    <div className="p-3 rounded-xl bg-[#090807] border border-[#2D261E] flex items-center justify-between text-xs">
                      <span className="text-[#A89D8D]">
                        {isAr ? 'كيف سيظهر في فاتورة العميل:' : 'Customer Invoice Line Preview:'}
                      </span>
                      {!brandFreeDelivery && (Number.parseFloat(brandDeliveryFee) || 0) > 0 ? (
                        <span className="font-mono-tabular font-bold text-[#D4AF6A]">
                          {isAr ? 'رسوم التوصيل:' : 'Delivery Fee:'} {brandCurrency}
                          {(Number.parseFloat(brandDeliveryFee) || 0).toFixed(2)}
                        </span>
                      ) : (
                        <span className="font-bold text-emerald-400">
                          {isAr ? 'رسوم التوصيل: توصيل مجاني' : 'Delivery Fee: Free Delivery'}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[#2D261E] space-y-4">
                    <div>
                      <div className="text-sm font-bold text-[#F5EFE6]">
                        {isAr ? 'مندوب التوصيل الافتراضي وفريق المندوبين (الدلفري)' : 'Default Courier & Saved Delivery Drivers'}
                      </div>
                      <p className="text-xs text-[#A89D8D] mt-0.5">
                        {isAr
                          ? 'حدد المندوب الافتراضي، أو أضف أكثر من مندوب توصيل بالاسم الكامل والرقم واحفظهم أو احذفهم في أي وقت.'
                          : 'Set a default courier or manage multiple saved delivery couriers with full name and phone.'}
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

                    {/* Multi-Driver Quick Add & Saved List inside Order Settings */}
                    <div className="p-3.5 rounded-xl bg-[#090807] border border-[#2D261E] space-y-3">
                      <div className="text-xs font-bold text-[#D4AF6A]">
                        {isAr
                          ? `قائمة مندوبي التوصيل المحفوظين (${drivers.length})`
                          : `Saved Delivery Couriers (${drivers.length})`}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          type="text"
                          value={driverNameInput}
                          onChange={(e) => setDriverNameInput(e.target.value)}
                          placeholder={isAr ? 'الاسم الكامل للمندوب' : 'Courier full name'}
                          className="bg-[#12100E] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                        />
                        <input
                          type="tel"
                          dir="ltr"
                          value={driverPhoneInput}
                          onChange={(e) => setDriverPhoneInput(e.target.value)}
                          placeholder="+971500000000"
                          className="bg-[#12100E] border border-[#2D261E] rounded-xl px-3 py-2 text-xs font-mono-tabular text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                        />
                        <button
                          type="button"
                          disabled={driverBusy || isExpired || !driverNameInput.trim() || !driverPhoneInput.trim()}
                          onClick={(e) => void handleAddDriver(e)}
                          className="py-2 px-3 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285] disabled:opacity-50"
                        >
                          {driverBusy ? '...' : isAr ? '+ حفظ المندوب' : '+ Save Courier'}
                        </button>
                      </div>

                      {drivers.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {drivers.map((drv) => {
                            const individualDriverUrl = `${window.location.origin}/?driver=${encodeURIComponent(
                              restaurant.slug
                            )}&d=${encodeURIComponent(drv.id)}`;
                            return (
                              <div
                                key={drv.id}
                                className="p-2.5 rounded-xl bg-[#12100E] border border-[#2D261E] flex items-center justify-between gap-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <div className="font-bold text-[#F5EFE6] truncate">{drv.name}</div>
                                  <div className="text-[11px] font-mono-tabular text-[#A89D8D]" dir="ltr">
                                    {drv.phone}
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await navigator.clipboard
                                        .writeText(individualDriverUrl)
                                        .catch(() => undefined);
                                      setCopiedIndividualDriverId(drv.id);
                                      setTimeout(() => setCopiedIndividualDriverId(null), 2000);
                                    }}
                                    className="px-2 py-1 rounded-lg bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-[11px] font-bold text-[#D4AF6A]"
                                  >
                                    {copiedIndividualDriverId === drv.id
                                      ? isAr
                                        ? 'تم النسخ'
                                        : 'Copied'
                                      : isAr
                                      ? 'نسخ الرابط'
                                      : 'Copy Link'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isExpired}
                                    onClick={() => void handleDeleteDriver(drv.id)}
                                    aria-label="Delete courier"
                                    className="p-1.5 rounded-lg text-[#A89D8D] hover:text-red-400 hover:bg-red-950/50 disabled:opacity-50"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[#2D261E] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-[#F5EFE6] flex items-center gap-2">
                          <KeyRound className="w-4 h-4 text-[#D4AF6A]" />
                          <span>{isAr ? `كود إلغاء الطلبات الخاص بـ${biz.entitySingularAr}` : `${biz.entitySingularEn} Order Cancellation PIN`}</span>
                        </div>
                        <p className="text-xs text-[#A89D8D] mt-0.5">
                          {isOwner
                            ? isAr
                              ? 'كود حماية لمنع إلغاء الطلبات بالخطأ. يملكه المالك حصراً ويمكن للمشرفين المخوّلين استخدامه عند إلغاء أي طلب (الافتراضي 0000).'
                              : 'Owner-configured PIN required when you or an authorized supervisor cancel an order (default 0000).'
                            : isAr
                            ? `يحدده مالك ${biz.entitySingularAr} حصراً ولا يمكن تعديله من حساب المشرف.`
                            : `Configured exclusively by the ${biz.entitySingularEn.toLowerCase()} owner.`}
                        </p>
                      </div>
                      {!isOwner && (
                        <span className="px-2.5 py-1 rounded-lg bg-[#191612] border border-[#2D261E] text-[11px] font-bold text-amber-300">
                          {isAr ? 'للمالك حصراً' : 'Owner Only'}
                        </span>
                      )}
                    </div>
                    {isOwner && (
                      <div className="flex flex-wrap items-center gap-2.5">
                        <div className="relative max-w-xs flex-1 min-w-[160px]">
                          <input
                            id="settings-cancel-pin"
                            name="restaurant_cancel_pin_settings"
                            type={showBrandCancellationCode ? 'text' : 'password'}
                            autoComplete="off"
                            dir="ltr"
                            maxLength={16}
                            value={brandCancellationCode}
                            onChange={(e) => setBrandCancellationCode(e.target.value)}
                            placeholder="0000"
                            className="w-full bg-[#191612] border border-[#2D261E] rounded-xl ps-3 pe-9 py-2 text-sm font-mono-tabular font-bold text-[#D4AF6A] focus:outline-none focus:border-[#D4AF6A]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowBrandCancellationCode((v) => !v)}
                            aria-label={showBrandCancellationCode ? 'Hide PIN' : 'Show PIN'}
                            className="absolute inset-y-0 end-2.5 flex items-center text-[#A89D8D] hover:text-[#F5EFE6]"
                          >
                            {showBrandCancellationCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                        <button
                          type="button"
                          disabled={cancelCodeBusy || isExpired}
                          onClick={handleOpenForgotCancelCode}
                          className="px-3.5 py-2 rounded-xl bg-[#191612] border border-[#D4AF6A]/45 text-[#D4AF6A] text-xs font-bold hover:border-[#D4AF6A] disabled:opacity-50"
                        >
                          {isAr ? 'نسيت كلمة المرور؟ (تغيير بالكود القديم)' : 'Forgot / Reset with Old PIN'}
                        </button>
                      </div>
                    )}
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
                <div className="bg-[#12100E] border border-[#D4AF6A]/45 rounded-2xl p-6 space-y-4 max-w-2xl">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-md bg-amber-950/60 text-amber-200 border border-amber-500/35">
                    <Lock className="w-3.5 h-3.5" />
                    <span>
                      {isTrial
                        ? isAr
                          ? 'مقفل في الفترة التجريبية — يُفتح عند الاشتراك في أي باقة'
                          : 'Locked on Free Trial — Paid Plan Required'
                        : isAr
                        ? 'منتهي الصلاحية — يتطلب تجديد الاشتراك'
                        : 'Expired — Subscription Required'}
                    </span>
                  </div>
                  <h3 className="text-lg font-extrabold text-[#F5EFE6] flex items-center gap-2">
                    <Lock className="w-5 h-5 text-[#D4AF6A]" />
                    <span>
                      {isTrial
                        ? isAr
                          ? 'تسجيل الطابعات مفعّل للمشتركين فقط — اشترك لفتحه فوراً'
                          : 'Thermal Printers Unlock Upon Subscribing to Any Plan'
                        : isAr
                        ? 'انتهى الاشتراك — طابعاتك محفوظة وتم إيقافها مؤقتاً حتى التجديد'
                        : 'Subscription Expired — Saved Printers Paused Until Renewal'}
                    </span>
                  </h3>
                  <p className="text-xs text-[#A89D8D] leading-relaxed">
                    {isTrial
                      ? isAr
                        ? 'تسجيل طابعات الكاشير وأقسام المطبخ والطباعة التلقائية متاح فور الاشتراك في أي باقة — الأساسية ($9.99: طابعة كاشير واحدة، 30 صنفاً و 7 أقسام) أو الاحترافية ($14.99: عدة طابعات + POS، 75 صنفاً و 9 أقسام) أو الأعمال ($19.99 / $199.99 سنوياً: بلا حدود + 15 فرعاً).'
                        : 'Thermal POS printer registration & auto-printing unlock immediately upon subscribing to Starter ($9.99: 1 printer, 30 dishes, 7 categories), Pro ($14.99: multi-printer + POS, 75 dishes, 9 categories), or Enterprise ($19.99 / $199.99 annual: unlimited).'
                      : isAr
                      ? 'كل الطابعات وأقسام المطبخ ورمز الربط السحابي التي قمت بإعدادها محفوظة بالكامل ولن تُحذف. فور تجديد اشتراكك ستعود الطابعات للعمل تلقائياً دون أي إعادة ربط.'
                      : 'All printers, kitchen departments, and cloud bridge tokens you configured remain completely intact. Renew your subscription to resume auto-printing immediately without re-pairing.'}
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    {canShowUpgrade && (
                      <button
                        type="button"
                        onClick={() => switchTab('billing')}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285]"
                      >
                        <CreditCard className="w-4 h-4" />
                        <span>{isAr ? 'اختر باقة واشترك لفتح الطابعات' : 'Choose a Plan & Unlock Printers'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setPrinterVideoModalOpen(true)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#191612] border border-[#D4AF6A]/45 text-[#F5EFE6] text-xs font-bold hover:border-[#D4AF6A] transition-colors"
                    >
                      <PlayCircle className="w-4 h-4 text-[#D4AF6A]" />
                      <span>{isAr ? 'مشاهدة الفيديو التعليمي' : 'Watch Tutorial Video'}</span>
                      <span className="px-1.5 py-0.5 rounded-md bg-[#D4AF6A]/15 text-[#D4AF6A] text-[10px] font-extrabold">
                        {isAr ? 'فيديو 1:45 د · عربي + EN' : '1:45 · AR + EN'}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {settingsSection === 'printers' && canUseThermalPrinter && (() => {
                const hw = getBrowserHardwarePrintSupport();
                const bridgeStationUrl = pairingToken
                  ? `${window.location.origin}/?printer_bridge=${encodeURIComponent(pairingToken)}`
                  : '';
                const orderTypeLabel = (ot: 'delivery' | 'pickup' | 'dine_in') =>
                  ot === 'delivery'
                    ? isAr
                      ? 'توصيل'
                      : 'Delivery'
                    : ot === 'pickup'
                    ? isAr
                      ? 'استلام من الفرع'
                      : 'Pickup'
                    : isAr
                    ? 'الطلب على الطاولة'
                    : 'Dine-In';
                const triggerLabel = (tr?: PrinterTriggerMode) =>
                  tr === 'on_accept'
                    ? isAr
                      ? 'عند قبول الطلب'
                      : 'On Accept'
                    : tr === 'manual'
                    ? isAr
                      ? 'طباعة يدوية فقط'
                      : 'Manual Only'
                    : isAr
                    ? 'فور وصول الطلب'
                    : 'On New Order';

                return (
                  <div className="space-y-6">
                    {/* Top Printers Header Bar matching reference */}
                    <div className="bg-[#12100E] border border-[#2D261E] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <div className="text-xs text-[#A89D8D]">
                          {isAr
                            ? `${biz.homeBreadcrumbAr} / الإعدادات / الطابعات`
                            : `${biz.homeBreadcrumbEn} / Settings / Printers`}
                        </div>
                        <h3 className="text-xl font-extrabold text-[#F5EFE6] mt-0.5 flex items-center gap-2">
                          <Printer className="w-5 h-5 text-[#D4AF6A]" />
                          <span>{isAr ? 'الطابعات' : 'Printers'}</span>
                        </h3>
                        <p className="text-xs text-[#A89D8D] mt-1">
                          {isAr ? biz.printerSettingsDescAr : biz.printerSettingsDescEn}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => setPrinterVideoModalOpen(true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#191612] border border-[#D4AF6A]/45 hover:border-[#D4AF6A] text-xs font-bold text-[#F5EFE6] transition-colors"
                        >
                          <PlayCircle className="w-4 h-4 text-[#D4AF6A]" />
                          <span>{isAr ? 'مشاهدة الفيديو التعليمي' : 'Watch Tutorial Video'}</span>
                          <span className="px-1.5 py-0.5 rounded-md bg-[#D4AF6A]/15 text-[#D4AF6A] text-[10px] font-extrabold">
                            {isAr ? 'عربي + EN' : 'AR + EN'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCheckLocalBridge()}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-xs font-bold text-[#F5EFE6]"
                        >
                          <Activity
                            className={`w-3.5 h-3.5 ${
                              bridgeStatus === 'online' ? 'text-emerald-400' : 'text-[#D4AF6A]'
                            }`}
                          />
                          <span>
                            {bridgeStatus === 'online'
                              ? isAr
                                ? 'برنامج الطباعة متصل'
                                : 'Bridge Online'
                              : isAr
                              ? 'فحص أداة الربط'
                              : 'Check Bridge'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={openAddPrinterModal}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285] shadow-lg"
                        >
                          <Plus className="w-4 h-4" />
                          <span>{isAr ? 'إضافة طابعة' : 'Add Printer'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Kitchen Departments & Per-Section Printer Routing */}
                    <div className="bg-[#12100E] border border-[#D4AF6A]/35 rounded-2xl p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="text-base font-extrabold text-[#F5EFE6] flex items-center gap-2">
                            {biz.isFoodBusiness ? (
                              <UtensilsCrossed className="w-4 h-4 text-[#D4AF6A]" />
                            ) : (
                              <Printer className="w-4 h-4 text-[#D4AF6A]" />
                            )}
                            <span>
                              {isAr ? biz.printerDeptsHeadingAr : biz.printerDeptsHeadingEn}
                            </span>
                          </div>
                          <p className="text-xs text-[#A89D8D]">
                            {isAr ? biz.printerDeptsHintAr : biz.printerDeptsHintEn}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleAddKitchenDepartment()}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#191612] border border-[#D4AF6A]/45 text-[#D4AF6A] hover:bg-[#231D15] text-xs font-bold"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>
                              {isAr
                                ? biz.showKitchenDepartments
                                  ? 'إضافة قسم مطبخ'
                                  : 'إضافة نقطة طباعة'
                                : biz.showKitchenDepartments
                                ? 'Add Kitchen Dept'
                                : 'Add Print Station'}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={kitchenDeptBusy || isExpired}
                            onClick={handleSaveKitchenDepartments}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] hover:bg-[#E2C285] text-xs font-extrabold disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{kitchenDeptBusy ? '...' : isAr ? 'حفظ الأقسام والطابعات' : 'Save Stations'}</span>
                          </button>
                        </div>
                      </div>

                      {/* Quick Presets */}
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="text-[#A89D8D] font-semibold">
                          {isAr ? 'إضافة سريعة:' : 'Quick Add:'}
                        </span>
                        {KITCHEN_DEPARTMENT_PRESETS.map((preset) => (
                          <button
                            key={preset.nameEn}
                            type="button"
                            onClick={() => handleAddKitchenDepartment(preset)}
                            className="px-2.5 py-1 rounded-lg bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-[#E6DCCB] font-semibold"
                          >
                            + {isAr ? preset.name : preset.nameEn}
                          </button>
                        ))}
                      </div>

                      {/* Routing Coverage Summary */}
                      {kitchenDepartments.some((d) => d.enabled !== false && !d.isCashier) && categories.length > 0 && (() => {
                        const unassignedCats = categories.filter((cat) => {
                          const linkedByDept = kitchenDepartments.some(
                            (d) => d.enabled !== false && !d.isCashier && (d.categoryIds || []).includes(cat.id)
                          );
                          const linkedByCat =
                            cat.kitchenDepartmentId &&
                            kitchenDepartments.some(
                              (d) =>
                                d.enabled !== false &&
                                !d.isCashier &&
                                d.id === cat.kitchenDepartmentId &&
                                !unlinkedDeptCatKeys[`${d.id}:${cat.id}`]
                            );
                          return !linkedByDept && !linkedByCat;
                        });
                        if (unassignedCats.length === 0) {
                          return (
                            <div className="p-2.5 rounded-xl bg-emerald-950/35 border border-emerald-500/35 text-[11px] font-bold text-emerald-300">
                              {isAr
                                ? `✓ جميع فئات ${biz.menuNounAr} مرتبطة بأقسام الطابعات — سيتم فرز كل طلب تلقائياً حسب القسم.`
                                : `✓ All ${biz.menuNounEn.toLowerCase()} categories are linked to printer departments.`}
                            </div>
                          );
                        }
                        return (
                          <div className="p-2.5 rounded-xl bg-amber-950/35 border border-amber-500/40 text-[11px] text-amber-200">
                            <span className="font-bold">
                              {isAr
                                ? `تنبيه: توجد ${unassignedCats.length} فئة غير مرتبطة بقسم طابعة بعد (ستُطبع في تذكرة «مطبخ عام» حتى لا يضيع أي صنف): `
                                : `${unassignedCats.length} category(ies) unassigned (printed on General Kitchen fallback slip): `}
                            </span>
                            <span>
                              {unassignedCats.map((c) => (isAr ? c.name : c.nameEn)).join('، ')}
                            </span>
                          </div>
                        );
                      })()}

                        <div className="p-3 rounded-xl bg-sky-950/35 border border-sky-500/35 text-[11px] text-sky-100 leading-relaxed">
                          <span className="font-bold text-sky-300">
                            {isAr ? 'ملاحظة تشغيل ميداني (Static IP): ' : 'Field Tip (Static IP): '}
                          </span>
                          {isAr
                            ? 'تأكد من تثبيت عناوين IP للطابعات الحرارية على الراوتر المحلي (Static IP أو DHCP Reservation)؛ لأن أي تغيير في العنوان بعد انقطاع الكهرباء سيحوّل المهمة إلى failed في سجل الطباعة حتى يُحدّث العنوان.'
                            : 'Assign Static IPs (or DHCP Reservations) on your local router so power outages never change a printer IP and cause failed jobs.'}
                        </div>
                      {kitchenDepartments.length === 0 ? (
                        <div className="p-4 rounded-xl bg-[#090807] border border-dashed border-[#2D261E] text-xs text-[#A89D8D] text-center">
                          {isAr
                            ? biz.showKitchenDepartments
                              ? 'لم يتم تعريف أقسام مطبخ مخصصة بعد. استخدم أزرار «الإضافة السريعة» أعلاه (ساخن، مشاوي، فرن، عصائر، كاشير...) ثم اربط الفئات أو الأصناف واضغط حفظ.'
                              : `لم يتم تعريف أقسام طابعات مخصصة بعد. أضف قسماً ثم اربط فئات ${biz.menuNounAr} أو الأصناف واضغط حفظ.`
                            : 'No printer departments defined yet. Add a department above, link categories or items, and click Save.'}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                          {kitchenDepartments.map((dept) => (
                            <div
                              key={dept.id}
                              className={`p-4 rounded-2xl bg-[#090807] border space-y-3 text-xs ${
                                dept.enabled === false ? 'border-[#2D261E] opacity-70' : 'border-[#2D261E]'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#2D261E]">
                                <div className="flex items-center gap-2">
                                  <span className="font-extrabold text-sm text-[#D4AF6A]">
                                    {isAr ? dept.name || dept.nameEn : dept.nameEn || dept.name}
                                  </span>
                                  {dept.isCashier && (
                                    <span className="px-2 py-0.5 rounded bg-emerald-950/70 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold">
                                      {isAr ? 'كل الأصناف (كاشير)' : 'Full Order (Cashier)'}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={kitchenDeptBusy}
                                    onClick={() => void handleTestKitchenDepartment(dept)}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#D4AF6A]/15 border border-[#D4AF6A]/45 text-[#D4AF6A] hover:bg-[#D4AF6A] hover:text-[#090807] text-[10px] font-bold transition-colors disabled:opacity-50"
                                    title={isAr ? 'طباعة تذكرة تجريبية لهذا القسم' : 'Print test ticket'}
                                  >
                                    <Printer className="w-3 h-3" />
                                    <span>{isAr ? 'تجربة' : 'Test'}</span>
                                  </button>
                                  <label className="inline-flex items-center gap-1 cursor-pointer text-[11px] text-[#E6DCCB]">
                                    <input
                                      type="checkbox"
                                      checked={dept.enabled !== false}
                                      onChange={(e) =>
                                        handleUpdateKitchenDepartment(dept.id, {
                                          enabled: e.target.checked,
                                        })
                                      }
                                      className="accent-emerald-500"
                                    />
                                    <span>{isAr ? 'مفعل' : 'Active'}</span>
                                  </label>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteKitchenDepartment(dept.id)}
                                    className="p-1.5 rounded-lg bg-red-950/50 border border-red-500/35 text-red-300 hover:bg-red-900/60"
                                    title={isAr ? 'حذف القسم' : 'Delete department'}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <div>
                                  <label className="block text-[11px] text-[#A89D8D] mb-1">
                                    {isAr ? 'اسم القسم (عربي)' : 'Section Name (AR)'}
                                  </label>
                                  <input
                                    type="text"
                                    value={dept.name}
                                    onChange={(e) =>
                                      handleUpdateKitchenDepartment(dept.id, { name: e.target.value })
                                    }
                                    placeholder="المشاوي"
                                    className="w-full bg-[#12100E] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] text-[#A89D8D] mb-1">
                                    {isAr ? 'الاسم بالإنجليزية' : 'Section Name (EN)'}
                                  </label>
                                  <input
                                    type="text"
                                    dir="ltr"
                                    value={dept.nameEn}
                                    onChange={(e) =>
                                      handleUpdateKitchenDepartment(dept.id, { nameEn: e.target.value })
                                    }
                                    placeholder="Grill"
                                    className="w-full bg-[#12100E] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                                  />
                                </div>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                                <div className="sm:col-span-6">
                                  <label className="block text-[11px] text-[#A89D8D] mb-1">
                                    {isAr ? 'اسم الطابعة في Windows' : 'Windows Printer Name'}
                                  </label>
                                  <input
                                    type="text"
                                    dir="ltr"
                                    value={dept.printerName}
                                    onChange={(e) =>
                                      handleUpdateKitchenDepartment(dept.id, {
                                        printerName: e.target.value,
                                      })
                                    }
                                    placeholder="EPSON TM-T20III / Xprinter-80"
                                    className="w-full bg-[#12100E] border border-[#2D261E] rounded-xl px-3 py-2 text-xs font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                                  />
                                </div>
                                <div className="sm:col-span-4">
                                  <label className="block text-[11px] text-[#A89D8D] mb-1">
                                    {isAr ? 'IP الشبكة (اختياري)' : 'LAN IP (Optional)'}
                                  </label>
                                  <input
                                    type="text"
                                    dir="ltr"
                                    value={dept.ipAddress || ''}
                                    onChange={(e) =>
                                      handleUpdateKitchenDepartment(dept.id, {
                                        ipAddress: e.target.value,
                                      })
                                    }
                                    placeholder="192.168.1.120"
                                    className="w-full bg-[#12100E] border border-[#2D261E] rounded-xl px-3 py-2 text-xs font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                                  />
                                </div>
                                <div className="sm:col-span-2">
                                  <label className="block text-[11px] text-[#A89D8D] mb-1">Port</label>
                                  <input
                                    type="number"
                                    min={1}
                                    max={65535}
                                    value={dept.port || 9100}
                                    onChange={(e) =>
                                      handleUpdateKitchenDepartment(dept.id, {
                                        port: Math.max(1, Math.min(65535, Number(e.target.value) || 9100)),
                                      })
                                    }
                                    className="w-full bg-[#12100E] border border-[#2D261E] rounded-xl px-2.5 py-2 text-xs font-mono-tabular text-[#F5EFE6]"
                                  />
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  disabled={Boolean(deptIpTestState[dept.id]?.testing)}
                                  onClick={() => void handleTestDepartmentIp(dept)}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#191612] border border-[#D4AF6A]/45 text-[#D4AF6A] hover:bg-[#D4AF6A] hover:text-[#090807] text-[11px] font-bold transition-colors disabled:opacity-50"
                                >
                                  <Wifi className="w-3 h-3" />
                                  <span>
                                    {deptIpTestState[dept.id]?.testing
                                      ? '...'
                                      : isAr
                                      ? `فحص IP:${dept.port || 9100}`
                                      : `Test IP:${dept.port || 9100}`}
                                  </span>
                                </button>
                                {deptIpTestState[dept.id]?.text && (
                                  <span
                                    className={`text-[11px] font-semibold px-2 py-1 rounded-lg border ${
                                      deptIpTestState[dept.id]?.ok
                                        ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                                        : deptIpTestState[dept.id]?.testing
                                        ? 'bg-[#191612] border-[#2D261E] text-[#A89D8D]'
                                        : 'bg-red-950/60 border-red-500/40 text-red-300'
                                    }`}
                                  >
                                    {deptIpTestState[dept.id]?.text}
                                  </span>
                                )}
                              </div>

                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                <div>
                                  <label className="block text-[11px] text-[#A89D8D] mb-1">
                                    {isAr ? 'حجم الورق' : 'Paper'}
                                  </label>
                                  <select
                                    value={dept.paperWidth}
                                    onChange={(e) =>
                                      handleUpdateKitchenDepartment(dept.id, {
                                        paperWidth: e.target.value === '58mm' ? '58mm' : '80mm',
                                      })
                                    }
                                    className="w-full bg-[#12100E] border border-[#2D261E] rounded-xl px-2.5 py-2 text-xs text-[#F5EFE6]"
                                  >
                                    <option value="80mm">80mm</option>
                                    <option value="58mm">58mm</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-[11px] text-[#A89D8D] mb-1">
                                    {isAr ? 'النسخ' : 'Copies'}
                                  </label>
                                  <input
                                    type="number"
                                    min={1}
                                    max={5}
                                    value={dept.copies || 1}
                                    onChange={(e) =>
                                      handleUpdateKitchenDepartment(dept.id, {
                                        copies: Math.max(1, Math.min(5, Number(e.target.value) || 1)),
                                      })
                                    }
                                    className="w-full bg-[#12100E] border border-[#2D261E] rounded-xl px-2.5 py-2 text-xs font-mono-tabular text-[#F5EFE6]"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] text-[#A89D8D] mb-1">
                                    {isAr ? 'شكل التذكرة' : 'Ticket Mode'}
                                  </label>
                                  <select
                                    value={dept.ticketMode}
                                    onChange={(e) =>
                                      handleUpdateKitchenDepartment(dept.id, {
                                        ticketMode: e.target.value === 'customer' ? 'customer' : 'kitchen',
                                      })
                                    }
                                    className="w-full bg-[#12100E] border border-[#2D261E] rounded-xl px-2.5 py-2 text-xs text-[#F5EFE6]"
                                  >
                                    <option value="kitchen">{isAr ? 'تذكرة مطبخ (بدون أسعار)' : 'Kitchen Ticket'}</option>
                                    <option value="customer">{isAr ? 'فاتورة كاشير كاملة' : 'Cashier Invoice'}</option>
                                  </select>
                                </div>
                                <div className="flex flex-col justify-end gap-1 pb-1">
                                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] text-[#E6DCCB]">
                                    <input
                                      type="checkbox"
                                      checked={Boolean(dept.isCashier)}
                                      onChange={(e) =>
                                        handleUpdateKitchenDepartment(dept.id, {
                                          isCashier: e.target.checked,
                                        })
                                      }
                                      className="accent-[#D4AF6A]"
                                    />
                                    <span>{isAr ? 'يطبع كل الطلب (كاشير)' : 'Full order'}</span>
                                  </label>
                                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] text-[#E6DCCB]">
                                    <input
                                      type="checkbox"
                                      checked={dept.autoPrint !== false}
                                      onChange={(e) =>
                                        handleUpdateKitchenDepartment(dept.id, {
                                          autoPrint: e.target.checked,
                                        })
                                      }
                                      className="accent-[#D4AF6A]"
                                    />
                                    <span>{isAr ? 'طباعة تلقائية' : 'Auto Print'}</span>
                                  </label>
                                </div>
                              </div>

                              {!dept.isCashier && categories.length > 0 && (
                                <div className="space-y-1.5 pt-2 border-t border-[#2D261E]">
                                  <div className="text-[11px] font-semibold text-[#A89D8D]">
                                    {isAr
                                      ? `فئات ${biz.menuNounAr} الموجهة لهذا القسم:`
                                      : 'Categories Routed Here:'}
                                  </div>
                                  <div className="flex flex-wrap gap-1.5">
                                    {categories.map((cat) => {
                                      const checked =
                                        (dept.categoryIds || []).includes(cat.id) ||
                                        (cat.kitchenDepartmentId === dept.id &&
                                          !unlinkedDeptCatKeys[`${dept.id}:${cat.id}`]);
                                      return (
                                        <button
                                          key={cat.id}
                                          type="button"
                                          onClick={() => handleToggleKitchenDeptCategory(dept.id, cat.id)}
                                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                                            checked
                                              ? 'bg-[#D4AF6A]/15 border-[#D4AF6A] text-[#D4AF6A]'
                                              : 'bg-[#12100E] border-[#2D261E] text-[#A89D8D]'
                                          }`}
                                        >
                                          {isAr ? cat.name : cat.nameEn}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                      {/* Left / Main: Registered Printers List + Quick Pairing Card */}
                      <div className="xl:col-span-8 space-y-4">
                        {printersList.length === 0 ? (
                          <div className="bg-[#12100E] border border-[#2D261E] rounded-2xl p-10 text-center space-y-4">
                            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#191612] border border-[#2D261E] flex items-center justify-center text-[#D4AF6A]">
                              <Printer className="w-7 h-7" />
                            </div>
                            <div className="space-y-1">
                              <div className="text-base font-extrabold text-[#F5EFE6]">
                                {isAr ? 'لا توجد طابعات مضافة بعد' : 'No printers added yet'}
                              </div>
                              <p className="text-xs text-[#A89D8D] max-w-md mx-auto">
                                {isAr
                                  ? 'اضغط على «إضافة طابعة» لربط طابعة الكاشير عبر برنامج الطباعة Menu Plus أو LAN IP أو USB أو أندرويد بالباركود.'
                                  : 'Click "Add Printer" to pair your cashier or kitchen thermal printer.'}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center justify-center gap-2.5">
                              <button
                                type="button"
                                onClick={openAddPrinterModal}
                                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285]"
                              >
                                <Plus className="w-4 h-4" />
                                <span>{isAr ? 'إضافة طابعة جديدة' : 'Add New Printer'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setPrinterVideoModalOpen(true)}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#191612] border border-[#D4AF6A]/45 text-[#F5EFE6] text-xs font-bold hover:border-[#D4AF6A]"
                              >
                                <PlayCircle className="w-4 h-4 text-[#D4AF6A]" />
                                <span>{isAr ? 'مشاهدة الفيديو التعليمي' : 'Watch Tutorial Video'}</span>
                                <span className="px-1.5 py-0.5 rounded-md bg-[#D4AF6A]/15 text-[#D4AF6A] text-[10px] font-extrabold">
                                  {isAr ? 'فيديو 1:45 د · عربي + EN' : '1:45 · AR + EN'}
                                </span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {printersList.map((prt, idx) => (
                              <div
                                key={prt.id || idx}
                                className="bg-[#12100E] border border-[#2D261E] hover:border-[#D4AF6A]/45 rounded-2xl p-5 space-y-3 transition-colors"
                              >
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                  <div className="space-y-1.5">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <Printer className="w-4 h-4 text-[#D4AF6A]" />
                                      <span className="text-base font-extrabold text-[#F5EFE6]">
                                        {prt.printerName ||
                                          (isAr ? 'طابعة الكاشير الحرارية' : 'POS Thermal Printer')}
                                      </span>
                                      {prt.isPrimary && (
                                        <span className="px-2 py-0.5 rounded-md bg-[#D4AF6A]/15 border border-[#D4AF6A]/40 text-[#D4AF6A] text-[10px] font-bold">
                                          {isAr ? 'الافتراضية' : 'Default'}
                                        </span>
                                      )}
                                      <span
                                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                                          prt.registered
                                            ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300'
                                            : 'bg-zinc-900 border-zinc-700 text-zinc-400'
                                        }`}
                                      >
                                        {prt.registered
                                          ? isAr
                                            ? 'مفعّلة'
                                            : 'Active'
                                          : isAr
                                          ? 'معطّلة'
                                          : 'Disabled'}
                                      </span>
                                      <span className="px-2 py-0.5 rounded-md bg-[#191612] border border-[#2D261E] text-[10px] font-mono-tabular text-[#E6DCCB]">
                                        {prt.paperWidth || '80mm'}
                                      </span>
                                      <span
                                        className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${
                                          prt.ticketMode === 'kitchen' || prt.showItemPrices === false
                                            ? 'bg-sky-950/70 border-sky-500/40 text-sky-200'
                                            : 'bg-[#D4AF6A]/10 border-[#D4AF6A]/35 text-[#D4AF6A]'
                                        }`}
                                      >
                                        {prt.ticketMode === 'kitchen' || prt.showItemPrices === false
                                          ? isAr
                                            ? 'فاتورة أقسام (بدون أسعار)'
                                            : 'Department Ticket (Plain)'
                                          : isAr
                                          ? 'فاتورة عميل (كاملة)'
                                          : 'Customer Receipt'}
                                      </span>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#A89D8D]">
                                      <span>
                                        {prt.connectionType === 'bridge'
                                          ? isAr
                                            ? 'برنامج الطباعة Menu Plus'
                                            : 'Menu Plus Print Bridge'
                                          : prt.connectionType === 'system'
                                          ? isAr
                                            ? 'من المتصفح'
                                            : 'Browser Print'
                                          : prt.connectionType === 'usb'
                                          ? isAr
                                            ? 'USB مباشر'
                                            : 'Direct USB'
                                          : prt.connectionType === 'serial'
                                          ? isAr
                                            ? 'بلوتوث / Serial'
                                            : 'Bluetooth / Serial'
                                          : isAr
                                          ? 'شبكة LAN IP'
                                          : 'LAN IP'}
                                      </span>
                                      {prt.ipAddress && (
                                        <span
                                          dir="ltr"
                                          className="px-2 py-0.5 rounded bg-[#191612] border border-[#2D261E] font-mono-tabular text-[#D4AF6A]"
                                        >
                                          {prt.ipAddress}:{prt.port || 9100}
                                        </span>
                                      )}
                                      <span>·</span>
                                      <span>{triggerLabel(prt.printTrigger)}</span>
                                      <span>·</span>
                                      <span>
                                        {prt.categoryIds && prt.categoryIds.length > 0
                                          ? prt.categoryIds
                                              .map((cid) => categories.find((c) => c.id === cid))
                                              .filter(Boolean)
                                              .map((c) => (isAr ? c!.name : c!.nameEn))
                                              .join('، ')
                                          : isAr
                                          ? 'جميع الأقسام'
                                          : 'All Categories'}
                                      </span>
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2">
                                    <button
                                      type="button"
                                      disabled={printerBusy}
                                      onClick={() => void handlePrintTestForPrinter(prt)}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285]"
                                    >
                                      <Printer className="w-3.5 h-3.5" />
                                      <span>{isAr ? 'طباعة تجريبية' : 'Test Print'}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openEditPrinterModal(prt)}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-xs font-bold text-[#F5EFE6]"
                                    >
                                      <Edit3 className="w-3.5 h-3.5 text-[#D4AF6A]" />
                                      <span>{isAr ? 'تعديل' : 'Edit'}</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={printerBusy || isExpired}
                                      onClick={() => prt.id && void handleDeletePrinterById(prt.id)}
                                      className="p-1.5 rounded-xl bg-red-950/50 border border-red-500/30 text-red-400 hover:bg-red-900/60"
                                      title={isAr ? 'حذف الطابعة' : 'Delete Printer'}
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#2D261E]">
                                  {(prt.orderTypes && prt.orderTypes.length > 0
                                    ? prt.orderTypes
                                    : (['delivery', 'pickup', 'dine_in'] as const)
                                  ).map((ot) => (
                                    <span
                                      key={ot}
                                      className="px-2.5 py-0.5 rounded-lg bg-[#191612] border border-[#2D261E] text-[11px] font-semibold text-[#E6DCCB]"
                                    >
                                      {orderTypeLabel(ot)}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Quick Cloud Pairing & Bridge Downloads Card */}
                        <div className="bg-[#12100E] border border-[#2D261E] rounded-2xl p-5 space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <div className="text-sm font-extrabold text-[#F5EFE6] flex items-center gap-2">
                                <KeyRound className="w-4 h-4 text-[#D4AF6A]" />
                                <span>
                                  {isAr
                                    ? 'رمز ربط برنامج الطباعة السحابي (Cloud Print Bridge)'
                                    : 'Cloud Print Bridge Pairing Token'}
                                </span>
                              </div>
                              <p className="text-xs text-[#A89D8D] mt-0.5">
                                {isAr
                                  ? 'يعمل مع برنامج الكمبيوتر (.bat / .sh) ومحطة الأندرويد عبر QR لطباعة الطلبات تلقائياً حتى لو كانت لوحة التحكم مغلقة.'
                                  : 'Pairs Windows/Mac agent or Android QR Station for automatic printing even when browser is closed.'}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={pairingBusy}
                              onClick={() => void handleEnsurePairingToken(Boolean(pairingToken))}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#191612] border border-[#D4AF6A]/45 text-[#D4AF6A] text-xs font-bold hover:bg-[#D4AF6A] hover:text-[#090807] transition-colors"
                            >
                              <RefreshCw className={`w-3.5 h-3.5 ${pairingBusy ? 'animate-spin' : ''}`} />
                              <span>
                                {pairingToken
                                  ? isAr
                                    ? 'توليد رمز إقران جديد'
                                    : 'Rotate Token'
                                  : isAr
                                  ? 'إنشاء رمز الربط'
                                  : 'Create Token'}
                              </span>
                            </button>
                          </div>

                          {pairingToken ? (
                            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                              <div className="md:col-span-8 space-y-3">
                                <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#191612] border border-dashed border-[#D4AF6A]/50">
                                  <code
                                    dir="ltr"
                                    className="flex-1 text-xs font-mono-tabular text-[#D4AF6A] select-all truncate"
                                  >
                                    {pairingToken}
                                  </code>
                                  <button
                                    type="button"
                                    onClick={handleCopyPairingToken}
                                    className="px-3 py-1 rounded-lg bg-[#D4AF6A] text-[#090807] text-xs font-bold inline-flex items-center gap-1"
                                  >
                                    {copiedPairingToken ? (
                                      <Check className="w-3.5 h-3.5" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5" />
                                    )}
                                    <span>{copiedPairingToken ? (isAr ? 'تم' : 'Copied') : isAr ? 'نسخ' : 'Copy'}</span>
                                  </button>
                                </div>

                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      downloadWindowsPrintBridgeBat({
                                        serverUrl: window.location.origin,
                                        pairingToken,
                                        restaurantId: restaurant.id,
                                        printerName: printersList[0]?.printerName || '',
                                        ipAddress: printersList[0]?.ipAddress || '',
                                        port: printersList[0]?.port || 9100,
                                      })
                                    }
                                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285]"
                                  >
                                    <FileDown className="w-3.5 h-3.5" />
                                    <span>{isAr ? 'تحميل لويندوز (.bat)' : 'Download Windows (.bat)'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      downloadUnixPrintBridgeSh({
                                        serverUrl: window.location.origin,
                                        pairingToken,
                                        printerName: printersList[0]?.printerName || '',
                                        ipAddress: printersList[0]?.ipAddress || '',
                                        port: printersList[0]?.port || 9100,
                                      })
                                    }
                                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#191612] border border-[#D4AF6A]/45 text-[#D4AF6A] text-xs font-extrabold hover:bg-[#231E18]"
                                  >
                                    <FileDown className="w-3.5 h-3.5" />
                                    <span>{isAr ? 'تحميل لماك ولينكس (.sh)' : 'Download Mac / Linux (.sh)'}</span>
                                  </button>
                                  {bridgeStationUrl && (
                                    <a
                                      href={bridgeStationUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-xs font-bold text-[#F5EFE6]"
                                    >
                                      <Smartphone className="w-3.5 h-3.5 text-[#D4AF6A]" />
                                      <span>{isAr ? 'فتح محطة الأندرويد' : 'Android Station'}</span>
                                      <ExternalLink className="w-3 h-3 text-[#A89D8D]" />
                                    </a>
                                  )}
                                </div>
                              </div>

                              {androidQrDataUrl && (
                                <div className="md:col-span-4 flex flex-col items-center p-3 rounded-xl bg-white text-black">
                                  <img
                                    src={androidQrDataUrl}
                                    alt="Android Print Station QR"
                                    className="w-28 h-28 object-contain"
                                  />
                                  <span className="text-[10px] font-bold text-neutral-700 mt-1 text-center">
                                    {isAr ? 'امسح لفتح محطة الأندرويد' : 'Scan for Android Station'}
                                  </span>
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="text-xs text-[#A89D8D]">
                              {isAr
                                ? `اضغط «إنشاء رمز الربط» لتوليد رمز اقتران خاص بـ${biz.entitySingularAr} وباركود أندرويد.`
                                : 'Click "Create Token" to generate your pairing code and QR.'}
                            </div>
                          )}
                        </div>
                        {/* Receipt Paper Customization Section ("خصائص ومحتوى ورقة الطابعة الحقيقية") */}
                        <div className="bg-[#12100E] border border-[#D4AF6A]/35 rounded-2xl p-5 space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <div className="text-sm font-extrabold text-[#F5EFE6] flex items-center gap-2">
                                <FileText className="w-4 h-4 text-[#D4AF6A]" />
                                <span>
                                  {isAr
                                    ? 'خصائص ومحتوى ورقة الطابعة الحقيقية (تخصيص الفاتورة)'
                                    : 'Physical Receipt Paper Properties & Custom Text'}
                                </span>
                              </div>
                              <p className="text-xs text-[#A89D8D] mt-0.5">
                                {isAr
                                  ? 'عدّل الكلام المطبوع أعلى وأسفل الفاتورة الحقيقية (بدلاً من «شكراً لزيارتكم») وتحكم بالعناصر الظاهرة على الورقة.'
                                  : 'Customize what prints at the top/bottom of physical thermal receipts (replacing default thank-you note) and toggle fields.'}
                              </p>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <label className="text-xs font-bold text-[#E6DCCB]">
                                  {isAr ? 'النص أعلى الفاتورة (اختياري)' : 'Top Receipt Header Note'}
                                </label>
                                <label className="inline-flex items-center gap-1.5 text-[11px] text-[#A89D8D] cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={paperShowHeaderNote}
                                    onChange={(e) => setPaperShowHeaderNote(e.target.checked)}
                                    className="accent-[#D4AF6A] w-3.5 h-3.5"
                                  />
                                  <span>{isAr ? 'إظهار' : 'Show'}</span>
                                </label>
                              </div>
                              <input
                                type="text"
                                maxLength={140}
                                value={printerHeaderNote}
                                onChange={(e) => setPrinterHeaderNote(e.target.value)}
                                placeholder={
                                  isAr
                                    ? 'مثال: الرقم الضريبي 300123456 — فرع الرياض'
                                    : 'e.g. VAT #300123456 — Main Branch'
                                }
                                className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3.5 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                              />
                            </div>

                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <label className="text-xs font-bold text-[#E6DCCB]">
                                  {isAr
                                    ? 'النص أسفل الفاتورة (بدلاً من «شكراً لزيارتكم»)'
                                    : 'Bottom Receipt Footer Text'}
                                </label>
                                <label className="inline-flex items-center gap-1.5 text-[11px] text-[#A89D8D] cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={paperShowFooterNote}
                                    onChange={(e) => setPaperShowFooterNote(e.target.checked)}
                                    className="accent-[#D4AF6A] w-3.5 h-3.5"
                                  />
                                  <span>{isAr ? 'إظهار' : 'Show'}</span>
                                </label>
                              </div>
                              <input
                                type="text"
                                maxLength={140}
                                value={printerFooterNote}
                                onChange={(e) => {
                                  setPrinterFooterNote(e.target.value);
                                  if (e.target.value.trim() && !paperShowFooterNote) {
                                    setPaperShowFooterNote(true);
                                  }
                                }}
                                placeholder={
                                  isAr
                                    ? 'اكتب عبارتك الخاصة (مثال: نتمنى لكم وجبة شهية)'
                                    : 'Custom footer text (e.g. Enjoy your meal!)'
                                }
                                className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3.5 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                              />
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {(isAr
                                  ? [
                                      'نتمنى لكم وجبة شهية',
                                      'أهلاً وسهلاً بكم دائماً',
                                      'الأسعار شاملة الضريبة',
                                    ]
                                  : ['Enjoy your meal!', 'Welcome anytime!', 'Prices include VAT']
                                ).map((preset) => (
                                  <button
                                    key={preset}
                                    type="button"
                                    onClick={() => {
                                      setPrinterFooterNote(preset);
                                      setPaperShowFooterNote(true);
                                    }}
                                    className="px-2 py-0.5 rounded-md bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-[10px] text-[#E6DCCB]"
                                  >
                                    {preset}
                                  </button>
                                ))}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPrinterFooterNote('');
                                    setPaperShowFooterNote(false);
                                  }}
                                  className="px-2 py-0.5 rounded-md bg-rose-950/50 border border-rose-500/35 text-[10px] text-rose-200 hover:bg-rose-900/60"
                                >
                                  {isAr ? 'إخفاء عبارة التذييل نهائياً' : 'Hide Footer'}
                                </button>
                              </div>
                            </div>
                          </div>

                          <div className="p-3.5 rounded-xl bg-[#191612] border border-[#D4AF6A]/35 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-bold text-[#F5EFE6]">
                                {isAr ? 'وضع طباعة فاتورة الكاشير (الكاشير فقط)' : 'Cashier Receipt Print Mode'}
                              </span>
                              <span className="text-[10px] text-[#A89D8D]">
                                {isAr
                                  ? 'لا يؤثر على طابعات أقسام المطبخ (IP:9100)'
                                  : 'Does not affect Kitchen Dept printers (IP:9100)'}
                              </span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {(
                                [
                                  {
                                    id: 'auto_on_accept',
                                    titleAr: 'طباعة فورية عند القبول (يدوي أو آلي)',
                                    titleEn: 'Instant Print on Accept (Manual/Auto)',
                                    descAr:
                                      'تُطبع فاتورة الكاشير تلقائياً فور قبول الطلب دون ازدواجية.',
                                    descEn:
                                      'Auto-prints full Cashier receipt on accept without duplicates.',
                                  },
                                  {
                                    id: 'manual_click',
                                    titleAr: 'طباعة يدوية بالنقر (Click to Print)',
                                    titleEn: 'Manual Click to Print',
                                    descAr:
                                      'لا تُطبع تلقائياً عند القبول؛ يبقى زر «طباعة الكاشير» مفعّلاً عند الحاجة.',
                                    descEn:
                                      'Never auto-prints; Cashier clicks "Print Cashier" when needed.',
                                  },
                                ] as const
                              ).map((opt) => {
                                const active = cashierPrintMode === opt.id;
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    disabled={printerBusy || isExpired}
                                    onClick={() => void handleSaveCashierPrintMode(opt.id)}
                                    className={`text-start p-3 rounded-xl border transition-colors space-y-1 disabled:opacity-60 ${
                                      active
                                        ? 'bg-[#D4AF6A]/15 border-[#D4AF6A] text-[#F5EFE6]'
                                        : 'bg-[#12100E] border-[#2D261E] text-[#E6DCCB] hover:border-[#D4AF6A]/55'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-xs font-extrabold">
                                        {isAr ? opt.titleAr : opt.titleEn}
                                      </span>
                                      {active && <Check className="w-4 h-4 text-[#D4AF6A] shrink-0" />}
                                    </div>
                                    <p className="text-[10.5px] text-[#A89D8D] leading-snug">
                                      {isAr ? opt.descAr : opt.descEn}
                                    </p>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="p-3.5 rounded-xl bg-[#191612] border border-[#2D261E] space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-bold text-[#E6DCCB]">
                                {isAr ? 'حجم خط الطباعة الحرارية' : 'Thermal Receipt Font Size'}
                              </span>
                              <span className="text-[10px] text-[#A89D8D]">
                                {isAr
                                  ? 'يُطبق على الكاشير وتذاكر الأقسام (IP:9100) والمعاينة'
                                  : 'Applies to Cashier, Department tickets (IP:9100) & preview'}
                              </span>
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                              {(
                                [
                                  { id: 'small', ar: 'صغير', en: 'Small', hint: '0.86×' },
                                  { id: 'medium', ar: 'وسط', en: 'Medium', hint: '1.0×' },
                                  { id: 'large', ar: 'كبير', en: 'Large', hint: '1.16×' },
                                ] as const
                              ).map((opt) => {
                                const active = printerFontSize === opt.id;
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => setPrinterFontSize(opt.id)}
                                    className={`py-2 px-3 rounded-lg border text-xs font-extrabold transition-colors flex flex-col items-center justify-center gap-0.5 ${
                                      active
                                        ? 'bg-[#D4AF6A] border-[#D4AF6A] text-[#090807]'
                                        : 'bg-[#12100E] border-[#2D261E] text-[#E6DCCB] hover:border-[#D4AF6A]/60'
                                    }`}
                                  >
                                    <span
                                      className={
                                        opt.id === 'small'
                                          ? 'text-[11px]'
                                          : opt.id === 'large'
                                          ? 'text-[14px]'
                                          : 'text-[12.5px]'
                                      }
                                    >
                                      {isAr ? opt.ar : opt.en}
                                    </span>
                                    <span
                                      className={`text-[10px] font-mono-tabular ${
                                        active ? 'text-[#090807]/75' : 'text-[#A89D8D]'
                                      }`}
                                    >
                                      {opt.hint}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                            <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#191612] border border-[#2D261E] cursor-pointer">
                              <span className="text-[#E6DCCB] font-semibold">
                                {isAr ? `إظهار هاتف ${biz.entitySingularAr}` : `${biz.entitySingularEn} Phone`}
                              </span>
                              <input
                                type="checkbox"
                                checked={paperShowRestPhone}
                                onChange={(e) => setPaperShowRestPhone(e.target.checked)}
                                className="accent-[#D4AF6A] w-4 h-4"
                              />
                            </label>
                            <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#191612] border border-[#2D261E] cursor-pointer">
                              <span className="text-[#E6DCCB] font-semibold">
                                {isAr ? `إظهار عنوان ${biz.entitySingularAr}` : `${biz.entitySingularEn} Address`}
                              </span>
                              <input
                                type="checkbox"
                                checked={paperShowRestAddr}
                                onChange={(e) => setPaperShowRestAddr(e.target.checked)}
                                className="accent-[#D4AF6A] w-4 h-4"
                              />
                            </label>
                            <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#191612] border border-[#2D261E] cursor-pointer">
                              <span className="text-[#E6DCCB] font-semibold">
                                {isAr ? 'إظهار هاتف العميل' : 'Customer Phone'}
                              </span>
                              <input
                                type="checkbox"
                                checked={paperShowCustPhone}
                                onChange={(e) => setPaperShowCustPhone(e.target.checked)}
                                className="accent-[#D4AF6A] w-4 h-4"
                              />
                            </label>
                            <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#191612] border border-[#2D261E] cursor-pointer">
                              <span className="text-[#E6DCCB] font-semibold">
                                {isAr ? 'إظهار الباركود والرقم' : 'Order Barcode'}
                              </span>
                              <input
                                type="checkbox"
                                checked={paperShowOrderBarcode}
                                onChange={(e) => setPaperShowOrderBarcode(e.target.checked)}
                                className="accent-[#D4AF6A] w-4 h-4"
                              />
                            </label>
                            <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#191612] border border-[#2D261E] cursor-pointer">
                              <span className="text-[#E6DCCB] font-semibold">
                                {isAr ? 'إظهار الأسعار والإجمالي' : 'Show Item Prices'}
                              </span>
                              <input
                                type="checkbox"
                                checked={paperShowItemPrices}
                                onChange={(e) => setPaperShowItemPrices(e.target.checked)}
                                className="accent-[#D4AF6A] w-4 h-4"
                              />
                            </label>
                            <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#191612] border border-[#2D261E] cursor-pointer">
                              <span className="text-[#E6DCCB] font-semibold">
                                {isAr ? `إظهار لوغو ${biz.entitySingularAr} على الفاتورة` : 'Show Logo'}
                              </span>
                              <input
                                type="checkbox"
                                checked={paperShowRestLogo}
                                onChange={(e) => setPaperShowRestLogo(e.target.checked)}
                                className="accent-[#D4AF6A] w-4 h-4"
                              />
                            </label>
                            <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#191612] border border-[#2D261E] cursor-pointer">
                              <span className="text-[#E6DCCB] font-semibold">
                                {isAr ? 'إظهار عبارة أسفل الفاتورة' : 'Show Footer Text'}
                              </span>
                              <input
                                type="checkbox"
                                checked={paperShowFooterNote}
                                onChange={(e) => setPaperShowFooterNote(e.target.checked)}
                                className="accent-[#D4AF6A] w-4 h-4"
                              />
                            </label>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                            <span className="text-[11px] text-[#A89D8D]">
                              {isAr
                                ? 'تتحدث المعاينة الحية على الجانب تلقائياً أثناء التعديل.'
                                : 'Live receipt preview updates automatically as you edit.'}
                            </span>
                            <button
                              type="button"
                              disabled={printerBusy || isExpired}
                              onClick={() => void handleSavePaperProperties()}
                              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285] disabled:opacity-50"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>{printerBusy ? '...' : isAr ? 'حفظ خصائص الورقة' : 'Save Paper Properties'}</span>
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Right Column: Live 80mm / 58mm Receipt Paper Preview + Recent Print Log */}
                      <div className="xl:col-span-4 space-y-5">
                        <div className="bg-[#12100E] border border-[#2D261E] rounded-2xl p-5 space-y-3">
                          <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#D4AF6A]">
                            <span>{isAr ? 'معاينة حية لورق الفاتورة' : 'Live Thermal Paper Preview'}</span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setPreviewCancelledMode((v) => !v)}
                                className={`px-2 py-0.5 rounded-md border text-[10px] font-bold transition-colors ${
                                  previewCancelledMode
                                    ? 'bg-rose-950/80 border-rose-500/60 text-rose-200'
                                    : 'bg-[#191612] border-[#2D261E] text-[#A89D8D] hover:text-[#F5EFE6]'
                                }`}
                              >
                                {previewCancelledMode
                                  ? isAr
                                    ? 'عرض ملغى'
                                    : 'Cancelled'
                                  : isAr
                                  ? 'معاينة ملغى'
                                  : 'Preview Cancel'}
                              </button>
                              <span className="font-mono-tabular text-[11px]">
                                {printersList[0]?.paperWidth || printerPaperWidth} ·{' '}
                                {isAr
                                  ? printerFontSize === 'small'
                                    ? 'صغير'
                                    : printerFontSize === 'large'
                                    ? 'كبير'
                                    : 'وسط'
                                  : printerFontSize === 'small'
                                  ? 'Small'
                                  : printerFontSize === 'large'
                                  ? 'Large'
                                  : 'Medium'}
                              </span>
                            </div>
                          </div>

                          <div
                            className={`mx-auto bg-white text-black rounded-lg shadow-xl p-4 font-sans leading-snug border-t-4 border-b-4 border-dashed border-neutral-400 transition-all ${
                              printerFontSize === 'small'
                                ? 'text-[9.5px]'
                                : printerFontSize === 'large'
                                ? 'text-[13px]'
                                : 'text-[11px]'
                            } ${
                              (printersList[0]?.paperWidth || printerPaperWidth) === '58mm'
                                ? 'max-w-[230px]'
                                : 'max-w-[290px]'
                            }`}
                          >
                            {previewCancelledMode && (
                              <div className="mb-2 py-1 px-2 bg-black text-white font-black text-[11px] text-center">
                                {isAr ? '*** طلب ملغى · CANCELLED ***' : '*** ORDER CANCELLED ***'}
                              </div>
                            )}
                            <div className="text-center border-b border-dashed border-neutral-400 pb-2 space-y-0.5">
                              {paperShowRestLogo && restaurant.logoUrl && (
                                <img
                                  src={restaurant.logoUrl}
                                  alt={restaurant.name}
                                  referrerPolicy="no-referrer"
                                  className="w-11 h-11 rounded-full object-cover mx-auto mb-1 border border-neutral-300 grayscale"
                                />
                              )}
                              <div
                                className={`font-black ${
                                  printerFontSize === 'small'
                                    ? 'text-[12px]'
                                    : printerFontSize === 'large'
                                    ? 'text-[16px]'
                                    : 'text-sm'
                                }`}
                              >
                                {restaurant.name}
                              </div>
                              {paperShowItemPrices && brandTaxNumber.trim() && (
                                <div className="font-mono-tabular text-[10px] text-neutral-700 font-bold" dir="ltr">
                                  TRN: {brandTaxNumber.trim()}
                                </div>
                              )}
                              {paperShowHeaderNote && printerHeaderNote.trim() && (
                                <div className="text-[10px] text-neutral-700 font-semibold">
                                  {printerHeaderNote.trim()}
                                </div>
                              )}
                              {paperShowRestPhone && (restaurant.whatsappNumber || restaurant.phone) && (
                                <div className="font-mono-tabular text-[10px] text-neutral-600" dir="ltr">
                                  {restaurant.whatsappNumber || restaurant.phone}
                                </div>
                              )}
                              {paperShowRestAddr && restaurant.address && (
                                <div className="text-[10px] text-neutral-600">{restaurant.address}</div>
                              )}
                              <div className="font-mono-tabular font-bold text-xs pt-1">
                                #TEST-001 {previewCancelledMode ? (isAr ? '(ملغى)' : '(CANCELLED)') : ''}
                              </div>
                            </div>
                            <div className="py-1.5 border-b border-dashed border-neutral-400 text-[10px] space-y-0.5">
                              <div className="flex justify-between">
                                <span>{isAr ? 'العميل:' : 'Customer:'}</span>
                                <span className="font-bold">{isAr ? 'عميل تجريبي' : 'Demo Guest'}</span>
                              </div>
                              {paperShowCustPhone && (
                                <div className="flex justify-between">
                                  <span>{isAr ? 'الهاتف:' : 'Phone:'}</span>
                                  <span dir="ltr">+966500000000</span>
                                </div>
                              )}
                            </div>
                            <div className="py-2 border-b border-dashed border-neutral-400 space-y-1">
                              <div className="flex justify-between font-bold">
                                <span>2 × ستيك واغيو مشوي</span>
                                {paperShowItemPrices && (
                                  <span className="font-mono-tabular">{restaurant.currency}72.00</span>
                                )}
                              </div>
                              <div className="flex justify-between">
                                <span>1 × عصير ليمون ونعناع</span>
                                {paperShowItemPrices && (
                                  <span className="font-mono-tabular">{restaurant.currency}8.00</span>
                                )}
                              </div>
                            </div>
                            {paperShowItemPrices && (
                              <div
                                className={`py-2 flex justify-between font-black ${
                                  printerFontSize === 'small'
                                    ? 'text-[10.5px]'
                                    : printerFontSize === 'large'
                                    ? 'text-[14.5px]'
                                    : 'text-xs'
                                }`}
                              >
                                <span>{isAr ? 'الإجمالي المستحق' : 'GRAND TOTAL'}</span>
                                <span className="font-mono-tabular">{restaurant.currency}80.00</span>
                              </div>
                            )}
                            <div className="text-center pt-1 text-[10px] text-neutral-700 border-t border-dashed border-neutral-400 space-y-1">
                              {paperShowOrderBarcode && (
                                <div className="font-mono-tabular tracking-widest font-bold py-0.5">
                                  |||| || ||| |||| |||
                                </div>
                              )}
                              {paperShowFooterNote && (
                                <div className="font-bold">
                                  {printerFooterNote.trim() ||
                                    (isAr ? 'شكراً لزيارتكم — Menu Plus' : 'Thank you — Menu Plus')}
                                </div>
                              )}
                              {previewCancelledMode && (
                                <div className="font-black text-black">
                                  {isAr ? '*** هذا الطلب ملغى ***' : '*** ORDER CANCELLED ***'}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="bg-[#12100E] border border-[#2D261E] rounded-2xl p-5 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <div className="text-xs font-bold text-[#D4AF6A]">
                              {isAr ? 'سجل مهام الطباعة (Logs)' : 'Print Job Logs'}
                            </div>
                            <button
                              type="button"
                              disabled={printJobsLoading}
                              onClick={() => void refreshServerPrintJobs()}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-[10px] font-bold text-[#E6DCCB] disabled:opacity-50"
                            >
                              <RefreshCw className={`w-3 h-3 ${printJobsLoading ? 'animate-spin' : ''}`} />
                              <span>{isAr ? 'تحديث' : 'Refresh'}</span>
                            </button>
                          </div>

                          {serverPrintJobs.length === 0 && printLogs.length === 0 ? (
                            <p className="text-[11px] text-[#A89D8D]">
                              {isAr
                                ? 'ستظهر هنا كل مهمة طباعة (queued / sent / printed / failed) مع عنوان IP:Port وسبب الفشل وزر إعادة الطباعة.'
                                : 'Every queued, sent, printed, or failed print job appears here with IP:Port and reprint controls.'}
                            </p>
                          ) : (
                            <div className="space-y-2 max-h-72 overflow-y-auto">
                              {serverPrintJobs.map((job) => {
                                const st = job.status === 'pending' ? 'queued' : job.status;
                                const badgeCls =
                                  st === 'printed'
                                    ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300'
                                    : st === 'failed'
                                    ? 'bg-red-950/70 border-red-500/40 text-red-300'
                                    : st === 'sent'
                                    ? 'bg-sky-950/70 border-sky-500/40 text-sky-300'
                                    : 'bg-amber-950/70 border-amber-500/40 text-amber-300';
                                const targetLabel =
                                  job.target ||
                                  (job.ipAddress ? `${job.ipAddress}:${job.port || 9100}` : job.printerName);
                                return (
                                  <div
                                    key={job.id}
                                    className="p-2.5 rounded-xl bg-[#191612] border border-[#2D261E] text-[11px] space-y-1.5"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="font-bold text-[#F5EFE6] truncate">
                                        #{job.orderNumber} · {job.departmentName || job.printerName}
                                      </div>
                                      <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold uppercase ${badgeCls}`}>
                                        {st}
                                      </span>
                                    </div>
                                    <div className="flex items-center justify-between gap-2 text-[#A89D8D]">
                                      <span className="font-mono-tabular truncate" dir="ltr">
                                        {targetLabel}
                                      </span>
                                      <button
                                        type="button"
                                        disabled={reprintingJobId === job.id}
                                        onClick={() => void handleReprintServerJob(job.id)}
                                        className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#D4AF6A]/15 border border-[#D4AF6A]/40 text-[#D4AF6A] hover:bg-[#D4AF6A] hover:text-[#090807] text-[10px] font-bold disabled:opacity-50"
                                      >
                                        <RotateCcw className="w-2.5 h-2.5" />
                                        <span>{reprintingJobId === job.id ? '...' : isAr ? 'إعادة' : 'Reprint'}</span>
                                      </button>
                                    </div>
                                    {job.errorReason && (
                                      <div className="text-[10px] text-red-300 bg-red-950/40 rounded px-2 py-1 break-words" dir="ltr">
                                        {job.errorReason}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                              {printLogs.map((lg) => (
                                <div
                                  key={lg.id}
                                  className="p-2.5 rounded-xl bg-[#191612]/65 border border-[#2D261E] text-[11px] flex items-center justify-between gap-2"
                                >
                                  <div className="min-w-0">
                                    <div className="font-bold text-[#F5EFE6] truncate">
                                      #{lg.orderNumber} · {lg.printerName}
                                    </div>
                                    <div className="text-[#A89D8D] font-mono-tabular truncate" dir="ltr">
                                      {lg.method.toUpperCase()} {lg.target ? `→ ${lg.target}` : ''}
                                    </div>
                                  </div>
                                  <span className="font-mono-tabular text-[#D4AF6A] shrink-0">{lg.at}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* ADD / EDIT PRINTER MODAL (Matching Reference Screenshots) */}
                    {printerModalOpen && (
                      <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
                        <div className="w-full max-w-2xl bg-[#12100E] border border-[#2D261E] rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
                          {/* Modal Header */}
                          <div className="px-5 py-4 border-b border-[#2D261E] flex items-center justify-between bg-[#161310]">
                            <h3 className="text-base font-extrabold text-[#F5EFE6]">
                              {editingPrinterId
                                ? isAr
                                  ? 'تعديل الطابعة'
                                  : 'Edit Printer'
                                : isAr
                                ? 'إضافة طابعة'
                                : 'Add Printer'}
                            </h3>
                            <button
                              type="button"
                              onClick={() => setPrinterModalOpen(false)}
                              className="p-1.5 rounded-xl text-[#A89D8D] hover:text-[#F5EFE6] hover:bg-[#191612]"
                            >
                              <X className="w-5 h-5" />
                            </button>
                          </div>

                          {/* Modal Body */}
                          <div className="p-5 space-y-5 overflow-y-auto text-xs">
                            {/* Printer Name */}
                            <div>
                              <label className="block font-bold text-[#E6DCCB] mb-1.5">
                                {isAr ? 'اسم الطابعة' : 'Printer Name'}
                              </label>
                              <input
                                type="text"
                                value={modalPrinterName}
                                onChange={(e) => setModalPrinterName(e.target.value)}
                                placeholder={isAr ? 'مثال: طابعة الكاشير' : 'e.g. Cashier Printer'}
                                className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3.5 py-2.5 text-sm text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                              />
                            </div>

                            {/* Quick Educational Video Banner inside Add/Register Printer modal */}
                            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#191612] border border-[#D4AF6A]/40">
                              <div className="space-y-0.5 flex-1 min-w-[200px]">
                                <div className="flex items-center gap-2 font-extrabold text-[#F5EFE6]">
                                  <PlayCircle className="w-4 h-4 text-[#D4AF6A] shrink-0" />
                                  <span>
                                    {isAr
                                      ? 'شرح خطوة بخطوة: ربط الطابعة الحقيقية (Wi-Fi / LAN / USB / بلوتوث)'
                                      : 'Step-by-step: Real Thermal Printer Setup (Wi-Fi / LAN / USB / Bluetooth)'}
                                  </span>
                                </div>
                                <p className="text-[11px] text-[#A89D8D]">
                                  {isAr
                                    ? 'فيديو تعليمي بصوت عربي واضح ومترجم بالكامل إلى الإنجليزية.'
                                    : 'Clear Arabic voiceover with full English subtitle translation.'}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => setPrinterVideoModalOpen(true)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] font-extrabold hover:bg-[#E2C285] shrink-0"
                              >
                                <PlayCircle className="w-4 h-4" />
                                <span>{isAr ? 'مشاهدة الفيديو التعليمي' : 'Watch Video'}</span>
                                <span className="px-1.5 py-0.5 rounded-md bg-[#090807]/15 text-[10px] font-extrabold">
                                  1:45
                                </span>
                              </button>
                            </div>

                            {/* How will this printer print? (3 Radio Cards matching screenshot) */}
                            <div className="space-y-2.5">
                              <div className="font-bold text-[#E6DCCB]">
                                {isAr ? 'كيف ستطبع هذه الطابعة؟' : 'How will this printer print?'}
                              </div>

                              {/* Option 1: Menu Plus Print Bridge (Recommended) */}
                              <label
                                onClick={() => setModalConnectionType('bridge')}
                                className={`block p-3.5 rounded-xl border cursor-pointer transition-colors ${
                                  modalConnectionType === 'bridge'
                                    ? 'bg-[#D4AF6A]/10 border-[#D4AF6A]'
                                    : 'bg-[#191612] border-[#2D261E] hover:border-[#3E3529]'
                                }`}
                              >
                                <div className="flex items-start gap-2.5">
                                  <input
                                    type="radio"
                                    name="printerMode"
                                    checked={modalConnectionType === 'bridge'}
                                    onChange={() => setModalConnectionType('bridge')}
                                    className="mt-1 accent-[#D4AF6A]"
                                  />
                                  <div className="flex-1 space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="font-extrabold text-[#F5EFE6] text-sm">
                                        {isAr
                                          ? 'برنامج الطباعة Menu Plus'
                                          : 'Menu Plus Print Bridge'}
                                      </span>
                                      <span className="px-2 py-0.5 rounded-md bg-emerald-950/75 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold">
                                        {isAr ? 'موصى به' : 'Recommended'}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-[#A89D8D] leading-relaxed">
                                      {isAr
                                        ? 'تطبع الطلبات وحدها دون أي ضغطة، حتى لو كانت لوحة التحكم مغلقة. يحتاج تثبيت برنامج صغير على الكمبيوتر أو جهاز أندرويد.'
                                        : 'Auto-prints orders silently even if dashboard is closed. Uses a lightweight agent on PC or Android.'}
                                    </p>
                                  </div>
                                </div>
                              </label>

                              {/* Option 2: Browser Print */}
                              <label
                                onClick={() => setModalConnectionType('system')}
                                className={`block p-3.5 rounded-xl border cursor-pointer transition-colors ${
                                  modalConnectionType === 'system'
                                    ? 'bg-[#D4AF6A]/10 border-[#D4AF6A]'
                                    : 'bg-[#191612] border-[#2D261E] hover:border-[#3E3529]'
                                }`}
                              >
                                <div className="flex items-start gap-2.5">
                                  <input
                                    type="radio"
                                    name="printerMode"
                                    checked={modalConnectionType === 'system'}
                                    onChange={() => setModalConnectionType('system')}
                                    className="mt-1 accent-[#D4AF6A]"
                                  />
                                  <div className="flex-1 space-y-1">
                                    <div className="font-extrabold text-[#F5EFE6] text-sm">
                                      {isAr ? 'من المتصفح' : 'From Browser'}
                                    </div>
                                    <p className="text-[11px] text-[#A89D8D] leading-relaxed">
                                      {isAr
                                        ? 'دون تثبيت أي برنامج: تبقى لوحة التحكم مفتوحة، وعند وصول طلب تُفتح نافذة الطباعة فتضغط «طباعة».'
                                        : 'No agent needed: keeps dashboard open and pops up the system print dialog.'}
                                    </p>
                                  </div>
                                </div>
                              </label>

                              {/* Option 3: Direct USB / LAN IP */}
                              <label
                                onClick={() => {
                                  if (modalConnectionType !== 'network' && modalConnectionType !== 'usb' && modalConnectionType !== 'serial') {
                                    setModalConnectionType('network');
                                  }
                                }}
                                className={`block p-3.5 rounded-xl border cursor-pointer transition-colors ${
                                  modalConnectionType === 'network' ||
                                  modalConnectionType === 'usb' ||
                                  modalConnectionType === 'serial'
                                    ? 'bg-[#D4AF6A]/10 border-[#D4AF6A]'
                                    : 'bg-[#191612] border-[#2D261E] hover:border-[#3E3529]'
                                }`}
                              >
                                <div className="flex items-start gap-2.5">
                                  <input
                                    type="radio"
                                    name="printerMode"
                                    checked={
                                      modalConnectionType === 'network' ||
                                      modalConnectionType === 'usb' ||
                                      modalConnectionType === 'serial'
                                    }
                                    onChange={() => setModalConnectionType('network')}
                                    className="mt-1 accent-[#D4AF6A]"
                                  />
                                  <div className="flex-1 space-y-1">
                                    <div className="font-extrabold text-[#F5EFE6] text-sm">
                                      {isAr
                                        ? 'شبكة LAN IP (9100 / 9200) أو USB مباشر'
                                        : 'Direct LAN IP (9100 / 9200) or WebUSB'}
                                    </div>
                                    <p className="text-[11px] text-[#A89D8D] leading-relaxed">
                                      {isAr
                                        ? 'اتصال مباشر عبر عنوان IP والمنفذ المخصص، أو ربط كابل USB مباشر بمتصفح Chrome (للكمبيوتر وأندرويد).'
                                        : 'Connect directly via static LAN IP + custom Port, or WebUSB cable on Chrome.'}
                                    </p>
                                  </div>
                                </div>
                              </label>
                            </div>

                            {/* Sub-panel when Option 1 (Menu Plus Print Bridge) is chosen */}
                            {modalConnectionType === 'bridge' && (
                              <div className="p-4 rounded-xl bg-[#191612] border border-[#2D261E] space-y-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <span
                                      className={`w-2 h-2 rounded-full ${
                                        pairingToken ? 'bg-emerald-400' : 'bg-amber-400'
                                      }`}
                                    />
                                    <span className="font-bold text-emerald-300">
                                      {pairingToken
                                        ? isAr
                                          ? 'مربوطة ببرنامج الطباعة'
                                          : 'Linked to Print Bridge'
                                        : isAr
                                        ? 'بانتظار إنشاء رمز الربط'
                                        : 'Awaiting Pairing Token'}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    disabled={pairingBusy}
                                    onClick={() => void handleEnsurePairingToken(Boolean(pairingToken))}
                                    className="text-[11px] font-bold text-[#D4AF6A] underline hover:text-[#E2C285]"
                                  >
                                    {pairingToken
                                      ? isAr
                                        ? 'توليد رمز إقران جديد'
                                        : 'Generate New Pairing Token'
                                      : isAr
                                      ? 'إنشاء رمز الربط'
                                      : 'Create Pairing Token'}
                                  </button>
                                </div>

                                <div className="space-y-2">
                                  <div className="font-bold text-[#E6DCCB]">
                                    {isAr ? 'على أي جهاز سيعمل البرنامج؟' : 'Which device will run the agent?'}
                                  </div>
                                  <div className="grid grid-cols-2 gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setModalDeviceTab('desktop')}
                                      className={`py-2.5 px-3 rounded-xl border font-bold flex items-center justify-center gap-2 transition-colors ${
                                        modalDeviceTab === 'desktop'
                                          ? 'bg-[#D4AF6A]/15 border-[#D4AF6A] text-[#D4AF6A]'
                                          : 'bg-[#12100E] border-[#2D261E] text-[#A89D8D]'
                                      }`}
                                    >
                                      <Monitor className="w-4 h-4" />
                                      <span>{isAr ? 'كمبيوتر' : 'Computer'}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setModalDeviceTab('android')}
                                      className={`py-2.5 px-3 rounded-xl border font-bold flex items-center justify-center gap-2 transition-colors ${
                                        modalDeviceTab === 'android'
                                          ? 'bg-[#D4AF6A]/15 border-[#D4AF6A] text-[#D4AF6A]'
                                          : 'bg-[#12100E] border-[#2D261E] text-[#A89D8D]'
                                      }`}
                                    >
                                      <Smartphone className="w-4 h-4" />
                                      <span>{isAr ? 'جوال أو تابلت أندرويد' : 'Android Phone / Tablet'}</span>
                                    </button>
                                  </div>
                                </div>

                                {modalDeviceTab === 'desktop' ? (
                                  <div className="space-y-4">
                                    {/* Step 1 */}
                                    <div className="space-y-2">
                                      <div className="flex items-center gap-2 font-bold text-[#F5EFE6]">
                                        <span className="w-5 h-5 rounded-full bg-emerald-700 text-white text-[11px] inline-flex items-center justify-center font-mono-tabular">
                                          1
                                        </span>
                                        <span>
                                          {isAr
                                            ? 'ثبّت البرنامج على الجهاز الموصول بالطابعة.'
                                            : 'Install the bridge on the cashier computer.'}
                                        </span>
                                      </div>
                                      <div className="flex flex-wrap gap-2 ps-7">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            downloadWindowsPrintBridgeBat({
                                              serverUrl: window.location.origin,
                                              pairingToken,
                                              restaurantId: restaurant.id,
                                              printerName: modalPrinterName,
                                              ipAddress: modalLanExpanded ? modalIpAddress : '',
                                              port: Number(modalPortInput) || 9100,
                                            })
                                          }
                                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold"
                                        >
                                          <FileDown className="w-3.5 h-3.5" />
                                          <span>{isAr ? 'تحميل لويندوز' : 'Download Windows'}</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            downloadUnixPrintBridgeSh({
                                              serverUrl: window.location.origin,
                                              pairingToken,
                                              printerName: modalPrinterName,
                                              ipAddress: modalLanExpanded ? modalIpAddress : '',
                                              port: Number(modalPortInput) || 9100,
                                            })
                                          }
                                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#12100E] border border-[#2D261E] hover:border-[#D4AF6A] text-[#F5EFE6] font-bold"
                                        >
                                          <FileDown className="w-3.5 h-3.5 text-[#D4AF6A]" />
                                          <span>{isAr ? 'تحميل للينكس وماك' : 'Download Mac / Linux'}</span>
                                        </button>
                                      </div>
                                    </div>

                                    {/* Step 2 */}
                                    <div className="space-y-2">
                                      <div className="flex items-center gap-2 font-bold text-[#F5EFE6]">
                                        <span className="w-5 h-5 rounded-full bg-emerald-700 text-white text-[11px] inline-flex items-center justify-center font-mono-tabular">
                                          2
                                        </span>
                                        <span>
                                          {isAr
                                            ? 'اربط البرنامج بحسابك برمز الربط.'
                                            : 'Pair the agent using your Pairing Token.'}
                                        </span>
                                      </div>
                                      <div className="ps-7">
                                        {pairingToken ? (
                                          <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#12100E] border border-dashed border-[#D4AF6A]/45">
                                            <code
                                              dir="ltr"
                                              className="flex-1 font-mono-tabular text-[#D4AF6A] truncate"
                                            >
                                              {pairingToken}
                                            </code>
                                            <button
                                              type="button"
                                              onClick={handleCopyPairingToken}
                                              className="px-3 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-bold"
                                            >
                                              {copiedPairingToken ? (isAr ? 'تم' : 'Copied') : isAr ? 'نسخ' : 'Copy'}
                                            </button>
                                          </div>
                                        ) : (
                                          <button
                                            type="button"
                                            disabled={pairingBusy}
                                            onClick={() => void handleEnsurePairingToken(false)}
                                            className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold"
                                          >
                                            {pairingBusy
                                              ? '...'
                                              : isAr
                                              ? 'إنشاء رمز الربط'
                                              : 'Generate Pairing Token'}
                                          </button>
                                        )}
                                      </div>
                                    </div>

                                    {/* Step 3 */}
                                    <div className="flex items-center gap-2 font-bold text-[#F5EFE6]">
                                      <span className="w-5 h-5 rounded-full bg-emerald-700 text-white text-[11px] inline-flex items-center justify-center font-mono-tabular">
                                        3
                                      </span>
                                      <span>
                                        {isAr
                                          ? 'شغّل الملف على جهاز الكاشير واضغط «طباعة تجريبية».'
                                          : 'Launch the bridge file on your cashier PC and click Test Print.'}
                                      </span>
                                    </div>

                                    {/* Expandable LAN IP + Custom Port (supports 9200 / 9100 / any port cleanly) */}
                                    <div className="pt-2 border-t border-[#2D261E]">
                                      <button
                                        type="button"
                                        onClick={() => setModalLanExpanded((v) => !v)}
                                        className="text-xs font-bold text-emerald-400 underline hover:text-emerald-300 inline-flex items-center gap-1"
                                      >
                                        <Wifi className="w-3.5 h-3.5" />
                                        <span>
                                          {isAr
                                            ? 'الطابعة موصولة بالشبكة (LAN)، وليس USB؟'
                                            : 'Printer connected via LAN network instead of USB?'}
                                        </span>
                                        {modalLanExpanded ? (
                                          <ChevronUp className="w-3.5 h-3.5" />
                                        ) : (
                                          <ChevronDown className="w-3.5 h-3.5" />
                                        )}
                                      </button>

                                      {modalLanExpanded && (
                                        <div className="mt-3 p-3.5 rounded-xl bg-[#12100E] border border-[#2D261E] space-y-3">
                                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                                            <div className="sm:col-span-6">
                                              <label className="block text-[11px] font-bold text-[#E6DCCB] mb-1">
                                                {isAr ? 'عنوان IP للطابعة' : 'Printer IP Address'}
                                              </label>
                                              <input
                                                type="text"
                                                dir="ltr"
                                                value={modalIpAddress}
                                                onChange={(e) => setModalIpAddress(e.target.value)}
                                                placeholder="192.168.1.100"
                                                className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                                              />
                                            </div>
                                            <div className="sm:col-span-3">
                                              <label className="block text-[11px] font-bold text-[#E6DCCB] mb-1">
                                                {isAr ? 'المنفذ (Port)' : 'Port'}
                                              </label>
                                              <input
                                                type="text"
                                                inputMode="numeric"
                                                dir="ltr"
                                                value={modalPortInput}
                                                onChange={(e) =>
                                                  setModalPortInput(e.target.value.replace(/[^\d]/g, ''))
                                                }
                                                placeholder="9100"
                                                className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                                              />
                                            </div>
                                            <div className="sm:col-span-3">
                                              <button
                                                type="button"
                                                disabled={printerBusy}
                                                onClick={() => void handleTestModalTcp()}
                                                className="w-full py-2 px-3 rounded-xl bg-[#191612] border border-[#D4AF6A]/45 text-[#D4AF6A] hover:bg-[#D4AF6A] hover:text-[#090807] font-bold transition-colors"
                                              >
                                                {isAr ? 'فحص TCP' : 'Test TCP'}
                                              </button>
                                            </div>
                                          </div>
                                          {modalTcpTestMsg && (
                                            <div className="text-[11px] text-amber-300">{modalTcpTestMsg}</div>
                                          )}
                                          <p className="text-[11px] text-[#A89D8D]">
                                            {isAr
                                              ? 'يُفضل تثبيت عنوان IP ثابت للطابعة من إعدادات الراوتر (DHCP Reservation). يدعم المنفذ 9100 أو 9200 أو أي منفذ مخصص.'
                                              : 'Tip: Reserve a static LAN IP on your router. Supports 9100, 9200, or any custom TCP port.'}
                                          </p>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                ) : (
                                  /* Android / Tablet QR Sub-tab matching screenshot */
                                  <div className="space-y-4">
                                    {!pairingToken ? (
                                      <div className="p-4 rounded-xl bg-[#12100E] border border-[#2D261E] text-center space-y-3">
                                        <p className="text-[#A89D8D]">
                                          {isAr
                                            ? 'أنشئ رمز الربط أولاً ليظهر باركود المسح المباشر لجهاز الأندرويد.'
                                            : 'Generate a pairing token to show the Android QR code.'}
                                        </p>
                                        <button
                                          type="button"
                                          disabled={pairingBusy}
                                          onClick={() => void handleEnsurePairingToken(false)}
                                          className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold"
                                        >
                                          {pairingBusy
                                            ? '...'
                                            : isAr
                                            ? 'إنشاء رمز الربط + الباركود'
                                            : 'Generate Token & QR'}
                                        </button>
                                      </div>
                                    ) : (
                                      <div className="space-y-3">
                                        <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-xl bg-[#12100E] border border-[#2D261E]">
                                          {androidQrDataUrl && (
                                            <div className="p-2 rounded-xl bg-white shrink-0">
                                              <img
                                                src={androidQrDataUrl}
                                                alt="Scan with Android"
                                                className="w-36 h-36 object-contain"
                                              />
                                            </div>
                                          )}
                                          <div className="space-y-2.5 flex-1 text-center sm:text-start">
                                            <div className="font-extrabold text-[#F5EFE6] text-sm">
                                              {isAr
                                                ? 'امسح الباركود بكاميرا جوال أو تابلت الأندرويد'
                                                : 'Scan QR Code with your Android Phone or Tablet'}
                                            </div>
                                            <p className="text-[11px] text-[#A89D8D] leading-relaxed">
                                              {isAr
                                                ? `سيفتح رابط محطة الطباعة مباشرة ومقترناً بـ${biz.entitySingularAr} لطباعة الفواتير تلقائياً عبر USB OTG أو البلوتوث أو Wi-Fi.`
                                                : 'Opens the pre-paired Android Print Station for automatic USB OTG, Bluetooth, or Wi-Fi printing.'}
                                            </p>
                                            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                                              {bridgeStationUrl && (
                                                <a
                                                  href={bridgeStationUrl}
                                                  target="_blank"
                                                  rel="noopener noreferrer"
                                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold"
                                                >
                                                  <ExternalLink className="w-3.5 h-3.5" />
                                                  <span>{isAr ? 'فتح المحطة الآن' : 'Open Station'}</span>
                                                </a>
                                              )}
                                              <button
                                                type="button"
                                                onClick={handleCopyPairingToken}
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-[#D4AF6A] font-bold font-mono-tabular"
                                              >
                                                <Copy className="w-3.5 h-3.5" />
                                                <span>{copiedPairingToken ? 'OK' : pairingToken}</span>
                                              </button>
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Sub-panel when Option 3 (Direct LAN IP or USB/Serial) is chosen */}
                            {(modalConnectionType === 'network' ||
                              modalConnectionType === 'usb' ||
                              modalConnectionType === 'serial') && (
                              <div className="p-4 rounded-xl bg-[#191612] border border-[#2D261E] space-y-3">
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setModalConnectionType('network')}
                                    className={`px-3 py-1.5 rounded-xl border font-bold inline-flex items-center gap-1.5 ${
                                      modalConnectionType === 'network'
                                        ? 'bg-[#D4AF6A]/15 border-[#D4AF6A] text-[#D4AF6A]'
                                        : 'bg-[#12100E] border-[#2D261E] text-[#A89D8D]'
                                    }`}
                                  >
                                    <Wifi className="w-3.5 h-3.5" />
                                    <span>{isAr ? 'شبكة LAN IP + المنفذ' : 'LAN IP + Port'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setModalConnectionType('usb')}
                                    className={`px-3 py-1.5 rounded-xl border font-bold inline-flex items-center gap-1.5 ${
                                      modalConnectionType === 'usb'
                                        ? 'bg-[#D4AF6A]/15 border-[#D4AF6A] text-[#D4AF6A]'
                                        : 'bg-[#12100E] border-[#2D261E] text-[#A89D8D]'
                                    }`}
                                  >
                                    <Usb className="w-3.5 h-3.5" />
                                    <span>{isAr ? 'USB مباشر (WebUSB)' : 'Direct USB'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setModalConnectionType('serial')}
                                    className={`px-3 py-1.5 rounded-xl border font-bold inline-flex items-center gap-1.5 ${
                                      modalConnectionType === 'serial'
                                        ? 'bg-[#D4AF6A]/15 border-[#D4AF6A] text-[#D4AF6A]'
                                        : 'bg-[#12100E] border-[#2D261E] text-[#A89D8D]'
                                    }`}
                                  >
                                    <span>{isAr ? 'بلوتوث / Serial' : 'Bluetooth / Serial'}</span>
                                  </button>
                                </div>

                                {modalConnectionType === 'network' && (
                                  <div className="space-y-3 pt-1">
                                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                                      <div className="sm:col-span-6">
                                        <label className="block text-[11px] font-bold text-[#E6DCCB] mb-1">
                                          {isAr ? 'عنوان IP للطابعة على الشبكة' : 'Printer IP Address'}
                                        </label>
                                        <input
                                          type="text"
                                          dir="ltr"
                                          value={modalIpAddress}
                                          onChange={(e) => setModalIpAddress(e.target.value)}
                                          placeholder="192.168.1.100"
                                          className="w-full bg-[#12100E] border border-[#2D261E] rounded-xl px-3 py-2 font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                                        />
                                      </div>
                                      <div className="sm:col-span-3">
                                        <label className="block text-[11px] font-bold text-[#E6DCCB] mb-1">
                                          {isAr ? 'المنفذ (Port)' : 'Port'}
                                        </label>
                                        <input
                                          type="text"
                                          inputMode="numeric"
                                          dir="ltr"
                                          value={modalPortInput}
                                          onChange={(e) =>
                                            setModalPortInput(e.target.value.replace(/[^\d]/g, ''))
                                          }
                                          placeholder="9100"
                                          className="w-full bg-[#12100E] border border-[#2D261E] rounded-xl px-3 py-2 font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                                        />
                                      </div>
                                      <div className="sm:col-span-3">
                                        <button
                                          type="button"
                                          disabled={printerBusy}
                                          onClick={() => void handleTestModalTcp()}
                                          className="w-full py-2 px-3 rounded-xl bg-[#12100E] border border-[#D4AF6A]/45 text-[#D4AF6A] hover:bg-[#D4AF6A] hover:text-[#090807] font-bold transition-colors"
                                        >
                                          {isAr ? 'فحص TCP' : 'Test TCP'}
                                        </button>
                                      </div>
                                    </div>
                                    {modalTcpTestMsg && (
                                      <div className="text-[11px] text-amber-300">{modalTcpTestMsg}</div>
                                    )}
                                  </div>
                                )}

                                {modalConnectionType === 'usb' && (
                                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                    <span className="text-[11px] text-[#A89D8D]">
                                      {modalVendorId
                                        ? `USB: 0x${modalVendorId.toString(16)}`
                                        : hw.webUsb
                                        ? isAr
                                          ? 'اضغط لاقتران طابعة USB المتصلة بالجهاز.'
                                          : 'Click to pair connected USB printer.'
                                        : isAr
                                        ? 'متصفحك لا يدعم WebUSB — استخدم برنامج الطباعة Menu Plus.'
                                        : 'WebUSB unsupported; use Print Bridge.'}
                                    </span>
                                    <button
                                      type="button"
                                      disabled={!hw.webUsb || printerBusy}
                                      onClick={() => void handlePairUsbInModal()}
                                      className="px-3.5 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] font-bold disabled:opacity-45"
                                    >
                                      {isAr ? 'ربط واكتشاف طابعة USB' : 'Pair USB'}
                                    </button>
                                  </div>
                                )}

                                {modalConnectionType === 'serial' && (
                                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                    <select
                                      value={modalBaudRate}
                                      onChange={(e) => setModalBaudRate(Number(e.target.value))}
                                      className="bg-[#12100E] border border-[#2D261E] rounded-xl px-3 py-1.5 text-[#F5EFE6]"
                                    >
                                      <option value={9600}>9600 Baud</option>
                                      <option value={19200}>19200 Baud</option>
                                      <option value={38400}>38400 Baud</option>
                                      <option value={115200}>115200 Baud</option>
                                    </select>
                                    <button
                                      type="button"
                                      disabled={!hw.webSerial || printerBusy}
                                      onClick={() => void handlePairSerialInModal()}
                                      className="px-3.5 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] font-bold disabled:opacity-45"
                                    >
                                      {isAr ? 'ربط بلوتوث / Serial' : 'Pair Serial'}
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Auto-print toggle */}
                            <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#191612] border border-[#2D261E] cursor-pointer">
                              <span className="font-bold text-[#F5EFE6]">
                                {isAr
                                  ? 'اطبع الطلبات تلقائياً على هذه الطابعة'
                                  : 'Automatically print orders on this printer'}
                              </span>
                              <input
                                type="checkbox"
                                checked={modalAutoPrint}
                                onChange={(e) => setModalAutoPrint(e.target.checked)}
                                className="accent-[#D4AF6A] w-4 h-4"
                              />
                            </label>

                            {/* Order Types Multi-Toggle (توصيل / استلام من الفرع / الطلب على الطاولة) */}
                            <div className="space-y-2">
                              <div className="font-bold text-[#E6DCCB]">
                                {isAr ? 'أنواع الطلبات' : 'Order Types'}
                              </div>
                              <div className="grid grid-cols-3 gap-2">
                                {(
                                  [
                                    { id: 'delivery', labelAr: 'توصيل', labelEn: 'Delivery' },
                                    { id: 'pickup', labelAr: 'استلام من الفرع', labelEn: 'Pickup' },
                                    { id: 'dine_in', labelAr: 'الطلب على الطاولة', labelEn: 'Dine-In' },
                                  ] as const
                                ).map((ot) => {
                                  const active = modalOrderTypes.includes(ot.id);
                                  return (
                                    <button
                                      key={ot.id}
                                      type="button"
                                      onClick={() =>
                                        setModalOrderTypes((prev) =>
                                          prev.includes(ot.id)
                                            ? prev.length > 1
                                              ? prev.filter((x) => x !== ot.id)
                                              : prev
                                            : [...prev, ot.id]
                                        )
                                      }
                                      className={`py-2.5 px-2 rounded-xl border text-center font-bold transition-colors ${
                                        active
                                          ? 'bg-[#D4AF6A]/15 border-[#D4AF6A] text-[#D4AF6A]'
                                          : 'bg-[#191612] border-[#2D261E] text-[#A89D8D]'
                                      }`}
                                    >
                                      {isAr ? ot.labelAr : ot.labelEn}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            {/* When should receipt print? */}
                            <div>
                              <label className="block font-bold text-[#E6DCCB] mb-1.5">
                                {isAr ? 'متى تُطبع الفاتورة؟' : 'When should receipt print?'}
                              </label>
                              <select
                                value={modalPrintTrigger}
                                onChange={(e) =>
                                  setModalPrintTrigger(e.target.value as PrinterTriggerMode)
                                }
                                className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3.5 py-2.5 text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                              >
                                <option value="on_create">
                                  {isAr ? 'فور وصول الطلب' : 'Immediately when order arrives'}
                                </option>
                                <option value="on_accept">
                                  {isAr ? 'عند قبول الطلب' : 'When order is accepted'}
                                </option>
                                <option value="manual">
                                  {isAr ? 'طباعة يدوية فقط' : 'Manual print only'}
                                </option>
                              </select>
                            </div>

                            {/* Paper size, copies, auto-cut & categories */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <div>
                                <label className="block font-bold text-[#E6DCCB] mb-1">
                                  {isAr ? 'مقاس الورق' : 'Paper Size'}
                                </label>
                                <div className="grid grid-cols-2 gap-1.5">
                                  {(['80mm', '58mm'] as PrinterPaperWidth[]).map((w) => (
                                    <button
                                      key={w}
                                      type="button"
                                      onClick={() => setModalPaperWidth(w)}
                                      className={`py-2 rounded-xl border font-mono-tabular font-bold ${
                                        modalPaperWidth === w
                                          ? 'bg-[#D4AF6A]/15 border-[#D4AF6A] text-[#D4AF6A]'
                                          : 'bg-[#191612] border-[#2D261E] text-[#A89D8D]'
                                      }`}
                                    >
                                      {w}
                                    </button>
                                  ))}
                                </div>
                              </div>
                              <div>
                                <label className="block font-bold text-[#E6DCCB] mb-1">
                                  {isAr ? 'عدد النسخ' : 'Copies'}
                                </label>
                                <input
                                  type="number"
                                  min={1}
                                  max={5}
                                  value={modalCopies}
                                  onChange={(e) =>
                                    setModalCopies(Math.max(1, Math.min(5, Number(e.target.value) || 1)))
                                  }
                                  className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 font-mono-tabular text-[#F5EFE6]"
                                />
                              </div>
                              <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#191612] border border-[#2D261E] cursor-pointer self-end">
                                <span className="font-bold text-[#E6DCCB]">
                                  {isAr ? 'قص الورق تلقائياً' : 'Auto Cut'}
                                </span>
                                <input
                                  type="checkbox"
                                  checked={modalAutoCut}
                                  onChange={(e) => setModalAutoCut(e.target.checked)}
                                  className="accent-[#D4AF6A] w-4 h-4"
                                />
                              </label>
                            </div>

                            {/* Ticket Mode: Customer Receipt vs Plain Kitchen/Department Ticket */}
                            <div className="p-3 rounded-xl bg-[#191612] border border-[#2D261E] space-y-2">
                              <div className="font-bold text-[#E6DCCB]">
                                {isAr ? 'نوع الفاتورة المطبوعة على هذه الطابعة' : 'Printed Ticket Format'}
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setModalTicketMode('customer');
                                    setModalShowItemPrices(true);
                                  }}
                                  className={`p-2.5 rounded-xl border text-start transition-colors ${
                                    modalTicketMode === 'customer'
                                      ? 'bg-[#D4AF6A]/15 border-[#D4AF6A] text-[#F5EFE6]'
                                      : 'bg-[#12100E] border-[#2D261E] text-[#A89D8D]'
                                  }`}
                                >
                                  <div className="font-bold text-xs">
                                    {isAr ? 'فاتورة عميل كاملة' : 'Customer Invoice'}
                                  </div>
                                  <div className="text-[10px] opacity-80 mt-0.5">
                                    {isAr
                                      ? 'بالأسعار والإجمالي وطريقة الدفع والرقم الضريبي TRN'
                                      : 'Includes item prices, totals, payment & TRN'}
                                  </div>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setModalTicketMode('kitchen');
                                    setModalShowItemPrices(false);
                                  }}
                                  className={`p-2.5 rounded-xl border text-start transition-colors ${
                                    modalTicketMode === 'kitchen'
                                      ? 'bg-sky-950/60 border-sky-400 text-[#F5EFE6]'
                                      : 'bg-[#12100E] border-[#2D261E] text-[#A89D8D]'
                                  }`}
                                >
                                  <div className="font-bold text-xs">
                                    {isAr ? 'فاتورة الأقسام / المطبخ (سادة)' : 'Plain Department / Kitchen Ticket'}
                                  </div>
                                  <div className="text-[10px] opacity-80 mt-0.5">
                                    {isAr
                                      ? 'اسم الصنف واسم القسم تلقائياً بدون أي أسعار أو رقم ضريبي'
                                      : 'Dish & category headers only — no prices or TRN'}
                                  </div>
                                </button>
                              </div>
                            </div>

                            {categories.length > 0 && (
                              <div className="space-y-1.5">
                                <div className="font-bold text-[#E6DCCB]">
                                  {isAr
                                    ? 'توجيه أقسام محددة (اتركه فارغاً لطباعة كل الأصناف)'
                                    : 'Department Categories (leave empty for all dishes)'}
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  {categories.map((cat) => {
                                    const checked = modalCategoryIds.includes(cat.id);
                                    return (
                                      <button
                                        key={cat.id}
                                        type="button"
                                        onClick={() =>
                                          setModalCategoryIds((prev) =>
                                            prev.includes(cat.id)
                                              ? prev.filter((id) => id !== cat.id)
                                              : [...prev, cat.id]
                                          )
                                        }
                                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                                          checked
                                            ? 'bg-[#D4AF6A]/15 border-[#D4AF6A] text-[#D4AF6A]'
                                            : 'bg-[#191612] border-[#2D261E] text-[#A89D8D]'
                                        }`}
                                      >
                                        {isAr ? cat.name : cat.nameEn}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                            {/* Paper Custom Header / Footer / Visibility inside Add/Edit Modal */}
                            <div className="p-3.5 rounded-xl bg-[#191612] border border-[#2D261E] space-y-3">
                              <div className="font-bold text-[#D4AF6A] flex items-center gap-1.5">
                                <FileText className="w-3.5 h-3.5" />
                                <span>
                                  {isAr
                                    ? 'خصائص ورقة الطابعة الحقيقية (أعلى وأسفل الفاتورة)'
                                    : 'Receipt Paper Text & Field Options'}
                                </span>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <div>
                                  <label className="block text-[11px] font-bold text-[#E6DCCB] mb-1">
                                    {isAr ? 'نص أعلى الفاتورة' : 'Top Header Note'}
                                  </label>
                                  <input
                                    type="text"
                                    maxLength={140}
                                    value={modalHeaderNote}
                                    onChange={(e) => setModalHeaderNote(e.target.value)}
                                    placeholder={isAr ? 'مثال: الرقم الضريبي أو الفرع' : 'Header note'}
                                    className="w-full bg-[#12100E] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] font-bold text-[#E6DCCB] mb-1">
                                    {isAr
                                      ? 'نص أسفل الفاتورة (بدلاً من «شكراً لزيارتكم»)'
                                      : 'Bottom Footer Note'}
                                  </label>
                                  <input
                                    type="text"
                                    maxLength={140}
                                    value={modalFooterNote}
                                    onChange={(e) => setModalFooterNote(e.target.value)}
                                    placeholder={isAr ? 'مثال: نتمنى لكم وجبة شهية' : 'Custom footer note'}
                                    className="w-full bg-[#12100E] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                                  />
                                </div>
                              </div>
                              <div className="flex flex-wrap gap-3 pt-1 text-[11px] text-[#E6DCCB]">
                                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={modalShowRestPhone}
                                    onChange={(e) => setModalShowRestPhone(e.target.checked)}
                                    className="accent-[#D4AF6A]"
                                  />
                                  <span>{isAr ? `هاتف ${biz.entitySingularAr}` : `${biz.entitySingularEn} Phone`}</span>
                                </label>
                                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={modalShowCustPhone}
                                    onChange={(e) => setModalShowCustPhone(e.target.checked)}
                                    className="accent-[#D4AF6A]"
                                  />
                                  <span>{isAr ? 'هاتف العميل' : 'Customer Phone'}</span>
                                </label>
                                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={modalShowItemPrices}
                                    onChange={(e) => setModalShowItemPrices(e.target.checked)}
                                    className="accent-[#D4AF6A]"
                                  />
                                  <span>{isAr ? 'الأسعار والإجمالي' : 'Item Prices'}</span>
                                </label>
                                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={modalShowOrderBarcode}
                                    onChange={(e) => setModalShowOrderBarcode(e.target.checked)}
                                    className="accent-[#D4AF6A]"
                                  />
                                  <span>{isAr ? 'الباركود' : 'Barcode'}</span>
                                </label>
                                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={modalShowRestLogo}
                                    onChange={(e) => setModalShowRestLogo(e.target.checked)}
                                    className="accent-[#D4AF6A]"
                                  />
                                  <span>{isAr ? `إظهار لوغو ${biz.entitySingularAr}` : 'Show Logo'}</span>
                                </label>
                                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={modalShowFooterNote}
                                    onChange={(e) => setModalShowFooterNote(e.target.checked)}
                                    className="accent-[#D4AF6A]"
                                  />
                                  <span>{isAr ? 'النص السفلي' : 'Footer Text'}</span>
                                </label>
                              </div>
                            </div>

                            {/* Bottom Switches: Default + Enabled */}
                            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#2D261E]">
                              <div className="flex flex-wrap items-center gap-5">
                                <label className="flex items-center gap-2 cursor-pointer font-bold text-[#E6DCCB]">
                                  <input
                                    type="checkbox"
                                    checked={modalIsDefault}
                                    onChange={(e) => setModalIsDefault(e.target.checked)}
                                    className="accent-[#D4AF6A] w-4 h-4"
                                  />
                                  <span>{isAr ? 'الافتراضية' : 'Default'}</span>
                                </label>
                                <label className="flex items-center gap-2 cursor-pointer font-bold text-emerald-300">
                                  <input
                                    type="checkbox"
                                    checked={modalEnabled}
                                    onChange={(e) => setModalEnabled(e.target.checked)}
                                    className="accent-emerald-500 w-4 h-4"
                                  />
                                  <span>{isAr ? 'الطابعة مفعّلة' : 'Printer Enabled'}</span>
                                </label>
                              </div>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={printerBusy}
                                  onClick={() => void handlePrintTestForPrinter(buildModalPrinterObject())}
                                  className="px-3.5 py-2 rounded-xl bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-[#F5EFE6] font-bold inline-flex items-center gap-1.5"
                                >
                                  <Printer className="w-3.5 h-3.5 text-[#D4AF6A]" />
                                  <span>{isAr ? 'طباعة تجريبية' : 'Test Print'}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={printerBusy || isExpired}
                                  onClick={() => void handleSavePrinterModal()}
                                  className="px-6 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] font-extrabold hover:bg-[#E2C285] disabled:opacity-50"
                                >
                                  {printerBusy ? '...' : isAr ? 'حفظ' : 'Save'}
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Printer Tutorial Video Modal (Works from locked, unlocked, empty-state, and Add Printer modal) */}
              {printerVideoModalOpen && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
                  <div className="w-full max-w-4xl bg-[#0F0D0B] border border-[#D4AF6A]/45 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
                    <div className="px-5 py-4 border-b border-[#2D261E] flex items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-[#D4AF6A]/15 border border-[#D4AF6A]/35 flex items-center justify-center text-[#D4AF6A]">
                          <PlayCircle className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="text-sm sm:text-base font-extrabold text-[#F5EFE6]">
                            {isAr
                              ? 'فيديو تعليمي: كيفية ربط الطابعة الحرارية الحقيقية خطوة بخطوة'
                              : 'Educational Video: How to Connect a Real Thermal POS Printer'}
                          </h3>
                          <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px] text-[#A89D8D]">
                            <span className="px-2 py-0.5 rounded-md bg-emerald-950/75 border border-emerald-500/40 text-emerald-300 font-bold">
                              {isAr ? 'صوت عربي واضح' : 'Clear Arabic Audio'}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-[#191612] border border-[#2D261E] text-[#D4AF6A] font-bold">
                              {isAr ? 'مترجم بالإنجليزية بالكامل (EN Subtitles)' : 'Full English Subtitles'}
                            </span>
                            <span>01:45</span>
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPrinterVideoModalOpen(false)}
                        className="p-2 rounded-xl text-[#A89D8D] hover:text-[#F5EFE6] hover:bg-[#191612]"
                        aria-label={isAr ? 'إغلاق الفيديو' : 'Close video'}
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
                      <div className="rounded-xl overflow-hidden border border-[#2D261E] bg-black">
                        <video
                          controls
                          autoPlay
                          playsInline
                          preload="metadata"
                          className="w-full aspect-video bg-black"
                          src="/api/printer-tutorial-video"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-[11px]">
                        <div className="p-3 rounded-xl bg-[#161310] border border-[#2D261E] space-y-1">
                          <div className="font-bold text-[#D4AF6A]">
                            {isAr ? '1. شبكة Wi-Fi و LAN IP' : '1. Wi-Fi & LAN IP'}
                          </div>
                          <div className="text-[#A89D8D]">
                            {isAr
                              ? 'عنوان IP الثابت مع المنفذ 9100 أو 9200 وفحص TCP.'
                              : 'Static printer IP + Port 9100/9200 + Test TCP.'}
                          </div>
                        </div>
                        <div className="p-3 rounded-xl bg-[#161310] border border-[#2D261E] space-y-1">
                          <div className="font-bold text-[#D4AF6A]">
                            {isAr ? '2. أداة الطباعة Menu Plus' : '2. Print Bridge (.bat/.sh)'}
                          </div>
                          <div className="text-[#A89D8D]">
                            {isAr
                              ? 'ملف ويندوز أو ماك للطباعة التلقائية الفورية الصامتة.'
                              : 'Silent background auto-printing on Windows or Mac.'}
                          </div>
                        </div>
                        <div className="p-3 rounded-xl bg-[#161310] border border-[#2D261E] space-y-1">
                          <div className="font-bold text-[#D4AF6A]">
                            {isAr ? '3. كيبل USB وبلوتوث' : '3. USB Cable & Bluetooth'}
                          </div>
                          <div className="text-[#A89D8D]">
                            {isAr
                              ? 'ربط مباشر عبر WebUSB أو منفذ COM/Serial.'
                              : 'Direct WebUSB pairing or Bluetooth Serial COM.'}
                          </div>
                        </div>
                        <div className="p-3 rounded-xl bg-[#161310] border border-[#2D261E] space-y-1">
                          <div className="font-bold text-[#D4AF6A]">
                            {isAr ? '4. محطة الأندرويد بالباركود' : '4. Android QR Print Station'}
                          </div>
                          <div className="text-[#A89D8D]">
                            {isAr
                              ? 'مسح الباركود على جوال أو تابلت واختبار فاتورة تجريبية.'
                              : 'Scan QR on Android phone/tablet & print test receipt.'}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <a
                          href="/api/printer-tutorial-video?download=1"
                          download="menu-plus-printer-tutorial.mp4"
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-xs font-bold text-[#F5EFE6]"
                        >
                          <FileDown className="w-4 h-4 text-[#D4AF6A]" />
                          <span>{isAr ? 'تحميل الفيديو (MP4)' : 'Download Video (MP4)'}</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => setPrinterVideoModalOpen(false)}
                          className="px-5 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285]"
                        >
                          {isAr ? 'إغلاق والعودة للطابعات' : 'Close & Back to Printers'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 7: TEAM (MULTI-ADMIN SUPERVISORS + WAITERS) & ACTIVITY LOG */}
          {tab === 'team' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-[#A89D8D]">
                    {isAr
                      ? `${biz.homeBreadcrumbAr} / ${biz.isFoodBusiness ? 'المشرفون والويتر' : 'المشرفون والفريق'}`
                      : `${biz.homeBreadcrumbEn} / ${biz.isFoodBusiness ? 'Admins & Waiters' : 'Team'}`}
                  </div>
                  <h2 className="text-2xl font-extrabold text-[#F5EFE6] mt-0.5">
                    {isAr
                      ? biz.isFoodBusiness
                        ? 'إدارة المشرفين والويتر'
                        : 'إدارة المشرفين وفريق العمل'
                      : biz.isFoodBusiness
                      ? 'Supervisors & Waiters Management'
                      : 'Team & Supervisors Management'}
                  </h2>
                  <p className="text-xs text-[#A89D8D] mt-0.5 font-mono-tabular">
                    {isAr
                      ? `الفريق الإداري: ${supervisors.length + 1} · ${biz.isFoodBusiness ? 'الويتر' : 'أعضاء الفريق'}: ${waiters.length}`
                      : `Admins: ${supervisors.length + 1} · Staff: ${waiters.length}`}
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
                  {isOwner ? (isAr ? 'المالك الأصلي' : 'Owner') : isAr ? 'مشرف مطعم' : 'Supervisor'}
                </span>
              </div>

              {/* Up to 3 Supervisors alongside the Owner (Owner Only Add, Edit Permissions & Delete) */}
              <div className="p-5 rounded-2xl bg-[#12100E] border border-[#2D261E] space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-extrabold text-[#F5EFE6]">
                      {isAr ? `المشرفون على ${biz.menuNounAr} والطلبات (حتى 3 مشرفين مع المالك)` : `${biz.menuNounEn} Supervisors (Up to 3 + Owner)`}
                    </h3>
                    <p className="text-xs text-[#A89D8D] mt-0.5">
                      {isOwner
                        ? isAr
                          ? 'أضف حتى 3 مشرفين باسمهم ورقمهم وإيميلهم وكلمة مرورهم، وتحكم بصلاحيات كل مشرف بشكل كامل أو مخصص. يدخل المشرف بعدها من صفحة تسجيل الدخول (دخول المشرفين).'
                          : 'Add up to 3 supervisors with name, phone, email, password, and granular or full permissions. They sign in via Supervisor Login.'
                        : isAr
                        ? `إضافة أو تعديل صلاحيات أو إزالة المشرفين صلاحية حصرية للمالك الأصلي لـ${biz.entitySingularAr} فقط.`
                        : `Managing supervisors is restricted to the ${biz.entitySingularEn.toLowerCase()} owner.`}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setSupervisorVideoModalOpen(true)}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#191612] border border-[#D4AF6A]/45 hover:border-[#D4AF6A] text-xs font-bold text-[#F5EFE6] transition-colors"
                    >
                      <PlayCircle className="w-4 h-4 text-[#D4AF6A]" />
                      <span>{isAr ? 'أنقر للمشاهدة — شرح المشرفين' : 'Click to Watch — Supervisors Guide'}</span>
                      <span className="px-1.5 py-0.5 rounded-md bg-[#D4AF6A]/15 text-[#D4AF6A] text-[10px] font-extrabold">
                        {isAr ? '30 ث · عربي + EN' : '30s · AR + EN'}
                      </span>
                    </button>
                    <span className="px-3 py-1.5 rounded-xl bg-[#191612] border border-[#D4AF6A]/40 text-xs font-extrabold text-[#D4AF6A] font-mono-tabular">
                      {isAr
                        ? `المشرفون: ${supervisors.length} / ${MAX_SUPERVISORS_PER_RESTAURANT} (مع المالك)`
                        : `Supervisors: ${supervisors.length} / ${MAX_SUPERVISORS_PER_RESTAURANT} (+ Owner)`}
                    </span>
                  </div>
                </div>

                {isOwner &&
                  (supervisors.length >= MAX_SUPERVISORS_PER_RESTAURANT ? (
                    <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-500/35 text-xs text-amber-200 font-semibold">
                      {isAr
                        ? `تم الوصول للحد الأقصى (${MAX_SUPERVISORS_PER_RESTAURANT} مشرفين مع المالك). يمكنك تعديل صلاحيات المشرفين الحاليين أو إزالة مشرف لإضافة آخر.`
                        : `Maximum of ${MAX_SUPERVISORS_PER_RESTAURANT} supervisors reached. Edit existing supervisors or remove one to add another.`}
                    </div>
                  ) : (
                    <form
                      onSubmit={handleInviteSupervisor}
                      className="p-4 rounded-2xl bg-[#191612] border border-[#2D261E] space-y-4"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-[#A89D8D] block">
                            {isAr ? 'اسم المشرف' : 'Supervisor Name'}
                          </label>
                          <input
                            type="text"
                            required
                            value={supName}
                            onChange={(e) => setSupName(e.target.value)}
                            placeholder={isAr ? 'مثال: خالد العتيبي' : 'Supervisor name'}
                            className="w-full bg-[#12100E] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-[#A89D8D] block">
                            {isAr ? 'رقم هاتف المشرف' : 'Supervisor Phone'}
                          </label>
                          <div className="flex gap-1.5 items-stretch" dir="ltr">
                            <CountryCodePicker
                              value={supDial}
                              onChange={setSupDial}
                              lang={lang}
                              ariaLabel={isAr ? 'كود الدولة' : 'Country Dial Code'}
                              buttonClassName="bg-[#12100E] rounded-xl px-2.5 py-2"
                            />
                            <input
                              type="tel"
                              required
                              value={supPhoneLocal}
                              onChange={(e) => setSupPhoneLocal(e.target.value)}
                              placeholder="501234567"
                              className="flex-1 min-w-0 bg-[#12100E] border border-[#2D261E] rounded-xl px-3 py-2 text-xs font-mono-tabular text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                            />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-[#A89D8D] block">
                            {isAr ? 'البريد الإلكتروني للمشرف' : 'Supervisor Email'}
                          </label>
                          <input
                            type="email"
                            required
                            dir="ltr"
                            value={supEmail}
                            onChange={(e) => setSupEmail(e.target.value)}
                            placeholder="supervisor@restaurant.com"
                            className="w-full bg-[#12100E] border border-[#2D261E] rounded-xl px-3 py-2 text-xs font-mono-tabular text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-[#A89D8D] block">
                            {isAr ? 'كلمة مرور دخول المشرف (6+ أحرف)' : 'Supervisor Password (6+ chars)'}
                          </label>
                          <div className="relative">
                            <input
                              type={showSupPassword ? 'text' : 'password'}
                              required
                              minLength={6}
                              dir="ltr"
                              value={supPassword}
                              onChange={(e) => setSupPassword(e.target.value)}
                              placeholder="••••••••"
                              className="w-full bg-[#12100E] border border-[#2D261E] rounded-xl pl-3 pr-9 py-2 text-xs font-mono-tabular text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                            />
                            <button
                              type="button"
                              onClick={() => setShowSupPassword((p) => !p)}
                              aria-label={showSupPassword ? 'Hide password' : 'Show password'}
                              className="absolute inset-y-0 right-2.5 flex items-center text-[#A89D8D] hover:text-[#D4AF6A]"
                            >
                              {showSupPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Granular & Full Permissions Selector */}
                      <div className="p-3.5 rounded-xl bg-[#12100E] border border-[#2D261E] space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-[#F5EFE6]">
                            {isAr ? 'تحديد صلاحيات المشرف:' : 'Supervisor Permissions:'}
                          </span>
                          {(() => {
                            const allSelected = SUPERVISOR_PERMISSION_ITEMS.every((item) => supPerms[item.key]);
                            return (
                              <button
                                type="button"
                                onClick={() =>
                                  setSupPerms(
                                    allSelected
                                      ? {
                                          manageMenu: false,
                                          manageOrders: false,
                                          cancelOrders: false,
                                          manageTables: false,
                                          managePrinters: false,
                                          manageSettings: false,
                                          manageWaiters: false,
                                          viewStats: false,
                                        }
                                      : { ...FULL_SUPERVISOR_PERMISSIONS }
                                  )
                                }
                                className={`px-3 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                                  allSelected
                                    ? 'bg-[#D4AF6A] text-[#090807] border-[#D4AF6A]'
                                    : 'bg-[#191612] text-[#D4AF6A] border-[#D4AF6A]/45 hover:border-[#D4AF6A]'
                                }`}
                              >
                                {allSelected
                                  ? isAr
                                    ? '✓ صلاحيات كاملة مفعلة (إلغاء الكل)'
                                    : '✓ Full Permissions Selected'
                                  : isAr
                                  ? 'تحديد كل الصلاحيات (صلاحيات كاملة)'
                                  : 'Select All Permissions (Full Control)'}
                              </button>
                            );
                          })()}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                          {SUPERVISOR_PERMISSION_ITEMS.map((perm) => {
                            const checked = Boolean(supPerms[perm.key]);
                            return (
                              <label
                                key={perm.key}
                                className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                                  checked
                                    ? 'bg-[#D4AF6A]/15 border-[#D4AF6A]/50 text-[#F5EFE6] font-bold'
                                    : 'bg-[#191612] border-[#2D261E] text-[#A89D8D] hover:border-[#3A3127]'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) =>
                                    setSupPerms((prev) => ({
                                      ...prev,
                                      [perm.key]: e.target.checked,
                                    }))
                                  }
                                  className="accent-[#D4AF6A] w-3.5 h-3.5 rounded"
                                />
                                <span className="leading-snug">{isAr ? perm.labelAr : perm.labelEn}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={supBusy}
                          className="py-2.5 px-5 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285] disabled:opacity-50"
                        >
                          {supBusy
                            ? '...'
                            : isAr
                            ? '+ إضافة المشرف وتفعيل دخوله'
                            : '+ Add Supervisor & Activate Login'}
                        </button>
                      </div>
                    </form>
                  ))}

                {supervisors.length === 0 ? (
                  <p className="text-xs text-[#7A7064]">
                    {isAr ? 'لا يوجد مشرفون مضافون بعد.' : 'No supervisors added yet.'}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {supervisors.map((sup) => {
                      const inviteUrl = `${window.location.origin}/?invite=${encodeURIComponent(
                        sup.inviteCode
                      )}&email=${encodeURIComponent(sup.email)}`;
                      const effPerms = sup.permissions || DEFAULT_SUPERVISOR_PERMISSIONS;
                      const isAllPerms = SUPERVISOR_PERMISSION_ITEMS.every((p) => effPerms[p.key]);
                      const grantedItems = SUPERVISOR_PERMISSION_ITEMS.filter((p) => effPerms[p.key]);
                      const isEditing = editingSupId === sup.id;

                      return (
                        <div
                          key={sup.id}
                          className="p-4 rounded-xl bg-[#191612] border border-[#2D261E] space-y-3 text-xs"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="space-y-1.5">
                              <div className="font-bold text-[#F5EFE6] flex flex-wrap items-center gap-2">
                                <span className="text-sm">{sup.name}</span>
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                    sup.status === 'active'
                                      ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-500/35'
                                      : 'bg-amber-950/70 text-amber-300 border border-amber-500/35'
                                  }`}
                                >
                                  {sup.status === 'active'
                                    ? isAr
                                      ? 'نشط — يمكنه الدخول'
                                      : 'Active'
                                    : isAr
                                    ? 'بانتظار التفعيل'
                                    : 'Pending'}
                                </span>
                                {isAllPerms && (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#D4AF6A]/20 text-[#D4AF6A] border border-[#D4AF6A]/40">
                                    {isAr ? 'صلاحيات كاملة' : 'Full Control'}
                                  </span>
                                )}
                              </div>

                              <div className="text-[11px] font-mono-tabular text-[#A89D8D] flex flex-wrap items-center gap-2" dir="ltr">
                                <span>{sup.email}</span>
                                {sup.phone && (
                                  <>
                                    <span>·</span>
                                    <span className="text-[#E6DCCB]">{sup.phone}</span>
                                  </>
                                )}
                                <span>·</span>
                                <span>{sup.inviteCode}</span>
                              </div>

                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {grantedItems.length === 0 ? (
                                  <span className="px-2 py-0.5 rounded-md bg-red-950/40 border border-red-500/30 text-[10px] text-red-300">
                                    {isAr ? 'بدون صلاحيات نشطة' : 'No active permissions'}
                                  </span>
                                ) : (
                                  grantedItems.map((g) => (
                                    <span
                                      key={g.key}
                                      className="px-2 py-0.5 rounded-md bg-[#12100E] border border-[#2D261E] text-[10px] text-[#E6DCCB]"
                                    >
                                      {isAr ? g.labelAr : g.labelEn}
                                    </span>
                                  ))
                                )}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={async () => {
                                  await navigator.clipboard.writeText(inviteUrl).catch(() => undefined);
                                  setCopiedInviteId(sup.id);
                                  setTimeout(() => setCopiedInviteId(null), 2000);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#12100E] border border-[#2D261E] hover:border-[#D4AF6A] text-[#E6DCCB] font-bold"
                              >
                                {copiedInviteId === sup.id ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5 text-[#D4AF6A]" />
                                )}
                                <span>
                                  {copiedInviteId === sup.id
                                    ? isAr
                                      ? 'تم النسخ'
                                      : 'Copied'
                                    : isAr
                                    ? 'نسخ الرابط'
                                    : 'Copy Link'}
                                </span>
                              </button>

                              {isOwner && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    isEditing ? setEditingSupId(null) : handleStartEditSupervisor(sup)
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#12100E] border border-[#D4AF6A]/45 text-[#D4AF6A] hover:bg-[#D4AF6A]/15 font-bold"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>{isEditing ? (isAr ? 'إغلاق' : 'Close') : isAr ? 'تعديل الصلاحيات' : 'Edit'}</span>
                                </button>
                              )}

                              {isOwner && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveSupervisor(sup.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-950/60 border border-red-500/35 text-red-300 hover:bg-red-900/60 font-bold"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>{isAr ? 'إزالة' : 'Remove'}</span>
                                </button>
                              )}
                            </div>
                          </div>

                          {isOwner && isEditing && (
                            <form
                              onSubmit={handleSaveSupervisorEdit}
                              className="p-3.5 rounded-xl bg-[#12100E] border border-[#D4AF6A]/35 space-y-3"
                            >
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                <input
                                  type="text"
                                  required
                                  value={editSupName}
                                  onChange={(e) => setEditSupName(e.target.value)}
                                  placeholder={isAr ? 'اسم المشرف' : 'Supervisor name'}
                                  className="bg-[#191612] border border-[#2D261E] rounded-lg px-3 py-2 text-xs text-[#F5EFE6]"
                                />
                                <input
                                  type="tel"
                                  required
                                  dir="ltr"
                                  value={editSupPhone}
                                  onChange={(e) => setEditSupPhone(e.target.value)}
                                  placeholder="+971501234567"
                                  className="bg-[#191612] border border-[#2D261E] rounded-lg px-3 py-2 text-xs font-mono-tabular text-[#F5EFE6]"
                                />
                                <div className="relative">
                                  <input
                                    type={showEditSupPassword ? 'text' : 'password'}
                                    dir="ltr"
                                    value={editSupPassword}
                                    onChange={(e) => setEditSupPassword(e.target.value)}
                                    placeholder={isAr ? 'كلمة مرور جديدة (اختياري)' : 'New password (optional)'}
                                    className="w-full bg-[#191612] border border-[#2D261E] rounded-lg pl-3 pr-9 py-2 text-xs font-mono-tabular text-[#F5EFE6] placeholder-[#7A7064]"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setShowEditSupPassword((p) => !p)}
                                    className="absolute inset-y-0 right-2.5 flex items-center text-[#A89D8D] hover:text-[#D4AF6A]"
                                  >
                                    {showEditSupPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                  </button>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] font-bold text-[#A89D8D]">
                                  {isAr ? 'صلاحيات المشرف:' : 'Permissions:'}
                                </span>
                                {(() => {
                                  const allEditSelected = SUPERVISOR_PERMISSION_ITEMS.every(
                                    (item) => editSupPerms[item.key]
                                  );
                                  return (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setEditSupPerms(
                                          allEditSelected
                                            ? {
                                                manageMenu: false,
                                                manageOrders: false,
                                                cancelOrders: false,
                                                manageTables: false,
                                                managePrinters: false,
                                                manageSettings: false,
                                                manageWaiters: false,
                                                viewStats: false,
                                              }
                                            : { ...FULL_SUPERVISOR_PERMISSIONS }
                                        )
                                      }
                                      className="px-2.5 py-1 rounded-lg bg-[#191612] border border-[#D4AF6A]/45 text-[11px] font-bold text-[#D4AF6A]"
                                    >
                                      {allEditSelected
                                        ? isAr
                                          ? 'إلغاء تحديد الكل'
                                          : 'Clear All'
                                        : isAr
                                        ? 'تحديد كل الصلاحيات'
                                        : 'Select All Permissions'}
                                    </button>
                                  );
                                })()}
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                                {SUPERVISOR_PERMISSION_ITEMS.map((perm) => (
                                  <label
                                    key={perm.key}
                                    className={`flex items-center gap-2 p-2 rounded-lg border text-[11px] cursor-pointer ${
                                      editSupPerms[perm.key]
                                        ? 'bg-[#D4AF6A]/15 border-[#D4AF6A]/50 text-[#F5EFE6] font-bold'
                                        : 'bg-[#191612] border-[#2D261E] text-[#A89D8D]'
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={Boolean(editSupPerms[perm.key])}
                                      onChange={(e) =>
                                        setEditSupPerms((prev) => ({
                                          ...prev,
                                          [perm.key]: e.target.checked,
                                        }))
                                      }
                                      className="accent-[#D4AF6A] w-3.5 h-3.5 rounded"
                                    />
                                    <span>{isAr ? perm.labelAr : perm.labelEn}</span>
                                  </label>
                                ))}
                              </div>

                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingSupId(null)}
                                  className="px-3 py-1.5 rounded-lg bg-[#191612] border border-[#2D261E] text-[#A89D8D] font-bold"
                                >
                                  {isAr ? 'إلغاء' : 'Cancel'}
                                </button>
                                <button
                                  type="submit"
                                  disabled={editSupBusy}
                                  className="px-4 py-1.5 rounded-lg bg-[#D4AF6A] text-[#090807] font-extrabold hover:bg-[#E2C285] disabled:opacity-50"
                                >
                                  {editSupBusy ? '...' : isAr ? 'حفظ التعديلات' : 'Save Changes'}
                                </button>
                              </div>
                            </form>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Restaurant Waiters (ويتر المطعم) */}
              {(isOwner || memberPerms.manageWaiters) && (
              <div className="p-5 rounded-2xl bg-[#12100E] border border-[#2D261E] space-y-4">
                <div>
                  <h3 className="text-sm font-extrabold text-[#F5EFE6]">
                    {isAr ? (biz.isFoodBusiness ? `طاقم ويتر ${biz.entitySingularAr} (Waiters)` : `فريق عمل ${biz.entitySingularAr}`) : (biz.isFoodBusiness ? `${biz.entitySingularEn} Waiters` : `${biz.entitySingularEn} Staff`)}
                  </h3>
                  <p className="text-xs text-[#A89D8D] mt-0.5">
                    {isAr
                      ? (biz.isFoodBusiness ? 'أضف الويتر بالاسم ورقم الهاتف ويُنشأ لكل ويتر كود تعريفي خاص تلقائياً من المنصة.' : 'أضف أعضاء الفريق بالاسم ورقم الهاتف ويُنشأ لكل عضو كود تعريفي خاص تلقائياً من المنصة.')
                      : 'Add staff members by name & phone to automatically issue a unique platform code.'}
                  </p>
                </div>

                <form onSubmit={handleAddWaiter} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    value={waiterName}
                    onChange={(e) => setWaiterName(e.target.value)}
                    placeholder={isAr ? (biz.isFoodBusiness ? 'اسم الويتر' : 'اسم الموظف') : (biz.isFoodBusiness ? 'Waiter name' : 'Staff name')}
                    className="bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064]"
                  />
                  <input
                    type="tel"
                    required
                    dir="ltr"
                    value={waiterPhone}
                    onChange={(e) => setWaiterPhone(e.target.value)}
                    placeholder="+971500000000"
                    className="bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-xs font-mono-tabular text-[#F5EFE6] placeholder-[#7A7064]"
                  />
                  <button
                    type="submit"
                    disabled={waiterBusy}
                    className="py-2 px-4 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285] disabled:opacity-50"
                  >
                    {waiterBusy ? '...' : isAr ? '+ إضافة ويتر وتوليد كود' : '+ Add Waiter'}
                  </button>
                </form>

                {waiters.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {waiters.map((w) => (
                      <div
                        key={w.id}
                        className="p-3.5 rounded-xl bg-[#191612] border border-[#2D261E] flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="font-bold text-[#F5EFE6] truncate">{w.name}</div>
                          <div className="text-[11px] font-mono-tabular text-[#A89D8D]" dir="ltr">
                            {w.phone}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="px-2 py-1 rounded-lg bg-[#D4AF6A]/15 border border-[#D4AF6A]/40 font-mono-tabular font-black text-[#D4AF6A]">
                            {w.waiterCode}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteWaiter(w.id)}
                            aria-label="Delete waiter"
                            className="p-1.5 rounded-lg text-[#A89D8D] hover:text-red-400 hover:bg-red-950/50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              )}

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

              {supervisorVideoModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
                  <div className="w-full max-w-3xl bg-[#12100E] border border-[#D4AF6A]/40 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
                    <div className="p-4 sm:p-5 border-b border-[#2D261E] flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#D4AF6A]/15 border border-[#D4AF6A]/35 text-[#D4AF6A] flex items-center justify-center shrink-0">
                          <PlayCircle className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="text-sm sm:text-base font-extrabold text-[#F5EFE6]">
                            {isAr
                              ? 'فيديو تعليمي: إضافة المشرفين والصلاحيات وكيفية الدخول'
                              : 'Tutorial Video: Adding Supervisors, Permissions & Login'}
                          </h3>
                          <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px] text-[#A89D8D]">
                            <span className="px-2 py-0.5 rounded-md bg-emerald-950/75 border border-emerald-500/40 text-emerald-300 font-bold">
                              {isAr ? 'صوت عربي واضح' : 'Clear Arabic Audio'}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-[#191612] border border-[#2D261E] text-[#D4AF6A] font-bold">
                              {isAr ? 'مترجم بالإنجليزية (EN Subtitles)' : 'English Subtitles'}
                            </span>
                            <span>0:37</span>
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSupervisorVideoModalOpen(false)}
                        className="p-2 rounded-xl text-[#A89D8D] hover:text-[#F5EFE6] hover:bg-[#191612]"
                        aria-label={isAr ? 'إغلاق الفيديو' : 'Close video'}
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
                      <div className="rounded-xl overflow-hidden border border-[#2D261E] bg-black">
                        <video
                          controls
                          autoPlay
                          playsInline
                          preload="metadata"
                          className="w-full aspect-video bg-black"
                          src="/api/supervisor-tutorial-video"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
                        <div className="p-3 rounded-xl bg-[#161310] border border-[#2D261E] space-y-1">
                          <div className="font-bold text-[#D4AF6A]">
                            {isAr ? '1. بيانات المشرف' : '1. Supervisor Info'}
                          </div>
                          <div className="text-[#A89D8D]">
                            {isAr
                              ? 'الاسم، رقم الهاتف بكود الدولة، البريد الإلكتروني، وكلمة المرور.'
                              : 'Name, Phone with Country Code, Email & Password.'}
                          </div>
                        </div>
                        <div className="p-3 rounded-xl bg-[#161310] border border-[#2D261E] space-y-1">
                          <div className="font-bold text-[#D4AF6A]">
                            {isAr ? '2. التحكم بالصلاحيات' : '2. Full/Custom Permissions'}
                          </div>
                          <div className="text-[#A89D8D]">
                            {isAr
                              ? `تحديد كل الصلاحيات أو تخصيص ${biz.menuNounAr} والطلبات${biz.showBookingsTab ? ' والطاولات' : ''} والطابعات.`
                              : 'Full control or toggle individual permissions anytime.'}
                          </div>
                        </div>
                        <div className="p-3 rounded-xl bg-[#161310] border border-[#2D261E] space-y-1">
                          <div className="font-bold text-[#D4AF6A]">
                            {isAr ? '3. دخول المشرفين' : '3. Supervisor Sign In'}
                          </div>
                          <div className="text-[#A89D8D]">
                            {isAr
                              ? 'من تبويب «دخول المشرفين» بالبريد وكلمة المرور والرقم المسجل.'
                              : 'Open "Supervisor" login tab using Email, Password & Phone.'}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <a
                          href="/api/supervisor-tutorial-video?download=1"
                          download="menu-plus-supervisor-tutorial.mp4"
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#191612] border border-[#2D261E] hover:border-[#D4AF6A] text-xs font-bold text-[#F5EFE6]"
                        >
                          <FileDown className="w-4 h-4 text-[#D4AF6A]" />
                          <span>{isAr ? 'تحميل الفيديو (MP4)' : 'Download Video (MP4)'}</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => setSupervisorVideoModalOpen(false)}
                          className="px-5 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285]"
                        >
                          {isAr ? 'إغلاق والعودة للمشرفين' : 'Close & Back to Supervisors'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* POS INTEGRATION HUB TAB */}
          {tab === 'pos' && (
            <PosIntegrationTab
              token={token}
              restaurant={restaurant}
              lang={lang}
              isOwner={Boolean(isOwner)}
              isExpired={isExpired}
              onOpenBilling={() => switchTab('billing')}
              onOpenKitchenDepartments={() => openSettingsCard('printers')}
              onRefresh={() => onRefresh(restaurant.id)}
            />
          )}

          {/* TAB 8: STORE & INTEGRATIONS */}
          {tab === 'store' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-[#A89D8D]">
                    {isAr
                      ? `${biz.homeBreadcrumbAr} / المتجر والتطبيقات`
                      : `${biz.homeBreadcrumbEn} / Store & Apps`}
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
                    descAr: `اختر لون خلفية ${biz.menuNounAr} بالكامل وارفع شعار ${biz.entitySingularAr} وأضف روابط التواصل الاجتماعي.`,
                    descEn: 'Pick any background color, upload your logo, and add social channels.',
                    onClick: () => openSettingsCard('appearance'),
                  },
                  {
                    icon: QrCode,
                    titleAr: biz.qrHeadingAr,
                    titleEn: biz.qrHeadingEn,
                    priceAr: 'مفعل مجاناً',
                    priceEn: 'Included free',
                    descAr: 'أنشئ رمز QR مخصصاً مع خيارات التصدير والطباعة الفورية.',
                    descEn: 'Generate custom scannable QR cards ready for instant printing.',
                    onClick: () => switchTab('qr'),
                  },
                  ...(biz.showBookingsTab
                    ? [
                        {
                          icon: Calendar,
                          titleAr: 'طلبات الحجز المسبق للطاولات',
                          titleEn: 'Table Pre-Booking',
                          priceAr: 'التجربة + الاحترافية والأعمال',
                          priceEn: 'Trial, Pro & Enterprise',
                          descAr: `اسمح لزبائنك باختيار الطاولة حسب عدد الكراسي وحجزها مع إشعار فوري لـ${biz.entitySingularAr}.`,
                          descEn: 'Let guests pick tables by chair count and reserve ahead with instant alerts.',
                          onClick: () => switchTab('tables'),
                        },
                      ]
                    : []),
                  {
                    icon: Printer,
                    titleAr: 'الفواتير الحرارية 80mm وتسجيل الطابعات',
                    titleEn: '80mm Thermal Receipts & Printers',
                    priceAr: 'متاح عند الاشتراك في أي باقة',
                    priceEn: 'Unlocked on All Paid Plans',
                    descAr: 'طباعة فواتير الطلبات بمقاس الكاشير تتضمن الشعار ورقم الطلب، الخصم، وموقع التوصيل.',
                    descEn: 'Print POS-ready 80mm receipts with logo, order number, discounts & address.',
                    onClick: () => openSettingsCard('printers'),
                  },
                  {
                    icon: Palette,
                    titleAr: `تخصيص خلفية ${biz.menuNounAr} وروابطك`,
                    titleEn: 'Custom Background & Socials',
                    priceAr: 'مفعل مجاناً',
                    priceEn: 'Included free',
                    descAr: `اختر لون خلفية ${biz.menuNounAr} وأضف خريطة الموقع وبيانات التواصل وروابط السوشيال ميديا.`,
                    descEn: 'Customize background hex, map pin & connect 6 social platforms.',
                    onClick: () => openSettingsCard('appearance'),
                    comingSoon: false,
                  },
                  {
                    icon: Globe,
                    titleAr: 'ربط الدومين الخاص بك',
                    titleEn: 'Connect Custom Domain',
                    priceAr: 'قريباً · قيد التطوير',
                    priceEn: 'Coming Soon · Under Development',
                    descAr:
                      `اربط نطاقك الخاص (مثل shop.yourbrand.com) لعرض ${biz.menuNounAr} مباشرة بدلاً من الرابط الافتراضي. هذه الميزة قيد التطوير حالياً وتحتاج وقتاً لتتوفر قريباً.`,
                    descEn:
                      'Point your own custom domain directly to your public page. Currently under development and launching soon.',
                    onClick: () => setCustomDomainNoticeOpen((p) => !p),
                    comingSoon: true,
                  },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <button
                      key={card.titleEn}
                      type="button"
                      onClick={card.onClick}
                      className={`text-start p-5 rounded-2xl border transition-colors space-y-3 flex flex-col justify-between ${
                        card.comingSoon
                          ? 'bg-[#12100E]/80 border-amber-500/35 hover:border-amber-400/60'
                          : 'bg-[#12100E] border-[#2D261E] hover:border-[#D4AF6A]/60'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-[#F5EFE6]">
                                {isAr ? card.titleAr : card.titleEn}
                              </span>
                              {card.comingSoon && (
                                <span className="px-2 py-0.5 rounded-md bg-amber-950/70 border border-amber-500/45 text-amber-300 text-[10px] font-extrabold">
                                  {isAr ? 'قريباً · قيد التطوير' : 'Soon · In Dev'}
                                </span>
                              )}
                            </div>
                            <div
                              className={`text-xs font-bold mt-0.5 ${
                                card.comingSoon ? 'text-amber-300' : 'text-[#D4AF6A]'
                              }`}
                            >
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
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-bold ${
                          card.comingSoon ? 'text-amber-300' : 'text-[#D4AF6A]'
                        }`}
                      >
                        <span>
                          {card.comingSoon
                            ? isAr
                              ? 'قيد التطوير — قريباً'
                              : 'Under Development — Soon'
                            : isAr
                            ? 'فتح'
                            : 'Open'}
                        </span>
                        {!card.comingSoon && <ArrowUpRight className="w-3.5 h-3.5" />}
                      </span>
                    </button>
                  );
                })}
              </div>

              {customDomainNoticeOpen && (
                <div className="p-4 rounded-2xl bg-amber-950/40 border border-amber-500/40 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-200">
                  <div>
                    <div className="font-extrabold text-amber-100">
                      {isAr
                        ? `ربط الدومين الخاص بك بـ${biz.menuNounAr} — قريباً (قيد التطوير)`
                        : `Custom ${biz.menuNounEn} Domain — Coming Soon (Under Development)`}
                    </div>
                    <p className="mt-1 text-amber-200/90">
                      {isAr
                        ? 'نعمل حالياً على تجهيز الربط التلقائي للدومينات وشهادات SSL لكل نشاط تجاري. ستتوفر هذه الميزة قريباً في هذا القسم.'
                        : 'Automatic custom domain & SSL provisioning per business is currently under development and will be available here soon.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCustomDomainNoticeOpen(false)}
                    className="px-3 py-1.5 rounded-lg bg-[#12100E] border border-amber-500/40 text-amber-200 font-bold"
                  >
                    {isAr ? 'حسناً' : 'OK'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 9: BILLING & PLANS */}
          {tab === 'billing' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-[#A89D8D]">
                    {isAr
                      ? `${biz.homeBreadcrumbAr} / الباقات والاشتراك`
                      : `${biz.homeBreadcrumbEn} / Billing`}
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
                      ? `الخطة المجانية: متبقي ${subscriptionCountdown.textAr} — أسرع واشترك لتختفي عبارة «طُوّر بواسطة Menu Plus»`
                      : `Free Trial: ${subscriptionCountdown.textEn} left — Subscribe to remove branding`
                    : isAr
                    ? `باقتك النشطة (${currentPlan.nameAr} · ${restaurant.billingCycle === 'annual' ? 'سنوي' : 'شهري'}): متبقي ${subscriptionCountdown.textAr} · تنتهي في ${new Date(
                        restaurant.subscriptionExpiresAt
                      ).toLocaleDateString('ar-EG')}`
                    : `Active (${currentPlan.nameEn} · ${restaurant.billingCycle === 'annual' ? 'Annual' : 'Monthly'}): ${subscriptionCountdown.textEn} remaining · Ends ${new Date(
                        restaurant.subscriptionExpiresAt
                      ).toLocaleDateString()}`}
                </div>
              </div>

              <div className="flex items-center justify-between flex-wrap gap-3">
                <p className="text-xs text-[#A89D8D]">
                  {isAr
                    ? `عند الاشتراك في أي باقة تختفي عبارة «طُوّر بواسطة Menu Plus» من أسفل ${biz.menuNounAr} تلقائياً.`
                    : 'Subscribing to any plan automatically removes "Powered by Menu Plus" from your public page.'}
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
                    !isTrial &&
                    !isExpired &&
                    restaurant.planId === plan.id &&
                    restaurant.billingCycle === billingCycle &&
                    restaurant.subscriptionStatus === 'active';
                  const allowRenewHere = isCurrent && subscriptionDaysLeft <= 3;
                  const hideButtonOnHigherActive =
                    isPaidEnterprise && !isCurrent;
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

                      {!hideButtonOnHigherActive && (
                        <button
                          type="button"
                          disabled={isCurrent && !allowRenewHere}
                          onClick={() => setCheckoutPlan(plan.id)}
                          className={`mt-6 w-full py-2.5 px-4 rounded-xl text-xs font-bold transition-colors ${
                            isCurrent && !allowRenewHere
                              ? 'bg-[#191612] text-[#8E8272] border border-[#2D261E] cursor-default'
                              : plan.featured
                              ? 'bg-[#D4AF6A] text-[#090807] hover:bg-[#DFBE7D]'
                              : 'bg-[#191612] text-[#D4AF6A] border border-[#D4AF6A]/40 hover:bg-[#D4AF6A] hover:text-[#090807]'
                          }`}
                        >
                          {allowRenewHere
                            ? isAr
                              ? 'تجديد الاشتراك الآن'
                              : 'Renew Now'
                            : isCurrent
                            ? isAr
                              ? 'الباقة الحالية النشطة'
                              : 'Current Active Plan'
                            : isAr
                            ? 'تفعيل فوري عبر PayPal'
                            : 'Subscribe with PayPal'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Monthly Statement Download Strip inside Billing Tab */}
              <div className="p-5 rounded-2xl bg-[#12100E] border border-[#D4AF6A]/40 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <h3 className="text-sm font-extrabold text-[#F5EFE6]">
                    {isAr
                      ? 'تنزيل الكشف الشهري للعميل (المبيعات + الملغى + مدفوعات الاشتراك)'
                      : 'Download Monthly Statement (Sales + Cancelled + Payments)'}
                  </h3>
                  <p className="text-xs text-[#A89D8D]">
                    {isAr
                      ? `شهر ${selectedReportMonth}: صافي المبيعات ${restaurant.currency}${monthlyStatementStats.netSales.toFixed(
                          2
                        )} · الملغى ${monthlyStatementStats.cancelledOrders.length} · المدفوع للمنصة $${monthlyStatementStats.totalSubscriptionPaidUsd.toFixed(
                          2
                        )}`
                      : `Month ${selectedReportMonth}: Net ${restaurant.currency}${monthlyStatementStats.netSales.toFixed(
                          2
                        )} · Cancelled ${monthlyStatementStats.cancelledOrders.length} · Paid $${monthlyStatementStats.totalSubscriptionPaidUsd.toFixed(
                          2
                        )}`}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="month"
                    value={selectedReportMonth}
                    onChange={(e) => {
                      if (e.target.value) setSelectedReportMonth(e.target.value);
                    }}
                    className="bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-xs font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      downloadMonthlyStatementPdf({
                        restaurant,
                        monthKey: selectedReportMonth,
                        orders,
                        payments,
                        lang,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285]"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    <span>{isAr ? 'تحميل الكشف (PDF)' : 'Statement PDF'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadMonthlyStatementCsv({
                        restaurant,
                        monthKey: selectedReportMonth,
                        orders,
                        payments,
                        lang,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#191612] border border-emerald-500/45 text-emerald-300 hover:bg-emerald-950/50 text-xs font-bold"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    <span>{isAr ? 'ملف Excel (CSV)' : 'Excel (CSV)'}</span>
                  </button>
                </div>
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
                    ? `شروحات مصورة وخطوات عملية لكل ما يخص إعداد ${biz.entitySingularAr}، لون الخلفية، كود QR، وإدارة الطلبات في Menu Plus.`
                    : `Step-by-step guides for configuring your ${biz.entitySingularEn.toLowerCase()}, background theme, QR codes, and subscriptions.`}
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
                  {Boolean(restaurant?.id) && (
                    <button
                      type="button"
                      onClick={openMinePlusAssistantDrawer}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285] transition-colors"
                    >
                      <Bot className="w-4 h-4" />
                      <span>{isAr ? 'تحدث مع المساعد الذكي الآن' : 'Chat with Smart Assistant'}</span>
                    </button>
                  )}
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
                <div className="pt-4 border-t border-[#2D261E] flex flex-wrap items-center justify-between gap-3 text-xs text-[#A89D8D]">
                  <span>{isAr ? 'لوائح وسياسات استخدام منصة Menu Plus' : 'Menu Plus Platform Policies'}</span>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenLegal('privacy')}
                      className="font-bold text-[#D4AF6A] hover:underline"
                    >
                      {isAr ? 'سياسة الخصوصية' : 'Privacy Policy'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenLegal('terms')}
                      className="font-bold text-[#D4AF6A] hover:underline"
                    >
                      {isAr ? 'الأحكام والشروط' : 'Terms & Conditions'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenLegal('payment')}
                      className="font-bold text-[#D4AF6A] hover:underline"
                    >
                      {isAr ? 'سياسة الدفع والباقات' : 'Billing Policy'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB: CUSTOMER REVIEWS & FOOD FAQS DEDICATED WORKSPACE */}
          {tab === 'reviews' && (
            <div className="space-y-6">
              <div className="p-5 sm:p-6 rounded-2xl bg-[#12100E] border border-[#2D261E] flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-extrabold text-[#F5EFE6] flex items-center gap-2">
                    <Star className="w-5 h-5 text-[#D4AF6A] fill-[#D4AF6A]" />
                    <span>{isAr ? biz.reviewsDashTitleAr : biz.reviewsDashTitleEn}</span>
                  </h2>
                  <p className="text-xs text-[#A89D8D] mt-1">
                    {isAr ? biz.reviewsDashSubtitleAr : biz.reviewsDashSubtitleEn}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openSettingsCard('basics')}
                    className="px-3.5 py-2 rounded-xl border border-[#2D261E] bg-[#191612] text-xs font-semibold text-[#E6DCCB] hover:border-[#D4AF6A]"
                  >
                    {isAr ? 'إعدادات الموقع والتفعيل' : 'Location & Visibility Settings'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenPublicMenu(restaurant.slug)}
                    className="px-4 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285]"
                  >
                    {isAr ? `معاينة أسفل ${biz.menuNounAr}` : `Preview on Live ${biz.menuNounEn}`}
                  </button>
                </div>
              </div>

              {/* KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="p-4 rounded-2xl bg-[#12100E] border border-[#2D261E] space-y-1">
                  <div className="text-xs text-[#A89D8D]">{isAr ? 'إجمالي التقييمات' : 'Total Reviews'}</div>
                  <div className="text-2xl font-extrabold font-mono-tabular text-[#F5EFE6]">
                    {reviews.length}
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-[#12100E] border border-[#2D261E] space-y-1">
                  <div className="text-xs text-[#A89D8D]">{isAr ? 'متوسط التقييم العام' : 'Average Rating'}</div>
                  <div className="text-2xl font-extrabold font-mono-tabular text-[#D4AF6A] flex items-center gap-1.5">
                    <span>{reviews.length > 0 ? reviewsAverageScore.toFixed(1) : '—'}</span>
                    <Star className="w-5 h-5 fill-[#D4AF6A]" />
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-[#12100E] border border-[#2D261E] space-y-1">
                  <div className="text-xs text-[#A89D8D]">
                    {isAr ? 'أسئلة عملاء بانتظار الرد' : 'Pending Customer Questions'}
                  </div>
                  <div
                    className={`text-2xl font-extrabold font-mono-tabular ${
                      unansweredFoodQuestionsCount > 0 ? 'text-amber-400' : 'text-[#F5EFE6]'
                    }`}
                  >
                    {unansweredFoodQuestionsCount}
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-[#12100E] border border-[#2D261E] space-y-1">
                  <div className="text-xs text-[#A89D8D]">
                    {isAr ? `الأسئلة المنشورة أسفل ${biz.menuNounAr}` : 'Published FAQs'}
                  </div>
                  <div className="text-2xl font-extrabold font-mono-tabular text-emerald-400">
                    {foodFaqs.filter((q) => q.answered && q.visible).length}
                  </div>
                </div>
              </div>

              {/* Pending Customer Food Questions */}
              {unansweredFoodQuestionsCount > 0 && (
                <div className="p-5 sm:p-6 rounded-2xl bg-[#12100E] border border-amber-500/45 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-extrabold text-amber-300 flex items-center gap-2">
                      <HelpCircle className="w-4 h-4" />
                      <span>
                        {isAr
                          ? `${biz.pendingQuestionsTitleAr} (${unansweredFoodQuestionsCount})`
                          : `${biz.pendingQuestionsTitleEn} (${unansweredFoodQuestionsCount})`}
                      </span>
                    </h3>
                    <span className="text-[11px] text-[#A89D8D]">
                      {isAr
                        ? `اكتب الإجابة واضغط نشر لتظهر فوراً أسفل ${biz.menuNounAr}`
                        : `Reply to publish directly at the bottom of your ${biz.menuNounEn.toLowerCase()}`}
                    </span>
                  </div>

                  <div className="space-y-3">
                    {foodFaqs
                      .filter((q) => !q.answered)
                      .map((q) => {
                        const busy = faqBusyId === q.id;
                        const draftAns = faqAnswerDrafts[q.id] ?? '';
                        return (
                          <div
                            key={q.id}
                            className="p-4 rounded-xl bg-[#191612] border border-[#2D261E] space-y-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="text-xs font-bold text-[#F5EFE6]">
                                {q.customerName || (isAr ? 'عميل' : 'Guest')} —{' '}
                                <span className="text-[#D4AF6A]">{q.question}</span>
                              </div>
                              <span className="text-[11px] font-mono-tabular text-[#8E8272]">
                                {new Date(q.createdAt).toLocaleString()}
                              </span>
                            </div>
                            <textarea
                              rows={2}
                              value={draftAns}
                              onChange={(e) =>
                                setFaqAnswerDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))
                              }
                              placeholder={
                                isAr
                                  ? `اكتب إجابة واضحة للعميل (ستُعرض مع السؤال أسفل ${biz.menuNounAr})...`
                                  : `Write a clear answer to publish on your ${biz.menuNounEn.toLowerCase()}...`
                              }
                              className="w-full bg-[#12100E] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                            />
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                disabled={busy || isExpired}
                                onClick={() => handleSaveFaqAnswer(q.id)}
                                className="px-4 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285] disabled:opacity-50"
                              >
                                {busy
                                  ? '...'
                                  : isAr
                                  ? `حفظ ونشر الإجابة أسفل ${biz.menuNounAr}`
                                  : 'Save & Publish Answer'}
                              </button>
                              <button
                                type="button"
                                disabled={busy || isExpired}
                                onClick={() => handleDeleteFaq(q.id)}
                                className="px-3 py-2 rounded-xl border border-[#2D261E] text-xs text-rose-400 hover:bg-rose-950/40 disabled:opacity-50"
                              >
                                {isAr ? 'حذف' : 'Delete'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                {/* Customer Reviews List */}
                <div className="p-5 sm:p-6 rounded-2xl bg-[#12100E] border border-[#2D261E] space-y-4">
                  <div>
                    <h3 className="text-base font-extrabold text-[#F5EFE6]">
                      {isAr ? 'تقييمات العملاء الواردة' : 'Customer Reviews'}
                    </h3>
                    <p className="text-xs text-[#A89D8D] mt-0.5">
                      {isAr
                        ? `أضف رد ${biz.entitySingularAr} أو تحكم في إظهار/إخفاء أي تقييم.`
                        : 'Reply to guests or toggle visibility on the public page.'}
                    </p>
                  </div>

                  {reviews.length === 0 ? (
                    <div className="p-6 rounded-xl bg-[#191612] border border-[#2D261E] text-center text-xs text-[#8E8272]">
                      {isAr
                        ? `لا توجد تقييمات عملاء حتى الآن. سيظهر هنا أي تقييم يرسله العميل من أسفل ${biz.menuNounAr}.`
                        : 'No customer reviews yet.'}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {reviews.map((rv) => {
                        const busy = reviewBusyId === rv.id;
                        const replyValue = reviewReplyDrafts[rv.id] ?? rv.ownerReply ?? '';
                        return (
                          <div
                            key={rv.id}
                            className="p-4 rounded-xl bg-[#191612] border border-[#2D261E] space-y-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="space-y-0.5">
                                <div className="text-xs font-bold text-[#F5EFE6] flex items-center gap-2">
                                  <span>{rv.customerName}</span>
                                  {!rv.visible && (
                                    <span className="px-2 py-0.5 rounded bg-neutral-800 text-[10px] text-[#A89D8D]">
                                      {isAr ? 'مخفي' : 'Hidden'}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] font-mono-tabular text-[#8E8272]">
                                  {new Date(rv.createdAt).toLocaleString()}
                                </div>
                              </div>
                              <div className="flex items-center gap-0.5" dir="ltr">
                                {[1, 2, 3, 4, 5].map((s) => (
                                  <Star
                                    key={s}
                                    className={`w-3.5 h-3.5 ${
                                      s <= rv.rating ? 'text-amber-400 fill-amber-400' : 'text-[#3A3228]'
                                    }`}
                                  />
                                ))}
                              </div>
                            </div>

                            <p className="text-xs text-[#E6DCCB] leading-relaxed">{rv.comment}</p>

                            <div className="space-y-2 pt-2 border-t border-[#2D261E]">
                              <input
                                type="text"
                                value={replyValue}
                                onChange={(e) =>
                                  setReviewReplyDrafts((prev) => ({
                                    ...prev,
                                    [rv.id]: e.target.value,
                                  }))
                                }
                                placeholder={
                                  isAr ? `اكتب رد ${biz.entitySingularAr} على العميل (اختياري)...` : 'Write owner reply...'
                                }
                                className="w-full bg-[#12100E] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                              />
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  disabled={busy || isExpired}
                                  onClick={() => handleReplyToReview(rv.id)}
                                  className="px-3.5 py-1.5 rounded-lg bg-[#D4AF6A] text-[#090807] text-[11px] font-extrabold hover:bg-[#E2C285] disabled:opacity-50"
                                >
                                  {isAr ? 'حفظ الرد' : 'Save Reply'}
                                </button>
                                <button
                                  type="button"
                                  disabled={busy || isExpired}
                                  onClick={() => handleToggleReviewVisibility(rv)}
                                  className="px-3 py-1.5 rounded-lg border border-[#2D261E] text-[11px] text-[#E6DCCB] hover:border-[#D4AF6A] disabled:opacity-50"
                                >
                                  {rv.visible
                                    ? isAr
                                      ? 'إخفاء'
                                      : 'Hide'
                                    : isAr
                                    ? 'إظهار'
                                    : 'Show'}
                                </button>
                                <button
                                  type="button"
                                  disabled={busy || isExpired}
                                  onClick={() => handleDeleteReview(rv.id)}
                                  className="px-3 py-1.5 rounded-lg border border-[#2D261E] text-[11px] text-rose-400 hover:bg-rose-950/40 disabled:opacity-50 ms-auto"
                                >
                                  {isAr ? 'حذف' : 'Delete'}
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Owner Add FAQ + Published FAQs */}
                <div className="p-5 sm:p-6 rounded-2xl bg-[#12100E] border border-[#2D261E] space-y-5">
                  <div>
                    <h3 className="text-base font-extrabold text-[#F5EFE6]">
                      {isAr ? biz.publicFaqTitleAr : biz.publicFaqTitleEn}
                    </h3>
                    <p className="text-xs text-[#A89D8D] mt-0.5">
                      {isAr
                        ? biz.publicFaqSubtitleAr
                        : biz.publicFaqSubtitleEn}
                    </p>
                  </div>

                  <form
                    onSubmit={handleCreateOwnerFaq}
                    className="p-4 rounded-xl bg-[#191612] border border-[#2D261E] space-y-3"
                  >
                    <div className="text-xs font-bold text-[#D4AF6A]">
                      {isAr ? 'إضافة سؤال وإجابة جديدين' : 'Add New FAQ'}
                    </div>
                    <input
                      type="text"
                      required
                      minLength={4}
                      value={faqQuestionInput}
                      onChange={(e) => setFaqQuestionInput(e.target.value)}
                      placeholder={
                        isAr
                          ? 'مثال: هل جميع اللحوم طازجة وحلال 100%؟'
                          : 'e.g. Are all meats 100% halal & fresh?'
                      }
                      className="w-full bg-[#12100E] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                    />
                    <textarea
                      rows={2}
                      required
                      minLength={2}
                      value={faqAnswerInput}
                      onChange={(e) => setFaqAnswerInput(e.target.value)}
                      placeholder={
                        isAr
                          ? 'مثال: نعم، جميع اللحوم والدجاج لدينا طازجة يومياً وذبح حلال معتمد.'
                          : 'e.g. Yes, all meats are fresh daily and certified halal.'
                      }
                      className="w-full bg-[#12100E] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                    />
                    <button
                      type="submit"
                      disabled={faqCreateBusy || isExpired}
                      className="px-4 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285] disabled:opacity-50"
                    >
                      {faqCreateBusy
                        ? '...'
                        : isAr
                        ? `إضافة ونشر أسفل ${biz.menuNounAr}`
                        : 'Add & Publish FAQ'}
                    </button>
                  </form>

                  <div className="space-y-3">
                    {foodFaqs.filter((q) => q.answered).length === 0 ? (
                      <div className="p-4 rounded-xl bg-[#191612] border border-[#2D261E] text-center text-xs text-[#8E8272]">
                        {isAr ? 'لا توجد أسئلة منشورة بعد.' : 'No published FAQs yet.'}
                      </div>
                    ) : (
                      foodFaqs
                        .filter((q) => q.answered)
                        .map((fq) => {
                          const busy = faqBusyId === fq.id;
                          const draftAnswer = faqAnswerDrafts[fq.id] ?? fq.answer;
                          return (
                            <div
                              key={fq.id}
                              className="p-4 rounded-xl bg-[#191612] border border-[#2D261E] space-y-2.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-bold text-[#F5EFE6]">{fq.question}</span>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#12100E] border border-[#2D261E] text-[#D4AF6A]">
                                  {fq.source === 'customer'
                                    ? isAr
                                      ? `سؤال من ${fq.customerName || 'عميل'}`
                                      : `From ${fq.customerName || 'Guest'}`
                                    : isAr
                                    ? `إدارة ${biz.entitySingularAr}`
                                    : biz.entitySingularEn}
                                </span>
                              </div>
                              <textarea
                                rows={2}
                                value={draftAnswer}
                                onChange={(e) =>
                                  setFaqAnswerDrafts((prev) => ({
                                    ...prev,
                                    [fq.id]: e.target.value,
                                  }))
                                }
                                className="w-full bg-[#12100E] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#E6DCCB] focus:outline-none focus:border-[#D4AF6A]"
                              />
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  disabled={busy || isExpired}
                                  onClick={() => handleSaveFaqAnswer(fq.id, draftAnswer)}
                                  className="px-3.5 py-1.5 rounded-lg bg-[#D4AF6A] text-[#090807] text-[11px] font-extrabold hover:bg-[#E2C285] disabled:opacity-50"
                                >
                                  {isAr ? 'تحديث الإجابة' : 'Update Answer'}
                                </button>
                                <button
                                  type="button"
                                  disabled={busy || isExpired}
                                  onClick={() => handleToggleFaqVisibility(fq)}
                                  className="px-3 py-1.5 rounded-lg border border-[#2D261E] text-[11px] text-[#E6DCCB] hover:border-[#D4AF6A] disabled:opacity-50"
                                >
                                  {fq.visible
                                    ? isAr
                                      ? `إخفاء من ${biz.menuNounAr}`
                                      : 'Hide'
                                    : isAr
                                    ? `إظهار في ${biz.menuNounAr}`
                                    : 'Show'}
                                </button>
                                <button
                                  type="button"
                                  disabled={busy || isExpired}
                                  onClick={() => handleDeleteFaq(fq.id)}
                                  className="px-3 py-1.5 rounded-lg border border-[#2D261E] text-[11px] text-rose-400 hover:bg-rose-950/40 disabled:opacity-50 ms-auto"
                                >
                                  {isAr ? 'حذف' : 'Delete'}
                                </button>
                              </div>
                            </div>
                          );
                        })
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Built-In Smart Assistant: available exclusively when owner has created a restaurant */}
      {Boolean(restaurant?.id) && (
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
      )}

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
                {isAr ? biz.addEntityAr : biz.addEntityEn}
              </h3>
              <p className="text-xs text-[#A89D8D] mt-1">
                {isAr
                  ? 'يحصل كل نشاط أو فرع جديد على باركود مستقل وتجربة مجانية 7 أيام بكامل الصلاحيات.'
                  : 'Every new business or branch gets its own QR page and a 7-day full-access trial.'}
              </p>
            </div>

            <form onSubmit={handleCreateRestaurant} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#E6DCCB] mb-1">
                  {isAr ? 'نوع النشاط التجاري' : 'Business Activity Type'}{' '}
                  <span className="text-[#D4AF6A]">*</span>
                </label>
                <select
                  required
                  value={newRestBusinessType}
                  onChange={(e) => setNewRestBusinessType(e.target.value as BusinessActivityType)}
                  className="w-full bg-[#191612] border border-[#D4AF6A]/45 rounded-xl px-3 py-2 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                >
                  {Array.from(
                    BUSINESS_ACTIVITIES.reduce((acc, act) => {
                      const k = isAr ? act.groupAr : act.groupEn;
                      if (!acc.has(k)) acc.set(k, []);
                      acc.get(k)!.push(act);
                      return acc;
                    }, new Map<string, Array<(typeof BUSINESS_ACTIVITIES)[number]>>())
                  ).map(([groupLabel, acts]) => (
                    <optgroup key={groupLabel} label={groupLabel} className="bg-[#12100E] text-[#D4AF6A]">
                      {acts.map((act) => (
                        <option key={act.id} value={act.id} className="bg-[#090807] text-[#F5EFE6]">
                          {isAr ? act.labelAr : act.labelEn}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#E6DCCB] mb-1">
                  {isAr ? 'اسم النشاط / الفرع (بالعربية)' : 'Business Name (AR)'}
                </label>
                <input
                  type="text"
                  required
                  value={newRestName}
                  onChange={(e) => setNewRestName(e.target.value)}
                  placeholder={isAr ? 'مثال: دار العود للعطور' : 'e.g. Oud House Boutique'}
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
                  placeholder="Oud House Boutique"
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
                    {isAr ? `لون خلفية ${biz.menuNounAr}` : 'Background Color'}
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
                {newRestBusy ? '...' : isAr ? 'إنشاء النشاط التجاري والانتقال إليه' : 'Create Business'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Item Modal */}
      {itemModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4 no-print">
          <div className="w-full max-w-2xl bg-[#12100E] border border-[#2D261E] rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
            {/* Fixed Modal Header */}
            <div className="px-5 py-4 border-b border-[#2D261E] flex items-center justify-between gap-3 shrink-0 bg-[#0F0D0B]">
              <h3 className="text-lg sm:text-xl font-extrabold text-[#F5EFE6]">
                {editingItem
                  ? isAr
                    ? 'تعديل بيانات الصنف'
                    : `Edit ${biz.isFoodBusiness ? 'Menu Item' : 'Item'}`
                  : isAr
                  ? `إضافة صنف جديد لـ${biz.menuNounAr}`
                  : biz.isFoodBusiness ? 'Add New Dish' : 'Add New Item'}
              </h3>
              <button
                type="button"
                onClick={() => setItemModalOpen(false)}
                className="p-2 rounded-xl text-[#A89D8D] hover:text-[#F5EFE6] hover:bg-[#191612]"
                aria-label={isAr ? 'إغلاق' : 'Close'}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Form Body */}
            <form
              id="dish-modal-form"
              onSubmit={handleSaveItem}
              className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4"
            >
              {statusError && (
                <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-xs text-red-200">
                  {statusError}
                </div>
              )}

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

              {categories.length === 0 ? (
                <div className="p-3.5 rounded-xl bg-amber-950/35 border border-amber-500/40 space-y-2.5">
                  <div className="text-xs font-bold text-amber-200">
                    {isAr
                      ? 'لا يوجد أي قسم بعد — أضف اسماً للقسم واضغط حفظ القسم قبل حفظ الصنف:'
                      : 'No categories yet — create and save a category below first:'}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={inlineModalCatName}
                      onChange={(e) => setInlineModalCatName(e.target.value)}
                      placeholder={isAr ? 'مثلاً: المشويات أو المقبلات' : 'e.g. Grills or Starters'}
                      className="flex-1 min-w-[160px] bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6]"
                    />
                    <button
                      type="button"
                      disabled={inlineModalCatBusy || !inlineModalCatName.trim()}
                      onClick={() => void handleQuickCreateCategoryInModal()}
                      className="px-4 py-2 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold disabled:opacity-50"
                    >
                      {inlineModalCatBusy ? '...' : isAr ? 'حفظ القسم' : 'Save Category'}
                    </button>
                  </div>
                </div>
              ) : null}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#E6DCCB] mb-1">
                    {isAr ? 'القسم' : 'Category'}
                  </label>
                  <select
                    required
                    value={itemCategoryId}
                    onChange={(e) => {
                      setItemCategoryId(e.target.value);
                      if (!editingItem || editingItem.categoryId !== e.target.value) {
                        setItemSortOrder('');
                      }
                    }}
                    className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                  >
                    {sortedCategories.map((cat, idx) => (
                      <option key={cat.id} value={cat.id}>
                        #{idx + 1} · {isAr ? cat.name : cat.nameEn}
                      </option>
                    ))}
                  </select>
                </div>
                {(() => {
                  const targetCatCount = (itemsByCategorySorted.get(itemCategoryId) || []).length;
                  const isEditingSameCat = Boolean(editingItem && editingItem.categoryId === itemCategoryId);
                  const maxPositions = Math.max(1, isEditingSameCat ? targetCatCount : targetCatCount + 1);
                  return (
                    <div>
                      <label className="block text-xs font-semibold text-[#E6DCCB] mb-1">
                        {isAr ? 'ترتيب الصنف بالقسم' : 'Dish Order in Category'}
                      </label>
                      <select
                        value={itemSortOrder}
                        onChange={(e) => setItemSortOrder(e.target.value)}
                        className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-sm font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                      >
                        <option value="">
                          {isAr ? `الأخير (${maxPositions})` : `Last (#${maxPositions})`}
                        </option>
                        {Array.from({ length: maxPositions }, (_, idx) => idx + 1).map((pos) => (
                          <option key={pos} value={String(pos)}>
                            {pos === 1
                              ? isAr
                                ? '1 (الأول)'
                                : '1 (First)'
                              : pos === maxPositions
                              ? isAr
                                ? `${pos} (الأخير)`
                                : `${pos} (Last)`
                              : String(pos)}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })()}
                <div>
                  <label className="block text-xs font-semibold text-[#E6DCCB] mb-1">
                    {isAr ? 'قسم المطبخ للطباعة (اختياري)' : 'Kitchen Station (Optional)'}
                  </label>
                  <select
                    value={itemKitchenDepartmentId}
                    onChange={(e) => setItemKitchenDepartmentId(e.target.value)}
                    className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                  >
                    <option value="">
                      {isAr ? `تلقائي حسب تصنيف ${biz.menuNounAr}` : 'Auto (inherit from category)'}
                    </option>
                    {kitchenDepartments
                      .filter((d) => !d.isCashier)
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {isAr ? d.name : d.nameEn}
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#E6DCCB] mb-1">
                    {isAr ? 'وصف الصنف والمكونات (بالعربية / تلقائي)' : 'Dish Description (AR / Auto)'}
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
                  <label className="block text-xs font-semibold text-[#E6DCCB] mb-1">
                    {isAr
                      ? 'وصف الصنف بالإنجليزية (اختياري — يُترجم تلقائياً)'
                      : 'Dish Description (EN, optional — auto-translated)'}
                  </label>
                  <textarea
                    rows={3}
                    value={itemDescriptionEn}
                    onChange={(e) => setItemDescriptionEn(e.target.value)}
                    placeholder="Auto-translated automatically if left blank..."
                    className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-sm text-[#F5EFE6] placeholder-[#8E8272] focus:outline-none focus:border-[#D4AF6A]"
                  />
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-semibold text-[#E6DCCB]">
                    {isAr
                      ? `صور الصنف (يمكنك اختيار أو رفع أكثر من صورة لتتقلّب تلقائياً في ${biz.menuNounAr})`
                      : `${biz.isFoodBusiness ? 'Dish' : 'Item'} Photos (select or upload multiple photos to auto-rotate in the ${biz.menuNounEn.toLowerCase()})`}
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
                    <ImageIcon className={`w-4 h-4 text-[#D4AF6A] ${dishImageUploading ? 'animate-pulse' : ''}`} />
                    <span>
                      {dishImageUploading
                        ? isAr
                          ? 'جاري الرفع...'
                          : 'Uploading...'
                        : isAr
                        ? 'رفع صور'
                        : 'Upload'}
                    </span>
                    <input
                      type="file"
                      multiple
                      disabled={dishImageUploading}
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
            </form>

            {/* Sticky Modal Footer — Save Dish, Delete Dish & Cancel are ALWAYS visible on mobile & desktop */}
            <div className="px-5 py-3.5 border-t border-[#2D261E] bg-[#0F0D0B] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
              <div>
                {editingItem && (
                  <button
                    type="button"
                    disabled={itemBusy || isExpired}
                    onClick={() => {
                      const target = editingItem;
                      setItemModalOpen(false);
                      requestDeleteItem(target);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-red-950/60 border border-red-500/40 text-red-300 text-xs font-bold hover:bg-red-900/70 disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{isAr ? 'حذف الصنف' : 'Delete Dish'}</span>
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2.5 ms-auto">
                <button
                  type="button"
                  onClick={() => setItemModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#2D261E] text-xs font-semibold text-[#A89D8D] hover:text-[#F5EFE6]"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  form="dish-modal-form"
                  disabled={itemBusy || dishImageUploading || categories.length === 0}
                  className="px-6 py-2.5 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#DFBE7D] disabled:opacity-60 shadow-lg"
                >
                  {dishImageUploading
                    ? isAr
                      ? 'جاري رفع الصور...'
                      : 'Uploading photos...'
                    : itemBusy
                    ? isAr
                      ? 'جاري الحفظ...'
                      : 'Saving...'
                    : editingItem
                    ? isAr
                      ? 'حفظ تعديلات الصنف'
                      : 'Save Changes'
                    : isAr
                    ? 'حفظ الصنف'
                    : 'Save Dish'}
                </button>
              </div>
            </div>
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
          onSuccess={async (updatedRest) => {
            const subscribedPlan =
              SUBSCRIPTION_PLANS.find((p) => p.id === (updatedRest?.planId || checkoutPlan)) ||
              SUBSCRIPTION_PLANS[0];
            const subscribedCycle: BillingCycle = updatedRest?.billingCycle || billingCycle;
            const expMs = new Date(
              updatedRest?.subscriptionExpiresAt ||
                Date.now() + (subscribedCycle === 'annual' ? 365 : 30) * 86400000
            ).getTime();
            const totalHrs = Math.max(24, Math.floor((expMs - Date.now()) / 3600000));
            setSubscriptionCelebration({
              plan: subscribedPlan,
              cycle: subscribedCycle,
              daysRemaining: Math.floor(totalHrs / 24),
              hoursRemaining: totalHrs % 24,
            });
            await onRefresh(restaurant.id);
          }}
        />
      )}

      {/* Celebratory Subscription Activation Modal */}
      {subscriptionCelebration && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 no-print">
          <div className="w-full max-w-lg bg-[#12100E] border-2 border-[#D4AF6A] rounded-3xl p-6 sm:p-8 space-y-5 shadow-2xl relative overflow-hidden">
            <div className="text-center space-y-3">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-[#D4AF6A] to-emerald-500 text-[#090807] flex items-center justify-center shadow-lg">
                <Award className="w-8 h-8" />
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-950/70 border border-emerald-500/50 text-emerald-300 text-xs font-extrabold">
                <Sparkles className="w-3.5 h-3.5 text-[#D4AF6A]" />
                <span>
                  {isAr ? 'مبروك! تم تفعيل الاشتراك بنجاح' : 'Congratulations! Subscription Activated'}
                </span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-[#F5EFE6]">
                {isAr
                  ? 'سوف تستمتع الآن بجميع مزايا الباقة!'
                  : 'Enjoy All Features of Your Plan!'}
              </h3>
              <p className="text-xs text-[#A89D8D]">
                {isAr
                  ? `تمت ترقية مطعم «${restaurant.name}» إلى ${subscriptionCelebration.plan.nameAr} (${
                      subscriptionCelebration.cycle === 'annual' ? 'اشتراك سنوي — 365 يوماً' : 'اشتراك شهري — 30 يوماً'
                    }) مع إزالة حقوق المنصة فوراً.`
                  : `"${restaurant.nameEn}" is now active on ${subscriptionCelebration.plan.nameEn} (${subscriptionCelebration.cycle}). Branding removed immediately.`}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#191612] border border-[#D4AF6A]/40 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[11px] text-[#A89D8D]">
                  {isAr ? 'مدة الاشتراك النشطة الآن:' : 'Active Countdown:'}
                </div>
                <div className="text-base font-black text-[#D4AF6A] font-mono-tabular">
                  {isAr
                    ? `${subscriptionCelebration.daysRemaining} يوماً و ${subscriptionCelebration.hoursRemaining} ساعة`
                    : `${subscriptionCelebration.daysRemaining}d ${subscriptionCelebration.hoursRemaining}h remaining`}
                </div>
              </div>
              <span className="px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold">
                {isAr ? '✓ مفعّل وفوري' : '✓ Instant Active'}
              </span>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-[#E6DCCB]">
                {isAr ? 'المزايا المفتوحة لك الآن:' : 'Unlocked Features:'}
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#E6DCCB]">
                {(isAr
                  ? subscriptionCelebration.plan.featuresAr
                  : subscriptionCelebration.plan.featuresEn
                ).map((feat) => (
                  <li
                    key={feat}
                    className="flex items-start gap-1.5 bg-[#191612] border border-[#2D261E] rounded-xl p-2"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={() => setSubscriptionCelebration(null)}
              className="w-full py-3 rounded-xl bg-[#D4AF6A] text-[#090807] text-sm font-black hover:bg-[#E2C285] transition-colors"
            >
              {isAr ? 'ابدأ استخدام جميع المزايا الآن' : 'Start Using All Features'}
            </button>
          </div>
        </div>
      )}

      {/* Printable 80mm POS Thermal Receipt Modal */}
      <ThermalReceiptModal
        order={receiptOrder}
        restaurant={restaurant}
        categories={categories}
        menuItems={items}
        kitchenDepartments={kitchenDepartments}
        lang={lang}
        onClose={() => setReceiptOrder(null)}
      />
      {/* Owner Forgot / Change Cancellation PIN Modal (Old Code -> New Code) */}
      {forgotCancelCodeOpen && isOwner && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/80 p-3 sm:p-4 overflow-y-auto no-print">
          <form
            onSubmit={handleResetOrderCancellationCode}
            className="w-full max-w-sm bg-[#12100E] border border-[#D4AF6A]/55 rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl my-auto"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#D4AF6A]/15 border border-[#D4AF6A]/40 text-[#D4AF6A] text-[11px] font-bold">
                  <KeyRound className="w-3 h-3" />
                  <span>{isAr ? 'تغيير كود إلغاء الطلبات' : 'Change Cancellation PIN'}</span>
                </div>
                <h3 className="text-base font-extrabold text-[#F5EFE6]">
                  {isAr ? `إعادة تعيين كود الإلغاء لـ${biz.entitySingularAr}` : `Reset ${biz.entitySingularEn} Cancel PIN`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setForgotCancelCodeOpen(false)}
                className="p-1 text-[#A89D8D] hover:text-[#F5EFE6]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#A89D8D] leading-relaxed">
              {isAr
                ? 'أدخل الكود القديم (الافتراضي 0000 إذا لم تغيّره من قبل)، ثم أدخل الكود الجديد واضغط حفظ.'
                : 'Enter your old PIN (default 0000 if unchanged), then enter the new PIN and save.'}
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-[#E6DCCB] mb-1">
                  {isAr ? 'كود الإلغاء القديم' : 'Old Cancellation PIN'}
                </label>
                <div className="relative">
                  <input
                    id="reset-cancel-pin-old"
                    name="reset_cancel_pin_old"
                    type={showOldCancelCode ? 'text' : 'password'}
                    autoComplete="off"
                    dir="ltr"
                    required
                    maxLength={16}
                    value={oldCancelCodeInput}
                    onChange={(e) => setOldCancelCodeInput(e.target.value)}
                    placeholder="0000"
                    className="w-full bg-[#191612] border border-[#2D261E] rounded-xl ps-3 pe-9 py-2 text-xs font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowOldCancelCode((v) => !v)}
                    className="absolute inset-y-0 end-2.5 flex items-center text-[#A89D8D] hover:text-[#F5EFE6]"
                  >
                    {showOldCancelCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#E6DCCB] mb-1">
                  {isAr ? 'كود الإلغاء الجديد (3 خانات فأكثر)' : 'New Cancellation PIN (min 3 chars)'}
                </label>
                <div className="relative">
                  <input
                    id="reset-cancel-pin-new"
                    name="reset_cancel_pin_new"
                    type={showNewCancelCode ? 'text' : 'password'}
                    autoComplete="new-password"
                    dir="ltr"
                    required
                    minLength={3}
                    maxLength={16}
                    value={newCancelCodeInput}
                    onChange={(e) => setNewCancelCodeInput(e.target.value)}
                    placeholder="••••"
                    className="w-full bg-[#191612] border border-[#2D261E] rounded-xl ps-3 pe-9 py-2 text-xs font-mono-tabular text-[#D4AF6A] font-bold focus:outline-none focus:border-[#D4AF6A]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewCancelCode((v) => !v)}
                    className="absolute inset-y-0 end-2.5 flex items-center text-[#A89D8D] hover:text-[#F5EFE6]"
                  >
                    {showNewCancelCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            {resetCancelCodeError && (
              <div className="text-xs text-rose-300 font-semibold">{resetCancelCodeError}</div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={cancelCodeBusy}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#D4AF6A] hover:bg-[#E2C285] text-[#090807] text-xs font-extrabold disabled:opacity-50"
              >
                {cancelCodeBusy ? '...' : isAr ? 'حفظ الكود الجديد' : 'Save New PIN'}
              </button>
              <button
                type="button"
                onClick={() => setForgotCancelCodeOpen(false)}
                className="py-2.5 px-4 rounded-xl border border-[#2D261E] text-xs text-[#A89D8D] hover:text-[#F5EFE6]"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Order Cancellation PIN + Owner/Supervisor Authorizer Modal */}
      {cancelModalOrder && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/80 p-3 sm:p-4 overflow-y-auto no-print">
          <form
            onSubmit={handleConfirmCancelOrderWithPin}
            className="w-full max-w-sm bg-[#12100E] border border-rose-500/50 rounded-2xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-rose-950/70 border border-rose-500/40 text-rose-300 text-[11px] font-bold">
                  <Lock className="w-3 h-3" />
                  <span>{isAr ? 'تحقق وتوثيق قبل الإلغاء' : 'Cancellation Authorization'}</span>
                </div>
                <h3 className="text-base font-extrabold text-[#F5EFE6]">
                  {isAr
                    ? `إلغاء الطلب #${cancelModalOrder.orderNumber}`
                    : `Cancel Order #${cancelModalOrder.orderNumber}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCancelModalOrder(null)}
                className="p-1 text-[#A89D8D] hover:text-[#F5EFE6]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-2.5 rounded-xl bg-rose-950/40 border border-rose-500/35 text-[11px] text-rose-200 leading-relaxed">
              {isAr
                ? 'تنبيه هام: بمجرد إلغاء الطلب يُقفل نهائياً كطلب «ملغى» ولا يمكن لأي شخص تحويله إلى مكتمل أو تعديله لاحقاً.'
                : 'Notice: Cancelled orders are permanently locked and cannot be marked completed or edited later.'}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#F5EFE6]">
                {isAr
                  ? 'تم الإلغاء بمعرفة / علم (المالك أو المشرف) *'
                  : 'Authorized by (Owner or Supervisor) *'}
              </label>
              <select
                required
                value={cancelAuthorizerIdx}
                onChange={(e) => setCancelAuthorizerIdx(e.target.value)}
                className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#F5EFE6] focus:outline-none focus:border-rose-400"
              >
                {cancellationAuthorizers.map((authItem, idx) => (
                  <option key={`${authItem.role}-${authItem.name}`} value={String(idx)}>
                    {authItem.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#F5EFE6]">
                {isAr ? `كود إلغاء الطلبات لـ${biz.entitySingularAr} *` : `${biz.entitySingularEn} Cancellation Code *`}
              </label>
              <input
                type="password"
                dir="ltr"
                required
                autoFocus
                value={cancelPinInput}
                onChange={(e) => setCancelPinInput(e.target.value)}
                placeholder="••••"
                className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3.5 py-2.5 text-center text-sm font-mono-tabular tracking-widest text-[#F5EFE6] focus:outline-none focus:border-rose-400"
              />
            </div>

            {cancelPinError && (
              <div className="text-xs text-rose-300 font-semibold">{cancelPinError}</div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={cancelPinBusy}
                className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold disabled:opacity-50"
              >
                {cancelPinBusy ? '...' : isAr ? 'تأكيد الإلغاء النهائي' : 'Confirm Permanent Cancel'}
              </button>
              <button
                type="button"
                onClick={() => setCancelModalOrder(null)}
                className="py-2.5 px-4 rounded-xl border border-[#2D261E] text-xs text-[#A89D8D] hover:text-[#F5EFE6]"
              >
                {isAr ? 'تراجع' : 'Back'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Table Reservation Cancel Reason Modal */}
      {cancelResModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 no-print">
          <form
            onSubmit={handleConfirmCancelReservation}
            className="w-full max-w-sm bg-[#12100E] border border-[#2D261E] rounded-2xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-base font-extrabold text-[#F5EFE6]">
                {isAr
                  ? `إلغاء حجز طاولة ${cancelResModal.tableNumber}`
                  : `Cancel Table ${cancelResModal.tableNumber} Booking`}
              </h3>
              <button
                type="button"
                onClick={() => setCancelResModal(null)}
                className="p-1 text-[#A89D8D] hover:text-[#F5EFE6]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <textarea
              rows={3}
              value={cancelResReason}
              onChange={(e) => setCancelResReason(e.target.value)}
              placeholder={isAr ? 'سبب الإلغاء (اختياري، مثل: تعديل موعد)' : 'Cancellation reason (optional)'}
              className="w-full bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
            />

            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={cancelResBusy}
                className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold disabled:opacity-50"
              >
                {cancelResBusy ? '...' : isAr ? 'إلغاء الحجز وتحرير الطاولة' : 'Cancel Booking'}
              </button>
              <button
                type="button"
                onClick={() => setCancelResModal(null)}
                className="py-2.5 px-4 rounded-xl border border-[#2D261E] text-xs text-[#A89D8D] hover:text-[#F5EFE6]"
              >
                {isAr ? 'تراجع' : 'Back'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Upgrade Required Modal */}
      {upgradePrompt && canShowUpgrade && (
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

      {/* Explicit Confirmation Modal before Deleting any Category */}
      {confirmDeleteCat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 no-print">
          <div className="w-full max-w-md bg-[#12100E] border border-red-500/50 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-red-500/15 border border-red-500/40 text-red-300 text-[11px] font-bold">
                  {isAr ? 'تأكيد حذف القسم يدوياً' : 'Confirm Category Deletion'}
                </span>
                <h3 className="text-base font-extrabold text-[#F5EFE6]">
                  {isAr
                    ? `هل أنت متأكد من حذف قسم «${confirmDeleteCat.name}»؟`
                    : `Delete category "${confirmDeleteCat.nameEn || confirmDeleteCat.name}"?`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDeleteCat(null)}
                className="p-1 rounded-lg text-[#A89D8D] hover:text-[#F5EFE6]"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#E6DCCB] leading-relaxed">
              {isAr
                ? `يحتوي هذا القسم على (${
                    items.filter((it) => it.categoryId === confirmDeleteCat.id).length
                  }) صنف. لن يتم حذف أي قسم إلا عند الضغط على «نعم، احذف القسم نهائياً».`
                : `This category contains ${
                    items.filter((it) => it.categoryId === confirmDeleteCat.id).length
                  } dish(es). Nothing is deleted unless you confirm below.`}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={catBusy}
                onClick={() => executeDeleteCategory(confirmDeleteCat.id)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-red-600 text-white text-xs font-extrabold hover:bg-red-500 disabled:opacity-50"
              >
                {catBusy
                  ? '...'
                  : isAr
                  ? 'نعم، احذف القسم نهائياً'
                  : 'Yes, Delete Permanently'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteCat(null)}
                className="py-2.5 px-4 rounded-xl border border-[#2D261E] text-xs font-semibold text-[#A89D8D] hover:text-[#F5EFE6]"
              >
                {isAr ? 'إلغاء والاحتفاظ بالقسم' : 'Keep Category'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Explicit Confirmation Modal before Deleting any Dish */}
      {confirmDeleteItemTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 no-print">
          <div className="w-full max-w-md bg-[#12100E] border border-red-500/50 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-red-500/15 border border-red-500/40 text-red-300 text-[11px] font-bold">
                  {isAr ? 'تأكيد حذف الصنف يدوياً' : 'Confirm Dish Deletion'}
                </span>
                <h3 className="text-base font-extrabold text-[#F5EFE6]">
                  {isAr
                    ? `هل تريد حذف صنف «${confirmDeleteItemTarget.name}»؟`
                    : `Delete dish "${confirmDeleteItemTarget.nameEn || confirmDeleteItemTarget.name}"?`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDeleteItemTarget(null)}
                className="p-1 rounded-lg text-[#A89D8D] hover:text-[#F5EFE6]"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#E6DCCB] leading-relaxed">
              {isAr
                ? 'لضمان عدم ضياع أي صنف بالخطأ، لن يُحذف هذا الصنف إلا بعد تأكيدك هنا.'
                : `To prevent accidental loss, this ${biz.isFoodBusiness ? 'dish' : 'item'} will only be deleted after your confirmation.`}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleDeleteItem(confirmDeleteItemTarget.id)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-red-600 text-white text-xs font-extrabold hover:bg-red-500"
              >
                {isAr ? 'نعم، احذف الصنف' : 'Yes, Delete Dish'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteItemTarget(null)}
                className="py-2.5 px-4 rounded-xl border border-[#2D261E] text-xs font-semibold text-[#A89D8D] hover:text-[#F5EFE6]"
              >
                {isAr ? 'إلغاء والاحتفاظ بالصنف' : 'Keep Dish'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
