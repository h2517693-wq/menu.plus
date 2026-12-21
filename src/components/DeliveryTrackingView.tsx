/// <reference types="google.maps" />
import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  APILoadingStatus,
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useApiLoadingStatus,
} from '@vis.gl/react-google-maps';
import {
  BellRing,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  Navigation,
  Phone,
  Radio,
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
import { getBusinessLocale } from '../lib/businessLabels';

interface DeliveryTrackingViewProps {
  open: boolean;
  order: CustomerOrder;
  restaurant: Restaurant;
  googleMapsApiKey?: string;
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

function LiveGoogleTrackingMap({
  restaurantPoint,
  customerPoint,
  driverPoint,
  hasLiveDriverGps,
  restaurantName,
  onFallback,
}: {
  restaurantPoint: { lat: number; lng: number } | null;
  customerPoint: { lat: number; lng: number } | null;
  driverPoint: { lat: number; lng: number } | null;
  hasLiveDriverGps: boolean;
  restaurantName: string;
  onFallback: () => void;
}) {
  const apiStatus = useApiLoadingStatus();

  useEffect(() => {
    if (apiStatus === APILoadingStatus.FAILED || apiStatus === APILoadingStatus.AUTH_FAILURE) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      onFallback();
    }
  }, [apiStatus, onFallback]);

  const center = useMemo(() => {
    if (driverPoint) return driverPoint;
    if (customerPoint && restaurantPoint) {
      return {
        lat: (customerPoint.lat + restaurantPoint.lat) / 2,
        lng: (customerPoint.lng + restaurantPoint.lng) / 2,
      };
    }
    return customerPoint || restaurantPoint || { lat: 25.2048, lng: 55.2708 };
  }, [driverPoint, customerPoint, restaurantPoint]);

  if (apiStatus === APILoadingStatus.LOADING || apiStatus === APILoadingStatus.NOT_LOADED) {
    return (
      <div className="w-full h-[270px] flex items-center justify-center bg-[#090807] text-xs text-[#A89D8D]">
        جاري تحميل خريطة التتبع التفاعلية...
      </div>
    );
  }

  return (
    <GoogleMap
      mapId="DEMO_MAP_ID"
      defaultCenter={center}
      center={driverPoint || undefined}
      defaultZoom={13}
      gestureHandling="greedy"
      streetViewControl={false}
      mapTypeControl={false}
      internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
      style={{ width: '100%', height: 270 }}
    >
      {restaurantPoint && (
        <AdvancedMarker position={restaurantPoint} title={restaurantName}>
          <Pin background="#D4AF6A" borderColor="#090807" glyphColor="#090807" />
        </AdvancedMarker>
      )}

      {customerPoint && (
        <AdvancedMarker position={customerPoint} title="موقعك للتوصيل">
          <Pin background="#10B981" borderColor="#052E16" glyphColor="#FFFFFF" />
        </AdvancedMarker>
      )}

      {driverPoint && (
        <AdvancedMarker
          position={driverPoint}
          title={hasLiveDriverGps ? 'موقع المندوب المباشر (GPS)' : 'الموقع التقديري للمندوب'}
        >
          <div className="flex flex-col items-center">
            <div className="px-2 py-0.5 mb-1 rounded-full bg-amber-500 text-black text-[10px] font-extrabold shadow-lg whitespace-nowrap">
              {hasLiveDriverGps ? 'المندوب (مباشر)' : 'المندوب'}
            </div>
            <div className="w-6 h-6 rounded-full bg-amber-400 border-2 border-black shadow-[0_0_16px_rgba(245,158,11,0.9)] flex items-center justify-center text-black text-xs font-black">
              ★
            </div>
          </div>
        </AdvancedMarker>
      )}
    </GoogleMap>
  );
}

function LiveLeafletTrackingMap({
  restaurantPoint,
  customerPoint,
  driverPoint,
  hasLiveDriverGps,
  restaurantName,
}: {
  restaurantPoint: { lat: number; lng: number } | null;
  customerPoint: { lat: number; lng: number } | null;
  driverPoint: { lat: number; lng: number } | null;
  hasLiveDriverGps: boolean;
  restaurantName: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const fallbackCenter = driverPoint || customerPoint || restaurantPoint || { lat: 25.2048, lng: 55.2708 };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [fallbackCenter.lat, fallbackCenter.lng],
      zoom: 13,
      zoomControl: true,
      attributionControl: false,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    }).addTo(map);
    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;
    group.clearLayers();

    const boundsPoints: L.LatLngExpression[] = [];

    if (restaurantPoint) {
      boundsPoints.push([restaurantPoint.lat, restaurantPoint.lng]);
      L.marker([restaurantPoint.lat, restaurantPoint.lng], {
        icon: L.divIcon({
          className: 'mp-track-rest',
          html: `<div style="width:26px;height:26px;border-radius:9999px;background:#D4AF6A;border:2px solid #090807;color:#090807;font-size:12px;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,0.5);">🍽</div>`,
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        }),
      })
        .bindTooltip(restaurantName, { direction: 'top' })
        .addTo(group);
    }

    if (customerPoint) {
      boundsPoints.push([customerPoint.lat, customerPoint.lng]);
      L.marker([customerPoint.lat, customerPoint.lng], {
        icon: L.divIcon({
          className: 'mp-track-cust',
          html: `<div style="width:26px;height:26px;border-radius:9999px;background:#10B981;border:2px solid #052E16;color:#fff;font-size:12px;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,0.5);">📍</div>`,
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        }),
      })
        .bindTooltip('وجهتك', { direction: 'top' })
        .addTo(group);
    }

    if (restaurantPoint && customerPoint) {
      L.polyline(
        [
          [restaurantPoint.lat, restaurantPoint.lng],
          [customerPoint.lat, customerPoint.lng],
        ],
        { color: '#D4AF6A', weight: 3, dashArray: '7, 6', opacity: 0.85 }
      ).addTo(group);
    }

    if (driverPoint) {
      boundsPoints.push([driverPoint.lat, driverPoint.lng]);
      L.marker([driverPoint.lat, driverPoint.lng], {
        icon: L.divIcon({
          className: 'mp-track-driver',
          html: `<div style="display:flex;flex-direction:column;align-items:center;">
            <span style="padding:1px 6px;border-radius:9999px;background:#F59E0B;color:#090807;font-size:10px;font-weight:800;white-space:nowrap;margin-bottom:2px;box-shadow:0 2px 6px rgba(0,0,0,0.5);">${
              hasLiveDriverGps ? 'المندوب مباشر' : 'المندوب'
            }</span>
            <span style="width:22px;height:22px;border-radius:9999px;background:#FBBF24;border:2px solid #090807;color:#090807;font-size:11px;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 0 14px rgba(245,158,11,0.85);">★</span>
          </div>`,
          iconSize: [68, 42],
          iconAnchor: [34, 34],
        }),
      }).addTo(group);
    }

    if (boundsPoints.length >= 2) {
      map.fitBounds(boundsPoints as L.LatLngBoundsExpression, { padding: [36, 36], maxZoom: 15 });
    } else if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 14);
    }
  }, [restaurantPoint, customerPoint, driverPoint, hasLiveDriverGps, restaurantName]);

  return <div ref={containerRef} className="w-full h-[270px] z-0" />;
}

export const DeliveryTrackingView: React.FC<DeliveryTrackingViewProps> = ({
  open,
  order: initialOrder,
  restaurant,
  googleMapsApiKey,
  onClose,
  onOrderUpdate,
}) => {
  const [order, setOrder] = useState<CustomerOrder>(initialOrder);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [reminding, setReminding] = useState(false);
  const [reminderMsg, setReminderMsg] = useState('');
  const [reminderErr, setReminderErr] = useState('');
  const [cooldownLeft, setCooldownLeft] = useState(0);
  const [forceFallbackMap, setForceFallbackMap] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setForceFallbackMap(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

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
        formatted: `بانتظار قبول ${getBusinessLocale(restaurant.businessType).entitySingularAr} للطلب`,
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

  const restaurantPoint =
    typeof restaurant.locationLat === 'number' && typeof restaurant.locationLng === 'number'
      ? { lat: restaurant.locationLat, lng: restaurant.locationLng }
      : null;

  const customerPoint =
    typeof order.deliveryLat === 'number' && typeof order.deliveryLng === 'number'
      ? { lat: order.deliveryLat, lng: order.deliveryLng }
      : null;

  const hasLiveDriverGps =
    typeof order.driverLat === 'number' && typeof order.driverLng === 'number';

  const driverPoint = hasLiveDriverGps
    ? { lat: order.driverLat as number, lng: order.driverLng as number }
    : restaurantPoint && customerPoint && order.status !== 'cancelled'
    ? {
        lat:
          restaurantPoint.lat +
          (customerPoint.lat - restaurantPoint.lat) * etaData.progressRatio,
        lng:
          restaurantPoint.lng +
          (customerPoint.lng - restaurantPoint.lng) * etaData.progressRatio,
      }
    : null;

  const effectiveMapsKey =
    googleMapsApiKey !== undefined
      ? googleMapsApiKey
      : ((import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '');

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
      setReminderMsg(`تم إرسال تنبيه التذكير مباشرة إلى لوحة ${getBusinessLocale(restaurant.businessType).entitySingularAr} وسيتابعون طلبك فوراً.`);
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
                  متابعة التوصيل والطلب المباشر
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
          {/* Real Interactive Tracking Map */}
          <div className="relative rounded-2xl overflow-hidden border border-amber-500/25 bg-[#070605] shadow-inner">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-black/60 border-b border-white/10 text-xs">
              <div className="flex items-center gap-2 text-amber-300 font-bold">
                {hasLiveDriverGps ? (
                  <Radio className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Navigation className="w-3.5 h-3.5" />
                )}
                <span>
                  {hasLiveDriverGps
                    ? 'تتبع GPS حقيقي مباشر من جوال المندوب'
                    : order.status === 'out_for_delivery'
                    ? 'جاري توصيل طلبك الآن على المسار'
                    : order.status === 'completed'
                    ? 'وصل الطلب إلى وجهتك'
                    : 'خريطة مسار التوصيل الحقيقية'}
                </span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-200 font-bold tabular-nums">
                {etaData.remainingLabel}
              </span>
            </div>

            <div className="relative w-full min-h-[240px]">
              {effectiveMapsKey && !forceFallbackMap ? (
                <APIProvider apiKey={effectiveMapsKey} language="ar">
                  <LiveGoogleTrackingMap
                    restaurantPoint={restaurantPoint}
                    customerPoint={customerPoint}
                    driverPoint={driverPoint}
                    hasLiveDriverGps={hasLiveDriverGps}
                    restaurantName={restaurant.name}
                    onFallback={() => setForceFallbackMap(true)}
                  />
                </APIProvider>
              ) : (
                <LiveLeafletTrackingMap
                  restaurantPoint={restaurantPoint}
                  customerPoint={customerPoint}
                  driverPoint={driverPoint}
                  hasLiveDriverGps={hasLiveDriverGps}
                  restaurantName={restaurant.name}
                />
              )}

              {/* Map Action Chips */}
              <div className="p-2.5 bg-[#0E0B08] border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex flex-wrap items-center gap-3 text-[#C7B8A3]">
                  <span className="inline-flex items-center gap-1">
                    <Store className="w-3.5 h-3.5 text-[#D4AF6A]" />
                    <span>{getBusinessLocale(restaurant.businessType).entitySingularAr}</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                    <span>وجهتك</span>
                  </span>
                  {hasLiveDriverGps && (
                    <span className="inline-flex items-center gap-1 text-amber-300 font-bold font-mono-tabular" dir="ltr">
                      Driver GPS: {order.driverLat?.toFixed(4)}, {order.driverLng?.toFixed(4)}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {(order.deliveryMapUrl || customerPoint) && (
                    <a
                      href={
                        order.deliveryMapUrl ||
                        `https://www.google.com/maps?q=${customerPoint?.lat},${customerPoint?.lng}`
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-950/70 border border-emerald-500/40 text-emerald-300 font-bold hover:bg-emerald-900"
                    >
                      <MapPin className="w-3 h-3" />
                      <span>موقعك في Google Maps</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {(restaurant.googleMapsUrl || restaurantPoint) && (
                    <a
                      href={
                        restaurant.googleMapsUrl ||
                        `https://www.google.com/maps?q=${restaurantPoint?.lat},${restaurantPoint?.lng}`
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#191612] border border-amber-500/40 text-amber-300 font-bold hover:bg-amber-950/60"
                    >
                      <Store className="w-3 h-3" />
                      <span>موقع {getBusinessLocale(restaurant.businessType).entitySingularAr}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 5-Stage Progress Stepper */}
          <div className="rounded-2xl bg-[#14110D] border border-amber-500/20 p-4">
            {order.status === 'cancelled' ? (
              <div className="text-center py-2 text-rose-400 font-bold text-sm">
                تم إلغاء هذا الطلب من قبل {getBusinessLocale(restaurant.businessType).entitySingularAr}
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

            <div className="rounded-2xl bg-[#15120E] border border-emerald-500/25 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                  <UserCheck className="w-4 h-4" />
                  <span>بيانات مندوب التوصيل (الدلفري)</span>
                </span>
                {order.estimatedMinutes && (
                  <span className="text-[11px] text-emerald-200 font-bold font-mono-tabular">
                    ~ {order.estimatedMinutes} د
                  </span>
                )}
              </div>

              {driverName || driverPhone ? (
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <p className="text-sm font-extrabold text-[#F5EFE6]">
                      {driverName || getBusinessLocale(restaurant.businessType).driverLabelAr}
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
                  سيظهر اسم ورقم هاتف المندوب هنا تلقائياً فور انطلاق الطلب للتوصيل، أو يمكنك التواصل مع {getBusinessLocale(restaurant.businessType).entitySingularAr} مباشرة.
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
                  <span className="font-mono-tabular text-[#A89D8D]">
                    {order.currency}
                    {item.lineTotal.toFixed(2)}
                  </span>
                </div>
              ))}
              {order.fulfillmentType === 'delivery' && (
                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/10">
                  <span className="text-[#A89A86]">رسوم التوصيل:</span>
                  {order.deliveryFee > 0 ? (
                    <span className="font-mono-tabular font-bold text-[#F5EFE6]">
                      {order.currency}
                      {order.deliveryFee.toFixed(2)}
                    </span>
                  ) : (
                    <span className="font-bold text-emerald-400">توصيل مجاني</span>
                  )}
                </div>
              )}
            </div>

            {order.status !== 'completed' && order.status !== 'cancelled' && (
              <div className="pt-3 border-t border-white/10 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-[#F5EFE6]">هل ترغب بتذكير {getBusinessLocale(restaurant.businessType).entitySingularAr} بطلبك؟</p>
                    <p className="text-[11px] text-[#A89A86]">
                      يرسل تنبيهاً فورياً لجرس الإشعارات في لوحة {getBusinessLocale(restaurant.businessType).entitySingularAr}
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
                        : getBusinessLocale(restaurant.businessType).remindEntityAr}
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
