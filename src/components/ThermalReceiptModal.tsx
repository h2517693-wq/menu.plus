import { useEffect, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileDown,
  MapPin,
  MessageCircle,
  Printer,
  Timer,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import { fetchPublicOrderStatus, remindPublicOrder } from '../lib/api';
import { downloadOrderReceiptPdf, downloadOrderReceiptPng } from '../lib/pdfExport';
import {
  buildDepartmentTicketsForOrder,
  printDepartmentTicketsViaSystemFrame,
  printOrderToRegisteredPrinter,
} from '../lib/thermalPrinter';
import { formatElapsedArabic } from './DeliveryTrackingView';
import { getBusinessLocale } from '../lib/businessLabels';
import type {
  CustomerOrder,
  KitchenDepartment,
  Language,
  MenuCategory,
  MenuItem,
  OrderStatus,
  PrinterFontSize,
  Restaurant,
} from '../types';

interface ThermalReceiptModalProps {
  order: CustomerOrder | null;
  restaurant: Pick<
    Restaurant,
    'name' | 'nameEn' | 'phone' | 'whatsappNumber' | 'logoUrl' | 'address' | 'printerConfig'
  > &
    Partial<Pick<Restaurant, 'taxNumber' | 'id' | 'kitchenDepartments' | 'businessType'>>;
  categories?: MenuCategory[];
  menuItems?: MenuItem[];
  kitchenDepartments?: KitchenDepartment[];
  restaurantSlug?: string;
  lang: Language;
  isCustomerConfirmation?: boolean;
  onOpenTracking?: (order: CustomerOrder) => void;
  onOrderUpdate?: (order: CustomerOrder) => void;
  onClose: () => void;
}

function cleanWaDigits(phone?: string): string {
  return (phone || '').replace(/[^\d]/g, '');
}

export function buildOrderWhatsAppUrl(
  order: CustomerOrder,
  restaurant: Pick<Restaurant, 'name' | 'nameEn' | 'phone' | 'whatsappNumber'>,
  lang: Language
): string | null {
  const digits = cleanWaDigits(restaurant.whatsappNumber || restaurant.phone);
  if (!digits) return null;
  const text =
    lang === 'ar'
      ? `مرحباً ${restaurant.name}، أستفسر عن طلبي رقم #${order.orderNumber}`
      : `Hello ${restaurant.nameEn}, inquiring about order #${order.orderNumber}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export function ThermalReceiptModal({
  order,
  restaurant,
  categories,
  menuItems,
  kitchenDepartments,
  restaurantSlug,
  lang,
  isCustomerConfirmation = false,
  onOpenTracking,
  onOrderUpdate,
  onClose,
}: ThermalReceiptModalProps) {
  const biz = getBusinessLocale(restaurant.businessType);
  const [printing, setPrinting] = useState(false);
  const [printMessage, setPrintMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [liveOrder, setLiveOrder] = useState<CustomerOrder | null>(order);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [reminding, setReminding] = useState(false);
  const [remindFeedback, setRemindFeedback] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'customer' | 'kitchen'>(() =>
    !isCustomerConfirmation &&
    (restaurant.printerConfig?.ticketMode === 'kitchen' ||
      restaurant.printerConfig?.showItemPrices === false)
      ? 'kitchen'
      : 'customer'
  );

  useEffect(() => {
    setLiveOrder(order);
    if (!isCustomerConfirmation) {
      setViewMode(
        restaurant.printerConfig?.ticketMode === 'kitchen' ||
          restaurant.printerConfig?.showItemPrices === false
          ? 'kitchen'
          : 'customer'
      );
    }
  }, [order, isCustomerConfirmation, restaurant.printerConfig?.ticketMode, restaurant.printerConfig?.showItemPrices]);

  useEffect(() => {
    if (!order || !isCustomerConfirmation) return;
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [order, isCustomerConfirmation]);

  const currentOrder = liveOrder || order;
  const liveStatus: OrderStatus = currentOrder?.status || 'pending';

  useEffect(() => {
    if (
      !isCustomerConfirmation ||
      !restaurantSlug ||
      !currentOrder ||
      liveStatus === 'completed' ||
      liveStatus === 'cancelled'
    ) {
      return;
    }
    const interval = setInterval(() => {
      fetchPublicOrderStatus(restaurantSlug, currentOrder.id)
        .then((res) => {
          if (res.order) {
            setLiveOrder(res.order);
            onOrderUpdate?.(res.order);
          }
        })
        .catch(() => undefined);
    }, 4500);
    return () => clearInterval(interval);
  }, [isCustomerConfirmation, restaurantSlug, currentOrder?.id, liveStatus]);

  if (!currentOrder) return null;

  const isAr = lang === 'ar';
  const isCancelled = currentOrder.status === 'cancelled';
  const printerCfg = restaurant.printerConfig;
  const isKitchenTicket = !isCustomerConfirmation && viewMode === 'kitchen';
  const effectiveTicketMode: 'customer' | 'kitchen' = isKitchenTicket ? 'kitchen' : 'customer';
  const paperWidth = printerCfg?.paperWidth || '80mm';
  const fontSize: PrinterFontSize = printerCfg?.fontSize || 'medium';
  const fontSizeClass =
    fontSize === 'small'
      ? 'text-[10.5px] leading-snug'
      : fontSize === 'large'
      ? 'text-[13.5px] leading-relaxed'
      : 'text-xs leading-relaxed';
  const showRestPhone = !isKitchenTicket && printerCfg?.showRestaurantPhone !== false;
  const showRestAddr = !isKitchenTicket && printerCfg?.showRestaurantAddress !== false;
  const showCustPhone = !isKitchenTicket && printerCfg?.showCustomerPhone !== false;
  const showBarcode = !isKitchenTicket && printerCfg?.showOrderBarcode !== false;
  const showPrices = !isKitchenTicket && (isCustomerConfirmation || printerCfg?.showItemPrices !== false || viewMode === 'customer');
  const showLogo = !isKitchenTicket && Boolean(restaurant.logoUrl) && (isCustomerConfirmation || printerCfg?.showRestaurantLogo !== false);
  const showHeader = printerCfg?.showHeaderNote !== false && Boolean(printerCfg?.headerNote?.trim());
  const showFooter = !isKitchenTicket && printerCfg?.showFooterNote !== false;
  const taxNum = !isKitchenTicket ? (restaurant.taxNumber || '').trim() : '';
  const footerText = printerCfg?.footerNote?.trim()
    ? printerCfg.footerNote.trim()
    : isAr
    ? 'شكراً لزيارتكم — Menu Plus'
    : 'Thank you for dining — Menu Plus';

  const activeKitchenDepts = (kitchenDepartments || restaurant.kitchenDepartments || []).filter(
    (d) => d && d.enabled !== false
  );
  const departmentTickets = buildDepartmentTicketsForOrder(
    currentOrder,
    activeKitchenDepts,
    categories,
    menuItems,
    lang,
    { mode: 'kitchen_only', includeUnassigned: true }
  );

  const catMap = new Map<string, MenuCategory>();
  for (const c of categories || []) catMap.set(c.id, c);
  const deptGroups =
    departmentTickets.length > 0
      ? departmentTickets.map((tk) => ({
          key: tk.key,
          label: isAr ? tk.department.name || tk.department.nameEn : tk.department.nameEn || tk.department.name,
          isCashier: Boolean(tk.department.isCashier),
          isUnassigned: Boolean(tk.isUnassigned),
          items: tk.items,
          ticket: tk,
        }))
      : (() => {
          const map = new Map<string, { key: string; label: string; isCashier: boolean; isUnassigned: boolean; items: typeof currentOrder.items }>();
          for (const line of currentOrder.items) {
            const cat = line.categoryId ? catMap.get(line.categoryId) : undefined;
            const key = cat?.id || '_other';
            const label = cat
              ? isAr
                ? cat.name
                : cat.nameEn || cat.name
              : isAr
              ? 'أصناف عامة'
              : 'General Kitchen';
            if (!map.has(key)) map.set(key, { key, label, isCashier: false, isUnassigned: false, items: [] });
            map.get(key)!.items.push(line);
          }
          return Array.from(map.values()).map((g) => ({ ...g, ticket: undefined }));
        })();
  const fulfillmentLabel =
    currentOrder.fulfillmentType === 'delivery'
      ? isAr
        ? 'توصيل للموقع'
        : 'DELIVERY'
      : currentOrder.fulfillmentType === 'pickup'
      ? isAr
        ? biz.pickupLabelAr
        : biz.pickupLabelEn.toUpperCase()
      : isAr
      ? `${biz.inBranchLabelAr} (${currentOrder.tableNumber || '01'})`
      : `${biz.inBranchLabelEn.toUpperCase()} (${currentOrder.tableNumber || '01'})`;

  const createdDate = new Date(currentOrder.createdAt);
  const contactWaUrl = buildOrderWhatsAppUrl(currentOrder, restaurant, lang);

  const acceptedMs = currentOrder.acceptedAt ? new Date(currentOrder.acceptedAt).getTime() : NaN;
  const completedMs = currentOrder.completedAt ? new Date(currentOrder.completedAt).getTime() : NaN;
  const elapsedLabel = Number.isFinite(acceptedMs)
    ? Number.isFinite(completedMs)
      ? formatElapsedArabic(completedMs - acceptedMs)
      : formatElapsedArabic(nowMs - acceptedMs)
    : null;

  const remindedMs = currentOrder.remindedAt ? new Date(currentOrder.remindedAt).getTime() : NaN;
  const remindCooldown = Number.isFinite(remindedMs)
    ? Math.max(0, 45 - Math.floor((nowMs - remindedMs) / 1000))
    : 0;

  const handleSendReminder = async () => {
    if (!restaurantSlug) return;
    setReminding(true);
    setRemindFeedback(null);
    try {
      const res = await remindPublicOrder(restaurantSlug, currentOrder.id, {
        phone: currentOrder.customerPhone,
      });
      setLiveOrder(res.order);
      onOrderUpdate?.(res.order);
      setRemindFeedback(
        isAr
          ? biz.publicReminderSentAr
          : biz.publicReminderSentEn
      );
    } catch (err) {
      setRemindFeedback(err instanceof Error ? err.message : 'تعذر إرسال التذكير.');
    } finally {
      setReminding(false);
    }
  };

  const handlePhysicalPrint = async () => {
    setPrinting(true);
    setPrintMessage(null);
    try {
      if (isKitchenTicket && departmentTickets.length > 0) {
        await printDepartmentTicketsViaSystemFrame(
          currentOrder,
          restaurant,
          departmentTickets,
          lang,
          paperWidth,
          fontSize
        );
        setPrintMessage({
          type: 'ok',
          text: isAr
            ? `تمت طباعة ${departmentTickets.length} تذكرة أقسام مفرزة (ورقة مستقلة لكل قسم).`
            : `Printed ${departmentTickets.length} separated department ticket(s).`,
        });
        return;
      }

      const effectiveCfg = {
        registered: Boolean(printerCfg?.registered),
        printerName: printerCfg?.printerName || '',
        connectionType: printerCfg?.connectionType || ('system' as const),
        paperWidth: printerCfg?.paperWidth || ('80mm' as const),
        fontSize,
        autoPrintNewOrders: Boolean(printerCfg?.autoPrintNewOrders),
        autoCut: printerCfg?.autoCut !== false,
        copies: printerCfg?.copies || 1,
        ...printerCfg,
        ticketMode: effectiveTicketMode,
        showItemPrices: effectiveTicketMode === 'customer',
      };
      const res = await printOrderToRegisteredPrinter(
        currentOrder,
        restaurant,
        lang,
        effectiveCfg,
        undefined,
        categories
      );
      if (res.method === 'usb' || res.method === 'serial') {
        setPrintMessage({
          type: 'ok',
          text: isAr
            ? `تم إرسال الفاتورة إلى الطابعة الفعلية (${printerCfg?.printerName || res.method.toUpperCase()}) بنجاح.`
            : `Receipt sent to physical printer (${printerCfg?.printerName || res.method.toUpperCase()}).`,
        });
      }
    } catch (err) {
      setPrintMessage({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : isAr
            ? 'تعذر الاتصال بالطابعة الفعلية، تأكد من توصيلها أو جرب طابعة النظام.'
            : 'Failed to reach physical printer.',
      });
    } finally {
      setPrinting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 overflow-y-auto print:bg-white print:p-0 print:static">
      <div className="w-full max-w-md bg-[#12100E] border border-[#2D261E] rounded-2xl p-5 space-y-4 print:border-0 print:p-0 print:bg-white print:max-w-[80mm]">
        {/* Customer Confirmation & Live Acceptance Banner */}
        {isCustomerConfirmation && (
          <div
            className={`p-3.5 rounded-xl border space-y-2.5 no-print ${
              liveStatus === 'pending'
                ? 'bg-amber-950/60 border-amber-500/40'
                : liveStatus === 'cancelled'
                ? 'bg-red-950/65 border-red-500/40'
                : 'bg-emerald-950/70 border-emerald-500/40'
            }`}
          >
            <div className="flex items-start gap-3">
              {liveStatus === 'pending' ? (
                <Clock className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              ) : liveStatus === 'cancelled' ? (
                <XCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              ) : liveStatus === 'out_for_delivery' ? (
                <Truck className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              )}
              <div className="space-y-1 text-xs">
                <div
                  className={`font-bold text-sm ${
                    liveStatus === 'pending'
                      ? 'text-amber-200'
                      : liveStatus === 'cancelled'
                      ? 'text-red-200'
                      : 'text-emerald-200'
                  }`}
                >
                  {liveStatus === 'pending'
                    ? isAr
                      ? `تم إرسال طلبك للوحة تحكم ${biz.entitySingularAr} — بانتظار القبول`
                      : `Order Sent to ${biz.entitySingularEn} Dashboard — Awaiting Acceptance`
                    : liveStatus === 'preparing'
                    ? isAr
                      ? 'تم قبول طلبك وهو الآن قيد التجهيز!'
                      : 'Order Accepted — Now Preparing!'
                    : liveStatus === 'ready'
                    ? isAr
                      ? 'طلبك جاهز الآن!'
                      : 'Your Order is Ready!'
                    : liveStatus === 'out_for_delivery'
                    ? isAr
                      ? 'طلبك في الطريق إليك الآن مع مندوب التوصيل!'
                      : 'Out for Delivery!'
                    : liveStatus === 'completed'
                    ? isAr
                      ? 'تم تسليم وإكمال طلبك بنجاح!'
                      : 'Order Completed!'
                    : liveStatus === 'cancelled'
                    ? isAr
                      ? `تم إلغاء هذا الطلب من قبل ${biz.entitySingularAr}`
                      : `Order Was Cancelled by the ${biz.entitySingularEn}`
                    : isAr
                    ? `تم قبول وتأكيد طلبك لدى ${biz.entitySingularAr} بنجاح!`
                    : 'Your Order is Confirmed!'}
                </div>
                <p
                  className={`leading-relaxed ${
                    liveStatus === 'pending'
                      ? 'text-amber-100/80'
                      : liveStatus === 'cancelled'
                      ? 'text-red-100/80'
                      : 'text-emerald-100/80'
                  }`}
                >
                  {liveStatus === 'pending'
                    ? isAr
                      ? `وصل طلبك مباشرة إلى شاشة الطلبات في لوحة تحكم ${biz.entitySingularAr} (Menu Plus). سيتم تحديث الحالة هنا فور قبوله.`
                      : `Your order is now in the ${biz.entitySingularEn.toLowerCase()} Menu Plus dashboard. Status updates automatically.`
                    : liveStatus === 'cancelled'
                    ? isAr
                      ? `يمكنك التواصل مع ${biz.entitySingularAr} للاستفسار أو تقديم طلب جديد.`
                      : `Please contact the ${biz.entitySingularEn.toLowerCase()} for details.`
                    : isAr
                    ? `طلبك مؤكد لدى ${biz.entitySingularAr} ويتم متابعته عبر المنصة. يمكنك متابعة التوصيل المباشر أو إرسال تذكير في أي وقت.`
                    : `Your order is confirmed in the ${biz.entitySingularEn.toLowerCase()} dashboard. You can track live delivery or send a reminder anytime.`}
                </p>

                <div className="mt-2 p-2.5 rounded-lg bg-amber-500/15 border border-amber-400/50 text-[11px] font-bold text-amber-200 leading-relaxed flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {isAr
                      ? 'احفظ رقم الطلب لأنه يظهر لمرة واحدة فقط لتتمكن من متابعة طلبك في تتبع الطلبات.'
                      : 'Save your order number — it is shown only once so you can track your order in Order Tracking.'}
                  </span>
                  <span
                    dir="ltr"
                    className="px-2 py-0.5 rounded bg-black/50 border border-amber-400/40 text-amber-300 font-mono-tabular font-extrabold shrink-0"
                  >
                    #{currentOrder.orderNumber}
                  </span>
                </div>

                {elapsedLabel && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/35 border border-white/15 text-[11px] font-bold text-[#F5EFE6] mt-1">
                    <Timer className="w-3.5 h-3.5 text-amber-300" />
                    <span>
                      {liveStatus === 'completed'
                        ? isAr
                          ? `مدة التنفيذ حتى الاكتمال: ${elapsedLabel}`
                          : `Completed in: ${elapsedLabel}`
                        : isAr
                        ? `الوقت منذ قبول الطلب: ${elapsedLabel}`
                        : `Elapsed since acceptance: ${elapsedLabel}`}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {restaurantSlug && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                {onOpenTracking && (
                  <button
                    type="button"
                    onClick={() => onOpenTracking(currentOrder)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-extrabold transition-colors"
                  >
                    <Truck className="w-3.5 h-3.5" />
                    <span>{isAr ? 'صفحة متابعة التوصيل والوقت' : 'Live Delivery Tracking'}</span>
                  </button>
                )}
                {liveStatus !== 'completed' && liveStatus !== 'cancelled' && (
                  <button
                    type="button"
                    onClick={handleSendReminder}
                    disabled={reminding || remindCooldown > 0}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-black/50 hover:bg-black/75 border border-amber-500/40 text-amber-200 text-xs font-bold disabled:opacity-50 transition-colors"
                  >
                    <BellRing className="w-3.5 h-3.5" />
                    <span>
                      {reminding
                        ? isAr
                          ? 'جاري التذكير...'
                          : 'Sending...'
                        : remindCooldown > 0
                        ? isAr
                          ? `تذكير بعد ${remindCooldown}ث`
                          : `Wait ${remindCooldown}s`
                        : isAr
                        ? biz.remindEntityAr
                        : biz.remindEntityEn}
                    </span>
                  </button>
                )}
              </div>
            )}

            {remindFeedback && (
              <p className="text-[11px] font-semibold text-amber-200 bg-black/35 rounded-lg px-2.5 py-1.5">
                {remindFeedback}
              </p>
            )}
          </div>
        )}

        {/* Controls (hidden when printing) */}
        <div className="flex flex-wrap items-center justify-between gap-2 no-print">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#D4AF6A]">
              {isAr
                ? `الفاتورة الحرارية (${paperWidth}) والتحميل`
                : `Receipt (${paperWidth}) & Downloads`}
            </span>
            {printerCfg?.registered && (
              <span className="px-2 py-0.5 rounded-md bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold">
                {printerCfg.printerName || (isAr ? 'طابعة مسجلة' : 'Registered POS')}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-[#A89D8D] hover:text-[#F5EFE6]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Dashboard Receipt Mode Switcher: Customer Invoice vs Plain Department Ticket */}
        {!isCustomerConfirmation && (
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#090807] border border-[#29231B] no-print">
            <button
              type="button"
              onClick={() => setViewMode('customer')}
              className={`py-2 px-2.5 rounded-lg text-[11px] font-bold transition-colors ${
                viewMode === 'customer'
                  ? 'bg-[#D4AF6A] text-[#090807]'
                  : 'text-[#A89D8D] hover:text-[#F5EFE6]'
              }`}
            >
              {isAr ? 'فاتورة العميل (بالأسعار + TRN)' : 'Customer Receipt (Prices + TRN)'}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('kitchen')}
              className={`py-2 px-2.5 rounded-lg text-[11px] font-bold transition-colors ${
                viewMode === 'kitchen'
                  ? 'bg-[#D4AF6A] text-[#090807]'
                  : 'text-[#A89D8D] hover:text-[#F5EFE6]'
              }`}
            >
              {isAr ? 'فاتورة الأقسام (سادة بدون أسعار)' : 'Department Ticket (Plain)'}
            </button>
          </div>
        )}

        {/* Download & Print Action Cluster */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 no-print">
          <button
            type="button"
            onClick={() =>
              downloadOrderReceiptPdf(currentOrder, restaurant, lang, {
                categories,
                ticketMode: effectiveTicketMode,
              })
            }
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285]"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>{isAr ? 'تحميل PDF' : 'Save PDF'}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              downloadOrderReceiptPng(currentOrder, restaurant, lang, {
                categories,
                ticketMode: effectiveTicketMode,
              })
            }
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#191612] border border-[#2D261E] text-[#F5EFE6] text-xs font-semibold hover:border-[#D4AF6A]"
          >
            <Download className="w-3.5 h-3.5 text-[#D4AF6A]" />
            <span>{isAr ? 'تحميل صورة' : 'Save Image'}</span>
          </button>
          <button
            type="button"
            onClick={handlePhysicalPrint}
            disabled={printing}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#191612] border border-[#2D261E] text-[#F5EFE6] text-xs font-semibold hover:border-[#D4AF6A] disabled:opacity-60"
          >
            <Printer className="w-3.5 h-3.5 text-[#D4AF6A]" />
            <span>
              {printing
                ? '...'
                : printerCfg?.registered && printerCfg.connectionType !== 'system'
                ? isAr
                  ? 'إرسال للطابعة'
                  : 'Send to POS'
                : isAr
                ? `طباعة ${paperWidth}`
                : `Print ${paperWidth}`}
            </span>
          </button>
        </div>

        {printMessage && (
          <div
            className={`p-2.5 rounded-lg text-[11px] font-medium no-print ${
              printMessage.type === 'ok'
                ? 'bg-emerald-950/70 border border-emerald-500/40 text-emerald-200'
                : 'bg-red-950/70 border border-red-500/40 text-red-200'
            }`}
          >
            {printMessage.text}
          </div>
        )}

        {contactWaUrl && (
          <a
            href={contactWaUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#191612] hover:border-emerald-500/50 border border-[#2D261E] text-[#C7B8A3] hover:text-emerald-300 text-xs font-semibold transition-colors no-print"
          >
            <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              {isAr
                ? biz.whatsappChatTitleAr
                : biz.whatsappChatTitleEn}
            </span>
          </a>
        )}

        {/* Thermal Paper Sheet */}
        <div
          id="thermal-receipt-sheet"
          className={`bg-white text-neutral-950 rounded-lg p-5 font-mono-tabular border border-neutral-300 shadow-lg mx-auto print:shadow-none print:border-0 print:rounded-none print:p-2 ${fontSizeClass} ${
            paperWidth === '58mm' ? 'max-w-[260px]' : ''
          }`}
        >
          {/* Header with Logo */}
          {isCancelled && (
            <div className="mb-3 py-2 px-3 rounded-md bg-neutral-950 text-white text-center font-sans font-black text-xs tracking-wide border-2 border-neutral-950 space-y-0.5">
              <div>{isAr ? '*** طلب ملغى · ORDER CANCELLED ***' : '*** ORDER CANCELLED ***'}</div>
              {currentOrder.cancelledByName && (
                <div className="text-[10px] font-bold text-neutral-200">
                  {isAr
                    ? `بمعرفة ${currentOrder.cancelledByRole === 'supervisor' ? 'المشرف' : 'المالك'}: ${currentOrder.cancelledByName}`
                    : `By ${currentOrder.cancelledByRole === 'supervisor' ? 'Supervisor' : 'Owner'}: ${currentOrder.cancelledByName}`}
                </div>
              )}
            </div>
          )}
          <div className="text-center pb-3 border-b border-dashed border-neutral-400 space-y-1">
            {showLogo && restaurant.logoUrl && (
              <img
                src={restaurant.logoUrl}
                alt={restaurant.name}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-full object-cover mx-auto border border-neutral-300 grayscale contrast-125"
              />
            )}
            <div className="text-sm font-bold text-neutral-950 font-sans">
              {isAr ? restaurant.name : restaurant.nameEn}
            </div>
            {isKitchenTicket && (
              <div className="inline-block px-2 py-0.5 rounded bg-neutral-900 text-white text-[10px] font-sans font-bold">
                {isAr ? 'تذكرة تحضير الأقسام (سادة)' : 'DEPARTMENT KITCHEN SLIP'}
              </div>
            )}
            {taxNum && (
              <div className="text-[10px] font-bold text-neutral-800" dir="ltr">
                {isAr ? 'الرقم الضريبي TRN:' : 'TRN:'} {taxNum}
              </div>
            )}
            {showRestPhone && (restaurant.whatsappNumber || restaurant.phone) && (
              <div className="text-[11px] text-neutral-700" dir="ltr">
                {restaurant.whatsappNumber || restaurant.phone}
              </div>
            )}
            {showRestAddr && restaurant.address && (
              <div className="text-[10px] text-neutral-600 font-sans">{restaurant.address}</div>
            )}
            {showHeader && printerCfg?.headerNote && (
              <div className="text-[10px] text-neutral-700 font-sans font-semibold">
                {printerCfg.headerNote}
              </div>
            )}
            <div className="text-[11px] font-bold tracking-wider pt-1">
              {isAr
                ? `${isKitchenTicket ? 'تحضير طلب رقم:' : 'طلب رقم:'} #${currentOrder.orderNumber}${isCancelled ? ' (ملغى)' : ''}`
                : `ORDER #${currentOrder.orderNumber}${isCancelled ? ' (CANCELLED)' : ''}`}
            </div>
            <div className="text-[10px] text-neutral-600">
              {createdDate.toLocaleDateString()} · {createdDate.toLocaleTimeString()}
            </div>
          </div>

          {/* Fulfillment & Customer Block */}
          <div className="py-3 border-b border-dashed border-neutral-400 space-y-1 text-[11px]">
            <div className="flex justify-between font-bold">
              <span>{isAr ? 'نوع الطلب:' : 'TYPE:'}</span>
              <span>{fulfillmentLabel}</span>
            </div>
            <div className="flex justify-between">
              <span>{isAr ? 'العميل:' : 'CUSTOMER:'}</span>
              <span>{currentOrder.customerName}</span>
            </div>
            {showCustPhone && (
              <div className="flex justify-between">
                <span>{isAr ? 'الهاتف:' : 'PHONE:'}</span>
                <span dir="ltr">{currentOrder.customerPhone}</span>
              </div>
            )}
            {!isKitchenTicket && (
              <div className="flex justify-between">
                <span>{isAr ? 'طريقة الدفع:' : 'PAYMENT:'}</span>
                <span className="font-sans font-semibold">
                  {currentOrder.paymentMethod === 'card_pos'
                    ? isAr
                      ? 'بطاقة بنكية (جهاز POS)'
                      : 'Bank Card (POS)'
                    : isAr
                    ? 'كاش عند الاستلام'
                    : 'Cash'}
                </span>
              </div>
            )}

            {currentOrder.fulfillmentType === 'delivery' && (
              <div className="pt-1.5 mt-1.5 border-t border-dotted border-neutral-300 space-y-0.5">
                <div className="font-bold">{isAr ? 'عنوان التوصيل:' : 'DELIVERY ADDRESS:'}</div>
                <div>
                  {isAr ? 'الموقع:' : 'Location:'} {currentOrder.deliveryLocation}
                </div>
                <div>
                  {isAr ? 'البناء:' : 'Building:'} {currentOrder.buildingName}
                </div>
                {(currentOrder.floorNumber || currentOrder.apartmentNumber) && (
                  <div>
                    {currentOrder.floorNumber
                      ? `${isAr ? 'الطابق:' : 'Floor:'} ${currentOrder.floorNumber}`
                      : ''}
                    {currentOrder.floorNumber && currentOrder.apartmentNumber ? ' · ' : ''}
                    {currentOrder.apartmentNumber
                      ? `${isAr ? 'الشقة:' : 'Apt:'} ${currentOrder.apartmentNumber}`
                      : ''}
                  </div>
                )}
                {!isKitchenTicket && currentOrder.deliveryMapUrl && (
                  <div className="pt-0.5 no-print">
                    <a
                      href={currentOrder.deliveryMapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[10px] font-bold text-[#0B4F3C] underline"
                    >
                      <MapPin className="w-3 h-3" />
                      <span>{isAr ? 'فتح الموقع على الخريطة' : 'Open GPS Map Pin'}</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  </div>
                )}
              </div>
            )}

            {currentOrder.deliveryNotes && (
              <div className="pt-1 text-neutral-700">
                {isAr ? 'ملاحظات:' : 'Notes:'} {currentOrder.deliveryNotes}
              </div>
            )}
          </div>

          {/* Line Items */}
          <div className="py-3 border-b border-dashed border-neutral-400 space-y-2">
            <div className="flex justify-between text-[10px] font-bold text-neutral-600 pb-1 border-b border-neutral-200">
              <span>{isAr ? 'الصنف × الكمية' : 'ITEM x QTY'}</span>
              {showPrices && <span>{isAr ? 'السعر' : 'TOTAL'}</span>}
            </div>

            {isKitchenTicket ? (
              <div className="space-y-3">
                {deptGroups.map((grp) => (
                  <div
                    key={grp.key}
                    className="space-y-1.5 pb-2.5 border-b border-dashed border-neutral-400 last:border-b-0 last:pb-0"
                  >
                    <div className="flex items-center justify-between gap-2 px-2 py-1 rounded border-2 border-neutral-900 bg-white text-neutral-950 text-[11px] font-sans font-extrabold">
                      <span>
                        {grp.isCashier
                          ? isAr
                            ? 'الكاشير (الطلب الكامل)'
                            : 'CASHIER (FULL ORDER)'
                          : isAr
                          ? `القسم: ${grp.label}`
                          : `DEPT: ${grp.label}`}
                      </span>
                      {grp.ticket && (
                        <button
                          type="button"
                          onClick={() =>
                            void printDepartmentTicketsViaSystemFrame(
                              currentOrder,
                              restaurant,
                              [grp.ticket!],
                              lang,
                              paperWidth,
                              fontSize
                            )
                          }
                          className="no-print px-1.5 py-0.5 rounded bg-neutral-900 text-white hover:bg-neutral-700 text-[10px] font-bold"
                        >
                          {isAr ? 'طباعة' : 'Print'}
                        </button>
                      )}
                    </div>
                    {grp.items.map((line, lIdx) => (
                      <div key={`${line.itemId}-${lIdx}`} className="px-1 space-y-0.5">
                        <div className="flex justify-between gap-2 font-bold text-sm">
                          <span className="font-sans">
                            {line.quantity} × {isAr ? line.name : line.nameEn}
                          </span>
                          {grp.isCashier && (
                            <span className="text-xs shrink-0">
                              {currentOrder.currency}
                              {line.lineTotal.toFixed(2)}
                            </span>
                          )}
                        </div>
                        {line.notes && (
                          <div className="text-[11px] font-sans font-semibold text-neutral-700 ps-2">
                            • {line.notes}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ) : (
              currentOrder.items.map((line) => (
                <div key={line.itemId} className="space-y-0.5">
                  <div className="flex justify-between gap-2 font-semibold">
                    <span className="font-sans">
                      {line.quantity} × {isAr ? line.name : line.nameEn}
                    </span>
                    {showPrices && (
                      <span className="shrink-0">
                        {currentOrder.currency}
                        {line.lineTotal.toFixed(2)}
                      </span>
                    )}
                  </div>
                  {showPrices && (
                    <div className="flex justify-between text-[10px] text-neutral-600">
                      <span>
                        {isAr ? 'سعر الوحدة:' : 'Unit:'} {currentOrder.currency}
                        {line.unitPrice.toFixed(2)}
                        {line.discountPercent > 0
                          ? isAr
                            ? ` (خصم ${line.discountPercent}%)`
                            : ` (-${line.discountPercent}%)`
                          : ''}
                      </span>
                      {line.discountPercent > 0 && (
                        <span>
                          {currentOrder.currency}
                          {line.finalUnitPrice.toFixed(2)}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Totals */}
          {showPrices && (
            <div className="py-3 border-b border-dashed border-neutral-400 space-y-1 text-[11px]">
              <div className="flex justify-between">
                <span>{isAr ? 'المجموع قبل الخصم:' : 'Subtotal:'}</span>
                <span>
                  {currentOrder.currency}
                  {currentOrder.subtotal.toFixed(2)}
                </span>
              </div>
              {currentOrder.totalDiscount > 0 && (
                <div className="flex justify-between font-semibold text-neutral-800">
                  <span>{isAr ? 'إجمالي الخصم:' : 'Discount Saved:'}</span>
                  <span>
                    -{currentOrder.currency}
                    {currentOrder.totalDiscount.toFixed(2)}
                  </span>
                </div>
              )}
              {currentOrder.fulfillmentType === 'delivery' && (
                <div className="flex justify-between font-semibold text-neutral-800">
                  <span>{isAr ? 'رسوم التوصيل:' : 'Delivery Fee:'}</span>
                  <span className={currentOrder.deliveryFee === 0 ? 'text-emerald-700 font-bold' : ''}>
                    {currentOrder.deliveryFee > 0
                      ? `${currentOrder.currency}${currentOrder.deliveryFee.toFixed(2)}`
                      : isAr
                      ? 'توصيل مجاني'
                      : 'Free Delivery'}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold pt-1.5 border-t border-neutral-300">
                <span>{isAr ? 'الإجمالي المستحق:' : 'GRAND TOTAL:'}</span>
                <span>
                  {currentOrder.currency}
                  {currentOrder.grandTotal.toFixed(2)}
                </span>
              </div>
            </div>
          )}

          {/* Receipt Footer */}
          <div className="pt-3 text-center space-y-1 text-[10px] text-neutral-600">
            {showBarcode && (
              <>
                <div className="tracking-[0.2em] font-bold text-neutral-900">
                  |||| || ||| |||| ||| ||||
                </div>
                <div>{currentOrder.orderNumber}</div>
              </>
            )}
            {showFooter && footerText && (
              <div className="pt-1 font-sans font-semibold text-neutral-800">{footerText}</div>
            )}
            {isCancelled && (
              <div className="pt-1 font-sans font-black text-xs text-neutral-950 space-y-0.5">
                <div>{isAr ? '*** هذا الطلب ملغى ***' : '*** ORDER CANCELLED ***'}</div>
                {currentOrder.cancelledByName && (
                  <div className="text-[10px] font-bold text-neutral-800">
                    {isAr
                      ? `بمعرفة ${currentOrder.cancelledByRole === 'supervisor' ? 'المشرف' : 'المالك'}: ${currentOrder.cancelledByName}`
                      : `By ${currentOrder.cancelledByRole === 'supervisor' ? 'Supervisor' : 'Owner'}: ${currentOrder.cancelledByName}`}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
