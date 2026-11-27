import React, { useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  Navigation,
  Phone,
  ShieldCheck,
  Sparkles,
  Store,
  Timer,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';
import type { CustomerOrder, OrderStatus, Restaurant } from '../types';
import { fetchPublicOrderStatus, remindPublicOrder } from '../lib/api';

interface DeliveryTrackingViewProps {
  open: boolean;
  order: CustomerOrder;
  restaurant: Restaurant;
  onClose: () => void;
  onOrderUpdate?: (nextOrder: CustomerOrder) => void;
}

export function formatElapsedArabic(ms: number): string {
  const safeMs = Math.max(0, ms);
  const totalSec = Math.floor(safeMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hours > 0) {
    return `${hours} س ${mins} د ${secs} ث`;
  }
  if (mins > 0) {
    return `${mins} دقيقة و ${secs} ثانية`;
  }
  return `${secs} ثانية`;
}

export function formatClockShort(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
}

// Quadratic/Cubic route points from Restaurant (660, 240) to Customer (135, 86) in 800x320 SVG space (RTL friendly)
function evaluateRoutePoint(t: number): { x: number; y: number } {
  const clamped = Math.min(1, Math.max(0, t));
  // Piecewise smooth city street route matching the SVG <path>:
  // M 665 245 L 520 245 L 520 155 L 320 155 L 320 88 L 138 88
  const segments: [number, number, number, number][] = [
    [665, 245, 520, 245], // 145
    [520, 245, 520, 155], // 90
    [520, 155, 320, 155], // 200
    [320, 155, 320, 88],  // 67
    [320, 88, 138, 88],   // 182
  ];
  const lengths = segments.map(([x1, y1, x2, y2]) => Math.hypot(x2 - x1, y2 - y1));
  const totalLen = lengths.reduce((a, b) => a + b, 0);
  let targetDist = clamped * totalLen;

  for (let i = 0; i < segments.length; i++) {
    const segLen = lengths[i];
    if (targetDist <= segLen || i === segments.length - 1) {
      const ratio = segLen > 0 ? Math.min(1, targetDist / segLen) : 0;
      const [x1, y1, x2, y2] = segments[i];
      return {
        x: x1 + (x2 - x1) * ratio,
        y: y1 + (y2 - y1) * ratio,
      };
    }
    targetDist -= segLen;
  }
  return { x: 138, y: 88 };
}

export const DeliveryTrackingView: React.FC<DeliveryTrackingViewProps> = ({
  open,
  order: initialOrder,
  restaurant,
  onClose,
  onOrderUpdate,
}) => {
  const [order, setOrder] = useState<CustomerOrder>(initialOrder);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [reminding, setReminding] = useState(false);
  const [reminderMsg, setReminderMsg] = useState('');
  const [reminderErr, setReminderErr] = useState('');
  const [cooldownLeft, setCooldownLeft] = useState(0);

  useEffect(() => {
    setOrder(initialOrder);
  }, [initialOrder]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (order.status === 'completed' || order.status === 'cancelled') return;

    let cancelled = false;
    const sync = async () => {
      try {
        const res = await fetchPublicOrderStatus(restaurant.slug, order.id);
        if (!cancelled && res.order) {
          setOrder(res.order);
          onOrderUpdate?.(res.order);
        }
      } catch {
        // Silent background retry on transient disconnect
      }
    };

    sync();
    const interval = window.setInterval(sync, 4000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [open, order.id, order.status, restaurant.slug]);

  useEffect(() => {
    if (!order.remindedAt) {
      setCooldownLeft(0);
      return;
    }
    const lastMs = new Date(order.remindedAt).getTime();
    if (!Number.isFinite(lastMs)) {
      setCooldownLeft(0);
      return;
    }
    const diff = 45 - Math.floor((nowMs - lastMs) / 1000);
    setCooldownLeft(diff > 0 ? diff : 0);
  }, [order.remindedAt, nowMs]);

  const elapsedData = useMemo(() => {
    const acceptedMs = order.acceptedAt ? new Date(order.acceptedAt).getTime() : NaN;
    const completedMs = order.completedAt ? new Date(order.completedAt).getTime() : NaN;
    if (!Number.isFinite(acceptedMs)) {
      return {
        started: false,
        completed: false,
        formatted: 'بانتظار قبول المطعم للطلب',
      };
    }
    if (Number.isFinite(completedMs)) {
      return {
        started: true,
        completed: true,
        formatted: formatElapsedArabic(completedMs - acceptedMs),
      };
    }
    return {
      started: true,
      completed: false,
      formatted: formatElapsedArabic(nowMs - acceptedMs),
    };
  }, [order.acceptedAt, order.completedAt, nowMs]);

  const etaData = useMemo(() => {
    const estMinutes = order.estimatedMinutes || 25;
    if (order.status === 'completed') {
      return { remainingLabel: 'تم التسليم بنجاح', progressRatio: 1 };
    }
    if (order.status === 'cancelled') {
      return { remainingLabel: 'الطلب ملغى', progressRatio: 0 };
    }
    if (order.status === 'pending') {
      return { remainingLabel: `التقدير المبدئي ${estMinutes} دقيقة`, progressRatio: 0.04 };
    }
    if (order.status === 'accepted' || order.status === 'new') {
      return { remainingLabel: `حوالي ${estMinutes} دقيقة للوصول`, progressRatio: 0.14 };
    }
    if (order.status === 'preparing') {
      return { remainingLabel: `حوالي ${Math.max(10, estMinutes - 5)} دقيقة`, progressRatio: 0.34 };
    }
    if (order.status === 'ready') {
      return { remainingLabel: `جاهز للانطلاق (${Math.max(8, estMinutes - 10)} د)`, progressRatio: 0.5 };
    }

    // out_for_delivery: glide courier smoothly from 52% -> 94% across estimated window
    const dispatchIso = order.outForDeliveryAt || order.acceptedAt || order.createdAt;
    const dispatchMs = new Date(dispatchIso).getTime();
    const deliveryWindowMs = estMinutes * 60_000;
    const elapsedDelivery = Number.isFinite(dispatchMs) ? Math.max(0, nowMs - dispatchMs) : 0;
    const fraction = Math.min(0.95, Math.max(0.05, elapsedDelivery / Math.max(deliveryWindowMs, 60_000)));
    const remainingMin = Math.max(1, Math.ceil((deliveryWindowMs - elapsedDelivery) / 60_000));
    const progressRatio = 0.52 + fraction * 0.43;

    return {
      remainingLabel:
        remainingMin <= 2 ? 'دقائق معدودة ويصل إليك' : `متبقي ~ ${remainingMin} دقيقة للوصول`,
      progressRatio,
    };
  }, [order, nowMs]);

  if (!open) return null;

  const courierPos = evaluateRoutePoint(etaData.progressRatio);
  const driverName = order.driverName || restaurant.defaultDriverName || '';
  const driverPhone = order.driverPhone || restaurant.defaultDriverPhone || '';
  const driverDigits = driverPhone.replace(/[^\d]/g, '');

  const handleSendReminder = async () => {
    setReminderMsg('');
    setReminderErr('');
    setReminding(true);
    try {
      const res = await remindPublicOrder(restaurant.slug, order.id, {
        phone: order.customerPhone,
      });
      setOrder(res.order);
      onOrderUpdate?.(res.order);
      setReminderMsg('تم إرسال تنبيه التذكير مباشرة إلى لوحة المطعم وسيتابعون طلبك فوراً.');
    } catch (err) {
      setReminderErr(err instanceof Error ? err.message : 'تعذر إرسال التذكير.');
    } finally {
      setReminding(false);
    }
  };

  const statusSteps: { key: OrderStatus; label: string; icon: React.ReactNode }[] = [
    { key: 'pending', label: 'استلام الطلب', icon: <Clock className="w-3.5 h-3.5" /> },
    { key: 'accepted', label: 'تم القبول', icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
    { key: 'preparing', label: 'قيد التحضير', icon: <Sparkles className="w-3.5 h-3.5" /> },
    {
      key: order.fulfillmentType === 'delivery' ? 'out_for_delivery' : 'ready',
      label: order.fulfillmentType === 'delivery' ? 'جاري التوصيل' : 'جاهز الآن',
      icon: <Truck className="w-3.5 h-3.5" />,
    },
    { key: 'completed', label: 'مكتمل', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
  ];

  const rankMap: Record<OrderStatus, number> = {
    pending: 0,
    accepted: 1,
    new: 1,
    preparing: 2,
    ready: 3,
    out_for_delivery: 3,
    completed: 4,
    cancelled: -1,
  };
  const currentRank = rankMap[order.status] ?? 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      dir="rtl"
    >
      <div className="relative w-full max-w-3xl bg-[#0C0A08] border border-amber-500/30 rounded-3xl overflow-hidden shadow-[0_25px_80px_rgba(0,0,0,0.85)] my-4">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 bg-gradient-to-l from-amber-500/15 via-[#15120E] to-[#120F0B] border-b border-amber-500/20">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-300">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-extrabold text-[#F5EFE6]">
                  متابعة التوصيل المباشر
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-mono-tabular font-bold bg-amber-500/20 text-amber-300 border border-amber-500/35">
                  #{order.orderNumber}
                </span>
              </div>
              <p className="text-xs text-[#C7B8A3]">{restaurant.name}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 border border-white/15 flex items-center justify-center text-[#F5EFE6] transition-colors"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-5 max-h-[85vh] overflow-y-auto">
          {/* Illuminated Urban Streets Map with Animated Moving Courier Beacon */}
          <div className="relative rounded-2xl overflow-hidden border border-amber-500/25 bg-[#070605] shadow-inner">
            <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-black/50 border-b border-white/10 text-xs">
              <div className="flex items-center gap-2 text-amber-300 font-bold">
                <Navigation className="w-3.5 h-3.5" />
                <span>
                  {order.status === 'out_for_delivery'
                    ? 'جاري توصيل طلبك الآن على المسار'
                    : order.status === 'completed'
                    ? 'وصل الطلب إلى وجهتك'
                    : 'خريطة مسار الطلب المباشرة'}
                </span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-200 font-bold tabular-nums">
                {etaData.remainingLabel}
              </span>
            </div>

            <div className="relative w-full aspect-[800/320] min-h-[210px]">
              <svg
                viewBox="0 0 800 320"
                className="w-full h-full block select-none"
                preserveAspectRatio="xMidYMid slice"
              >
                <defs>
                  <radialGradient id="cityGlow" cx="50%" cy="50%" r="65%">
                    <stop offset="0%" stopColor="#1D160B" />
                    <stop offset="100%" stopColor="#070605" />
                  </radialGradient>
                  <radialGradient id="lampGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
                  </radialGradient>
                  <linearGradient id="activeRouteGrad" x1="100%" y1="100%" x2="0%" y2="0%">
                    <stop offset="0%" stopColor="#F59E0B" />
                    <stop offset="50%" stopColor="#FBBF24" />
                    <stop offset="100%" stopColor="#10B981" />
                  </linearGradient>
                  <filter id="neonAmber" x="-30%" y="-30%" width="160%" height="160%">
                    <feGaussianBlur stdDeviation="3.5" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                {/* City Base */}
                <rect width="800" height="320" fill="url(#cityGlow)" />

                {/* Architectural City Blocks */}
                <g fill="#12100E" stroke="#1F1B15" strokeWidth="1.2">
                  <rect x="40" y="22" width="110" height="44" rx="8" />
                  <rect x="175" y="22" width="120" height="44" rx="8" />
                  <rect x="355" y="22" width="135" height="44" rx="8" />
                  <rect x="550" y="22" width="190" height="58" rx="8" />

                  <rect x="40" y="112" width="90" height="90" rx="8" />
                  <rect x="160" y="112" width="130" height="72" rx="8" />
                  <rect x="352" y="106" width="142" height="28" rx="6" />
                  <rect x="552" y="110" width="102" height="95" rx="8" />
                  <rect x="680" y="110" width="84" height="95" rx="8" />

                  <rect x="40" y="228" width="150" height="65" rx="8" />
                  <rect x="218" y="182" width="175" height="45" rx="8" />
                  <rect x="218" y="246" width="265" height="50" rx="8" />
                  <rect x="552" y="268" width="190" height="34" rx="8" />
                </g>

                {/* Subtle Secondary Streets */}
                <g stroke="#29231B" strokeWidth="8" strokeLinecap="round" fill="none">
                  <path d="M 0 88 L 800 88" />
                  <path d="M 0 155 L 800 155" />
                  <path d="M 0 245 L 800 245" />
                  <path d="M 145 0 L 145 320" />
                  <path d="M 320 0 L 320 320" />
                  <path d="M 520 0 L 520 320" />
                  <path d="M 665 0 L 665 320" />
                </g>

                {/* Street Lamp Ambience Along Main Corridor */}
                {[
                  [665, 245],
                  [592, 245],
                  [520, 200],
                  [420, 155],
                  [320, 120],
                  [220, 88],
                  [138, 88],
                ].map(([cx, cy], idx) => (
                  <g key={idx}>
                    <circle cx={cx} cy={cy} r="28" fill="url(#lampGlow)" />
                    <circle cx={cx} cy={cy} r="2.2" fill="#FDE68A" opacity="0.7" />
                  </g>
                ))}

                {/* Main Delivery Corridor Asphalt */}
                <path
                  d="M 665 245 L 520 245 L 520 155 L 320 155 L 320 88 L 138 88"
                  stroke="#352B1B"
                  strokeWidth="14"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />

                {/* Illuminated Animated Route */}
                <path
                  d="M 665 245 L 520 245 L 520 155 L 320 155 L 320 88 L 138 88"
                  stroke="url(#activeRouteGrad)"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray="10 8"
                  className="animate-route-flow"
                  filter="url(#neonAmber)"
                  fill="none"
                />

                {/* Restaurant Origin Node */}
                <g transform="translate(665, 245)">
                  <circle r="18" fill="#F59E0B" opacity="0.18" />
                  <circle r="10" fill="#18130D" stroke="#F59E0B" strokeWidth="2.5" />
                  <circle r="4" fill="#F59E0B" />
                  <rect x="-48" y="18" width="96" height="22" rx="11" fill="#18130D" stroke="#F59E0B" strokeOpacity="0.45" />
                  <text
                    x="0"
                    y="33"
                    textAnchor="middle"
                    fill="#FDE68A"
                    fontSize="10.5"
                    fontWeight="700"
                    fontFamily="Cairo, sans-serif"
                  >
                    المطعم
                  </text>
                </g>

                {/* Customer Destination Node */}
                <g transform="translate(138, 88)">
                  <circle r="20" fill="#10B981" opacity="0.2" />
                  <circle r="10" fill="#0B1914" stroke="#10B981" strokeWidth="2.5" />
                  <circle r="4" fill="#34D399" />
                  <rect x="-54" y="-38" width="108" height="22" rx="11" fill="#0B1914" stroke="#10B981" strokeOpacity="0.55" />
                  <text
                    x="0"
                    y="-23"
                    textAnchor="middle"
                    fill="#A7F3D0"
                    fontSize="10.5"
                    fontWeight="700"
                    fontFamily="Cairo, sans-serif"
                  >
                    موقعك للتوصيل
                  </text>
                </g>

                {/* Animated Moving Courier Light Beacon ("منور متحرك") */}
                {order.status !== 'cancelled' && (
                  <g
                    transform={`translate(${courierPos.x.toFixed(1)}, ${courierPos.y.toFixed(1)})`}
                    style={{ transition: 'transform 0.9s cubic-bezier(0.22, 1, 0.36, 1)' }}
                  >
                    <circle r="24" fill="#FBBF24" opacity="0.22" className="animate-courier-beacon" />
                    <circle r="14" fill="#F59E0B" opacity="0.45" filter="url(#neonAmber)" />
                    <circle r="10" fill="#FFFBEB" stroke="#D97706" strokeWidth="2.5" />
                    <text
                      x="0"
                      y="3.5"
                      textAnchor="middle"
                      fill="#78350F"
                      fontSize="10"
                      fontWeight="900"
                    >
                      ★
                    </text>
                  </g>
                )}
              </svg>

              {/* Map Overlay Buttons */}
              <div className="absolute bottom-3 left-3 flex flex-wrap gap-2">
                {(order.deliveryMapUrl || (order.deliveryLat !== undefined && order.deliveryLng !== undefined)) && (
                  <a
                    href={
                      order.deliveryMapUrl ||
                      `https://www.google.com/maps?q=${order.deliveryLat},${order.deliveryLng}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/80 hover:bg-black border border-emerald-500/40 text-[11px] font-bold text-emerald-300 transition-colors"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>موقع التوصيل على Google Maps</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {(restaurant.googleMapsUrl ||
                  (restaurant.locationLat !== undefined && restaurant.locationLng !== undefined)) && (
                  <a
                    href={
                      restaurant.googleMapsUrl ||
                      `https://www.google.com/maps?q=${restaurant.locationLat},${restaurant.locationLng}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/80 hover:bg-black border border-amber-500/40 text-[11px] font-bold text-amber-300 transition-colors"
                  >
                    <Store className="w-3.5 h-3.5" />
                    <span>موقع المطعم</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* 5-Stage Progress Stepper */}
          <div className="rounded-2xl bg-[#14110D] border border-amber-500/20 p-4">
            {order.status === 'cancelled' ? (
              <div className="text-center py-2 text-rose-400 font-bold text-sm">
                تم إلغاء هذا الطلب من قبل المطعم
              </div>
            ) : (
              <div className="grid grid-cols-5 gap-2">
                {statusSteps.map((step, idx) => {
                  const done = currentRank >= idx;
                  const active = currentRank === idx;
                  return (
                    <div key={step.key} className="flex flex-col items-center text-center gap-1.5">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center border transition-all ${
                          active
                            ? 'bg-amber-500 text-black border-amber-300 shadow-[0_0_20px_rgba(245,158,11,0.45)]'
                            : done
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                            : 'bg-white/5 text-[#8E7F6B] border-white/10'
                        }`}
                      >
                        {step.icon}
                      </div>
                      <span
                        className={`text-[11px] font-bold leading-tight ${
                          active ? 'text-amber-300' : done ? 'text-emerald-300' : 'text-[#8E7F6B]'
                        }`}
                      >
                        {step.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Live Duration Timer + Driver Telemetry Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* Elapsed Time from Acceptance to Completion */}
            <div className="rounded-2xl bg-[#15120E] border border-amber-500/25 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
                  <Timer className="w-4 h-4" />
                  <span>
                    {elapsedData.completed
                      ? 'المدة المستغرقة حتى الاكتمال'
                      : 'الوقت المستغرق منذ قبول الطلب'}
                  </span>
                </span>
                {order.acceptedAt && (
                  <span className="text-[11px] text-[#A89A86] font-mono-tabular">
                    قُبل {formatClockShort(order.acceptedAt)}
                  </span>
                )}
              </div>
              <div
                className={`text-lg sm:text-xl font-extrabold tabular-nums ${
                  elapsedData.completed
                    ? 'text-emerald-300'
                    : elapsedData.started
                    ? 'text-[#F5EFE6]'
                    : 'text-[#9F917D] text-sm'
                }`}
              >
                {elapsedData.formatted}
              </div>
              <p className="text-[11px] text-[#A89A86]">
                وقت إرسال الطلب: {formatClockShort(order.createdAt)}
                {order.completedAt ? ` · اكتمل الساعة ${formatClockShort(order.completedAt)}` : ''}
              </p>
            </div>

            {/* Courier / Driver Details */}
            <div className="rounded-2xl bg-[#15120E] border border-emerald-500/25 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                  <UserCheck className="w-4 h-4" />
                  <span>بيانات مندوب التوصيل (الدلفري)</span>
                </span>
                {order.estimatedMinutes && (
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-200 font-bold">
                    المدة التقديرية: {order.estimatedMinutes} د
                  </span>
                )}
              </div>

              {driverName || driverPhone ? (
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <p className="text-sm font-extrabold text-[#F5EFE6]">
                      {driverName || 'مندوب المطعم'}
                    </p>
                    {driverPhone && (
                      <p className="text-xs font-mono-tabular text-[#C7B8A3]" dir="ltr">
                        {driverPhone}
                      </p>
                    )}
                  </div>
                  {driverDigits && (
                    <a
                      href={`tel:${driverPhone}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-extrabold transition-colors"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>اتصال بالدلفري</span>
                    </a>
                  )}
                </div>
              ) : (
                <p className="text-xs text-[#C7B8A3] leading-relaxed">
                  سيظهر اسم ورقم هاتف المندوب هنا تلقائياً فور انطلاق الطلب للتوصيل، أو يمكنك التواصل مع المطعم مباشرة.
                </p>
              )}

              {order.deliveryLocation && (
                <p className="text-[11px] text-[#A89A86] border-t border-white/10 pt-2">
                  الوجهة: {order.deliveryLocation}
                  {order.buildingName ? ` — ${order.buildingName}` : ''}
                </p>
              )}
            </div>
          </div>

          {/* Order Items Summary + Customer Reminder Action */}
          <div className="rounded-2xl bg-[#14110D] border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs font-bold text-[#F5EFE6]">
                ملخص الأصناف ({order.items.reduce((acc, it) => acc + it.quantity, 0)})
              </span>
              <span className="text-sm font-extrabold text-amber-300 font-mono-tabular">
                الإجمالي: {order.currency}
                {order.grandTotal.toFixed(2)}
              </span>
            </div>
            <div className="space-y-1.5 text-xs text-[#D6C8B4]">
              {order.items.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between gap-2">
                  <span>
                    {item.quantity} × {item.name}
                  </span>
                  <span className="font-mono-tabular text-[#A89A86]">
                    {order.currency}
                    {item.lineTotal.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>

            {order.status !== 'completed' && order.status !== 'cancelled' && (
              <div className="pt-3 border-t border-white/10 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-[#F5EFE6]">هل ترغب بتذكير المطعم بطلبك؟</p>
                    <p className="text-[11px] text-[#A89A86]">
                      يرسل تنبيهاً فورياً لجرس الإشعارات في لوحة المطعم
                      {order.reminderCount ? ` (تم الإرسال ${order.reminderCount} مرة)` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={reminding || cooldownLeft > 0}
                    onClick={handleSendReminder}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-l from-amber-500 to-amber-400 hover:brightness-110 disabled:opacity-50 text-black text-xs font-extrabold transition-all shrink-0"
                  >
                    <BellRing className="w-4 h-4" />
                    <span>
                      {reminding
                        ? 'جاري الإرسال...'
                        : cooldownLeft > 0
                        ? `متاح بعد ${cooldownLeft} ث`
                        : 'إرسال تذكير للمطعم'}
                    </span>
                  </button>
                </div>

                {reminderMsg && (
                  <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3 py-2">
                    {reminderMsg}
                  </p>
                )}
                {reminderErr && (
                  <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
                    {reminderErr}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
