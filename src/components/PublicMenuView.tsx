import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Banknote,
  BellRing,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  FileDown,
  Flame,
  HelpCircle,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  QrCode,
  Search,
  Send,
  ShoppingBag,
  ShoppingCart,
  Star,
  Timer,
  Trash2,
  Truck,
  Users,
  UtensilsCrossed,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  fetchPublicMenu,
  fetchPublicOrderStatus,
  lookupPublicOrder,
  remindPublicOrder,
  submitCustomerOrder,
  submitPublicFoodQuestion,
  submitPublicReview,
  submitTableReservation,
} from '../lib/api';
import { downloadReservationPdf } from '../lib/pdfExport';
import { getBusinessLocale } from '../lib/businessLabels';
import { FREE_TRIAL_LIMITS } from '../types';
import type {
  AccentTheme,
  CustomerOrder,
  CustomerReview,
  FoodFaqItem,
  FulfillmentType,
  Language,
  MenuCategory,
  MenuItem,
  PaymentMethod,
  Restaurant,
  RestaurantTable,
  TableReservation,
  TableType,
} from '../types';
import { CountryCodePicker } from './CountryCodePicker';
import { DeliveryMapPicker } from './DeliveryMapPicker';
import { DeliveryTrackingView, formatElapsedArabic } from './DeliveryTrackingView';
import { ThermalReceiptModal } from './ThermalReceiptModal';
import { TableGlyphSvg } from './FloorPlanBoard';
import tableIndoorImg from '../assets/images/table_indoor_lounge_1795740923553.jpg';
import tableFamilyImg from '../assets/images/table_family_dining_1795740924036.jpg';
import tableOutdoorImg from '../assets/images/table_outdoor_terrace_1795740924377.jpg';
import tableVipImg from '../assets/images/table_vip_royal_1795740924586.jpg';

interface PublicMenuViewProps {
  slug: string;
  tableParam?: string;
  lang: Language;
  googleMapsApiKey?: string;
  onToggleLang: () => void;
}

const ACCENT_MAP: Record<AccentTheme, { primary: string; border: string; text: string; bgSoft: string }> = {
  gold: {
    primary: 'bg-[#D4AF6A] text-[#090807] hover:bg-[#E2C285]',
    border: 'border-[#D4AF6A]/45',
    text: 'text-[#D4AF6A]',
    bgSoft: 'bg-[#D4AF6A]/15 text-[#D4AF6A]',
  },
  emerald: {
    primary: 'bg-[#0F5132] text-white hover:bg-[#146C43]',
    border: 'border-emerald-500/45',
    text: 'text-emerald-500',
    bgSoft: 'bg-emerald-500/15 text-emerald-500',
  },
  ruby: {
    primary: 'bg-rose-600 text-white hover:bg-rose-500',
    border: 'border-rose-500/45',
    text: 'text-rose-500',
    bgSoft: 'bg-rose-500/15 text-rose-500',
  },
  ivory: {
    primary: 'bg-[#F5EFE6] text-[#090807] hover:bg-white',
    border: 'border-[#D4AF6A]/45',
    text: 'text-[#B8860B]',
    bgSoft: 'bg-[#D4AF6A]/20 text-[#9A7B38]',
  },
};

const TABLE_TYPE_LABELS: Record<TableType, { ar: string; en: string }> = {
  indoor: { ar: 'صالة داخلية', en: 'Indoor' },
  family: { ar: 'عائلات', en: 'Family' },
  outdoor: { ar: 'تراس خارجي', en: 'Outdoor' },
  vip: { ar: 'VIP خاصة', en: 'VIP Lounge' },
};

const DEFAULT_TABLE_IMAGES: Record<TableType, string> = {
  indoor: tableIndoorImg,
  family: tableFamilyImg,
  outdoor: tableOutdoorImg,
  vip: tableVipImg,
};

function isLightHexColor(hex?: string): boolean {
  if (!hex || !/^#[0-9A-Fa-f]{6}$/.test(hex)) return false;
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.56;
}

function cleanPhoneForWa(phone?: string): string {
  return (phone || '').replace(/[^\d]/g, '');
}

function getItemImages(item: MenuItem): string[] {
  if (Array.isArray(item.imageUrls) && item.imageUrls.length > 0) {
    const clean = item.imageUrls.filter((u) => typeof u === 'string' && u.trim().length > 0);
    if (clean.length > 0) return clean;
  }
  return item.imageUrl ? [item.imageUrl] : [];
}

function addMinutesToClock(timeStr: string, minutesToAdd: number): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(timeStr.trim());
  if (!m) return '21:30';
  const total = ((Number(m[1]) * 60 + Number(m[2]) + minutesToAdd) % (24 * 60) + 24 * 60) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function diffClockMinutes(startStr: string, endStr: string): number {
  const s = /^(\d{1,2}):(\d{2})$/.exec(startStr.trim());
  const e = /^(\d{1,2}):(\d{2})$/.exec(endStr.trim());
  if (!s || !e) return 90;
  const sM = Number(s[1]) * 60 + Number(s[2]);
  let eM = Number(e[1]) * 60 + Number(e[2]);
  if (eM <= sM) eM += 24 * 60;
  return Math.max(30, Math.min(360, eM - sM));
}

function OrnateNewSeal({ size = 48 }: { size?: number }) {
  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0 select-none drop-shadow-[0_4px_10px_rgba(185,28,28,0.55)]"
      style={{ width: size, height: size }}
      aria-label="NEW"
    >
      <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
        <defs>
          <radialGradient id="mpRedSealGrad" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#EF4444" />
            <stop offset="65%" stopColor="#DC2626" />
            <stop offset="100%" stopColor="#991B1B" />
          </radialGradient>
        </defs>
        {/* Scalloped 16-point rosette */}
        <path
          d="M32 2 L36.6 6.4 L42.8 4.4 L45.3 10.3 L51.7 10.9 L51.8 17.3 L57.5 20.4 L55.1 26.3 L59.1 31.3 L54.6 36.2 L56.4 42.5 L50.4 44.8 L49.6 51.2 L43.2 51.1 L40 56.7 L34.1 54.1 L29 58 L24.2 53.5 L18 55.4 L15.6 49.4 L9.2 48.8 L9.1 42.4 L3.5 39.2 L6 33.3 L2 28.2 L6.5 23.4 L4.8 17.1 L10.8 14.8 L11.7 8.4 L18.1 8.5 L21.4 3 L27.3 5.7 Z"
          fill="url(#mpRedSealGrad)"
          stroke="#FCA5A5"
          strokeWidth="1.3"
        />
        <circle
          cx="32"
          cy="30"
          r="19.5"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.72"
          strokeWidth="1.2"
          strokeDasharray="2.5 2"
        />
        <circle cx="32" cy="30" r="16.5" fill="none" stroke="#FEE2E2" strokeOpacity="0.35" strokeWidth="0.8" />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[10px] font-black tracking-wider text-white pb-0.5">
        NEW
      </span>
    </div>
  );
}

function DishPhotoGallery({
  item,
  isLight,
  alt,
  failed,
  onFail,
  onZoom,
}: {
  item: MenuItem;
  isLight: boolean;
  alt: string;
  failed: boolean;
  onFail: () => void;
  onZoom: () => void;
}) {
  const images = getItemImages(item);
  const [slideIdx, setSlideIdx] = useState(0);

  useEffect(() => {
    setSlideIdx(0);
  }, [item.id, images.length]);

  useEffect(() => {
    if (images.length <= 1) return;
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % images.length);
    }, 3200);
    return () => clearInterval(timer);
  }, [images.length]);

  const currentSrc = images[slideIdx % Math.max(1, images.length)] || '';

  return (
    <button
      type="button"
      onClick={onZoom}
      aria-label={alt}
      className={`group relative w-full sm:w-36 h-40 sm:h-32 rounded-xl overflow-hidden shrink-0 cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A] ${
        isLight ? 'bg-neutral-100' : 'bg-[#191612]'
      }`}
    >
      {!failed && currentSrc ? (
        <>
          {images.map((src, idx) => (
            <img
              key={`${item.id}_img_${idx}`}
              src={src}
              alt={alt}
              referrerPolicy="no-referrer"
              onError={idx === slideIdx ? onFail : undefined}
              className={`absolute inset-0 w-full h-full object-cover animate-dish-alive transition-opacity duration-700 ${
                idx === slideIdx ? 'opacity-100 z-0' : 'opacity-0 pointer-events-none'
              }`}
            />
          ))}
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-60 group-hover:opacity-80 transition-opacity z-10" />
          <span className="absolute bottom-2 left-2 z-20 p-1 rounded-md bg-black/60 text-white opacity-80 group-hover:opacity-100 transition-opacity">
            <ZoomIn className="w-3.5 h-3.5" />
          </span>
        </>
      ) : (
        <div className="w-full h-full flex items-center justify-center text-[#8E8272]">
          <UtensilsCrossed className="w-6 h-6" />
        </div>
      )}

      {item.isNew && (
        <div className="absolute top-1.5 right-1.5 z-20">
          <OrnateNewSeal size={42} />
        </div>
      )}

      {images.length > 1 && (
        <div className="absolute bottom-2 right-2 z-20 flex items-center gap-1 bg-black/55 backdrop-blur-xs px-1.5 py-0.5 rounded-full">
          {images.map((_, idx) => (
            <span
              key={idx}
              className={`h-1.5 rounded-full transition-all ${
                idx === slideIdx ? 'w-3 bg-[#D4AF6A]' : 'w-1.5 bg-white/50'
              }`}
            />
          ))}
        </div>
      )}
    </button>
  );
}

export function PublicMenuView({
  slug,
  tableParam,
  lang,
  googleMapsApiKey,
  onToggleLang,
}: PublicMenuViewProps) {
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [reviews, setReviews] = useState<CustomerReview[]>([]);
  const [foodFaqs, setFoodFaqs] = useState<FoodFaqItem[]>([]);
  const [menuLimited, setMenuLimited] = useState(false);
  const [hiddenCategoriesCount, setHiddenCategoriesCount] = useState(0);
  const [hiddenItemsCount, setHiddenItemsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [menuQrDataUrl, setMenuQrDataUrl] = useState('');
  const [copiedMenuLink, setCopiedMenuLink] = useState(false);

  // Customer Reviews & Food FAQs interactive form state
  const [reviewName, setReviewName] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [reviewSuccess, setReviewSuccess] = useState('');

  const [openFaqId, setOpenFaqId] = useState<string | null>(null);
  const [questionName, setQuestionName] = useState('');
  const [questionText, setQuestionText] = useState('');
  const [questionBusy, setQuestionBusy] = useState(false);
  const [questionError, setQuestionError] = useState('');
  const [questionSuccess, setQuestionSuccess] = useState('');

  const [sectionMode, setSectionMode] = useState<'menu' | 'tables'>('menu');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [cartPulse, setCartPulse] = useState(false);
  const [cartToast, setCartToast] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [inspectedItem, setInspectedItem] = useState<MenuItem | null>(null);
  const [lightboxSlide, setLightboxSlide] = useState(0);

  // Order Checkout Modal State
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [fulfillmentType, setFulfillmentType] = useState<FulfillmentType>(
    tableParam ? 'dine_in' : 'pickup'
  );
  const [orderName, setOrderName] = useState('');
  const [orderDial, setOrderDial] = useState('+971');
  const [orderPhone, setOrderPhone] = useState('');
  const [orderTableNum, setOrderTableNum] = useState(tableParam || '01');
  const [deliveryLocation, setDeliveryLocation] = useState('');
  const [buildingName, setBuildingName] = useState('');
  const [floorNumber, setFloorNumber] = useState('');
  const [apartmentNumber, setApartmentNumber] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [deliveryLat, setDeliveryLat] = useState<number | null>(null);
  const [deliveryLng, setDeliveryLng] = useState<number | null>(null);
  const [gpsError, setGpsError] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [orderError, setOrderError] = useState('');
  const [completedOrder, setCompletedOrder] = useState<CustomerOrder | null>(null);

  // Saved Customer Orders & Live Tracking State
  const [savedOrders, setSavedOrders] = useState<CustomerOrder[]>(() => {
    try {
      const raw = window.localStorage.getItem(`menuplus_orders_${slug}`);
      return raw ? (JSON.parse(raw) as CustomerOrder[]) : [];
    } catch {
      return [];
    }
  });
  const [myOrdersOpen, setMyOrdersOpen] = useState(false);
  const [trackingOrder, setTrackingOrder] = useState<CustomerOrder | null>(null);
  const [lookupOrderNumber, setLookupOrderNumber] = useState('');
  const [lookupPhone, setLookupPhone] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [nowTickMs, setNowTickMs] = useState<number>(() => Date.now());
  const [drawerRemindMsg, setDrawerRemindMsg] = useState('');

  // Table Reservation Form State
  const [selectedTableId, setSelectedTableId] = useState<string>('');
  const [resName, setResName] = useState('');
  const [resDial, setResDial] = useState('+971');
  const [resPhone, setResPhone] = useState('');
  const [resDate, setResDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [resTime, setResTime] = useState('20:00');
  const [resEndTime, setResEndTime] = useState('21:30');
  const [resDuration, setResDuration] = useState<number>(90);
  const [resNotes, setResNotes] = useState('');
  const [resSubmitting, setResSubmitting] = useState(false);
  const [resError, setResError] = useState('');
  const [confirmedReservation, setConfirmedReservation] = useState<TableReservation | null>(null);

  const combineDialAndPhone = (dial: string, num: string) => {
    const clean = num.trim();
    if (!clean) return '';
    return clean.startsWith('+') ? clean : `${dial} ${clean.replace(/^0+/, '')}`;
  };

  const upsertSavedOrder = (nextOrder: CustomerOrder) => {
    setSavedOrders((prev) => {
      const filtered = prev.filter((o) => o.id !== nextOrder.id);
      const next = [nextOrder, ...filtered].slice(0, 12);
      try {
        window.localStorage.setItem(`menuplus_orders_${slug}`, JSON.stringify(next));
      } catch {
        // Ignore storage quota restrictions
      }
      return next;
    });
  };

  useEffect(() => {
    if (!myOrdersOpen && sectionMode !== 'tables') return;
    const t = window.setInterval(() => setNowTickMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [myOrdersOpen, sectionMode]);

  useEffect(() => {
    if (!myOrdersOpen || savedOrders.length === 0) return;
    let active = true;
    const refreshSaved = async () => {
      for (const ord of savedOrders.slice(0, 5)) {
        if (ord.status === 'completed' || ord.status === 'cancelled') continue;
        try {
          const res = await fetchPublicOrderStatus(slug, ord.id);
          if (active && res.order) {
            upsertSavedOrder(res.order);
          }
        } catch {
          // Ignore transient polling error
        }
      }
    };
    refreshSaved();
    const timer = window.setInterval(refreshSaved, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [myOrdersOpen, slug]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetchPublicMenu(slug)
      .then((res) => {
        if (!active) return;
        setRestaurant(res.restaurant);
        setCategories(res.categories);
        setItems(res.items);
        setTables(res.tables || []);
        setReviews(res.reviews || []);
        setFoodFaqs(res.foodFaqs || []);
        if (res.foodFaqs && res.foodFaqs.length > 0) {
          setOpenFaqId((prev) => prev || res.foodFaqs![0].id);
        }
        setMenuLimited(Boolean(res.menuLimited));
        setHiddenCategoriesCount(Number(res.hiddenCategoriesCount) || 0);
        setHiddenItemsCount(Number(res.hiddenItemsCount) || 0);
        if (res.menuLimited) {
          setSectionMode('menu');
        }
        // Choose an allowed default fulfillment type
        if (!tableParam) {
          if (res.restaurant.allowPickup !== false) setFulfillmentType('pickup');
          else if (res.restaurant.allowDelivery !== false) setFulfillmentType('delivery');
          else if (res.restaurant.allowDineIn !== false) setFulfillmentType('dine_in');
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'تعذر تحميل المنيو.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug, tableParam]);

  const isAr = lang === 'ar';
  const theme = ACCENT_MAP[restaurant?.accentTheme || 'gold'];
  const bgHex = restaurant?.menuBgColor || '#090807';
  const isLight = isLightHexColor(bgHex);
  const customTextStyle = restaurant?.menuTextColor ? { color: restaurant.menuTextColor } : undefined;
  const customPriceStyle = restaurant?.menuPriceColor ? { color: restaurant.menuPriceColor } : undefined;
  const customDescStyle = restaurant?.menuDescColor ? { color: restaurant.menuDescColor } : undefined;

  const surfaceCard = isLight
    ? 'bg-white/95 border-neutral-200 text-neutral-900 shadow-sm'
    : 'bg-[#12100E]/95 border-[#29231B] text-[#F5EFE6]';
  const subText = isLight ? 'text-neutral-600' : 'text-[#A89D8D]';
  const borderLine = isLight ? 'border-neutral-200' : 'border-[#29231B]';
  const topBarClass = isLight ? 'bg-white/90 border-neutral-200' : 'bg-[#0E0C0A]/90 border-[#29231B]';
  const inputSurface = isLight
    ? 'bg-white border-neutral-300 text-neutral-900'
    : 'bg-[#12100E] border-[#29231B] text-[#F5EFE6]';

  const publicMenuUrl =
    typeof window !== 'undefined' && restaurant?.slug
      ? `${window.location.origin}/${encodeURIComponent(restaurant.slug)}`
      : '';

  useEffect(() => {
    if (!publicMenuUrl) {
      setMenuQrDataUrl('');
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(publicMenuUrl, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#090807', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setMenuQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setMenuQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [publicMenuUrl]);

  const sortedCategories = useMemo(
    () =>
      [...categories].sort((a, b) => {
        const diff = (a.sortOrder || 0) - (b.sortOrder || 0);
        if (diff !== 0) return diff;
        return a.name.localeCompare(b.name);
      }),
    [categories]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const orderIndex = new Map(sortedCategories.map((c, idx) => [c.id, idx]));
    return items
      .filter((item) => {
        if (selectedCategory !== 'all' && item.categoryId !== selectedCategory) return false;
        if (!q) return true;
        return (
          item.name.toLowerCase().includes(q) ||
          item.nameEn.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          (item.descriptionEn || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const oa = orderIndex.get(a.categoryId) ?? 999999;
        const ob = orderIndex.get(b.categoryId) ?? 999999;
        if (oa !== ob) return oa - ob;
        const sa = typeof a.sortOrder === 'number' && Number.isFinite(a.sortOrder) ? a.sortOrder : 999999;
        const sb = typeof b.sortOrder === 'number' && Number.isFinite(b.sortOrder) ? b.sortOrder : 999999;
        if (sa !== sb) return sa - sb;
        return (a.createdAt || '').localeCompare(b.createdAt || '');
      });
  }, [items, sortedCategories, selectedCategory, search]);

  const cartSummary = useMemo(() => {
    let count = 0;
    let total = 0;
    const payloadItems: { itemId: string; quantity: number }[] = [];
    for (const item of items) {
      const qty = cart[item.id] || 0;
      if (qty > 0) {
        count += qty;
        total += item.discountedPrice * qty;
        payloadItems.push({ itemId: item.id, quantity: qty });
      }
    }
    return { count, total, payloadItems };
  }, [cart, items]);

  const configuredDeliveryFee =
    typeof restaurant?.deliveryFee === 'number' &&
    Number.isFinite(restaurant.deliveryFee) &&
    restaurant.deliveryFee > 0
      ? Number(restaurant.deliveryFee.toFixed(2))
      : 0;
  const isDeliveryFeeActive =
    fulfillmentType === 'delivery' && !restaurant?.freeDelivery && configuredDeliveryFee > 0;
  const activeDeliveryFee = isDeliveryFeeActive ? configuredDeliveryFee : 0;
  const checkoutTotal = Number((cartSummary.total + activeDeliveryFee).toFixed(2));

  const adjustCart = (id: string, delta: number) => {
    setCart((prev) => {
      const next = Math.max(0, (prev[id] || 0) + delta);
      if (next === 0) {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      return { ...prev, [id]: next };
    });
    if (delta > 0) {
      setCartPulse(true);
      const found = items.find((it) => it.id === id);
      if (found) {
        setCartToast(isAr ? `تمت إضافة «${found.name}» إلى السلة` : `Added "${found.nameEn || found.name}" to cart`);
      }
      window.setTimeout(() => setCartPulse(false), 450);
    }
  };

  const removeFromCart = (id: string) => {
    setCart((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
  };

  useEffect(() => {
    if (!cartToast) return;
    const t = window.setTimeout(() => setCartToast(null), 2400);
    return () => window.clearTimeout(t);
  }, [cartToast]);

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurant || cartSummary.payloadItems.length === 0) return;
    setOrderError('');
    setOrderSubmitting(true);
    try {
      const res = await submitCustomerOrder(restaurant.slug, {
        fulfillmentType,
        customerName: orderName.trim(),
        customerPhone: combineDialAndPhone(orderDial, orderPhone),
        tableNumber: fulfillmentType === 'dine_in' ? orderTableNum.trim() : undefined,
        deliveryLocation: fulfillmentType === 'delivery' ? deliveryLocation.trim() : undefined,
        buildingName: fulfillmentType === 'delivery' ? buildingName.trim() : undefined,
        floorNumber: fulfillmentType === 'delivery' ? floorNumber.trim() || undefined : undefined,
        apartmentNumber:
          fulfillmentType === 'delivery' ? apartmentNumber.trim() || undefined : undefined,
        paymentMethod,
        deliveryLat: fulfillmentType === 'delivery' && deliveryLat !== null ? deliveryLat : undefined,
        deliveryLng: fulfillmentType === 'delivery' && deliveryLng !== null ? deliveryLng : undefined,
        deliveryNotes: deliveryNotes.trim() || undefined,
        items: cartSummary.payloadItems,
      });
      setCart({});
      setFloorNumber('');
      setApartmentNumber('');
      setPaymentMethod('cash');
      setCheckoutOpen(false);
      upsertSavedOrder(res.order);
      setCompletedOrder(res.order);
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : 'تعذر إرسال الطلب.');
    } finally {
      setOrderSubmitting(false);
    }
  };

  const handleLookupOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurant) return;
    setLookupError('');
    if (!lookupOrderNumber.trim() || lookupPhone.trim().length < 5) {
      setLookupError(
        isAr
          ? 'يرجى إدخال رقم الطلب ورقم الهاتف المسجل في الطلب لحماية خصوصيتك.'
          : 'Please enter both your order number and the phone number used on the order.'
      );
      return;
    }
    setLookupLoading(true);
    try {
      const res = await lookupPublicOrder(restaurant.slug, lookupOrderNumber, lookupPhone);
      upsertSavedOrder(res.order);
      setTrackingOrder(res.order);
      setMyOrdersOpen(false);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'تعذر العثور على الطلب.');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleQuickRemind = async (ord: CustomerOrder) => {
    if (!restaurant) return;
    setDrawerRemindMsg('');
    try {
      const res = await remindPublicOrder(restaurant.slug, ord.id, { phone: ord.customerPhone });
      upsertSavedOrder(res.order);
      const b = getBusinessLocale(restaurant.businessType);
      setDrawerRemindMsg(
        isAr
          ? `${b.publicReminderSentAr} (#${ord.orderNumber})`
          : `${b.publicReminderSentEn} (#${ord.orderNumber})`
      );
    } catch (err) {
      setDrawerRemindMsg(err instanceof Error ? err.message : 'تعذر إرسال التذكير.');
    }
  };

  const handleReserveTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurant || !selectedTableId) return;
    setResError('');
    setResSubmitting(true);
    try {
      const effectiveDuration = diffClockMinutes(resTime, resEndTime);
      const res = await submitTableReservation(restaurant.slug, {
        tableId: selectedTableId,
        customerName: resName.trim(),
        customerPhone: combineDialAndPhone(resDial, resPhone),
        date: resDate,
        time: resTime,
        endTime: resEndTime,
        durationMinutes: effectiveDuration,
        notes: resNotes.trim(),
      });
      setConfirmedReservation(res.reservation);
      setTables((prev) =>
        prev.map((t) =>
          t.id === selectedTableId
            ? {
                ...t,
                status: 'reserved',
                activeReservationEndsAt: res.reservation.endsAt,
                activeReservationTime: res.reservation.time,
                activeReservationEndTime: res.reservation.endTime || resEndTime,
              }
            : t
        )
      );
      setSelectedTableId('');
    } catch (err) {
      setResError(err instanceof Error ? err.message : 'تعذر إتمام الحجز.');
    } finally {
      setResSubmitting(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurant) return;
    setReviewError('');
    setReviewSuccess('');
    setReviewBusy(true);
    try {
      const res = await submitPublicReview(restaurant.slug, {
        customerName: reviewName.trim(),
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      setReviews((prev) => [res.review, ...prev]);
      setReviewName('');
      setReviewRating(5);
      setReviewComment('');
      const b = getBusinessLocale(restaurant.businessType);
      setReviewSuccess(isAr ? b.publicReviewSuccessAr : b.publicReviewSuccessEn);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'تعذر إرسال التقييم.');
    } finally {
      setReviewBusy(false);
    }
  };

  const handleSubmitFoodQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurant) return;
    setQuestionError('');
    setQuestionSuccess('');
    setQuestionBusy(true);
    try {
      await submitPublicFoodQuestion(restaurant.slug, {
        customerName: questionName.trim(),
        question: questionText.trim(),
      });
      setQuestionName('');
      setQuestionText('');
      const b = getBusinessLocale(restaurant.businessType);
      setQuestionSuccess(isAr ? b.publicAskSuccessAr : b.publicAskSuccessEn);
    } catch (err) {
      setQuestionError(err instanceof Error ? err.message : 'تعذر إرسال السؤال.');
    } finally {
      setQuestionBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#090807] flex items-center justify-center text-[#D4AF6A] text-sm">
        {isAr ? 'جاري تحميل القائمة الرقمية...' : 'Loading digital menu...'}
      </div>
    );
  }

  if (error || !restaurant) {
    return (
      <div className="min-h-screen bg-[#090807] flex flex-col items-center justify-center p-6 text-center space-y-3">
        <ShoppingBag className="w-9 h-9 text-[#D4AF6A]/70" />
        <p className="text-lg text-[#F5EFE6]">{error || (isAr ? 'الصفحة غير متوفرة حالياً' : 'Catalog not found')}</p>
        <p className="text-xs text-[#A89D8D]">
          {isAr
            ? 'يرجى التأكد من الرابط أو مسح رمز QR مرة أخرى.'
            : 'Please check the link or scan the QR code again.'}
        </p>
      </div>
    );
  }

  const biz = getBusinessLocale(restaurant.businessType);
  const chosenTable = tables.find((t) => t.id === selectedTableId) || null;
  const waDigits = cleanPhoneForWa(restaurant.whatsappNumber || restaurant.phone);
  const social = restaurant.socialLinks || {};
  const restaurantMapHref =
    restaurant.googleMapsUrl ||
    (restaurant.locationLat !== undefined && restaurant.locationLng !== undefined
      ? `https://www.google.com/maps?q=${restaurant.locationLat},${restaurant.locationLng}`
      : '');
  const hasAnySocial = Boolean(
    waDigits || social.telegram || social.facebook || social.instagram || social.tiktok || social.x || social.snapchat
  );
  const hasRestaurantInfoCard = Boolean(
    restaurant.aboutText ||
      restaurant.address ||
      restaurant.workingHours ||
      restaurant.phone ||
      restaurant.email ||
      restaurantMapHref ||
      hasAnySocial
  );
  const allowCustomerReviews = restaurant.allowCustomerReviews !== false;
  const allowFoodQuestions = restaurant.allowFoodQuestions !== false;
  const averageRating =
    reviews.length > 0
      ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
      : 0;

  const allowedFulfillmentOptions = [
    restaurant.allowPickup !== false && { id: 'pickup' as const, ar: biz.pickupLabelAr, en: biz.pickupLabelEn },
    restaurant.allowDelivery !== false && { id: 'delivery' as const, ar: biz.deliveryLabelAr, en: biz.deliveryLabelEn },
    restaurant.allowDineIn !== false &&
      biz.isFoodBusiness && { id: 'dine_in' as const, ar: biz.inBranchLabelAr, en: biz.inBranchLabelEn },
  ].filter(Boolean) as { id: FulfillmentType; ar: string; en: string }[];

  return (
    <div
      className={`min-h-screen pb-28 transition-colors overflow-x-hidden ${isLight ? 'text-neutral-900' : 'text-[#F5EFE6]'}`}
      style={{ backgroundColor: bgHex }}
    >
      {/* Top bar & order tracking */}
      <div className={`border-b backdrop-blur-sm no-print ${topBarClass}`}>
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className={`inline-flex items-center gap-2 text-xs font-bold truncate ${subText}`}>
            {biz.isFoodBusiness ? (
              <UtensilsCrossed className={`w-4 h-4 shrink-0 ${theme.text}`} />
            ) : (
              <ShoppingBag className={`w-4 h-4 shrink-0 ${theme.text}`} />
            )}
            <span className="truncate">{isAr ? restaurant.name : restaurant.nameEn || restaurant.name}</span>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="flex flex-col items-stretch gap-1.5">
              {!menuLimited && (
                <button
                  type="button"
                  onClick={() => setCartDrawerOpen(true)}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-extrabold transition-all whitespace-nowrap ${
                    cartPulse
                      ? 'scale-105 border-[#D4AF6A] bg-[#D4AF6A]/20'
                      : cartSummary.count > 0
                      ? 'border-[#D4AF6A]/65 bg-[#D4AF6A]/15'
                      : surfaceCard
                  } hover:border-[#D4AF6A]`}
                >
                  <ShoppingCart className={`w-3.5 h-3.5 ${theme.text}`} />
                  <span>{isAr ? 'سلة المنتجات' : 'Cart'}</span>
                  <span
                    className={`min-w-[18px] text-center px-1.5 py-0.2 rounded-full text-[10px] font-extrabold font-mono-tabular ${
                      cartSummary.count > 0
                        ? 'bg-[#D4AF6A] text-[#090807]'
                        : isLight
                        ? 'bg-neutral-200 text-neutral-700'
                        : 'bg-[#2D261E] text-[#E6DCCB]'
                    }`}
                  >
                    {cartSummary.count}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setDrawerRemindMsg('');
                  setLookupError('');
                  setMyOrdersOpen(true);
                }}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors whitespace-nowrap ${surfaceCard} hover:border-[#D4AF6A]`}
              >
                <Truck className={`w-3.5 h-3.5 ${theme.text}`} />
                <span>{isAr ? 'طلباتي وتتبع الطلب' : 'Track My Orders'}</span>
                {savedOrders.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-black text-[10px] font-extrabold font-mono-tabular">
                    {savedOrders.length}
                  </span>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleLang}
              className={`text-xs font-semibold hover:underline whitespace-nowrap ${theme.text}`}
            >
              {isAr ? 'English' : 'العربية'}
            </button>
          </div>
        </div>
      </div>

      {/* Restaurant Cover + Overlapping Logo Banner */}
      <header className={`max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-8 border-b no-print ${borderLine}`}>
        <div className="relative h-40 sm:h-56 w-full rounded-2xl overflow-hidden border border-[#D4AF6A]/25 mb-3">
          {restaurant.coverImageUrl ? (
            <img
              src={restaurant.coverImageUrl}
              alt={`${restaurant.name} Cover`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <div
              className="w-full h-full"
              style={{
                background: isLight
                  ? 'linear-gradient(135deg, #0B4F3C 0%, #1B6B52 55%, #D4AF6A 100%)'
                  : 'linear-gradient(135deg, #16120D 0%, #2B2114 55%, #0B4F3C 100%)',
              }}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        </div>

        <div className="flex flex-col sm:flex-row items-center sm:items-end justify-between gap-6 px-2 sm:px-4">
          <div className="flex flex-col sm:flex-row items-center sm:items-end gap-4 sm:gap-5 text-center sm:text-start">
            <img
              src={restaurant.logoUrl || '/assets/aistudio/1795612252867_04bc7e00.jpg'}
              alt={restaurant.name}
              referrerPolicy="no-referrer"
              style={{ borderColor: bgHex }}
              className="w-24 h-24 rounded-2xl object-cover border-4 -mt-12 sm:-mt-14 relative z-10 shadow-xl shrink-0 bg-[#12100E]"
            />
            <div className="space-y-1.5 pt-1">
              <div className={`flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs ${subText}`} style={customDescStyle}>
                <span>{biz.publicHeaderBadgeEn}</span>
                {tableParam && biz.isFoodBusiness && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className={`font-semibold ${theme.text}`} style={customPriceStyle}>
                      {isAr ? `طاولة ${tableParam}` : `Table ${tableParam}`}
                    </span>
                  </>
                )}
              </div>
              <h1 className="text-3xl font-bold" style={customTextStyle}>
                {isAr ? restaurant.name : restaurant.nameEn}
              </h1>
              {restaurant.tagline && (
                <p className={`text-sm max-w-2xl ${subText}`} style={customDescStyle}>
                  {restaurant.tagline}
                </p>
              )}
              {restaurant.workingHours && (
                <p className={`text-xs flex items-center justify-center sm:justify-start gap-1.5 ${subText}`} style={customDescStyle}>
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>{restaurant.workingHours}</span>
                </p>
              )}
            </div>
          </div>

          {/* Primary Switch: Catalog/Menu vs Bookings (hidden when sector has no bookings) */}
          {!menuLimited && biz.showBookingsTab && (
            <div className={`inline-flex p-1 rounded-xl border shrink-0 ${surfaceCard}`}>
              <button
                type="button"
                onClick={() => setSectionMode('menu')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                  sectionMode === 'menu' ? theme.primary : `${subText} hover:opacity-80`
                }`}
              >
                {isAr ? biz.publicPrimarySwitchAr : biz.publicPrimarySwitchEn}
              </button>
              <button
                type="button"
                onClick={() => setSectionMode('tables')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                  sectionMode === 'tables' ? theme.primary : `${subText} hover:opacity-80`
                }`}
              >
                {isAr
                  ? `${biz.publicBookingSwitchAr} (${tables.filter((t) => t.status === 'available').length})`
                  : biz.publicBookingSwitchEn}
              </button>
            </div>
          )}
        </div>

        {/* Search & Category Tabs when in Menu mode */}
        {sectionMode === 'menu' && (
          <div className="mt-6 flex flex-col md:flex-row items-stretch md:items-center gap-4">
            <div className="relative md:w-72 shrink-0">
              <Search className={`w-4 h-4 absolute top-3 right-3 ${subText}`} />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isAr ? biz.publicSearchPlaceholderAr : biz.publicSearchPlaceholderEn}
                className={`w-full border rounded-lg pr-10 pl-3 py-2 text-sm focus:outline-none focus:border-[#D4AF6A] ${inputSurface}`}
              />
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  selectedCategory === 'all' ? theme.primary : `border ${surfaceCard}`
                }`}
              >
                {isAr ? 'الكل' : 'All'}
              </button>
              {sortedCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    selectedCategory === cat.id ? theme.primary : `border ${surfaceCard}`
                  }`}
                >
                  {isAr ? cat.name : cat.nameEn}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Main Viewport: Menu OR Table Reservation */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 no-print space-y-6">
        {menuLimited && (
          <div className={`p-4 rounded-xl border ${theme.border} text-xs leading-relaxed ${surfaceCard}`}>
            {isAr
              ? `تنبيه: انتهى اشتراك هذا المطعم مؤقتاً — يتم حالياً عرض حدود الباقة المجانية فقط (بحد أقصى ${FREE_TRIAL_LIMITS.maxCategories} أقسام و ${FREE_TRIAL_LIMITS.maxItems} صنفاً بالترتيب)${
                  hiddenCategoriesCount > 0 || hiddenItemsCount > 0
                    ? ` وإخفاء ${hiddenCategoriesCount} قسم و ${hiddenItemsCount} صنف إضافي`
                    : ''
                }، وتوقفت الطلبات والحجوزات مؤقتاً لحين تجديد الاشتراك.`
              : `Notice: This restaurant’s subscription has ended — only the free-tier allowance (up to ${FREE_TRIAL_LIMITS.maxCategories} categories and ${FREE_TRIAL_LIMITS.maxItems} dishes in order)${
                  hiddenCategoriesCount > 0 || hiddenItemsCount > 0
                    ? ` is visible (${hiddenCategoriesCount} extra categories & ${hiddenItemsCount} dishes hidden)`
                    : ''
                } while ordering and reservations are paused until renewal.`}
          </div>
        )}

        {sectionMode === 'menu' ? (
          filteredItems.length === 0 ? (
            <div className={`py-16 text-center border rounded-2xl space-y-2 ${surfaceCard}`}>
              <UtensilsCrossed className={`w-8 h-8 mx-auto ${subText}`} />
              <p className={`text-sm ${subText}`}>
                {isAr ? 'لا توجد أصناف مطابقة لبحثك حالياً.' : 'No dishes match your filter.'}
              </p>
            </div>
          ) : (
            <div className="space-y-7">
              {/* Auto-Animated Spotlight Strip for Newly Added & Featured Dishes */}
              {(() => {
                const spotlightPool = [...items]
                  .filter((it) => getItemImages(it).length > 0 && it.available)
                  .sort((a, b) => {
                    const scoreA = (a.isNew ? 4 : 0) + (a.featured ? 2 : 0);
                    const scoreB = (b.isNew ? 4 : 0) + (b.featured ? 2 : 0);
                    if (scoreB !== scoreA) return scoreB - scoreA;
                    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
                  })
                  .slice(0, 8);
                if (spotlightPool.length < 2) return null;
                return (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-xs font-extrabold tracking-wide ${theme.text}`}>
                        {isAr ? 'أحدث الأطباق والصور المتحركة' : 'Live Chef & Newly Added Dishes'}
                      </span>
                      <span className={`text-[11px] ${subText}`}>
                        {isAr ? 'تتحرك الصور تلقائياً · اضغط للمعاينة' : 'Continuous motion · Tap to inspect'}
                      </span>
                    </div>
                    <div
                      dir="ltr"
                      className={`marquee-wrapper relative overflow-hidden rounded-2xl border py-3 ${surfaceCard}`}
                    >
                      <div className="animate-marquee-track gap-3.5 px-2">
                        {[...spotlightPool, ...spotlightPool].map((sp, i) => {
                          const cover = getItemImages(sp)[0];
                          return (
                            <button
                              key={`${sp.id}_sp_${i}`}
                              type="button"
                              dir={isAr ? 'rtl' : 'ltr'}
                              onClick={() => {
                                setLightboxSlide(0);
                                setInspectedItem(sp);
                              }}
                              className={`w-52 shrink-0 text-start rounded-xl border overflow-hidden transition-all hover:border-[#D4AF6A] ${surfaceCard}`}
                            >
                              <div className="relative h-28 w-full overflow-hidden bg-black/30">
                                <img
                                  src={cover}
                                  alt={isAr ? sp.name : sp.nameEn}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover animate-dish-alive"
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                                {sp.isNew && (
                                  <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-black">
                                    NEW
                                  </span>
                                )}
                                <span className={`absolute bottom-2 left-2.5 text-xs font-mono-tabular font-extrabold text-[#D4AF6A]`}>
                                  {restaurant.currency}
                                  {sp.discountedPrice.toFixed(2)}
                                </span>
                              </div>
                              <div className="p-2.5">
                                <div className="text-xs font-bold truncate" style={customTextStyle}>
                                  {isAr ? sp.name : sp.nameEn}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })()}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredItems.map((item) => {
                const qty = cart[item.id] || 0;
                const hasDiscount = item.discountPercent > 0;
                const notes: string[] = [];
                if (item.featured) notes.push(isAr ? 'اختيار الشيف' : 'Chef Special');
                if (item.spicy) notes.push(isAr ? 'حار' : 'Spicy');
                if (item.vegetarian) notes.push(isAr ? 'نباتي' : 'Vegetarian');
                if (!item.available) notes.push(isAr ? 'غير متوفر حالياً' : 'Sold Out');

                return (
                  <article
                    key={item.id}
                    className={`flex flex-col sm:flex-row gap-4 p-4 rounded-xl border transition-colors ${surfaceCard} ${
                      !item.available ? 'opacity-60' : 'hover:border-[#D4AF6A]/60'
                    }`}
                  >
                    <DishPhotoGallery
                      item={item}
                      isLight={isLight}
                      alt={isAr ? item.name : item.nameEn}
                      failed={Boolean(failedImages[item.id])}
                      onFail={() => setFailedImages((p) => ({ ...p, [item.id]: true }))}
                      onZoom={() => {
                        setLightboxSlide(0);
                        setInspectedItem(item);
                      }}
                    />

                    <div className="flex-1 flex flex-col justify-between min-w-0">
                      <div>
                        {(notes.length > 0 || item.isNew) && (
                          <div className={`flex flex-wrap items-center gap-1.5 text-xs font-semibold mb-1 ${theme.text}`}>
                            {item.isNew && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-black tracking-wide">
                                NEW
                              </span>
                            )}
                            {notes.length > 0 && <span>{notes.join(' · ')}</span>}
                          </div>
                        )}
                        <h2 className="text-base font-bold" style={customTextStyle}>
                          {isAr ? item.name : item.nameEn}
                        </h2>
                        {(isAr ? item.description : item.descriptionEn || item.description) && (
                          <p className={`mt-1 text-xs leading-relaxed line-clamp-2 ${subText}`} style={customDescStyle}>
                            {isAr ? item.description : item.descriptionEn || item.description}
                          </p>
                        )}
                        {(item.calories || item.cookingMethod) && (
                          <div className={`mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] ${subText}`} style={customDescStyle}>
                            {typeof item.calories === 'number' && item.calories > 0 && (
                              <span className="inline-flex items-center gap-1 font-mono-tabular">
                                <Flame className={`w-3 h-3 ${theme.text}`} />
                                <span>
                                  {item.calories} {isAr ? 'سعرة حرارية' : 'kcal'}
                                </span>
                              </span>
                            )}
                            {item.cookingMethod && (
                              <span className="inline-flex items-center gap-1">
                                <UtensilsCrossed className="w-3 h-3 opacity-75" />
                                <span>
                                  {isAr
                                    ? `طريقة الطهي: ${item.cookingMethod}`
                                    : `Prep: ${item.cookingMethodEn || item.cookingMethod}`}
                                </span>
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div className={`mt-4 pt-3 border-t ${borderLine} flex items-center justify-between gap-3`}>
                        <div className="flex items-baseline gap-2 font-mono-tabular">
                          <span className={`text-base font-bold ${theme.text}`} style={customPriceStyle}>
                            {restaurant.currency}
                            {item.discountedPrice.toFixed(2)}
                          </span>
                          {hasDiscount && (
                            <>
                              <span className={`text-xs line-through ${subText}`} style={customDescStyle}>
                                {restaurant.currency}
                                {item.price.toFixed(2)}
                              </span>
                              <span className="text-xs font-semibold text-emerald-500">
                                -{item.discountPercent}%
                              </span>
                            </>
                          )}
                        </div>

                        {item.available && !menuLimited && (
                          <div className="flex items-center gap-1.5">
                            {qty > 0 ? (
                              <div
                                className={`flex items-center gap-2 border rounded-lg px-2 py-1 ${inputSurface}`}
                              >
                                <button
                                  type="button"
                                  onClick={() => adjustCart(item.id, -1)}
                                  aria-label="Decrease"
                                  className={`p-1 ${subText}`}
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="text-xs font-mono-tabular font-bold min-w-[16px] text-center">
                                  {qty}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => adjustCart(item.id, 1)}
                                  aria-label="Increase"
                                  className={`p-1 ${theme.text}`}
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => adjustCart(item.id, 1)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${theme.bgSoft}`}
                              >
                                {isAr ? 'أضف للطلب' : 'Add'}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
            </div>
          )
        ) : (
          /* TABLE RESERVATION VIEW */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-4">
              <div>
                <h2 className="text-xl font-bold">{isAr ? 'اختر طاولتك المفضلة' : 'Choose Your Preferred Table'}</h2>
                <p className={`text-xs mt-1 ${subText}`}>
                  {isAr
                    ? 'استعرض الطاولات المتاحة وعدد الكراسي ونوع الجلسة ثم أكمل الحجز.'
                    : 'Inspect chair capacity and seating zone before confirming your booking.'}
                </p>
              </div>

              {tables.length === 0 ? (
                <div className={`p-10 text-center rounded-xl border text-sm ${surfaceCard} ${subText}`}>
                  {isAr ? 'لم يضف المطعم طاولات للحجز بعد.' : 'No tables listed yet.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {tables.map((tbl) => {
                    const isAvailable = tbl.status === 'available';
                    const isSelected = selectedTableId === tbl.id;
                    const typeName = isAr
                      ? TABLE_TYPE_LABELS[tbl.tableType].ar
                      : TABLE_TYPE_LABELS[tbl.tableType].en;
                    const photoSrc = tbl.imageUrl || DEFAULT_TABLE_IMAGES[tbl.tableType] || tableIndoorImg;
                    return (
                      <button
                        key={tbl.id}
                        type="button"
                        disabled={!isAvailable}
                        onClick={() => setSelectedTableId(tbl.id)}
                        className={`group text-start rounded-2xl border overflow-hidden transition-all flex flex-col ${surfaceCard} ${
                          !isAvailable
                            ? 'opacity-80 border-red-500/55 cursor-not-allowed'
                            : isSelected
                            ? `${theme.border} ring-2 ring-[#D4AF6A] shadow-[0_14px_38px_rgba(212,175,106,0.22)] -translate-y-0.5`
                            : 'border-emerald-500/45 hover:border-emerald-400 hover:-translate-y-0.5'
                        }`}
                      >
                        <div className="relative h-40 w-full overflow-hidden bg-black/40">
                          <img
                            src={photoSrc}
                            alt={`${typeName} ${tbl.tableNumber}`}
                            className="w-full h-full object-cover animate-dish-alive"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />

                          {/* Auto-drawn floor plan glyph mini-badge */}
                          <div className="absolute bottom-2 left-2.5 scale-[0.42] origin-bottom-left pointer-events-none opacity-95">
                            <TableGlyphSvg
                              shape={tbl.shape || 'rectangle'}
                              chairs={tbl.chairs}
                              status={tbl.status}
                              label={tbl.tableNumber}
                              size="sm"
                            />
                          </div>

                          {/* Zone badge top-right */}
                          <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-sm border border-[#D4AF6A]/45 text-[11px] font-bold text-[#F5EFE6]">
                            {typeName}
                          </div>

                          {/* Availability badge top-left: Green = Available, Red = Occupied / Reserved */}
                          <div
                            className={`absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-extrabold backdrop-blur-sm border flex items-center gap-1.5 ${
                              isAvailable
                                ? 'bg-emerald-950/90 border-emerald-400/60 text-emerald-300'
                                : 'bg-red-950/90 border-red-400/60 text-red-200'
                            }`}
                          >
                            <span
                              className={`w-2 h-2 rounded-full ${
                                isAvailable ? 'bg-emerald-400' : 'bg-red-400'
                              }`}
                            />
                            {isAvailable
                              ? isAr
                                ? 'متاحة'
                                : 'Available'
                              : tbl.status === 'occupied'
                              ? isAr
                                ? 'مشغولة'
                                : 'Occupied'
                              : isAr
                              ? 'محجوزة'
                              : 'Reserved'}
                          </div>

                          {/* Table title overlay bottom */}
                          <div className="absolute bottom-3 inset-x-3.5 flex items-end justify-between gap-2 text-white">
                            <div>
                              <div className="text-lg font-extrabold tracking-tight">
                                {isAr ? `طاولة ${tbl.tableNumber}` : `Table ${tbl.tableNumber}`}
                              </div>
                            </div>
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/65 border border-white/15 text-xs font-mono-tabular font-bold text-[#D4AF6A]">
                              <Users className="w-3.5 h-3.5" />
                              <span>
                                {tbl.chairs} {isAr ? 'كراسي' : 'Seats'}
                              </span>
                            </span>
                          </div>
                        </div>

                        <div className="p-4 flex-1 flex items-center justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <p className={`text-xs leading-relaxed line-clamp-2 ${subText}`}>
                              {tbl.notes ||
                                (isAr
                                  ? 'جلسة مجهزة بعناية فاخرة وخدمة ضيافة مباشرة على الطاولة.'
                                  : 'Thoughtfully curated seating with direct table hospitality.')}
                            </p>
                            {!isAvailable && (tbl.activeReservationEndsAt || tbl.activeReservationEndTime) && (
                              (() => {
                                const leftMins = tbl.activeReservationEndsAt
                                  ? Math.max(
                                      0,
                                      Math.ceil(
                                        (new Date(tbl.activeReservationEndsAt).getTime() - nowTickMs) /
                                          60000
                                      )
                                    )
                                  : null;
                                return (
                                  <div className="text-[11px] font-bold text-amber-400 font-mono-tabular space-y-0.5">
                                    {tbl.activeReservationTime && tbl.activeReservationEndTime && (
                                      <div>
                                        {isAr
                                          ? `محجوزة من ${tbl.activeReservationTime} إلى ${tbl.activeReservationEndTime}`
                                          : `Booked ${tbl.activeReservationTime} → ${tbl.activeReservationEndTime}`}
                                      </div>
                                    )}
                                    {leftMins !== null && (
                                      <div>
                                        {leftMins > 0
                                          ? isAr
                                            ? `متبقي ${leftMins} دقيقة وتعود متاحة تلقائياً`
                                            : `Free in ${leftMins} min`
                                          : isAr
                                          ? 'تعود متاحة الآن تلقائياً'
                                          : 'Releasing now'}
                                      </div>
                                    )}
                                  </div>
                                );
                              })()
                            )}
                          </div>
                          {isAvailable && (
                            <span
                              className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold shrink-0 transition-colors ${
                                isSelected ? theme.primary : theme.bgSoft
                              }`}
                            >
                              {isSelected
                                ? isAr
                                  ? 'مختارة ✓'
                                  : 'Selected ✓'
                                : isAr
                                ? 'اختيار'
                                : 'Select'}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className={`lg:col-span-5 border rounded-2xl p-6 space-y-5 ${surfaceCard}`}>
              {confirmedReservation ? (
                <div className="py-6 text-center space-y-4">
                  <CheckCircle2 className={`w-12 h-12 mx-auto ${theme.text}`} />
                  <h3 className="text-xl font-bold">
                    {isAr ? 'تم تأكيد حجز الطاولة بنجاح!' : 'Table Reservation Confirmed!'}
                  </h3>
                  <div className={`p-4 rounded-xl border text-xs space-y-1.5 font-mono-tabular ${inputSurface}`}>
                    <div className={`font-bold text-sm ${theme.text}`}>
                      #{confirmedReservation.reservationCode}
                    </div>
                    <div>
                      {isAr ? 'طاولة' : 'Table'} {confirmedReservation.tableNumber} ·{' '}
                      {confirmedReservation.chairs} {isAr ? 'كراسي' : 'chairs'}
                    </div>
                    <div>
                      {confirmedReservation.date} · {confirmedReservation.time}
                      {confirmedReservation.endTime ? ` ← ${confirmedReservation.endTime}` : ''} ·{' '}
                      {confirmedReservation.durationMinutes || 90} {isAr ? 'دقيقة' : 'min'}
                    </div>
                  </div>
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => downloadReservationPdf(confirmedReservation, restaurant, lang)}
                      className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-xs font-bold ${theme.primary}`}
                    >
                      <FileDown className="w-4 h-4" />
                      <span>{isAr ? 'تحميل إيصال الحجز (PDF)' : 'Download Reservation PDF'}</span>
                    </button>
                    {waDigits && (
                      <a
                        href={`https://wa.me/${waDigits}?text=${encodeURIComponent(
                          isAr
                            ? `مرحباً ${restaurant.name}، لدي استفسار بخصوص حجز الطاولة رقم #${confirmedReservation.reservationCode}`
                            : `Hello ${restaurant.nameEn}, inquiring about reservation #${confirmedReservation.reservationCode}`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border text-xs font-semibold ${surfaceCard}`}
                      >
                        <MessageCircle className="w-4 h-4 text-emerald-500" />
                        <span>{isAr ? 'تواصل اختياري مع المطعم (واتساب)' : 'Optional Restaurant Chat (WhatsApp)'}</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setConfirmedReservation(null)}
                      className={`px-5 py-2 rounded-lg border text-xs font-semibold ${surfaceCard}`}
                    >
                      {isAr ? 'حجز طاولة أخرى' : 'Book Another Table'}
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleReserveTable} className="space-y-4">
                  <div>
                    <h3 className="text-lg font-bold">{isAr ? 'تأكيد حجز الطاولة' : 'Confirm Table Booking'}</h3>
                    <p className={`text-xs mt-1 ${subText}`}>
                      {chosenTable
                        ? isAr
                          ? `الطاولة المختارة: ${chosenTable.tableNumber} (${chosenTable.chairs} كراسي · ${TABLE_TYPE_LABELS[chosenTable.tableType].ar})`
                          : `Selected: Table ${chosenTable.tableNumber} (${chosenTable.chairs} chairs)`
                        : isAr
                        ? 'اختر طاولة متاحة من القائمة المجاورة أولاً.'
                        : 'Select an available table first.'}
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">
                      {isAr ? 'الاسم الكامل' : 'Your Name'}
                    </label>
                    <input
                      type="text"
                      required
                      value={resName}
                      onChange={(e) => setResName(e.target.value)}
                      placeholder={isAr ? 'خالد المنصور' : 'Full name'}
                      className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#D4AF6A] ${inputSurface}`}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">
                      {isAr ? 'رقم الهاتف' : 'Phone Number'}
                    </label>
                    <div className="flex items-stretch gap-2" dir="ltr">
                      <CountryCodePicker
                        value={resDial}
                        onChange={setResDial}
                        lang={lang}
                        buttonClassName={inputSurface}
                      />
                      <input
                        type="tel"
                        required
                        dir="ltr"
                        value={resPhone}
                        onChange={(e) => setResPhone(e.target.value)}
                        placeholder="50 123 4567"
                        className={`flex-1 min-w-0 border rounded-lg px-3 py-2 text-sm font-mono-tabular focus:outline-none focus:border-[#D4AF6A] ${inputSurface}`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{isAr ? 'تاريخ الحجز' : 'Date'}</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={resDate}
                      onChange={(e) => setResDate(e.target.value)}
                      className={`w-full border rounded-lg px-3 py-2 text-xs font-mono-tabular focus:outline-none focus:border-[#D4AF6A] ${inputSurface}`}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium mb-1 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{isAr ? 'من الساعة' : 'From Time'}</span>
                      </label>
                      <input
                        type="time"
                        required
                        value={resTime}
                        onChange={(e) => {
                          const nextStart = e.target.value;
                          setResTime(nextStart);
                          setResEndTime(addMinutesToClock(nextStart, resDuration));
                        }}
                        className={`w-full border rounded-lg px-3 py-2 text-xs font-mono-tabular focus:outline-none focus:border-[#D4AF6A] ${inputSurface}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1 flex items-center gap-1">
                        <Timer className="w-3.5 h-3.5" />
                        <span>{isAr ? 'إلى الساعة' : 'To Time'}</span>
                      </label>
                      <input
                        type="time"
                        required
                        value={resEndTime}
                        onChange={(e) => {
                          const nextEnd = e.target.value;
                          setResEndTime(nextEnd);
                          setResDuration(diffClockMinutes(resTime, nextEnd));
                        }}
                        className={`w-full border rounded-lg px-3 py-2 text-xs font-mono-tabular focus:outline-none focus:border-[#D4AF6A] ${inputSurface}`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">
                      {isAr ? 'اختصار مدة الجلسة' : 'Quick Duration'}
                    </label>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[60, 90, 120, 180].map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => {
                            setResDuration(mins);
                            setResEndTime(addMinutesToClock(resTime, mins));
                          }}
                          className={`py-1.5 rounded-lg border text-[11px] font-bold font-mono-tabular transition-colors ${
                            resDuration === mins
                              ? theme.primary
                              : `${surfaceCard} hover:border-[#D4AF6A]/60`
                          }`}
                        >
                          {mins === 60
                            ? isAr
                              ? '1 س'
                              : '1h'
                            : mins === 90
                            ? isAr
                              ? '1.5 س'
                              : '1.5h'
                            : mins === 120
                            ? isAr
                              ? 'ساعتان'
                              : '2h'
                            : isAr
                            ? '3 س'
                            : '3h'}
                        </button>
                      ))}
                    </div>
                    <div className={`mt-1.5 text-[11px] font-mono-tabular ${theme.text}`}>
                      {isAr
                        ? `من ${resTime} إلى ${resEndTime} (${diffClockMinutes(resTime, resEndTime)} دقيقة — تعود الطاولة متاحة تلقائياً)`
                        : `${resTime} → ${resEndTime} (${diffClockMinutes(resTime, resEndTime)} min auto-release)`}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">
                      {isAr ? 'ملاحظات إضافية (اختياري)' : 'Notes (Optional)'}
                    </label>
                    <input
                      type="text"
                      value={resNotes}
                      onChange={(e) => setResNotes(e.target.value)}
                      placeholder={isAr ? 'مناسبة خاصة، كرسي أطفال...' : 'Special request...'}
                      className={`w-full border rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#D4AF6A] ${inputSurface}`}
                    />
                  </div>

                  {resError && (
                    <div className="p-3 rounded-lg bg-red-950/70 border border-red-800/60 text-xs text-red-200">
                      {resError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={!selectedTableId || resSubmitting}
                    className={`w-full py-3 px-4 rounded-lg text-sm font-bold disabled:opacity-50 transition-colors ${theme.primary}`}
                  >
                    {resSubmitting
                      ? isAr
                        ? 'جاري إرسال الحجز...'
                        : 'Submitting...'
                      : isAr
                      ? 'إرسال إشعار الحجز للمطعم'
                      : 'Confirm Reservation'}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Add-to-Cart Toast Feedback */}
      {cartToast && (
        <div className="fixed top-20 inset-x-4 z-50 flex justify-center pointer-events-none no-print">
          <button
            type="button"
            onClick={() => {
              setCartToast(null);
              setCartDrawerOpen(true);
            }}
            className="pointer-events-auto inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#12100E] border border-[#D4AF6A]/65 text-[#F5EFE6] text-xs font-bold shadow-2xl hover:bg-[#1E1914]"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{cartToast}</span>
            <span className="text-[#D4AF6A] underline ms-1">{isAr ? 'عرض السلة' : 'View Cart'}</span>
          </button>
        </div>
      )}

      {/* Bottom Floating Cart Bar */}
      {!menuLimited && sectionMode === 'menu' && cartSummary.count > 0 && (
        <div className="fixed bottom-4 inset-x-4 z-40 max-w-2xl mx-auto no-print">
          <div className="bg-[#191612] text-[#F5EFE6] border border-[#D4AF6A]/45 rounded-xl px-4 py-3 flex items-center justify-between gap-3 shadow-2xl">
            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              className="flex items-center gap-3 text-start min-w-0 hover:opacity-90"
            >
              <div className="relative">
                <ShoppingCart className={`w-5 h-5 ${theme.text}`} />
                <span className="absolute -top-2 -end-2 min-w-[16px] text-center px-1 rounded-full bg-[#D4AF6A] text-[#090807] text-[10px] font-black font-mono-tabular">
                  {cartSummary.count}
                </span>
              </div>
              <div className="min-w-0">
                <div className="text-xs text-[#A89D8D] truncate">
                  {isAr ? `${cartSummary.count} أصناف في السلة — اضغط للتعديل` : `${cartSummary.count} items — tap to edit`}
                </div>
                <div className="text-sm font-bold font-mono-tabular text-[#F5EFE6]">
                  {restaurant.currency}
                  {cartSummary.total.toFixed(2)}
                </div>
              </div>
            </button>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setCartDrawerOpen(true)}
                className="px-3 py-2.5 rounded-lg border border-[#D4AF6A]/45 text-[#D4AF6A] text-xs font-bold whitespace-nowrap hover:bg-[#D4AF6A]/10"
              >
                {isAr ? 'السلة' : 'Cart'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setOrderError('');
                  setCheckoutOpen(true);
                }}
                className={`px-4 py-2.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${theme.primary}`}
              >
                {isAr ? 'إتمام الطلب' : 'Checkout'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Slide-Over Cart Drawer */}
      {cartDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-[1px] no-print"
          onClick={() => setCartDrawerOpen(false)}
        >
          <aside
            className="w-full max-w-md bg-[#12100E] text-[#F5EFE6] border-s border-[#2D261E] h-full flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#2D261E] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <ShoppingCart className={`w-5 h-5 ${theme.text}`} />
                <div>
                  <h3 className="text-base font-extrabold">
                    {isAr ? 'سلة المنتجات' : 'Product Cart'}
                  </h3>
                  <div className="text-[11px] text-[#A89D8D] font-mono-tabular">
                    {isAr
                      ? `${cartSummary.count} ${biz.itemPluralAr}`
                      : `${cartSummary.count} ${biz.itemPluralEn}`}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {cartSummary.count > 0 && (
                  <button
                    type="button"
                    onClick={() => setCart({})}
                    className="text-[11px] font-bold text-rose-400 hover:underline px-2 py-1"
                  >
                    {isAr ? 'تفريغ' : 'Clear'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCartDrawerOpen(false)}
                  aria-label="Close cart"
                  className="p-2 rounded-lg text-[#A89D8D] hover:text-[#F5EFE6] hover:bg-[#191612]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {cartSummary.payloadItems.length === 0 ? (
                <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center space-y-3 text-[#A89D8D]">
                  <ShoppingCart className="w-10 h-10 opacity-40" />
                  <p className="text-sm font-bold text-[#E6DCCB]">
                    {isAr ? 'السلة فارغة حالياً' : 'Your cart is empty'}
                  </p>
                  <p className="text-xs max-w-xs">
                    {isAr
                      ? 'أضف أي صنف من القائمة وستظهر هنا فوراً لتعديل الكميات وإتمام الطلب.'
                      : 'Add any item from the menu to adjust quantities and check out.'}
                  </p>
                </div>
              ) : (
                <>
                  {cartSummary.payloadItems.map(({ itemId, quantity }) => {
                    const it = items.find((x) => x.id === itemId);
                    if (!it) return null;
                    const imgs = getItemImages(it);
                    const lineTotal = (it.discountedPrice * quantity).toFixed(2);
                    return (
                      <div
                        key={itemId}
                        className="p-3 rounded-xl bg-[#191612] border border-[#2D261E] flex items-center gap-3"
                      >
                        {imgs[0] ? (
                          <img
                            src={imgs[0]}
                            alt={isAr ? it.name : it.nameEn}
                            referrerPolicy="no-referrer"
                            className="w-14 h-14 rounded-lg object-cover border border-[#2D261E] shrink-0"
                          />
                        ) : (
                          <div className="w-14 h-14 rounded-lg bg-[#090807] border border-[#2D261E] flex items-center justify-center shrink-0">
                            <ShoppingBag className="w-5 h-5 text-[#7A7064]" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-bold text-[#F5EFE6] truncate">
                            {isAr ? it.name : it.nameEn || it.name}
                          </div>
                          <div className="text-[11px] font-mono-tabular text-[#A89D8D] mt-0.5">
                            {restaurant.currency}
                            {it.discountedPrice.toFixed(2)} × {quantity} ={' '}
                            <strong className={theme.text}>
                              {restaurant.currency}
                              {lineTotal}
                            </strong>
                          </div>
                          <div className="mt-2 flex items-center justify-between gap-2">
                            <div className="inline-flex items-center gap-2 rounded-lg bg-[#090807] border border-[#2D261E] px-2 py-1">
                              <button
                                type="button"
                                onClick={() => adjustCart(itemId, -1)}
                                aria-label="Decrease"
                                className="p-0.5 text-[#A89D8D] hover:text-[#F5EFE6]"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="text-xs font-mono-tabular font-bold min-w-[18px] text-center">
                                {quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => adjustCart(itemId, 1)}
                                aria-label="Increase"
                                className={`p-0.5 ${theme.text}`}
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeFromCart(itemId)}
                              aria-label={isAr ? 'حذف الصنف' : 'Remove item'}
                              className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-950/50 border border-transparent hover:border-rose-500/30"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  <div className="pt-2 space-y-1.5">
                    <label className="block text-xs font-bold text-[#E6DCCB]">
                      {isAr ? 'ملاحظات على الطلب (اختياري)' : 'Order Notes (Optional)'}
                    </label>
                    <textarea
                      rows={2}
                      value={deliveryNotes}
                      onChange={(e) => setDeliveryNotes(e.target.value)}
                      placeholder={
                        isAr
                          ? 'مثال: تفاصيل التجهيز، التغليف، أو وقت الاستلام...'
                          : 'Special instructions, packaging, or delivery notes...'
                      }
                      className="w-full bg-[#090807] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] placeholder-[#7A7064] focus:outline-none focus:border-[#D4AF6A]"
                    />
                  </div>
                </>
              )}
            </div>

            {cartSummary.payloadItems.length > 0 && (
              <div className="p-4 border-t border-[#2D261E] bg-[#0D0B09] space-y-3">
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-[#A89D8D]">
                    <span>{isAr ? 'مجموع الأصناف:' : 'Items Subtotal:'}</span>
                    <span className="font-mono-tabular">
                      {restaurant.currency}
                      {cartSummary.total.toFixed(2)}
                    </span>
                  </div>
                  {(restaurant.taxNumber || '').trim() && (
                    <div className="flex items-center justify-between text-[11px] text-[#A89D8D]">
                      <span>{isAr ? 'الضريبة / الرقم الضريبي:' : 'Tax / TRN:'}</span>
                      <span className="font-mono-tabular" dir="ltr">
                        {restaurant.taxNumber}
                      </span>
                    </div>
                  )}
                  {fulfillmentType === 'delivery' && (
                    <div className="flex items-center justify-between text-[#A89D8D]">
                      <span>{isAr ? 'رسوم التوصيل:' : 'Delivery Fee:'}</span>
                      <span className="font-mono-tabular font-bold text-[#F5EFE6]">
                        {activeDeliveryFee > 0
                          ? `${restaurant.currency}${activeDeliveryFee.toFixed(2)}`
                          : isAr
                          ? 'مجاني'
                          : 'Free'}
                      </span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-[#2D261E] flex items-center justify-between">
                    <span className="text-sm font-bold text-[#F5EFE6]">
                      {isAr ? 'الإجمالي المستحق:' : 'Total:'}
                    </span>
                    <span className={`text-lg font-extrabold font-mono-tabular ${theme.text}`}>
                      {restaurant.currency}
                      {checkoutTotal.toFixed(2)}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCartDrawerOpen(false);
                    setOrderError('');
                    setCheckoutOpen(true);
                  }}
                  className={`w-full py-3 rounded-xl text-sm font-extrabold transition-colors ${theme.primary}`}
                >
                  {isAr ? 'إتمام الدفع والطلب الآن' : 'Proceed to Checkout'}
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Order Checkout Modal */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/80 p-3 sm:p-4 overflow-y-auto overflow-x-hidden no-print">
          <div className="w-full max-w-lg bg-[#12100E] text-[#F5EFE6] border border-[#2D261E] rounded-2xl p-4 sm:p-8 my-auto relative">
            <button
              type="button"
              onClick={() => setCheckoutOpen(false)}
              className="absolute top-4 left-4 p-2 rounded-lg text-[#A89D8D] hover:text-[#F5EFE6]"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-xl font-bold text-[#F5EFE6] mb-1">
              {isAr ? 'تأكيد الطلب وإصدار الفاتورة' : 'Complete Order'}
            </h3>
            <p className="text-xs text-[#A89D8D] mb-5">
              {isAr
                ? `اختر طريقة الاستلام المناسبة ليتم إشعار ${biz.entitySingularAr} وإصدار فاتورتك فوراً.`
                : `Select fulfillment method to notify ${biz.entitySingularEn.toLowerCase()} and generate your receipt.`}
            </p>

            <form onSubmit={handlePlaceOrder} className="space-y-4">
              {/* Fulfillment Mode Selector */}
              {allowedFulfillmentOptions.length > 0 && (
                <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                  {allowedFulfillmentOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFulfillmentType(opt.id)}
                      className={`py-2.5 px-1.5 sm:px-2 rounded-lg border text-[11px] sm:text-xs font-bold transition-colors leading-tight ${
                        fulfillmentType === opt.id
                          ? theme.primary + ' border-transparent'
                          : 'bg-[#090807] border-[#2D261E] text-[#A89D8D] hover:text-[#F5EFE6]'
                      }`}
                    >
                      {isAr ? opt.ar : opt.en}
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#E6DCCB] mb-1">
                    {isAr ? 'الاسم الكامل' : 'Customer Name'}
                  </label>
                  <input
                    type="text"
                    required
                    value={orderName}
                    onChange={(e) => setOrderName(e.target.value)}
                    placeholder={isAr ? 'أحمد العلي' : 'Your name'}
                    className="w-full bg-[#090807] border border-[#2D261E] rounded-lg px-3 py-2 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#E6DCCB] mb-1">
                    {isAr ? 'رقم الهاتف' : 'Phone Number'}
                  </label>
                  <div className="flex items-stretch gap-2" dir="ltr">
                    <CountryCodePicker
                      value={orderDial}
                      onChange={setOrderDial}
                      lang={lang}
                      buttonClassName="bg-[#090807] border-[#2D261E] text-[#F5EFE6]"
                    />
                    <input
                      type="tel"
                      required
                      dir="ltr"
                      value={orderPhone}
                      onChange={(e) => setOrderPhone(e.target.value)}
                      placeholder="50 123 4567"
                      className="flex-1 min-w-0 bg-[#090807] border border-[#2D261E] rounded-lg px-3 py-2 text-sm font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                    />
                  </div>
                </div>
              </div>

              {fulfillmentType === 'dine_in' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs text-[#E6DCCB]">
                      {isAr ? 'رقم الطاولة' : 'Table Number'}
                    </label>
                    {tables.length > 0 && (
                      <div className="flex items-center gap-2 text-[10px]">
                        <span className="inline-flex items-center gap-1 text-emerald-300">
                          <span className="w-2 h-2 rounded-full bg-emerald-400" />
                          {isAr ? 'متاحة' : 'Free'}
                        </span>
                        <span className="inline-flex items-center gap-1 text-red-300">
                          <span className="w-2 h-2 rounded-full bg-red-400" />
                          {isAr ? 'مشغولة' : 'Busy'}
                        </span>
                      </div>
                    )}
                  </div>
                  {tables.length > 0 && (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                      {tables.map((tbl) => {
                        const isFree = tbl.status === 'available';
                        const isPicked = orderTableNum.trim() === tbl.tableNumber.trim();
                        return (
                          <button
                            key={tbl.id}
                            type="button"
                            onClick={() => setOrderTableNum(tbl.tableNumber)}
                            className={`p-2 rounded-lg border text-xs font-bold transition-all flex items-center justify-between gap-1 ${
                              isPicked ? 'ring-2 ring-[#D4AF6A]' : ''
                            } ${
                              isFree
                                ? 'bg-emerald-950/60 border-emerald-500/55 text-emerald-200 hover:bg-emerald-900/60'
                                : 'bg-red-950/60 border-red-500/55 text-red-200 hover:bg-red-900/60'
                            }`}
                          >
                            <span className="truncate">{tbl.tableNumber}</span>
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                isFree ? 'bg-emerald-400' : 'bg-red-400'
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <input
                    type="text"
                    required
                    value={orderTableNum}
                    onChange={(e) => setOrderTableNum(e.target.value)}
                    placeholder="01"
                    className="w-full bg-[#090807] border border-[#2D261E] rounded-lg px-3 py-2 text-sm font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                  />
                </div>
              )}

              {fulfillmentType === 'delivery' && (
                <div className="p-4 rounded-xl bg-[#090807] border border-[#29231B] space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#D4AF6A]">
                    <MapPin className="w-4 h-4" />
                    <span>{isAr ? 'تحديد موقع التوصيل على الخريطة (GPS)' : 'Delivery Map & Address (GPS)'}</span>
                  </div>

                  {gpsError && (
                    <div className="p-2.5 rounded-lg bg-amber-950/60 border border-amber-500/40 text-[11px] text-amber-200">
                      {gpsError}
                    </div>
                  )}

                  <DeliveryMapPicker
                    lang={lang}
                    apiKey={googleMapsApiKey}
                    lat={deliveryLat}
                    lng={deliveryLng}
                    defaultCenter={
                      typeof restaurant.locationLat === 'number' &&
                      typeof restaurant.locationLng === 'number'
                        ? { lat: restaurant.locationLat, lng: restaurant.locationLng }
                        : null
                    }
                    onSelectLocation={({ lat, lng, address }) => {
                      setDeliveryLat(lat);
                      setDeliveryLng(lng);
                      if (address) {
                        setDeliveryLocation(address);
                      }
                    }}
                    onGpsError={setGpsError}
                  />

                  <div>
                    <label className="block text-xs text-[#E6DCCB] mb-1">
                      {isAr ? 'الموقع / الحي والشارع' : 'Area & Street Location'}
                    </label>
                    <input
                      type="text"
                      required
                      value={deliveryLocation}
                      onChange={(e) => setDeliveryLocation(e.target.value)}
                      placeholder={
                        isAr
                          ? 'حي الخليج، شارع السلام (يتعبأ تلقائياً من الخريطة)'
                          : 'District, Street (auto-filled from map)'
                      }
                      className="w-full bg-[#12100E] border border-[#2D261E] rounded-lg px-3 py-2 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#E6DCCB] mb-1">
                      {isAr ? 'اسم أو رقم البناء' : 'Building Name / No.'}
                    </label>
                    <input
                      type="text"
                      required
                      value={buildingName}
                      onChange={(e) => setBuildingName(e.target.value)}
                      placeholder={isAr ? 'بناية النور' : 'Al Noor Bldg'}
                      className="w-full bg-[#12100E] border border-[#2D261E] rounded-lg px-3 py-2 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-[#E6DCCB] mb-1">
                        {isAr ? 'رقم الطابق' : 'Floor No.'}
                      </label>
                      <input
                        type="text"
                        required
                        value={floorNumber}
                        onChange={(e) => setFloorNumber(e.target.value)}
                        placeholder={isAr ? 'الطابق 3' : 'Floor 3'}
                        className="w-full bg-[#12100E] border border-[#2D261E] rounded-lg px-3 py-2 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#E6DCCB] mb-1">
                        {isAr ? 'رقم الشقة' : 'Apartment No.'}
                      </label>
                      <input
                        type="text"
                        required
                        value={apartmentNumber}
                        onChange={(e) => setApartmentNumber(e.target.value)}
                        placeholder={isAr ? 'شقة 12' : 'Apt 12'}
                        className="w-full bg-[#12100E] border border-[#2D261E] rounded-lg px-3 py-2 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs text-[#E6DCCB] mb-1">
                  {isAr ? 'ملاحظات للمطبخ أو المندوب (اختياري)' : 'Order Notes (Optional)'}
                </label>
                <input
                  type="text"
                  value={deliveryNotes}
                  onChange={(e) => setDeliveryNotes(e.target.value)}
                  placeholder={isAr ? 'بدون بصل، الاتصال عند الوصول...' : 'Extra sauce, call on arrival...'}
                  className="w-full bg-[#090807] border border-[#2D261E] rounded-lg px-3 py-2 text-xs text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                />
              </div>

              {/* Payment Method Selector (Cash vs Card POS) */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#E6DCCB]">
                  {isAr ? 'طريقة الدفع عند الاستلام' : 'Payment Method'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cash')}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-bold transition-colors ${
                      paymentMethod === 'cash'
                        ? theme.primary + ' border-transparent'
                        : 'bg-[#090807] border-[#2D261E] text-[#A89D8D] hover:text-[#F5EFE6]'
                    }`}
                  >
                    <Banknote className="w-4 h-4 shrink-0" />
                    <span>{isAr ? 'نقداً (كاش)' : 'Cash'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('card_pos')}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-bold transition-colors ${
                      paymentMethod === 'card_pos'
                        ? theme.primary + ' border-transparent'
                        : 'bg-[#090807] border-[#2D261E] text-[#A89D8D] hover:text-[#F5EFE6]'
                    }`}
                  >
                    <CreditCard className="w-4 h-4 shrink-0" />
                    <span>{isAr ? 'بطاقة بنكية (جهاز POS)' : 'Bank Card (POS)'}</span>
                  </button>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#090807] border border-[#29231B] space-y-2 text-sm font-mono-tabular">
                <div className="flex items-center justify-between text-xs text-[#A89D8D]">
                  <span>{isAr ? 'مجموع الأصناف:' : 'Items Subtotal:'}</span>
                  <span>
                    {restaurant.currency}
                    {cartSummary.total.toFixed(2)}
                  </span>
                </div>
                {fulfillmentType === 'delivery' && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#A89D8D]">{isAr ? 'رسوم التوصيل:' : 'Delivery Fee:'}</span>
                    {activeDeliveryFee > 0 ? (
                      <span className="font-bold text-[#F5EFE6]">
                        {restaurant.currency}
                        {activeDeliveryFee.toFixed(2)}
                      </span>
                    ) : (
                      <span className="font-bold text-emerald-400">
                        {isAr ? 'توصيل مجاني' : 'Free Delivery'}
                      </span>
                    )}
                  </div>
                )}
                <div className="pt-2 border-t border-[#29231B] flex items-center justify-between">
                  <span className="text-[#E6DCCB] font-bold">
                    {isAr ? 'الإجمالي المستحق:' : 'Total:'}
                  </span>
                  <span className={`text-lg font-bold ${theme.text}`}>
                    {restaurant.currency}
                    {checkoutTotal.toFixed(2)}
                  </span>
                </div>
              </div>

              {orderError && (
                <div className="p-3 rounded-lg bg-red-950/60 border border-red-800/60 text-xs text-red-200">
                  {orderError}
                </div>
              )}

              <button
                type="submit"
                disabled={orderSubmitting}
                className={`w-full py-3 px-4 rounded-lg text-sm font-bold disabled:opacity-60 transition-colors ${theme.primary}`}
              >
                {orderSubmitting
                  ? isAr
                    ? 'جاري إرسال الطلب...'
                    : 'Placing Order...'
                  : isAr
                  ? 'تأكيد وإصدار الفاتورة الآن'
                  : 'Confirm Order & Generate Receipt'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Bottom Restaurant Story, Address, Contact, Social Links & Menu QR Code Section */}
      <section className={`max-w-5xl mx-auto px-4 sm:px-6 pb-8 pt-4 no-print`}>
        <div className={`p-6 rounded-2xl border space-y-5 ${surfaceCard}`}>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            {(hasRestaurantInfoCard || restaurant.tagline) ? (
              <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-5">
                {(restaurant.aboutText || restaurant.tagline) && (
                  <div className="space-y-1.5">
                    <h2 className="text-sm font-bold" style={customTextStyle}>
                      {isAr ? `نبذة عن ${restaurant.name}` : `About ${restaurant.nameEn}`}
                    </h2>
                    <p className={`text-xs leading-relaxed ${subText}`} style={customDescStyle}>
                      {restaurant.aboutText || restaurant.tagline}
                    </p>
                  </div>
                )}

                <div className="space-y-2.5 text-xs">
                  <h2 className="text-sm font-bold" style={customTextStyle}>
                    {isAr ? 'بيانات التواصل والموقع وساعات العمل' : 'Contact, Location & Hours'}
                  </h2>
                  {restaurant.address && (
                    <div className={`flex items-start gap-2 ${subText}`} style={customDescStyle}>
                      <MapPin className={`w-4 h-4 shrink-0 mt-0.5 ${theme.text}`} />
                      <span>{restaurant.address}</span>
                    </div>
                  )}
                  {restaurantMapHref && (
                    <div>
                      <a
                        href={restaurantMapHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-bold transition-colors ${theme.border} ${theme.bgSoft}`}
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        <span>{isAr ? 'فتح موقع المطعم على الخريطة (GPS)' : 'Open Restaurant on Maps'}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                  {restaurant.phone && (
                    <div className={`flex items-center gap-2 ${subText}`}>
                      <Phone className={`w-4 h-4 shrink-0 ${theme.text}`} />
                      <a href={`tel:${restaurant.phone}`} dir="ltr" className="font-mono-tabular hover:underline">
                        {restaurant.phone}
                      </a>
                    </div>
                  )}
                  {restaurant.email && (
                    <div className={`flex items-center gap-2 ${subText}`}>
                      <Mail className={`w-4 h-4 shrink-0 ${theme.text}`} />
                      <a href={`mailto:${restaurant.email}`} dir="ltr" className="hover:underline">
                        {restaurant.email}
                      </a>
                    </div>
                  )}
                  {restaurant.workingHours && (
                    <div className={`flex items-center gap-2 ${subText}`} style={customDescStyle}>
                      <Clock className={`w-4 h-4 shrink-0 ${theme.text}`} />
                      <span>{restaurant.workingHours}</span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="md:col-span-8 space-y-2">
                <h2 className="text-sm font-bold" style={customTextStyle}>
                  {isAr ? restaurant.name : restaurant.nameEn || restaurant.name}
                </h2>
                <p className={`text-xs leading-relaxed ${subText}`} style={customDescStyle}>
                  {isAr
                    ? 'امسح باركود المنيو أو شارك الرابط للوصول السريع إلى قائمة الطعام والطلب مباشرة.'
                    : 'Scan or share the menu QR code to open the menu and order anytime.'}
                </p>
              </div>
            )}

            {/* Medium Menu QR Barcode Block at Contact & Restaurant Footer */}
            <div className={`md:col-span-4 flex flex-col items-center text-center p-4 rounded-2xl border ${borderLine} ${isLight ? 'bg-neutral-50/90' : 'bg-[#090807]/85'}`}>
              <div className={`inline-flex items-center gap-1.5 text-xs font-extrabold mb-2.5 ${theme.text}`}>
                <QrCode className="w-4 h-4" />
                <span>{isAr ? 'باركود المنيو للطلب والمشاركة' : 'Menu QR Code'}</span>
              </div>
              {menuQrDataUrl ? (
                <div className="p-2.5 rounded-2xl bg-white border-2 border-[#D4AF6A]/55 shadow-md">
                  <img
                    src={menuQrDataUrl}
                    alt={`${restaurant.name} QR Code`}
                    className="w-36 h-36 sm:w-40 sm:h-40 object-contain"
                  />
                </div>
              ) : (
                <div className="w-36 h-36 sm:w-40 sm:h-40 rounded-2xl border border-dashed border-[#D4AF6A]/40 flex items-center justify-center text-xs text-[#A89D8D]">
                  QR...
                </div>
              )}
              <p className={`text-[11px] mt-2 font-semibold ${subText}`}>
                {isAr
                  ? `وجّه الكاميرا لفتح منيو «${restaurant.name}»`
                  : `Scan to open ${restaurant.nameEn || restaurant.name}`}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 mt-2.5">
                {publicMenuUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(publicMenuUrl).catch(() => undefined);
                      setCopiedMenuLink(true);
                      setTimeout(() => setCopiedMenuLink(false), 2000);
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors ${borderLine} hover:border-[#D4AF6A]`}
                  >
                    {copiedMenuLink ? (
                      <Check className="w-3 h-3 text-emerald-500" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>
                      {copiedMenuLink
                        ? isAr
                          ? 'تم النسخ'
                          : 'Copied'
                        : isAr
                        ? 'نسخ الرابط'
                        : 'Copy Link'}
                    </span>
                  </button>
                )}
                {menuQrDataUrl && (
                  <a
                    href={menuQrDataUrl}
                    download={`menu-qr-${restaurant.slug}.png`}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${theme.primary}`}
                  >
                    <Download className="w-3 h-3" />
                    <span>{isAr ? 'حفظ QR' : 'Save QR'}</span>
                  </a>
                )}
              </div>
            </div>
          </div>

          {hasAnySocial && (
            <div className={`pt-4 border-t ${borderLine} space-y-2.5`}>
              <div className="text-xs font-bold" style={customTextStyle}>
                {isAr ? 'للتواصل مع المطعم ومتابعة حساباتنا' : 'Contact & Follow Us'}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {waDigits && (
                  <a
                    href={`https://wa.me/${waDigits}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="WhatsApp"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#16A34A] text-white text-xs font-bold hover:bg-[#15803D]"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>{isAr ? 'واتساب المطعم (للتواصل)' : 'Restaurant WhatsApp'}</span>
                  </a>
                )}
                {social.instagram && (
                  <a
                    href={social.instagram}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold hover:opacity-85 ${surfaceCard}`}
                  >
                    <Instagram className="w-3.5 h-3.5 text-pink-500" />
                    <span>Instagram</span>
                  </a>
                )}
                {social.tiktok && (
                  <a
                    href={social.tiktok}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold hover:opacity-85 ${surfaceCard}`}
                  >
                    <span className="font-bold">♪</span>
                    <span>TikTok</span>
                  </a>
                )}
                {social.snapchat && (
                  <a
                    href={social.snapchat}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold hover:opacity-85 ${surfaceCard}`}
                  >
                    <span className="font-bold text-amber-400">👻</span>
                    <span>Snapchat</span>
                  </a>
                )}
                {social.facebook && (
                  <a
                    href={social.facebook}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold hover:opacity-85 ${surfaceCard}`}
                  >
                    <span className="font-bold text-blue-500">f</span>
                    <span>Facebook</span>
                  </a>
                )}
                {social.x && (
                  <a
                    href={social.x}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold hover:opacity-85 ${surfaceCard}`}
                  >
                    <span className="font-bold">𝕏</span>
                    <span>X</span>
                  </a>
                )}
                {social.telegram && (
                  <a
                    href={social.telegram}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold hover:opacity-85 ${surfaceCard}`}
                  >
                    <Send className="w-3.5 h-3.5 text-sky-500" />
                    <span>Telegram</span>
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Bottom Customer Reviews & Food FAQs Section (always paired cleanly at menu bottom with links) */}
      {(allowCustomerReviews || reviews.length > 0 || allowFoodQuestions || foodFaqs.length > 0) && (
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pb-10 pt-2 space-y-6 no-print">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {/* Customer Reviews & Ratings */}
            {(allowCustomerReviews || reviews.length > 0) && (
              <div className={`p-5 sm:p-6 rounded-2xl border space-y-5 ${surfaceCard}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold flex items-center gap-2" style={customTextStyle}>
                      <Star className={`w-4 h-4 fill-current ${theme.text}`} />
                      <span>{isAr ? biz.publicReviewsTitleAr : biz.publicReviewsTitleEn}</span>
                    </h2>
                    <p className={`text-xs mt-0.5 ${subText}`} style={customDescStyle}>
                      {isAr ? biz.publicReviewsSubtitleAr : biz.publicReviewsSubtitleEn}
                    </p>
                  </div>
                  {reviews.length > 0 && (
                    <div className={`px-3 py-2 rounded-xl border text-center ${borderLine}`}>
                      <div className={`text-lg font-extrabold font-mono-tabular flex items-center justify-center gap-1 ${theme.text}`}>
                        <span>{averageRating.toFixed(1)}</span>
                        <Star className="w-4 h-4 fill-current" />
                      </div>
                      <div className={`text-[11px] font-mono-tabular ${subText}`}>
                        {reviews.length} {isAr ? 'تقييم' : 'reviews'}
                      </div>
                    </div>
                  )}
                </div>

                {reviews.length > 0 ? (
                  <div className="space-y-3 max-h-96 overflow-y-auto pe-1">
                    {reviews.map((rev) => (
                      <div key={rev.id} className={`p-3.5 rounded-xl border space-y-2 ${borderLine}`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold" style={customTextStyle}>
                            {rev.customerName}
                          </span>
                          <div className="flex items-center gap-0.5" dir="ltr" aria-label={`${rev.rating} stars`}>
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                className={`w-3.5 h-3.5 ${
                                  star <= rev.rating
                                    ? 'text-amber-400 fill-amber-400'
                                    : isLight
                                    ? 'text-neutral-300'
                                    : 'text-[#3A3228]'
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                        <p className={`text-xs leading-relaxed ${subText}`} style={customDescStyle}>
                          {rev.comment}
                        </p>
                        {rev.ownerReply && (
                          <div className={`p-2.5 rounded-lg border text-[11px] space-y-0.5 ${borderLine}`}>
                            <div className={`font-bold ${theme.text}`}>
                              {isAr ? `رد ${restaurant.name}:` : `Reply from ${restaurant.nameEn}:`}
                            </div>
                            <p className={subText}>{rev.ownerReply}</p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className={`text-xs py-2 ${subText}`}>
                    {isAr ? biz.publicReviewsEmptyAr : biz.publicReviewsEmptyEn}
                  </p>
                )}

                {allowCustomerReviews && (
                  <form onSubmit={handleSubmitReview} className={`pt-4 border-t space-y-3 ${borderLine}`}>
                    <div className="text-xs font-bold" style={customTextStyle}>
                      {isAr ? 'أضف تقييمك الآن' : 'Leave Your Review'}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`text-xs ${subText}`}>
                        {isAr ? 'اختر التقييم بالنجوم:' : 'Select star rating:'}
                      </span>
                      <div className="flex items-center gap-1" dir="ltr">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setReviewRating(star)}
                            aria-label={`${star} stars`}
                            className="p-1.5 rounded-lg hover:scale-110 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A]"
                          >
                            <Star
                              className={`w-5 h-5 ${
                                star <= reviewRating
                                  ? 'text-amber-400 fill-amber-400'
                                  : isLight
                                  ? 'text-neutral-300'
                                  : 'text-[#4B4135]'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={reviewName}
                      onChange={(e) => setReviewName(e.target.value)}
                      placeholder={isAr ? 'اسمك الكريم' : 'Your name'}
                      className={`w-full border rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-[#D4AF6A] ${inputSurface}`}
                    />
                    <textarea
                      rows={2}
                      required
                      minLength={3}
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder={isAr ? biz.publicReviewCommentPlaceholderAr : biz.publicReviewCommentPlaceholderEn}
                      className={`w-full border rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-[#D4AF6A] ${inputSurface}`}
                    />
                    {reviewError && <div className="text-xs text-rose-400 font-semibold">{reviewError}</div>}
                    {reviewSuccess && <div className="text-xs text-emerald-500 font-semibold">{reviewSuccess}</div>}
                    <button
                      type="submit"
                      disabled={reviewBusy}
                      className={`w-full min-h-[42px] py-2.5 px-4 rounded-xl text-xs font-bold transition-colors disabled:opacity-60 ${theme.primary}`}
                    >
                      {reviewBusy
                        ? isAr
                          ? 'جاري إرسال التقييم...'
                          : 'Submitting...'
                        : isAr
                        ? 'إرسال التقييم'
                        : 'Submit Review'}
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* Food FAQs & Customer Food Questions */}
            {(allowFoodQuestions || foodFaqs.length > 0) && (
              <div className={`p-5 sm:p-6 rounded-2xl border space-y-5 ${surfaceCard}`}>
                <div>
                  <h2 className="text-base font-bold flex items-center gap-2" style={customTextStyle}>
                    <HelpCircle className={`w-4 h-4 ${theme.text}`} />
                    <span>{isAr ? biz.publicFaqTitleAr : biz.publicFaqTitleEn}</span>
                  </h2>
                  <p className={`text-xs mt-0.5 ${subText}`} style={customDescStyle}>
                    {isAr ? biz.publicFaqSubtitleAr : biz.publicFaqSubtitleEn}
                  </p>
                </div>

                {foodFaqs.length > 0 ? (
                  <div className="space-y-2.5">
                    {foodFaqs.map((fq) => {
                      const isOpen = openFaqId === fq.id;
                      return (
                        <div key={fq.id} className={`rounded-xl border overflow-hidden ${borderLine}`}>
                          <button
                            type="button"
                            onClick={() => setOpenFaqId(isOpen ? null : fq.id)}
                            className="w-full px-3.5 py-3 text-start flex items-center justify-between gap-2 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A]"
                            style={customTextStyle}
                          >
                            <span>{fq.question}</span>
                            {isOpen ? (
                              <ChevronUp className={`w-4 h-4 shrink-0 ${theme.text}`} />
                            ) : (
                              <ChevronDown className={`w-4 h-4 shrink-0 ${subText}`} />
                            )}
                          </button>
                          {isOpen && (
                            <div className={`px-3.5 pb-3 pt-2 border-t text-xs leading-relaxed ${borderLine} ${subText}`} style={customDescStyle}>
                              {fq.answer}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className={`text-xs py-2 ${subText}`}>
                    {isAr ? biz.publicFaqEmptyAr : biz.publicFaqEmptyEn}
                  </p>
                )}

                {allowFoodQuestions && (
                  <form onSubmit={handleSubmitFoodQuestion} className={`pt-4 border-t space-y-3 ${borderLine}`}>
                    <div className="text-xs font-bold" style={customTextStyle}>
                      {isAr ? biz.publicAskTitleAr : biz.publicAskTitleEn}
                    </div>
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={questionName}
                      onChange={(e) => setQuestionName(e.target.value)}
                      placeholder={isAr ? 'اسمك الكريم' : 'Your name'}
                      className={`w-full border rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-[#D4AF6A] ${inputSurface}`}
                    />
                    <textarea
                      rows={2}
                      required
                      minLength={4}
                      value={questionText}
                      onChange={(e) => setQuestionText(e.target.value)}
                      placeholder={isAr ? biz.publicAskPlaceholderAr : biz.publicAskPlaceholderEn}
                      className={`w-full border rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-[#D4AF6A] ${inputSurface}`}
                    />
                    {questionError && <div className="text-xs text-rose-400 font-semibold">{questionError}</div>}
                    {questionSuccess && <div className="text-xs text-emerald-500 font-semibold">{questionSuccess}</div>}
                    <button
                      type="submit"
                      disabled={questionBusy}
                      className={`w-full min-h-[42px] py-2.5 px-4 rounded-xl border text-xs font-bold transition-colors disabled:opacity-60 ${theme.border} ${theme.bgSoft}`}
                    >
                      {questionBusy
                        ? isAr
                          ? 'جاري إرسال السؤال...'
                          : 'Sending question...'
                        : isAr
                        ? biz.publicAskButtonAr
                        : biz.publicAskButtonEn}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Conditional Powered By Footer: shown only during 7-day trial / unsubscribed, hidden when paid; non-clickable text */}
      {restaurant.subscriptionStatus !== 'active' && (
        <footer className={`max-w-5xl mx-auto px-4 sm:px-6 pt-6 pb-8 border-t text-center no-print ${borderLine}`}>
          <div className={`inline-flex items-center gap-1.5 text-xs ${subText}`}>
            <span>{isAr ? 'طُوّر بواسطة' : 'Powered by'}</span>
            <span className={`font-bold font-display-serif ${theme.text}`}>Menu Plus</span>
          </div>
        </footer>
      )}

      {/* Enlarged Dish Lightbox Modal (Photo Carousel + Full Description + Calories + Price + Cart) */}
      {inspectedItem && (() => {
        const imgs = getItemImages(inspectedItem);
        const activeIdx = lightboxSlide % Math.max(1, imgs.length);
        const modalQty = cart[inspectedItem.id] || 0;
        const modalHasDiscount = inspectedItem.discountPercent > 0;
        return (
          <div
            className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/85 p-3 sm:p-4 overflow-y-auto overflow-x-hidden no-print"
            onClick={() => setInspectedItem(null)}
          >
            <div
              className="w-full max-w-xl bg-[#12100E] text-[#F5EFE6] border border-[#2D261E] rounded-2xl overflow-hidden shadow-2xl my-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="relative h-64 sm:h-80 bg-[#090807] overflow-hidden">
                {imgs[activeIdx] ? (
                  <img
                    src={imgs[activeIdx]}
                    alt={isAr ? inspectedItem.name : inspectedItem.nameEn}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover animate-dish-alive"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[#8E8272]">
                    <UtensilsCrossed className="w-10 h-10" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent pointer-events-none" />

                <button
                  type="button"
                  onClick={() => setInspectedItem(null)}
                  aria-label="Close"
                  className="absolute top-3 left-3 z-20 p-2 rounded-full bg-black/70 text-white hover:bg-black"
                >
                  <X className="w-5 h-5" />
                </button>

                {inspectedItem.isNew && (
                  <div className="absolute top-3 right-3 z-20">
                    <OrnateNewSeal size={56} />
                  </div>
                )}

                {imgs.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setLightboxSlide((prev) => (prev - 1 + imgs.length) % imgs.length)}
                      aria-label="Previous image"
                      className="absolute top-1/2 -translate-y-1/2 right-3 z-20 p-2 rounded-full bg-black/65 text-white hover:bg-black"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setLightboxSlide((prev) => (prev + 1) % imgs.length)}
                      aria-label="Next image"
                      className="absolute top-1/2 -translate-y-1/2 left-3 z-20 p-2 rounded-full bg-black/65 text-white hover:bg-black"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <div className="absolute bottom-3 inset-x-0 z-20 flex items-center justify-center gap-1.5">
                      {imgs.map((src, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setLightboxSlide(idx)}
                          className={`w-10 h-10 rounded-lg overflow-hidden border-2 transition-all ${
                            idx === activeIdx ? 'border-[#D4AF6A] scale-105' : 'border-white/30 opacity-70'
                          }`}
                        >
                          <img src={src} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              <div className="p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h3 className="text-xl font-extrabold text-[#F5EFE6]">
                      {isAr ? inspectedItem.name : inspectedItem.nameEn}
                    </h3>
                    {inspectedItem.nameEn && isAr && inspectedItem.nameEn !== inspectedItem.name && (
                      <div className="text-xs text-[#A89D8D]">{inspectedItem.nameEn}</div>
                    )}
                  </div>
                  <div className="text-end font-mono-tabular">
                    <div className={`text-2xl font-extrabold ${theme.text}`}>
                      {restaurant.currency}
                      {inspectedItem.discountedPrice.toFixed(2)}
                    </div>
                    {modalHasDiscount && (
                      <div className="text-xs text-[#8E8272]">
                        <span className="line-through">
                          {restaurant.currency}
                          {inspectedItem.price.toFixed(2)}
                        </span>
                        <span className="text-emerald-400 font-bold ms-1.5">
                          -{inspectedItem.discountPercent}%
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {(isAr
                  ? inspectedItem.description
                  : inspectedItem.descriptionEn || inspectedItem.description) && (
                  <p className="text-sm text-[#E6DCCB] leading-relaxed">
                    {isAr
                      ? inspectedItem.description
                      : inspectedItem.descriptionEn || inspectedItem.description}
                  </p>
                )}

                {(inspectedItem.calories || inspectedItem.cookingMethod || inspectedItem.spicy || inspectedItem.vegetarian) && (
                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#A89D8D] pt-2 border-t border-[#2D261E]">
                    {typeof inspectedItem.calories === 'number' && inspectedItem.calories > 0 && (
                      <span className="inline-flex items-center gap-1 font-mono-tabular text-[#D4AF6A] font-semibold">
                        <Flame className="w-4 h-4" />
                        <span>
                          {inspectedItem.calories} {isAr ? 'سعرة حرارية' : 'kcal'}
                        </span>
                      </span>
                    )}
                    {inspectedItem.cookingMethod && (
                      <span>
                        {isAr
                          ? `طريقة الطهي: ${inspectedItem.cookingMethod}`
                          : `Prep: ${inspectedItem.cookingMethodEn || inspectedItem.cookingMethod}`}
                      </span>
                    )}
                    {inspectedItem.spicy && <span className="text-rose-400 font-semibold">{isAr ? 'حار' : 'Spicy'}</span>}
                    {inspectedItem.vegetarian && <span className="text-emerald-400 font-semibold">{isAr ? 'نباتي' : 'Vegetarian'}</span>}
                  </div>
                )}

                {inspectedItem.available && !menuLimited && (
                  <div className="pt-3 border-t border-[#2D261E] flex items-center justify-between gap-3">
                    {modalQty > 0 ? (
                      <div className="flex items-center gap-3 bg-[#191612] border border-[#2D261E] rounded-xl px-3 py-2">
                        <button
                          type="button"
                          onClick={() => adjustCart(inspectedItem.id, -1)}
                          className="p-1 text-[#A89D8D] hover:text-[#F5EFE6]"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="text-sm font-mono-tabular font-bold min-w-[20px] text-center">
                          {modalQty}
                        </span>
                        <button
                          type="button"
                          onClick={() => adjustCart(inspectedItem.id, 1)}
                          className={`p-1 ${theme.text}`}
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => adjustCart(inspectedItem.id, 1)}
                        className={`flex-1 py-2.5 px-5 rounded-xl text-sm font-bold transition-colors ${theme.primary}`}
                      >
                        {isAr ? 'أضف للطلب الآن' : 'Add to Order'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setInspectedItem(null)}
                      className="px-4 py-2.5 rounded-xl border border-[#2D261E] text-xs font-semibold text-[#A89D8D] hover:text-[#F5EFE6]"
                    >
                      {isAr ? 'إغلاق' : 'Close'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Customer My Orders & Live Lookup Modal */}
      {myOrdersOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/85 p-3 sm:p-4 overflow-y-auto overflow-x-hidden no-print"
          onClick={() => setMyOrdersOpen(false)}
        >
          <div
            className="w-full max-w-xl bg-[#12100E] text-[#F5EFE6] border border-[#2D261E] rounded-2xl p-4 sm:p-6 space-y-5 my-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#2D261E] pb-3.5">
              <div className="flex items-center gap-2.5">
                <Truck className="w-5 h-5 text-[#D4AF6A]" />
                <div>
                  <h3 className="text-base font-extrabold">
                    {isAr ? 'طلباتي ومتابعة التوصيل المباشر' : 'My Orders & Live Tracking'}
                  </h3>
                  <p className="text-[11px] text-[#A89D8D]">
                    {isAr
                      ? 'تابع حالة طلبك، الوقت المستغرق منذ القبول، وأرسل تذكيراً للمطعم'
                      : 'Track live progress, elapsed duration, or send a reminder'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMyOrdersOpen(false)}
                className="p-1.5 rounded-lg text-[#A89D8D] hover:text-[#F5EFE6]"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {drawerRemindMsg && (
              <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs text-amber-200 font-semibold">
                {drawerRemindMsg}
              </div>
            )}

            {/* Saved Orders List */}
            {savedOrders.length > 0 ? (
              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {savedOrders.map((ord) => {
                  const acceptedMs = ord.acceptedAt ? new Date(ord.acceptedAt).getTime() : NaN;
                  const completedMs = ord.completedAt ? new Date(ord.completedAt).getTime() : NaN;
                  const elapsed = Number.isFinite(acceptedMs)
                    ? Number.isFinite(completedMs)
                      ? formatElapsedArabic(completedMs - acceptedMs)
                      : formatElapsedArabic(nowTickMs - acceptedMs)
                    : null;
                  const statusLabelAr: Record<string, string> = {
                    pending: 'بانتظار القبول',
                    accepted: 'مقبول',
                    new: 'جديد',
                    preparing: 'قيد التحضير',
                    ready: 'جاهز',
                    out_for_delivery: 'جاري التوصيل',
                    completed: 'مكتمل',
                    cancelled: 'ملغى',
                  };
                  return (
                    <div
                      key={ord.id}
                      className="p-4 rounded-xl bg-[#181410] border border-[#2D261E] space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-tabular font-extrabold text-sm text-[#D4AF6A]">
                            #{ord.orderNumber}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                            {statusLabelAr[ord.status] || ord.status}
                          </span>
                        </div>
                        <span className="text-xs font-mono-tabular font-bold text-[#F5EFE6]">
                          {ord.currency}
                          {ord.grandTotal.toFixed(2)}
                        </span>
                      </div>

                      {elapsed && (
                        <div className="inline-flex items-center gap-1.5 text-[11px] text-emerald-300 font-semibold">
                          <Timer className="w-3.5 h-3.5" />
                          <span>
                            {ord.completedAt
                              ? `استغرق من القبول للاكتمال: ${elapsed}`
                              : `الوقت منذ القبول: ${elapsed}`}
                          </span>
                        </div>
                      )}

                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setMyOrdersOpen(false);
                            setTrackingOrder(ord);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-extrabold transition-colors"
                        >
                          <Truck className="w-3.5 h-3.5" />
                          <span>{isAr ? 'صفحة التوصيل والوقت' : 'Track Delivery'}</span>
                        </button>
                        {ord.status !== 'completed' && ord.status !== 'cancelled' && (
                          <button
                            type="button"
                            onClick={() => handleQuickRemind(ord)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-amber-500/30 text-amber-200 text-xs font-bold transition-colors"
                          >
                            <BellRing className="w-3.5 h-3.5" />
                            <span>{isAr ? 'تذكير المطعم' : 'Remind'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setMyOrdersOpen(false);
                            setCompletedOrder(ord);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[#E6DCCB] text-xs font-semibold transition-colors"
                        >
                          <span>{isAr ? 'الفاتورة' : 'Receipt'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-[#0D0B09] border border-[#29231B] text-center text-xs text-[#A89D8D]">
                {isAr
                  ? 'لا توجد طلبات محفوظة على هذا الجهاز بعد — يمكنك البحث برقم الطلب والهاتف أدناه.'
                  : 'No orders saved on this browser yet — look up any order below.'}
              </div>
            )}

            {/* Manual Order Lookup Form — Protected by Order Number + Phone Verification */}
            <form
              onSubmit={handleLookupOrder}
              className="p-4 rounded-xl bg-[#0C0A08] border border-[#29231B] space-y-3"
            >
              <div className="space-y-1">
                <div className="text-xs font-bold text-[#D4AF6A]">
                  {isAr ? 'البحث عن طلب برقم الطلب والهاتف' : 'Look Up Order (Order # & Phone)'}
                </div>
                <p className="text-[11px] text-[#A89D8D]">
                  {isAr
                    ? 'حفاظاً على خصوصية بياناتك، يلزم مطابقة رقم الهاتف المسجل مع رقم الطلب.'
                    : 'For customer privacy, your phone number must match the order record.'}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={lookupOrderNumber}
                  onChange={(e) => setLookupOrderNumber(e.target.value)}
                  placeholder={isAr ? 'رقم الطلب مثال: 482915' : 'Order # e.g. 482915'}
                  dir="ltr"
                  className="w-full bg-[#161310] border border-[#2D261E] rounded-lg px-3 py-2.5 text-xs font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                />
                <input
                  type="tel"
                  required
                  value={lookupPhone}
                  onChange={(e) => setLookupPhone(e.target.value)}
                  placeholder={isAr ? 'رقم هاتف الطلب للتحقق' : 'Order phone for verification'}
                  dir="ltr"
                  className="w-full bg-[#161310] border border-[#2D261E] rounded-lg px-3 py-2.5 text-xs font-mono-tabular text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                />
              </div>
              {lookupError && <p className="text-xs text-rose-300">{lookupError}</p>}
              <button
                type="submit"
                disabled={lookupLoading}
                className={`w-full py-2 rounded-lg text-xs font-extrabold ${theme.primary} disabled:opacity-60`}
              >
                {lookupLoading
                  ? isAr
                    ? 'جاري التحقق والبحث...'
                    : 'Verifying & Searching...'
                  : isAr
                  ? 'بحث وفتح التتبع المباشر'
                  : 'Find & Track Order'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Thermal POS Receipt & Confirmation Modal right after Order Placement */}
      <ThermalReceiptModal
        order={completedOrder}
        restaurant={restaurant}
        categories={categories}
        restaurantSlug={restaurant.slug}
        lang={lang}
        isCustomerConfirmation
        onOrderUpdate={upsertSavedOrder}
        onOpenTracking={(ord) => {
          setCompletedOrder(null);
          setTrackingOrder(ord);
        }}
        onClose={() => setCompletedOrder(null)}
      />

      {/* Live Google Maps Delivery Tracking Modal */}
      {trackingOrder && (
        <DeliveryTrackingView
          open={Boolean(trackingOrder)}
          order={trackingOrder}
          restaurant={restaurant}
          googleMapsApiKey={googleMapsApiKey}
          onOrderUpdate={(updated) => {
            setTrackingOrder(updated);
            upsertSavedOrder(updated);
          }}
          onClose={() => setTrackingOrder(null)}
        />
      )}
    </div>
  );
}
