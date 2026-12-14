import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  Radio,
  RefreshCw,
  ShieldCheck,
  Store,
  Truck,
} from 'lucide-react';
import {
  type DriverPortalRestaurantMeta,
  fetchDriverPortalOrders,
  pushDriverGpsLocation,
  updateDriverOrderStatus,
} from '../lib/api';
import type { CustomerOrder, Language } from '../types';

interface DriverPortalViewProps {
  slug: string;
  driverId?: string;
  lang: Language;
  onToggleLang: () => void;
}

export function DriverPortalView({
  slug,
  driverId,
  lang,
  onToggleLang,
}: DriverPortalViewProps) {
  const isAr = lang === 'ar';
  const [restaurant, setRestaurant] = useState<DriverPortalRestaurantMeta | null>(null);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

  const storageKey = `mp_driver_profile_${slug}${driverId ? `_${driverId}` : ''}`;
  const [driverName, setDriverName] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? JSON.parse(saved).name || '' : '';
    } catch {
      return '';
    }
  });
  const [driverPhone, setDriverPhone] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? JSON.parse(saved).phone || '' : '';
    } catch {
      return '';
    }
  });

  const [gpsEnabled, setGpsEnabled] = useState(false);
  const [currentCoords, setCurrentCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsStatusText, setGpsStatusText] = useState('');
  const watchIdRef = useRef<number | null>(null);
  const lastPushRef = useRef<number>(0);

  useEffect(() => {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ name: driverName, phone: driverPhone })
      );
    } catch {
      // ignore local storage quota errors
    }
  }, [storageKey, driverName, driverPhone]);

  const loadOrders = useCallback(async () => {
    try {
      setError('');
      const res = await fetchDriverPortalOrders(slug);
      setRestaurant(res.restaurant);
      setOrders(res.orders);
      const savedDrivers = Array.isArray(res.restaurant.drivers) ? res.restaurant.drivers : [];
      const matchedDriver = driverId
        ? savedDrivers.find((d) => d.id === driverId)
        : undefined;
      if (matchedDriver) {
        setDriverName(matchedDriver.name);
        setDriverPhone(matchedDriver.phone);
      } else {
        if (!driverName && res.restaurant.defaultDriverName) {
          setDriverName(res.restaurant.defaultDriverName);
        }
        if (!driverPhone && res.restaurant.defaultDriverPhone) {
          setDriverPhone(res.restaurant.defaultDriverPhone);
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر تحميل طلبات التوصيل.'
          : 'Unable to load delivery orders.'
      );
    } finally {
      setLoading(false);
    }
  }, [slug, driverId, isAr, driverName, driverPhone]);

  useEffect(() => {
    void loadOrders();
    const timer = window.setInterval(() => {
      void loadOrders();
    }, 6000);
    return () => window.clearInterval(timer);
  }, [loadOrders]);

  // Live GPS stream for active out_for_delivery orders
  useEffect(() => {
    if (!gpsEnabled) {
      if (watchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return;
    }

    if (!('geolocation' in navigator)) {
      setGpsStatusText(
        isAr ? 'المتصفح لا يدعم GPS المباشر.' : 'Geolocation unsupported.'
      );
      setGpsEnabled(false);
      return;
    }

    setGpsStatusText(isAr ? 'جاري التقاط إشارة GPS...' : 'Acquiring GPS...');

    const pushPosition = async (lat: number, lng: number) => {
      const now = Date.now();
      if (now - lastPushRef.current < 4000) return;
      lastPushRef.current = now;
      const activeDelivery = orders.find((o) => o.status === 'out_for_delivery');
      try {
        await pushDriverGpsLocation(slug, {
          orderId: activeDelivery?.id,
          driverName: driverName.trim() || undefined,
          driverPhone: driverPhone.trim() || undefined,
          lat,
          lng,
        });
        setGpsStatusText(
          isAr
            ? `يتم بث موقعك الحي الآن (${lat.toFixed(4)}, ${lng.toFixed(4)})`
            : `Live GPS broadcasting (${lat.toFixed(4)}, ${lng.toFixed(4)})`
        );
      } catch {
        setGpsStatusText(
          isAr ? 'بانتظار طلب نشط لبث الموقع...' : 'Waiting for active delivery...'
        );
      }
    };

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        setCurrentCoords(coords);
        void pushPosition(coords.lat, coords.lng);
      },
      () => {
        setGpsStatusText(
          isAr
            ? 'تعذر الوصول لإذن الموقع من المتصفح.'
            : 'Location permission denied.'
        );
        setGpsEnabled(false);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );

    return () => {
      if (watchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [gpsEnabled, orders, slug, driverName, driverPhone, isAr]);

  const handleStatusAction = async (
    order: CustomerOrder,
    nextStatus: 'out_for_delivery' | 'completed'
  ) => {
    setBusyOrderId(order.id);
    setError('');
    try {
      await updateDriverOrderStatus(slug, order.id, {
        status: nextStatus,
        driverName: driverName.trim() || undefined,
        driverPhone: driverPhone.trim() || undefined,
        lat: currentCoords?.lat,
        lng: currentCoords?.lng,
      });
      await loadOrders();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر تحديث حالة الطلب.'
          : 'Failed to update order status.'
      );
    } finally {
      setBusyOrderId(null);
    }
  };

  const activeDeliveries = orders.filter(
    (o) => o.status !== 'completed' && o.status !== 'cancelled'
  );
  const finishedDeliveries = orders.filter((o) => o.status === 'completed');

  return (
    <div
      className="min-h-screen bg-[#090807] text-[#F5EFE6]"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#12100E]/95 backdrop-blur border-b border-[#2D261E] px-4 py-3">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#D4AF6A]/15 border border-[#D4AF6A]/45 flex items-center justify-center text-[#D4AF6A] shrink-0">
              <Truck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#F5EFE6] truncate">
                {restaurant
                  ? isAr
                    ? `بوابة المندوب · ${restaurant.name}`
                    : `Courier Portal · ${restaurant.nameEn}`
                  : isAr
                  ? 'بوابة مندوب التوصيل'
                  : 'Courier Portal'}
              </div>
              <div className="text-[11px] text-[#A89D8D]">
                {isAr ? 'بوابة التوصيل المباشر الخاصة بالمطعم' : 'Direct Restaurant Delivery Dispatch'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadOrders()}
              className="p-2 rounded-lg bg-[#191612] border border-[#2D261E] text-[#D4AF6A] hover:border-[#D4AF6A]"
              aria-label={isAr ? 'تحديث' : 'Refresh'}
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleLang}
              className="px-2.5 py-1.5 rounded-lg bg-[#191612] border border-[#2D261E] text-xs font-bold text-[#E6DCCB]"
            >
              {isAr ? 'EN' : 'عربي'}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto p-4 space-y-5">
        {/* Driver Identity & Live GPS Broadcast */}
        <section className="rounded-2xl bg-[#12100E] border border-[#D4AF6A]/40 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#D4AF6A]">
              <ShieldCheck className="w-4 h-4" />
              <span>{isAr ? 'بياناتك كمندوب توصيل' : 'Your Courier Profile'}</span>
            </div>
            <button
              type="button"
              onClick={() => setGpsEnabled((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                gpsEnabled
                  ? 'bg-emerald-600 text-white border-emerald-400'
                  : 'bg-[#191612] text-[#D4AF6A] border-[#D4AF6A]/50 hover:bg-[#D4AF6A] hover:text-[#090807]'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              <span>
                {gpsEnabled
                  ? isAr
                    ? 'البث المباشر لموقعي مفعّل'
                    : 'Live GPS Active'
                  : isAr
                  ? 'تفعيل البث الحي لموقع التوصيل'
                  : 'Enable Live GPS Sharing'}
              </span>
            </button>
          </div>

          {Array.isArray(restaurant?.drivers) && restaurant.drivers.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] text-[#A89D8D]">
                {isAr ? 'اختر اسمك من مندوبي المطعم:' : 'Select your courier profile:'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {restaurant.drivers.map((drv) => {
                  const isSelected =
                    driverName.trim() === drv.name.trim() && driverPhone.trim() === drv.phone.trim();
                  return (
                    <button
                      key={drv.id}
                      type="button"
                      onClick={() => {
                        setDriverName(drv.name);
                        setDriverPhone(drv.phone);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
                        isSelected
                          ? 'bg-[#D4AF6A] text-[#090807] border-[#D4AF6A]'
                          : 'bg-[#191612] text-[#E6DCCB] border-[#2D261E] hover:border-[#D4AF6A]/60'
                      }`}
                    >
                      {drv.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-[#A89D8D] mb-1">
                {isAr ? 'اسم المندوب (يظهر للعميل)' : 'Courier Name'}
              </label>
              <input
                type="text"
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
                placeholder={isAr ? 'مثال: خالد الدوسري' : 'e.g. Alex Driver'}
                className="w-full bg-[#090807] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#A89D8D] mb-1">
                {isAr ? 'رقم الجوال للتواصل (اختياري)' : 'Courier Phone (Optional)'}
              </label>
              <input
                type="tel"
                dir="ltr"
                value={driverPhone}
                onChange={(e) => setDriverPhone(e.target.value)}
                placeholder="+971..."
                className="w-full bg-[#090807] border border-[#2D261E] rounded-xl px-3 py-2 text-xs text-[#F5EFE6] font-mono-tabular focus:outline-none focus:border-[#D4AF6A]"
              />
            </div>
          </div>

          {gpsStatusText && (
            <div className="text-[11px] text-emerald-300 font-medium">{gpsStatusText}</div>
          )}
        </section>

        {error && (
          <div className="p-3 rounded-xl bg-red-950/60 border border-red-700/50 text-xs text-red-200">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-xs text-[#A89D8D]">
            <Loader2 className="w-6 h-6 text-[#D4AF6A] animate-spin" />
            <span>{isAr ? 'جاري تحميل طلبات التوصيل...' : 'Loading delivery orders...'}</span>
          </div>
        ) : activeDeliveries.length === 0 ? (
          <div className="rounded-2xl bg-[#12100E] border border-[#29231B] p-8 text-center space-y-2">
            <Store className="w-8 h-8 text-[#D4AF6A] mx-auto" />
            <h2 className="text-sm font-bold text-[#F5EFE6]">
              {isAr ? 'لا توجد طلبات توصيل نشطة حالياً' : 'No Active Delivery Orders'}
            </h2>
            <p className="text-xs text-[#A89D8D]">
              {isAr
                ? 'ستظهر الطلبات الجديدة هنا تلقائياً فور وصولها من العملاء.'
                : 'New delivery orders will appear automatically here.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            <h2 className="text-sm font-extrabold text-[#D4AF6A]">
              {isAr
                ? `طلبات التوصيل الجارية (${activeDeliveries.length})`
                : `Active Deliveries (${activeDeliveries.length})`}
            </h2>

            {activeDeliveries.map((order) => {
              const isBusy = busyOrderId === order.id;
              const isOut = order.status === 'out_for_delivery';
              const navUrl =
                order.deliveryLat !== undefined && order.deliveryLng !== undefined
                  ? `https://www.google.com/maps/dir/?api=1&destination=${order.deliveryLat},${order.deliveryLng}`
                  : order.deliveryMapUrl ||
                    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      order.deliveryLocation || ''
                    )}`;

              return (
                <div
                  key={order.id}
                  className="rounded-2xl bg-[#12100E] border border-[#2D261E] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular font-extrabold text-base text-[#D4AF6A]">
                        #{order.orderNumber}
                      </span>
                      <span className="text-sm font-bold text-[#F5EFE6]">
                        {order.customerName}
                      </span>
                    </div>
                    <span className="text-xs font-extrabold font-mono-tabular text-emerald-400">
                      {order.currency}
                      {order.grandTotal.toFixed(2)}
                    </span>
                  </div>

                  <div className="text-xs text-[#D6CCB9] space-y-1">
                    {order.deliveryLocation && (
                      <div className="flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#D4AF6A] shrink-0 mt-0.5" />
                        <span>
                          {order.deliveryLocation}
                          {order.buildingName ? ` — ${order.buildingName}` : ''}
                        </span>
                      </div>
                    )}
                    <div className="text-[11px] text-[#A89D8D]">
                      {order.items.map((it) => `${it.quantity}× ${it.name}`).join(' · ')}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {order.customerPhone && (
                      <a
                        href={`tel:${order.customerPhone}`}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#191612] border border-[#2D261E] text-xs font-bold text-[#F5EFE6] hover:border-[#D4AF6A]"
                      >
                        <Phone className="w-3.5 h-3.5 text-emerald-400" />
                        <span dir="ltr">{order.customerPhone}</span>
                      </a>
                    )}

                    <a
                      href={navUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#191612] border border-[#D4AF6A]/45 text-xs font-bold text-[#D4AF6A] hover:bg-[#D4AF6A] hover:text-[#090807]"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>{isAr ? 'فتح مسار Google Maps' : 'Navigate on Google Maps'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  <div className="pt-2 border-t border-[#29231B] flex flex-wrap gap-2">
                    {!isOut ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleStatusAction(order, 'out_for_delivery')}
                        className="flex-1 py-2.5 px-4 rounded-xl bg-[#D4AF6A] text-[#090807] text-xs font-extrabold hover:bg-[#E2C285] disabled:opacity-50 flex items-center justify-center gap-1.5"
                      >
                        <Truck className="w-4 h-4" />
                        <span>
                          {isBusy
                            ? '...'
                            : isAr
                            ? 'انطلاق للتوصيل (جاري التوصيل)'
                            : 'Start Delivery (Out for Delivery)'}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleStatusAction(order, 'completed')}
                        className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 text-white text-xs font-extrabold hover:bg-emerald-500 disabled:opacity-50 flex items-center justify-center gap-1.5"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          {isBusy
                            ? '...'
                            : isAr
                            ? 'تأكيد التسليم للعميل (تم التوصيل)'
                            : 'Mark Delivered'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {finishedDeliveries.length > 0 && (
          <section className="rounded-2xl bg-[#12100E] border border-[#29231B] p-4 space-y-2">
            <h3 className="text-xs font-bold text-[#A89D8D]">
              {isAr ? 'الطلبات المسلّمة حديثاً' : 'Recently Completed'}
            </h3>
            <div className="divide-y divide-[#29231B] text-xs">
              {finishedDeliveries.slice(0, 8).map((o) => (
                <div key={o.id} className="py-2 flex items-center justify-between gap-2">
                  <span className="text-[#E6DCCB]">
                    #{o.orderNumber} · {o.customerName}
                  </span>
                  <span className="text-emerald-400 font-semibold">
                    {isAr ? 'تم التوصيل' : 'Delivered'}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
